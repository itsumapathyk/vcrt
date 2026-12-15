// POST /api/auth/request  { email, name?, marketing? }
// Registers a new learner or signs in an existing one by emailing a 6-digit code.
import { json, bad, readJson, cleanEmail, cleanName, clientIp, randomCode, sha256hex, signSession, cookie, isSecure, SESSION_COOKIE, SESSION_DAYS } from '../../_lib/util.js';
import { db } from '../../_lib/db.js';
import { sendCode } from '../../_lib/mail.js';

const CODE_MINUTES = 10;
const PER_EMAIL_PER_HOUR = 5;
const PER_IP_PER_HOUR = 30;

export async function onRequestPost({ request, env }) {
  if (!env.SESSION_SECRET) return bad('The server is not configured yet (SESSION_SECRET is missing).', 500, { code: 'not_configured' });
  const { body, error } = await readJson(request);
  if (error) return bad(error);
  const email = cleanEmail(body.email);
  if (!email) return bad('Please enter a valid email address.');
  const name = cleanName(body.name);
  const marketing = body.marketing ? 1 : 0;
  const ip = clientIp(request);
  const now = Date.now();
  const d = await db(env);
  const provider = (env.EMAIL_PROVIDER || '').toLowerCase();
  if (!['none', 'resend', 'brevo', 'console'].includes(provider)) return bad('Sign-in is not set up yet: the site owner must set EMAIL_PROVIDER.', 500, { code: 'not_configured' });

  // "none" = launch mode without email verification: sign the learner in straight away.
  if (provider === 'none') {
    const user = await upsertUser(d, email, name, marketing, 0, now);
    const token = await signSession(env.SESSION_SECRET, { uid: user.id, exp: now + SESSION_DAYS * 864e5 });
    return json({ ok: true, instant: true, user: { email: user.email, name: user.name } }, 200, {
      'set-cookie': cookie(SESSION_COOKIE, token, { maxAge: SESSION_DAYS * 86400, secure: isSecure(request) }),
    });
  }

  // Rate limits (stored in the database, so they work across all servers)
  const hourAgo = now - 3600e3;
  const e = await d.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE email = ? AND created_at > ?').bind(email, hourAgo).first();
  if (e.n >= PER_EMAIL_PER_HOUR) return bad('Too many codes requested for this email. Please try again in an hour.', 429);
  const i = await d.prepare('SELECT COUNT(*) AS n FROM login_codes WHERE ip = ? AND created_at > ?').bind(ip, hourAgo).first();
  if (i.n >= PER_IP_PER_HOUR) return bad('Too many requests from this network. Please try again later.', 429);

  const code = randomCode();
  const hash = await sha256hex(`${code}:${email}:${env.SESSION_SECRET}`);
  await d.prepare('INSERT INTO login_codes (email, code_hash, name, marketing, ip, created_at, expires_at) VALUES (?,?,?,?,?,?,?)')
    .bind(email, hash, name, marketing, ip, now, now + CODE_MINUTES * 60e3).run();

  try {
    await sendCode(env, email, name, code);
  } catch (err) {
    console.log('send failed', String(err));
    return bad('We could not send the email right now. Please try again in a few minutes.', 502, { code: 'email_failed' });
  }
  const out = { ok: true, instant: false, minutes: CODE_MINUTES };
  if (provider === 'console' && env.DEV_SHOW_CODE === '1') out.devCode = code; // local testing only
  return json(out);
}

export async function upsertUser(d, email, name, marketing, verified, now) {
  const existing = await d.prepare('SELECT id, email, name, marketing, verified FROM users WHERE email = ?').bind(email).first();
  if (existing) {
    await d.prepare('UPDATE users SET last_login = ?, login_count = login_count + 1, verified = MAX(verified, ?), name = CASE WHEN name = \'\' AND ? <> \'\' THEN ? ELSE name END, marketing = MAX(marketing, ?) WHERE id = ?')
      .bind(now, verified, name, name, marketing, existing.id).run();
    return { id: existing.id, email, name: existing.name || name };
  }
  const r = await d.prepare('INSERT INTO users (email, name, marketing, verified, created_at, last_login) VALUES (?,?,?,?,?,?)').bind(email, name, marketing, verified, now, now).run();
  return { id: r.meta.last_row_id, email, name };
}

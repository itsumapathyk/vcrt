// POST /api/auth/verify  { email, code }  -> signs the learner in (and registers them on first use)
import { json, bad, readJson, cleanEmail, sha256hex, safeEqual, signSession, cookie, isSecure, SESSION_COOKIE, SESSION_DAYS } from '../../_lib/util.js';
import { db } from '../../_lib/db.js';
import { upsertUser } from './request.js';

const MAX_ATTEMPTS = 5;

export async function onRequestPost({ request, env }) {
  if (!env.SESSION_SECRET) return bad('The server is not configured yet (SESSION_SECRET is missing).', 500, { code: 'not_configured' });
  const { body, error } = await readJson(request);
  if (error) return bad(error);
  const email = cleanEmail(body.email);
  const code = String(body.code || '').replace(/\D/g, '');
  if (!email || code.length !== 6) return bad('Enter the 6-digit code from your email.');
  const now = Date.now();
  const d = await db(env);
  const row = await d.prepare('SELECT id, code_hash, name, marketing, attempts FROM login_codes WHERE email = ? AND used = 0 AND expires_at > ? ORDER BY id DESC LIMIT 1').bind(email, now).first();
  if (!row) return bad('That code has expired. Please request a new one.', 400, { code: 'expired' });
  if (row.attempts >= MAX_ATTEMPTS) return bad('Too many wrong attempts. Please request a new code.', 429, { code: 'locked' });
  const hash = await sha256hex(`${code}:${email}:${env.SESSION_SECRET}`);
  if (!safeEqual(hash, row.code_hash)) {
    await d.prepare('UPDATE login_codes SET attempts = attempts + 1 WHERE id = ?').bind(row.id).run();
    return bad('That code is not correct. Please check it and try again.', 400, { code: 'wrong' });
  }
  await d.prepare('UPDATE login_codes SET used = 1 WHERE id = ?').bind(row.id).run();
  const user = await upsertUser(d, email, row.name, row.marketing, 1, now);
  const token = await signSession(env.SESSION_SECRET, { uid: user.id, exp: now + SESSION_DAYS * 864e5 });
  return json({ ok: true, user: { email: user.email, name: user.name } }, 200, {
    'set-cookie': cookie(SESSION_COOKIE, token, { maxAge: SESSION_DAYS * 86400, secure: isSecure(request) }),
  });
}

import { SESSION_COOKIE, parseCookies, verifySession, bad } from './util.js';
import { db } from './db.js';

// Returns { user } for a signed-in learner, or { response } (an error to send back).
export async function requireUser(context) {
  const { request, env } = context;
  if (!env.SESSION_SECRET) return { response: bad('The server is not configured yet (SESSION_SECRET is missing).', 500, { code: 'not_configured' }) };
  const token = parseCookies(request)[SESSION_COOKIE];
  const s = await verifySession(env.SESSION_SECRET, token);
  if (!s) return { response: bad('Please sign in.', 401, { code: 'signed_out' }) };
  const d = await db(env);
  const user = await d.prepare('SELECT id, email, name, verified FROM users WHERE id = ?').bind(s.uid).first();
  if (!user) return { response: bad('Please sign in.', 401, { code: 'signed_out' }) };
  return { user };
}

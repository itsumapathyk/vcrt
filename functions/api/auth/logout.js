import { json, cookie, isSecure, SESSION_COOKIE } from '../../_lib/util.js';
export async function onRequestPost({ request }) {
  return json({ ok: true }, 200, { 'set-cookie': cookie(SESSION_COOKIE, '', { maxAge: 0, secure: isSecure(request) }) });
}

import { json } from '../_lib/util.js';
import { requireUser } from '../_lib/auth.js';
export async function onRequestGet(context) {
  const { user, response } = await requireUser(context);
  if (response) return response;
  return json({ ok: true, user: { email: user.email, name: user.name, verified: !!user.verified } });
}

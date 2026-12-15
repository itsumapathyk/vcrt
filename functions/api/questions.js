// GET /api/questions - the full question bank, only for signed-in learners.
// The bank lives inside the server code (functions/_data), not in a public file.
import data from '../_data/questions.js';
import { requireUser } from '../_lib/auth.js';

const BODY = JSON.stringify({ ok: true, ...data }); // built once, reused for every request (keeps CPU use tiny)

export async function onRequestGet(context) {
  const { response } = await requireUser(context);
  if (response) return response;
  return new Response(BODY, { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'private, max-age=300', vary: 'Cookie' } });
}

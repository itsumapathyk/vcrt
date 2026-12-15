// POST /api/sessions - saves the summary of one finished practice session.
import data from '../_data/questions.js';
import { json, bad, readJson } from '../_lib/util.js';
import { requireUser } from '../_lib/auth.js';
import { db } from '../_lib/db.js';

const IDS = new Set(data.questions.map((q) => q.id));
const CATS = new Set(['all', ...data.categories.map((c) => c.id)]);
const LEVELS = new Set(['all', 'Beginner', 'Intermediate', 'Advanced']);
const int = (v, max) => { const n = Math.floor(Number(v)); return Number.isFinite(n) && n >= 0 && n <= max ? n : null; };

export async function onRequestPost(context) {
  const { user, response } = await requireUser(context);
  if (response) return response;
  const { body, error } = await readJson(context.request);
  if (error) return bad(error);
  const total = int(body.total, 100), understood = int(body.understood, 100), revisit = int(body.revisit, 100), skipped = int(body.skipped, 100);
  const correctMcq = int(body.correctMcq, 100), mcqTotal = int(body.mcqTotal, 100), seconds = int(body.seconds, 86400);
  if ([total, understood, revisit, skipped, correctMcq, mcqTotal, seconds].includes(null) || total < 1) return bad('Invalid summary.');
  if (!CATS.has(body.category) || !LEVELS.has(body.level)) return bad('Invalid summary.');
  const detail = (Array.isArray(body.detail) ? body.detail : []).slice(0, 100)
    .filter((x) => x && IDS.has(x.id) && ['u', 'r', 's'].includes(x.r)).map((x) => ({ id: x.id, r: x.r }));
  const d = await db(context.env);
  await d.prepare('INSERT INTO results (user_id, created_at, category, level, total, understood, revisit, skipped, correct_mcq, mcq_total, seconds, detail) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)')
    .bind(user.id, Date.now(), body.category, body.level, total, understood, revisit, skipped, correctMcq, mcqTotal, seconds, JSON.stringify(detail)).run();
  return json({ ok: true });
}

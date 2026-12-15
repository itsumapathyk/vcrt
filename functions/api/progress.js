// GET  /api/progress -> { status: {qid: 'u'|'r'}, history: [...recent practice sessions] }
// POST /api/progress { qid, status: 'u'|'r'|'' }  or  { reset: true }
import data from '../_data/questions.js';
import { json, bad, readJson } from '../_lib/util.js';
import { requireUser } from '../_lib/auth.js';
import { db } from '../_lib/db.js';

const IDS = new Set(data.questions.map((q) => q.id));

export async function onRequestGet(context) {
  const { user, response } = await requireUser(context);
  if (response) return response;
  const d = await db(context.env);
  const [p, h] = await d.batch([
    d.prepare('SELECT qid, status FROM progress WHERE user_id = ?').bind(user.id),
    d.prepare('SELECT id, created_at, category, level, total, understood, revisit, skipped, correct_mcq, mcq_total, seconds FROM results WHERE user_id = ? ORDER BY created_at DESC LIMIT 30').bind(user.id),
  ]);
  const status = {};
  for (const r of p.results) status[r.qid] = r.status;
  return json({ ok: true, status, history: h.results });
}

export async function onRequestPost(context) {
  const { user, response } = await requireUser(context);
  if (response) return response;
  const { body, error } = await readJson(context.request);
  if (error) return bad(error);
  const d = await db(context.env);
  if (body.reset === true) {
    await d.prepare('DELETE FROM progress WHERE user_id = ?').bind(user.id).run();
    return json({ ok: true });
  }
  const qid = String(body.qid || '');
  const status = String(body.status || '');
  if (!IDS.has(qid)) return bad('Unknown question.');
  if (status === '') {
    await d.prepare('DELETE FROM progress WHERE user_id = ? AND qid = ?').bind(user.id, qid).run();
  } else if (status === 'u' || status === 'r') {
    await d.prepare('INSERT INTO progress (user_id, qid, status, updated_at) VALUES (?,?,?,?) ON CONFLICT(user_id, qid) DO UPDATE SET status = excluded.status, updated_at = excluded.updated_at')
      .bind(user.id, qid, status, Date.now()).run();
  } else return bad('Invalid status.');
  return json({ ok: true });
}

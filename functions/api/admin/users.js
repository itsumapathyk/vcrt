// GET /api/admin/users  (header x-admin-key: <ADMIN_KEY>)  ->  JSON list, or CSV with ?format=csv
import { json, bad, safeEqual } from '../../_lib/util.js';
import { db } from '../../_lib/db.js';

export async function onRequestGet({ request, env }) {
  if (!env.ADMIN_KEY || env.ADMIN_KEY.length < 12) return bad('Admin access is not configured (set ADMIN_KEY, at least 12 characters).', 503);
  const key = request.headers.get('x-admin-key') || '';
  if (!safeEqual(key, env.ADMIN_KEY)) return bad('Wrong admin key.', 401);
  const d = await db(env);
  const { results } = await d.prepare(`SELECT u.email, u.name, u.marketing, u.verified, u.created_at, u.last_login, u.login_count,
      (SELECT COUNT(*) FROM progress p WHERE p.user_id = u.id AND p.status = 'u') AS understood,
      (SELECT COUNT(*) FROM results r WHERE r.user_id = u.id) AS sessions
    FROM users u ORDER BY u.created_at DESC LIMIT 5000`).all();
  const url = new URL(request.url);
  if (url.searchParams.get('format') === 'csv') {
    const cols = ['email', 'name', 'marketing', 'verified', 'created_at', 'last_login', 'login_count', 'understood', 'sessions'];
    const cell = (v, c) => {
      let s = (c === 'created_at' || c === 'last_login') ? new Date(v).toISOString() : String(v ?? '');
      if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
      return '"' + s.replace(/"/g, '""') + '"';
    };
    const csv = [cols.join(',')].concat(results.map((r) => cols.map((c) => cell(r[c], c)).join(','))).join('\r\n');
    return new Response(csv, { headers: { 'content-type': 'text/csv; charset=utf-8', 'content-disposition': 'attachment; filename="vcrt-practice-lab-users.csv"', 'cache-control': 'no-store' } });
  }
  return json({ ok: true, count: results.length, users: results });
}

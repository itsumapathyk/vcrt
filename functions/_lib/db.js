// Database tables are created automatically the first time any API route runs (safe to repeat).
const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     email TEXT NOT NULL UNIQUE,
     name TEXT NOT NULL DEFAULT '',
     marketing INTEGER NOT NULL DEFAULT 0,
     verified INTEGER NOT NULL DEFAULT 0,
     created_at INTEGER NOT NULL,
     last_login INTEGER NOT NULL,
     login_count INTEGER NOT NULL DEFAULT 1
   )`,
  `CREATE TABLE IF NOT EXISTS login_codes (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     email TEXT NOT NULL,
     code_hash TEXT NOT NULL,
     name TEXT NOT NULL DEFAULT '',
     marketing INTEGER NOT NULL DEFAULT 0,
     ip TEXT NOT NULL DEFAULT '',
     created_at INTEGER NOT NULL,
     expires_at INTEGER NOT NULL,
     attempts INTEGER NOT NULL DEFAULT 0,
     used INTEGER NOT NULL DEFAULT 0
   )`,
  `CREATE INDEX IF NOT EXISTS idx_codes_email ON login_codes(email, created_at)`,
  `CREATE INDEX IF NOT EXISTS idx_codes_ip ON login_codes(ip, created_at)`,
  `CREATE TABLE IF NOT EXISTS progress (
     user_id INTEGER NOT NULL,
     qid TEXT NOT NULL,
     status TEXT NOT NULL,
     updated_at INTEGER NOT NULL,
     PRIMARY KEY (user_id, qid)
   )`,
  `CREATE TABLE IF NOT EXISTS results (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     user_id INTEGER NOT NULL,
     created_at INTEGER NOT NULL,
     category TEXT NOT NULL,
     level TEXT NOT NULL,
     total INTEGER NOT NULL,
     understood INTEGER NOT NULL,
     revisit INTEGER NOT NULL,
     skipped INTEGER NOT NULL,
     correct_mcq INTEGER NOT NULL,
     mcq_total INTEGER NOT NULL,
     seconds INTEGER NOT NULL,
     detail TEXT NOT NULL DEFAULT '[]'
   )`,
  `CREATE INDEX IF NOT EXISTS idx_results_user ON results(user_id, created_at)`,
];
let ready;
export function db(env) {
  if (!env.DB) throw new Error('DB_NOT_BOUND');
  if (!ready) ready = env.DB.batch(SCHEMA.map((s) => env.DB.prepare(s))).catch((e) => { ready = undefined; throw e; });
  return ready.then(() => env.DB);
}

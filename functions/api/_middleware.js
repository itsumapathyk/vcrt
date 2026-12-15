// Catches unexpected server errors in any /api route and answers with a clear JSON message.
export async function onRequest(context) {
  try {
    return await context.next();
  } catch (e) {
    const msg = String((e && e.message) || e);
    console.log('API error:', msg);
    const body = msg === 'DB_NOT_BOUND'
      ? { ok: false, error: 'The database is not connected yet (the D1 binding named DB is missing).', code: 'not_configured' }
      : { ok: false, error: 'Something went wrong on the server. Please try again.', code: 'server_error' };
    return new Response(JSON.stringify(body), { status: 500, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
  }
}

// Sends the sign-in code. Providers: resend, brevo (real email), console (local testing only).
export async function sendCode(env, to, name, code) {
  const provider = (env.EMAIL_PROVIDER || '').toLowerCase();
  const fromEmail = env.MAIL_FROM_EMAIL || '';
  const fromName = env.MAIL_FROM_NAME || 'Vijaya Career Ready Technologies';
  const subject = `Your VCRT Practice Lab code: ${code}`;
  const text = `Hello${name ? ' ' + name : ''},\n\nYour sign-in code for the VCRT QA Practice Lab is ${code}.\nIt works for 10 minutes. If you did not ask for it, you can ignore this email.\n\nVijaya Career Ready Technologies`;
  const html = `<div style="font-family:Segoe UI,Arial,sans-serif;font-size:16px;color:#182235"><p>Hello${name ? ' ' + esc(name) : ''},</p><p>Your sign-in code for the VCRT QA Practice Lab is:</p><p style="font-size:30px;font-weight:700;letter-spacing:6px;margin:12px 0">${code}</p><p>It works for 10 minutes. If you did not ask for it, you can ignore this email.</p><p>Vijaya Career Ready Technologies</p></div>`;
  if (provider === 'resend') {
    if (!env.EMAIL_API_KEY || !fromEmail) throw new Error('EMAIL_NOT_CONFIGURED');
    const r = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.EMAIL_API_KEY}`, 'content-type': 'application/json' },
      body: JSON.stringify({ from: `${fromName} <${fromEmail}>`, to: [to], subject, text, html }),
    });
    if (!r.ok) throw new Error('EMAIL_SEND_FAILED:' + r.status);
    return;
  }
  if (provider === 'brevo') {
    if (!env.EMAIL_API_KEY || !fromEmail) throw new Error('EMAIL_NOT_CONFIGURED');
    const r = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: { 'api-key': env.EMAIL_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
      body: JSON.stringify({ sender: { name: fromName, email: fromEmail }, to: [{ email: to }], subject, textContent: text, htmlContent: html }),
    });
    if (!r.ok) throw new Error('EMAIL_SEND_FAILED:' + r.status);
    return;
  }
  if (provider === 'console') { console.log(`[VCRT local test] sign-in code for ${to}: ${code}`); return; }
  throw new Error('EMAIL_NOT_CONFIGURED');
}
function esc(s) { return String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }

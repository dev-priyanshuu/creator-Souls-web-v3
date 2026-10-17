// Contact-form helpers shared by the Vercel functions and the local server (server/index.js).
// Files starting with "_" are not turned into routes by Vercel.
//
// How an enquiry is handled:
//   1. it is checked and saved (so it is never lost),
//   2. an email is sent to the address set in the admin (Contact & brand -> Email address), if SMTP is set up.
//
// SMTP is set with environment variables:
//   SMTP_HOST, SMTP_PORT (465 or 587), SMTP_USER, SMTP_PASS, optional MAIL_FROM and CONTACT_TO (overrides the admin email).
// For Gmail: SMTP_HOST=smtp.gmail.com, SMTP_PORT=465, SMTP_USER=you@gmail.com, SMTP_PASS=<an App Password>.
import crypto from 'node:crypto';
import nodemailer from 'nodemailer';

// ---- mail settings: saved from the admin (password encrypted), else the environment variables ----
const keyOf = (secret) => crypto.createHash('sha256').update(Buffer.isBuffer(secret) ? secret : String(secret || '')).digest();
export function seal(text, secret) {          // AES-256-GCM, so the saved file never holds the password in the clear
  const iv = crypto.randomBytes(12);
  const c = crypto.createCipheriv('aes-256-gcm', keyOf(secret), iv);
  const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), enc]).toString('base64');
}
export function unseal(blob, secret) {
  try {
    const raw = Buffer.from(String(blob), 'base64');
    const d = crypto.createDecipheriv('aes-256-gcm', keyOf(secret), raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return Buffer.concat([d.update(raw.subarray(28)), d.final()]).toString('utf8');
  } catch { return ''; }
}
// stored = what the admin saved ({host, port, user, from, pass: sealed}), or null
export function resolveMail(stored, secret) {
  if (stored && stored.host) {
    return { host: stored.host, port: Number(stored.port) || 465, user: stored.user || '', pass: unseal(stored.pass || '', secret), from: stored.from || '', source: 'admin' };
  }
  if (process.env.SMTP_HOST) {
    return { host: process.env.SMTP_HOST, port: Number(process.env.SMTP_PORT || 465), user: process.env.SMTP_USER || '', pass: process.env.SMTP_PASS || '', from: process.env.MAIL_FROM || '', source: 'env' };
  }
  return { host: '', port: 465, user: '', pass: '', from: '', source: 'none' };
}
export const mailConfigured = (cfg) => !!(cfg && cfg.host && cfg.user && cfg.pass);
// what the admin screen may see (never the password)
export const publicMail = (cfg, to) => ({ host: cfg.host, port: cfg.port, user: cfg.user, from: cfg.from, hasPass: !!cfg.pass, source: cfg.source, configured: mailConfigured(cfg), to });
// validate what the admin typed; keeps the old password when none is sent
export function readMailInput(body, old) {
  const b = body && typeof body === 'object' ? body : {};
  const host = cut(b.host, 200).toLowerCase(), user = cut(b.user, 200), from = cut(b.from, 200);
  const port = Number(b.port);
  if (!/^[a-z0-9]([a-z0-9.-]*[a-z0-9])?$/.test(host)) return { error: 'Enter the mail server name, for example smtp.gmail.com.' };
  if (!Number.isInteger(port) || port < 1 || port > 65535) return { error: 'The port should be a number such as 465 or 587.' };
  if (!user) return { error: 'Enter the email address or username used to sign in to the mail server.' };
  const pass = cut(b.pass, 300) || (old && old.pass) || '';
  if (!pass) return { error: 'Enter the password (for Gmail, an App Password).' };
  return { value: { host, port, user, from, pass } };
}

const PLACEHOLDER = /(^|@)(your-domain|example)\.(com|org|net)$/i;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const cut = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').trim().slice(0, n);

// who receives the enquiries: CONTACT_TO, else the email saved in the admin; placeholders do not count
export function recipient(overrides) {
  const to = cut(process.env.CONTACT_TO || (overrides && overrides['site.email']) || '', 200);
  return EMAIL_RE.test(to) && !PLACEHOLDER.test(to) ? to : '';
}
export const brandOf = (overrides) => cut((overrides && overrides['site.brand']) || 'Creator Souls', 80);

// returns { lead } or { error } or { spam: true }
export function readLead(body) {
  const b = body && typeof body === 'object' ? body : {};
  if (cut(b._honey, 50)) return { spam: true };
  const lead = {
    id: `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}`,
    at: new Date().toISOString(),
    form: b.form === 'join' ? 'join' : 'contact',
    name: cut(b.name, 120), email: cut(b.email, 200), phone: cut(b.phone, 40),
    service: cut(b.service, 120), budget: cut(b.budget, 120), interest: cut(b.interest, 120),
    message: cut(b.message, 4000),
    emailed: false,
  };
  if (lead.name.length < 2) return { error: 'Please enter your name.' };
  if (!EMAIL_RE.test(lead.email)) return { error: 'Please enter a valid email address.' };
  if (lead.form === 'contact' && lead.message.length < 3) return { error: 'Please tell us a little about your project.' };
  return { lead };
}

// 6 enquiries per 10 minutes per visitor (per server instance)
const hits = new Map();
export function tooMany(key) {
  const now = Date.now();
  const list = (hits.get(key) || []).filter((t) => now - t < 10 * 60 * 1000);
  list.push(now); hits.set(key, list);
  if (hits.size > 2000) hits.clear();
  return list.length > 6;
}

const transportOf = (cfg) => nodemailer.createTransport({
  host: cfg.host, port: cfg.port, secure: cfg.port === 465,
  auth: { user: cfg.user, pass: cfg.pass },
  connectionTimeout: 12000, greetingTimeout: 12000, socketTimeout: 20000,
});
const fromOf = (cfg, brand) => cfg.from || `"${brand.replace(/"/g, '')} website" <${cfg.user}>`;

export async function sendLeadMail(lead, to, brand, cfg) {
  const transport = transportOf(cfg);
  const join = lead.form === 'join';
  const rows = [['Name', lead.name], ['Email', lead.email], ['Phone', lead.phone], [join ? 'Area of interest' : 'Service', join ? lead.interest : lead.service],
    ['Budget', lead.budget], ['Message', lead.message], ['Received', new Date(lead.at).toUTCString()]].filter(([, v]) => v);
  const text = `${join ? 'New member request' : 'New project enquiry'} on your website\n\n${rows.map(([k, v]) => `${k}: ${v}`).join('\n')}\n\nReply to this email to answer ${lead.name} directly.`;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const html = `<div style="font:15px/1.5 -apple-system,Segoe UI,Arial,sans-serif;color:#16181d"><h2 style="margin:0 0 12px">${join ? 'New member request' : 'New project enquiry'}</h2><table cellpadding="6" style="border-collapse:collapse">${rows.map(([k, v]) => `<tr><td style="color:#6a7280;vertical-align:top">${esc(k)}</td><td style="white-space:pre-wrap">${esc(v)}</td></tr>`).join('')}</table><p style="color:#6a7280">Reply to this email to answer ${esc(lead.name)} directly.</p></div>`;
  await transport.sendMail({
    from: fromOf(cfg, brand),
    to, replyTo: `"${lead.name.replace(/"/g, '')}" <${lead.email}>`,
    subject: `${join ? 'New member request' : 'New enquiry'} from ${lead.name} | ${brand}`,
    text, html,
  });
}

// "Send a test email" button in the admin
export async function sendTestMail(to, brand, cfg) {
  await transportOf(cfg).sendMail({
    from: fromOf(cfg, brand), to,
    subject: `Test email from ${brand} website`,
    text: `This is a test. Your website can now email you when someone fills in the contact form.\n\nSent to: ${to}`,
  });
}
// a short, readable reason when the mail server says no
export function mailProblem(e) {
  const m = String((e && (e.response || e.message)) || e);
  if (/535|Invalid login|auth|credentials|Username and Password/i.test(m)) return 'The mail server did not accept the username or password. For Gmail use an App Password, not your normal password.';
  if (/ENOTFOUND|EAI_AGAIN/i.test(m)) return 'That mail server name was not found. Check the spelling.';
  if (/ECONNREFUSED|ETIMEDOUT|timeout|ESOCKET|ECONNRESET/i.test(m)) return 'Could not reach the mail server. Check the server name and port (465 or 587).';
  return `The mail server said: ${m.slice(0, 160)}`;
}

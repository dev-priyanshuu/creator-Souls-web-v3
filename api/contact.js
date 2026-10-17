// Public: contact and join forms. Saves the enquiry in Blob and emails it (if SMTP is set).
import { send, methodOnly, hasBlob, readJson, writeJson } from './_lib.js';
import { mailConfigured, recipient, brandOf, readLead, tooMany, sendLeadMail } from './_mail.js';
import { loadCfg } from './_mailstore.js';

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'POST')) return;
  const ip = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim() || 'unknown';
  if (tooMany(ip)) return send(res, 429, { error: 'Too many messages. Please try again in a few minutes.' });
  const r = readLead(typeof req.body === 'string' ? safeParse(req.body) : req.body);
  if (r.spam) return send(res, 200, { ok: true });
  if (r.error) return send(res, 400, { error: r.error });
  const { lead } = r;
  let overrides = {};
  if (hasBlob()) { try { overrides = await readJson('cms/content.json', {}); } catch { /* use defaults */ } }
  const to = recipient(overrides);
  let cfg = { host: '' };
  try { cfg = await loadCfg(); } catch { /* no mail settings */ }
  if (to && mailConfigured(cfg)) {
    try { await sendLeadMail(lead, to, brandOf(overrides), cfg); lead.emailed = true; }
    catch (e) { console.error('Could not send the enquiry email:', e.message); }
  }
  let saved = false;
  if (hasBlob()) { try { await writeJson(`cms/leads/${lead.id}.json`, lead); saved = true; } catch (e) { console.error('Could not save the enquiry:', e.message); } }
  if (!saved && !lead.emailed) return send(res, 500, { error: 'Could not send your message. Please call or email us directly.' });
  send(res, 200, { ok: true, emailed: lead.emailed });
}
function safeParse(s) { try { return JSON.parse(s); } catch { return {}; } }

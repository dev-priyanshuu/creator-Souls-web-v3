// Admin: email (SMTP) settings. GET reads, PUT saves, DELETE removes, POST sends a test email.
import { send, methodOnly, authed, hasBlob, readJson } from '../_lib.js';
import { mailConfigured, resolveMail, publicMail, readMailInput, seal, sendTestMail, mailProblem, recipient, brandOf } from '../_mail.js';
import { loadStored, saveStored, clearStored, loadCfg } from '../_mailstore.js';

const overridesOf = async () => (hasBlob() ? readJson('cms/content.json', {}) : {});

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'GET', 'PUT', 'DELETE', 'POST')) return;
  if (!authed(req, res)) return;
  try {
    const overrides = await overridesOf();
    const to = recipient(overrides);
    if (req.method === 'GET') return send(res, 200, publicMail(await loadCfg(), to));
    if (!hasBlob()) return send(res, 503, { error: 'Connect a Blob store to this project first, so the settings can be saved.' });
    if (req.method === 'PUT') {
      const old = await loadStored();
      const r = readMailInput(req.body, old && old.pass ? { pass: resolveMail(old, process.env.CMS_SECRET).pass } : null);
      if (r.error) return send(res, 400, { error: r.error });
      await saveStored({ ...r.value, pass: seal(r.value.pass, process.env.CMS_SECRET) });
      return send(res, 200, publicMail(await loadCfg(), to));
    }
    if (req.method === 'DELETE') { await clearStored(); return send(res, 200, publicMail(await loadCfg(), to)); }
    // POST: test email
    const cfg = await loadCfg();
    if (!to) return send(res, 400, { error: 'Set a real email address first (Contact & brand → Email address).' });
    if (!mailConfigured(cfg)) return send(res, 400, { error: 'Save the mail settings first.' });
    try { await sendTestMail(to, brandOf(overrides), cfg); send(res, 200, { ok: true, to }); }
    catch (e) { send(res, 502, { error: mailProblem(e) }); }
  } catch (e) { send(res, 500, { error: e.message }); }
}

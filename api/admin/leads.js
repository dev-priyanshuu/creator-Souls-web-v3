// Admin: list and delete enquiries.
import { send, methodOnly, authed, hasBlob, listBlobs, readJson, deleteBlobs } from '../_lib.js';
import { publicMail, recipient, resolveMail } from '../_mail.js';
import { loadCfg } from '../_mailstore.js';

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'GET', 'DELETE')) return;
  if (!authed(req, res)) return;
  if (!hasBlob()) return send(res, 200, { leads: [], mail: publicMail(resolveMail(null), '') });
  try {
    if (req.method === 'DELETE') {
      const id = String(req.query.id || '').replace(/[^\w.-]/g, '');
      const b = (await listBlobs(`cms/leads/${id}.json`, 5)).find((x) => x.pathname === `cms/leads/${id}.json`);
      if (!id || !b) return send(res, 404, { error: 'Not found' });
      await deleteBlobs([b.url]);
      return send(res, 200, { ok: true });
    }
    const all = (await listBlobs('cms/leads/', 1000)).sort((a, b) => (a.pathname < b.pathname ? 1 : -1)).slice(0, 200);
    const leads = (await Promise.all(all.map(async (b) => { try { return await (await fetch(b.url, { cache: 'no-store' })).json(); } catch { return null; } }))).filter(Boolean);
    const overrides = await readJson('cms/content.json', {});
    send(res, 200, { leads, mail: publicMail(await loadCfg(), recipient(overrides)) });
  } catch (e) { send(res, 500, { error: e.message }); }
}

import { send, methodOnly, authed, hasBlob, readJson, writeJson, snapshot } from '../_lib.js';

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'GET', 'PUT')) return;
  if (!authed(req, res)) return;
  if (!hasBlob()) return send(res, 503, { error: 'No Blob store is connected to this project yet (Vercel, Storage, Create Blob store).' });
  try {
    if (req.method === 'GET') return send(res, 200, { overrides: await readJson('cms/content.json', {}) });
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
    const { set = {}, unset = [] } = body || {};
    if (typeof set !== 'object' || !Array.isArray(unset)) return send(res, 400, { error: 'Bad request' });
    const cur = await readJson('cms/content.json', {});
    await snapshot();
    for (const [k, v] of Object.entries(set)) { if (/^[\w.]+$/.test(k) && typeof v === 'string') cur[k] = v; }
    for (const k of unset) delete cur[k];
    await writeJson('cms/content.json', cur);
    send(res, 200, { overrides: cur });
  } catch (e) { send(res, 500, { error: 'Could not reach storage: ' + e.message }); }
}

import { send, methodOnly, authed, hasBlob, readJson, writeJson, snapshot } from '../_lib.js';

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'POST')) return;
  if (!authed(req, res)) return;
  if (!hasBlob()) return send(res, 503, { error: 'No Blob store is connected to this project yet.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  const id = String((body && body.id) || '');
  if (!/^[\w-]+$/.test(id)) return send(res, 400, { error: 'Bad id' });
  try {
    const data = await readJson(`cms/history/${id}.json`, null);
    if (data === null) return send(res, 404, { error: 'Not found' });
    await snapshot();
    await writeJson('cms/content.json', data);
    send(res, 200, { overrides: data });
  } catch (e) { send(res, 500, { error: e.message }); }
}

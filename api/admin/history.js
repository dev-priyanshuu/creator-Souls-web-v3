import { send, methodOnly, authed, hasBlob, listBlobs } from '../_lib.js';

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'GET')) return;
  if (!authed(req, res)) return;
  if (!hasBlob()) return send(res, 200, { items: [] });
  try {
    const all = await listBlobs('cms/history/');
    const items = all.map((b) => b.pathname.replace(/^cms\/history\//, '').replace(/\.json$/, '')).sort().reverse().map((id) => ({ id, fields: null }));
    send(res, 200, { items });
  } catch (e) { send(res, 500, { error: e.message }); }
}

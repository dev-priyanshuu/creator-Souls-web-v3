import { send, methodOnly, authed, hasBlob, listBlobs, deleteBlobs, IMG, VID } from '../_lib.js';

export default async function handler(req, res) {
  if (!methodOnly(req, res, 'GET', 'DELETE')) return;
  if (!authed(req, res)) return;
  try {
    if (req.method === 'DELETE') {
      const name = String((req.query && req.query.name) || '');
      if (!name.startsWith('uploads/') || name.includes('..')) return send(res, 404, { error: 'Not found' });
      const hit = (await listBlobs(name, 10)).find((b) => b.pathname === name);
      if (!hit) return send(res, 404, { error: 'Not found' });
      await deleteBlobs([hit.url]);
      return send(res, 200, { ok: true });
    }
    const uploads = hasBlob()
      ? (await listBlobs('uploads/')).map((b) => ({
        url: b.url, name: b.pathname, size: b.size, source: 'upload', mtime: +new Date(b.uploadedAt),
        type: IMG.test(b.pathname) ? 'image' : VID.test(b.pathname) ? 'video' : null,
      })).filter((i) => i.type).sort((a, b) => b.mtime - a.mtime)
      : [];
    let site = [];
    try {   // the files that ship with the site are listed in a manifest made at build time
      const r = await fetch(`https://${req.headers.host}/media-manifest.json`);
      if (r.ok) site = await r.json();
    } catch { /* optional */ }
    send(res, 200, { items: [...uploads, ...site] });
  } catch (e) { send(res, 500, { error: e.message }); }
}

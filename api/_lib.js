// Shared helpers for the Vercel functions that power the admin on Vercel.
// (On your own computer the same admin is served by server/index.js; these files are only used on Vercel.)
// Files starting with "_" are not turned into routes by Vercel.
import crypto from 'node:crypto';

// Tests can swap the real Blob client for an in-memory one.
const blob = async () => globalThis.__CMS_BLOB__ || (await import('@vercel/blob'));
export const hasBlob = () => !!(globalThis.__CMS_BLOB__ || process.env.BLOB_READ_WRITE_TOKEN);

export function send(res, status, body) {
  res.setHeader('Cache-Control', 'no-store');
  res.status(status).json(body);
}
export function methodOnly(req, res, ...methods) {
  if (methods.includes(req.method)) return true;
  res.setHeader('Allow', methods.join(', '));
  send(res, 405, { error: 'Method not allowed' });
  return false;
}

/* ---------- sign-in: one password from the CMS_PASSWORD setting, stateless tokens signed with CMS_SECRET ---------- */
export const configured = () => !!(process.env.CMS_PASSWORD && process.env.CMS_SECRET);
export function notConfigured(res) {
  send(res, 503, { error: 'The admin is not set up on this host yet. In Vercel, add the environment variables CMS_PASSWORD and CMS_SECRET, connect a Blob store, then redeploy.' });
}
const sign = (payload) => crypto.createHmac('sha256', process.env.CMS_SECRET || '').update(payload).digest('base64url');
export function makeToken() {
  const expiresAt = Date.now() + 7 * 24 * 3600 * 1000;
  const payload = Buffer.from(JSON.stringify({ exp: expiresAt })).toString('base64url');
  return { token: `${payload}.${sign(payload)}`, expiresAt };
}
export function verifyToken(token) {
  if (!configured() || !token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const good = sign(payload);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
  try { return JSON.parse(Buffer.from(payload, 'base64url').toString()).exp > Date.now(); } catch { return false; }
}
export function authed(req, res) {
  if (!configured()) { notConfigured(res); return false; }
  const h = req.headers.authorization || '';
  if (verifyToken(h.startsWith('Bearer ') ? h.slice(7) : '')) return true;
  send(res, 401, { error: 'Not signed in' });
  return false;
}
export function passwordOk(pw) {
  const a = crypto.createHash('sha256').update(String(pw)).digest();
  const b = crypto.createHash('sha256').update(String(process.env.CMS_PASSWORD || '')).digest();
  return crypto.timingSafeEqual(a, b);
}

/* ---------- storage: small JSON files in Vercel Blob ---------- */
export async function listBlobs(prefix, limit = 1000) {
  const { list } = await blob();
  const out = []; let cursor;
  do {
    const r = await list({ prefix, limit: Math.min(limit, 1000), cursor });
    out.push(...r.blobs); cursor = r.cursor;
  } while (cursor && out.length < limit);
  return out;
}
export async function readJson(pathname, fallback) {
  const b = (await listBlobs(pathname, 10)).find((x) => x.pathname === pathname);
  if (!b) return fallback;
  const r = await fetch(b.url + (b.url.includes('?') ? '&' : '?') + 't=' + Date.now(), { cache: 'no-store' });
  if (!r.ok) return fallback;
  try { return await r.json(); } catch { return fallback; }
}
export async function writeJson(pathname, obj) {
  const { put } = await blob();
  await put(pathname, JSON.stringify(obj), { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType: 'application/json', cacheControlMaxAge: 60 });
}
export async function deleteBlobs(urls) { const { del } = await blob(); if (urls.length) await del(urls); }

// keep the last 30 versions of the content, like the local server does
export async function snapshot() {
  const cur = await readJson('cms/content.json', null);
  if (cur === null) return;
  await writeJson(`cms/history/${new Date().toISOString().replace(/[:.]/g, '-')}.json`, cur);
  const all = (await listBlobs('cms/history/')).sort((a, b) => (a.pathname < b.pathname ? -1 : 1));
  await deleteBlobs(all.slice(0, Math.max(0, all.length - 30)).map((b) => b.url));
}

export const IMG = /\.(jpe?g|png|webp|gif|avif|svg)$/i;
export const VID = /\.(mp4|webm|mov|m4v)$/i;

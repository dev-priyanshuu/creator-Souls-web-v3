import { send, methodOnly, configured, notConfigured, passwordOk, makeToken } from './_lib.js';

const fails = new Map(); // best effort, per running instance; add a Vercel Firewall rate limit for a hard guarantee
export default function handler(req, res) {
  if (!methodOnly(req, res, 'POST')) return;
  if (!configured()) return notConfigured(res);
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '').split(',')[0].trim();
  const now = Date.now();
  const recent = (fails.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  if (recent.length >= 8) return send(res, 429, { error: 'Too many attempts. Try again in a few minutes.' });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch { body = {}; } }
  if (!passwordOk(body && body.password)) { recent.push(now); fails.set(ip, recent); return send(res, 401, { error: 'Wrong password' }); }
  fails.delete(ip);
  send(res, 200, makeToken());
}

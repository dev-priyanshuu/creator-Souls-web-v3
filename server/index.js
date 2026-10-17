// CMS + static server for the site.
//   - GET  /api/content              public: the edited values the site layers over its defaults
//   - POST /api/login                password -> token
//   - POST /api/contact              public: contact / join forms -> saved to data/leads.json and emailed (if SMTP is set)
//   - /api/admin/*                   token required: save content, upload/list/delete media, history, password
//   - /uploads/*                     uploaded images and videos
//   - everything else                the built React app (dist/) with SPA fallback
import express from 'express';
import multer from 'multer';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { mailConfigured, resolveMail, publicMail, readMailInput, seal, sendTestMail, mailProblem, recipient, brandOf, readLead, tooMany, sendLeadMail } from '../api/_mail.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const DATA = path.join(__dirname, 'data');
const UPLOADS = path.join(__dirname, 'uploads');
const TMP = path.join(__dirname, 'tmp');
const HISTORY = path.join(DATA, 'history');
const DIST = path.join(ROOT, 'dist');
const PUBLIC = path.join(ROOT, 'public');
// Settings from the .env file next to package.json (a tiny reader, no extra package). Real environment variables win.
try {
  for (const line of fs.readFileSync(path.join(ROOT, '.env'), 'utf8').split(/\r?\n/)) {
    const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!m || line.trim().startsWith('#')) continue;
    const v = m[2].replace(/^(["'])(.*)\1$/, '$2');
    if (v !== '' && process.env[m[1]] === undefined) process.env[m[1]] = v;
  }
} catch { /* no .env file: fine */ }

const PORT = Number(process.env.PORT || 4000);

for (const d of [DATA, UPLOADS, TMP, HISTORY]) fs.mkdirSync(d, { recursive: true });

// ---------- small file-backed stores ----------
const readJson = (f, fallback) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return fallback; } };
const writeJsonAtomic = (f, obj) => {
  const tmp = f + '.' + process.pid + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(obj, null, 1));
  fs.renameSync(tmp, f);
};
const CONTENT_FILE = path.join(DATA, 'content.json');
const LEADS_FILE = path.join(DATA, 'leads.json');
const MAIL_FILE = path.join(DATA, 'mail.json');   // SMTP settings saved from the admin; the password is encrypted
const ADMIN_FILE = path.join(DATA, 'admin.json');
const SECRET_FILE = path.join(DATA, 'secret.key');

let secret;
if (process.env.CMS_SECRET) secret = Buffer.from(process.env.CMS_SECRET);          // same value as on Vercel, if set in .env
else if (fs.existsSync(SECRET_FILE)) secret = fs.readFileSync(SECRET_FILE);
else { secret = crypto.randomBytes(32); fs.writeFileSync(SECRET_FILE, secret, { mode: 0o600 }); }

const mailCfg = () => resolveMail(readJson(MAIL_FILE, null), secret);

const hashPw = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
function setPassword(pw) {
  const salt = crypto.randomBytes(16).toString('hex');
  writeJsonAtomic(ADMIN_FILE, { salt, hash: hashPw(pw, salt), version: Date.now() });
}
if (!fs.existsSync(ADMIN_FILE)) {
  const initial = process.env.CMS_PASSWORD || crypto.randomBytes(9).toString('base64url');
  setPassword(initial);
  console.log('\n  First run: admin password created.');
  console.log(`  Admin password: ${initial}`);
  console.log('  Log in at /admin and change it under Settings -> Password.\n');
}
const adminRecord = () => readJson(ADMIN_FILE, null);
// CMS_PASSWORD in .env is the admin password here too (like on Vercel). If it differs from the saved one, it wins.
if (process.env.CMS_PASSWORD) {
  const rec = adminRecord();
  if (rec && hashPw(process.env.CMS_PASSWORD, rec.salt) !== rec.hash) {
    setPassword(process.env.CMS_PASSWORD);
    console.log('  Admin password set from CMS_PASSWORD in .env\n');
  }
}

// ---------- auth ----------
const b64 = (b) => Buffer.from(b).toString('base64url');
const sign = (payload) => crypto.createHmac('sha256', secret).update(payload).digest('base64url');
function makeToken() {
  const rec = adminRecord();
  const payload = b64(JSON.stringify({ exp: Date.now() + 7 * 24 * 3600 * 1000, v: rec.version }));
  return { token: `${payload}.${sign(payload)}`, expiresAt: Date.now() + 7 * 24 * 3600 * 1000 };
}
function verifyToken(token) {
  if (!token || !token.includes('.')) return false;
  const [payload, sig] = token.split('.');
  const good = sign(payload);
  if (sig.length !== good.length || !crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(good))) return false;
  try {
    const { exp, v } = JSON.parse(Buffer.from(payload, 'base64url').toString());
    return exp > Date.now() && v === adminRecord().version;
  } catch { return false; }
}
const requireAuth = (req, res, next) => {
  const h = req.headers.authorization || '';
  if (verifyToken(h.startsWith('Bearer ') ? h.slice(7) : '')) return next();
  res.status(401).json({ error: 'Not signed in' });
};

const fails = new Map(); // ip -> [timestamps]
function tooManyFails(ip) {
  const now = Date.now();
  const list = (fails.get(ip) || []).filter((t) => now - t < 10 * 60 * 1000);
  fails.set(ip, list);
  return list.length >= 8;
}

// ---------- app ----------
const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '5mb' }));

app.get('/api/content', (req, res) => {
  res.set('Cache-Control', 'no-store');
  res.json({ overrides: readJson(CONTENT_FILE, {}) });
});

// ---------- contact forms ----------
app.post('/api/contact', async (req, res) => {
  res.set('Cache-Control', 'no-store');
  if (tooMany(req.ip)) return res.status(429).json({ error: 'Too many messages. Please try again in a few minutes.' });
  const r = readLead(req.body);
  if (r.spam) return res.json({ ok: true });                       // bots get a silent "ok"
  if (r.error) return res.status(400).json({ error: r.error });
  const { lead } = r;
  const overrides = readJson(CONTENT_FILE, {});
  const to = recipient(overrides);
  const cfg = mailCfg();
  if (to && mailConfigured(cfg)) {
    try { await sendLeadMail(lead, to, brandOf(overrides), cfg); lead.emailed = true; }
    catch (e) { console.error('Could not send the enquiry email:', e.message); }
  }
  try {
    const all = readJson(LEADS_FILE, []);
    all.unshift(lead);
    writeJsonAtomic(LEADS_FILE, all.slice(0, 1000));
  } catch (e) {
    if (!lead.emailed) return res.status(500).json({ error: 'Could not save your message. Please call or email us directly.' });
  }
  res.json({ ok: true, emailed: lead.emailed });
});

app.post('/api/login', (req, res) => {
  const ip = req.ip;
  if (tooManyFails(ip)) return res.status(429).json({ error: 'Too many attempts. Try again in a few minutes.' });
  const rec = adminRecord();
  const pw = String(req.body?.password || '');
  const ok = rec && crypto.timingSafeEqual(Buffer.from(hashPw(pw, rec.salt), 'hex'), Buffer.from(rec.hash, 'hex'));
  if (!ok) { fails.get(ip).push(Date.now()); return res.status(401).json({ error: 'Wrong password' }); }
  fails.delete(ip);
  res.json(makeToken());
});

const admin = express.Router();
admin.use(requireAuth);

admin.get('/content', (req, res) => res.json({ overrides: readJson(CONTENT_FILE, {}) }));

function snapshot() {
  if (!fs.existsSync(CONTENT_FILE)) return;
  const id = new Date().toISOString().replace(/[:.]/g, '-');
  fs.copyFileSync(CONTENT_FILE, path.join(HISTORY, `${id}.json`));
  const all = fs.readdirSync(HISTORY).sort();
  all.slice(0, Math.max(0, all.length - 30)).forEach((f) => fs.unlinkSync(path.join(HISTORY, f)));
}

admin.put('/content', (req, res) => {
  const { set = {}, unset = [] } = req.body || {};
  if (typeof set !== 'object' || !Array.isArray(unset)) return res.status(400).json({ error: 'Bad request' });
  const cur = readJson(CONTENT_FILE, {});
  snapshot();
  for (const [k, v] of Object.entries(set)) {
    if (!/^[\w.]+$/.test(k) || typeof v !== 'string') continue;
    cur[k] = v;
  }
  for (const k of unset) delete cur[k];
  writeJsonAtomic(CONTENT_FILE, cur);
  res.json({ overrides: cur });
});

admin.get('/history', (req, res) => {
  const items = fs.readdirSync(HISTORY).filter((f) => f.endsWith('.json')).sort().reverse().map((f) => ({
    id: f.replace(/\.json$/, ''),
    fields: Object.keys(readJson(path.join(HISTORY, f), {})).length,
  }));
  res.json({ items });
});
admin.post('/restore', (req, res) => {
  const id = String(req.body?.id || '');
  if (!/^[\w-]+$/.test(id)) return res.status(400).json({ error: 'Bad id' });
  const f = path.join(HISTORY, `${id}.json`);
  if (!fs.existsSync(f)) return res.status(404).json({ error: 'Not found' });
  snapshot();
  const data = readJson(f, {});
  writeJsonAtomic(CONTENT_FILE, data);
  res.json({ overrides: data });
});

admin.post('/password', (req, res) => {
  const { current = '', next = '' } = req.body || {};
  const rec = adminRecord();
  const ok = crypto.timingSafeEqual(Buffer.from(hashPw(String(current), rec.salt), 'hex'), Buffer.from(rec.hash, 'hex'));
  if (!ok) return res.status(403).json({ error: 'Current password is wrong' });
  if (String(next).length < 8) return res.status(400).json({ error: 'Use at least 8 characters' });
  setPassword(String(next));
  res.json(makeToken());
});

// ---------- media ----------
const IMG = /\.(jpe?g|png|webp|gif|avif|svg)$/i;
const VID = /\.(mp4|webm|mov|m4v|avi|mkv)$/i;
const upload = multer({
  storage: multer.diskStorage({
    destination: TMP,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(8).toString('hex') + path.extname(file.originalname).toLowerCase()),
  }),
  limits: { fileSize: 1024 * 1024 * 1024 },
  fileFilter: (req, file, cb) => (IMG.test(file.originalname) || VID.test(file.originalname) ? cb(null, true) : cb(new Error('Only images and videos are allowed'))),
});

const run = (cmd, args) => new Promise((resolve) => {
  const p = spawn(cmd, args, { stdio: 'ignore' });
  p.on('error', () => resolve(false));
  p.on('close', (code) => resolve(code === 0));
});
const slug = (name) => path.basename(name, path.extname(name)).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 48) || 'file';

admin.post('/upload', upload.single('file'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file received' });
  const f = req.file;
  const stamp = Date.now().toString(36);
  try {
    if (IMG.test(f.originalname)) {
      const name = `${slug(f.originalname)}-${stamp}${path.extname(f.originalname).toLowerCase()}`;
      fs.renameSync(f.path, path.join(UPLOADS, name));
      return res.json({ url: `/uploads/${name}`, name, type: 'image', size: fs.statSync(path.join(UPLOADS, name)).size });
    }
    // Videos are converted to a web-friendly H.264 MP4 (phone .mov files often will not play in browsers as-is).
    const base = `${slug(f.originalname)}-${stamp}`;
    const out = path.join(UPLOADS, `${base}.mp4`);
    const poster = path.join(UPLOADS, `${base}-poster.jpg`);
    const converted = await run('ffmpeg', ['-y', '-i', f.path, '-vf', "scale='min(1280,iw)':-2", '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '24',
      '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-c:a', 'aac', '-b:a', '128k', out]);
    let finalName = `${base}.mp4`;
    if (!converted) {
      // ffmpeg missing or failed: keep the original so the upload is not lost
      finalName = `${base}${path.extname(f.originalname).toLowerCase()}`;
      fs.renameSync(f.path, path.join(UPLOADS, finalName));
    } else fs.unlinkSync(f.path);
    const hasPoster = converted && await run('ffmpeg', ['-y', '-ss', '1', '-i', out, '-frames:v', '1', '-vf', 'scale=720:-2', '-q:v', '3', poster]);
    res.json({
      url: `/uploads/${finalName}`, name: finalName, type: 'video', converted: !!converted,
      poster: hasPoster ? `/uploads/${base}-poster.jpg` : null,
      size: fs.statSync(path.join(UPLOADS, finalName)).size,
    });
  } catch (e) {
    try { fs.unlinkSync(f.path); } catch {}
    res.status(500).json({ error: 'Upload failed: ' + e.message });
  }
});

function listDir(dir, urlBase, source, depth = 0) {
  const out = [];
  if (!fs.existsSync(dir)) return out;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory() && depth < 2) out.push(...listDir(full, `${urlBase}/${encodeURIComponent(e.name)}`, source, depth + 1));
    else if (IMG.test(e.name) || VID.test(e.name)) {
      const st = fs.statSync(full);
      out.push({ url: `${urlBase}/${encodeURIComponent(e.name)}`, name: e.name, type: IMG.test(e.name) ? 'image' : 'video', size: st.size, source, mtime: st.mtimeMs });
    }
  }
  return out;
}
admin.get('/media', (req, res) => {
  const site = fs.existsSync(DIST) ? DIST : PUBLIC;
  const uploads = listDir(UPLOADS, '/uploads', 'upload').sort((a, b) => b.mtime - a.mtime);
  const siteFiles = ['assets', 'edits', 'shoots'].flatMap((d) => listDir(path.join(site, d), `/${d}`, 'site'));
  res.json({ items: [...uploads, ...siteFiles] });
});
admin.delete('/media', (req, res) => {
  const name = path.basename(String(req.query.name || ''));
  const f = path.join(UPLOADS, name);
  if (!name || !f.startsWith(UPLOADS + path.sep) || !fs.existsSync(f)) return res.status(404).json({ error: 'Not found' });
  fs.unlinkSync(f);
  res.json({ ok: true });
});

// ---- email sending (SMTP) settings ----
admin.get('/mail', (req, res) => res.json(publicMail(mailCfg(), recipient(readJson(CONTENT_FILE, {})))));
admin.put('/mail', (req, res) => {
  const old = readJson(MAIL_FILE, null);
  const r = readMailInput(req.body, old && old.pass ? { pass: resolveMail(old, secret).pass } : null);
  if (r.error) return res.status(400).json({ error: r.error });
  writeJsonAtomic(MAIL_FILE, { ...r.value, pass: seal(r.value.pass, secret) });
  res.json(publicMail(mailCfg(), recipient(readJson(CONTENT_FILE, {}))));
});
admin.delete('/mail', (req, res) => {
  try { fs.unlinkSync(MAIL_FILE); } catch { /* nothing saved */ }
  res.json(publicMail(mailCfg(), recipient(readJson(CONTENT_FILE, {}))));
});
admin.post(['/mail', '/mail/test'], async (req, res) => {
  const overrides = readJson(CONTENT_FILE, {});
  const to = recipient(overrides), cfg = mailCfg();
  if (!to) return res.status(400).json({ error: 'Set a real email address first (Contact & brand → Email address).' });
  if (!mailConfigured(cfg)) return res.status(400).json({ error: 'Save the mail settings first.' });
  try { await sendTestMail(to, brandOf(overrides), cfg); res.json({ ok: true, to }); }
  catch (e) { res.status(502).json({ error: mailProblem(e) }); }
});

admin.get('/leads', (req, res) => {
  const overrides = readJson(CONTENT_FILE, {});
  res.json({ leads: readJson(LEADS_FILE, []), mail: publicMail(mailCfg(), recipient(overrides)) });
});
admin.delete('/leads', (req, res) => {
  const id = String(req.query.id || '');
  const all = readJson(LEADS_FILE, []);
  const next = all.filter((l) => l.id !== id);
  if (next.length === all.length) return res.status(404).json({ error: 'Not found' });
  writeJsonAtomic(LEADS_FILE, next);
  res.json({ ok: true });
});

app.use('/api/admin', admin);
app.use('/api', (req, res) => res.status(404).json({ error: 'Not found' }));

// multer / other errors as JSON
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  res.status(err.code === 'LIMIT_FILE_SIZE' ? 413 : 400).json({ error: err.message || 'Request failed' });
});

// uploaded files: never let them run as pages or scripts
app.use('/uploads', express.static(UPLOADS, {
  setHeaders: (res) => {
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "default-src 'none'; img-src 'self' data:; media-src 'self'; style-src 'unsafe-inline'; sandbox");
  },
}));

if (fs.existsSync(DIST)) {
  // the concept websites are plain folders with their own index.html
  app.use('/showcase', express.static(path.join(DIST, 'showcase'), { index: 'index.html', maxAge: '1h' }));
  app.use(express.static(DIST, { index: false, maxAge: '1h' }));
  app.get('*', (req, res) => { res.set('Cache-Control', 'no-cache'); res.sendFile(path.join(DIST, 'index.html')); });
} else {
  app.get('/', (req, res) => res.type('text').send('API is running. Run "npm run build" to serve the site from here, or use "npm run dev".'));
}

app.listen(PORT, () => console.log(`  Site + CMS on http://localhost:${PORT}   (admin: /admin)`));

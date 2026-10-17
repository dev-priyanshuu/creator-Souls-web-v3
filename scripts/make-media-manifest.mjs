// Lists the images and videos that ship with the site so the admin's library can show them on Vercel,
// where there is no folder to read at run time. Runs before every build.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PUB = path.join(ROOT, 'public');
const IMG = /\.(jpe?g|png|webp|gif|avif|svg)$/i, VID = /\.(mp4|webm|mov|m4v)$/i;
const items = [];
function walk(dir, urlBase, depth = 0) {
  if (!fs.existsSync(dir)) return;
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, e.name);
    if (e.isDirectory() && depth < 2) walk(full, `${urlBase}/${encodeURIComponent(e.name)}`, depth + 1);
    else if (IMG.test(e.name) || VID.test(e.name)) {
      const st = fs.statSync(full);
      items.push({ url: `${urlBase}/${encodeURIComponent(e.name)}`, name: e.name, type: IMG.test(e.name) ? 'image' : 'video', size: st.size, source: 'site', mtime: st.mtimeMs });
    }
  }
}
for (const d of ['assets', 'edits', 'shoots']) walk(path.join(PUB, d), `/${d}`);
fs.writeFileSync(path.join(PUB, 'media-manifest.json'), JSON.stringify(items));
console.log(`media manifest: ${items.length} files`);

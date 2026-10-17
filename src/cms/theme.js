// Theme engine: turns a handful of choices (accent, section colours, fonts, corners) into the CSS variables the site is built on.
import defaults from './defaults.json';

export const THEME_KEYS = ['theme.accent', 'theme.darkBg', 'theme.darkInk', 'theme.lightBg', 'theme.lightInk', 'theme.navBg', 'theme.headingFont', 'theme.bodyFont', 'theme.corners'];

export const PRESETS = [
  { id: 'lime-night', name: 'Lime Night', v: { accent: '#7CFF3C', darkBg: '#0A0B09', darkInk: '#F3F5EE', lightBg: '#F6F7F3', lightInk: '#0B0D0A', navBg: '#F3F5EE' } },
  { id: 'ocean', name: 'Ocean Blue', v: { accent: '#3DA5FF', darkBg: '#07101C', darkInk: '#EAF2FB', lightBg: '#F2F7FC', lightInk: '#0A1626', navBg: '#EAF2FB' } },
  { id: 'sunset', name: 'Sunset Orange', v: { accent: '#FF7A2F', darkBg: '#120A06', darkInk: '#FFF3EA', lightBg: '#FFF7F0', lightInk: '#1E0F06', navBg: '#FFF3EA' } },
  { id: 'purple', name: 'Royal Purple', v: { accent: '#A56BFF', darkBg: '#0D0A14', darkInk: '#F2EEFB', lightBg: '#F6F3FC', lightInk: '#150F24', navBg: '#F2EEFB' } },
  { id: 'rose', name: 'Rose Pink', v: { accent: '#FF4D8D', darkBg: '#130810', darkInk: '#FFEEF4', lightBg: '#FFF4F8', lightInk: '#220B16', navBg: '#FFEEF4' } },
  { id: 'gold', name: 'Midnight Gold', v: { accent: '#FFC93C', darkBg: '#0B0B0F', darkInk: '#F6F3EA', lightBg: '#FAF7EF', lightInk: '#14120B', navBg: '#F6F3EA' } },
  { id: 'clean-light', name: 'Clean Light', v: { accent: '#1FA34A', darkBg: '#FFFFFF', darkInk: '#101412', lightBg: '#F4F6F3', lightInk: '#101412', navBg: '#101412' } },
];

export const FONTS = [
  { name: 'Space Grotesk' }, { name: 'Inter' }, { name: 'Poppins' }, { name: 'Montserrat' }, { name: 'Sora' }, { name: 'Outfit' },
  { name: 'Manrope' }, { name: 'Plus Jakarta Sans' }, { name: 'DM Sans' }, { name: 'Syne' }, { name: 'Nunito Sans' }, { name: 'Lato' },
  { name: 'Playfair Display', serif: true }, { name: 'DM Serif Display', serif: true },
];

export const CORNERS = {
  sharp: { lg: '6px', md: '4px', sm: '2px', label: 'Sharp' },
  default: { lg: '28px', md: '18px', sm: '10px', label: 'Soft' },
  round: { lg: '40px', md: '28px', sm: '16px', label: 'Very round' },
};

/* ---- colour maths ---- */
const hex2rgb = (h) => { let s = String(h).replace('#', ''); if (s.length === 3) s = s.split('').map((c) => c + c).join(''); const n = parseInt(s, 16) || 0; return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgb2hex = (a) => '#' + a.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = hex2rgb(a); const y = hex2rgb(b); return rgb2hex(x.map((v, i) => v * (1 - t) + y[i] * t)); };
const lum = (h) => { const [r, g, b] = hex2rgb(h).map((v) => { const s = v / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const onColor = (h) => (lum(h) > 0.4 ? '#0B0D0A' : '#FFFFFF');
const rgba = (h, a) => `rgba(${hex2rgb(h).join(',')},${a})`;
const isHex = (s) => /^#[0-9a-f]{6}$/i.test(String(s));

const get = (values, k) => (isHex(values[k]) || !/(accent|Bg|Ink)$/.test(k) ? values[k] : defaults[k]) || defaults[k];

export function themeCss(values) {
  const t = (k) => get(values, `theme.${k}`);
  const accent = t('accent'); const dBg = t('darkBg'); const dInk = t('darkInk'); const lBg = t('lightBg'); const lInk = t('lightInk'); const navBg = t('navBg');
  const corner = CORNERS[t('corners')] || CORNERS.default;
  const font = (n) => { const f = FONTS.find((x) => x.name === n); return `'${n}', ${f && f.serif ? 'serif' : 'sans-serif'}`; };
  const dark = `--bg:${dBg};--bg-alt:${mix(dBg, dInk, 0.06)};--surface:${mix(dBg, dInk, 0.07)};--ink:${dInk};--ink-soft:${mix(dInk, dBg, 0.35)};--line:${rgba(dInk, 0.12)};`;
  const light = `--bg:${lBg};--bg-alt:${mix(lBg, lInk, 0.06)};--surface:${mix(lBg, '#FFFFFF', 0.7)};--ink:${lInk};--ink-soft:${mix(lInk, lBg, 0.3)};--line:${rgba(lInk, 0.1)};`;
  return `:root{--green:${accent};--green-dim:${mix(accent, '#000000', 0.15)};--green-glow:${rgba(accent, 0.35)};--green-rgb:${hex2rgb(accent).join(',')};--on-accent:${onColor(accent)};${dark}--nav-bg:${navBg};--nav-ink:${onColor(navBg)};--radius-lg:${corner.lg};--radius-md:${corner.md};--radius-sm:${corner.sm};--font-head:${font(t('headingFont'))};--font-body:${font(t('bodyFont'))};}
.band-dark{${dark}}
.band-light{${light}}`;
}

function loadFont(name) {
  if (!name || ['Space Grotesk', 'Inter'].includes(name)) return;
  const id = `cms-font-${name.replace(/\W+/g, '-')}`;
  if (document.getElementById(id)) return;
  const link = document.createElement('link');
  link.id = id; link.rel = 'stylesheet';
  link.href = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(name).replace(/%20/g, '+')}:wght@400;500;600;700;800&display=swap`;
  document.head.appendChild(link);
}

// Applies the theme to the page. With the original theme nothing is injected, so the site is exactly as designed.
export function applyTheme(values) {
  let el = document.getElementById('cms-theme');
  if (THEME_KEYS.every((k) => (values[k] ?? defaults[k]) === defaults[k])) { if (el) el.remove(); return; }
  loadFont(values['theme.headingFont']); loadFont(values['theme.bodyFont']);
  if (!el) { el = document.createElement('style'); el.id = 'cms-theme'; document.head.appendChild(el); }
  el.textContent = themeCss(values);
}

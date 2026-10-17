// Content layer: every text, image, video and link on the site is read from here.
// Defaults ship with the build (cms/defaults.json); anything edited in the admin
// is stored by the server and layered on top at load time.
import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import defaults from './defaults.json';
import schema from './schema.json';
import { encode, isNoise } from './marker.js';
import { applyTheme } from './theme.js';

// Inside the admin's preview frame the provider also tags content so clicks can be traced back to fields.
const FRAMED = typeof window !== 'undefined' && window.parent !== window;
const EDIT = FRAMED && new URLSearchParams(window.location.search).has('cms-edit');
const PREVIEW = EDIT || (FRAMED && new URLSearchParams(window.location.search).has('cms-preview'));

const Ctx = createContext(null);

const digits = (v) => String(v || '').replace(/[^\d+]/g, '');

// WhatsApp link: whatever is typed in the admin; empty or "#" falls back to a wa.me link built from phone number 1
function whatsappLink(values) {
  const raw = String(values['site.whatsapp'] || '').trim();
  const toWa = (v) => { const d = String(v).replace(/\D/g, ''); return d ? `https://wa.me/${d.length === 10 ? '91' + d : d}` : '#'; };
  if (raw && raw !== '#') return /^\+?[\d\s-]{8,}$/.test(raw) ? toWa(raw) : raw;
  return toWa(values['site.phone1']);
}
const lastPart = (url, host) => { const m = String(url || '').match(new RegExp(host + '/([^/?#]+)', 'i')); return m ? decodeURIComponent(m[1]).replace(/^@/, '') : ''; };

export function makeFill(values) {
  const brand = values['site.brand'] || '';
  const map = {
    brand,
    BRAND: brand.toUpperCase(),
    email: values['site.email'],
    phone1: values['site.phone1'],
    phone2: values['site.phone2'],
    phone1Tel: digits(values['site.phone1']),
    phone2Tel: digits(values['site.phone2']),
    whatsapp: whatsappLink(values),
    instagram: values['site.instagram'],
    facebook: values['site.facebook'],
    instagramHandle: lastPart(values['site.instagram'], 'instagram\\.com') ? '@' + lastPart(values['site.instagram'], 'instagram\\.com') : '',
    facebookName: lastPart(values['site.facebook'], 'facebook\\.com') || brand,
  };
  return (s) => (typeof s === 'string' ? s.replace(/\{\{(\w+)\}\}/g, (m, k) => (k in map ? map[k] : m)) : s);
}

export function mergeValues(overrides) {
  const out = { ...defaults };
  for (const [k, v] of Object.entries(overrides || {})) {
    if (v === null || v === undefined) continue;
    if (v === '' && /^(?:.+\.)?\d+$|logo|favicon/i.test(k) && typeof defaults[k] === 'string' && /\.(jpe?g|png|webp|gif|svg|mp4|webm|mov)$/i.test(defaults[k])) continue;
    out[k] = v;
  }
  return out;
}

export function ContentProvider({ children }) {
  const [overrides, setOverrides] = useState(null);
  const fromEditor = useRef(false);   // the admin has already sent its (possibly unsaved) values

  useEffect(() => {
    // If the server is unreachable (e.g. a static host) the bundled defaults are used.
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 2500);
    fetch('/api/content', { signal: ctrl.signal, cache: 'no-store' })
      .then((r) => (r.ok ? r.json() : { overrides: {} }))
      .then((d) => { if (!fromEditor.current) setOverrides(d.overrides || {}); })
      .catch(() => { if (!fromEditor.current) setOverrides({}); })
      .finally(() => clearTimeout(timer));
    return () => { clearTimeout(timer); ctrl.abort(); };
  }, []);

  const value = useMemo(() => {
    if (!overrides) return null;
    const values = mergeValues(overrides);
    const fill = makeFill(values);
    const read = (key) => fill(values[key] ?? defaults[key] ?? '');
    const c = !EDIT ? read : (key) => {
      const v = read(key);
      const f = schema.fields[key];
      if (!f) return v;
      if (f.type === 'image' || f.type === 'video') return `${v}#cms=${key}`;
      if ((f.type === 'text' || f.type === 'longtext') && !f.group && !isNoise(v)) return encode(key) + v;
      return v;
    };
    const m = EDIT ? (key, text) => encode(key) + text : (key, text) => text;
    return { values, fill, c, m };
  }, [overrides]);

  useLayoutEffect(() => { if (value) applyTheme(value.values); }, [value]);

  useEffect(() => {
    if (!PREVIEW) return undefined;
    const onMsg = (e) => {
      if (e.origin !== window.location.origin || e.source !== window.parent) return;
      if (e.data && e.data.type === 'cms-values') { fromEditor.current = true; setOverrides(e.data.overrides || {}); }
    };
    window.addEventListener('message', onMsg);
    window.parent.postMessage({ type: 'cms-ready' }, window.location.origin);
    if (EDIT) import('./editMode.js').then((m) => m.startEditMode());
    return () => window.removeEventListener('message', onMsg);
  }, []);
  useEffect(() => { if (EDIT && value) { window.__cmsValues = value.values; window.__cmsFill = value.fill; } }, [value]);

  useEffect(() => {
    if (!value) return;
    const { values } = value;
    const rotate = String(values['site.rotateWords'] || '').split(',').map((w) => w.trim()).filter(Boolean);
    window.__CMS_ROTATE__ = rotate;
    const icon = document.querySelector('link[rel="icon"]');
    if (icon && values['site.favicon']) icon.href = values['site.favicon'];
  }, [value]);

  // Hold the first paint until content is known so visitors never see defaults flash to edited text,
  // and so the page scripts always start against the final markup.
  if (!value) return null;
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useContent() {
  const v = useContext(Ctx);
  if (!v) throw new Error('useContent must be used inside <ContentProvider>');
  return v;
}

// Headings that animate word by word are stored as one sentence and split here.
export function SplitWords({ text }) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  return words.map((w, i) => (
    <span key={i}>
      {i > 0 ? ' ' : null}
      <span className="word-mask" style={{ transitionDelay: `${(0.05 + i * 0.06).toFixed(2)}s` }}>
        <span className="word-inner">{w}</span>
      </span>
    </span>
  ));
}

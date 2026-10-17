// Runs inside the preview iframe of the admin. Highlights whatever is editable under the pointer
// and reports clicks to the admin, which opens the matching editor. Nothing here runs on the live site.
import { decode } from './marker.js';

const MEDIA_ATTRS = ['src', 'data-src', 'data-lazy-src', 'data-glimpse-src', 'poster'];
const digits = (v) => String(v || '').replace(/[^\d+]/g, '');

const mediaKey = (el) => {
  for (const a of MEDIA_ATTRS) {
    const m = (el.getAttribute(a) || '').match(/#cms=([\w.]+)/);
    if (m) return m[1];
  }
  return null;
};

const squash = (s) => String(s).replace(/[\u2060\u200B\u200C]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

function keyForTextNode(node) {
  const own = decode(node.data);
  if (own.length) return own[0];
  // words of an animated heading are separate nodes: use the nearest block that holds exactly one field,
  // but only if that field's text really contains the words that were clicked
  const words = squash(node.data);
  let el = node.parentElement;
  for (let i = 0; i < 6 && el && el !== document.body; i += 1, el = el.parentElement) {
    const keys = [...new Set(decode(el.textContent))];
    if (keys.length === 1) {
      const vals = window.__cmsValues || {};
      const fill = window.__cmsFill || ((x) => x);
      return words && squash(fill(vals[keys[0]] ?? '')).includes(words) ? keys[0] : null;
    }
    if (keys.length > 1) return null;
  }
  return null;
}

const caretAt = (x, y) => {
  if (document.caretPositionFromPoint) {
    const p = document.caretPositionFromPoint(x, y);
    return p ? { node: p.offsetNode } : null;
  }
  const r = document.caretRangeFromPoint && document.caretRangeFromPoint(x, y);
  return r ? { node: r.startContainer } : null;
};

function textRects(node) {
  const r = document.createRange();
  r.selectNodeContents(node);
  return [...r.getClientRects()].filter((q) => q.width > 0 && q.height > 0);
}
const union = (rects) => {
  const l = Math.min(...rects.map((r) => r.left)); const t = Math.min(...rects.map((r) => r.top));
  const rr = Math.max(...rects.map((r) => r.right)); const b = Math.max(...rects.map((r) => r.bottom));
  return { left: l, top: t, width: rr - l, height: b - t };
};

function settingForLink(a) {
  const href = (a.getAttribute('href') || '').toLowerCase();
  const aria = (a.getAttribute('aria-label') || '').toLowerCase();
  const v = window.__cmsValues || {};
  if (href.startsWith('tel:')) return digits(href.slice(4)) === digits(v['site.phone2']) && digits(v['site.phone1']) !== digits(v['site.phone2']) ? 'site.phone2' : 'site.phone1';
  if (href.startsWith('mailto:')) return 'site.email';
  if (href.includes('instagram.com') || aria.includes('instagram')) return 'site.instagram';
  if (href.includes('facebook.com') || aria.includes('facebook')) return 'site.facebook';
  if (href.includes('wa.me') || aria.includes('whatsapp')) return 'site.whatsapp';
  return null;
}

const invisible = (el) => {
  for (let n = el; n && n !== document.body; n = n.parentElement) {
    const cs = getComputedStyle(n);
    if (cs.opacity === '0' || cs.visibility === 'hidden' || cs.display === 'none') return true;
  }
  return false;
};

// Some text (big faded step numbers) is click-through on the page, so the normal hit test misses it.
function scanMarked(x, y) {
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  let best = null;
  while (walker.nextNode()) {
    const n = walker.currentNode;
    if (n.data.indexOf('\u2060') === -1 || !n.parentElement || n.parentElement.closest('[aria-hidden="true"]') || invisible(n.parentElement)) continue;
    const pr = n.parentElement.getBoundingClientRect();
    if (x < pr.left - 3 || x > pr.right + 3 || y < pr.top - 3 || y > pr.bottom + 3) continue;
    const rects = textRects(n);
    if (!rects.some((r) => x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3)) continue;
    const u = union(rects); const area = u.width * u.height;
    const key = decode(n.data)[0];
    // text that is covered by an unrelated element (another card in front of it) is not what was clicked
    const top = document.elementFromPoint(x, y); const tx = n.parentElement;
    const sameCard = top && top.closest && tx.closest && top.closest('.stack-card') && top.closest('.stack-card') === tx.closest('.stack-card');
    if (top && !(top === tx || tx.contains(top) || top.contains(tx) || sameCard)) continue;
    if (key && (!best || area < best.area)) best = { key, kind: 'text', rect: u, area };
  }
  return best;
}

function hit(x, y) {
  const under = document.elementFromPoint(x, y);
  if (under && under.closest && under.closest('[data-cms-lock]')) return null; // protected: not editable from the CMS
  const link = under && under.closest && under.closest('a');
  const setting = link && settingForLink(link);
  if (setting) return { setting, kind: 'setting', rect: link.getBoundingClientRect() };
  const rotating = under && under.closest && under.closest('.hero-heading .accent, #rotate-word');
  if (rotating) return { setting: 'site.rotateWords', kind: 'setting', rect: rotating.getBoundingClientRect() };
  // animated counters rewrite their own text, so they carry their field name on the element instead
  const counter = under && under.closest && under.closest('[data-cmskey]');
  if (counter) return { key: counter.getAttribute('data-cmskey'), kind: 'text', rect: counter.getBoundingClientRect() };
  const pos = caretAt(x, y);
  if (pos && pos.node && pos.node.nodeType === 3) {
    const rects = textRects(pos.node);
    if (rects.some((r) => x >= r.left - 3 && x <= r.right + 3 && y >= r.top - 3 && y <= r.bottom + 3)) {
      const key = keyForTextNode(pos.node);
      if (key) return { key, kind: 'text', rect: union(rects) };
    }
  }
  const scanned = scanMarked(x, y);
  if (scanned) return scanned;
  let best = null;
  document.querySelectorAll('img,video').forEach((el) => {
    const key = mediaKey(el);
    if (!key) return;
    const r = el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2 || x < r.left || x > r.right || y < r.top || y > r.bottom || invisible(el)) return;
    const area = r.width * r.height;
    if (!best || area < best.area) best = { key, kind: 'media', rect: r, area };
  });
  return best;
}

export function startEditMode() {
  if (window.__cmsEditing) return;
  window.__cmsEditing = true;

  const style = document.createElement('style');
  style.textContent = `
    #cms-hover{position:fixed;pointer-events:none;z-index:2147483646;border:2px dashed #7cc800;background:rgba(188,255,10,.16);border-radius:6px;display:none}
    #cms-hover b{position:absolute;left:-2px;top:-26px;background:#16181d;color:#fff;font:600 11.5px/1 -apple-system,Segoe UI,sans-serif;padding:6px 9px;border-radius:6px;white-space:nowrap;letter-spacing:0}
    #cms-hover.low b{top:auto;bottom:-26px}
    html.cms-pointing, html.cms-pointing *{cursor:pointer !important}
    .faq-a{max-height:none !important;padding-top:14px !important}
    /* scrolling strips: lay every item out flat and still so each one can be clicked */
    .tools-track,#testi-track,#growth-track{transform:none !important;flex-wrap:wrap !important;width:auto !important;max-width:100% !important;justify-content:center !important;row-gap:16px}
    .tools-track [data-clone],#testi-track [data-clone],#growth-track [data-clone],#testi-track [aria-hidden="true"],#growth-track [aria-hidden="true"],.tools-track [aria-hidden="true"]{display:none !important}
    .marquee-nav-btn{display:none !important}
  `;
  document.head.appendChild(style);
  const box = document.createElement('div');
  box.id = 'cms-hover';
  box.innerHTML = '<b></b>';
  document.body.appendChild(box);
  const label = box.firstChild;

  const LABEL = { text: '✎ Edit text', media: '✎ Replace picture or video', setting: '✎ Edit in Settings' };
  let frame = 0;
  const show = (h, e) => {
    const html = document.documentElement;
    if (!h) { box.style.display = 'none'; html.classList.remove('cms-pointing'); return; }
    const r = h.rect;
    box.style.display = 'block';
    box.style.left = `${r.left - 2}px`; box.style.top = `${r.top - 2}px`;
    box.style.width = `${r.width + 4}px`; box.style.height = `${r.height + 4}px`;
    box.classList.toggle('low', r.top < 34);
    label.textContent = LABEL[h.kind] + (h.kind === 'media' && h.key && /video|\.mp4/.test(h.key) ? '' : '');
    html.classList.add('cms-pointing');
  };

  document.addEventListener('mousemove', (e) => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => show(hit(e.clientX, e.clientY), e));
  }, true);
  document.addEventListener('mouseleave', () => show(null), true);
  document.addEventListener('scroll', () => show(null), true);

  const swallow = (e) => { e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation(); };
  document.addEventListener('click', (e) => {
    swallow(e);
    const h = hit(e.clientX, e.clientY);
    if (!h) { window.parent.postMessage({ type: 'cms-miss' }, location.origin); return; }
    window.parent.postMessage(h.kind === 'setting' ? { type: 'cms-pick', setting: h.setting } : { type: 'cms-pick', key: h.key, kind: h.kind }, location.origin);
  }, true);
  ['submit', 'dblclick', 'auxclick', 'contextmenu'].forEach((t) => document.addEventListener(t, swallow, true));
}

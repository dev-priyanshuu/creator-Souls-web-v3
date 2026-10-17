// Runs the site's own plain-DOM scripts (reveal-on-scroll, marquees, hero word
// rotator, video cards, forms) against the React-rendered markup, and tears
// down what they leave behind when the page unmounts.
import mainJs from './legacy/main.js?raw';

let generation = 0;
let bucket = [];

const rawWindowAdd = window.addEventListener.bind(window);
const rawDocumentAdd = document.addEventListener.bind(document);
const rawRAF = window.requestAnimationFrame.bind(window);
// React components (not legacy page scripts) that run their own animation loop use this unpatched version
window.__rawRAF = rawRAF;
const rawSetInterval = window.setInterval.bind(window);
const rawClearInterval = window.clearInterval.bind(window);

// The scripts were written to wait for DOMContentLoaded/load. By the time React
// has mounted both have already fired, so run those callbacks right away
// instead, and remember every other listener so it can be removed later.
function patchedAdd(target, rawAdd) {
  return function (type, fn, opts) {
    const handler = typeof fn === 'function' ? fn : fn && fn.handleEvent && fn.handleEvent.bind(fn);
    if (type === 'DOMContentLoaded' || (type === 'load' && target === window)) {
      if (handler) setTimeout(() => handler.call(target, new Event(type)), 0);
      return;
    }
    bucket.push([target, type, fn, opts]);
    return rawAdd(type, fn, opts);
  };
}
window.addEventListener = patchedAdd(window, rawWindowAdd);
document.addEventListener = patchedAdd(document, rawDocumentAdd);

// Animation loops re-schedule themselves forever; drop them once their page is gone.
window.requestAnimationFrame = (cb) => {
  const gen = generation;
  return rawRAF((t) => { if (gen === generation) cb(t); });
};
window.setInterval = (cb, ms, ...args) => {
  const gen = generation;
  const id = rawSetInterval((...a) => {
    if (gen !== generation) { rawClearInterval(id); return; }
    return typeof cb === 'function' ? cb(...a) : undefined;
  }, ms, ...args);
  return id;
};

const run = (code) => (0, eval)(code);

export function startLegacy(pageScript) {
  generation += 1;
  bucket = [];

  // Inline handlers (onclick="playYT(this)", onsubmit="...") are kept as data-on* attributes.
  ['click', 'submit', 'change', 'input'].forEach((type) => {
    document.addEventListener(type, (e) => {
      const el = e.target && e.target.closest ? e.target.closest(`[data-on${type}]`) : null;
      if (!el) return;
      try { new Function('event', el.getAttribute(`data-on${type}`)).call(el, e); }
      catch (err) { console.error(err); }
    });
  });

  try { run(mainJs); } catch (err) { console.error(err); }
  if (pageScript) {
    try { run(pageScript); } catch (err) { console.error(err); }
  }

  const mine = bucket;
  return () => {
    generation += 1;
    mine.forEach(([target, type, fn, opts]) => target.removeEventListener(type, fn, opts));
  };
}

// In the editor preview every editable string carries an invisible marker naming its field,
// so a click on the page can be traced back to the content it came from.
// The marker is 12 zero-width characters between two word-joiners; it never shows on screen.
import defaults from './defaults.json';

const KEYS = Object.keys(defaults);
const INDEX = new Map(KEYS.map((k, i) => [k, i]));
const RE = /⁠([​‌]{12})⁠/g;

export function encode(key) {
  const i = INDEX.get(key);
  if (i === undefined) return '';
  const bits = i.toString(2).padStart(12, '0');
  return '⁠' + [...bits].map((b) => (b === '1' ? '‌' : '​')).join('') + '⁠';
}

export function decode(str) {
  const out = [];
  for (const m of String(str).matchAll(RE)) {
    const i = parseInt([...m[1]].map((ch) => (ch === '‌' ? '1' : '0')).join(''), 2);
    if (KEYS[i]) out.push(KEYS[i]);
  }
  return out;
}

// Symbols such as ▶ ↗ ★ are decoration, not content.
export const isNoise = (s) => !/[\p{L}\p{N}]/u.test(String(s));

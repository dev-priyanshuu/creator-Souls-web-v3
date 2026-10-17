import { useEffect } from 'react';

// Adds previous / next buttons to the swipeable video rails on the Work page.
// The rails scroll natively (touch, trackpad, wheel); the buttons are for mouse users.
export default function RailArrows() {
  useEffect(() => {
    const added = [];
    const rails = document.querySelectorAll('.edits-grid, .shoots-uniform-grid');
    rails.forEach((rail) => {
      const head = rail.previousElementSibling;
      if (!head) return;
      const box = document.createElement('div');
      box.className = 'rail-arrows';
      const mk = (dir, label, d) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.setAttribute('aria-label', label);
        b.innerHTML = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
        b.addEventListener('click', () => {
          const step = Math.max(240, rail.clientWidth * 0.8) * dir;
          rail.scrollBy({ left: step, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
        });
        return b;
      };
      const prev = mk(-1, 'Scroll back', 'M15 6l-6 6 6 6');
      const next = mk(1, 'Scroll forward', 'M9 6l6 6-6 6');
      box.append(prev, next);
      head.appendChild(box);
      const sync = () => {
        const max = rail.scrollWidth - rail.clientWidth - 2;
        prev.disabled = rail.scrollLeft <= 2;
        next.disabled = rail.scrollLeft >= max;
        box.hidden = max <= 0;
      };
      rail.addEventListener('scroll', sync, { passive: true });
      window.addEventListener('resize', sync);
      const t = setTimeout(sync, 400);
      added.push(() => { clearTimeout(t); rail.removeEventListener('scroll', sync); window.removeEventListener('resize', sync); box.remove(); });
    });
    return () => added.forEach((f) => f());
  }, []);
  return null;
}

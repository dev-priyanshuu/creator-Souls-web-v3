import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useContent } from '../cms/ContentContext.jsx';

// Work page "Edits": a masonry of reels that drifts right to left.
// Hover stops the drift and plays that reel; click opens the fullscreen reels viewer (phone on the right, text on the left).
// Items come from the CMS (see Work.jsx): { kind: 'yt' | 'local', id | src, thumb, cat, title }.

const clean = (s) => String(s || '').replace(/[​-‏⁠﻿]/g, '').trim();
const PATTERN = [1, 2, 1, 2, 2, 1];                      // cards per column: 1 tall, or 2 stacked
const canHover = () => typeof matchMedia === 'function' && matchMedia('(hover: hover) and (pointer: fine)').matches;
const reduced = () => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

const ytSrc = (id, { mute, ctrl }) =>
  `https://www.youtube-nocookie.com/embed/${encodeURIComponent(id)}?autoplay=1&mute=${mute ? 1 : 0}&controls=${ctrl ? 1 : 0}&loop=1&playlist=${encodeURIComponent(id)}&playsinline=1&modestbranding=1&rel=0&iv_load_policy=3&enablejsapi=1`;

function columns(list) {
  const cols = [];
  let i = 0, p = 0;
  while (i < list.length) {
    const n = Math.min(PATTERN[p % PATTERN.length], list.length - i);
    cols.push(list.slice(i, i + n));
    i += n; p += 1;
  }
  return cols;
}

function Card({ item, uid, hoverId, setHover, onOpen, hidden }) {
  const live = hoverId === uid;
  const timer = useRef(0);
  const enter = () => {
    if (!canHover()) return;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setHover(uid), 160);
  };
  const leave = () => { clearTimeout(timer.current); setHover((h) => (h === uid ? null : h)); };
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <button type="button" className={`er-card${live ? ' is-live' : ''}`} onMouseEnter={enter} onMouseLeave={leave}
      onFocus={enter} onBlur={leave} onClick={() => onOpen(item.index)}
      aria-label={`Open reel: ${clean(item.title)}`} tabIndex={hidden ? -1 : 0}>
      <img className="er-thumb" src={item.thumb} alt="" loading="lazy" draggable="false" />
      {live && item.kind === 'yt' && (
        <iframe className="er-media er-yt" src={ytSrc(item.id, { mute: true, ctrl: false })} title="" allow="autoplay; encrypted-media" tabIndex={-1}
          onLoad={(e) => e.currentTarget.classList.add('ready')} />
      )}
      {live && item.kind === 'local' && (
        <video className="er-media er-vid" src={item.src} autoPlay muted loop playsInline onCanPlay={(e) => e.currentTarget.classList.add('ready')} />
      )}
      <span className="er-shade" aria-hidden="true"></span>
      <span className="er-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="13" height="13"><path d="M8 5v14l11-7z" fill="currentColor" /></svg></span>
      <span className="er-cap"><span className="er-cat">{item.cat}</span><span className="er-title">{item.title}</span></span>
    </button>
  );
}

function Viewer({ items, start, onClose, blurb, ctaText }) {
  const { fill } = useContent();
  const [i, setI] = useState(start);
  const [sound, setSound] = useState(true);
  const [paused, setPaused] = useState(false);
  const [liked, setLiked] = useState({});
  const root = useRef(null), media = useRef(null), wheelAt = useRef(0), drag = useRef(null);
  const n = items.length;

  const go = useCallback((to) => { setI((cur) => { const nx = Math.max(0, Math.min(n - 1, typeof to === 'function' ? to(cur) : to)); if (nx !== cur) setPaused(false); return nx; }); }, [n]);

  useEffect(() => {
    const opener = document.activeElement;
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    root.current?.querySelector('.rv-phone')?.focus();
    const key = (e) => {
      if (e.key === 'Escape') onClose();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowRight' || e.key === 'PageDown') { e.preventDefault(); go((c) => c + 1); }
      else if (e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go((c) => c - 1); }
      else if (e.key === ' ' && document.activeElement?.classList.contains('rv-phone')) { e.preventDefault(); setPaused((p) => !p); }
    };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); document.body.style.overflow = prev; if (opener && opener.focus) opener.focus({ preventScroll: true }); };
  }, [go, onClose]);

  // pause / resume the playing reel
  useEffect(() => {
    const it = items[i];
    if (it.kind === 'local' && media.current) { if (paused) media.current.pause(); else media.current.play?.().catch(() => {}); }
    if (it.kind === 'yt' && media.current?.contentWindow) {
      media.current.contentWindow.postMessage(JSON.stringify({ event: 'command', func: paused ? 'pauseVideo' : 'playVideo', args: '' }), '*');
    }
  }, [paused, i, items]);

  const onWheel = (e) => {
    const now = Date.now();
    if (now - wheelAt.current < 650 || Math.abs(e.deltaY) < 8) return;
    wheelAt.current = now;
    go((c) => c + (e.deltaY > 0 ? 1 : -1));
  };
  const down = (e) => { drag.current = { y: e.clientY, t: Date.now() }; };
  const up = (e) => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    const dy = e.clientY - d.y;
    if (Math.abs(dy) > 40) go((c) => c + (dy < 0 ? 1 : -1));
    else if (!e.target.closest('button')) setPaused((p) => !p);
  };

  return (
    <div className="rv" ref={root} role="dialog" aria-modal="true" aria-label="Reels viewer" onWheel={onWheel}
      onClick={(e) => { if (e.target === e.currentTarget || e.target.classList.contains('rv-stage')) onClose(); }}>
      <button type="button" className="rv-close" aria-label="Close" onClick={onClose}>✕</button>
      <div className="rv-stage">
        <div className="rv-copy">
          <div className="rv-texts">
            {items.map((it, k) => (
              <div key={k} className={`rv-text${k === i ? ' on' : ''}`} aria-hidden={k !== i}>
                <span className="rv-cat">{it.cat}</span><h3>{it.title}</h3><p>{blurb}</p>
              </div>
            ))}
          </div>
          <div className="rv-meta"><span className="rv-count"><b className="rv-cur">{String(i + 1).padStart(2, '0')}</b> / <span>{String(n).padStart(2, '0')}</span></span></div>
          <Link to="/contact" className="rv-viewall" onClick={onClose}>{ctaText} <span aria-hidden="true">→</span></Link>
        </div>
        <div className="rv-phone-wrap">
          <div className="rv-phone" tabIndex={0} aria-label="Reels">
            <span className="rv-notch"></span>
            <div className={`rv-screen${paused ? ' paused' : ''}`} onPointerDown={down} onPointerUp={up} onPointerCancel={() => { drag.current = null; }}>
              <div className="rv-track" style={{ transform: `translateY(-${i * 100}%)` }}>
                {items.map((it, k) => (
                  <div className="rv-slide" key={k}>
                    <img className="er-slide-thumb" src={it.thumb} alt="" draggable="false" />
                    {k === i && it.kind === 'yt' && (
                      <iframe key={`${it.id}-${sound}`} ref={media} className="er-slide-yt" src={ytSrc(it.id, { mute: !sound, ctrl: false })} title={clean(it.title)} allow="autoplay; encrypted-media" />
                    )}
                    {k === i && it.kind === 'local' && (
                      <video ref={media} className="er-slide-vid" src={it.src} poster={it.thumb} autoPlay muted={!sound} playsInline onEnded={() => go((c) => c + 1)} />
                    )}
                    <div className="rv-cap"><b>{fill('{{brand}}')}</b><span>{it.title}</span></div>
                  </div>
                ))}
              </div>
              <button type="button" className="rv-sound" aria-label={sound ? 'Turn sound off' : 'Turn sound on'} onClick={() => setSound((s) => !s)}>{sound ? 'Sound on' : 'Sound off'}</button>
              <button type="button" className={`rv-like${liked[i] ? ' on' : ''}`} aria-label="Like" onClick={() => setLiked((l) => ({ ...l, [i]: !l[i] }))}><span aria-hidden="true">♥</span></button>
            </div>
          </div>
          <div className="rv-nav">
            <button type="button" className="rv-arrow up" aria-label="Previous reel" disabled={i === 0} onClick={() => go((c) => c - 1)}>↑</button>
            <button type="button" className="rv-arrow down" aria-label="Next reel" disabled={i === n - 1} onClick={() => go((c) => c + 1)}>↓</button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function EditsReel({ items: raw }) {
  const { c } = useContent();
  const all = useMemo(() => raw.map((r, index) => ({ ...r, index })), [raw]);
  const [cat, setCat] = useState('All');
  const [hover, setHover] = useState(null);
  const [open, setOpen] = useState(null);

  const cats = useMemo(() => {
    const m = new Map();
    all.forEach((r) => { const k = clean(r.cat); if (k) m.set(k, (m.get(k) || 0) + 1); });
    return [...m];
  }, [all]);
  const list = useMemo(() => (cat === 'All' ? all : all.filter((r) => clean(r.cat) === cat)), [all, cat]);
  useEffect(() => { if (cat !== 'All' && !cats.some(([k]) => k === cat)) setCat('All'); }, [cats, cat]);

  // enough cards in one half of the loop to fill a wide screen
  const half = useMemo(() => {
    const reps = Math.max(1, Math.ceil(14 / Math.max(1, list.length)));
    const out = [];
    for (let r = 0; r < reps; r += 1) list.forEach((it, k) => out.push({ ...it, pos: out.length, listIndex: k }));
    return out;
  }, [list]);
  const cols = useMemo(() => columns(half), [half]);
  const dur = Math.max(36, half.length * 3.4);
  const still = reduced();
  const viewportRef = useRef(null), trackRef = useRef(null), paused = useRef(false), dragging = useRef(false), posRef = useRef(0);
  useEffect(() => { posRef.current = 0; }, [cat]);

  // The row drifts right to left on its own, stops under the pointer, and can be dragged either way (mouse or touch).
  useEffect(() => {
    if (still) return undefined;
    const vp = viewportRef.current, track = trackRef.current;
    if (!vp || !track) return undefined;
    const raf0 = (cb) => (window.__rawRAF || window.requestAnimationFrame)(cb);
    let pos = posRef.current, vel = 0, last = performance.now(), raf = 0, down = null, moved = false;
    const halfW = () => (track.firstElementChild ? track.firstElementChild.offsetWidth : 0);
    const apply = () => {
      const w = halfW();
      if (w > 0) { while (pos <= -w) pos += w; while (pos > 0) pos -= w; }
      posRef.current = pos;
      track.style.transform = `translate3d(${pos}px,0,0)`;
    };
    const tick = (now) => {
      if (posRef.current === 0 && pos !== 0) pos = 0;
      const dt = Math.min(64, now - last) / 1000; last = now;
      if (!dragging.current) {
        if (Math.abs(vel) > 0.05) { pos += vel; vel *= 0.93; }
        else if (!paused.current) pos -= (halfW() / dur) * dt;
        apply();
      }
      raf = raf0(tick);
    };
    const onDown = (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      down = { x: e.clientX, id: e.pointerId }; moved = false; vel = 0;
    };
    const onMove = (e) => {
      if (!down) return;
      const dx = e.clientX - down.x;
      if (!dragging.current) {
        if (Math.abs(dx) < 6) return;
        dragging.current = true; moved = true; setHover(null);
        vp.classList.add('is-dragging');
        try { vp.setPointerCapture(down.id); } catch (err) { /* pointer already gone */ }
      }
      pos += e.clientX - down.x; vel = e.clientX - down.x; down.x = e.clientX;
      apply();
    };
    const onUp = () => {
      if (!down) return;
      try { vp.releasePointerCapture(down.id); } catch (err) { /* not captured */ }
      down = null;
      if (dragging.current) { dragging.current = false; vp.classList.remove('is-dragging'); }
    };
    const onClickCapture = (e) => { if (moved) { e.stopPropagation(); e.preventDefault(); moved = false; } };
    const enter = () => { paused.current = true; }, leave = () => { paused.current = false; };
    vp.addEventListener('pointerdown', onDown);
    vp.addEventListener('pointermove', onMove);
    vp.addEventListener('pointerup', onUp);
    vp.addEventListener('pointercancel', onUp);
    vp.addEventListener('click', onClickCapture, true);
    vp.addEventListener('mouseenter', enter);
    vp.addEventListener('mouseleave', leave);
    vp.addEventListener('focusin', enter);
    vp.addEventListener('focusout', leave);
    apply();
    raf = raf0(tick);
    return () => {
      cancelAnimationFrame(raf);
      vp.removeEventListener('pointerdown', onDown); vp.removeEventListener('pointermove', onMove);
      vp.removeEventListener('pointerup', onUp); vp.removeEventListener('pointercancel', onUp);
      vp.removeEventListener('click', onClickCapture, true);
      vp.removeEventListener('mouseenter', enter); vp.removeEventListener('mouseleave', leave);
      vp.removeEventListener('focusin', enter); vp.removeEventListener('focusout', leave);
    };
  }, [still, dur]);

  const openAt = (listIndex) => { setHover(null); setOpen({ list, start: listIndex }); };
  const close = useCallback(() => setOpen(null), []);

  const render = (copy) => cols.map((col, ci) => (
    <div className="er-col" key={`${copy}-${ci}`} data-n={col.length}>
      {col.map((it) => (
        <Card key={`${copy}-${it.pos}`} uid={`${copy}-${it.pos}`} item={{ ...it, index: it.listIndex }} hoverId={hover} setHover={setHover} onOpen={openAt} hidden={copy === 1} />
      ))}
    </div>
  ));

  return (
    <div className="er">
      <div className="edits-filter" role="group" aria-label="Filter edits by category">
        {[['All', all.length], ...cats].map(([k, n]) => (
          <button key={k} type="button" className={`ef-pill${k === cat ? ' is-on' : ''}`} aria-pressed={k === cat} onClick={() => { setCat(k); setHover(null); }}>{k}<span>{n}</span></button>
        ))}
      </div>
      <div className={`er-viewport${still ? ' is-still' : ''}`} ref={viewportRef}>
        <div className="er-track" ref={trackRef}>
          <div className="er-half">{render(0)}</div>
          {!still && <div className="er-half" aria-hidden="true">{render(1)}</div>}
        </div>
      </div>
      {open && <Viewer items={open.list} start={open.start} onClose={close} blurb={c('work.edit.blurb')} ctaText={c('work.edit.cta')} />}
    </div>
  );
}

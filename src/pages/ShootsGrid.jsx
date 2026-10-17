import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useContent } from '../cms/ContentContext.jsx';

// Work page "Shoots": a featured card plus a grid. Cards are plain images (no video elements), so nothing reloads or flashes.
// Clicking a card opens a lightbox player. Items come from the CMS (see Work.jsx):
// { kind: 'local' | 'yt' | 'drive', src | id, thumb, cat, alt, plain? }

const FIRST = 9;   // cards visible before "Show all"

const embed = (it) => {
  if (it.kind === 'yt') return `https://www.youtube-nocookie.com/embed/${encodeURIComponent(it.id)}?autoplay=1&rel=0&modestbranding=1&playsinline=1`;
  return `https://drive.google.com/file/d/${encodeURIComponent(it.id)}/preview`;
};

function Lightbox({ item, portrait, onClose }) {
  const box = useRef(null);
  useEffect(() => {
    const opener = document.activeElement;
    const prev = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    box.current?.focus();
    const key = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', key);
    return () => { document.removeEventListener('keydown', key); document.documentElement.style.overflow = prev; if (opener && opener.focus) opener.focus({ preventScroll: true }); };
  }, [onClose]);
  return (
    <div className="sg-lb" role="dialog" aria-modal="true" aria-label="Video player" ref={box} tabIndex={-1}
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <button type="button" className="sg-lb-x" aria-label="Close" onClick={onClose}>✕</button>
      <div className={`sg-lb-frame${portrait ? ' is-portrait' : ''}`}>
        {item.kind === 'local'
          ? <video src={item.src} poster={item.thumb} controls autoPlay playsInline />
          : <iframe src={embed(item)} title={item.alt || 'Video player'} allow="autoplay; encrypted-media; fullscreen" allowFullScreen />}
      </div>
    </div>
  );
}

export default function ShootsGrid({ items }) {
  const { c } = useContent();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);
  const [portrait, setPortrait] = useState({});
  const shown = all ? items : items.slice(0, FIRST);
  const close = useCallback(() => setOpen(null), []);
  const total = useMemo(() => items.length, [items]);

  const onLoad = (i) => (e) => {
    const { naturalWidth: w, naturalHeight: h } = e.currentTarget;
    if (h > w * 1.1) setPortrait((p) => (p[i] ? p : { ...p, [i]: true }));
  };

  return (
    <div className="sg">
      <div className="sg-grid">
        {shown.map((it, i) => (
          <button key={`${it.kind}-${i}`} type="button" className={`sg-card${i === 0 ? ' is-feature' : ''}${it.plain ? ' is-plain' : ''}${portrait[i] ? ' is-portrait' : ''}`}
            onClick={() => setOpen({ it, portrait: !!portrait[i] })} aria-label={`Play shoot ${i + 1}`}>
            {!it.plain && (
              <>
                <img className="sg-bg" src={it.thumb} alt="" loading="lazy" aria-hidden="true" draggable="false" />
                <img className="sg-img" src={it.thumb} alt={it.alt} loading="lazy" draggable="false" onLoad={onLoad(i)} />
              </>
            )}
            <span className="sg-shade" aria-hidden="true"></span>
            <span className="sg-no" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
            <span className="sg-label"><span className="sg-cat">{it.cat}</span><span className="sg-watch">{c('work.shoot.watch')}</span></span>
            <span className="sg-play" aria-hidden="true"><svg viewBox="0 0 24 24" width="18" height="18"><path d="M8 5v14l11-7z" fill="currentColor" /></svg></span>
          </button>
        ))}
      </div>
      {total > FIRST && (
        <div className="sg-more">
          <button type="button" className="sg-more-btn" aria-expanded={all} onClick={() => setAll((v) => !v)}>
            {all ? c('work.shoot.less') : `${c('work.shoot.more')} (${total})`}
          </button>
        </div>
      )}
      {open && <Lightbox item={open.it} portrait={open.portrait} onClose={close} />}
    </div>
  );
}

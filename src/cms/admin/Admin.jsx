import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import schema from '../schema.json';
import { makeFill, mergeValues } from '../ContentContext.jsx';
import { isNoise } from '../marker.js';
import { PRESETS, FONTS, CORNERS } from '../theme.js';
import defaults from '../defaults.json';
import { api, AuthError, getToken, setToken } from './api.js';
import './admin.css';

const fmtSize = (n) => (n > 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const isMediaType = (t) => t === 'image' || t === 'video';

/* ---------------------------------------------------------------- login */
function Login({ onDone }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setErr('');
    try { const r = await api.login(pw); setToken(r.token); onDone(); }
    catch (x) { setErr(x.message); }
    setBusy(false);
  };
  return (
    <div className="cms-login">
      <form onSubmit={submit} className="cms-card">
        <h1>Site admin</h1>
        <p>Sign in to edit text, images, videos and contact details.</p>
        <label>Password
          <input type="password" value={pw} onChange={(e) => setPw(e.target.value)} autoFocus autoComplete="current-password" />
        </label>
        {err && <div className="cms-err">{err}</div>}
        <button className="cms-btn primary" disabled={busy || !pw}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  );
}

/* ---------------------------------------------------------- media picker */
function MediaPicker({ type, onPick, onClose }) {
  const [items, setItems] = useState(null);
  const [tab, setTab] = useState('library');
  const [q, setQ] = useState('');
  const [progress, setProgress] = useState(null); // {pct, converting, name}
  const [err, setErr] = useState('');
  const fileRef = useRef(null);

  const load = useCallback(() => api.media().then((d) => setItems(d.items)).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const doUpload = async (file) => {
    if (!file) return;
    setErr(''); setProgress({ pct: 0, name: file.name });
    try {
      const r = await api.upload(file, (p) => setProgress({ pct: p, name: file.name, converting: p >= 1 && type === 'video' }));
      setProgress(null);
      if (r.type !== type) { setErr(`That is a ${r.type}, but this field needs a ${type}.`); load(); return; }
      onPick(r);
    } catch (e) { setProgress(null); setErr(e.message); }
  };

  const shown = (items || []).filter((m) => m.type === type && (!q || m.name.toLowerCase().includes(q.toLowerCase())));
  return (
    <div className="cms-modal" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="cms-modal-box">
        <div className="cms-modal-head">
          <h2>Choose {type}</h2>
          <button className="cms-icon" onClick={onClose} aria-label="Close">✕</button>
        </div>
        <div className="cms-tabs">
          <button className={tab === 'library' ? 'on' : ''} onClick={() => setTab('library')}>Library</button>
          <button className={tab === 'upload' ? 'on' : ''} onClick={() => setTab('upload')}>Upload new</button>
        </div>
        {err && <div className="cms-err">{err}</div>}
        {tab === 'upload' && (
          <div className="cms-drop"
            onDragOver={(e) => e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); doUpload(e.dataTransfer.files[0]); }}>
            {progress ? (
              <div>
                <div className="cms-bar"><i style={{ width: `${Math.round(progress.pct * 100)}%` }} /></div>
                <p>{progress.converting ? 'Converting for the web… large videos can take a minute.' : `Uploading ${progress.name}… ${Math.round(progress.pct * 100)}%`}</p>
              </div>
            ) : (
              <>
                <p>Drop a {type} here, or</p>
                <button className="cms-btn primary" onClick={() => fileRef.current.click()}>Choose a file</button>
                <input ref={fileRef} type="file" hidden accept={type === 'image' ? 'image/*' : 'video/*,.mov'} onChange={(e) => doUpload(e.target.files[0])} />
                {type === 'video' && <p className="cms-hint">{__ON_VERCEL__ ? 'Use an MP4 (H.264) video. A poster image is made from the video automatically. Videos are not converted on this host, so keep them web sized.' : 'Videos are converted to a web-friendly MP4 and a poster image is made automatically.'}</p>}
              </>
            )}
          </div>
        )}
        {tab === 'library' && (
          <>
            <input className="cms-search" placeholder="Search files…" value={q} onChange={(e) => setQ(e.target.value)} />
            {!items ? <p className="cms-hint">Loading…</p> : (
              <div className="cms-grid">
                {shown.map((m) => (
                  <button key={m.url} className="cms-tile" onClick={() => onPick(m)} title={m.name}>
                    {m.type === 'image' ? <img src={m.url} alt="" loading="lazy" /> : <video src={m.url} preload="metadata" muted />}
                    <span>{m.name}</span>
                    <em>{m.source === 'upload' ? 'Uploaded' : 'Site file'} · {fmtSize(m.size)}</em>
                  </button>
                ))}
                {!shown.length && <p className="cms-hint">Nothing here yet. Use “Upload new”.</p>}
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}

/* ----------------------------------------------------------------- field */
function Field({ id, value, overridden, onChange, onReset, onPickMedia }) {
  const f = schema.fields[id];
  const hasToken = /\{\{\w+\}\}/.test(value || '');
  return (
    <div className={`cms-field ${overridden ? 'changed' : ''}`}>
      <div className="cms-field-head">
        <label htmlFor={id}>{f.label}</label>
        {f.group && <span className="cms-chip">{f.group}</span>}
        {overridden && <button className="cms-link" onClick={onReset}>Reset to original</button>}
      </div>
      {isMediaType(f.type) ? (
        <div className="cms-media">
          <div className="cms-thumb">
            {f.type === 'image'
              ? <img src={value} alt="" />
              : <video src={value} controls preload="metadata" muted />}
          </div>
          <div className="cms-media-side">
            <code>{decodeURIComponent((value || '').split('/').pop() || '')}</code>
            <button className="cms-btn" onClick={() => onPickMedia(id)}>Replace {f.type}…</button>
          </div>
        </div>
      ) : f.type === 'select' ? (
        <select id={id} value={value} onChange={(e) => onChange(e.target.value)}>
          {(f.options || []).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
        </select>
      ) : f.type === 'longtext' ? (
        <textarea id={id} value={value} rows={Math.min(10, Math.max(3, Math.ceil((value || '').length / 80)))} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input id={id} type="text" value={value} onChange={(e) => onChange(e.target.value)} />
      )}
      {f.help && <p className="cms-hint">{f.help}</p>}
      {hasToken && <p className="cms-hint">Contains <code>{'{{…}}'}</code> placeholders that are filled from Settings (brand, email, phone, links).</p>}
    </div>
  );
}

/* -------------------------------------------------------------- settings */
function PasswordPanel() {
  if (__ON_VERCEL__) {
    return (
      <div className="cms-panel">
        <h3>Password</h3>
        <p className="cms-hint">On this host the password is set in Vercel: Settings, Environment Variables, <code>CMS_PASSWORD</code>. Change it there and redeploy.</p>
      </div>
    );
  }
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [msg, setMsg] = useState(null);
  const go = async (e) => {
    e.preventDefault(); setMsg(null);
    try { const r = await api.password(cur, next); setToken(r.token); setCur(''); setNext(''); setMsg({ ok: true, t: 'Password changed.' }); }
    catch (x) { setMsg({ ok: false, t: x.message }); }
  };
  return (
    <form className="cms-panel" onSubmit={go}>
      <h3>Change password</h3>
      <label>Current password<input type="password" value={cur} onChange={(e) => setCur(e.target.value)} autoComplete="current-password" /></label>
      <label>New password (8+ characters)<input type="password" value={next} onChange={(e) => setNext(e.target.value)} autoComplete="new-password" /></label>
      {msg && <div className={msg.ok ? 'cms-ok' : 'cms-err'}>{msg.t}</div>}
      <button className="cms-btn" disabled={!cur || next.length < 8}>Change password</button>
    </form>
  );
}
function HistoryPanel({ onRestored }) {
  const [items, setItems] = useState(null); const [msg, setMsg] = useState('');
  useEffect(() => { api.history().then((d) => setItems(d.items)).catch(() => setItems([])); }, []);
  const restore = async (id) => {
    if (!window.confirm('Restore the site content to this earlier version? Your current content is saved to history first.')) return;
    try { const r = await api.restore(id); onRestored(r.overrides); setMsg('Restored.'); } catch (x) { setMsg(x.message); }
  };
  const label = (id) => { const d = new Date(id.replace(/^(\d{4}-\d\d-\d\dT\d\d)-(\d\d)-(\d\d)-(\d+Z)$/, '$1:$2:$3.$4')); return isNaN(d) ? id : d.toLocaleString(); };
  return (
    <div className="cms-panel">
      <h3>Version history</h3>
      <p className="cms-hint">A snapshot is taken before every save. The last 30 are kept.</p>
      {msg && <div className="cms-ok">{msg}</div>}
      {!items ? <p className="cms-hint">Loading…</p> : !items.length ? <p className="cms-hint">No earlier versions yet.</p> : (
        <ul className="cms-history">{items.map((h) => (
          <li key={h.id}><span>{label(h.id)} {typeof h.fields === 'number' && <em>({h.fields} edited fields)</em>}</span><button className="cms-link" onClick={() => restore(h.id)}>Restore</button></li>
        ))}</ul>
      )}
    </div>
  );
}

/* ----------------------------------------------------------- media library */
function Library() {
  const [items, setItems] = useState(null); const [err, setErr] = useState(''); const [progress, setProgress] = useState(null);
  const [filter, setFilter] = useState('all'); const fileRef = useRef(null);
  const load = useCallback(() => api.media().then((d) => setItems(d.items)).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);
  const up = async (file) => {
    if (!file) return; setErr(''); setProgress({ pct: 0, name: file.name });
    try { await api.upload(file, (p) => setProgress({ pct: p, name: file.name, converting: p >= 1 })); } catch (e) { setErr(e.message); }
    setProgress(null); load();
  };
  const del = async (m) => {
    if (!window.confirm(`Delete ${m.name}? If a field still points to it, that image or video will break.`)) return;
    try { await api.deleteMedia(m.name); load(); } catch (e) { setErr(e.message); }
  };
  const shown = (items || []).filter((m) => filter === 'all' || (filter === 'uploads' ? m.source === 'upload' : m.type === filter));
  return (
    <div>
      <div className="cms-toolbar">
        <div className="cms-tabs">{['all', 'image', 'video', 'uploads'].map((f) => <button key={f} className={filter === f ? 'on' : ''} onClick={() => setFilter(f)}>{f === 'all' ? 'All' : f === 'uploads' ? 'My uploads' : f + 's'}</button>)}</div>
        <button className="cms-btn primary" onClick={() => fileRef.current.click()}>Upload file</button>
        <input ref={fileRef} type="file" hidden accept="image/*,video/*,.mov" onChange={(e) => { up(e.target.files[0]); e.target.value = ''; }} />
      </div>
      {progress && <div className="cms-panel"><div className="cms-bar"><i style={{ width: `${Math.round(progress.pct * 100)}%` }} /></div><p className="cms-hint">{progress.converting ? 'Processing…' : `Uploading ${progress.name}`}</p></div>}
      {err && <div className="cms-err">{err}</div>}
      <p className="cms-hint">To use a file on the site, open the page, find the image or video field and choose “Replace”. Files marked “Site file” came with the site.</p>
      {!items ? <p className="cms-hint">Loading…</p> : (
        <div className="cms-grid wide">
          {shown.map((m) => (
            <div key={m.url} className="cms-tile static">
              {m.type === 'image' ? <img src={m.url} alt="" loading="lazy" /> : <video src={m.url} preload="metadata" controls muted />}
              <span title={m.name}>{m.name}</span>
              <em>{m.source === 'upload' ? 'Uploaded' : 'Site file'} · {fmtSize(m.size)}</em>
              <div className="cms-tile-actions">
                <button className="cms-link" onClick={() => navigator.clipboard?.writeText(/^https?:/.test(m.url) ? m.url : location.origin + m.url)}>Copy link</button>
                {m.source === 'upload' && <button className="cms-link danger" onClick={() => del(m)}>Delete</button>}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ main */
const PAGE_ROUTE = { home: '/', services: '/services', work: '/work', about: '/about', blog: '/blog', contact: '/contact' };
const PAGE_TABS = schema.pages.filter((p) => PAGE_ROUTE[p.id]);
const hiddenField = (k) => { const f = schema.fields[k]; return f.type === 'color' || f.type === 'font' || f.type === 'choice' || (f.type === 'text' || f.type === 'longtext') && isNoise(defaults[k]); };

/* The box that opens when something on the page is clicked */
function EditCard({ id, shown, overridden, onChange, onReset, onReplace, onClose, suffix }) {
  const f = schema.fields[id];
  const isMedia = isMediaType(f.type);
  const title = f.type === 'image' ? 'Picture' : f.type === 'video' ? 'Video' : 'Text';
  return (
    <div className="cms-card-edit">
      <div className="cms-card-top">
        <strong>{title}</strong>
        <button className="cms-icon" onClick={onClose} aria-label="Close">✕</button>
      </div>
      {isMedia ? (
        <>
          <div className="cms-thumb big">
            {f.type === 'image' ? <img src={shown} alt="" /> : <video src={shown} controls preload="metadata" muted />}
          </div>
          <button className="cms-btn primary wide" onClick={onReplace}>Change {f.type === 'image' ? 'picture' : 'video'}…</button>
        </>
      ) : (
        <textarea autoFocus rows={f.type === 'longtext' || shown.length > 60 ? 6 : 2} value={shown} onChange={(e) => onChange(e.target.value)} />
      )}
      {suffix && (
        <label className="cms-suffix">Ending after the number <small>(for example + or %)</small>
          <input type="text" value={suffix.value} onChange={(e) => suffix.onChange(e.target.value)} />
        </label>
      )}
      <p className="cms-hint">You'll see the change on the page straight away. Press <b>Save changes</b> when you're happy.</p>
      <div className="cms-card-actions">
        {overridden ? <button className="cms-link" onClick={onReset}>Undo — back to original</button> : <span />}
        <button className="cms-btn" onClick={onClose}>Done</button>
      </div>
    </div>
  );
}


/* The Theme tab: ready-made looks, colours, fonts and corners, with a live preview beside it */
const COLOR_ROWS = [
  ['theme.accent', 'Accent colour', 'Buttons, highlights and links'],
  ['theme.darkBg', 'Dark sections — background', 'The black areas of the site'],
  ['theme.darkInk', 'Dark sections — text', 'Text on the dark areas'],
  ['theme.lightBg', 'Light sections — background', 'The pale areas of the site'],
  ['theme.lightInk', 'Light sections — text', 'Text on the pale areas'],
  ['theme.navBg', 'Header bar', 'The menu bar at the top'],
];
const HEX = /^#[0-9a-f]{6}$/i;

function ColorRow({ id, label, help, value, onChange }) {
  const [text, setText] = useState(value);
  useEffect(() => { setText(value); }, [value]);
  return (
    <div className="cms-colorrow">
      <input type="color" value={HEX.test(value) ? value : '#000000'} onChange={(e) => onChange(e.target.value.toUpperCase())} aria-label={label} />
      <div className="cms-colorrow-text"><strong>{label}</strong><small>{help}</small></div>
      <input type="text" className="cms-hex" value={text} maxLength={7}
        onChange={(e) => { setText(e.target.value); if (HEX.test(e.target.value)) onChange(e.target.value.toUpperCase()); }} />
    </div>
  );
}

function ThemePanel({ valueOf, setMany, isOverridden, resetAll }) {
  const v = (k) => valueOf(`theme.${k}`);
  const current = { accent: v('accent'), darkBg: v('darkBg'), darkInk: v('darkInk'), lightBg: v('lightBg'), lightInk: v('lightInk'), navBg: v('navBg') };
  const activePreset = PRESETS.find((p) => Object.entries(p.v).every(([k, val]) => current[k].toLowerCase() === val.toLowerCase()));
  const changed = ['accent', 'darkBg', 'darkInk', 'lightBg', 'lightInk', 'navBg', 'headingFont', 'bodyFont', 'corners'].some((k) => isOverridden(`theme.${k}`));
  return (
    <div className="cms-theme">
      <h3>Ready-made themes</h3>
      <div className="cms-presets">
        {PRESETS.map((p) => (
          <button key={p.id} className={`cms-preset ${activePreset && activePreset.id === p.id ? 'on' : ''}`} onClick={() => setMany(Object.fromEntries(Object.entries(p.v).map(([k, val]) => [`theme.${k}`, val])))}>
            <span className="cms-swatch" style={{ background: p.v.darkBg }}><i style={{ background: p.v.accent }} /><b style={{ background: p.v.lightBg }} /></span>
            {p.name}
          </button>
        ))}
      </div>

      <h3>Colours</h3>
      {COLOR_ROWS.map(([k, label, help]) => <ColorRow key={k} id={k} label={label} help={help} value={valueOf(k)} onChange={(c) => setMany({ [k]: c })} />)}

      <h3>Fonts</h3>
      <label className="cms-sel">Headings
        <select value={v('headingFont')} onChange={(e) => setMany({ 'theme.headingFont': e.target.value })}>{FONTS.map((f) => <option key={f.name}>{f.name}</option>)}</select>
      </label>
      <label className="cms-sel">Body text
        <select value={v('bodyFont')} onChange={(e) => setMany({ 'theme.bodyFont': e.target.value })}>{FONTS.map((f) => <option key={f.name}>{f.name}</option>)}</select>
      </label>

      <h3>Corners</h3>
      <div className="cms-seg">
        {Object.entries(CORNERS).map(([id, c]) => <button key={id} className={v('corners') === id ? 'on' : ''} onClick={() => setMany({ 'theme.corners': id })}>{c.label}</button>)}
      </div>

      <p className="cms-hint">Changes show on the page right away. Press <b>Save changes</b> to publish them.</p>
      {changed && <button className="cms-link" onClick={resetAll}>Reset theme to the original look</button>}
    </div>
  );
}

function Workspace({ onLogout }) {
  const [overrides, setOverrides] = useState(null);
  const [edits, setEdits] = useState({});
  const [resets, setResets] = useState(new Set());
  const [view, setView] = useState(() => { try { return localStorage.getItem('cms-view') || 'home'; } catch { return 'home'; } });
  const [picked, setPicked] = useState(null);
  const [picker, setPicker] = useState(null);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [reload, setReload] = useState(0);
  const [toast, setToast] = useState('');
  const [phone, setPhone] = useState(false);
  const [themePage, setThemePage] = useState('home');
  const [advSel, setAdvSel] = useState({ page: 'home', section: null });
  const [query, setQuery] = useState('');
  const frame = useRef(null);

  useEffect(() => {
    setLoadError('');
    api.content().then((d) => setOverrides(d.overrides || {})).catch((e) => (e instanceof AuthError ? onLogout() : setLoadError(e.message || 'Could not load the content.')));
  }, [onLogout, reload]);
  useEffect(() => { try { localStorage.setItem('cms-view', view); } catch { /* ignore */ } setPicked(null); }, [view]);

  const effective = useMemo(() => {
    const o = { ...(overrides || {}) };
    Object.entries(edits).forEach(([k, v]) => { o[k] = v; });
    resets.forEach((k) => { delete o[k]; });
    return o;
  }, [overrides, edits, resets]);
  const fill = useMemo(() => makeFill(mergeValues(effective)), [effective]);

  const valueOf = (k) => (k in effective ? effective[k] : defaults[k]);
  const isOverridden = (k) => k in effective && effective[k] !== defaults[k];
  const dirty = Object.keys(edits).length + resets.size;
  const setVal = (k, v) => { setResets((r) => { if (!r.has(k)) return r; const n = new Set(r); n.delete(k); return n; }); setEdits((e) => ({ ...e, [k]: v })); };
  const setMany = (obj) => { Object.entries(obj).forEach(([k, val]) => setVal(k, val)); };
  const resetTheme = () => { Object.keys(schema.fields).filter((k) => k.startsWith('theme.')).forEach(resetKey); };
  const resetKey = (k) => { setEdits((e) => { const n = { ...e }; delete n[k]; return n; }); setResets((r) => new Set(r).add(k)); };

  // keep the preview in step with every keystroke
  const sendToFrame = useCallback(() => {
    const w = frame.current && frame.current.contentWindow;
    if (w) w.postMessage({ type: 'cms-values', overrides: effective }, window.location.origin);
  }, [effective]);
  useEffect(() => { sendToFrame(); }, [sendToFrame]);
  useEffect(() => {
    const onMsg = (e) => {
      if (e.origin !== window.location.origin) return;
      const d = e.data || {};
      if (d.type === 'cms-ready') sendToFrame();
      else if (d.type === 'cms-pick' && d.key) setPicked(d.key);
      else if (d.type === 'cms-pick' && d.setting) { setView('settings'); setTimeout(() => { const el = document.getElementById(d.setting); if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); } }, 150); }
      else if (d.type === 'cms-miss') setPicked(null);
    };
    window.addEventListener('message', onMsg);
    return () => window.removeEventListener('message', onMsg);
  }, [sendToFrame]);

  const save = async () => {
    setSaving(true);
    try {
      const set = {}; Object.entries(edits).forEach(([k, v]) => { if (v !== defaults[k]) set[k] = v; });
      const unset = [...resets, ...Object.keys(edits).filter((k) => edits[k] === defaults[k])];
      const r = await api.save(set, unset);
      setOverrides(r.overrides); setEdits({}); setResets(new Set());
      setToast('Saved! Your website is updated.');
    } catch (e) { e instanceof AuthError ? onLogout() : setToast(e.message); }
    setSaving(false);
  };
  const discard = () => { setEdits({}); setResets(new Set()); };
  useEffect(() => { if (!toast) return undefined; const t = setTimeout(() => setToast(''), 4500); return () => clearTimeout(t); }, [toast]);
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn); return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  const pickMedia = (r) => {
    const key = picker;
    setVal(key, r.url);
    const pair = schema.fields[key].pair;
    if (r.poster && pair) setVal(pair, r.poster);
    setPicker(null);
  };

  const fieldsFor = useMemo(() => {
    const all = Object.entries(schema.fields);
    return (page, section) => all.filter(([k, f]) => f.page === page && f.section === section && !hiddenField(k)).sort((a, b) => a[1].order - b[1].order).map(([k]) => k);
  }, []);

  if (!overrides && loadError) {
    return (
      <div className="cms-login">
        <div className="cms-card">
          <h1>Could not open the admin</h1>
          <div className="cms-err">{loadError}</div>
          <p>Fix this in your hosting settings, then try again.</p>
          <button className="cms-btn primary" onClick={() => setReload((n) => n + 1)}>Try again</button>
          <button className="cms-btn" onClick={onLogout}>Sign out</button>
        </div>
      </div>
    );
  }
  if (!overrides) return <div className="cms-loading">Loading…</div>;

  const advField = (k) => (
    <Field key={k} id={k} value={valueOf(k)} overridden={isOverridden(k)} onChange={(v) => setVal(k, v)} onReset={() => resetKey(k)} onPickMedia={setPicker} />
  );
  const isPage = !!PAGE_ROUTE[view];
  const results = query.trim() ? Object.entries(schema.fields).filter(([k, f]) => !hiddenField(k) && (f.label + ' ' + (valueOf(k) || '')).toLowerCase().includes(query.trim().toLowerCase())).slice(0, 60).map(([k]) => k) : null;
  const advPages = schema.pages.filter((p) => p.id !== 'site');
  const advSections = (schema.sections[advSel.page] || []).filter((s) => fieldsFor(advSel.page, s.id).length);
  const advSection = advSel.section && advSections.find((s) => s.id === advSel.section) ? advSel.section : advSections[0]?.id;

  return (
    <div className="cms-shell">
      <header className="cms-top">
        <strong className="cms-logo">Site editor</strong>
        <nav className="cms-pagetabs">
          {PAGE_TABS.map((p) => <button key={p.id} className={view === p.id ? 'on' : ''} onClick={() => setView(p.id)}>{p.label}</button>)}
          <i />
          <button className={view === 'settings' ? 'on' : ''} onClick={() => setView('settings')}>⚙ Contact &amp; brand</button>
          <button className={view === 'media' ? 'on' : ''} onClick={() => setView('media')}>🖼 Pictures &amp; videos</button>
          <button className={view === 'theme' ? 'on' : ''} onClick={() => setView('theme')}>🎨 Theme</button>
          <button className={view === 'advanced' ? 'on subtle' : 'subtle'} onClick={() => setView('advanced')}>All text</button>
        </nav>
        <a className="cms-btn" href="/" target="_blank" rel="noreferrer">View site ↗</a>
        <button className="cms-btn" onClick={onLogout}>Sign out</button>
      </header>

      <div className="cms-body">
        {(isPage || view === 'theme') && (
          <div className="cms-visual">
            <div className="cms-stage">
              <div className="cms-stage-bar">
                {view === 'theme' ? (
                  <span>🎨 Pick a look on the right and watch your site change. Preview:
                    <select className="cms-previewpage" value={themePage} onChange={(e) => setThemePage(e.target.value)}>
                      {PAGE_TABS.map((p) => <option key={p.id} value={p.id}>{p.label}</option>)}
                    </select>
                  </span>
                ) : (
                  <span>👆 Click any <b>text</b>, <b>picture</b> or <b>video</b> on the page to change it.</span>
                )}
                <button className="cms-link" onClick={() => setPhone((p) => !p)}>{phone ? 'Show on computer' : 'Show on phone'}</button>
              </div>
              <div className={`cms-frame-wrap ${phone ? 'phone' : ''}`}>
                <iframe key={view === 'theme' ? `theme-${themePage}` : view} ref={frame} title="Website preview"
                  src={view === 'theme' ? `${PAGE_ROUTE[themePage]}?cms-preview=1` : `${PAGE_ROUTE[view]}?cms-edit=1`} className="cms-frame" onLoad={sendToFrame} />
              </div>
            </div>
            <aside className="cms-drawer">
              {view === 'theme' ? (
                <ThemePanel valueOf={valueOf} setMany={setMany} isOverridden={isOverridden} resetAll={resetTheme} />
              ) : picked ? (
                <EditCard id={picked} shown={isMediaType(schema.fields[picked].type) ? valueOf(picked) : fill(valueOf(picked))}
                  overridden={isOverridden(picked)}
                  onChange={(v) => setVal(picked, v === fill(defaults[picked]) ? defaults[picked] : v)}
                  onReset={() => resetKey(picked)} onReplace={() => setPicker(picked)} onClose={() => setPicked(null)}
                  suffix={schema.fields[picked].suffixKey ? { value: valueOf(schema.fields[picked].suffixKey), onChange: (v) => setVal(schema.fields[picked].suffixKey, v) } : null} />
              ) : (
                <div className="cms-empty">
                  <div className="cms-big">👆</div>
                  <h3>Click something on the page</h3>
                  <p>Text, pictures and videos light up when you point at them. Click one and it opens here to edit.</p>
                  <p className="cms-hint">Phone numbers, email and social links are under <b>⚙ Contact &amp; brand</b> — or just click them on the page.</p>
                </div>
              )}
            </aside>
          </div>
        )}

        {view === 'settings' && (
          <main className="cms-main">
            <h2>Contact &amp; brand</h2>
            <p className="cms-hint top">Change these once and they update everywhere on the website.</p>
            {fieldsFor('site', 'settings').map(advField)}
            <PasswordPanel />
            <HistoryPanel onRestored={(o) => { setOverrides(o); discard(); }} />
          </main>
        )}

        {view === 'media' && (<main className="cms-main"><h2>Pictures &amp; videos</h2><Library /></main>)}

        {view === 'advanced' && (
          <>
            <nav className="cms-side open">
              <input className="cms-search" placeholder="Search all text…" value={query} onChange={(e) => setQuery(e.target.value)} />
              <div className="cms-side-title">Pages</div>
              {advPages.map((p) => (
                <div key={p.id}>
                  <button className={`cms-nav ${advSel.page === p.id ? 'on' : ''}`} onClick={() => { setAdvSel({ page: p.id, section: null }); setQuery(''); }}>{p.label}</button>
                  {advSel.page === p.id && !query && (
                    <div className="cms-subnav">
                      {(schema.sections[p.id] || []).filter((s) => fieldsFor(p.id, s.id).length).map((s) => (
                        <button key={s.id} className={advSection === s.id ? 'on' : ''} onClick={() => setAdvSel({ page: p.id, section: s.id })}>{s.label} <em>{fieldsFor(p.id, s.id).length}</em></button>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </nav>
            <main className="cms-main">
              {results ? (<><h2>Search results</h2>{results.map(advField)}{!results.length && <p className="cms-hint">No matches.</p>}</>)
                : (<><h2>All text <small>/ {advPages.find((p) => p.id === advSel.page)?.label}</small></h2>
                  <p className="cms-hint top">The complete list, section by section. Most people find it easier to click things on the page instead.</p>
                  {advSection && fieldsFor(advSel.page, advSection).map(advField)}</>)}
            </main>
          </>
        )}
      </div>

      {(dirty > 0 || toast) && (
        <div className="cms-savebar">
          <span>{dirty > 0 ? `${dirty} change${dirty > 1 ? 's' : ''} not saved yet` : toast}</span>
          {dirty > 0 && (<><button className="cms-btn" onClick={discard}>Undo all</button>
            <button className="cms-btn primary" onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save changes'}</button></>)}
        </div>
      )}
      {picker && <MediaPicker type={schema.fields[picker].type} onPick={pickMedia} onClose={() => setPicker(null)} />}
    </div>
  );
}

export default function Admin() {
  const [authed, setAuthed] = useState(!!getToken());
  const out = useCallback(() => { setToken(''); setAuthed(false); }, []);
  useEffect(() => { document.title = 'Site editor'; }, []);
  return <div className="cms-root">{authed ? <Workspace onLogout={out} /> : <Login onDone={() => setAuthed(true)} />}</div>;
}

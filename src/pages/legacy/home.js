// Glimpse-of-craft cards: click to play the local video in place.
document.querySelectorAll('.glimpse-craft-card').forEach(function (card) {
  card.addEventListener('click', function () {
    var v = card.querySelector('video');
    if (!v) return;
    if (!v.src) { v.src = card.dataset.glimpseSrc; v.muted = false; v.controls = true; v.style.pointerEvents = 'auto'; }
    card.classList.add('is-playing');
    v.play().catch(function () {});
  });
});

// Contact form: no backend in the clone, show the success message only.
var form = document.getElementById('contact-form');
if (form) {
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    form.querySelector('.cf-submit').style.display = 'none';
    document.getElementById('cf-success').style.display = 'block';
  });
}

// Hero reel carousel: the reel in the middle is open and plays silently; the others tilt away on each side.
// Clicking a side reel brings it to the middle; clicking the middle one opens the fullscreen reels viewer.
(function () {
  var show = document.querySelector('.reel-showcase');
  if (!show) return;
  var stage = show.querySelector('.reel-stage');
  var cards = Array.prototype.slice.call(stage.querySelectorAll('.stack-card'));
  var dotsBox = show.querySelector('.reel-dots');
  var n = cards.length;
  var active = Math.floor(n / 2);
  var dots = [];
  var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var phone = window.matchMedia ? window.matchMedia('(max-width: 767px)') : { matches: false };
  var visible = cards.map(function () { return !('IntersectionObserver' in window); });
  var ratios = cards.map(function () { return 0; });
  var current = -1, suspended = false;

  cards.forEach(function (card, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'reel-dot'; b.setAttribute('aria-label', 'Show reel ' + (i + 1));
    b.addEventListener('click', function () { go(i); });
    dotsBox.appendChild(b); dots.push(b);

    // real length of each video, read from the file itself
    var src = (card.getAttribute('data-src') || '').split('#')[0];
    var chip = card.querySelector('.reel-dur');
    if (src && chip) {
      var v = document.createElement('video');
      v.preload = 'metadata'; v.muted = true;
      v.addEventListener('loadedmetadata', function () {
        var t = Math.round(v.duration || 0);
        if (t > 0) chip.textContent = Math.floor(t / 60) + ':' + ('0' + (t % 60)).slice(-2);
        v.removeAttribute('src'); v.load();
      });
      v.src = src;
    }
  });

  function layout() {
    cards.forEach(function (card, i) {
      var d = i - active;
      if (d > n / 2) d -= n;
      if (d < -n / 2) d += n;
      card.setAttribute('data-pos', d);
      card.setAttribute('aria-hidden', Math.abs(d) > 2 ? 'true' : 'false');
      card.tabIndex = d === 0 ? 0 : -1;
      dots[i].classList.toggle('on', d === 0);
    });
  }
  function go(i) { active = (i % n + n) % n; layout(); }
  function openViewer(i) { if (window.__reelViewer) window.__reelViewer.open(i); }

  show.querySelector('.reel-arrow.prev').addEventListener('click', function () { go(active - 1); });
  show.querySelector('.reel-arrow.next').addEventListener('click', function () { go(active + 1); });
  // a side reel comes to the middle first; the one in the middle opens fullscreen (on phones every reel opens directly)
  stage.addEventListener('click', function (e) {
    var card = e.target.closest ? e.target.closest('.stack-card') : null;
    var i = card ? cards.indexOf(card) : -1;
    if (i < 0) return;
    e.stopPropagation(); e.preventDefault();
    if (phone.matches || i === active) { go(i); openViewer(i); } else go(i);
  }, true);
  document.addEventListener('keydown', function (e) {
    if (!show.contains(document.activeElement)) return;
    if (e.key === 'ArrowLeft') { go(active - 1); e.preventDefault(); }
    if (e.key === 'ArrowRight') { go(active + 1); e.preventDefault(); }
    if ((e.key === 'Enter' || e.key === ' ') && document.activeElement === cards[active]) { openViewer(active); e.preventDefault(); }
  });

  // Preview: only the open reel plays (silently, on a loop); the others wait on their first frame.
  // Nothing plays when the section is off screen, behind the viewer, or when the visitor asked for reduced motion.
  function preview(i, on, restart) {
    var v = cards[i].querySelector('video');
    if (!v) return;
    if (!on) {
      if (v.getAttribute('src')) { v.pause(); try { v.currentTime = 0; } catch (e) {} }
      return;
    }
    if (!v.getAttribute('src')) {
      var s = (cards[i].getAttribute('data-src') || '').split('#')[0];
      if (!s) return;
      v.src = s;
    }
    v.muted = true; v.defaultMuted = true; v.loop = true; v.playsInline = true;
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    if (restart) { try { v.currentTime = 0; } catch (e) {} }
    if (v.paused) { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); }
  }
  function sync() {
    var target = -1;
    if (!reduce && !suspended) {
      if (phone.matches) {
        var best = 0.3;
        ratios.forEach(function (r, i) { if (r >= best) { best = r; target = i; } });
      } else if (visible[active]) target = active;
    }
    cards.forEach(function (c, i) { preview(i, i === target, i === target && target !== current); });
    current = target;
  }
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { var i = cards.indexOf(en.target); visible[i] = en.isIntersecting; ratios[i] = en.intersectionRatio; });
      sync();
    }, { threshold: [0, 0.25, 0.5, 0.75, 1] });
    cards.forEach(function (c) { io.observe(c); });
  }
  var baseLayout = layout;
  layout = function () { baseLayout(); sync(); };

  // the viewer pauses the previews while it is open, and the carousel lands on the reel the visitor finished on
  document.addEventListener('reelviewer:open', function () { suspended = true; current = -1; sync(); });
  document.addEventListener('reelviewer:close', function (e) {
    suspended = false; current = -1;
    if (e.detail && typeof e.detail.index === 'number') go(e.detail.index); else sync();
  });

  layout();
})();

// Fullscreen reels viewer: a phone on the right plays the reel, the text on the left follows it.
// Scroll, swipe or use the arrows to move between reels, like scrolling Instagram Reels.
(function () {
  var viewer = document.querySelector('.rv');
  if (!viewer) return;
  var phone = viewer.querySelector('.rv-phone');
  var screen = viewer.querySelector('.rv-screen');
  var track = viewer.querySelector('.rv-track');
  var slides = Array.prototype.slice.call(track.querySelectorAll('.rv-slide'));
  var texts = Array.prototype.slice.call(viewer.querySelectorAll('.rv-text'));
  var ticksBox = viewer.querySelector('.rv-ticks');
  var cur = viewer.querySelector('.rv-cur');
  var soundBtn = viewer.querySelector('.rv-sound');
  var likeBtn = viewer.querySelector('.rv-like');
  var bar = viewer.querySelector('.rv-bar i');
  var up = viewer.querySelector('.rv-arrow.up');
  var down = viewer.querySelector('.rv-arrow.down');
  var n = slides.length;
  var active = 0, sound = true, locked = false, isOpen = false, lastFocus = null;
  var pad = function (x) { return (x < 10 ? '0' : '') + x; };
  viewer.querySelector('.rv-total').textContent = pad(n);

  var ticks = slides.map(function (_, i) {
    var b = document.createElement('button');
    b.type = 'button'; b.className = 'rv-tick'; b.setAttribute('aria-label', 'Show reel ' + (i + 1));
    b.addEventListener('click', function () { go(i); });
    ticksBox.appendChild(b);
    return b;
  });

  function videoOf(i) { return slides[i].querySelector('video'); }
  function load(i, preload) {
    var v = videoOf(i);
    if (!v) return null;
    if (!v.getAttribute('src')) {
      var s = (slides[i].getAttribute('data-src') || '').split('#')[0];
      if (!s) return null;
      v.src = s;
    }
    v.preload = preload;
    return v;
  }
  slides.forEach(function (sl, i) {
    var v = videoOf(i);
    if (!v) return;
    v.addEventListener('ended', function () { if (isOpen && i === active) go((active + 1) % n); });   // next reel plays on its own
    v.addEventListener('timeupdate', function () { if (i === active && v.duration) bar.style.transform = 'scaleX(' + (v.currentTime / v.duration) + ')'; });
    v.addEventListener('pause', function () { if (i === active && isOpen) screen.classList.toggle('paused', !v.ended); });
    v.addEventListener('play', function () { if (i === active) screen.classList.remove('paused'); });
  });

  function paintSound() {
    soundBtn.textContent = sound ? 'Sound on' : 'Sound off';
    soundBtn.setAttribute('aria-label', sound ? 'Turn sound off' : 'Turn sound on');
  }
  function stopAll() {
    slides.forEach(function (sl, i) {
      var v = videoOf(i);
      if (v && v.getAttribute('src')) { v.pause(); try { v.currentTime = 0; } catch (e) {} }
    });
  }
  function playActive() {
    slides.forEach(function (sl, i) {
      if (i === active) return;
      var o = videoOf(i);
      if (o && o.getAttribute('src')) { o.pause(); try { o.currentTime = 0; } catch (e) {} }
    });
    var v = load(active, 'auto');
    if (!v) return;
    v.loop = false; v.muted = !sound; v.defaultMuted = !sound; v.playsInline = true; v.setAttribute('playsinline', '');
    try { v.currentTime = 0; } catch (e) {}
    bar.style.transform = 'scaleX(0)';
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () {
      if (!v.muted) { sound = false; v.muted = true; paintSound(); var again = v.play(); if (again && again.catch) again.catch(function () {}); }
    });
    load((active + 1) % n, 'metadata');
  }

  function go(i, instant) {
    active = (i % n + n) % n;
    if (instant) track.style.transition = 'none';
    track.style.transform = 'translateY(-' + (active * 100) + '%)';
    if (instant) { void track.offsetHeight; track.style.transition = ''; }
    texts.forEach(function (t, k) { t.classList.toggle('on', k === active); });
    ticks.forEach(function (t, k) { t.classList.toggle('on', k === active); });
    cur.textContent = pad(active + 1);
    likeBtn.classList.remove('on');
    up.disabled = active === 0;
    down.disabled = active === n - 1;
    playActive();
  }
  function step(dir) { var nx = active + dir; if (nx >= 0 && nx < n) go(nx); }

  function open(i) {
    if (isOpen) return;
    lastFocus = document.activeElement;
    isOpen = true; sound = true; paintSound();
    viewer.hidden = false;
    document.documentElement.style.overflow = 'hidden';
    document.dispatchEvent(new CustomEvent('reelviewer:open'));
    go(typeof i === 'number' ? i : 0, true);
    phone.focus({ preventScroll: true });
  }
  function close() {
    if (!isOpen) return;
    isOpen = false;
    stopAll();
    viewer.hidden = true;
    screen.classList.remove('paused');
    document.documentElement.style.overflow = '';
    document.dispatchEvent(new CustomEvent('reelviewer:close', { detail: { index: active } }));
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  window.__reelViewer = { open: open, close: close };

  up.addEventListener('click', function () { step(-1); });
  down.addEventListener('click', function () { step(1); });
  viewer.querySelector('.rv-close').addEventListener('click', close);
  viewer.addEventListener('click', function (e) { if (e.target === viewer || e.target.classList.contains('rv-stage')) close(); });
  document.addEventListener('keydown', function (e) {
    if (!isOpen) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.key === 'ArrowDown') { step(1); e.preventDefault(); }
    if (e.key === 'ArrowUp') { step(-1); e.preventDefault(); }
  });

  // scrolling anywhere in the viewer moves between reels
  viewer.addEventListener('wheel', function (e) {
    e.preventDefault();
    if (Math.abs(e.deltaY) < 4 || locked) return;
    var nx = active + (e.deltaY > 0 ? 1 : -1);
    if (nx < 0 || nx >= n) return;
    locked = true; setTimeout(function () { locked = false; }, 700);
    go(nx);
  }, { passive: false });

  // swipe up or down on the screen; a tap pauses or resumes
  var y0 = null;
  screen.addEventListener('pointerdown', function (e) { if (!e.target.closest('button')) y0 = e.clientY; });
  screen.addEventListener('pointercancel', function () { y0 = null; });
  screen.addEventListener('pointerup', function (e) {
    if (y0 === null) return;
    var dy = y0 - e.clientY; y0 = null;
    if (Math.abs(dy) > 45) { step(dy > 0 ? 1 : -1); return; }
    if (Math.abs(dy) < 8) {
      var v = load(active, 'auto');
      if (!v) return;
      if (v.paused) { v.muted = !sound; var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); } else v.pause();
    }
  });
  soundBtn.addEventListener('click', function () {
    sound = !sound; paintSound();
    var v = videoOf(active);
    if (v) { v.muted = !sound; v.defaultMuted = !sound; }
  });
  likeBtn.addEventListener('click', function () { likeBtn.classList.toggle('on'); });
  paintSound();
})();

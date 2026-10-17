
/* ─── Lazy-load + auto-release local video thumbnails ──────────────────
   iOS Safari can only actively decode a small number of <video> elements
   at once (roughly 4-6 total, page-wide). This page has 7 local mp4
   cards across the Edits and Shoots sections; simply lazy-loading by
   viewport (the old approach) wasn't enough on its own, because once a
   card was "activated" it was NEVER released again as the page scrolled —
   so by the time a visitor reached the Shoots section further down, the
   Edits section above had usually already used up iOS's whole decode
   budget, and every Shoots thumbnail failed silently (the "some
   videos/thumbnails don't show, but Android is always fine" symptom —
   Android/Chrome has no such limit).

   FIX: once a card nears the viewport, load it just long enough to grab
   ONE real decoded frame, paint that frame as a plain CSS background on
   the <video> element itself, then immediately release the video (drop
   its src). Visually nothing changes — it's a static frame — but the
   decode slot is freed right away, so the total number of *currently*
   decoding videos stays tiny no matter how many thumbnail cards are on
   the page. Clicking a card to actually play it reloads a fresh video
   on demand. */
function activateLazyVideo(v){
  if (!v || !v.dataset.lazySrc) return;
  if (v.dataset.lazyActivated === '1') return;
  v.dataset.lazyActivated = '1';
  v.src = v.dataset.lazySrc;
  v.preload = 'auto';
  v.load();
}
function releaseLazyVideo(v){
  if (!v || v.dataset.lazyActivated !== '1') return;
  v.pause();
  v.removeAttribute('src');
  v.load();
  v.dataset.lazyActivated = '0';
}
window.activateLazyVideo = activateLazyVideo;
window.releaseLazyVideo  = releaseLazyVideo;
(function(){
  function wireThumb(v){
    /* If this card already ships a real, pre-made poster image (a static
       file in /assets or /edits, hand-set in the HTML — e.g. the 2nd
       edits video), never let the runtime capture below touch it. That
       poster is already correct and always present the instant the page
       loads, on every device, with zero decode/timing risk. Overwriting
       it with a JS-captured frame is strictly a downgrade — on a slow or
       inconsistent decode (which iOS Safari is prone to for lazy-loaded
       video) the captured frame can come out black/blank and permanently
       replace the good static one. So: has a poster already → skip
       capture entirely, only wire up lazy loading for actual playback. */
    if (v.hasAttribute('poster') && v.getAttribute('poster')) {
      /* Verify the static poster file actually loads before trusting it.
         If it 404s (e.g. the file was never uploaded/renamed on the
         server — exactly what was happening on iPhone for the 2nd Edits
         video), iOS Safari shows nothing at all for a <video preload="none">
         with a broken poster and no fallback, since the capture logic
         below was being skipped entirely. Falling back to the same
         JS frame-capture every other local video card already uses keeps
         this card from ever going blank again, even if the poster file
         goes missing in the future. */
      var testImg = new Image();
      testImg.onload = function(){ v.dataset.captured = '1'; };
      testImg.onerror = function(){
        v.removeAttribute('poster');
        v.style.backgroundImage = 'none';
        wireCaptureFallback(v);
      };
      testImg.src = v.getAttribute('poster');
      return;
    }
    wireCaptureFallback(v);
  }

  function wireCaptureFallback(v){

    /* Per-card override for which frame to grab (some clips are dark/
       blank at 0.1s) — falls back to 0.1s. */
    var raw = parseFloat(v.getAttribute('data-thumb-time'));
    var thumbTime = (!isNaN(raw) && raw > 0) ? raw : 0.1;

    function doSeek(){ try { v.currentTime = thumbTime; } catch(e){} }
    if (v.readyState >= 1) doSeek();
    else v.addEventListener('loadedmetadata', doSeek, { once: true });

    function capture(){
      if (v.dataset.captured === '1') return false;
      if (!v.videoWidth || !v.videoHeight) return false;
      try{
        var c = document.createElement('canvas');
        c.width = v.videoWidth; c.height = v.videoHeight;
        c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
        var dataUrl = c.toDataURL('image/jpeg', 0.82);
        /* Native `poster` attribute, not just a CSS background-image. Once
           releaseLazyVideo() strips the <video>'s src, the element has no
           active decode surface — on desktop/iOS that empty surface is
           transparent so the CSS background behind it showed, but on
           Android Chrome the empty surface paints opaque black and hides
           any CSS background behind it (this was the "thumbnails don't
           show on Android" bug for local shoot/edit clips). `poster` is
           painted BY the video element itself when it has no source, so it
           shows on every platform. CSS background kept as a fallback. */
        v.poster = dataUrl;
        v.style.backgroundImage = 'url(' + dataUrl + ')';
        v.style.backgroundSize = 'cover';
        v.style.backgroundPosition = 'center';
        v.dataset.captured = '1';
        releaseLazyVideo(v);
        /* Force a repaint. Android Chrome sometimes keeps showing the old
           (empty/black) surface for a beat after the src is stripped and
           poster is set, until the element is forced to re-layout. */
        void v.offsetHeight;
        return true;
      } catch(e) { return false; /* leave the live decoded frame showing */ }
    }

    /* 'seeked' is the ONLY event that reliably confirms the frame at our
       deliberately-picked thumbTime is actually ready — this is the
       authoritative capture path, and it's what makes per-video
       data-thumb-time (dark/blank opening frames) actually work. */
    v.addEventListener('seeked', capture);

    /* 'loadeddata'/'canplay' can fire the instant the FIRST frame (time 0)
       is decoded — often before our doSeek() above has even taken effect.
       Capturing on those immediately would freeze whatever frame happens
       to be on screen at that moment, which for some clips is a black/
       blank opening frame — permanently overwriting the correct one once
       'seeked' fires. So these are only used as a delayed safety net: if
       'seeked' hasn't already captured a frame after a short wait, grab
       whatever is available rather than leave the card blank. */
    function fallbackCapture(){
      setTimeout(function(){ capture(); }, 700);
    }
    v.addEventListener('loadeddata', fallbackCapture);
    v.addEventListener('canplay', fallbackCapture);

    /* Last-resort retry: on a flaky mobile connection the initial seek's
       data may never arrive at all. Re-issue the seek once more a couple
       seconds after activation instead of leaving the card permanently
       blank. */
    v.addEventListener('loadedmetadata', function(){
      setTimeout(function(){
        if (v.dataset.captured === '1') return;
        doSeek();
      }, 2500);
    }, { once: true });
  }

  var lazyVideos = document.querySelectorAll('video[data-lazy-src]');
  lazyVideos.forEach(wireThumb);
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function(entries, obs){
      entries.forEach(function(entry){
        if (entry.isIntersecting) {
          activateLazyVideo(entry.target);
          obs.unobserve(entry.target);
        }
      });
    }, { rootMargin: '500px 0px', threshold: 0.01 });
    lazyVideos.forEach(function(v){ io.observe(v); });
  } else {
    lazyVideos.forEach(activateLazyVideo);
  }
})();

/* ─── Fullscreen lightbox for the Shoots grid ───────────────────────────
   The Shoots cards sit inside a container with overflow:hidden +
   border-radius + a hover transform. Playing a <video> or iframe directly
   inside that kind of container is a known Chrome/Safari GPU-compositing
   trap: the browser can paint a second "ghost" copy of the video frame
   elsewhere in the grid while it plays. Opening playback in a body-level
   overlay (same trick already used elsewhere on this site) sidesteps the
   clipping/transform context entirely, so no ghost copy can appear. The
   grid itself, its columns and masonry logic are completely untouched. */
function openShootsLightbox(mediaEl, card) {
  var overlay = document.createElement('div');
  overlay.style.cssText = [
    'position:fixed', 'inset:0', 'top:0', 'left:0', 'right:0', 'bottom:0',
    'width:100%', 'height:100%', 'z-index:2147483647',
    'background:#000',
    'display:flex', 'align-items:center', 'justify-content:center',
    'padding:24px'
  ].join(';');

  /* Mobile browsers can leave a gap at the top of a fixed, inset:0
     overlay while the address bar is animating in/out. Locking body
     scroll while the lightbox is open keeps the viewport (and the
     overlay covering it) stable, so the site header can't peek through. */
  var prevOverflow = document.documentElement.style.overflow;
  document.documentElement.style.overflow = 'hidden';

  /* A relatively-positioned wrapper hugs whatever size the media ends up
     rendering at, so a custom play/pause button (added below, for
     <video>) can be centered on the media itself — not on the whole
     screen — regardless of portrait/landscape shape. */
  var mediaWrap = document.createElement('div');
  mediaWrap.style.cssText = 'position:relative; display:inline-flex; max-width:92vw; max-height:88vh;';

  mediaEl.style.cssText += ';max-width:92vw;max-height:88vh;width:auto;height:auto;border-radius:12px;box-shadow:0 24px 64px rgba(0,0,0,0.7);outline:none;display:block;';

  var isDriveOrYT = mediaEl.tagName === 'IFRAME';

  if (isDriveOrYT) {
    /* YouTube/Drive have no intrinsic size of their own. Google Drive's
       embedded player already letterboxes the real video correctly
       inside whatever box it's given — trying to pre-compute an exact
       pixel ratio ourselves (from a thumbnail that may not represent
       the true crop, or hasn't even loaded yet) was producing a tiny,
       badly-boxed player. Simpler and reliable: just give it one big,
       roomy, fixed-ratio box and let Drive/YouTube handle the real
       aspect ratio internally.
       On small phones this is sized closer to a portrait box (most
       shoot clips are filmed vertically) so Drive's own play/volume/
       fullscreen controls sit inside the visible video area instead of
       floating in a thin landscape strip with big empty bars. */
    var isNarrow = window.innerWidth <= 640;
    mediaEl.style.width  = isNarrow ? 'min(92vw, 480px)'  : 'min(92vw, 960px)';
    mediaEl.style.height = isNarrow ? 'min(78vh, 780px)'  : 'min(88vh, 540px)';
  }

  var closeBtn = document.createElement('button');
  closeBtn.textContent = '✕';
  closeBtn.setAttribute('aria-label', 'Close video');
  closeBtn.style.cssText = [
    'position:absolute', 'top:18px', 'right:22px',
    'background:rgba(255,255,255,0.12)',
    'border:none', 'border-radius:50%',
    'width:38px', 'height:38px',
    'font-size:16px', 'color:#fff',
    'cursor:pointer', 'line-height:1',
    'display:flex', 'align-items:center', 'justify-content:center',
    'z-index:1'
  ].join(';');

  function close() {
    if (mediaEl.tagName === 'VIDEO') { mediaEl.pause(); mediaEl.src = ''; }
    else { mediaEl.src = ''; } // stop YT/Drive iframe playback
    document.documentElement.style.overflow = prevOverflow;
    document.body.removeChild(overlay);
    document.removeEventListener('keydown', onEsc);
    if (card) card.classList.remove('playing');
  }
  function onEsc(e) { if (e.key === 'Escape') close(); }

  closeBtn.addEventListener('click', close);
  overlay.addEventListener('click', function(e) { if (e.target === overlay) close(); });
  document.addEventListener('keydown', onEsc);

  if (mediaEl.tagName === 'VIDEO') {
    mediaEl.addEventListener('ended', close, { once: true });

    /* Custom minimal play/pause control instead of the native `controls`
       attribute. Native controls are what Android Chrome uses as its cue
       to hand playback off to the phone's own fullscreen video player
       (losing our close button / branding, and occasionally failing to
       paint a frame). A plain tap-to-toggle button keeps playback fully
       inside our own overlay on every device. */
    var toggleBtn = document.createElement('button');
    toggleBtn.setAttribute('aria-label', 'Play or pause video');
    toggleBtn.style.cssText = [
      'position:absolute', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
      'width:60px', 'height:60px', 'border-radius:50%',
      'background:rgba(0,0,0,0.45)', 'border:none', 'color:#fff',
      'display:flex', 'align-items:center', 'justify-content:center',
      'cursor:pointer', 'z-index:1', 'transition:opacity .25s ease',
      'padding:0'
    ].join(';');
    var playIcon = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>';
    var pauseIcon = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M6 5h4v14H6zM14 5h4v14h-4z" fill="currentColor"/></svg>';
    var hideTimer;
    function syncIcon() { toggleBtn.innerHTML = mediaEl.paused ? playIcon : pauseIcon; }
    function reveal() {
      toggleBtn.style.opacity = '1';
      clearTimeout(hideTimer);
      if (!mediaEl.paused) hideTimer = setTimeout(function () { toggleBtn.style.opacity = '0'; }, 1800);
    }
    toggleBtn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (mediaEl.paused) mediaEl.play().catch(function(){}); else mediaEl.pause();
    });
    mediaEl.addEventListener('click', function () {
      if (mediaEl.paused) mediaEl.play().catch(function(){}); else mediaEl.pause();
    });
    mediaEl.addEventListener('play', function () { syncIcon(); reveal(); });
    mediaEl.addEventListener('pause', function () { syncIcon(); reveal(); });
    syncIcon();
    reveal();
    mediaWrap.appendChild(mediaEl);
    mediaWrap.appendChild(toggleBtn);
  } else {
    mediaWrap.appendChild(mediaEl);
  }

  /* ─── Real-ratio sizing for <video>, guaranteed (no race with the
     network): read its OWN real videoWidth/videoHeight the moment
     metadata is available and lock that in as a CSS aspect-ratio — the
     source of truth, never guessed from a thumbnail. */
  if (mediaEl.tagName === 'VIDEO') {
    function applyRealRatio() { mediaEl.style.aspectRatio = mediaEl.videoWidth + ' / ' + mediaEl.videoHeight; }
    if (mediaEl.readyState >= 1 && mediaEl.videoWidth) applyRealRatio();
    else mediaEl.addEventListener('loadedmetadata', applyRealRatio, { once: true });
  }

  overlay.appendChild(mediaWrap);
  overlay.appendChild(closeBtn);
  document.body.appendChild(overlay);
}

/* ─── Local video click-to-play ─── */
function playLocal(card) {
  if (card.classList.contains('playing')) return;

  if (card.closest('.shoots-uniform-grid')) {
    card.classList.add('playing');
    var thumbVideo = card.querySelector('video');
    var src = thumbVideo.dataset.lazySrc || thumbVideo.getAttribute('src');
    var video = document.createElement('video');
    video.src = src;
    video.autoplay = true;
    video.playsInline = true;
    video.muted = false;
    openShootsLightbox(video, card);
    video.play().catch(function(){});
    return;
  }

  card.classList.add('playing');
  var video = card.querySelector('video');
  activateLazyVideo(video);
  video.controls = true;
  /* Videos start muted so iOS Safari will actually buffer/render the
     thumbnail frame (it silently refuses to preload unmuted video data).
     Unmute here, on the user's tap, so real playback has sound. */
  video.muted = false;
  video.play().catch(function(){});
  card.onclick = null;
  card.style.cursor = 'default';
}

/* ─── YouTube card click-to-play: thumbnail loads instantly, iframe only injected on click ─── */
function playYT(card) {
  if (card.classList.contains('playing')) return;
  var id = card.getAttribute('data-yt');

  if (card.closest('.shoots-uniform-grid')) {
    card.classList.add('playing');
    var liframe = document.createElement('iframe');
    liframe.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
    liframe.setAttribute('title', 'YouTube video player');
    liframe.setAttribute('frameborder', '0');
    liframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
    liframe.setAttribute('allowfullscreen', '');
    liframe.style.cssText = 'border:0;';
    openShootsLightbox(liframe, card);
    return;
  }

  card.classList.add('playing');
  var iframe = document.createElement('iframe');
  iframe.className = 'yt-frame';
  iframe.src = 'https://www.youtube.com/embed/' + id + '?autoplay=1&playsinline=1&rel=0';
  iframe.setAttribute('title', 'YouTube video player');
  iframe.setAttribute('frameborder', '0');
  iframe.setAttribute('allow', 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share');
  iframe.setAttribute('allowfullscreen', '');
  copyThumbRatio(card, iframe);
  card.appendChild(iframe);
  card.onclick = null;
  card.style.cursor = 'default';
}

/* ─── Google Drive card click-to-play: thumbnail loads instantly, video only injected on click ─── */
function playDrive(card) {
  if (card.classList.contains('playing')) return;
  var id = card.getAttribute('data-drive');

  if (card.closest('.shoots-uniform-grid')) {
    card.classList.add('playing');
    /* Direct-streaming the raw Drive file into a plain <video> tag was
       failing to load for these files (private/size/permission limits
       on Drive's download endpoint) — the video never actually started,
       which is exactly why the ratio never corrected itself and the
       play/pause button never got the chance to auto-hide. Google's own
       /preview embed is the officially supported route and reliably
       renders the real video with its real aspect ratio on every
       device — no guessing, no fallback dance needed. */
    var liframe = document.createElement('iframe');
    liframe.src = 'https://drive.google.com/file/d/' + id + '/preview';
    liframe.setAttribute('title', 'Video player');
    liframe.setAttribute('frameborder', '0');
    liframe.setAttribute('allow', 'autoplay');
    liframe.setAttribute('allowfullscreen', '');
    liframe.style.cssText = 'border:0;';
    openShootsLightbox(liframe, card);
    return;
  }

  card.classList.add('playing');
  var iframe = document.createElement('iframe');
  iframe.className = 'yt-frame';
  iframe.src = 'https://drive.google.com/file/d/' + id + '/preview';
  iframe.setAttribute('title', 'Video player');
  iframe.setAttribute('frameborder', '0');
  iframe.setAttribute('allow', 'autoplay');
  iframe.setAttribute('allowfullscreen', '');
  copyThumbRatio(card, iframe);
  card.appendChild(iframe);
  card.onclick = null;
  card.style.cursor = 'default';
}

/* ─── Carries the thumbnail's real aspect ratio over to the iframe (Shoots
   masonry grid only) so the card doesn't jump or collapse when it starts playing ─── */
function copyThumbRatio(card, iframe) {
  if (!card.closest('.shoots-uniform-grid')) return;
  if (card.dataset.realRatio) {
    iframe.style.aspectRatio = card.dataset.realRatio; // real video ratio from YouTube oEmbed
    return;
  }
  var thumb = card.querySelector('img.yt-thumb');
  if (thumb && thumb.style.aspectRatio) {
    iframe.style.aspectRatio = thumb.style.aspectRatio;
  }
}

/* ─── Shoots masonry: build real column <div>s in JS instead of using CSS
   column-count (which has a Chrome bug that duplicates/ghosts <video>
   elements inside column-count layouts). Cards are placed into whichever
   column is currently shortest, and the whole grid is rebalanced once a
   card's real aspect ratio becomes known, so no column is left with a
   big empty gap at the bottom. ─── */

/* Track "is the user actively scrolling right now" so a masonry rebuild
   never fires mid-scroll. Two different bugs came from ignoring this:
   1) Reparenting a card whose lazy video is still mid-load (activated
      by the IntersectionObserver to grab its thumbnail, but not yet
      "playing") interrupts that in-flight load — the browser restarts
      the fetch/decode, which is what looked like "the same video
      appearing again" plus extra lag, since iOS was now re-decoding a
      video it had already started.
   2) Forcing scrollTo() to correct a height-change while iOS is still
      mid-momentum-scroll fights the OS's own compositor-driven scroll,
      which is what looked like snapping back upward instead of a clean
      correction.
   Waiting until scrolling has actually stopped before touching the DOM
   avoids both. */
var shootsLastScrollAt = 0;
window.addEventListener('scroll', function(){ shootsLastScrollAt = Date.now(); }, { passive: true });
function shootsIsScrolling(){ return (Date.now() - shootsLastScrollAt) < 400; }

function buildShootsMasonry(force) {
  var grid = document.querySelector('.shoots-uniform-grid');
  if (!grid) return;

  /* Never re-parent cards while a video/iframe inside this grid is
     currently playing — moving a playing <video> in the DOM makes the
     browser reload it, which looked like the clip "double playing".
     Same protection extends to any card whose lazy video has been
     activated but hasn't finished grabbing its thumbnail yet (still
     mid-load) — reparenting THAT restarts the load too. And skip
     entirely while the user's finger/momentum is actively scrolling. */
  if (grid.querySelector('.lv-card.playing')) return;
  if (grid.querySelector('video[data-lazy-activated="1"]:not([data-captured="1"])')) return;
  if (shootsIsScrolling()) return;

  if (!buildShootsMasonry._cards) {
    buildShootsMasonry._cards = Array.prototype.slice.call(grid.querySelectorAll('.lv-card'));
  }
  var cards = buildShootsMasonry._cards;
  if (!cards.length) return;

  var cols = window.innerWidth <= 560 ? 1 : (window.innerWidth <= 900 ? 2 : 3);
  if (!force && grid.dataset.cols == cols) return;
  grid.dataset.cols = cols;

  /* Reparenting every card (innerHTML = '' + re-append) changes the
     grid's total height the instant it happens. If that height changes
     while the grid is above/around the current scroll position — which
     is exactly when it's mid-viewport during a scroll — the browser

     keeps the same scrollTop but the content under it has shifted, so
     the page appears to jump backward to cards already scrolled past.
     That's the "2-4 videos in, then snaps back to the same videos"
     symptom. Recording the scroll position right before the rebuild and
     restoring it right after (synchronously, in the same task, before
     the browser paints) keeps the rebuild invisible instead of visually
     yanking the page. */
  var scrollYBefore = window.scrollY;

  grid.innerHTML = '';
  var columns = [], heights = [];
  for (var i = 0; i < cols; i++) {
    var col = document.createElement('div');
    col.className = 'shoots-col';
    grid.appendChild(col);
    columns.push(col);
    heights.push(0);
  }
  cards.forEach(function(card) {
    var minIdx = 0;
    for (var j = 1; j < cols; j++) {
      if (heights[j] < heights[minIdx]) minIdx = j;
    }
    columns[minIdx].appendChild(card);
    heights[minIdx] += card.offsetHeight + 20;
  });

  if (window.scrollY !== scrollYBefore) {
    window.scrollTo(window.scrollX, scrollYBefore);
  }
}
buildShootsMasonry();
window.addEventListener('resize', (function() {
  var t;
  var lastWidth = window.innerWidth;
  return function() {
    clearTimeout(t);
    t = setTimeout(function() {
      /* iOS Safari fires 'resize' repeatedly while scrolling — mainly
         because its address bar collapses/expands, which changes
         innerHeight but NOT innerWidth. The old code passed force=true
         here unconditionally, so EVERY one of those events tore down
         the whole Shoots grid (grid.innerHTML = '' + re-append all
         cards + re-measure offsetHeight for each, synchronously) even
         though the column count never actually changed. That's exactly
         what showed up as Shoots "hanging" while scrolling, and as the
         page suddenly jumping up into the Edits section (the DOM
         reparenting shifts layout mid-scroll). Only rebuild when the
         width — and therefore the column count — has genuinely
         changed; buildShootsMasonry() itself already no-ops when the
         column count is unchanged, so we don't even need force here. */
      if (window.innerWidth === lastWidth) return;
      lastWidth = window.innerWidth;
      buildShootsMasonry();
    }, 200);
  };
})());
/* Thumbnail seeking/capture for .lv-card videos is now handled entirely
   by wireThumb() above (it reads data-thumb-time itself) — this used to
   be a second, separate seek routine running in parallel on the very
   same <video> elements, competing with the one above. */
document.addEventListener('DOMContentLoaded', function() {
  buildShootsMasonry();

  /* Tilt-on-hover removed — it shifted the play button off-center on hover/zoom. */

  /* ─── Shoots grid: switch each card from the 16:9 fallback box to the
     media's real aspect ratio once it's known, so nothing gets cropped
     but cards also aren't invisible before the video/image loads. ─── */
  /* IMPORTANT: this only sets the CSS aspect-ratio in place — it must
     NOT trigger a masonry rebuild directly off every single video's
     loadedmetadata. buildShootsMasonry() reparents every card into fresh
     column <div>s (grid.innerHTML = '' + re-append), and moving a
     <video> element in the DOM forces the browser to reload it from
     scratch. Calling the rebuild straight off each video's own event
     meant EVERY video interrupted EVERY OTHER video's decode the moment
     any one of them finished loading — a cascade that showed up as the
     Shoots section flickering/glitching on iPhone.

     But skipping the rebalance entirely (the old approach) is worse than
     "slightly less even" columns: every card starts out assuming a 9:16
     portrait fallback height, and most Shoots cards are Drive/YouTube
     thumbnails whose REAL ratio can be landscape, square, or anything
     else. When that real ratio turns out very different from the 9:16
     guess, the column that guess was balanced into ends up way too
     short or way too tall — exactly the "one video way up top, another
     way down the bottom" layout being reported. So: still rebuild, just
     batched through scheduleShootsRebalance() below (debounced, and a
     no-op while a card is playing) so many ratio-updates in quick
     succession only cause one reflow instead of a cascade. */
  var shootsRebalanceTimer = null;
  function scheduleShootsRebalance() {
    clearTimeout(shootsRebalanceTimer);
    shootsRebalanceTimer = setTimeout(function attempt() {
      var grid = document.querySelector('.shoots-uniform-grid');
      /* buildShootsMasonry() itself silently no-ops while the user is
         scrolling or a card is still mid-load (see the guards inside
         it) — if we don't retry, a rebalance requested during a long
         scroll would simply never happen. Keep re-checking every 250ms
         until it's actually safe to run, instead of firing blind. */
      if (grid && (shootsIsScrolling() || grid.querySelector('.lv-card.playing') ||
          grid.querySelector('video[data-lazy-activated="1"]:not([data-captured="1"])'))) {
        shootsRebalanceTimer = setTimeout(attempt, 250);
        return;
      }
      buildShootsMasonry(true);
    }, 250);
  }
  document.querySelectorAll('.shoots-uniform-grid .lv-card video').forEach(function(v) {
    function applyRatio() {
      if (v.videoWidth && v.videoHeight) {
        v.style.aspectRatio = v.videoWidth + ' / ' + v.videoHeight;
      }
    }
    if (v.readyState >= 1) applyRatio();
    else v.addEventListener('loadedmetadata', applyRatio, { once: true });
  });
  document.querySelectorAll('.shoots-uniform-grid .lv-card img.yt-thumb').forEach(function(img) {
    // Skip YouTube thumbnails here — see the dedicated block below for why.
    if (img.closest('[data-yt]')) return;
    function applyRatio() {
      if (img.naturalWidth && img.naturalHeight) {
        img.style.aspectRatio = img.naturalWidth + ' / ' + img.naturalHeight;
        scheduleShootsRebalance();
      }
    }
    if (img.complete) applyRatio();
    else img.addEventListener('load', applyRatio, { once: true });
  });

  /* ─── YouTube cards: get the REAL video ratio, not the thumbnail's ───
     YouTube's thumbnail images (hqdefault.jpg etc.) are always served at
     a fixed, cropped size (roughly 4:3) no matter what shape the actual
     video is — a landscape video and a vertical one can both produce an
     identically-shaped thumbnail file. Using the thumbnail's own pixel
     dimensions (like the generic handler above does for Drive, where the
     preview genuinely is cropped to the real ratio) was therefore
     forcing YouTube cards into the wrong box regardless of whether the
     source video was actually landscape or portrait. YouTube's public
     oEmbed endpoint reports the real embed width/height instead, so we
     ask it directly for each YouTube card and size the box from that. */
  document.querySelectorAll('.shoots-uniform-grid .lv-card[data-yt]').forEach(function(card) {
    var id = card.getAttribute('data-yt');
    if (!id) return;
    var thumb = card.querySelector('img.yt-thumb');
    fetch('https://www.youtube.com/oembed?url=' + encodeURIComponent('https://www.youtube.com/watch?v=' + id) + '&format=json')
      .then(function(r) { return r.ok ? r.json() : null; })
      .then(function(data) {
        if (!data || !data.width || !data.height) return;
        var ratio = data.width + ' / ' + data.height;
        card.dataset.realRatio = ratio; // used by copyThumbRatio() when the iframe is created on click
        if (thumb) thumb.style.aspectRatio = ratio;
        scheduleShootsRebalance();
      })
      .catch(function(){ /* oEmbed unreachable — keep the portrait fallback box */ });
  });
});

/* ─── Fail-safe: this page's videos/thumbnails/headings sit inside
   .reveal / .reveal-left / .reveal-right / .reveal-pop / .reveal-stagger
   wrappers that js/main.js fades in on scroll (via IntersectionObserver,
   adding an ".in" class). If that external script is slow, blocked, or
   fails to load for any reason, those elements would stay invisible
   forever. This guarantees everything becomes visible regardless. ─── */
(function () {
  var SEL = '.reveal, .reveal-left, .reveal-right, .reveal-pop, .reveal-stagger';

  function revealAll() {
    document.querySelectorAll(SEL).forEach(function (el) {
      el.classList.add('in');
    });
  }

  // Own lightweight IntersectionObserver so things still fade in on
  // scroll normally (matches the site's existing animation feel)...
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in');
          obs.unobserve(entry.target);
        }
      });
    }, { threshold: 0.1 });
    document.querySelectorAll(SEL).forEach(function (el) { io.observe(el); });
  }

  // ...but no matter what, force everything visible after a short
  // delay as an unconditional safety net — nothing can stay hidden.
  window.addEventListener('load', function () {
    setTimeout(revealAll, 900);
  });
  setTimeout(revealAll, 3000);
})();


// Site is dark-mode only; theme is fixed via inline script in each page's
// <head> before first paint. No toggle needed.
(function(){
  document.addEventListener('DOMContentLoaded', () => {
    // Mobile menu toggle
    const burger = document.querySelector('.nav-burger');
    const mobileMenu = document.querySelector('.mobile-menu');
    if(burger && mobileMenu){
      burger.addEventListener('click', ()=> mobileMenu.classList.toggle('open'));
    }

    // Scroll reveal
    const revealSelector = '.reveal, .reveal-stagger, .reveal-left, .reveal-right, .reveal-pop, .slide-stagger, .pop-stagger';
    const revealEls = document.querySelectorAll(revealSelector);
    const io = new IntersectionObserver((entries)=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          entry.target.classList.add('in');
          io.unobserve(entry.target);
        }
      });
    }, {threshold:0.15});
    revealEls.forEach(el=>io.observe(el));

    // Fail-safe: if something never got revealed (e.g. it's already in view before
    // the observer attached, or sits in a very short/edge-case layout), force it
    // visible after a short delay so content never stays permanently hidden.
    setTimeout(()=>{
      document.querySelectorAll(revealSelector).forEach(el=>{
        if(!el.classList.contains('in')) el.classList.add('in');
      });
    }, 2500);

    // ===== Hero entrance sequence (runs once, on load) =====
    const heroEyebrow = document.querySelector('.hero .eyebrow');
    const heroHeading  = document.querySelector('.hero-heading');
    const heroLede     = document.querySelector('.hero p.lede');
    const heroCtas     = document.querySelector('.hero .hero-ctas');
    if(heroHeading){
      requestAnimationFrame(()=>{
        setTimeout(()=> heroEyebrow && heroEyebrow.classList.add('in'), 80);
        setTimeout(()=> heroHeading.classList.add('in'), 220);
        setTimeout(()=> heroLede && heroLede.classList.add('in'), 260);
        setTimeout(()=> heroCtas && heroCtas.classList.add('in'), 260);
      });
    }

    // ===== Rotating word in hero headline: typewriter backspace + type =====
    const rotateEl = document.getElementById('rotate-word');
    if(rotateEl){
      const words = (Array.isArray(window.__CMS_ROTATE__) && window.__CMS_ROTATE__.length) ? window.__CMS_ROTATE__ : ['Convert', 'Engage', 'Perform', 'Grow'];
      let wordIdx = 0;
      let charIdx = rotateEl.textContent.length; // starts fully typed ("Convert")
      let deleting = true;
      const typeSpeed = 75;
      const deleteSpeed = 45;
      const holdTime = 1800;
      const pauseBeforeType = 300;

      const accentEl = rotateEl.parentElement; // .word-inner.accent
      function lockAccentWidth(){
        if(!accentEl) return;
        const prevText = rotateEl.textContent;
        accentEl.style.width = '';
        accentEl.style.textAlign = 'left';
        let maxWidth = 0;
        words.forEach(w=>{
          rotateEl.textContent = w;
          const w2 = accentEl.getBoundingClientRect().width;
          if(w2 > maxWidth) maxWidth = w2;
        });
        rotateEl.textContent = prevText;
        accentEl.style.width = Math.ceil(maxWidth) + 'px';
      }

      function lockHeadingHeight(){
        if(!heroHeading || !rotateEl) return;
        const prevText = rotateEl.textContent;
        heroHeading.style.minHeight = '';
        const longest = words.reduce((a,b)=> b.length > a.length ? b : a, '');
        rotateEl.textContent = longest;
        const h = heroHeading.getBoundingClientRect().height;
        rotateEl.textContent = prevText;
        heroHeading.style.minHeight = h + 'px';
      }

      function lockAll(){
        lockAccentWidth();
        lockHeadingHeight();
      }
      lockAll();
      if(document.fonts && document.fonts.ready){
        document.fonts.ready.then(lockAll);
      }
      let resizeTimer;
      window.addEventListener('resize', ()=>{
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(lockAll, 200);
      });

      function tick(){
        const current = words[wordIdx];
        if(deleting){
          charIdx--;
          rotateEl.textContent = current.slice(0, Math.max(charIdx, 0));
          if(charIdx <= 0){
            deleting = false;
            wordIdx = (wordIdx + 1) % words.length;
            setTimeout(tick, pauseBeforeType);
            return;
          }
          setTimeout(tick, deleteSpeed);
        } else {
          const next = words[wordIdx];
          charIdx++;
          rotateEl.textContent = next.slice(0, charIdx);
          if(charIdx >= next.length){
            deleting = true;
            setTimeout(tick, holdTime);
            return;
          }
          setTimeout(tick, typeSpeed);
        }
      }
      // let the hero entrance animation settle first, then start the cycle
      setTimeout(tick, 2400);
    }

    // ===== Word-split reveal for section headings =====
    document.querySelectorAll('.split-reveal').forEach(el=>{
      const text = el.textContent.trim();
      el.innerHTML = text.split(' ').map((w,i)=>
        `<span class="word-mask" style="transition-delay:${0.05 + i*0.06}s"><span class="word-inner">${w}</span></span>`
      ).join(' ');
    });
    const splitIO = new IntersectionObserver((entries)=>{
      entries.forEach(entry=>{
        if(entry.isIntersecting){
          entry.target.classList.add('in');
          splitIO.unobserve(entry.target);
        }
      });
    }, {threshold:0.4});
    document.querySelectorAll('.split-reveal').forEach(el=>splitIO.observe(el));

    // ===== Stat counter animation =====
    const counters = document.querySelectorAll('[data-count]');
    const countIO = new IntersectionObserver((entries)=>{
      entries.forEach(entry=>{
        if(!entry.isIntersecting) return;
        const el = entry.target;
        const target = parseFloat(el.dataset.count);
        const suffix = el.dataset.suffix || '';
        const duration = 1100;
        const start = performance.now();
        function tick(now){
          const p = Math.min((now - start) / duration, 1);
          const eased = 1 - Math.pow(1 - p, 3);
          el.textContent = Math.round(target * eased) + suffix;
          if(p < 1) requestAnimationFrame(tick);
        }
        requestAnimationFrame(tick);
        countIO.unobserve(el);
      });
    }, {threshold:0.5});
    counters.forEach(el=>countIO.observe(el));

    // FAQ accordion
    document.querySelectorAll('.faq-item').forEach(item=>{
      item.querySelector('.faq-q').addEventListener('click', ()=>{
        const wasOpen = item.classList.contains('open');
        document.querySelectorAll('.faq-item').forEach(i=>i.classList.remove('open'));
        if(!wasOpen) item.classList.add('open');
      });
    });

    // ===== Video cards: local files (data-src) + YouTube fallback (data-yt) =====

    // -- Helper: show a real video frame as thumbnail (no canvas = no CORS issue) --
    // Reuses an existing <video> inside .video-card-media if one was already embedded
    // in the HTML (for instant loading before DOMContentLoaded), otherwise creates one.
    function setupLocalVideoThumbnail(src, media){
      // Reuse any video the HTML already embedded — avoids duplicates.
      // These cards' videos are already wired up by the shared
      // window.initLazyVideos() lazy-load + capture-and-release manager
      // (see the inline script in the hero section), which handles the
      // seek, thumbnail-frame capture, and dark-placeholder reveal — so
      // when a video already exists, this just returns it as-is instead
      // of attaching a second, competing set of listeners.
      let thumb = media.querySelector('video');
      if(!thumb){
        thumb = document.createElement('video');
        thumb.src        = src;
        thumb.muted      = true;
        thumb.defaultMuted = true;
        thumb.setAttribute('muted', '');
        thumb.playsInline= true;
        thumb.setAttribute('playsinline', '');
        thumb.setAttribute('webkit-playsinline', '');
        thumb.preload    = 'auto';
        thumb.style.cssText = [
          'position:absolute',
          'inset:0',
          'width:100%',
          'height:100%',
          'object-fit:cover',
          'border-radius:inherit',
          'pointer-events:none'
        ].join(';');
        media.appendChild(thumb);

        function seek(){ thumb.currentTime = 0.1; }
        if(thumb.readyState >= 1){ seek(); }
        else { thumb.addEventListener('loadedmetadata', seek, {once:true}); }
        const reveal = ()=>{ media.style.background = 'none'; };
        thumb.addEventListener('seeked', reveal, {once:true});
        thumb.addEventListener('loadeddata', reveal, {once:true});
        thumb.addEventListener('canplay', reveal, {once:true});
      }
      return thumb;
    }

    // -- Helper: YouTube id extractor --
    function extractYouTubeId(url){
      if(!url) return null;
      const patterns = [
        /youtu\.be\/([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/watch\?v=([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/embed\/([a-zA-Z0-9_-]{11})/,
        /youtube\.com\/shorts\/([a-zA-Z0-9_-]{11})/
      ];
      for(const p of patterns){
        const m = url.match(p);
        if(m) return m[1];
      }
      if(/^[a-zA-Z0-9_-]{11}$/.test((url||'').trim())) return url.trim();
      return null;
    }

    document.querySelectorAll('.video-card').forEach(card=>{
      const localSrc = card.dataset.src;   // local mp4
      const ytRaw    = card.dataset.yt;    // youtube link/id
      const media    = card.querySelector('.video-card-media');

      if(localSrc && media){
        // ---- LOCAL VIDEO: thumbnail inside card, playback in body overlay ----
        // Overlay bypasses the card's overflow:hidden + border-radius stacking
        // context that causes GPU-decoded frames to appear black.
        setupLocalVideoThumbnail(localSrc, media);

        card.addEventListener('click', ()=>{
          if(card.classList.contains('playing')) return;
          card.classList.add('playing');

          // --- Build fullscreen overlay on <body> ---
          const overlay = document.createElement('div');
          overlay.style.cssText = [
            'position:fixed', 'inset:0', 'z-index:9999',
            'background:rgba(0,0,0,0.92)',
            'display:flex', 'align-items:center', 'justify-content:center'
          ].join(';');

          const videoEl = document.createElement('video');
          videoEl.src        = localSrc;
          videoEl.autoplay   = true;
          videoEl.controls   = true;
          videoEl.playsInline= true;
          videoEl.setAttribute('playsinline', '');
          videoEl.setAttribute('webkit-playsinline', '');
          videoEl.style.cssText = [
            'max-width:92vw', 'max-height:88vh',
            'width:auto', 'height:auto',
            'border-radius:12px',
            'box-shadow:0 24px 64px rgba(0,0,0,0.7)',
            'outline:none'
          ].join(';');

          // Close button (top-right)
          const closeBtn = document.createElement('button');
          closeBtn.textContent = '✕';
          closeBtn.style.cssText = [
            'position:absolute', 'top:18px', 'right:22px',
            'background:rgba(255,255,255,0.12)',
            'border:none', 'border-radius:50%',
            'width:38px', 'height:38px',
            'font-size:16px', 'color:#fff',
            'cursor:pointer', 'line-height:1',
            'display:flex', 'align-items:center', 'justify-content:center'
          ].join(';');

          // Closing twice (ended + Esc, or several players in a row) must be harmless,
          // and the Esc listener is removed as soon as this player closes.
          const onEsc = (e)=>{ if(e.key === 'Escape') closeOverlay(); };
          function closeOverlay(){
            if(!overlay.parentNode) return;
            document.removeEventListener('keydown', onEsc);
            videoEl.pause();
            videoEl.src = '';
            document.body.removeChild(overlay);
            card.classList.remove('playing');
          }

          closeBtn.addEventListener('click', closeOverlay);
          overlay.addEventListener('click', (e)=>{ if(e.target === overlay) closeOverlay(); });
          videoEl.addEventListener('ended', closeOverlay, {once:true});
          document.addEventListener('keydown', onEsc);

          overlay.appendChild(videoEl);
          overlay.appendChild(closeBtn);
          document.body.appendChild(overlay);
          videoEl.play().catch(()=>{});
        });

      } else {
        // ---- YOUTUBE VIDEO (work section cards, etc.) ----
        const id = extractYouTubeId(ytRaw);

        if(id && media){
          const testImg = new Image();
          testImg.onload = function(){
            media.style.backgroundImage = testImg.width > 120
              ? `url(https://img.youtube.com/vi/${id}/maxresdefault.jpg)`
              : `url(https://img.youtube.com/vi/${id}/hqdefault.jpg)`;
          };
          testImg.onerror = function(){
            media.style.backgroundImage = `url(https://img.youtube.com/vi/${id}/hqdefault.jpg)`;
          };
          testImg.src = `https://img.youtube.com/vi/${id}/maxresdefault.jpg`;
        }

        card.addEventListener('click', ()=>{
          if(card.classList.contains('playing')) return;
          if(!id) return;
          card.classList.add('playing');
          const iframe = document.createElement('iframe');
          iframe.src = `https://www.youtube.com/embed/${id}?autoplay=1&rel=0`;
          iframe.title = 'Creator Souls video';
          iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
          iframe.allowFullscreen = true;
          card.appendChild(iframe);
        });
      }
    });
    const nav = document.querySelector('.nav');
    if(nav){
      window.addEventListener('scroll', ()=>{
        if(window.scrollY > 30) nav.style.boxShadow = '0 14px 40px -10px rgba(0,0,0,0.45)';
        else nav.style.boxShadow = '';
      });
    }

    // ===== Local showreel video (self-hosted, not YouTube/Vimeo) =====
    const showreelFrame = document.getElementById('showreel-frame');
    const showreelVideo = document.getElementById('showreel-video');
    const showreelBtn = document.getElementById('showreel-play-btn');
    if(showreelFrame && showreelVideo && showreelBtn){
      function playShowreel(){
        showreelFrame.classList.add('playing');
        showreelVideo.setAttribute('controls', '');
        showreelVideo.play().catch(()=>{ /* autoplay-with-sound can be blocked; user can hit native play */ });
      }
      showreelBtn.addEventListener('click', playShowreel);
      showreelFrame.addEventListener('click', (e)=>{
        if(!showreelFrame.classList.contains('playing')) playShowreel();
      });
      showreelVideo.addEventListener('pause', ()=>{
        if(showreelVideo.currentTime === 0 || showreelVideo.ended){
          showreelFrame.classList.remove('playing');
        }
      });
      showreelVideo.addEventListener('ended', ()=>{
        showreelFrame.classList.remove('playing');
        showreelVideo.removeAttribute('controls');
        showreelVideo.currentTime = 0;
      });
    }

    // ===== JS-driven marquee — seamless infinite loop, GPU-accelerated =====
    // `manual` (optional 4th arg) = { prevBtn, nextBtn, drag:true } enables
    // user-controlled sliding (buttons + mouse/touch drag) on top of the
    // existing auto-scroll. Auto-scroll pauses while the user is interacting
    // and resumes on its own a little while after they let go.
    function setupMarquee(track, speedPxPerSec, pauseEl, manual){
      if(!track) return;
      manual = manual || {};

      // Promote to its own compositor layer — eliminates paint jank
      track.style.willChange = 'transform';
      track.style.transform  = 'translateZ(0)';

      const originalChildren = Array.from(track.children);
      if(originalChildren.length === 0) return;

      // Cache half-width so we never read scrollWidth inside the animation loop
      let halfWidth = 0;

      function buildClones(){
        // Remove previously appended clones (data-clone attr marks them)
        Array.from(track.querySelectorAll('[data-clone]')).forEach(el => el.remove());

        const viewportW = window.innerWidth;
        let safety = 0;
        // Always append at least ONE full copy of the original set (do..while,
        // not while) — we need a real "next occurrence" of the first item on
        // screen to measure the loop period against. Keep appending more full
        // copies after that until the track comfortably covers the viewport.
        do {
          originalChildren.forEach(child=>{
            const clone = child.cloneNode(true);
            clone.setAttribute('aria-hidden', 'true');
            clone.setAttribute('data-clone', '1');
            track.appendChild(clone);
          });
          safety++;
        } while(track.scrollWidth < viewportW * 2.2 && safety < 10);

        // The loop period = distance from the first original item to the
        // first cloned item that immediately follows the original set. This
        // is measured from real rendered positions (offsetLeft), so it is
        // exact regardless of the track's own padding or the flex gap —
        // unlike scrollWidth-based math, which silently baked the track's
        // padding into the period and made the loop drift/jump after a few
        // cycles. Falls back to scrollWidth only if something unexpected
        // prevented any clone from being created.
        const firstClone = track.querySelector('[data-clone]');
        halfWidth = firstClone
          ? (firstClone.offsetLeft - originalChildren[0].offsetLeft)
          : track.scrollWidth;
      }

      buildClones();
      // Re-measure after all images have loaded (they change the width)
      window.addEventListener('load', ()=>{ buildClones(); pos = 0; });
      // Re-measure on resize too (viewport/layout changes shift the exact
      // pixel period) — debounced so it doesn't fire mid-resize-drag.
      let marqueeResizeTimer;
      window.addEventListener('resize', ()=>{
        clearTimeout(marqueeResizeTimer);
        marqueeResizeTimer = setTimeout(buildClones, 200);
      });

      let pos = 0;
      let lastTs = null;
      let paused = false;
      let offscreen = false;
      let manualPause = false; // true only while the user is actively dragging / a nudge transition is playing
      let nudgeTimer = null;

      if(pauseEl){
        pauseEl.addEventListener('mouseenter',  ()=> paused = true);
        pauseEl.addEventListener('mouseleave',  ()=> paused = false);
        pauseEl.addEventListener('touchstart',  ()=> paused = true,  {passive:true});
        pauseEl.addEventListener('touchend',    ()=> paused = false);
        pauseEl.addEventListener('touchcancel', ()=> paused = false);
      }

      // Keep pos inside a single loop-width so it never grows unbounded —
      // this is also what makes the loop seamless: it always wraps at an
      // exact content boundary, so it keeps cycling through from the first
      // image again rather than ever visibly resetting.
      function normalizePos(){
        if(halfWidth <= 0) return;
        while(pos <= -halfWidth) pos += halfWidth;
        while(pos > 0) pos -= halfWidth;
      }

      // ---- Manual control: drag / swipe with mouse or touch ----
      if(manual.drag){
        let dragging = false;
        let dragStartX = 0;
        let dragStartPos = 0;

        track.addEventListener('pointerdown', (e)=>{
          dragging = true;
          manualPause = true;
          if(nudgeTimer) clearTimeout(nudgeTimer);
          dragStartX = e.clientX;
          dragStartPos = pos;
          track.classList.add('is-dragging');
          track.style.transition = 'none';
          if(track.setPointerCapture){
            try{ track.setPointerCapture(e.pointerId); }catch(err){}
          }
        });

        track.addEventListener('pointermove', (e)=>{
          if(!dragging) return;
          const delta = e.clientX - dragStartX;
          pos = dragStartPos + delta;
          normalizePos();
          track.style.transform = `translate3d(${pos}px,0,0)`;
        });

        function endDrag(){
          if(!dragging) return;
          dragging = false;
          track.classList.remove('is-dragging');
          // Auto-scroll picks back up immediately — no waiting.
          manualPause = false;
        }
        track.addEventListener('pointerup', endDrag);
        track.addEventListener('pointercancel', endDrag);
        track.addEventListener('pointerleave', ()=>{ if(dragging) endDrag(); });
      }

      // ---- Manual control: prev / next arrow buttons ----
      function nudge(dir){
        const firstChild = originalChildren[0];
        if(!firstChild) return;
        const styles = getComputedStyle(track);
        const gap = parseFloat(styles.columnGap || styles.gap || '0') || 0;
        const step = (firstChild.getBoundingClientRect().width + gap) * dir;

        manualPause = true;
        if(nudgeTimer) clearTimeout(nudgeTimer);
        pos -= step;
        normalizePos();
        track.style.transition = 'transform .5s cubic-bezier(.16,1,.3,1)';
        track.style.transform = `translate3d(${pos}px,0,0)`;
        // Resume auto-scroll the instant this manual slide finishes playing.
        nudgeTimer = setTimeout(()=>{
          track.style.transition = 'none';
          manualPause = false;
        }, 520);
      }

      if(manual.nextBtn) manual.nextBtn.addEventListener('click', ()=> nudge(1));
      if(manual.prevBtn) manual.prevBtn.addEventListener('click', ()=> nudge(-1));

      // Only run the transform loop while the marquee is actually visible —
      // stops it from burning main-thread time on offscreen sections, which
      // is a big part of why the page felt sluggish once this section
      // scrolled into view (it wasn't a fresh start, it was catching up).
      if('IntersectionObserver' in window){
        const io = new IntersectionObserver(entries=>{
          entries.forEach(entry=>{ offscreen = !entry.isIntersecting; });
        }, { rootMargin: '200px 0px' });
        io.observe(pauseEl || track);
      }

      function step(ts){
        if(lastTs === null) lastTs = ts;
        // Cap dt to 100ms so a tab switch / background freeze doesn't cause a jump
        const dt = Math.min((ts - lastTs) / 1000, 0.1);
        lastTs = ts;

        if(!paused && !offscreen && !manualPause && halfWidth > 0){
          pos -= speedPxPerSec * dt;
          if(Math.abs(pos) >= halfWidth) pos += halfWidth; // seamless snap
          // Use 3D translate to keep the element on the GPU layer
          track.style.transform = `translate3d(${pos}px,0,0)`;
        } else {
          lastTs = ts; // don't let dt jump when we resume from offscreen/paused/manual
        }

        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    }

    setupMarquee(document.querySelector('.marquee-track'), 45);
    setupMarquee(
      document.getElementById('testi-track'),
      55,
      document.getElementById('testi-marquee-wrap'),
      {
        drag: true,
        prevBtn: document.getElementById('testi-prev'),
        nextBtn: document.getElementById('testi-next')
      }
    );
    setupMarquee(
      document.getElementById('growth-track'),
      70,
      document.getElementById('growth-marquee-wrap'),
      {
        drag: true,
        prevBtn: document.getElementById('growth-prev'),
        nextBtn: document.getElementById('growth-next')
      }
    );
  });
})();

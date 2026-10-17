
    // Tools marquee (same pattern as main.js setupMarquee)
    (function() {
      var track = document.getElementById('tools-track');
      if (!track) return;
      track.style.willChange = 'transform';
      var halfWidth = track.scrollWidth / 2;
      window.addEventListener('load', function() { halfWidth = track.scrollWidth / 2; });
      var pos = 0, lastTs = null;
      function step(ts) {
        if (lastTs === null) lastTs = ts;
        var dt = Math.min((ts - lastTs) / 1000, 0.1);
        lastTs = ts;
        if (halfWidth > 0) {
          pos -= 55 * dt;
          if (Math.abs(pos) >= halfWidth) pos += halfWidth;
          track.style.transform = 'translate3d(' + pos + 'px,0,0)';
        }
        requestAnimationFrame(step);
      }
      requestAnimationFrame(step);
    })();
    

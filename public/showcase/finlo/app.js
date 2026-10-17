/* Finlo (concept design by Creator Souls). Plain JavaScript, no libraries. All figures are sample data. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var rupee = function (n) { return '₹' + Math.round(n).toLocaleString('en-IN'); };

  /* ---------- navigation ---------- */
  var nav = $('.nav'), burger = $('.burger');
  function setMenu(open) {
    nav.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    document.documentElement.style.overflow = open ? 'hidden' : '';
  }
  burger.addEventListener('click', function () { setMenu(!nav.classList.contains('open')); });
  $$('.nav-links a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); burger.focus(); } });
  window.matchMedia('(min-width: 881px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });

  /* ---------- reveal on scroll ---------- */
  var items = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else items.forEach(function (el) { el.classList.add('in'); });

  /* ---------- FAQ ---------- */
  $$('#acc button').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var open = btn.getAttribute('aria-expanded') === 'true';
      $$('#acc button').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); b.closest('.acc-item').classList.remove('open'); });
      btn.setAttribute('aria-expanded', String(!open));
      btn.closest('.acc-item').classList.toggle('open', !open);
    });
  });

  /* ---------- pricing toggle ---------- */
  var BILL = {
    month: { price: '₹149', unit: '/month', note: 'Billed monthly. Cancel anytime.' },
    year: { price: '₹1,499', unit: '/year', note: 'Billed yearly, about ₹125 a month.' }
  };
  $$('.billing button').forEach(function (b) {
    b.addEventListener('click', function () {
      $$('.billing button').forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
      b.classList.add('on'); b.setAttribute('aria-pressed', 'true');
      var v = BILL[b.getAttribute('data-bill')];
      $('#price').textContent = v.price; $('#per-unit').textContent = v.unit; $('#per-note').textContent = v.note;
    });
  });

  /* ---------- interactive chart ---------- */
  var chartEl = $('#chart');
  var BUDGET = 70392;                                   // sample monthly budget
  var DAILY = [3200, 410, 860, 1250, 640, 2314, 190, 3980, 520, 760, 1480, 2210, 340, 5650, 980, 1420, 2100, 3576];
  function cumulative(a) { var s = 0; return a.map(function (v) { return (s += v); }); }
  function seeded(n, total, seed) {   // repeatable pseudo-random spend that adds up to `total`
    var r = seed, raw = [], sum = 0, i;
    for (i = 0; i < n; i++) { r = (Math.imul(r, 1664525) + 1013904223) >>> 0; var v = 0.25 + ((r >>> 8) % 1000) / 1000 * 1.5; raw.push(v); sum += v; }
    var out = raw.map(function (v) { return Math.round(v / sum * total); });
    out[n - 1] += total - out.reduce(function (a, b) { return a + b; }, 0);
    return out;
  }
  function pts(arr, step) { return cumulative(arr).map(function (y, i) { return { x: (i + 1) * step, y: y }; }); }
  var SETS = {
    month: { n: 31, budget: BUDGET, pts: pts(DAILY, 1), unit: 'Day', ticks: ['1', '15', '31'] },
    last: { n: 30, budget: BUDGET, pts: pts(seeded(30, 66940, 7), 1), unit: 'Day', ticks: ['1', '15', '30'] },
    quarter: { n: 90, budget: BUDGET * 3, pts: pts(seeded(30, 198430, 11), 3), unit: 'Day', ticks: ['1', '45', '90'] }
  };
  var W = 800, H = 320, PL = 6, PR = 6, PT = 14, PB = 30, current = 'month', drawn = false;

  function render(key) {
    var S = SETS[key], last = S.pts[S.pts.length - 1];
    var top = Math.max(S.budget, last.y) * 1.06;
    var X = function (d) { return PL + d / S.n * (W - PL - PR); };
    var Y = function (v) { return H - PB - v / top * (H - PB - PT); };
    var all = [{ x: 0, y: 0 }].concat(S.pts);
    var line = all.map(function (p, i) { return (i ? 'L' : 'M') + X(p.x).toFixed(1) + ' ' + Y(p.y).toFixed(1); }).join(' ');
    var area = line + ' L' + X(last.x).toFixed(1) + ' ' + Y(0) + ' L' + X(0) + ' ' + Y(0) + ' Z';
    var grid = [0.25, 0.5, 0.75].map(function (f) { var y = Y(top * f); return '<line class="grid-l" x1="' + PL + '" x2="' + (W - PR) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '"/>'; }).join('');
    var ticks = S.ticks.map(function (t, i) {
      var d = [1, S.n / 2, S.n][i], anchor = i === 0 ? 'start' : i === 2 ? 'end' : 'middle';
      return '<text class="axis-t" x="' + X(d).toFixed(1) + '" y="' + (H - 6) + '" text-anchor="' + anchor + '">' + (i === 0 ? S.unit + ' ' : '') + t + '</text>';
    }).join('');
    chartEl.innerHTML = '<svg viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<defs><linearGradient id="fillg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#5B8DFF" stop-opacity=".32"/><stop offset="1" stop-color="#5B8DFF" stop-opacity="0"/></linearGradient></defs>' +
      grid + ticks +
      '<path class="a-spent" d="' + area + '"/>' +
      '<line class="l-pace" x1="' + X(0) + '" y1="' + Y(0) + '" x2="' + X(S.n) + '" y2="' + Y(S.budget).toFixed(1) + '"/>' +
      '<path class="l-spent" d="' + line + '" vector-effect="non-scaling-stroke"/>' +
      '<line class="cur-line" id="cur-line" y1="' + PT + '" y2="' + (H - PB) + '"/><circle class="cur-dot" id="cur-dot" r="5"/></svg>';
    var svg = chartEl.firstChild, path = svg.querySelector('.l-spent'), cl = svg.querySelector('#cur-line'), dot = svg.querySelector('#cur-dot');
    svg.querySelector('.l-pace').setAttribute('vector-effect', 'non-scaling-stroke');
    svg.querySelectorAll('.grid-l,.cur-line').forEach(function (l) { l.setAttribute('vector-effect', 'non-scaling-stroke'); });

    function show(p) {
      var pace = S.budget * p.x / S.n, diff = pace - p.y;
      $('#c-day').textContent = S.unit + ' ' + p.x;
      $('#c-val').textContent = rupee(p.y);
      $('#c-note').textContent = 'spent, ' + rupee(Math.abs(diff)) + (diff >= 0 ? ' under pace' : ' over pace');
      cl.setAttribute('x1', X(p.x)); cl.setAttribute('x2', X(p.x));
      dot.setAttribute('cx', X(p.x)); dot.setAttribute('cy', Y(p.y));
    }
    show(last);
    function nearest(clientX) {
      var r = svg.getBoundingClientRect(), d = (clientX - r.left) / r.width * W;
      var day = (d - PL) / (W - PL - PR) * S.n, best = S.pts[0];
      S.pts.forEach(function (p) { if (Math.abs(p.x - day) < Math.abs(best.x - day)) best = p; });
      return best;
    }
    chartEl.onpointermove = function (e) { show(nearest(e.clientX)); };
    chartEl.onpointerleave = function () { show(last); };

    if (!drawn || key) {   // draw the spend line in
      var len = path.getTotalLength();
      path.style.strokeDasharray = len; path.style.strokeDashoffset = len;
      void path.getBoundingClientRect();
      path.style.transition = 'stroke-dashoffset 1.4s cubic-bezier(.32,.72,0,1)';
      path.style.strokeDashoffset = 0;
    }
    drawn = true;
  }
  if (chartEl) {
    render('month');
    $$('.seg button').forEach(function (b) {
      b.addEventListener('click', function () {
        $$('.seg button').forEach(function (x) { x.classList.remove('on'); x.setAttribute('aria-pressed', 'false'); });
        b.classList.add('on'); b.setAttribute('aria-pressed', 'true');
        current = b.getAttribute('data-range'); render(current);
      });
    });
  }

  /* ---------- waitlist ---------- */
  var wl = $('#wl'), msg = $('#wl-msg');
  wl.addEventListener('submit', function (e) {
    e.preventDefault();
    var input = wl.elements.email, v = input.value.trim();
    msg.className = 'wl-msg';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) { msg.textContent = 'Enter a valid email address.'; msg.classList.add('bad'); input.setAttribute('aria-invalid', 'true'); input.focus(); return; }
    input.removeAttribute('aria-invalid');
    msg.textContent = 'You are on the list. We will write once, when Finlo is ready.'; msg.classList.add('ok');
    input.disabled = true; wl.querySelector('button').disabled = true;
  });
})();

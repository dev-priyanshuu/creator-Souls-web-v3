/* Ironworks Strength Club (concept design by Creator Souls). Plain JavaScript, no libraries. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  document.documentElement.classList.add('js');

  /* ---------- header menu (small screens) ---------- */
  var bar = $('.bar'), burger = $('.burger');
  function setMenu(open) {
    bar.classList.toggle('open', open);
    burger.setAttribute('aria-expanded', String(open));
    burger.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    $('.bl', burger).textContent = open ? 'Close' : 'Menu';
  }
  burger.addEventListener('click', function () { setMenu(!bar.classList.contains('open')); });
  $$('.b-links a').forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && bar.classList.contains('open')) { setMenu(false); burger.focus(); } });
  window.matchMedia('(min-width: 881px)').addEventListener('change', function (m) { if (m.matches) setMenu(false); });

  /* ---------- reveal on scroll ---------- */
  var targets = $$('.sec-head, .progs li, .plan, .coaches li, .stats-in li, .trial-copy, .form');
  targets.forEach(function (el, i) { el.classList.add('reveal'); el.style.setProperty('--d', (i % 3) * 70 + 'ms'); });
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.08, rootMargin: '0px 0px -5% 0px' });
    targets.forEach(function (el) { io.observe(el); });
  } else targets.forEach(function (el) { el.classList.add('in'); });

  /* ---------- open / closed and the live floor count ---------- */
  var OPEN = 5 * 60, CLOSE = 23 * 60;
  function minutesNow() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function floorCount(m) {
    if (m < OPEN || m >= CLOSE) return 0;
    var h = m / 60;
    // two peaks: early morning and after work
    var v = 14 + 46 * Math.exp(-Math.pow(h - 7, 2) / 3.2) + 78 * Math.exp(-Math.pow(h - 18.2, 2) / 5.5) + 18 * Math.exp(-Math.pow(h - 12.5, 2) / 3);
    v += (m % 7) - 3;
    return Math.max(4, Math.min(118, Math.round(v)));
  }
  function updateLive() {
    var m = minutesNow(), n = floorCount(m), open = n > 0;
    $('#status').classList.toggle('is-open', open);
    $('#status-text').textContent = open ? 'Open now, closes 23:00' : 'Closed, opens 05:00';
    $('#live-n').textContent = n; $('#live-n').value = n;
    $('#live-bar').style.width = Math.round(n / 120 * 100) + '%';
    $('#live-note').textContent = !open ? 'Doors open at 05:00' : n < 40 ? 'Plenty of racks free' : n < 80 ? 'Busy, short waits on racks' : 'Peak hour, expect a queue';
  }
  updateLive();
  setInterval(updateLive, 60000);

  /* ---------- timetable ---------- */
  var TYPES = {
    strength: { name: 'Strength 101', coach: 'Rohan Kulkarni', level: 'Beginner, 60 min' },
    lifting: { name: 'Olympic lifting', coach: 'Neha Iyer', level: 'Intermediate, 75 min' },
    power: { name: 'Powerlifting', coach: 'Rohan Kulkarni', level: 'Advanced, 90 min', f: 'strength' },
    engine: { name: 'Conditioning', coach: 'Arjun Mehta', level: 'All levels, 45 min' },
    recover: { name: 'Mobility lab', coach: 'Arjun Mehta', level: 'All levels, 45 min' }
  };
  // [time, type, capacity]
  var WEEK = [
    [['06:00', 'strength', 12], ['07:30', 'lifting', 10], ['12:30', 'engine', 12], ['18:00', 'power', 8], ['19:30', 'recover', 12]],
    [['06:00', 'lifting', 10], ['07:30', 'strength', 12], ['17:30', 'engine', 12], ['19:00', 'strength', 12]],
    [['06:00', 'strength', 12], ['12:30', 'recover', 12], ['18:00', 'lifting', 10], ['19:30', 'power', 8]],
    [['06:00', 'engine', 12], ['07:30', 'power', 8], ['17:30', 'strength', 12], ['19:00', 'recover', 12]],
    [['06:00', 'strength', 12], ['07:30', 'lifting', 10], ['12:30', 'engine', 12], ['18:00', 'strength', 12]],
    [['08:00', 'strength', 12], ['09:30', 'engine', 12], ['11:00', 'lifting', 10], ['12:30', 'recover', 12]],
    [['08:30', 'recover', 12], ['10:00', 'strength', 12], ['11:30', 'engine', 12]]
  ];
  var DAYN = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  // a rolling seven days that starts today, so there is always something to reserve
  var now = new Date(), todayIdx = (now.getDay() + 6) % 7;
  var state = { day: 0, filter: 'all', mine: {} };
  function weekdayOf(i) { return (todayIdx + i) % 7; }

  // taken seats are derived from the slot, so the numbers stay stable between visits
  function taken(d, i, cap) { return Math.min(cap, ((d + 3) * 5 + (i + 2) * 7) % (cap + 1)); }

  var daysEl = $('#days'), ttEl = $('#tt');
  for (var di = 0; di < 7; di++) {
    var n = DAYN[weekdayOf(di)], dt = new Date(now.getFullYear(), now.getMonth(), now.getDate() + di);
    var b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-pressed', String(di === state.day)); b.dataset.d = di;
    b.innerHTML = (di === 0 ? 'Today' : n) + '<b>' + dt.getDate() + '</b>';
    b.setAttribute('aria-label', n + ' ' + dt.getDate() + (di === 0 ? ', today' : ''));
    daysEl.appendChild(b);
  }

  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function render() {
    var rows = WEEK[weekdayOf(state.day)].map(function (r, i) { return { t: r[0], k: r[1], cap: r[2], i: i, type: TYPES[r[1]] }; })
      .filter(function (r) { return state.filter === 'all' || (r.type.f || r.k) === state.filter; });
    if (!rows.length) { ttEl.innerHTML = '<p class="tt-empty">No ' + esc(state.filter) + ' classes on this day. Try another day or filter.</p>'; return; }
    var nowM = minutesNow();
    ttEl.innerHTML = rows.map(function (r) {
      var id = state.day + '-' + r.i, mine = !!state.mine[id];
      var left = r.cap - taken(state.day, r.i, r.cap) - (mine ? 1 : 0);
      var parts = r.t.split(':'), startM = (+parts[0]) * 60 + (+parts[1]);
      var past = state.day === 0 && startM - 10 <= nowM;
      var full = left <= 0 && !mine;
      var label = mine ? 'Reserved' : past ? 'Closed' : full ? 'Full' : 'Reserve';
      var pct = Math.round((r.cap - left) / r.cap * 100);
      return '<div class="tt-row" data-id="' + id + '">' +
        '<span class="tt-time">' + r.t + '</span>' +
        '<div class="tt-name"><strong>' + esc(r.type.name) + '</strong><span>' + esc(r.type.level) + '</span></div>' +
        '<span class="tt-coach">' + esc(r.type.coach) + '</span>' +
        '<div class="spots' + (left <= 3 ? ' low' : '') + '">' + (full ? 'Full' : left + ' of ' + r.cap + ' spots') + '<i><b style="width:' + pct + '%"></b></i></div>' +
        '<button type="button" class="tt-book' + (mine ? ' is-mine' : '') + '" data-id="' + id + '"' + ((past || full) && !mine ? ' disabled' : '') +
        ' aria-label="' + label + ' ' + esc(r.type.name) + ' at ' + r.t + '">' + label + '</button></div>';
    }).join('');
  }

  daysEl.addEventListener('click', function (e) {
    var b = e.target.closest('button'); if (!b) return;
    state.day = +b.dataset.d;
    $$('button', daysEl).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    render();
  });
  $('#filters').addEventListener('click', function (e) {
    var b = e.target.closest('.chip'); if (!b) return;
    state.filter = b.dataset.f;
    $$('.chip').forEach(function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', String(on)); });
    render();
  });
  ttEl.addEventListener('click', function (e) {
    var b = e.target.closest('.tt-book'); if (!b || b.disabled) return;
    var id = b.dataset.id;
    if (state.mine[id]) delete state.mine[id]; else state.mine[id] = true;
    var n = Object.keys(state.mine).length;
    $('#tt-note').textContent = n ? 'You have reserved ' + n + (n === 1 ? ' class' : ' classes') + '. Tap Reserved to cancel. Concept demo, nothing is sent.' : 'Concept demo: reservations are stored only in this page.';
    render();
    var again = $('.tt-book[data-id="' + id + '"]'); if (again) again.focus({ preventScroll: true });
  });
  render();

  /* ---------- free trial form ---------- */
  var form = $('#trial-form'), msg = $('#form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = form.elements;
    ['name', 'phone', 'goal', 'slot'].forEach(function (k) { f[k].removeAttribute('aria-invalid'); });
    msg.className = 'form-msg';
    function bad(el, m) { el.setAttribute('aria-invalid', 'true'); msg.textContent = m; msg.classList.add('bad'); el.focus(); }
    if (f.name.value.trim().length < 2) return bad(f.name, 'Enter your name.');
    if (!/^[6-9]\d{9}$/.test(f.phone.value.replace(/[\s-]/g, '').replace(/^(\+91|0)/, ''))) return bad(f.phone, 'Enter a 10 digit mobile number.');
    if (!f.goal.value) return bad(f.goal, 'Choose your main goal.');
    if (!f.slot.value) return bad(f.slot, 'Choose a preferred time.');
    msg.textContent = 'Received, ' + f.name.value.trim().split(' ')[0] + '. The front desk will call you to confirm your free session.';
    msg.classList.add('ok');
    $$('input,select,button', form).forEach(function (x) { x.disabled = true; });
  });
  ['name', 'phone', 'goal', 'slot'].forEach(function (k) {
    form.elements[k].addEventListener('input', function () { this.removeAttribute('aria-invalid'); });
  });
})();

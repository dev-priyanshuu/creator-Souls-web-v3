/* Arogya Care Hospital (concept design by Creator Souls). Plain JavaScript, no libraries. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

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

  /* ---------- appointment booking ---------- */
  var form = $('#book-form'), daysEl = $('#days'), slotsEl = $('#slots'), summary = $('#summary'),
      errEl = $('#form-error'), done = $('#done'), doneText = $('#done-text');
  var TIMES = ['09:30', '10:00', '10:30', '11:00', '11:30', '12:00', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30'];
  var WEEK = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTH = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var chosen = { date: null, time: null, spec: 'Cardiology' };

  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function hash(s) { var h = 2166136261; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) % 100; }
  function nice(isoDate, time) {
    var d = new Date(isoDate + 'T00:00:00');
    return WEEK[d.getDay()] + ', ' + d.getDate() + ' ' + MONTH[d.getMonth()] + (time ? ' at ' + time : '');
  }

  function buildDays() {
    var start = new Date(); start.setHours(0, 0, 0, 0);
    var html = '', firstOpen = null;
    for (var i = 0; i < 6; i++) {
      var d = new Date(start); d.setDate(start.getDate() + i);
      var closed = d.getDay() === 0, v = iso(d);
      if (!closed && !firstOpen) firstOpen = v;
      html += '<label class="day"><input type="radio" name="day" value="' + v + '"' + (closed ? ' disabled' : '') + '>' +
        '<span><em style="font-style:normal">' + (closed ? 'Closed' : WEEK[d.getDay()]) + '</em><b>' + d.getDate() + '</b></span></label>';
    }
    daysEl.innerHTML = html;
    var first = daysEl.querySelector('input[value="' + firstOpen + '"]');
    first.checked = true; chosen.date = firstOpen;
  }

  function buildSlots() {
    var today = iso(new Date()), now = new Date(), html = '', keep = chosen.time;
    var stillFree = false;
    TIMES.forEach(function (t) {
      var parts = t.split(':'), past = false;
      if (chosen.date === today) { var s = new Date(); s.setHours(+parts[0], +parts[1], 0, 0); past = s.getTime() < now.getTime() + 30 * 60000; }
      var booked = past || hash(chosen.date + chosen.spec + t) < 30;
      if (!booked && t === keep) stillFree = true;
      html += '<label class="slot"><input type="radio" name="time" value="' + t + '"' + (booked ? ' disabled' : '') + (!booked && t === keep ? ' checked' : '') + '><span>' + t + '</span></label>';
    });
    slotsEl.innerHTML = html;
    if (!stillFree) chosen.time = null;
    paintSummary();
  }

  function paintSummary() {
    summary.innerHTML = chosen.time
      ? '<b>' + chosen.spec + '</b>, ' + nice(chosen.date, chosen.time)
      : 'Choose a time to continue.';
  }

  form.addEventListener('change', function (e) {
    var t = e.target;
    if (t.name === 'spec') chosen.spec = t.value;
    if (t.name === 'day') chosen.date = t.value;
    if (t.name === 'time') chosen.time = t.value;
    if (t.name === 'spec' || t.name === 'day') buildSlots(); else paintSummary();
    // Only hide the message when the visitor changes the booking itself. Hiding it when a text box loses focus
    // would shift the button up between mouse down and mouse up, and the click would miss.
    if (t.name === 'spec' || t.name === 'day' || t.name === 'time') errEl.hidden = true;
  });

  function setSpec(value) {
    var r = form.querySelector('input[name="spec"][value="' + value + '"]');
    if (r) { r.checked = true; chosen.spec = value; buildSlots(); }
  }
  $$('[data-spec]').forEach(function (a) { a.addEventListener('click', function () { setSpec(a.getAttribute('data-spec')); }); });

  function fail(msg, field) {
    errEl.textContent = msg; errEl.hidden = false;
    if (field) { field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }
  form.addEventListener('input', function (e) { if (e.target.getAttribute('aria-invalid')) e.target.removeAttribute('aria-invalid'); });

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name, phone = form.elements.phone;
    errEl.hidden = true;
    if (!chosen.time) { fail('Please choose a time slot.'); return; }
    if (name.value.trim().length < 2) { fail('Please enter the patient name.', name); return; }
    if (!/^[6-9][0-9]{9}$/.test(phone.value.trim())) { fail('Enter a 10 digit mobile number so the OPD desk can confirm.', phone); return; }
    doneText.textContent = chosen.spec + ' on ' + nice(chosen.date, chosen.time) + ' for ' + name.value.trim() + '.';
    form.hidden = true; done.hidden = false; done.focus();
  });

  $('#again').addEventListener('click', function () {
    done.hidden = true; form.hidden = false; form.reset();
    chosen = { date: null, time: null, spec: 'Cardiology' };
    buildDays(); buildSlots(); form.elements.name.focus();
  });

  $('#ics').addEventListener('click', function () {
    var p = chosen.time.split(':'), d = chosen.date.replace(/-/g, '');
    var start = d + 'T' + p[0] + p[1] + '00';
    var end = d + 'T' + ('0' + (+p[0] + (p[1] === '30' ? 1 : 0))).slice(-2) + (p[1] === '30' ? '00' : '30') + '00';
    var lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Arogya Care Hospital//Concept//EN', 'BEGIN:VEVENT',
      'UID:' + start + '-' + hash(chosen.spec) + '@arogya.example', 'DTSTAMP:' + new Date().toISOString().replace(/[-:]|\.\d{3}/g, ''),
      'DTSTART:' + start, 'DTEND:' + end, 'SUMMARY:' + chosen.spec + ' appointment, Arogya Care Hospital',
      'LOCATION:Plot 12\\, Scheme 54\\, Indore 452010', 'DESCRIPTION:Please arrive 15 minutes early with a photo ID.', 'END:VEVENT', 'END:VCALENDAR'];
    var blob = new Blob([lines.join('\r\n')], { type: 'text/calendar' });
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'arogya-appointment.ics';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  });

  buildDays(); buildSlots();
})();

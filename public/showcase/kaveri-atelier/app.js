/* Kaveri Atelier (concept design by Creator Souls). Plain JavaScript, no libraries. */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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

  /* ---------- reveal on scroll ---------- */
  var items = $$('.reveal');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); } });
    }, { threshold: 0.1, rootMargin: '0px 0px -6% 0px' });
    items.forEach(function (el) { io.observe(el); });
  } else items.forEach(function (el) { el.classList.add('in'); });

  /* ---------- project data ---------- */
  var P = {
    sea: { img: 'seaside', title: 'Sea Terrace House', meta: 'Residence, Alibag, 2024', alt: 'The finished house seen across its coastal garden',
      text: 'A family house stepped down a coastal slope so every room opens to the sea breeze. Laterite walls, deep verandahs and a roof terrace for the monsoon.',
      facts: [['Area', '3,200 sq ft'], ['Role', 'Architecture and interiors'], ['Materials', 'Laterite, teak, lime plaster']] },
    court: { img: 'street', title: 'Courtyard House, Old Town', meta: 'Restoration, Ujjain, 2023', alt: 'Old houses along a narrow street',
      text: 'A 90 year old house repaired room by room. The courtyard was reopened to the sky, timber balconies were rebuilt, and a quiet extension was added at the back.',
      facts: [['Area', '2,400 sq ft'], ['Role', 'Survey, restoration, interiors'], ['Materials', 'Lime mortar, salvaged timber']] },
    arcade: { img: 'facade', title: 'Arcade at the Cloth Market', meta: 'Public realm, Indore, 2024', alt: 'Tall decorated buildings seen from the street looking up',
      text: 'A shaded walkway linking two market lanes. New arches echo the old frontages, and street lighting was designed with the traders.',
      facts: [['Length', '140 m'], ['Role', 'Urban design and architecture'], ['Materials', 'Local stone, cast iron']] },
    lane: { img: 'lane', title: 'Night Lane Kitchens', meta: 'Hospitality, Pune, 2022', alt: 'A lane lit by strings of lights at dusk',
      text: 'Six small kitchens and a shared courtyard along a service lane, lit by hanging lamps so the street feels like a room after dark.',
      facts: [['Units', 'Six kitchens, one court'], ['Role', 'Architecture, lighting'], ['Materials', 'Brick, steel, terracotta']] },
    dune: { img: 'dune', title: 'Dune Pavilion', meta: 'Hospitality, Jaisalmer, 2023', alt: 'A smooth sand dune ridge under a clear sky',
      text: 'A guest pavilion set into the sand. Thick walls keep the interior cool by day, and the roof folds to catch the evening wind.',
      facts: [['Area', '1,100 sq ft'], ['Role', 'Architecture and landscape'], ['Materials', 'Rammed earth, local sandstone']] },
    avenue: { img: 'avenue', title: 'Avenue Reading Room', meta: 'Library, Bhopal, 2021', alt: 'A tree lined avenue in black and white',
      text: 'A neighbourhood reading room built between existing trees. Long shelves run along a single window wall, with benches facing the avenue.',
      facts: [['Seats', '60'], ['Role', 'Architecture and interiors'], ['Materials', 'Concrete, oak, glass']] }
  };

  /* ---------- project index: image that follows the pointer ---------- */
  var follow = $('#follow'), fImg = $('img', follow), rows = $$('.row');
  var fine = window.matchMedia('(hover: hover) and (pointer: fine)').matches && !reduce;
  var tx = 0, ty = 0, cx = 0, cy = 0, raf = 0;
  function tick() {
    cx += (tx - cx) * 0.16; cy += (ty - cy) * 0.16;
    follow.style.transform = 'translate3d(' + (cx + 24) + 'px,' + (cy - 90) + 'px,0) scale(1)';
    raf = (Math.abs(tx - cx) > 0.3 || Math.abs(ty - cy) > 0.3) ? requestAnimationFrame(tick) : 0;
  }
  if (fine) {
    rows.forEach(function (row) {
      row.addEventListener('pointerenter', function (e) {
        fImg.src = 'img/' + P[row.getAttribute('data-p')].img + '-640.jpg';
        tx = cx = e.clientX; ty = cy = e.clientY; follow.classList.add('on');
        if (!raf) raf = requestAnimationFrame(tick);
      });
      row.addEventListener('pointermove', function (e) { tx = e.clientX; ty = e.clientY; if (!raf) raf = requestAnimationFrame(tick); });
      row.addEventListener('pointerleave', function () { follow.classList.remove('on'); });
    });
  }

  /* ---------- project dialog ---------- */
  var dlg = $('#dlg'), opener = null;
  rows.forEach(function (row) {
    row.addEventListener('click', function () {
      var p = P[row.getAttribute('data-p')];
      opener = row;
      follow.classList.remove('on');
      $('#dlg-img').src = 'img/' + p.img + '.jpg'; $('#dlg-img').alt = p.alt;
      $('#dlg-meta').textContent = p.meta; $('#dlg-title').textContent = p.title; $('#dlg-text').textContent = p.text;
      $('#dlg-facts').innerHTML = p.facts.map(function (f) { return '<dt>' + f[0] + '</dt><dd>' + f[1] + '</dd>'; }).join('');
      if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
      document.documentElement.style.overflow = 'hidden';
    });
  });
  function closeDlg() { if (dlg.open) dlg.close(); }
  dlg.addEventListener('close', function () { document.documentElement.style.overflow = ''; if (opener) opener.focus({ preventScroll: true }); });
  $('#dlg-x').addEventListener('click', closeDlg);
  dlg.addEventListener('click', function (e) { if (e.target === dlg) closeDlg(); });   // click on the dimmed area
  $('#dlg-cta').addEventListener('click', closeDlg);

  /* ---------- phases slider ---------- */
  var track = $('#track');
  function slide(dir) { track.scrollBy({ left: dir * Math.min(360, track.clientWidth * 0.8), behavior: reduce ? 'auto' : 'smooth' }); }
  $('#prev').addEventListener('click', function () { slide(-1); });
  $('#next').addEventListener('click', function () { slide(1); });
  track.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { slide(1); e.preventDefault(); } if (e.key === 'ArrowLeft') { slide(-1); e.preventDefault(); } });

  /* ---------- enquiry form ---------- */
  var form = $('#enquiry'), msg = $('#form-msg');
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var name = form.elements.name, email = form.elements.email, text = form.elements.msg;
    [name, email, text].forEach(function (f) { f.removeAttribute('aria-invalid'); });
    msg.className = 'form-msg';
    function bad(field, m) { field.setAttribute('aria-invalid', 'true'); msg.textContent = m; msg.classList.add('bad'); field.focus(); }
    if (name.value.trim().length < 2) return bad(name, 'Please tell us your name.');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.value.trim())) return bad(email, 'Enter an email address we can reply to.');
    if (text.value.trim().length < 12) return bad(text, 'A few more words about the site would help us.');
    msg.textContent = 'Thank you, ' + name.value.trim().split(' ')[0] + '. We will reply within three working days.'; msg.classList.add('ok');
    form.querySelectorAll('input,textarea,button').forEach(function (f) { f.disabled = true; });
  });
})();

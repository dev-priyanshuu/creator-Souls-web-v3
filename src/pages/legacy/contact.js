// Contact and "Join as a member" forms: both post to /api/contact, which saves the enquiry and emails it to the address set in the admin.
function sendLead(form, kind) {
  function val(names) {
    for (var i = 0; i < names.length; i++) { var el = form.elements[names[i]]; if (el && el.value) return String(el.value).trim(); }
    return '';
  }
  var payload = {
    form: kind,
    name: val(['name', 'Name']), email: val(['email', 'Email']), phone: val(['phone', 'Phone']),
    service: val(['service']), budget: val(['budget']), interest: val(['Area of Interest']),
    message: val(['message', 'Message']), _honey: val(['_honey'])
  };
  return fetch('/api/contact', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
    .then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw new Error(d.error || 'Something went wrong.');
        return d;
      });
    });
}

function formError(form, msg) {
  var box = form.querySelector('.form-error');
  if (!box) {
    box = document.createElement('p');
    box.className = 'form-error';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'color:#ff8a8a;font-size:.92rem;margin:12px 0 0';
    form.appendChild(box);
  }
  box.textContent = msg || '';
  box.style.display = msg ? 'block' : 'none';
}

function handleLeadSubmit(e, kind, successId) {
  e.preventDefault();
  var form = e.target;
  var btn = form.querySelector('button[type="submit"], button:not([type])');
  var label = btn ? btn.innerHTML : '';
  formError(form, '');
  if (btn) { btn.disabled = true; btn.style.opacity = '.7'; }
  sendLead(form, kind)
    .then(function () {
      var ok = document.getElementById(successId);
      ok.style.display = 'block';
      form.reset();
      setTimeout(function () { ok.style.display = 'none'; }, 8000);
    })
    .catch(function (err) {
      var mail = (window.__cmsValues && window.__cmsValues['site.email']) || '';
      formError(form, (err && err.message ? err.message : 'Something went wrong.') + (mail && !/example|your-domain/.test(mail) ? ' You can also email us at ' + mail + '.' : ''));
    })
    .then(function () { if (btn) { btn.disabled = false; btn.style.opacity = ''; btn.innerHTML = label; } });
}

document.getElementById('join-member-form').addEventListener('submit', function (e) { handleLeadSubmit(e, 'join', 'jm-success'); });

function handleContactPageForm(e) { handleLeadSubmit(e, 'contact', 'cp-success'); }

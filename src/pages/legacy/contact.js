function fakeSubmit(){return Promise.resolve();}

    // Join as a Member — AJAX submit via FormSubmit
    document.getElementById('join-member-form').addEventListener('submit', function (e) {
      e.preventDefault();
      var form = e.target;
      var data = new FormData(form);

      fakeSubmit(form.action, {
        method: 'POST',
        body: data,
        headers: { 'Accept': 'application/json' }
      })
        .then(function () {
          document.getElementById('jm-success').style.display = 'block';
          form.reset();
          setTimeout(function () {
            document.getElementById('jm-success').style.display = 'none';
          }, 6000);
        })
        .catch(function () {
          alert('Something went wrong. Please try again or email us directly at hello@your-domain.com');
        });
    });

    function handleContactPageForm(e) {
      e.preventDefault();
      var form = document.getElementById('contact-form-page');
      var data = new FormData(form);

      fakeSubmit(form.action, {
        method: 'POST',
        body: data,
        headers: { 'Accept': 'application/json' }
      })
        .then(function () {
          document.getElementById('cp-success').style.display = 'block';
          form.reset();
          setTimeout(function() {
            document.getElementById('cp-success').style.display = 'none';
          }, 6000);
        })
        .catch(function () {
          alert('Something went wrong. Please try again or email us directly at hello@your-domain.com');
        });
    }
    

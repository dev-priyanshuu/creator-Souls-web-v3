function fakeSubmit(){return Promise.resolve();}

(function(){
  var cards = Array.prototype.slice.call(document.querySelectorAll('#blogGrid .blog-card'));
  var filterBtns = Array.prototype.slice.call(document.querySelectorAll('.blog-filter-btn'));
  var loadMoreBtn = document.getElementById('blogLoadMore');
  var emptyState = document.getElementById('blogEmptyState');
  var searchInput = document.getElementById('blogSearchInput');
  var INITIAL_VISIBLE = 9;
  var currentFilter = 'all';

  // Initially hide extra cards for the "load more" effect
  cards.forEach(function(card, i){
    if (i >= INITIAL_VISIBLE) card.classList.add('js-hide-extra');
  });

  function revealExtras(){
    cards.forEach(function(card){ card.classList.remove('js-hide-extra'); });
    if (loadMoreBtn) loadMoreBtn.style.display = 'none';
  }

  if (loadMoreBtn) {
    loadMoreBtn.addEventListener('click', revealExtras);
  }

  function applyFilters(){
    var query = (searchInput.value || '').trim().toLowerCase();
    var anyVisible = false;
    cards.forEach(function(card){
      var matchesCategory = currentFilter === 'all' || card.getAttribute('data-category') === currentFilter;
      var text = card.textContent.toLowerCase();
      var matchesSearch = query === '' || text.indexOf(query) !== -1;
      var visible = matchesCategory && matchesSearch;
      card.style.display = visible ? '' : 'none';
      if (visible) anyVisible = true;
    });
    emptyState.style.display = anyVisible ? 'none' : 'block';
  }

  filterBtns.forEach(function(btn){
    btn.addEventListener('click', function(){
      filterBtns.forEach(function(b){ b.classList.remove('active'); });
      btn.classList.add('active');
      currentFilter = btn.getAttribute('data-filter');
      revealExtras();
      applyFilters();
    });
  });

  if (searchInput) {
    searchInput.addEventListener('input', function(){
      revealExtras();
      applyFilters();
    });
  }

  // Newsletter form — submits via FormSubmit
  var newsletterForm = document.getElementById('newsletterForm');
  var newsletterSuccess = document.getElementById('newsletterSuccess');
  if (newsletterForm) {
    newsletterForm.addEventListener('submit', function(e){
      e.preventDefault();
      var data = new FormData(newsletterForm);
      fakeSubmit(newsletterForm.action, {
        method: 'POST',
        body: data,
        headers: { 'Accept': 'application/json' }
      })
        .then(function () {
          newsletterSuccess.style.display = 'block';
          newsletterForm.reset();
        })
        .catch(function () {
          alert('Something went wrong. Please try again or email us directly at hello@your-domain.com');
        });
    });
  }

  // Tag chips trigger search
  document.querySelectorAll('.blog-tag-chip').forEach(function(chip){
    chip.style.cursor = 'pointer';
    chip.addEventListener('click', function(){
      searchInput.value = chip.textContent;
      revealExtras();
      applyFilters();
      searchInput.scrollIntoView({behavior:'smooth', block:'center'});
    });
  });
})();


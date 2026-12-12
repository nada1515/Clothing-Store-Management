/* Shop page – browse, search, filter, sort (UFR-04..08, SFR-03..05) */
(function () {
  const { qs, qsa, esc, products, price, productCard, stockInfo, art, matchProductSearch } = CMS;
  const all = products().filter(p => p.active !== false);
  const params = new URLSearchParams(location.search);
  const initialQ = (params.get('q') || '').trim();
  const initialCat = params.get('cat');
  const state = {
    q: initialQ,
    cats: initialCat ? initialCat.split(',').map(s => decodeURIComponent(s.trim())).filter(Boolean) : [],
    sizes: [],
    colors: [],
    min: '',
    max: '',
    stock: false,
    sale: params.get('sale') === '1',
    sort: 'featured'
  };

  /* build filter controls from the live catalogue */
  const cats = [...new Set(all.map(p => p.category))];
  const fCatsEl = qs('#fCats');
  if (fCatsEl) {
    fCatsEl.innerHTML = cats.map(c => `<label class="chk"><input type="checkbox" value="${esc(c)}" ${state.cats.includes(c) ? 'checked' : ''}> ${esc(c)} <small>${all.filter(p => p.category === c).length}</small></label>`).join('');
  }

  const sizeOrder = ['XS', 'S', 'M', 'L', 'XL', '39', '40', '41', '42', '43', '44', '45'];
  const sizes = [...new Set(all.flatMap(p => Object.keys(p.stock || {})))].filter(s => s !== 'One Size').sort((a, b) => sizeOrder.indexOf(a) - sizeOrder.indexOf(b));
  const fSizesEl = qs('#fSizes');
  if (fSizesEl) {
    fSizesEl.innerHTML = sizes.map(s => `<button type="button" class="chip" data-size="${esc(s)}" aria-pressed="false">${esc(s)}</button>`).join('');
  }

  const colors = {};
  all.forEach(p => (p.colors || []).forEach(c => { if (!colors[c.name]) colors[c.name] = c.hex; }));
  const fColorsEl = qs('#fColors');
  if (fColorsEl) {
    fColorsEl.innerHTML = Object.entries(colors).map(([n, h]) => `<button type="button" class="sw" data-color="${esc(n)}" style="background:${esc(h)}" title="${esc(n)}" aria-label="${esc(n)}" aria-pressed="false"></button>`).join('');
  }

  const headerSearchForm = qs('.header-search');
  const headerSearchInput = qs('.header-search input[name="q"]');
  const sidebarSearchInput = qs('#fq');

  if (state.q) {
    if (headerSearchInput) headerSearchInput.value = state.q;
    if (sidebarSearchInput) sidebarSearchInput.value = state.q;
  }
  const fSaleEl = qs('#fSale');
  if (fSaleEl) fSaleEl.checked = state.sale;

  function matches(p) {
    if (!matchProductSearch(p, state.q)) return false;
    if (state.cats.length && !state.cats.includes(p.category)) return false;
    if (state.sizes.length && !state.sizes.some(s => (p.stock[s] || 0) > 0)) return false;
    if (state.colors.length && !state.colors.some(n => (p.colors || []).some(c => c.name === n && !(p.colorsOut || []).includes(n)))) return false;
    const pr = price(p);
    if (state.min !== '' && pr < +state.min) return false;
    if (state.max !== '' && pr > +state.max) return false;
    if (state.stock && stockInfo(p).total <= 0) return false;
    if (state.sale && !(p.salePrice && p.salePrice < p.price)) return false;
    return true;
  }

  const sorters = {
    featured: (a, b) => (b.featured - a.featured) || (a.id - b.id),
    new: (a, b) => new Date(b.added) - new Date(a.added),
    low: (a, b) => price(a) - price(b),
    high: (a, b) => price(b) - price(a),
    name: (a, b) => a.name.localeCompare(b.name)
  };

  function updateUrl() {
    try {
      const u = new URL(location);
      const cleanQ = state.q.trim();
      if (cleanQ) u.searchParams.set('q', cleanQ); else u.searchParams.delete('q');
      if (state.cats.length) u.searchParams.set('cat', state.cats.join(',')); else u.searchParams.delete('cat');
      if (state.sale) u.searchParams.set('sale', '1'); else u.searchParams.delete('sale');
      history.replaceState(null, '', u.pathname + (u.search ? u.search : ''));
    } catch (e) {}
  }

  function render() {
    const res = all.filter(matches).sort(sorters[state.sort]);
    const trimmedQ = state.q.trim();

    const titleEl = qs('#shopTitle');
    if (titleEl) {
      if (trimmedQ) {
        titleEl.textContent = `Results for “${trimmedQ}”`;
      } else if (state.cats.length === 1) {
        titleEl.textContent = state.cats[0];
      } else if (state.cats.length > 1) {
        titleEl.textContent = state.cats.join(', ');
      } else if (state.sale) {
        titleEl.textContent = 'On sale';
      } else {
        titleEl.textContent = 'Shop all';
      }
    }

    const countEl = qs('#resultCount');
    if (countEl) {
      const prodText = `${res.length} ${res.length === 1 ? 'product' : 'products'}`;
      if (trimmedQ) {
        countEl.innerHTML = `${prodText} matching “<b>${esc(trimmedQ)}</b>” <button class="link-btn" id="clearSearchInline" type="button" style="margin-left:10px;font-size:.85rem;color:var(--accent);text-decoration:underline;cursor:pointer">Clear search</button>`;
      } else {
        countEl.textContent = prodText;
      }
    }

    const gridEl = qs('#grid');
    if (gridEl) {
      if (res.length) {
        gridEl.innerHTML = res.map(productCard).join('');
      } else {
        gridEl.innerHTML = `
          <div class="empty" style="grid-column:1/-1;padding:48px 16px;text-align:center">
            ${art('tee', '#cfc7b8')}
            <h3 style="margin:16px 0 8px;font-family:var(--display);font-size:1.4rem">No products found</h3>
            <p class="muted" style="max-width:440px;margin:0 auto 20px">${trimmedQ ? `We couldn’t find any products matching “${esc(trimmedQ)}”. Try checking your spelling or clearing filters.` : 'No products match the selected filters.'}</p>
            <div style="display:flex;gap:12px;justify-content:center;flex-wrap:wrap">
              ${trimmedQ ? `<button class="btn ghost" id="clearSearchBtn" type="button">Clear search</button>` : ''}
              <button class="btn primary" id="emptyReset" type="button">Clear all filters</button>
            </div>
          </div>`;
      }
    }
  }

  function clearSearch() {
    state.q = '';
    if (sidebarSearchInput) sidebarSearchInput.value = '';
    if (headerSearchInput) headerSearchInput.value = '';
    updateUrl();
    render();
  }

  function reset() {
    Object.assign(state, { q: '', cats: [], sizes: [], colors: [], min: '', max: '', stock: false, sale: false });
    if (sidebarSearchInput) sidebarSearchInput.value = '';
    if (headerSearchInput) headerSearchInput.value = '';
    const pMin = qs('#pMin'), pMax = qs('#pMax'), fSt = qs('#fStock'), fSa = qs('#fSale');
    if (pMin) pMin.value = '';
    if (pMax) pMax.value = '';
    if (fSt) fSt.checked = false;
    if (fSa) fSa.checked = false;
    qsa('#fCats input').forEach(i => i.checked = false);
    qsa('.chip.on,.sw.on').forEach(b => { b.classList.remove('on'); b.setAttribute('aria-pressed', 'false'); });
    updateUrl();
    render();
  }

  // Handle in-page interactions
  document.addEventListener('click', e => {
    if (e.target.closest('#clearSearchInline') || e.target.closest('#clearSearchBtn')) {
      clearSearch();
    } else if (e.target.closest('#emptyReset') || e.target.closest('#resetFilters')) {
      reset();
    }
  });

  if (sidebarSearchInput) {
    sidebarSearchInput.addEventListener('input', e => {
      state.q = e.target.value;
      if (headerSearchInput) headerSearchInput.value = state.q;
      render();
      updateUrl();
    });
  }

  if (headerSearchInput) {
    headerSearchInput.addEventListener('input', e => {
      state.q = e.target.value;
      if (sidebarSearchInput) sidebarSearchInput.value = state.q;
      render();
      updateUrl();
    });
  }

  if (headerSearchForm) {
    headerSearchForm.addEventListener('submit', e => {
      e.preventDefault();
      const val = (headerSearchInput ? headerSearchInput.value : '').trim();
      state.q = val;
      if (sidebarSearchInput) sidebarSearchInput.value = val;
      render();
      updateUrl();
    });
  }

  if (fCatsEl) {
    fCatsEl.addEventListener('change', () => {
      state.cats = qsa('#fCats input:checked').map(i => i.value);
      render();
      updateUrl();
    });
  }

  const toggleList = (key, attr) => e => {
    const b = e.target.closest('[' + attr + ']');
    if (!b) return;
    const v = b.getAttribute(attr);
    const on = !b.classList.contains('on');
    b.classList.toggle('on', on);
    b.setAttribute('aria-pressed', on);
    state[key] = on ? state[key].concat(v) : state[key].filter(x => x !== v);
    render();
  };

  if (fSizesEl) fSizesEl.addEventListener('click', toggleList('sizes', 'data-size'));
  if (fColorsEl) fColorsEl.addEventListener('click', toggleList('colors', 'data-color'));

  const pMinEl = qs('#pMin'); if (pMinEl) pMinEl.addEventListener('input', e => { state.min = e.target.value; render(); });
  const pMaxEl = qs('#pMax'); if (pMaxEl) pMaxEl.addEventListener('input', e => { state.max = e.target.value; render(); });
  const fStockEl = qs('#fStock'); if (fStockEl) fStockEl.addEventListener('change', e => { state.stock = e.target.checked; render(); });
  if (fSaleEl) fSaleEl.addEventListener('change', e => { state.sale = e.target.checked; render(); updateUrl(); });
  const sortEl = qs('#sort'); if (sortEl) sortEl.addEventListener('change', e => { state.sort = e.target.value; render(); });

  const openFiltersEl = qs('#openFilters'); if (openFiltersEl) openFiltersEl.addEventListener('click', () => qs('#filters').classList.add('open'));
  const closeFiltersEl = qs('#closeFilters'); if (closeFiltersEl) closeFiltersEl.addEventListener('click', () => qs('#filters').classList.remove('open'));

  render();
})();

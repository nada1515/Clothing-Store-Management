/* Home page – featured products, categories, promotions (UFR-01..03, SFR-01..02) */
(function () {
  const { qs, products, productCard, esc, getCategoryWallpaper } = CMS;
  const list = products().filter(p => p.active !== false);

  const byName = n => list.find(p => p.name.includes(n)) || list[0];
  const pa = qs('#promoArt');
  if (pa) {
    pa.innerHTML = [byName('Essential'), byName('Hoodie')].map(p => {
      if (!p) return '';
      const img = (p.images && p.images[0]) || (p.colors && p.colors[0] && p.colors[0].image);
      return img ? `<div style="width:42%;border-radius:14px;overflow:hidden;aspect-ratio:3/4;box-shadow:0 8px 24px rgba(0,0,0,0.25)"><img src="${img}" alt="${esc(p.name)}" style="width:100%;height:100%;object-fit:cover;display:block"></div>` : '';
    }).join('');
  }

  const cats = ['Tops', 'Bottoms', 'Dresses', 'Outerwear', 'Shoes', 'Accessories'];

  const catGrid = qs('#catGrid');
  if (catGrid) {
    catGrid.innerHTML = cats.map(c => {
      const catProds = list.filter(x => x.category === c);
      const count = catProds.length;
      const wallpaperUrl = getCategoryWallpaper(c);
      const countText = `${count} ${count === 1 ? 'item' : 'items'}`;

      return `<a class="cat-card cat-card-wallpaper" href="shop.html?cat=${encodeURIComponent(c)}">
        <img class="cat-wallpaper-bg" src="${wallpaperUrl}" alt="${esc(c)}" loading="lazy" onerror="if(this.dataset.fallback!=='1'){this.dataset.fallback='1';this.src='${CMS.PLACEHOLDER_IMG}';}">
        <div class="cat-wallpaper-gradient"></div>
        <div class="cat-wallpaper-content">
          <h3 class="cat-name">${esc(c)}</h3>
          <span class="cat-count">${countText}</span>
        </div>
      </a>`;
    }).join('');

    // Load category wallpapers from Firestore for all visitors, caching in localStorage
    if (CMS.fetchFirestoreCategoryWallpapers) {
      CMS.fetchFirestoreCategoryWallpapers().then(remoteMap => {
        if (remoteMap && typeof remoteMap === 'object') {
          cats.forEach(c => {
            const slug = c.toLowerCase().trim();
            const remoteUrl = remoteMap[slug];
            if (remoteUrl) {
              const card = catGrid.querySelector(`a[href*="cat=${encodeURIComponent(c)}"]`);
              const img = card ? card.querySelector('.cat-wallpaper-bg') : null;
              if (img && img.src !== remoteUrl) {
                img.src = remoteUrl;
              }
            }
          });
        }
      }).catch(() => {});
    }
  }

  const featEl = qs('#featured');
  if (featEl) featEl.innerHTML = list.filter(p => p.featured).slice(0, 8).map(productCard).join('');

  const saleEl = qs('#sale');
  if (saleEl) {
    const sale = list.filter(p => p.salePrice && p.salePrice < p.price).slice(0, 4);
    saleEl.innerHTML = sale.length ? sale.map(productCard).join('') : '<p class="muted">No promotions right now – check back soon.</p>';
  }
})();

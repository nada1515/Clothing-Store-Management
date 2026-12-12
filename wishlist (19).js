/* Wishlist (UFR-31..33, SFR-27..29) – saved per customer */
(function () {
  const { qs, esc, money, media, art, price, wish, cart, toast, product } = CMS;
  const grid = qs('#wGrid');
  const sel = {};                                    // per product: chosen size / colour

  function card(p) {
    const s = sel[p.id] || (sel[p.id] = { size: '', color: (p.colors.find(c => !(p.colorsOut || []).includes(c.name)) || p.colors[0]).name });
    const out = CMS.totalStock(p) <= 0, sale = p.salePrice && p.salePrice < p.price;
    const curCol = p.colors.find(c => c.name === s.color) || p.colors[0];
    return `<article class="pcard ${out ? 'is-out' : ''}" data-id="${p.id}">
      <a class="pmedia" href="product.html?id=${p.id}&color=${encodeURIComponent(s.color.toLowerCase())}">${media(p, curCol.hex, 0, s.color)}${out ? '<span class="tag out">Sold out</span>' : ''}</a>
      <button class="wish on" data-remove="${p.id}" aria-label="Remove from wishlist" type="button" data-req="UFR-32"><svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.8 4.5 7 4.5c2 0 3.4 1 5 3 1.6-2 3-3 5-3 3.2 0 5.4 3.1 4.2 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z"/></svg></button>
      <div class="pbody"><span class="pcat">${esc(p.category)}</span><h3><a href="product.html?id=${p.id}&color=${encodeURIComponent(s.color.toLowerCase())}">${esc(p.name)}</a></h3>
        <div class="pprice">${sale ? `<s>${money(p.price)}</s> <b>${money(p.salePrice)}</b>` : `<b>${money(p.price)}</b>`}</div>
        ${out ? '<p class="small muted" style="margin:10px 0 0">Currently unavailable</p>' : `<div class="grid-2" style="gap:8px;margin-top:10px" data-req="UFR-33">
          <select data-size="${p.id}" aria-label="Size for ${esc(p.name)}"><option value="">Size</option>${Object.keys(p.stock).map(k => `<option value="${esc(k)}" ${+p.stock[k] <= 0 ? 'disabled' : ''} ${s.size === k ? 'selected' : ''}>${esc(k)}${+p.stock[k] <= 0 ? ' (sold out)' : ''}</option>`).join('')}</select>
          <select data-color="${p.id}" aria-label="Colour for ${esc(p.name)}">${p.colors.map(c => `<option ${(p.colorsOut || []).includes(c.name) ? 'disabled' : ''} ${s.color === c.name ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
          <button class="btn dark small block" data-move="${p.id}" type="button" style="margin-top:10px">Move to cart</button>`}</div></article>`;
  }
  function draw() {
    const items = wish.ids().map(product).filter(p => p && p.active !== false);
    qs('#wCount').textContent = items.length ? `${items.length} saved item${items.length > 1 ? 's' : ''}` : '';
    grid.innerHTML = items.length ? items.map(card).join('') : `<div class="empty" style="grid-column:1/-1">${art('dress', '#cfc7b8')}<h3>Your wishlist is empty</h3><p class="muted">Tap the heart on any product to save it for later.</p><a class="btn primary" href="shop.html">Browse the shop</a></div>`;
  }
  grid.addEventListener('click', e => {
    const r = e.target.closest('[data-remove]'), m = e.target.closest('[data-move]');
    if (r) { wish.toggle(r.dataset.remove); toast('Removed from your wishlist', 'info'); draw(); }
    if (m) {
      const id = +m.dataset.move, s = sel[id], p = product(id);
      if (!s.size) { toast('Choose a size first.', 'error'); return; }
      const res = cart.add({ pid: id, size: s.size, color: s.color, qty: 1 });            // availability is checked again here (SFR-29)
      if (!res.ok) { toast(res.error, 'error'); return; }
      wish.toggle(id); toast(`${p.name} moved to your cart`, 'success'); draw();
    }
  });
  grid.addEventListener('change', e => { const t = e.target; if (t.dataset.size) sel[t.dataset.size].size = t.value; if (t.dataset.color) { sel[t.dataset.color].color = t.value; draw(); } });
  draw();
})();

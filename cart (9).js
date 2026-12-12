/* Shopping cart (UFR-22..24, SFR-18..20, NFR-03, NFR-21, NFR-25) */
(function () {
  const { qs, qsa, esc, money, media, art, cart, totals, promo, toast, SEED } = CMS;
  const root = qs('#cartRoot');

  function draw() {
    const t = totals();
    if (!t.lines.length) {
      root.innerHTML = `<div class="empty" style="margin-bottom:72px">${art('tee', '#cfc7b8')}<h3>Your cart is empty</h3><p class="muted">Looks like you haven't added anything yet.</p><a class="btn primary" href="shop.html">Start shopping</a></div>`; return;
    }
    const need = Math.max(0, SEED.freeShip - (t.subtotal - t.discount)), pct = Math.min(100, ((t.subtotal - t.discount) / SEED.freeShip) * 100);
    root.innerHTML = `<div class="cart-layout">
      <section data-req="UFR-22">
        ${t.lines.map(({ idx, l, p, v, unit, total }) => {
          const hex = p ? (p.colors.find(c => c.name === l.color) || p.colors[0]).hex : '#ccc';
          return `<div class="line ${v.ok ? '' : 'bad'}" data-idx="${idx}">
            <a href="product.html?id=${l.pid}&color=${encodeURIComponent(l.color)}">${p ? media(p, hex, 0, l.color) : ''}</a>
            <div><h4><a href="product.html?id=${l.pid}&color=${encodeURIComponent(l.color)}">${p ? esc(p.name) : 'Unavailable product'}</a></h4>
              <div class="meta"><i style="background:${esc(hex)}"></i>${esc(l.color)} · Size ${esc(l.size)} · ${money(unit)} each</div>
              ${v.ok ? '' : `<div class="alert error" style="margin:10px 0 0;padding:8px 12px" role="alert">${esc(v.error)}${v.max ? ' Please lower the quantity.' : ' Remove this item to continue.'}</div>`}
              <div style="margin-top:12px" class="row gap" data-req="UFR-23">
                <div class="qty"><button type="button" data-dec="${idx}" aria-label="Decrease quantity" ${l.qty <= 1 ? 'disabled' : ''}>−</button><input type="number" min="1" max="${v.max || 10}" value="${l.qty}" data-qty="${idx}" aria-label="Quantity"><button type="button" data-inc="${idx}" aria-label="Increase quantity" ${v.max && l.qty >= v.max ? 'disabled' : ''}>+</button></div>
                <button class="link-btn small" data-rm="${idx}" type="button">Remove</button></div></div>
            <div class="rt"><b>${money(total)}</b></div></div>`; }).join('')}
        <a class="link-plain small" href="shop.html" style="display:inline-block;margin-top:18px">← Continue shopping</a>
      </section>
      <aside class="summary" data-req="UFR-24">
        <h3>Order summary</h3>
        ${need > 0 ? `<div class="small muted">Add <b>${money(need)}</b> more for free shipping</div>` : `<div class="small" style="color:var(--sage);font-weight:600">You've got free shipping 🎉</div>`}
        <div class="ship-meter"><i style="width:${pct}%"></i></div>
        <div class="sum-row"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
        ${t.discount ? `<div class="sum-row"><span>Discount (${esc(t.code)})</span><span class="good">− ${money(t.discount)}</span></div>` : ''}
        <div class="sum-row"><span>Shipping</span><span>${t.shipping ? money(t.shipping) : 'Free'}</span></div>
        <form class="promo-form" id="promoForm" novalidate><input type="text" id="promoIn" placeholder="Promo code" aria-label="Promo code" value="${esc(promo.get())}"><button class="btn ghost small" type="submit">Apply</button></form>
        <div id="promoMsg" class="small"></div>
        <div class="sum-row total"><span>Total</span><span id="grand">${money(t.total)}</span></div>
        ${t.valid ? '' : '<div class="alert warn" style="margin-top:14px">Please fix the highlighted items before checking out.</div>'}
        <a class="btn primary block ${t.valid ? '' : 'disabled'}" id="checkout" href="checkout.html" style="margin-top:14px" ${t.valid ? '' : 'aria-disabled="true"'}>Proceed to checkout</a>
      </aside></div>`;
  }

  root.addEventListener('click', e => {
    const t = e.target, q = a => t.closest('[' + a + ']');
    if (q('data-dec')) { const i = +q('data-dec').dataset.dec; cart.setQty(i, cart.items()[i].qty - 1); draw(); }
    else if (q('data-inc')) { const i = +q('data-inc').dataset.inc; cart.setQty(i, cart.items()[i].qty + 1); draw(); }
    else if (q('data-rm')) { cart.remove(+q('data-rm').dataset.rm); toast('Item removed', 'info'); draw(); }
    else if (t.closest('#checkout.disabled')) { e.preventDefault(); toast('Please fix the items marked in red first.', 'error'); }
  });
  root.addEventListener('change', e => { if (e.target.dataset.qty !== undefined) { cart.setQty(+e.target.dataset.qty, Math.floor(+e.target.value)); draw(); } });
  root.addEventListener('submit', e => {
    if (e.target.id !== 'promoForm') return; e.preventDefault();
    const code = qs('#promoIn').value.trim(); if (!code) { promo.clear(); draw(); return; }
    const r = promo.apply(code, totals().subtotal); draw();
    const m = qs('#promoMsg'); if (m) m.innerHTML = r.ok ? `<span style="color:var(--sage);font-weight:600">✓ ${esc(r.label)} applied</span>` : `<span style="color:var(--danger);font-weight:500">${esc(r.error)}</span>`;
    if (!r.ok) promo.clear();
  });
  draw();
})();

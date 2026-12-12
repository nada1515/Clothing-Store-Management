/* Order confirmation, My Orders and Order tracking
   (UFR-28..30, UFR-34..39, SFR-24..26, SFR-30..34, NFR-11, NFR-27) */
(function () {
  const { qs, qsa, esc, money, fmtDate, media, art, pill, orders, STATUSES } = CMS;
  const me = CMS.user(), root = qs('#orderRoot'), mode = document.body.dataset.page;
  const idParam = +new URLSearchParams(location.search).get('id');
  const fmtTime = iso => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  /** A customer can only ever read their own orders (SFR-33, NFR-11). */
  const mine = () => orders.mine(me.id);
  function notFound() {
    root.innerHTML = `<div class="empty">${art('tee', '#cfc7b8')}<h2>Order not found</h2><p class="muted">We couldn't find that order on your account.</p><a class="btn primary" href="orders.html">Go to my orders</a></div>`;
    const c = qs('#crumbNo'); if (c) c.textContent = 'Not found';
  }
  const thumb = i => { const p = CMS.product(i.pid) || { type: i.type, name: i.name, colors: [{ hex: i.colorHex }] }; return media(p, i.colorHex); };
  const itemsTable = o => `<div class="table-wrap"><table class="tbl"><thead><tr><th>Product</th><th>Qty</th><th>Price</th><th class="right">Total</th></tr></thead><tbody>${o.items.map(i => `<tr>
    <td><span class="thumb-sm">${thumb(i)}</span>${esc(i.name)}<br><span class="muted small" style="padding-left:54px">${esc(i.color)} · Size ${esc(i.size)}</span></td><td>${i.qty}</td><td>${money(i.price)}</td><td class="right">${money(i.price * i.qty)}</td></tr>`).join('')}</tbody></table></div>`;
  const totalsBox = o => `<div style="max-width:320px;margin-left:auto;margin-top:14px"><div class="sum-row"><span>Subtotal</span><span>${money(o.subtotal)}</span></div>
    ${o.discount ? `<div class="sum-row"><span>Discount (${esc(o.promo)})</span><span class="good">− ${money(o.discount)}</span></div>` : ''}<div class="sum-row"><span>Shipping</span><span>${o.shipping ? money(o.shipping) : 'Free'}</span></div>
    <div class="sum-row total"><span>Total</span><span>${money(o.total)}</span></div></div>`;

  /* ---------------- confirmation ---------------- */
  if (mode === 'confirmation') {
    const o = idParam ? mine().find(x => x.id === idParam) : mine()[0];
    if (!o) return notFound();
    root.innerHTML = `<div class="success-hero" data-req="UFR-28"><div class="check"><svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="m5 12.5 4.5 4.5L19 7"/></svg></div>
      <span class="eyebrow">Thank you, ${esc(me.name.split(' ')[0])}</span><h1>Your order is confirmed</h1><p class="muted">We've sent a confirmation to ${esc(o.email)}. We'll let you know when it ships.</p></div>
      <div class="card" data-req="UFR-29"><div class="row between wrap gap" style="margin-bottom:16px"><div><div class="small muted">Order number</div><h2 style="margin:0">#${o.id}</h2></div>${pill(o.status)}</div>
        <dl class="kv" style="margin-bottom:18px"><dt>Date</dt><dd>${fmtDate(o.date)}</dd><dt>Payment</dt><dd>${esc(o.payment)}</dd><dt>Ship to</dt><dd>${esc(o.address.name)}, ${esc(o.address.line)}, ${esc(o.address.city)}</dd></dl>
        ${itemsTable(o)}${totalsBox(o)}</div>
      <div class="row gap wrap" style="margin-top:24px;justify-content:center" data-req="UFR-30"><a class="btn primary" href="order.html?id=${o.id}">View order details</a><a class="btn ghost" href="orders.html">Order history</a><a class="btn ghost" href="shop.html">Continue shopping</a></div>`;
  }

  /* ---------------- order list ---------------- */
  if (mode === 'orders') {
    let filter = 'all';
    const draw = () => {
      const list = mine().filter(o => filter === 'all' || (filter === 'current' ? !['Delivered', 'Cancelled'].includes(o.status) : ['Delivered', 'Cancelled'].includes(o.status)));
      root.innerHTML = list.length ? list.map(o => `<a class="order-card" href="order.html?id=${o.id}">
        <div><h3>Order #${o.id}</h3><div class="muted small" data-req="UFR-35">${fmtDate(o.date)} · ${o.items.reduce((s, i) => s + i.qty, 0)} item${o.items.reduce((s, i) => s + i.qty, 0) > 1 ? 's' : ''} · <b style="color:var(--ink)">${money(o.total)}</b></div>
        <div class="order-thumbs">${o.items.slice(0, 5).map(thumb).join('')}</div></div>
        <div style="text-align:right">${pill(o.status)}<div class="small" style="margin-top:10px;color:var(--accent-d);font-weight:600">View details →</div></div></a>`).join('')
        : `<div class="empty">${art('tee', '#cfc7b8')}<h3>${filter === 'all' ? 'No orders yet' : 'Nothing here'}</h3><p class="muted">${filter === 'all' ? 'When you place an order it will show up here.' : 'No orders match this filter.'}</p><a class="btn primary" href="shop.html">Start shopping</a></div>`;
    };
    qs('#orderTabs').addEventListener('click', e => { const b = e.target.closest('[data-f]'); if (!b) return; filter = b.dataset.f; qsa('#orderTabs button').forEach(x => x.classList.toggle('on', x === b)); draw(); });
    draw();
  }

  /* ---------------- tracking / details ---------------- */
  if (mode === 'order') {
    const o = idParam ? mine().find(x => x.id === idParam) : mine()[0];
    if (!o) return notFound();
    qs('#crumbNo').textContent = 'Order #' + o.id;
    const idx = STATUSES.indexOf(o.status), cancelled = o.status === 'Cancelled';
    const trackHtml = cancelled ? '<div class="alert error">This order was cancelled. Any payment will be refunded to your original payment method.</div>'
      : `<div class="track" aria-label="Order progress">${STATUSES.map((s, i) => `<div class="tstep ${i <= idx ? 'done' : ''} ${i === idx ? 'now' : ''}"><i>${i < idx || o.status === 'Delivered' ? '✓' : i + 1}</i>${s}</div>`).join('')}</div>`;
    root.innerHTML = `<div class="row between wrap gap" style="margin-bottom:20px"><div><h1 style="margin:0 0 4px">Order #${o.id}</h1><div class="muted">Placed on ${fmtDate(o.date)}</div></div>${pill(o.status)}</div>
      <div class="two-col">
        <div>
          <div class="card" data-req="UFR-37"><h3>Order status</h3>${trackHtml}
            <div class="alert info" style="margin:16px 0 0" data-req="UFR-38">${o.trackingNo ? `<span><b>${esc(o.carrier)}</b> · Tracking number <b>${esc(o.trackingNo)}</b></span>` : '<span>A tracking number will appear here once your order has shipped.</span>'}</div></div>
          <div class="card" data-req="UFR-39"><h3>Items</h3>${itemsTable(o)}${totalsBox(o)}</div>
        </div>
        <div>
          <div class="card"><h3>Delivery address</h3><div>${esc(o.address.name)}<br><span class="muted">${esc(o.address.line)}, ${esc(o.address.city)}<br>${esc(o.address.phone || '')}</span></div></div>
          <div class="card"><h3>Payment</h3><div>${esc(o.payment)}</div></div>
          <div class="card"><h3>Status history</h3><ul class="timeline">${o.history.slice().reverse().map(h => `<li><b>${esc(h.status)}</b><div class="small muted">${fmtTime(h.at)}${h.note ? ' · ' + esc(h.note) : ''}</div></li>`).join('')}</ul></div>
        </div>
      </div>`;
  }
})();

/* Checkout (UFR-25..27, SFR-21..23, NFR-20, NFR-21, NFR-24, NFR-26) */
(function () {
  const { qs, qsa, esc, money, media, cart, totals, promo, validate, toast } = CMS;
  const me = CMS.user();
  if (!cart.items().length) { location.replace('cart.html'); return; }
  const setErr = (el, msg) => { const f = el.closest('.field'); f.classList.toggle('invalid', !!msg); const e = qs('.err', f); if (e) e.textContent = msg || ''; return !msg; };
  const addrs = () => CMS.user().addresses || [];

  /* ---- summary (always recalculated from current prices, SFR-22) ---- */
  function summary() {
    const t = totals();
    qs('#sumItems').innerHTML = t.lines.map(({ l, p, unit, total }) => `<div class="sum-item">${p ? media(p, (p.colors.find(c => c.name === l.color) || p.colors[0]).hex) : '<div></div>'}
      <div>${p ? esc(p.name) : 'Unavailable'}<small>${esc(l.color)} · ${esc(l.size)} · Qty ${l.qty}</small></div><b>${money(total)}</b></div>`).join('');
    qs('#sumRows').innerHTML = `<div class="sum-row"><span>Subtotal</span><span>${money(t.subtotal)}</span></div>
      ${t.discount ? `<div class="sum-row"><span>Discount (${esc(t.code)})</span><span class="good">− ${money(t.discount)}</span></div>` : ''}
      <div class="sum-row"><span>Shipping</span><span>${t.shipping ? money(t.shipping) : 'Free'}</span></div>
      <div class="sum-row total"><span>Total</span><span>${money(t.total)}</span></div>`;
    return t;
  }
  summary();

  /* ---- address ---- */
  function drawAddr() {
    const list = addrs(), def = list.find(a => a.default) || list[0];
    qs('#addrList').innerHTML = list.map(a => `<label class="pay-opt"><input type="radio" name="addr" value="${a.id}" ${def && def.id === a.id ? 'checked' : ''}><span><b>${esc(a.label)}</b> – ${esc(a.name)}<small>${esc(a.line)}, ${esc(a.city)} · ${esc(a.phone)}</small></span></label>`).join('')
      + `<label class="pay-opt"><input type="radio" name="addr" value="new" ${list.length ? '' : 'checked'}><span><b>Use a new address</b></span></label>`;
    toggleNew();
  }
  const addrChoice = () => (qs('input[name=addr]:checked') || {}).value;
  function toggleNew() { qs('#newAddr').hidden = addrChoice() !== 'new'; }
  qs('#addrList').addEventListener('change', toggleNew);
  drawAddr();
  if (!qs('#sName').value) { qs('#sName').value = me.name; qs('#sPhone').value = me.phone; }

  /* ---- payment ---- */
  qsa('input[name=pay]').forEach(r => r.addEventListener('change', () => { qs('#cardForm').hidden = qs('input[name=pay]:checked').value !== 'card'; }));
  qs('#cNum').addEventListener('input', e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 16).replace(/(.{4})/g, '$1 ').trim(); });
  qs('#cExp').addEventListener('input', e => { let v = e.target.value.replace(/\D/g, '').slice(0, 4); if (v.length > 2) v = v.slice(0, 2) + '/' + v.slice(2); e.target.value = v; });
  const luhn = n => { let s = 0, d = false; for (let i = n.length - 1; i >= 0; i--) { let x = +n[i]; if (d) { x *= 2; if (x > 9) x -= 9; } s += x; d = !d; } return n.length >= 13 && s % 10 === 0; };

  function validateAll() {
    let ok = true; const ae = qs('#addrErr'); ae.style.display = 'none';
    const choice = addrChoice(); let address = null;
    if (choice === 'new') {
      const r = [setErr(qs('#sName'), validate.name(qs('#sName').value) ? '' : 'Enter the recipient name.'), setErr(qs('#sPhone'), validate.phone(qs('#sPhone').value) ? '' : 'Enter a valid Egyptian mobile number.'),
        setErr(qs('#sLine'), qs('#sLine').value.trim().length > 4 ? '' : 'Enter the street address.'), setErr(qs('#sCity'), qs('#sCity').value.trim() ? '' : 'Enter the city.')];
      if (r.includes(false)) ok = false;
      else address = { id: Date.now(), label: 'Shipping', name: qs('#sName').value.trim(), phone: qs('#sPhone').value.replace(/\s|-/g, ''), line: qs('#sLine').value.trim(), city: qs('#sCity').value.trim(), default: false };
    } else if (choice) address = addrs().find(a => a.id == choice); else { ae.textContent = 'Please choose a shipping address.'; ae.style.display = 'block'; ok = false; }
    const pay = qs('input[name=pay]:checked').value; let payLabel = pay === 'cod' ? 'Cash on delivery' : 'InstaPay', card = null;
    if (pay === 'card') {
      const num = qs('#cNum').value.replace(/\s/g, ''), exp = qs('#cExp').value, m = /^(\d{2})\/(\d{2})$/.exec(exp), now = new Date();
      const expOk = m && +m[1] >= 1 && +m[1] <= 12 && new Date(2000 + +m[2], +m[1], 0, 23, 59) >= now;
      const r = [setErr(qs('#cNum'), luhn(num) ? '' : 'Enter a valid card number.'), setErr(qs('#cName'), validate.name(qs('#cName').value) ? '' : 'Enter the name on the card.'),
        setErr(qs('#cExp'), expOk ? '' : 'Enter a valid, future expiry date.'), setErr(qs('#cCvv'), /^\d{3,4}$/.test(qs('#cCvv').value) ? '' : 'Enter the 3 or 4 digit CVV.')];
      if (r.includes(false)) ok = false; else { card = num; payLabel = 'Card ending ' + num.slice(-4); }
    }
    return ok ? { address, payLabel, card, saveNew: choice === 'new' && qs('#saveAddr').checked } : null;
  }

  /* ---- place order: nothing is confirmed unless every step succeeds (NFR-20) ---- */
  qs('#placeBtn').addEventListener('click', async () => {
    const fe = qs('#formError'); fe.innerHTML = '';
    const t = summary();
    if (!t.valid) { fe.innerHTML = '<div class="alert error" role="alert">Some items in your cart are no longer available in the requested quantity. <a href="cart.html"><b>Review your cart</b></a></div>'; return; }
    const v = validateAll(); if (!v) { fe.innerHTML = '<div class="alert error" role="alert">Please correct the highlighted fields and try again.</div>'; const bad = qs('.field.invalid input'); bad && bad.focus(); return; }
    const ov = document.createElement('div'); ov.className = 'overlay'; ov.innerHTML = '<div><div class="spin"></div><b>Processing your order…</b><p class="muted small">Please don\'t close this page.</p></div>'; document.body.appendChild(ov);
    await new Promise(r => setTimeout(r, 1300));
    if (v.card && v.card === '4000000000000002') { ov.remove(); fe.innerHTML = '<div class="alert error" role="alert">Your card was declined. No order was placed and you have not been charged. Please try another payment method.</div>'; return; }
    const t2 = totals(); if (!t2.valid) { ov.remove(); fe.innerHTML = '<div class="alert error" role="alert">An item just sold out, so your order was not placed. <a href="cart.html"><b>Review your cart</b></a></div>'; return; }   // final availability check
    if (v.saveNew) { const l = addrs().slice(); v.address.default = l.length === 0; l.push(v.address); CMS.updateUser(me.id, { addresses: l }); }
    const order = CMS.orders.create(me, { items: cart.items(), address: v.address, payment: v.payLabel });
    cart.clear(); promo.clear(); location.href = 'order-confirmation.html?id=' + order.id;
  });
})();

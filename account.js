/* My Account – profile, addresses, password (UFR-19..21, SFR-15..17, NFR-11) */
(function () {
  const { qs, qsa, esc, validate, toast, openModal, confirmDialog } = CMS;
  let me = CMS.user();                       // only ever the logged-in customer's own record (SFR-15, NFR-11)
  const setErr = (el, msg) => { const f = el.closest('.field'); f.classList.toggle('invalid', !!msg); const e = qs('.err', f); if (e) e.textContent = msg || ''; return !msg; };
  qs('#hello').textContent = `Signed in as ${me.email}`;

  /* tabs */
  qsa('.tabs button').forEach(b => b.addEventListener('click', () => {
    qsa('.tabs button').forEach(x => x.classList.toggle('on', x === b));
    ['profile', 'addresses', 'security'].forEach(t => qs('#tab-' + t).hidden = t !== b.dataset.tab);
  }));
  if (location.hash === '#addresses') qs('[data-tab=addresses]').click();

  /* profile */
  const nm = qs('#pName'), ph = qs('#pPhone'); nm.value = me.name; ph.value = me.phone; qs('#pEmail').value = me.email;
  qs('#profileForm').addEventListener('submit', e => {
    e.preventDefault();
    const a = setErr(nm, validate.name(nm.value) ? '' : 'Please enter your full name.'), b = setErr(ph, validate.phone(ph.value) ? '' : 'Enter a valid Egyptian mobile number (e.g. 01012345678).');
    if (!a || !b) return;
    me = CMS.updateUser(me.id, { name: nm.value.trim(), phone: ph.value.replace(/\s|-/g, '') }); CMS.renderAuthLinks(); toast('Your details have been saved', 'success');
  });

  /* addresses */
  function drawAddr() {
    const list = me.addresses || [];
    qs('#addrGrid').innerHTML = list.map(a => `<div class="addr ${a.default ? 'def' : ''}">${a.default ? '<span class="def-tag">Default</span>' : ''}
      <b>${esc(a.label)}</b><div>${esc(a.name)} · ${esc(a.phone)}</div><div class="muted">${esc(a.line)}, ${esc(a.city)}</div>
      <div class="acts"><button class="link-btn" data-edit="${a.id}">Edit</button>${a.default ? '' : `<button class="link-btn" data-def="${a.id}">Make default</button>`}<button class="link-btn" style="color:var(--danger)" data-del="${a.id}">Delete</button></div></div>`).join('')
      + `<button class="addr addr-add" id="addAddr" type="button">+ Add a new address</button>`;
  }
  function save(list) { me = CMS.updateUser(me.id, { addresses: list }); drawAddr(); }
  function addrForm(a) {
    a = a || { label: '', name: me.name, phone: me.phone, line: '', city: '' };
    const m = openModal(`<h3>${a.id ? 'Edit' : 'New'} address</h3><form id="aForm" novalidate>
      <div class="field"><label for="aLabel">Label</label><input id="aLabel" type="text" placeholder="Home, Work…" value="${esc(a.label)}"><div class="err"></div></div>
      <div class="grid-2"><div class="field"><label for="aName">Recipient</label><input id="aName" type="text" value="${esc(a.name)}"><div class="err"></div></div>
      <div class="field"><label for="aPhone">Mobile</label><input id="aPhone" type="tel" value="${esc(a.phone)}"><div class="err"></div></div></div>
      <div class="field"><label for="aLine">Street address</label><input id="aLine" type="text" placeholder="Building, street, area" value="${esc(a.line)}"><div class="err"></div></div>
      <div class="field"><label for="aCity">City</label><input id="aCity" type="text" value="${esc(a.city)}"><div class="err"></div></div>
      <button class="btn primary block" type="submit">Save address</button></form>`, { title: 'Address' });
    qs('#aForm', m.el).addEventListener('submit', e => {
      e.preventDefault(); const g = id => qs('#' + id, m.el);
      const ok = [setErr(g('aLabel'), g('aLabel').value.trim() ? '' : 'Give this address a label.'), setErr(g('aName'), validate.name(g('aName').value) ? '' : 'Enter the recipient name.'),
        setErr(g('aPhone'), validate.phone(g('aPhone').value) ? '' : 'Enter a valid mobile number.'), setErr(g('aLine'), g('aLine').value.trim().length > 4 ? '' : 'Enter the street address.'), setErr(g('aCity'), g('aCity').value.trim() ? '' : 'Enter the city.')].every(Boolean);
      if (!ok) return;
      const list = (me.addresses || []).slice(), rec = { id: a.id || Date.now(), label: g('aLabel').value.trim(), name: g('aName').value.trim(), phone: g('aPhone').value.replace(/\s|-/g, ''), line: g('aLine').value.trim(), city: g('aCity').value.trim(), default: a.default || list.length === 0 };
      const i = list.findIndex(x => x.id === rec.id); if (i >= 0) list[i] = rec; else list.push(rec);
      save(list); m.close(); toast('Address saved', 'success');
    });
  }
  qs('#addrGrid').addEventListener('click', async e => {
    const t = e.target, list = (me.addresses || []).slice();
    if (t.closest('#addAddr')) return addrForm();
    if (t.dataset.edit) return addrForm(list.find(a => a.id == t.dataset.edit));
    if (t.dataset.def) { list.forEach(a => a.default = a.id == t.dataset.def); save(list); toast('Default address updated', 'success'); }
    if (t.dataset.del && await confirmDialog('Delete this address?', 'Delete', true)) { let l = list.filter(a => a.id != t.dataset.del); if (l.length && !l.some(a => a.default)) l[0].default = true; save(l); toast('Address deleted', 'success'); }
  });
  drawAddr();

  /* password – verifies identity with the current password first (SFR-17) */
  const nw = qs('#new'); nw.addEventListener('input', () => { qs('#strength').className = 'strength s' + validate.strength(nw.value); });
  qs('#pwForm').addEventListener('submit', async e => {
    e.preventDefault(); qs('#pwMsg').innerHTML = ''; const cur = qs('#cur'), cf = qs('#conf'), iss = validate.password(nw.value);
    const ok = [setErr(cur, cur.value ? '' : 'Enter your current password.'), setErr(nw, iss.length ? 'Password needs ' + iss.join(', ') + '.' : ''), setErr(cf, cf.value === nw.value && nw.value ? '' : 'Passwords do not match.')].every(Boolean);
    if (!ok) return;
    if (await CMS.pwHash(me.email, cur.value) !== me.hash) { setErr(cur, 'Current password is incorrect.'); return; }
    me = CMS.updateUser(me.id, { hash: await CMS.pwHash(me.email, nw.value) }); e.target.reset(); qs('#strength').className = 'strength';
    qs('#pwMsg').innerHTML = '<div class="alert success" role="status">Your password has been updated.</div>'; toast('Password updated', 'success');
  });
})();

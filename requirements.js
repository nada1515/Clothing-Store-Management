/* SRS coverage page – live filter */
(function () {
  const { qs, qsa } = CMS;
  const q = qs('#rq'), t = qs('#rtype'), s = qs('#rstatus');
  function run() {
    const term = q.value.toLowerCase().trim(), shown = {};
    qsa('.req').forEach(r => {
      const ok = (!t.value || r.dataset.type === t.value) && (!s.value || r.dataset.status === s.value) && (!term || r.dataset.text.includes(term));
      r.hidden = !ok; if (ok) shown[r.dataset.group] = true;
    });
    qsa('.req-group').forEach(g => g.hidden = !shown[g.dataset.group]);
    qs('#reqEmpty').hidden = Object.keys(shown).length > 0;
  }
  [q, t, s].forEach(el => el.addEventListener('input', run));
})();

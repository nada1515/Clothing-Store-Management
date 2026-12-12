/* Product details – options, add to cart, Smart Size Finder, Complete the Look
   (UFR-09..14, UFR-52..58, SFR-06..09, SFR-48..56, NFR-34..40) */
(function () {
  const { qs, qsa, esc, money, product, products, price, stockInfo, media, art, toast, openModal, cart, charts, store, user, productCard } = CMS;
  const id = +new URLSearchParams(location.search).get('id') || 2;
  const p = product(id), root = qs('#pdpRoot');
  if (!p || p.active === false) {
    root.style.display = 'block';
    root.innerHTML = `<div class="empty">${art('tee', '#cfc7b8')}<h2>Product not found</h2><p class="muted">This product doesn't exist or is no longer available.</p><a class="btn primary" href="shop.html">Back to the shop</a></div>`;
    return;
  }
  document.title = p.name + ' · THREAD';
  qs('#crumbs').innerHTML += ` / <a href="shop.html?cat=${encodeURIComponent(p.category)}">${esc(p.category)}</a> / ${esc(p.name)}`;

  const sizes = Object.keys(p.stock);
  const isFootwear = /^(shoes|footwear)$/i.test(String(p.category || '').trim());
  const paramColor = new URLSearchParams(location.search).get('color');
  const matchedColor = paramColor && p.colors.find(c => c.name.toLowerCase() === paramColor.toLowerCase());
  const firstColor = (matchedColor ? matchedColor.name : (p.colors.find(c => !(p.colorsOut || []).includes(c.name)) || p.colors[0]).name);
  const S = { color: firstColor, size: sizes.length === 1 && p.stock[sizes[0]] > 0 ? sizes[0] : null, qty: 1, view: 0 };
  const colorHex = n => (p.colors.find(c => c.name === n) || p.colors[0]).hex;
  const chart = () => { const c = charts()[p.group]; return c ? { label: c.label, fields: c.fields, rows: c.rows.filter(r => r.size in p.stock) } : null; };
  const fieldLabel = { weight: 'Weight', height: 'Height', chest: 'Chest', waist: 'Waist', hips: 'Hips', foot: 'Foot length' };

  function getProductSlides() {
    const list = [];
    const seen = new Set();
    // 1. All colors and their images
    (p.colors || []).forEach(c => {
      const img = c.image && String(c.image).trim();
      if (img && !seen.has(img)) {
        seen.add(img);
        list.push({ src: img, color: c.name });
      }
    });
    // 2. Any additional images in p.images
    (p.images || []).forEach(img => {
      img = img && String(img).trim();
      if (img && !seen.has(img)) {
        seen.add(img);
        const colMatch = (p.colors || []).find(c => c.image && String(c.image).trim() === img);
        list.push({ src: img, color: colMatch ? colMatch.name : null });
      }
    });
    // 3. Fallback if no images found
    if (!list.length) {
      if (p.colors && p.colors.length) {
        p.colors.forEach((c, idx) => list.push({ src: null, color: c.name, view: idx }));
      } else {
        list.push({ src: null, color: null, view: 0 });
      }
    }
    return list;
  }

  const slides = getProductSlides();
  // Set initial view to match S.color
  const initialSlideIdx = slides.findIndex(s => s.color && s.color.toLowerCase() === S.color.toLowerCase());
  if (initialSlideIdx !== -1) {
    S.view = initialSlideIdx;
  }

  let goToSlide = null;

  /* ---------- main render ---------- */
  function draw(withFade = false) {
    const si = stockInfo(p), sale = p.salePrice && p.salePrice < p.price, ch = chart();
    const sizeStock = S.size ? +p.stock[S.size] : 0, maxQ = S.size ? Math.min(CMS.MAX_QTY, sizeStock) : CMS.MAX_QTY;
    S.qty = Math.min(S.qty, Math.max(1, maxQ));
    if (S.view >= slides.length) S.view = 0;

    root.innerHTML = `
      <div class="gallery" data-req="UFR-09">
        <div class="gallery-slider ${withFade ? 'fade-switch' : ''}" id="pdpSlider" tabindex="0" role="region" aria-roledescription="carousel" aria-label="${esc(p.name)} images">
          <div class="gallery-track" id="pdpTrack" style="transform:translateX(-${S.view * 100}%)">
            ${slides.map((s, idx) => `
              <div class="gallery-slide" data-slide="${idx}">
                ${s.src
                  ? `<div class="media"><img src="${esc(s.src)}" alt="${esc(p.name)} – ${esc(s.color || `view ${idx + 1}`)}" loading="${idx === 0 ? 'eager' : 'lazy'}" onerror="this.onerror=null;this.src='${CMS.PLACEHOLDER_IMG}';this.classList.add('broken-img');"></div>`
                  : media(p, colorHex(s.color || S.color), s.view !== undefined ? s.view : idx, s.color || S.color)}
              </div>
            `).join('')}
          </div>
          <button type="button" class="slider-btn prev" id="pdpPrev" aria-label="Previous image" ${slides.length <= 1 ? 'hidden' : ''}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>
          </button>
          <button type="button" class="slider-btn next" id="pdpNext" aria-label="Next image" ${slides.length <= 1 ? 'hidden' : ''}>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>
          </button>
          <div class="slider-dots" id="pdpDots" ${slides.length <= 1 ? 'hidden' : ''}>
            ${slides.map((_, idx) => `<button type="button" class="slider-dot ${idx === S.view ? 'on' : ''}" data-dot="${idx}" aria-label="Go to image ${idx + 1}"></button>`).join('')}
          </div>
        </div>
        <div class="thumbs" ${slides.length <= 1 ? 'hidden' : ''}>
          ${slides.map((s, idx) => `
            <button type="button" class="${S.view === idx ? 'on' : ''}" data-view="${idx}" aria-label="View ${idx + 1}">
              ${s.src
                ? `<div class="media"><img src="${esc(s.src)}" alt="${esc(p.name)} thumbnail ${idx + 1}" loading="lazy" onerror="this.onerror=null;this.src='${CMS.PLACEHOLDER_IMG}';"></div>`
                : media(p, colorHex(s.color || S.color), s.view !== undefined ? s.view : idx, s.color || S.color)}
            </button>
          `).join('')}
        </div>
      </div>
      <div class="info">
        <span class="pcat">${esc(p.category)} · ${esc(p.style)}</span>
        <h1>${esc(p.name)}</h1>
        <div class="price" data-req="SFR-06">${sale ? `<s>${money(p.price)}</s>${money(p.salePrice)}<span class="off">−${Math.round((1 - p.salePrice / p.price) * 100)}%</span>` : money(p.price)}</div>
        <div class="avail ${si.cls}" data-req="UFR-09">${esc(si.label)}</div>
        <p>${esc(p.desc)}</p>

        <div class="opt" data-req="UFR-10">
          <div class="opt-head">Colour <span id="colName">${esc(S.color)}</span></div>
          <div class="swatches">${p.colors.map(c => { const off = (p.colorsOut || []).includes(c.name);
            return `<button type="button" class="sw ${c.name === S.color ? 'on' : ''} ${off ? 'off' : ''}" data-color="${esc(c.name)}" style="background:${esc(c.hex)}" title="${esc(c.name)}${off ? ' – unavailable' : ''}" aria-label="${esc(c.name)}${off ? ' (unavailable)' : ''}" ${off ? 'aria-disabled="true"' : ''}></button>`; }).join('')}</div>
        </div>

        <div class="opt" data-req="SFR-07">
          <div class="opt-head">Size <span id="sizeNote">${S.size ? (sizeStock <= 3 ? `Only ${sizeStock} left` : 'Selected: ' + esc(S.size)) : 'Choose a size'}</span></div>
          <div class="chips" role="group" aria-label="Size">${sizes.map(s => { const n = +p.stock[s];
            return `<button type="button" class="chip ${S.size === s ? 'on' : ''} ${n <= 0 ? 'dis' : ''}" data-size="${esc(s)}" ${n <= 0 ? 'aria-disabled="true" title="Sold out"' : ''} aria-pressed="${S.size === s}">${esc(s)}</button>`; }).join('')}</div>
          ${!isFootwear ? (ch ? `<div class="sizefinder-cta" id="size-finder" data-req="UFR-12"><div class="ico"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17 17 3l4 4L7 21l-4-4Z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/></svg></div>
              <div><b>Not sure about your size?</b>Get a recommendation from your measurements.</div><button class="btn dark small" id="openFinder" type="button">Smart Size Finder</button></div>` : '<p class="small muted" id="size-finder" style="margin-top:12px">One size fits all – no size finder needed.</p>') : ''}
        </div>

        <div class="opt"><div class="opt-head">Quantity <span>${S.size ? `Max ${maxQ}` : `Up to ${CMS.MAX_QTY} per order`}</span></div>
          <div class="qty" role="group" aria-label="Quantity"><button type="button" id="qMinus" aria-label="Decrease quantity" ${S.qty <= 1 ? 'disabled' : ''}>−</button><input id="qInput" type="number" min="1" max="${maxQ}" value="${S.qty}" aria-label="Quantity"><button type="button" id="qPlus" aria-label="Increase quantity" ${S.qty >= maxQ ? 'disabled' : ''}>+</button></div></div>

        <div id="msg"></div>
        <div class="buy-row">
          <button class="btn primary" id="addBtn" type="button" data-req="UFR-11" ${si.total <= 0 ? 'disabled' : ''}>${si.total <= 0 ? 'Sold out' : 'Add to cart'}</button>
          <button class="btn ghost btn-wish ${CMS.wish.has(p.id) ? 'on' : ''}" data-wish="${p.id}" type="button" aria-label="Wishlist" aria-pressed="${CMS.wish.has(p.id)}"><svg width="22" height="22" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.8 4.5 7 4.5c2 0 3.4 1 5 3 1.6-2 3-3 5-3 3.2 0 5.4 3.1 4.2 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z"/></svg></button>
        </div>

        <div class="acc">
          <details open><summary>Details</summary><div><ul style="margin:0;padding-left:18px"><li>Style: ${esc(p.style)} · Occasion: ${esc(p.occasion)}</li><li>Colours: ${p.colors.map(c => esc(c.name)).join(', ')}</li><li>Machine washable at 30°C</li></ul></div></details>
          ${ch ? `<details><summary>Size chart (${ch.fields.includes('foot') ? 'foot length in cm' : 'body measurements in cm'})</summary><div class="table-wrap">${chartTable(ch)}</div></details>` : ''}
          <details><summary>Shipping &amp; returns</summary><div>Free shipping over ${money(CMS.SEED.freeShip)}, otherwise ${money(CMS.SEED.shipFee)}. Delivery in 2–5 working days. Free returns within 14 days.</div></details>
        </div>
      </div>`;

    wireGallerySlider(slides);
  }

  function wireGallerySlider(slides) {
    const slider = qs('#pdpSlider');
    const track = qs('#pdpTrack');
    const prevBtn = qs('#pdpPrev');
    const nextBtn = qs('#pdpNext');
    const dotsWrap = qs('#pdpDots');
    if (!slider || !track) return;

    function goTo(idx, fromSwatch = false) {
      S.view = (idx + slides.length) % slides.length;
      track.style.transition = 'transform .28s cubic-bezier(.25, .8, .25, 1)';
      track.style.transform = `translateX(-${S.view * 100}%)`;
      if (dotsWrap) {
        qsa('.slider-dot', dotsWrap).forEach((d, i) => d.classList.toggle('on', i === S.view));
      }
      qsa('.thumbs button', root).forEach((b, i) => b.classList.toggle('on', i === S.view));

      // Two-way sync: if slide has a linked color, update S.color, swatch highlight, #colName, and URL!
      const curSlide = slides[S.view];
      if (!fromSwatch && curSlide && curSlide.color && curSlide.color !== S.color) {
        S.color = curSlide.color;
        qsa('.sw[data-color]', root).forEach(sw => sw.classList.toggle('on', sw.dataset.color === S.color));
        const cn = qs('#colName', root);
        if (cn) cn.textContent = S.color;
        try {
          const u = new URL(location);
          u.searchParams.set('color', S.color.toLowerCase());
          history.replaceState(null, '', u.toString());
        } catch (err) {}
        refreshLook();
      }
    }
    goToSlide = goTo;

    if (slides.length <= 1) return;

    if (prevBtn) prevBtn.onclick = () => goTo(S.view - 1);
    if (nextBtn) nextBtn.onclick = () => goTo(S.view + 1);
    if (dotsWrap) {
      dotsWrap.onclick = e => {
        const dot = e.target.closest('[data-dot]');
        if (dot) goTo(+dot.dataset.dot);
      };
    }

    slider.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(S.view - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goTo(S.view + 1); }
    });

    let startX = 0, startY = 0, deltaX = 0, isDragging = false, isSwipingHoriz = false;
    const onStart = (x, y) => {
      isDragging = true;
      isSwipingHoriz = false;
      startX = x;
      startY = y;
      deltaX = 0;
    };
    const onMove = (x, y) => {
      if (!isDragging) return;
      deltaX = x - startX;
      const deltaY = y - startY;
      if (!isSwipingHoriz) {
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 8) {
          isSwipingHoriz = true;
        } else if (Math.abs(deltaY) > Math.abs(deltaX) && Math.abs(deltaY) > 8) {
          isDragging = false;
          return;
        }
      }
      if (isSwipingHoriz) {
        track.style.transition = 'none';
        track.style.transform = `translateX(calc(-${S.view * 100}% + ${deltaX}px))`;
      }
    };
    const onEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      track.style.transition = '';
      if (isSwipingHoriz) {
        if (deltaX > 40) goTo(S.view - 1);
        else if (deltaX < -40) goTo(S.view + 1);
        else goTo(S.view);
      }
      isSwipingHoriz = false;
    };

    slider.addEventListener('touchstart', e => onStart(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    slider.addEventListener('touchmove', e => onMove(e.touches[0].clientX, e.touches[0].clientY), { passive: true });
    slider.addEventListener('touchend', onEnd);
    slider.addEventListener('mousedown', e => { onStart(e.clientX, e.clientY); });
    window.addEventListener('mousemove', e => { if (isDragging) onMove(e.clientX, e.clientY); });
    window.addEventListener('mouseup', () => { if (isDragging) onEnd(); });
  }
  function chartTable(ch, hl) {
    return `<table class="tbl"><thead><tr><th>Size</th>${ch.fields.map(f => `<th>${fieldLabel[f]} (cm)</th>`).join('')}</tr></thead><tbody>${ch.rows.map(r =>
      `<tr class="${hl === r.size ? 'hl' : ''}"><td>${esc(r.size)}</td>${ch.fields.map(f => `<td>${r[f][0]} – ${r[f][1]}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  const say = (type, text) => { qs('#msg').innerHTML = text ? `<div class="alert ${type}" role="alert"><span>${text}</span></div>` : ''; };

  /* ---------- interactions ---------- */
  root.addEventListener('click', e => {
    const t = e.target;
    const v = t.closest('[data-view]');
    if (v) {
      if (goToSlide) {
        goToSlide(+v.dataset.view);
      } else {
        S.view = +v.dataset.view;
        draw();
      }
      return;
    }
    const c = t.closest('.sw[data-color]');
    if (c) {
      if (c.classList.contains('off')) { say('warn', esc(c.dataset.color) + ' is currently unavailable.'); return; }
      const newColor = c.dataset.color;
      if (S.color !== newColor) {
        S.color = newColor;
        try {
          const u = new URL(location);
          u.searchParams.set('color', S.color.toLowerCase());
          history.replaceState(null, '', u.toString());
        } catch (err) {}

        qsa('.sw[data-color]', root).forEach(sw => sw.classList.toggle('on', sw.dataset.color === S.color));
        const cn = qs('#colName', root);
        if (cn) cn.textContent = S.color;

        const targetIdx = slides.findIndex(s => s.color && s.color.toLowerCase() === newColor.toLowerCase());
        if (targetIdx !== -1 && goToSlide) {
          goToSlide(targetIdx, true);
        } else {
          draw(true);
        }
        refreshLook();
      }
      return;
    }
    const s = t.closest('.chip[data-size]'); if (s) { if (s.classList.contains('dis')) { say('warn', 'Size ' + esc(s.dataset.size) + ' is sold out. Please choose another size.'); return; } S.size = s.dataset.size; draw(); refreshLook(); return; }
    if (t.closest('#qMinus')) { S.qty = Math.max(1, S.qty - 1); draw(); return; }
    if (t.closest('#qPlus')) { S.qty += 1; draw(); return; }
    if (t.closest('#openFinder')) { openFinder(); return; }
    if (t.closest('#addBtn')) addToCart();
  });
  root.addEventListener('change', e => { if (e.target.id === 'qInput') { S.qty = Math.max(1, Math.floor(+e.target.value) || 1); draw(); } });

  function addToCart() {
    if (!S.size) { say('error', 'Please choose a size before adding this item to your cart.'); qs('.opt .chips').scrollIntoView({ behavior: 'smooth', block: 'center' }); return; }
    const r = cart.add({ pid: p.id, size: S.size, color: S.color, qty: S.qty });
    if (!r.ok) { say('error', esc(r.error)); return; }
    say('success', `Added to your cart. <a href="cart.html"><b>View cart →</b></a>`); toast(`${p.name} added to your cart`, 'success');
  }

  /* ---------- Smart Size Finder ---------- */
  const measKey = () => { const u = user(); return u ? 'cms_meas_' + u.id : 'cms_meas_guest'; };
  const range = { weight: [30, 200], height: [130, 220], chest: [60, 170], waist: [50, 160], hips: [70, 180], foot: [18, 35] };
  const help = {
    weight: 'Your weight in kilograms (kg). Measured on a scale without heavy clothing or shoes.',
    height: 'Your height from floor to top of head in centimetres.',
    chest: 'Around the fullest part of your chest, under your arms.',
    waist: 'Around your natural waist, the narrowest part of your torso.',
    hips: 'Around the fullest part of your hips.',
    foot: 'Heel to longest toe, standing on a ruler.'
  };

  /** Calculate estimated body measurements in cm from weight in kg and height in cm */
  function estimateFromWeightHeight(weightKg, heightCm) {
    const w = parseFloat(weightKg) || 70;
    const h = parseFloat(heightCm) || 172;
    return {
      chest: Math.round((0.55 * w + 0.35 * h - 2) * 10) / 10,
      waist: Math.round((0.62 * w + 0.22 * h - 3) * 10) / 10,
      hips: Math.round((0.52 * w + 0.36 * h) * 10) / 10,
      foot: Math.round((0.15 * h) * 10) / 10
    };
  }

  /** Compare measurements with the size chart and recommend a size (SFR-48, SFR-49). */
  function recommend(ch, m) {
    let idx = 0, flag = '';
    ch.fields.forEach(f => {
      const rows = ch.rows;
      let i = rows.findIndex(r => m[f] <= r[f][1]);
      if (i === -1) {
        i = rows.length - 1;
        flag = 'above';
      } else if (m[f] < rows[0][f][0] && i === 0) {
        flag = flag || 'below';
      }
      idx = Math.max(idx, i);
    });
    const rec = ch.rows[idx];
    const avail = +p.stock[rec.size] > 0;
    let alt = null;
    if (!avail) {
      const order = ch.rows
        .map((r, i) => ({ r, d: Math.abs(i - idx), i }))
        .filter(x => +p.stock[x.r.size] > 0)
        .sort((a, b) => a.d - b.d || b.i - a.i);
      alt = order[0] ? order[0].r.size : null;
    }
    return { rec: rec.size, avail, alt, flag, row: rec };
  }

  function openFinder() {
    if (isFootwear) return;
    const ch = chart();
    if (!ch) return;
    const isShoes = ch.fields.includes('foot');
    const hasCamera = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

    /* Show mode chooser: Manual vs Camera scan */
    const m = openModal(`
      <h3>Smart Size Finder</h3>
      <p class="muted">Choose how you'd like to find your perfect size for <b>${esc(p.name)}</b>.</p>
      <div class="scan-mode-btns">
        <button class="btn ghost" id="modeManual" type="button">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17 17 3l4 4L7 21l-4-4Z"/><path d="m7 13 2 2M10 10l2 2M13 7l2 2"/></svg>
          Enter measurements
        </button>
        <button class="btn ${hasCamera ? 'primary' : 'ghost disabled'}" id="modeScan" type="button" ${!hasCamera ? 'disabled title="Camera not available"' : ''}>
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
          Scan with camera
        </button>
      </div>
      ${!hasCamera ? '<p class="small muted">Camera is unavailable. Your browser may not support it, or you\'re not on HTTPS/localhost.</p>' : ''}
      <div class="privacy-note">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>
        <span><b>Your privacy:</b> All processing happens entirely in your browser. No images, video, or body data are uploaded, stored, or sent anywhere.</span>
      </div>
      <div id="finderContent"></div>`, { title: 'Smart Size Finder', onClose: () => { stopCameraIfRunning(); } });

    qs('#modeManual', m.el).addEventListener('click', () => showManualFinder(m, ch));
    if (hasCamera) qs('#modeScan', m.el).addEventListener('click', () => showCameraScan(m, ch));
  }

  /* ---------- Manual flow (existing logic, moved here) ---------- */
  function showManualFinder(m, ch) {
    let unit = 'cm';
    const saved = store.get(measKey(), {});
    const isShoes = ch.fields.includes('foot');
    const container = qs('#finderContent', m.el);

    container.innerHTML = `
      <div class="scan-step">
      <div class="row between" style="margin-bottom:14px">
        <span class="lbl" style="margin:0">Height &amp; measurement units</span>
        <div class="seg" id="unitSeg">
          <button type="button" class="on" data-u="cm">cm</button>
          <button type="button" data-u="in">inches</button>
        </div>
      </div>

      <div class="howto">
        <b>Weight:</b> ${help.weight}<br>
        ${ch.fields.map(f => `<b>${fieldLabel[f]}:</b> ${help[f]}`).join('<br>')}
      </div>

      <form id="sizeForm" novalidate data-req="UFR-52">
        <div class="grid-2">
          <div class="field">
            <label for="m_weight">Weight <span class="u-weight" style="color:var(--accent);font-weight:700">(kg)</span></label>
            <input type="number" step="0.5" min="30" max="200" inputmode="decimal" id="m_weight" name="weight" placeholder="e.g. 70" value="${saved.weight || ''}" required>
            <div class="err"></div>
          </div>
          <div class="field">
            <label for="m_height">Height <span class="u">(cm)</span></label>
            <input type="number" step="1" min="130" max="220" inputmode="decimal" id="m_height" name="height" placeholder="e.g. 175" value="${saved.height || ''}">
            <div class="err"></div>
          </div>
        </div>

        <div style="margin:4px 0 14px">
          <div class="lbl" style="font-size:.85rem;color:var(--muted)">Body measurements <span class="u">(${unit})</span> — auto-estimated or custom:</div>
          <div class="${ch.fields.length > 1 ? 'grid-2' : ''}">
            ${ch.fields.map(f => `
              <div class="field">
                <label for="m_${f}">${fieldLabel[f]} <span class="u">(${unit})</span></label>
                <input type="number" step="0.1" inputmode="decimal" id="m_${f}" name="${f}" placeholder="e.g. ${Math.round((range[f][0] + range[f][1]) / (f === 'foot' ? 2 : 2.4))}" value="${saved[f] || ''}">
                <div class="err"></div>
              </div>
            `).join('')}
          </div>
        </div>

        <label class="chk small">
          <input type="checkbox" id="remember" ${saved.weight || Object.keys(saved).length ? 'checked' : ''}>
          Remember my weight (kg) and measurements
        </label>

        <div id="sfMsg" style="margin-top:12px"></div>
        <button class="btn primary block" type="submit" style="margin-top:14px">Find my recommended size</button>
      </form>
      <div id="sfResult" data-req="UFR-53"></div>
      </div>`;

    const form = qs('#sizeForm', m.el), out = qs('#sfResult', m.el);
    const weightInp = qs('#m_weight', form);
    const heightInp = qs('#m_height', form);

    function autoEstimate() {
      if (isShoes) return;
      const w = parseFloat(weightInp.value);
      if (isNaN(w) || w < 30 || w > 200) return;
      let h = parseFloat(heightInp.value);
      if (isNaN(h)) h = 172;
      else if (unit === 'in') h *= 2.54;
      const est = estimateFromWeightHeight(w, h);
      ch.fields.forEach(f => {
        const inp = qs('#m_' + f, form);
        if (inp && (!inp.value || inp.dataset.auto === '1')) {
          let val = est[f];
          if (unit === 'in') val = (val / 2.54).toFixed(1);
          inp.value = val;
          inp.dataset.auto = '1';
        }
      });
    }

    weightInp.addEventListener('input', autoEstimate);
    heightInp.addEventListener('input', autoEstimate);
    ch.fields.forEach(f => {
      const inp = qs('#m_' + f, form);
      if (inp) inp.addEventListener('input', () => { inp.dataset.auto = '0'; });
    });

    if (saved.weight && !ch.fields.some(f => saved[f])) {
      autoEstimate();
    }

    qs('#unitSeg', m.el).addEventListener('click', e => {
      const b = e.target.closest('[data-u]');
      if (!b) return;
      const prevUnit = unit;
      unit = b.dataset.u;
      if (prevUnit === unit) return;
      qsa('#unitSeg button', m.el).forEach(x => x.classList.toggle('on', x === b));
      qsa('.u', m.el).forEach(u => u.textContent = `(${unit})`);
      if (heightInp.value) {
        const hv = parseFloat(heightInp.value);
        if (!isNaN(hv)) {
          heightInp.value = unit === 'in' ? (hv / 2.54).toFixed(1) : Math.round(hv * 2.54);
        }
      }
      ch.fields.forEach(f => {
        const inp = qs('#m_' + f, form);
        if (inp && inp.value) {
          const mv = parseFloat(inp.value);
          if (!isNaN(mv)) {
            inp.value = unit === 'in' ? (mv / 2.54).toFixed(1) : (mv * 2.54).toFixed(1);
          }
        }
      });
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      processManualSubmit(m, ch, form, out, unit, isShoes);
    });
  }

  function processManualSubmit(m, ch, form, out, unit, isShoes) {
      const t0 = performance.now();
      const vals = {};
      let bad = 0;
      qs('#sfMsg', m.el).innerHTML = '';

      const weightInp = qs('#m_weight', form);
      const heightInp = qs('#m_height', form);

      const wFld = weightInp.closest('.field');
      wFld.classList.remove('invalid');
      let wVal = parseFloat(weightInp.value);
      if (isNaN(wVal)) {
        wFld.classList.add('invalid');
        qs('.err', wFld).textContent = 'Please enter your weight in kilograms (kg).';
        bad++;
      } else if (wVal < range.weight[0] || wVal > range.weight[1]) {
        wFld.classList.add('invalid');
        qs('.err', wFld).textContent = `Weight must be between ${range.weight[0]} kg and ${range.weight[1]} kg.`;
        bad++;
      } else {
        vals.weight = Math.round(wVal * 10) / 10;
      }

      let hVal = parseFloat(heightInp.value);
      if (!isNaN(hVal)) {
        if (unit === 'in') hVal *= 2.54;
        if (hVal < range.height[0] || hVal > range.height[1]) {
          const hFld = heightInp.closest('.field');
          hFld.classList.add('invalid');
          qs('.err', hFld).textContent = `Height should be between ${range.height[0]} and ${range.height[1]} cm.`;
          bad++;
        } else {
          vals.height = Math.round(hVal);
        }
      }

      if (!isShoes && vals.weight) {
        const est = estimateFromWeightHeight(vals.weight, vals.height || 172);
        ch.fields.forEach(f => {
          const inp = qs('#m_' + f, form);
          if (inp && !inp.value) {
            let ev = est[f];
            inp.value = unit === 'in' ? (ev / 2.54).toFixed(1) : ev;
          }
        });
      }

      ch.fields.forEach(f => {
        const inp = qs('#m_' + f, form), fld = inp.closest('.field');
        let v = parseFloat(inp.value);
        fld.classList.remove('invalid');
        if (unit === 'in' && !isNaN(v)) v *= 2.54;
        if (isNaN(v)) {
          fld.classList.add('invalid');
          qs('.err', fld).textContent = `Please enter your ${fieldLabel[f].toLowerCase()}.`;
          bad++;
        } else if (v < range[f][0] || v > range[f][1]) {
          fld.classList.add('invalid');
          qs('.err', fld).textContent = `Enter a value between ${range[f][0]} and ${range[f][1]} cm.`;
          bad++;
        } else {
          vals[f] = Math.round(v * 10) / 10;
        }
      });

      if (bad) {
        out.innerHTML = '';
        qs('#sfMsg', m.el).innerHTML = `<div class="alert warn" role="alert">Please check the highlighted field${bad === 1 ? '' : 's'} above.</div>`;
        return;
      }

      if (qs('#remember', m.el).checked) {
        store.set(measKey(), vals);
      } else {
        store.del(measKey());
      }

      showRecommendation(m, ch, vals, out, performance.now() - t0);
  }

  function showRecommendation(m, ch, vals, out, elapsedMs, isScan, fitPref) {
      const r = recommend(ch, vals);
      const ms = Math.round(elapsedMs);

      /* Apply fit preference shift for camera scans */
      let finalRec = r.rec;
      let finalAvail = r.avail;
      let finalAlt = r.alt;
      let fitNote = '';
      if (isScan && fitPref && fitPref !== 'regular') {
        const sizeOrder = ch.rows.map(row => row.size);
        const recIdx = sizeOrder.indexOf(r.rec);
        if (fitPref === 'tight' && recIdx > 0) {
          const tightSize = sizeOrder[recIdx - 1];
          if (+p.stock[tightSize] > 0) {
            finalRec = tightSize;
            finalAvail = true;
            fitNote = `Adjusted one size down for a tighter fit (chart size was ${esc(r.rec)}).`;
          } else {
            fitNote = `Tight fit (${esc(tightSize)}) is out of stock, showing chart fit instead.`;
          }
        } else if (fitPref === 'oversized' && recIdx < sizeOrder.length - 1) {
          const looseSize = sizeOrder[recIdx + 1];
          if (+p.stock[looseSize] > 0) {
            finalRec = looseSize;
            finalAvail = true;
            fitNote = `Adjusted one size up for an oversized fit (chart size was ${esc(r.rec)}).`;
          } else {
            fitNote = `Oversized fit (${esc(looseSize)}) is out of stock, showing chart fit instead.`;
          }
        }
        if (finalRec !== r.rec) {
          finalAvail = +p.stock[finalRec] > 0;
          finalAlt = finalAvail ? null : r.alt;
        }
      }

      const can = finalAvail ? finalRec : (finalAlt || r.alt);

      const measSummary = [
        vals.weight ? `Weight: <b>${vals.weight} kg</b>` : null,
        vals.height ? `Height: <b>${vals.height} cm</b>` : null,
        ...ch.fields.map(f => vals[f] ? `${fieldLabel[f]}: <b>${vals[f]} cm</b>` : null)
      ].filter(Boolean).join(' · ');

      out.innerHTML = `
        <div class="result ${r.flag || !finalAvail ? 'bad' : ''}">
          <div class="small muted">${isScan ? 'Estimated size, based on your scan' : 'Recommended size for you'}</div>
          <div class="big">${esc(finalRec)}</div>
          ${isScan ? '<div class="scan-result-est">📷 Camera body-scan estimate</div>' : ''}
          <div style="font-size:.95rem;margin:6px 0">
            ${finalAvail
              ? `<b>Size ${esc(finalRec)}</b> is available now — ${isScan ? 'estimated from your body scan' : `calculated from your weight of <b>${vals.weight} kg</b>`} and this product's size chart.`
              : (can
                ? `Size ${esc(finalRec)} is currently sold out. The closest matching available size is <b>${esc(can)}</b>.`
                : `Size ${esc(finalRec)} is sold out and no alternate sizes are in stock.`)}
          </div>
          ${fitNote ? `<div class="small" style="margin-top:6px;color:var(--accent-d)">${fitNote}</div>` : ''}
          <div class="small muted" style="margin-top:6px">${measSummary}</div>
          ${r.flag === 'above' ? '<p class="small" style="margin:8px 0 0;color:var(--warn)">Your measurements are above our largest size, so the fit may be snug.</p>' : ''}
          ${r.flag === 'below' ? '<p class="small" style="margin:8px 0 0;color:var(--warn)">Your measurements are below our smallest size, so the fit may be loose.</p>' : ''}
          <div class="small muted" style="margin-top:8px">Calculated in ${ms} ms</div>
        </div>
        <div class="table-wrap">${chartTable(ch, finalRec)}</div>
        ${can ? `
          <div class="row gap wrap" style="margin-top:18px">
            <button class="btn dark" id="useSize" type="button">Select size ${esc(can)}</button>
            <button class="btn primary" id="useAdd" type="button" data-req="UFR-54">Add size ${esc(can)} to cart</button>
          </div>
        ` : ''}`;

      const use = qs('#useSize', out), add = qs('#useAdd', out);
      if (use) use.onclick = () => {
        S.size = can;
        draw();
        refreshLook();
        m.close();
        toast('Size ' + can + ' selected', 'success');
      };
      if (add) add.onclick = () => {
        S.size = can;
        const res = cart.add({ pid: p.id, size: can, color: S.color, qty: S.qty });
        draw();
        refreshLook();
        if (res.ok) {
          m.close();
          toast(`${p.name} (size ${can}) added to your cart`, 'success');
          say('success', 'Added to your cart. <a href="cart.html"><b>View cart →</b></a>');
        } else {
          qs('#sfMsg', m.el).innerHTML = `<div class="alert error">${esc(res.error)}</div>`;
        }
      };
      out.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ---------- Camera Body Scan ---------- */
  let _activeStream = null;
  function stopCameraIfRunning() {
    if (_activeStream) {
      _activeStream.getTracks().forEach(t => t.stop());
      _activeStream = null;
    }
  }

  function showCameraScan(m, ch) {
    const container = qs('#finderContent', m.el);
    let scanFitPref = 'regular';
    let scanHeight = '';

    /* Step 1: Fit preference */
    container.innerHTML = `
      <div class="scan-step">
        <h4 style="margin-bottom:4px">Step 1 of 3 — Fit preference</h4>
        <p class="muted small">How would you like this garment to fit?</p>
        <div class="fit-options">
          <div class="fit-opt" data-fit="tight">
            <b>Tight</b>
            <span>Body-hugging, closer fit</span>
          </div>
          <div class="fit-opt on" data-fit="regular">
            <b>Regular</b>
            <span>True to size, standard fit</span>
          </div>
          <div class="fit-opt" data-fit="oversized">
            <b>Oversized</b>
            <span>Relaxed, roomier fit</span>
          </div>
        </div>
        <button class="btn primary block" id="fitNext" type="button">Continue →</button>
      </div>`;

    container.addEventListener('click', e => {
      const opt = e.target.closest('.fit-opt');
      if (opt) {
        qsa('.fit-opt', container).forEach(o => o.classList.remove('on'));
        opt.classList.add('on');
        scanFitPref = opt.dataset.fit;
      }
    });

    qs('#fitNext', container).addEventListener('click', () => showHeightStep());

    /* Step 2: Height input */
    function showHeightStep() {
      container.innerHTML = `
        <div class="scan-step">
          <h4 style="margin-bottom:4px">Step 2 of 3 — Your height</h4>
          <p class="muted small">We need your height in centimetres to calibrate the body scan and calculate accurate measurements.</p>
          <div class="field" id="scanHeightField">
            <label for="scanHeightIn">Height (cm)</label>
            <input type="number" step="1" min="130" max="220" inputmode="decimal" id="scanHeightIn" placeholder="e.g. 175" value="${scanHeight}" required>
            <div class="err">Enter a valid height between 130 and 220 cm.</div>
          </div>
          <div style="display:flex;gap:10px;margin-top:14px">
            <button class="btn ghost" id="heightBack" type="button">← Back</button>
            <button class="btn primary" id="heightNext" type="button" style="flex:1">Continue to camera →</button>
          </div>
        </div>`;

      qs('#heightBack', container).addEventListener('click', () => { showCameraScan(m, ch); });
      qs('#heightNext', container).addEventListener('click', () => {
        const hInp = qs('#scanHeightIn', container);
        const hVal = parseFloat(hInp.value);
        const fld = qs('#scanHeightField', container);
        if (isNaN(hVal) || hVal < 130 || hVal > 220) {
          fld.classList.add('invalid');
          return;
        }
        fld.classList.remove('invalid');
        scanHeight = hVal;
        showCameraStep();
      });
    }

    /* Step 3: Camera */
    function showCameraStep() {
      container.innerHTML = `
        <div class="scan-step">
          <h4 style="margin-bottom:4px">Step 3 of 3 — Body scan</h4>
          <p class="muted small">Stand back so your full body is visible. Arms slightly away from your body. Good lighting helps.</p>
          <div class="cam-box" id="camBox">
            <video id="camVideo" autoplay playsinline muted></video>
            <canvas id="camCanvas"></canvas>
            <div class="cam-overlay-guide" id="camGuide">
              <svg viewBox="0 0 200 340" fill="none" stroke="#fff" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" opacity=".5">
                <ellipse cx="100" cy="40" rx="22" ry="28"/>
                <line x1="100" y1="68" x2="100" y2="180"/>
                <line x1="100" y1="90" x2="55" y2="140"/>
                <line x1="100" y1="90" x2="145" y2="140"/>
                <line x1="100" y1="180" x2="65" y2="310"/>
                <line x1="100" y1="180" x2="135" y2="310"/>
                <ellipse cx="100" cy="110" rx="38" ry="8" stroke-dasharray="4 3"/>
                <ellipse cx="100" cy="145" rx="28" ry="6" stroke-dasharray="4 3"/>
                <ellipse cx="100" cy="170" rx="36" ry="7" stroke-dasharray="4 3"/>
                <text x="158" y="113" fill="#fff" font-size="10" font-family="var(--font)">Chest</text>
                <text x="142" y="148" fill="#fff" font-size="10" font-family="var(--font)">Waist</text>
                <text x="152" y="173" fill="#fff" font-size="10" font-family="var(--font)">Hips</text>
              </svg>
            </div>
          </div>
          <div class="cam-status detecting" id="camStatus">Initialising camera…</div>
          <div class="cam-instructions">Position yourself within the outline above. Keep your <b>full body</b> visible from head to feet.</div>
          <div style="display:flex;gap:10px;margin-top:14px">
            <button class="btn ghost" id="camBack" type="button">← Back</button>
            <button class="btn primary disabled" id="camCapture" type="button" style="flex:1" disabled>Scanning…</button>
          </div>
          <div id="camResult" style="margin-top:16px"></div>
        </div>`;

      qs('#camBack', container).addEventListener('click', () => {
        stopCameraIfRunning();
        showHeightStep();
      });

      startCamera(m, ch, scanHeight, scanFitPref);
    }
  }

  async function startCamera(m, ch, heightCm, fitPref) {
    const statusEl = qs('#camStatus', m.el);
    const video = qs('#camVideo', m.el);
    const canvas = qs('#camCanvas', m.el);
    const captureBtn = qs('#camCapture', m.el);
    const resultEl = qs('#camResult', m.el);

    if (!video || !canvas || !statusEl) return;

    /* Request camera */
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } },
        audio: false
      });
      _activeStream = stream;
      video.srcObject = stream;
      await video.play();
    } catch (err) {
      statusEl.className = 'cam-status error';
      statusEl.textContent = err.name === 'NotAllowedError'
        ? 'Camera permission was denied. Please allow camera access and try again.'
        : 'Could not access camera: ' + (err.message || 'unknown error');
      qs('#camCapture', m.el).textContent = 'Use manual finder instead';
      qs('#camCapture', m.el).classList.remove('disabled');
      qs('#camCapture', m.el).disabled = false;
      qs('#camCapture', m.el).onclick = () => { showManualFinder(m, ch); };
      return;
    }

    /* Load TF.js and MoveNet */
    statusEl.textContent = 'Loading pose detection model…';

    try {
      await loadTFScripts();

      const detectorConfig = { modelType: poseDetection.movenet.modelType.SINGLEPOSE_LIGHTNING };
      const detector = await poseDetection.createDetector(poseDetection.SupportedModels.MoveNet, detectorConfig);

      statusEl.className = 'cam-status ready';
      statusEl.textContent = 'Model ready! Position your full body in the frame and tap "Scan now".';
      captureBtn.textContent = 'Scan now';
      captureBtn.classList.remove('disabled');
      captureBtn.disabled = false;

      /* Draw pose continuously on canvas for guidance */
      const ctx = canvas.getContext('2d');
      let animFrame = null;
      let lastPoses = null;

      async function drawLoop() {
        if (!_activeStream) return;
        canvas.width = video.videoWidth;
        canvas.height = video.videoHeight;
        ctx.clearRect(0, 0, canvas.width, canvas.height);

        try {
          const poses = await detector.estimatePoses(video);
          lastPoses = poses;
          if (poses.length > 0) {
            drawPoseGuide(ctx, poses[0].keypoints, canvas.width, canvas.height);
          }
        } catch (e) { /* ignore frame errors */ }

        animFrame = requestAnimationFrame(drawLoop);
      }
      drawLoop();

      /* Capture and estimate */
      captureBtn.onclick = async () => {
        captureBtn.disabled = true;
        captureBtn.textContent = 'Analyzing…';
        statusEl.className = 'cam-status detecting';
        statusEl.textContent = 'Detecting body landmarks…';

        try {
          const poses = await detector.estimatePoses(video);
          if (!poses.length || !poses[0].keypoints) {
            statusEl.className = 'cam-status error';
            statusEl.textContent = 'No body detected. Please step back and ensure your full body is visible.';
            captureBtn.textContent = 'Try again';
            captureBtn.disabled = false;
            return;
          }

          const kp = poses[0].keypoints;
          const needed = ['left_shoulder', 'right_shoulder', 'left_hip', 'right_hip',
                          'left_ankle', 'right_ankle', 'nose'];
          const kpMap = {};
          kp.forEach(k => { kpMap[k.name] = k; });

          const missing = needed.filter(n => !kpMap[n] || (kpMap[n].score || 0) < 0.3);
          if (missing.length > 0) {
            statusEl.className = 'cam-status error';
            statusEl.textContent = 'Could not fully detect your body. Please adjust your position: stand back, keep arms slightly apart, ensure full body is visible.';
            captureBtn.textContent = 'Try again';
            captureBtn.disabled = false;
            return;
          }

          /* Estimate measurements using pixel distances + height calibration */
          const measurements = estimateFromPose(kpMap, heightCm, video.videoWidth, video.videoHeight);

          /* Stop camera once done */
          if (animFrame) cancelAnimationFrame(animFrame);
          stopCameraIfRunning();

          statusEl.className = 'cam-status ready';
          statusEl.textContent = '✓ Scan complete! See your results below.';
          captureBtn.style.display = 'none';
          qs('#camGuide', m.el).style.display = 'none';

          /* Map to size chart */
          const vals = {
            height: Math.round(heightCm),
            chest: measurements.chest,
            waist: measurements.waist,
            hips: measurements.hips
          };

          showRecommendation(m, ch, vals, resultEl, performance.now(), true, fitPref);

        } catch (err) {
          statusEl.className = 'cam-status error';
          statusEl.textContent = 'Detection error: ' + (err.message || 'unknown error') + '. Please try again.';
          captureBtn.textContent = 'Try again';
          captureBtn.disabled = false;
        }
      };

      /* Cleanup on modal close */
      const origClose = m.close;
      m.close = () => {
        if (animFrame) cancelAnimationFrame(animFrame);
        stopCameraIfRunning();
        if (detector && detector.dispose) detector.dispose();
        origClose();
      };

    } catch (err) {
      statusEl.className = 'cam-status error';
      statusEl.textContent = 'Failed to load pose detection: ' + (err.message || 'unknown error');
      captureBtn.textContent = 'Use manual finder instead';
      captureBtn.classList.remove('disabled');
      captureBtn.disabled = false;
      captureBtn.onclick = () => { stopCameraIfRunning(); showManualFinder(m, ch); };
    }
  }

  /* Pose visualization on canvas */
  function drawPoseGuide(ctx, keypoints, w, h) {
    const kpMap = {};
    keypoints.forEach(k => { kpMap[k.name] = k; });
    const connections = [
      ['left_shoulder', 'right_shoulder'],
      ['left_shoulder', 'left_hip'],
      ['right_shoulder', 'right_hip'],
      ['left_hip', 'right_hip'],
      ['left_shoulder', 'left_elbow'],
      ['left_elbow', 'left_wrist'],
      ['right_shoulder', 'right_elbow'],
      ['right_elbow', 'right_wrist'],
      ['left_hip', 'left_knee'],
      ['left_knee', 'left_ankle'],
      ['right_hip', 'right_knee'],
      ['right_knee', 'right_ankle']
    ];

    ctx.strokeStyle = 'rgba(169, 130, 90, 0.85)';
    ctx.lineWidth = 2;
    connections.forEach(([a, b]) => {
      const ka = kpMap[a], kb = kpMap[b];
      if (ka && kb && (ka.score || 0) > 0.25 && (kb.score || 0) > 0.25) {
        ctx.beginPath();
        ctx.moveTo(ka.x, ka.y);
        ctx.lineTo(kb.x, kb.y);
        ctx.stroke();
      }
    });

    keypoints.forEach(kp => {
      if ((kp.score || 0) > 0.25) {
        ctx.beginPath();
        ctx.arc(kp.x, kp.y, 4, 0, 2 * Math.PI);
        ctx.fillStyle = (kp.score || 0) > 0.5 ? '#1A1A1A' : '#A9825A';
        ctx.fill();
      }
    });
  }

  /** Estimate body measurements from pose keypoints and known height */
  function estimateFromPose(kpMap, heightCm, videoW, videoH) {
    /* Calculate pixel height of the person (nose to average ankle) */
    const nose = kpMap['nose'];
    const lAnkle = kpMap['left_ankle'], rAnkle = kpMap['right_ankle'];
    const ankleY = (lAnkle.y + rAnkle.y) / 2;
    const noseY = nose.y;
    const personHeightPx = Math.abs(ankleY - noseY);

    /* Add ~10% for top-of-head above nose */
    const totalHeightPx = personHeightPx * 1.1;

    /* cm per pixel scale */
    const cmPerPx = heightCm / totalHeightPx;

    /* Shoulder width (pixel distance) */
    const lSh = kpMap['left_shoulder'], rSh = kpMap['right_shoulder'];
    const shoulderWidthPx = Math.sqrt(Math.pow(rSh.x - lSh.x, 2) + Math.pow(rSh.y - lSh.y, 2));
    const shoulderWidthCm = shoulderWidthPx * cmPerPx;

    /* Hip width */
    const lHip = kpMap['left_hip'], rHip = kpMap['right_hip'];
    const hipWidthPx = Math.sqrt(Math.pow(rHip.x - lHip.x, 2) + Math.pow(rHip.y - lHip.y, 2));
    const hipWidthCm = hipWidthPx * cmPerPx;

    /* Waist width estimate: midpoint between shoulders and hips, slightly narrower */
    const waistWidthCm = (shoulderWidthCm * 0.42 + hipWidthCm * 0.58) * 0.92;

    /*
     * Convert front-view widths to circumferences using elliptical body model.
     * Front width ≈ major axis of ellipse; depth ≈ 0.65 × width for chest,
     * 0.7 × width for waist, 0.75 × width for hips (average body proportions).
     * Perimeter ≈ π × [ 3(a+b) - √((3a+b)(a+3b)) ] (Ramanujan approx)
     */
    function ellipseCircumference(width, depthRatio) {
      const a = width / 2;
      const b = (width * depthRatio) / 2;
      return Math.PI * (3 * (a + b) - Math.sqrt((3 * a + b) * (a + 3 * b)));
    }

    const chest = Math.round(ellipseCircumference(shoulderWidthCm, 0.65) * 10) / 10;
    const waist = Math.round(ellipseCircumference(waistWidthCm, 0.7) * 10) / 10;
    const hips = Math.round(ellipseCircumference(hipWidthCm, 0.75) * 10) / 10;

    return { chest, waist, hips };
  }

  /* Dynamically load TF.js and pose-detection scripts */
  let _tfLoaded = false;
  function loadTFScripts() {
    if (_tfLoaded && window.poseDetection) return Promise.resolve();
    return new Promise((resolve, reject) => {
      const scripts = [
        'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-core@4.20.0/dist/tf-core.min.js',
        'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-converter@4.20.0/dist/tf-converter.min.js',
        'https://cdn.jsdelivr.net/npm/@tensorflow/tfjs-backend-webgl@4.20.0/dist/tf-backend-webgl.min.js',
        'https://cdn.jsdelivr.net/npm/@tensorflow-models/pose-detection@2.1.3/dist/pose-detection.min.js'
      ];
      let loaded = 0;
      function loadNext() {
        if (loaded >= scripts.length) {
          _tfLoaded = true;
          resolve();
          return;
        }
        /* Skip if script already on page */
        if (document.querySelector(`script[src="${scripts[loaded]}"]`)) {
          loaded++;
          loadNext();
          return;
        }
        const s = document.createElement('script');
        s.src = scripts[loaded];
        s.onload = () => { loaded++; loadNext(); };
        s.onerror = () => reject(new Error('Failed to load ' + scripts[loaded]));
        document.head.appendChild(s);
      }
      loadNext();
    });
  }

  /* ---------- Complete the Look ---------- */
  const MATCH = {
    Tops: ['Bottoms', 'Shoes', 'Accessories', 'Outerwear'],
    Bottoms: ['Tops', 'Shoes', 'Accessories', 'Outerwear'],
    Dresses: ['Shoes', 'Accessories', 'Outerwear'],
    Outerwear: ['Tops', 'Bottoms', 'Shoes', 'Accessories'],
    Shoes: ['Bottoms', 'Tops', 'Accessories', 'Outerwear'],
    Accessories: ['Dresses', 'Tops', 'Bottoms', 'Shoes']
  };
  const NEUTRAL = /black|white|cream|navy|stone|sand|oat|charcoal|khaki|tan|brown|indigo|blue|olive/i;
  let picks = [];

  function buildLook() {
    const want = MATCH[p.category] || ['Tops', 'Bottoms', 'Shoes', 'Accessories'];
    const pool = products().filter(x => x.active !== false && x.id !== p.id && CMS.totalStock(x) > 0);
    const scored = want.map(cat => {
      const c = pool.filter(x => x.category === cat).map(x => {
        let s = 0, why = [];
        if (x.style === p.style) { s += 3; why.push(p.style + ' style'); }
        if (x.occasion === p.occasion) { s += 2; why.push(p.occasion); }
        if (NEUTRAL.test(x.colors[0].name) || NEUTRAL.test(S.color)) { s += 1; why.push('matching palette'); }
        return { x, s, why: why.length ? why.join(' · ') : 'Complementary style' };
      }).sort((a, b) => b.s - a.s || b.x.id - a.x.id);
      return c[0];
    }).filter(Boolean);

    picks = scored.slice(0, 4).map(({ x, why }) => {
      const avail = Object.keys(x.stock).filter(k => +x.stock[k] > 0);
      const mid = avail[Math.floor((avail.length - 1) / 2)] || Object.keys(x.stock)[0];
      const defaultColor = (x.colors.find(c => !(x.colorsOut || []).includes(c.name)) || x.colors[0]).name;
      return {
        p: x,
        on: true,
        color: defaultColor,
        size: avail.includes(S.size) ? S.size : mid,
        why
      };
    });
  }

  function drawLook() {
    const box = qs('#complete-look');
    if (!picks.length) { box.hidden = true; return; }
    box.hidden = false;
    const t0 = performance.now(), basePrice = price(p);
    box.innerHTML = `<span class="eyebrow">Complete the Look</span><h2>Style it with…</h2><p class="muted">Matching pieces chosen by category, style and colour to complete your outfit. Untick anything you don't want.</p>
      <div class="look-grid">
        <div class="look-item base on"><label class="pick"><input type="checkbox" id="lookBase" checked aria-label="Include ${esc(p.name)}"></label><a href="#main">${media(p, colorHex(S.color), 0, S.color)}</a><h4>${esc(p.name)}</h4><div class="small muted">This item · ${S.size ? 'Size ' + esc(S.size) : 'Select a size above'}</div><b>${money(basePrice)}</b></div>
        ${picks.map((k, i) => {
          const curHex = (k.p.colors.find(c => c.name === k.color) || k.p.colors[0]).hex;
          return `<div class="look-item ${k.on ? 'on' : ''}" data-i="${i}" data-req="UFR-56">
            <label class="pick"><input type="checkbox" data-pick="${i}" ${k.on ? 'checked' : ''} aria-label="Include ${esc(k.p.name)}"></label>
            <a href="product.html?id=${k.p.id}" aria-label="View ${esc(k.p.name)}">${media(k.p, curHex, 0, k.color)}</a>
            <span class="why">${esc(k.why || 'Goes well together')}</span><h4><a href="product.html?id=${k.p.id}">${esc(k.p.name)}</a></h4>
            <b>${money(price(k.p))}</b>
            <div class="grid-2" style="gap:8px"><select data-psize="${i}" aria-label="Size for ${esc(k.p.name)}">${Object.keys(k.p.stock).map(s => `<option ${+k.p.stock[s] <= 0 ? 'disabled' : ''} ${s === k.size ? 'selected' : ''}>${esc(s)}</option>`).join('')}</select>
            <select data-pcolor="${i}" aria-label="Colour for ${esc(k.p.name)}">${k.p.colors.map(c => `<option ${(k.p.colorsOut || []).includes(c.name) ? 'disabled' : ''} ${c.name === k.color ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
            <a class="small" href="product.html?id=${k.p.id}">View details →</a></div>`;
        }).join('')}
      </div>
      <div class="look-total" data-req="UFR-58"><div class="sum"><small>Combined price of selected items</small><span id="lookSum"></span></div><button class="btn primary" id="lookAdd" type="button" data-req="UFR-57">Add selected to cart</button></div>
      <div class="small muted" style="margin-top:10px">Suggestions ready in ${Math.round(performance.now() - t0)} ms · prices and availability are current.</div>`;
    sumLook();
  }

  const baseOn = () => { const b = qs('#lookBase'); return b ? b.checked : true; };
  function sumLook() { const t = (baseOn() ? price(p) : 0) + picks.filter(k => k.on).reduce((s, k) => s + price(k.p), 0); qs('#lookSum').textContent = money(t); }
  function refreshLook() { buildLook(); drawLook(); }

  qs('#complete-look').addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.pick !== undefined) {
      picks[+t.dataset.pick].on = t.checked;
      t.closest('.look-item').classList.toggle('on', t.checked);
      sumLook();
    } else if (t.id === 'lookBase') {
      t.closest('.look-item').classList.toggle('on', t.checked);
      sumLook();
    } else if (t.dataset.psize !== undefined) {
      picks[+t.dataset.psize].size = t.value;
    } else if (t.dataset.pcolor !== undefined) {
      const k = picks[+t.dataset.pcolor];
      k.color = t.value;
      const curHex = (k.p.colors.find(c => c.name === t.value) || k.p.colors[0]).hex;
      const mediaEl = qs(`[data-i="${t.dataset.pcolor}"] .media`);
      if (mediaEl) mediaEl.outerHTML = media(k.p, curHex, 0, k.color);
    }
  });

  qs('#complete-look').addEventListener('click', e => {
    if (!e.target.closest('#lookAdd')) return;
    const lines = [];
    if (baseOn()) {
      if (!S.size) {
        toast('Select a size for ' + p.name + ' first.', 'error');
        qs('.opt .chips').scrollIntoView({ behavior: 'smooth', block: 'center' });
        return;
      }
      lines.push({ pid: p.id, size: S.size, color: S.color, qty: S.qty });
    }
    picks.filter(k => k.on).forEach(k => lines.push({ pid: k.p.id, size: k.size, color: k.color, qty: 1 }));
    if (!lines.length) { toast('Select at least one item to add.', 'error'); return; }
    let ok = 0; const errs = [];
    lines.forEach(l => {
      const r = cart.add(l);
      if (r.ok) ok++;
      else errs.push(`${product(l.pid).name}: ${r.error}`);
    });
    if (ok) toast(`${ok} item${ok > 1 ? 's' : ''} added to your cart`, 'success');
    errs.forEach(x => toast(x, 'error', 5000));
  });

  draw(); buildLook(); drawLook();
  const sim = products().filter(x => x.active !== false && x.category === p.category && x.id !== p.id).slice(0, 4);
  if (sim.length) { qs('#similar').hidden = false; qs('#similarGrid').innerHTML = sim.map(productCard).join(''); }
  if (location.hash === '#size-finder' && !isFootwear) setTimeout(() => { const b = qs('#openFinder'); b && b.click(); }, 300);
  if (location.hash === '#complete-look') setTimeout(() => { const b = qs('#complete-look'); b && b.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 300);
  document.addEventListener('wishchange', e => { if (e.detail.pid === p.id) { const b = qs('.btn-wish'); b && b.classList.toggle('on', e.detail.on); } });
})();

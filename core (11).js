/* =====================================================================
   THREAD – core front-end library
   Storage, auth, cart, wishlist, orders, UI helpers.
   Everything is saved in localStorage so the demo works without a database.
   Backend teammates: replace the `store` calls with fetch() to your PHP API.
   ===================================================================== */
(function () {
  'use strict';
  const SEED = window.CMS_SEED;
  const KEY = { products: 'cms_products', users: 'cms_users', orders: 'cms_orders', cart: 'cms_cart',
    session: 'cms_session', charts: 'cms_charts', promo: 'cms_promo', seeded: 'cms_seeded_v1', req: 'cms_showreq',
    fail: 'cms_loginfail', wish: 'cms_wish_', resets: 'cms_resets' };
  const MAX_QTY = 10;
  const STATUSES = ['Pending', 'Processing', 'Shipped', 'Out for delivery', 'Delivered'];
  const PROMOS = {
    WELCOME10: { pct: 10, min: 0, label: '10% off your order' },
    THREAD20: { pct: 20, min: 1000, label: '20% off orders over 1,000' }
  };

  /* ---------- tiny helpers ---------- */
  const qs = (s, r = document) => r.querySelector(s);
  const qsa = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = n => { n = Math.round((+n || 0) * 100) / 100; return SEED.currency + ' ' + n.toLocaleString('en-US', { maximumFractionDigits: 2 }); };
  const fmtDate = iso => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
  const slug = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const clone = o => JSON.parse(JSON.stringify(o));
  const base = document.body.dataset.base || '';

  /* ---------- storage (with in-memory fallback, NFR-22) ---------- */
  const mem = {};
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); if (v !== null) return JSON.parse(v); } catch (e) { /* fall through */ } return k in mem ? mem[k] : d; },
    set(k, v) { mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { toast('Could not save – browser storage is full or blocked.', 'error'); return false; } },
    del(k) { delete mem[k]; try { localStorage.removeItem(k); } catch (e) { /* ignore */ } }
  };

  /* ---------- toast + modal ---------- */
  function toast(msg, type = 'info', ms = 3600) {
    const box = qs('#toasts'); if (!box) return;
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.innerHTML = `<span class="t-ico">${type === 'success' ? '✓' : type === 'error' ? '!' : 'i'}</span><span>${esc(msg)}</span>`;
    box.appendChild(t);
    setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 300); }, ms);
  }

  function openModal(html, opts = {}) {
    const prev = document.activeElement;
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    wrap.innerHTML = `<div class="modal ${opts.wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(opts.title || 'Dialog')}">
      <button class="modal-x" aria-label="Close" type="button">×</button>${html}</div>`;
    document.body.appendChild(wrap);
    document.body.classList.add('no-scroll');
    const close = () => { wrap.remove(); if (!qs('.modal-wrap')) document.body.classList.remove('no-scroll'); document.removeEventListener('keydown', onKey); if (prev && prev.focus) prev.focus(); opts.onClose && opts.onClose(); };
    const onKey = e => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('mousedown', e => { if (e.target === wrap) close(); });
    qs('.modal-x', wrap).addEventListener('click', close);
    const first = qs('input,select,textarea,button:not(.modal-x)', wrap); first && first.focus();
    return { el: wrap, close };
  }

  function confirmDialog(message, okLabel = 'Confirm', danger = false) {
    return new Promise(res => {
      const m = openModal(`<h3>Are you sure?</h3><p>${esc(message)}</p>
        <div class="row end gap"><button class="btn ghost" data-no type="button">Cancel</button>
        <button class="btn ${danger ? 'danger' : 'primary'}" data-yes type="button">${esc(okLabel)}</button></div>`, { title: 'Confirm', onClose: () => res(false) });
      qs('[data-no]', m.el).onclick = () => { m.close(); };
      qs('[data-yes]', m.el).onclick = () => { res(true); m.el.remove(); document.body.classList.remove('no-scroll'); };
    });
  }

  /* ---------- hashing (passwords are never stored as plain text, NFR-08) ---------- */
  function sha256Fallback(ascii) {
    const rr = (v, a) => (v >>> a) | (v << (32 - a));
    const K = [], H = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
    let p = 0, c = {};
    for (let n = 2; p < 64; n++) { if (!c[n]) { for (let i = 0; i < 313; i += n) c[i] = n; K[p] = (Math.pow(n, 1 / 3) * 4294967296) | 0; p++; } }
    const bytes = unescape(encodeURIComponent(ascii)); const w = []; let l = bytes.length * 8;
    for (let i = 0; i < bytes.length; i++) w[i >> 2] |= bytes.charCodeAt(i) << (24 - (i % 4) * 8);
    w[l >> 5] |= 0x80 << (24 - l % 32); w[(((l + 64) >> 9) << 4) + 15] = l;
    for (let j = 0; j < w.length; j += 16) {
      const W = w.slice(j, j + 16), h = H.slice();
      for (let i = 0; i < 64; i++) {
        if (i >= 16) { const w15 = W[i - 15], w2 = W[i - 2]; W[i] = (W[i - 16] + (rr(w15, 7) ^ rr(w15, 18) ^ (w15 >>> 3)) + W[i - 7] + (rr(w2, 17) ^ rr(w2, 19) ^ (w2 >>> 10))) | 0; }
        const [a, b, cc, d, e, f, g, hh] = h;
        const t1 = hh + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + W[i];
        const t2 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & cc) ^ (b & cc));
        h.splice(0, 8, (t1 + t2) | 0, a, b, cc, (d + t1) | 0, e, f, g);
      }
      for (let i = 0; i < 8; i++) H[i] = (H[i] + h[i]) | 0;
    }
    return H.map(v => ('00000000' + (v >>> 0).toString(16)).slice(-8)).join('');
  }
  async function sha256(str) {
    try {
      if (window.crypto && crypto.subtle) {
        const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
        return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (e) { /* use fallback */ }
    return sha256Fallback(str);
  }
  const pwHash = (email, pw) => sha256(email.trim().toLowerCase() + ':' + pw);

  /* ---------- validation ---------- */
  const validate = {
    email: v => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(v).trim()),
    phone: v => /^01[0125]\d{8}$/.test(String(v).replace(/\s|-/g, '')),
    name: v => String(v).trim().length >= 2,
    password(pw) {
      const issues = [];
      if (pw.length < 8) issues.push('at least 8 characters');
      if (!/[A-Za-z]/.test(pw)) issues.push('a letter');
      if (!/\d/.test(pw)) issues.push('a number');
      return issues;
    },
    strength(pw) {
      let s = 0; if (pw.length >= 8) s++; if (pw.length >= 12) s++; if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) s++; if (/\d/.test(pw)) s++; if (/[^A-Za-z0-9]/.test(pw)) s++;
      return Math.min(4, Math.max(pw ? 1 : 0, s - (pw.length < 8 ? 1 : 0)));
    }
  };

  /* ---------- colour + artwork (product "photos" drawn in SVG) ---------- */
  function shade(hex, amt) {
    const n = parseInt(hex.replace('#', ''), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
    const t = amt < 0 ? 0 : 255, a = Math.abs(amt);
    r = Math.round((t - r) * a + r); g = Math.round((t - g) * a + g); b = Math.round((t - b) * a + b);
    return '#' + ((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1);
  }
  const SHAPES = {
    tee: (c, d) => `<path d="M62 38 84 28Q100 46 116 28L138 38 172 78 146 98 138 86V208H62V86L54 98 28 78Z" fill="${c}"/><path d="M84 28Q100 46 116 28" fill="none" stroke="${d}" stroke-width="5"/><path d="M62 86V208M138 86V208" stroke="${d}" stroke-opacity=".18" stroke-width="3"/>`,
    shirt: (c, d) => `<path d="M60 36 84 26 100 50 116 26 140 36 176 96 150 110 140 92V210H60V92L50 110 24 96Z" fill="${c}"/><path d="M84 26 100 50 90 62 72 38ZM116 26 100 50 110 62 128 38Z" fill="${shade(c, .35)}" stroke="${d}" stroke-width="1.5"/><path d="M100 50V210" stroke="${d}" stroke-width="2"/><g fill="${d}"><circle cx="100" cy="86" r="2.6"/><circle cx="100" cy="116" r="2.6"/><circle cx="100" cy="146" r="2.6"/><circle cx="100" cy="176" r="2.6"/></g>`,
    hoodie: (c, d) => `<path d="M58 54 84 42Q100 58 116 42L142 54 182 156 154 166 142 124V210H58V124L46 166 18 156Z" fill="${c}"/><path d="M74 46Q100-6 126 46Q100 70 74 46Z" fill="${shade(c, -.14)}"/><path d="M90 62V92M110 62V92" stroke="${shade(c, .5)}" stroke-width="3" stroke-linecap="round"/><path d="M70 162H130L136 192H64Z" fill="${shade(c, -.1)}" stroke="${d}" stroke-opacity=".35" stroke-width="2"/>`,
    jacket: (c, d) => `<path d="M58 40 82 28 100 46 118 28 142 40 184 170 156 180 142 120V212H58V120L44 180 16 170Z" fill="${c}"/><path d="M82 28 100 46 100 212M118 28 100 46" stroke="${d}" stroke-width="2.4" fill="none"/><path d="M82 28 100 70 92 74 70 40ZM118 28 100 70 108 74 130 40Z" fill="${shade(c, -.16)}"/><path d="M66 150H90M110 150H134" stroke="${d}" stroke-opacity=".45" stroke-width="3" stroke-linecap="round"/><path d="M58 196H142" stroke="${d}" stroke-opacity=".25" stroke-width="8"/>`,
    jeans: (c, d) => `<path d="M60 24H140L152 216H108L100 98 92 216H48Z" fill="${c}"/><path d="M60 24H140V42H60Z" fill="${shade(c, -.18)}"/><path d="M100 42V98" stroke="${d}" stroke-opacity=".5" stroke-width="2"/><path d="M66 44Q76 64 90 62M134 44Q124 64 110 62" stroke="${shade(c, .45)}" stroke-width="2" fill="none"/><path d="M54 200H96M104 200H146" stroke="${shade(c, .3)}" stroke-width="2" stroke-dasharray="3 3"/>`,
    trousers: (c, d) => `<path d="M62 24H138L146 216H106L100 104 94 216H54Z" fill="${c}"/><path d="M62 24H138V40H62Z" fill="${shade(c, -.18)}"/><path d="M82 42V200M118 42V200" stroke="${d}" stroke-opacity=".16" stroke-width="2"/><path d="M100 40V104" stroke="${d}" stroke-opacity=".4" stroke-width="2"/>`,
    skirt: (c, d) => `<path d="M66 50H134L170 208H30Z" fill="${c}"/><path d="M66 50H134V66H66Z" fill="${shade(c, -.18)}"/><path d="M82 66 62 208M96 66 90 208M110 66 114 208M124 66 140 208" stroke="${d}" stroke-opacity=".2" stroke-width="2"/>`,
    dress: (c, d) => `<path d="M78 26H90Q100 44 110 26H122L130 84 156 214H44L70 84Z" fill="${c}"/><path d="M70 84H130L128 98H72Z" fill="${shade(c, -.16)}"/><path d="M90 26 100 44 110 26" fill="none" stroke="${d}" stroke-opacity=".5" stroke-width="3"/><path d="M84 104 66 212M100 104V212M116 104 134 212" stroke="${d}" stroke-opacity=".15" stroke-width="2"/>`,
    sneakers: (c, d) => `<path d="M16 152Q16 118 48 112L72 128Q100 140 130 118L178 136Q194 142 194 166V176H16Z" fill="${c}"/><path d="M14 168H196V186Q196 192 190 192H20Q14 192 14 186Z" fill="${shade(c, c === '#f4f1ea' ? -.1 : .82)}"/><path d="M16 152Q20 140 40 138L58 150Q42 158 16 152Z" fill="${shade(c, -.12)}"/><path d="M88 128l10-8M100 134l10-8M112 130l10-8" stroke="${shade(c, .55)}" stroke-width="3" stroke-linecap="round"/>`,
    bag: (c, d) => `<path d="M68 96V72Q68 40 100 40T132 72V96" fill="none" stroke="${d}" stroke-width="7" stroke-linecap="round"/><path d="M42 92H158L170 206H30Z" fill="${c}"/><path d="M42 92H158L152 128H48Z" fill="${shade(c, -.14)}"/><circle cx="100" cy="128" r="7" fill="${shade(c, .55)}"/>`
  };
  const PLACEHOLDER_IMG = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 200 240' fill='none'%3E%3Crect width='200' height='240' fill='%23F2EFEA'/%3E%3Cpath d='M70 105a30 30 0 1 0 60 0 30 30 0 0 0-60 0Zm-20 80c0-26 22-42 50-42s50 16 50 42H50Z' fill='%23DCD7CE'/%3E%3Ctext x='100' y='212' text-anchor='middle' fill='%236E6A64' font-family='system-ui,sans-serif' font-size='11' font-weight='600'%3ENo image available%3C/text%3E%3C/svg%3E";

  const DEFAULT_CATEGORY_WALLPAPERS = {
    tops: 'https://images.unsplash.com/photo-1521572267360-ee0c2909d518?w=800&auto=format&fit=crop&q=80',
    bottoms: 'https://images.unsplash.com/photo-1541099649105-f69ad21f3246?w=800&auto=format&fit=crop&q=80',
    dresses: 'https://images.unsplash.com/photo-1496747611176-843222e1e57c?w=800&auto=format&fit=crop&q=80',
    outerwear: 'https://images.unsplash.com/photo-1544441893-675973e31985?w=800&auto=format&fit=crop&q=80',
    shoes: 'https://images.unsplash.com/photo-1525966222134-fcfa99b8ae77?w=800&auto=format&fit=crop&q=80',
    accessories: 'https://images.unsplash.com/photo-1548036328-c9fa89d128fa?w=800&auto=format&fit=crop&q=80'
  };
  const getCommittedWallpapers = () => (typeof window !== 'undefined' && window.CATEGORY_WALLPAPERS) || DEFAULT_CATEGORY_WALLPAPERS;
  const getCategoryWallpapers = () => store.get('categoryWallpapers', {}) || {};
  const getCategoryWallpaper = catName => {
    const slugKey = String(catName || '').toLowerCase().trim();
    const local = getCategoryWallpapers();
    if (local && local[slugKey]) return local[slugKey];
    const committed = getCommittedWallpapers();
    if (committed && committed[slugKey]) return committed[slugKey];
    return DEFAULT_CATEGORY_WALLPAPERS[slugKey] || PLACEHOLDER_IMG;
  };
  const saveCategoryWallpapers = map => store.set('categoryWallpapers', map);

  const fetchFirestoreCategoryWallpapers = async () => {
    if (!window.threadDb) return null;
    try {
      const snap = await window.threadDb.collection('siteSettings').doc('categoryWallpapers').get();
      if (snap.exists) {
        const data = snap.data();
        if (data && typeof data === 'object') {
          saveCategoryWallpapers(data);
          return data;
        }
      }
    } catch (err) {
      console.warn('[Firebase] Firestore read failed, falling back to local cache/defaults:', err);
    }
    return null;
  };

  const saveFirestoreCategoryWallpapers = async map => {
    saveCategoryWallpapers(map);
    if (!window.threadDb) {
      throw new Error('Firebase Firestore is not initialized or configured. Please add your credentials to js/firebase-config.js.');
    }
    await window.threadDb.collection('siteSettings').doc('categoryWallpapers').set(map, { merge: true });
    return map;
  };

  /**
   * Shared product search filter.
   * Matches ONLY the product NAME (product.name).
   * Nothing else: no colors, no category, no description, no tags, no IDs, no image URLs.
   * Case-insensitive, trims extra spaces.
   * Matching rule: splits product.name into words; every query word must match
   * the START of at least one word in product.name (AND logic).
   */
  function matchProductSearch(p, query) {
    if (!p || !p.name) return false;
    const q = String(query || '').trim().toLowerCase();
    if (!q) return true;

    const terms = q.split(/\s+/).filter(Boolean);
    if (!terms.length) return true;

    const words = String(p.name).toLowerCase().split(/[^a-z0-9]+/i).filter(Boolean);
    return terms.every(term => words.some(w => w.startsWith(term)));
  }
  const searchProducts = (list, query) => (Array.isArray(list) ? list : []).filter(p => matchProductSearch(p, query));

  function art(type, hex, label) {
    const c = hex || '#cfc7b8', d = shade(c, -.45), fn = SHAPES[type] || SHAPES.tee;
    return `<svg class="art" viewBox="0 0 200 240" role="img" aria-label="${esc(label || type)}"><ellipse cx="100" cy="222" rx="62" ry="8" fill="#000" opacity=".08"/>${fn(c, d)}</svg>`;
  }

  function getProductColorImage(p, colorName, hex) {
    if (!p || !p.colors) return null;
    let col = null;
    if (colorName) col = p.colors.find(c => c.name && c.name.toLowerCase() === String(colorName).toLowerCase());
    if (!col && hex) col = p.colors.find(c => c.hex && c.hex.toLowerCase() === String(hex).toLowerCase());
    if (col && col.image && String(col.image).trim()) {
      return String(col.image).trim();
    }
    return null;
  }

  /** Product picture: color-specific image if present, then product image(s), or drawn SVG artwork/placeholder. */
  function media(p, hex, view = 0, colorName = null) {
    if (!p) return `<div class="media"><img src="${PLACEHOLDER_IMG}" alt="Product" class="broken-img"></div>`;
    const tints = ['#f1ebe0', '#e7ddcc', '#ece5da'];
    const tile = shade(hex || '#cfc7b8', .86);

    // 1) Color-specific image URL
    const colImg = getProductColorImage(p, colorName, hex);
    if (colImg) {
      return `<div class="media" style="--tile:${tints[0]}"><img src="${esc(colImg)}" alt="${esc(p.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}';this.classList.add('broken-img');"></div>`;
    }

    // 2) Product main / gallery image URL
    if (p.images && p.images.length) {
      const validImages = p.images.filter(Boolean);
      if (validImages.length) {
        const src = validImages[Math.min(view, validImages.length - 1)];
        return `<div class="media" style="--tile:${tints[0]}"><img src="${esc(src)}" alt="${esc(p.name)}" loading="lazy" onerror="this.onerror=null;this.src='${PLACEHOLDER_IMG}';this.classList.add('broken-img');"></div>`;
      }
    }

    // 3) Fallback: drawn SVG garment artwork or placeholder
    if (!p.type) {
      return `<div class="media" style="--tile:${tints[0]}"><img src="${PLACEHOLDER_IMG}" alt="${esc(p.name || 'Product')}" class="broken-img"></div>`;
    }
    return `<div class="media v${view}" style="--tile:${view ? tints[view] : tile}">${art(p.type, hex, p.name)}</div>`;
  }

  /* ---------- seed data ---------- */
  function seedOrders() {
    const P = id => SEED.products.find(p => p.id === id);
    const it = (pid, size, ci, qty) => { const p = P(pid); return { pid, name: p.name, type: p.type, size, color: p.colors[ci].name, colorHex: p.colors[ci].hex, qty, price: p.salePrice || p.price }; };
    const mk = (id, uid, date, items, status, extra = {}) => {
      const subtotal = items.reduce((s, i) => s + i.price * i.qty, 0), shipping = subtotal >= SEED.freeShip ? 0 : SEED.shipFee;
      const flow = STATUSES.slice(0, STATUSES.indexOf(status) + 1), d0 = new Date(date);
      const history = flow.map((s, i) => ({ status: s, at: new Date(d0.getTime() + i * 86400000).toISOString(), note: i === 0 ? 'Order placed' : '' }));
      const u = SEED.users.find(x => x.id === uid);
      return Object.assign({ id, uid, email: u.email, date: d0.toISOString(), items, subtotal, discount: 0, promo: '', shipping, total: subtotal + shipping,
        payment: 'Cash on delivery', address: u.addresses[0] || { name: u.name, phone: u.phone, line: '—', city: '—' }, status, history, carrier: '', trackingNo: '' }, extra);
    };
    return [
      mk(1001, 1, '2026-09-20T10:15:00', [it(1, 'M', 0, 2), it(6, 'M', 0, 1)], 'Delivered', { carrier: 'Bosta', trackingNo: 'BST-4471920' }),
      mk(1002, 1, '2026-10-14T13:40:00', [it(2, 'S', 0, 1), it(11, '41', 0, 1)], 'Shipped', { carrier: 'Aramex', trackingNo: 'ARX-90318842', payment: 'Card ending 4242' }),
      mk(1003, 3, '2026-10-15T09:05:00', [it(3, 'L', 1, 1)], 'Processing'),
      mk(1004, 4, '2026-10-17T18:22:00', [it(9, 'M', 0, 1), it(13, 'One Size', 0, 1)], 'Pending', { payment: 'InstaPay' }),
      mk(1005, 3, '2026-09-02T11:10:00', [it(4, 'L', 0, 1), it(7, 'L', 0, 1)], 'Delivered', { carrier: 'Bosta', trackingNo: 'BST-3320017' })
    ];
  }
  function ensureSeed() {
    if (store.get(KEY.seeded)) return;
    store.set(KEY.products, clone(SEED.products));
    store.set(KEY.users, clone(SEED.users));
    store.set(KEY.charts, clone(SEED.sizeCharts));
    store.set(KEY.orders, seedOrders());
    store.set(KEY.seeded, 1);
  }
  function resetDemo() {
    Object.keys(localStorage).filter(k => k.startsWith('cms_')).forEach(k => localStorage.removeItem(k));
    Object.keys(mem).forEach(k => delete mem[k]);
    location.reload();
  }
  ensureSeed();

  /* ---------- products ---------- */
  const products = () => store.get(KEY.products, []);
  const saveProducts = a => store.set(KEY.products, a);
  const product = id => products().find(p => p.id === +id);
  const price = p => (p.salePrice && p.salePrice < p.price) ? p.salePrice : p.price;
  const totalStock = p => Object.values(p.stock || {}).reduce((a, b) => a + (+b || 0), 0);
  function stockInfo(p) {
    const t = totalStock(p);
    if (t <= 0) return { total: t, label: 'Sold out', cls: 'out' };
    if (t <= 8) return { total: t, label: 'Low stock – only ' + t + ' left', cls: 'low' };
    return { total: t, label: 'In stock', cls: 'ok' };
  }
  const charts = () => store.get(KEY.charts, SEED.sizeCharts);
  const saveCharts = c => store.set(KEY.charts, c);

  /* ---------- users / auth ---------- */
  const users = () => store.get(KEY.users, []);
  const saveUsers = a => store.set(KEY.users, a);
  function sessionState() {
    const s = store.get(KEY.session, null);
    if (!s) return { state: 'none' };
    if (Date.now() > s.exp) return { state: 'expired' };
    return { state: 'valid', s };
  }
  function currentUser() {
    const st = sessionState(); if (st.state !== 'valid') return null;
    const u = users().find(x => x.id === st.s.uid);
    if (!u || u.status === 'restricted') { store.del(KEY.session); return null; }
    return u;
  }
  function touchSession() {
    const st = sessionState(); if (st.state !== 'valid') return;
    st.s.exp = Date.now() + SEED.sessionMin * 60000; store.set(KEY.session, st.s);
  }
  function startSession(u) { store.set(KEY.session, { uid: u.id, role: u.role, exp: Date.now() + SEED.sessionMin * 60000 }); }
  async function login(email, pw) {
    const f = store.get(KEY.fail, { n: 0, until: 0 });
    if (Date.now() < f.until) return { ok: false, error: `Too many failed attempts. Try again in ${Math.ceil((f.until - Date.now()) / 1000)} seconds.` };
    const u = users().find(x => x.email.toLowerCase() === email.trim().toLowerCase());
    const h = await pwHash(email, pw);
    if (!u || u.hash !== h) {
      f.n++; if (f.n >= 5) { f.until = Date.now() + 30000; f.n = 0; } store.set(KEY.fail, f);
      return { ok: false, error: 'Incorrect email or password. Please check your details and try again.' };
    }
    if (u.status === 'restricted') return { ok: false, error: 'This account has been restricted. Please contact support.' };
    store.del(KEY.fail); startSession(u); return { ok: true, user: u };
  }
  function logout() { store.del(KEY.session); }
  async function register(d) {
    const list = users();
    if (list.some(u => u.email.toLowerCase() === d.email.trim().toLowerCase())) return { ok: false, field: 'email', error: 'An account with this email already exists.' };
    const u = { id: Math.max(0, ...list.map(x => x.id)) + 1, name: d.name.trim(), email: d.email.trim().toLowerCase(), phone: d.phone.replace(/\s|-/g, ''),
      role: 'customer', status: 'active', joined: new Date().toISOString().slice(0, 10), hash: await pwHash(d.email, d.password), addresses: [] };
    list.push(u); saveUsers(list); startSession(u); return { ok: true, user: u };
  }
  function updateUser(id, patch) { const l = users(); const i = l.findIndex(u => u.id === id); if (i < 0) return null; Object.assign(l[i], patch); saveUsers(l); return l[i]; }

  /* ---------- password reset (token-based, 30 min expiry, single-use) ---------- */
  const resets = () => store.get(KEY.resets, []);
  const saveResets = a => store.set(KEY.resets, a);

  async function requestPasswordReset(email) {
    email = String(email || '').trim().toLowerCase();
    if (!validate.email(email)) return { ok: false, error: 'That email address doesn’t look right.' };
    const neutralMsg = "If this email is registered, you'll receive a reset link.";
    const u = users().find(x => x.email.toLowerCase() === email);
    if (!u) {
      return { ok: true, message: neutralMsg };
    }
    const arr = new Uint8Array(16);
    if (window.crypto && window.crypto.getRandomValues) {
      window.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < 16; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    const token = Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
    const item = { token, email, exp: Date.now() + 30 * 60 * 1000, used: false, createdAt: new Date().toISOString() };
    const list = resets().filter(r => Date.now() < r.exp && !r.used);
    list.push(item);
    saveResets(list);

    const baseUrl = location.href.replace(/[^/]*$/, '');
    const resetUrl = baseUrl + 'reset-password.html?token=' + token;

    console.group('%c[Password Recovery] Simulated Reset Email', 'color:#A9825A;font-weight:bold;font-size:12px');
    console.log('To:', email);
    console.log('Reset Link:', resetUrl);
    console.log('Expires in: 30 minutes (single-use)');
    console.warn('TODO: Plug in a real email provider (e.g. SendGrid, Postmark, AWS SES, Resend) to deliver this link to the customer.');
    console.groupEnd();

    try {
      fetch(baseUrl + 'api/log-reset', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'PASSWORD_RESET', email, resetUrl, expiresInMinutes: 30, todo: 'Plug in a real email provider' })
      }).catch(() => {});
    } catch (e) {}

    return { ok: true, message: neutralMsg, resetUrl, token };
  }

  function verifyResetToken(token) {
    if (!token) return { ok: false, error: 'Missing or empty reset token.' };
    const r = resets().find(x => x.token === token);
    if (!r) return { ok: false, error: 'This password reset link is invalid or unknown.' };
    if (r.used) return { ok: false, error: 'This password reset link has already been used.' };
    if (Date.now() > r.exp) return { ok: false, error: 'This password reset link has expired (links are valid for 30 minutes).' };
    return { ok: true, reset: r };
  }

  async function completePasswordReset(token, newPw) {
    const v = verifyResetToken(token);
    if (!v.ok) return v;
    const issues = validate.password(newPw);
    if (issues.length) return { ok: false, error: 'Password needs ' + issues.join(', ') + '.' };
    const uList = users();
    const u = uList.find(x => x.email.toLowerCase() === v.reset.email);
    if (!u) return { ok: false, error: 'Account not found.' };

    u.hash = await pwHash(u.email, newPw);
    saveUsers(uList);

    const rList = resets();
    const r = rList.find(x => x.token === token);
    if (r) {
      r.used = true;
      saveResets(rList);
    }
    return { ok: true, message: 'Password reset successfully.' };
  }
  function loginUrl(reason) {
    const here = location.pathname.split('/').pop() + location.search;
    return base + 'login.html?next=' + encodeURIComponent((base ? 'admin/' : '') + here).replace('admin%2F', 'admin/') + (reason ? '&reason=' + reason : '');
  }
  function guard() {
    const need = document.body.dataset.require; if (!need) return true;
    const st = sessionState(), u = currentUser();
    if (!u) { location.replace(loginUrl(st.state === 'expired' ? 'expired' : 'login')); return false; }
    if (need === 'admin' && u.role !== 'admin') { location.replace(base + 'login.html?reason=admin'); return false; }
    document.body.classList.add('authed'); return true;
  }

  /* ---------- cart ---------- */
  const cartItems = () => store.get(KEY.cart, []);
  function saveCart(a) { store.set(KEY.cart, a); updateBadge(); }
  /** Validate one cart line against the current catalogue (SFR-07, SFR-08, NFR-28). */
  function validateLine(l) {
    const p = product(l.pid);
    if (!p || p.active === false) return { ok: false, error: 'This product is no longer available.' };
    if (!(l.size in p.stock)) return { ok: false, error: 'Please choose a valid size.' };
    if (!p.colors.some(c => c.name === l.color)) return { ok: false, error: 'Please choose a valid colour.' };
    if ((p.colorsOut || []).includes(l.color)) return { ok: false, error: l.color + ' is currently unavailable.' };
    const stock = +p.stock[l.size] || 0, max = Math.min(MAX_QTY, stock);
    if (stock <= 0) return { ok: false, error: 'Size ' + l.size + ' is sold out.', max: 0 };
    if (!Number.isInteger(+l.qty) || +l.qty < 1) return { ok: false, error: 'Quantity must be at least 1.', max };
    if (+l.qty > max) return { ok: false, error: max === stock ? `Only ${stock} left in size ${l.size}.` : `You can order up to ${MAX_QTY} per item.`, max };
    return { ok: true, max, product: p };
  }
  function cartAdd(l) {
    l = { pid: +l.pid, size: String(l.size || ''), color: l.color || '', qty: +l.qty || 1 };
    const items = cartItems(), i = items.findIndex(x => x.pid === l.pid && x.size === l.size && x.color === l.color);
    const merged = Object.assign({}, l, { qty: l.qty + (i >= 0 ? items[i].qty : 0) });
    const v = validateLine(merged);
    if (!v.ok) return v;
    if (i >= 0) items[i].qty = merged.qty; else items.push(l);
    saveCart(items); return { ok: true };
  }
  const cartSetQty = (idx, q) => { const a = cartItems(); if (!a[idx]) return; a[idx].qty = Math.max(1, +q || 1); saveCart(a); };
  const cartRemove = idx => { const a = cartItems(); a.splice(idx, 1); saveCart(a); };
  const cartClear = () => saveCart([]);
  const cartCount = () => cartItems().reduce((s, i) => s + i.qty, 0);
  function updateBadge() { const b = qs('#cartCount'); if (!b) return; const n = cartCount(); b.textContent = n; b.hidden = n === 0; }

  const promo = {
    get: () => store.get(KEY.promo, ''),
    clear: () => store.del(KEY.promo),
    apply(code, subtotal) {
      code = String(code || '').trim().toUpperCase(); const pr = PROMOS[code];
      if (!pr) return { ok: false, error: 'That promo code is not valid.' };
      if (subtotal < pr.min) return { ok: false, error: `This code needs a ${money(pr.min)} minimum order.` };
      store.set(KEY.promo, code); return { ok: true, label: pr.label };
    }
  };
  /** Totals use CURRENT catalogue prices (SFR-18, SFR-22, NFR-26). */
  function totals(items = cartItems()) {
    const lines = items.map((l, idx) => { const p = product(l.pid), v = validateLine(l); return { idx, l, p, v, unit: p ? price(p) : 0, total: p ? price(p) * l.qty : 0 }; });
    const subtotal = lines.reduce((s, x) => s + x.total, 0);
    const code = promo.get(), pr = PROMOS[code];
    const discount = pr && subtotal >= pr.min ? Math.round(subtotal * pr.pct) / 100 : 0;
    const after = subtotal - discount;
    const shipping = lines.length === 0 ? 0 : (after >= SEED.freeShip ? 0 : SEED.shipFee);
    return { lines, subtotal, discount, code: discount ? code : '', shipping, total: after + shipping, valid: lines.length > 0 && lines.every(x => x.v.ok) };
  }

  /* ---------- wishlist ---------- */
  const wishKey = () => { const u = currentUser(); return u ? KEY.wish + u.id : null; };
  const wish = {
    ids() { const k = wishKey(); return k ? store.get(k, []) : []; },
    has(pid) { return wish.ids().includes(+pid); },
    toggle(pid) {
      const k = wishKey(); if (!k) return null;
      let a = store.get(k, []); pid = +pid;
      a = a.includes(pid) ? a.filter(x => x !== pid) : a.concat(pid);
      store.set(k, a); return a.includes(pid);
    }
  };

  /* ---------- orders ---------- */
  const ordersAll = () => store.get(KEY.orders, []);
  const saveOrders = a => store.set(KEY.orders, a);
  const ordersMine = uid => ordersAll().filter(o => o.uid === uid).sort((a, b) => b.id - a.id);
  const orderGet = id => ordersAll().find(o => o.id === +id);
  function nextStatuses(s) {
    const i = STATUSES.indexOf(s); if (i < 0 || i >= STATUSES.length - 1) return [];
    return [STATUSES[i + 1]].concat(i <= 1 ? ['Cancelled'] : []);
  }
  function orderCreate(u, d) {
    const t = totals(d.items), all = ordersAll(), id = Math.max(1000, ...all.map(o => o.id)) + 1;
    const items = t.lines.map(x => ({ pid: x.l.pid, name: x.p.name, type: x.p.type, size: x.l.size, color: x.l.color,
      colorHex: (x.p.colors.find(c => c.name === x.l.color) || {}).hex, qty: x.l.qty, price: x.unit }));
    const now = new Date().toISOString();
    const o = { id, uid: u.id, email: u.email, date: now, items, subtotal: t.subtotal, discount: t.discount, promo: t.code, shipping: t.shipping, total: t.total,
      payment: d.payment, address: d.address, status: 'Pending', history: [{ status: 'Pending', at: now, note: 'Order placed' }], carrier: '', trackingNo: '' };
    all.push(o); saveOrders(all);
    const ps = products(); items.forEach(i => { const p = ps.find(x => x.id === i.pid); if (p) p.stock[i.size] = Math.max(0, (+p.stock[i.size] || 0) - i.qty); });
    saveProducts(ps); return o;
  }
  function orderSetStatus(id, status, extra = {}) {
    const all = ordersAll(), o = all.find(x => x.id === +id); if (!o) return { ok: false, error: 'Order not found.' };
    if (!nextStatuses(o.status).includes(status)) return { ok: false, error: `An order that is “${o.status}” cannot move to “${status}”.` };
    o.status = status; Object.assign(o, extra);
    o.history.push({ status, at: new Date().toISOString(), note: extra.note || '' });
    if (status === 'Cancelled') { const ps = products(); o.items.forEach(i => { const p = ps.find(x => x.id === i.pid); if (p && i.size in p.stock) p.stock[i.size] += i.qty; }); saveProducts(ps); }
    saveOrders(all); return { ok: true, order: o };
  }
  const pill = s => `<span class="pill s-${slug(s)}">${esc(s)}</span>`;

  /* ---------- product card (shop, home, wishlist) ---------- */
  const heart = '<svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"><path d="M12 20.5s-7.5-4.6-9.2-9.4C1.6 7.6 3.8 4.5 7 4.5c2 0 3.4 1 5 3 1.6-2 3-3 5-3 3.2 0 5.4 3.1 4.2 6.6-1.7 4.8-9.2 9.4-9.2 9.4Z"/></svg>';
  function productCard(p) {
    const s = stockInfo(p), on = wish.has(p.id), sale = p.salePrice && p.salePrice < p.price;
    const defaultColor = (p.colors.find(c => !(p.colorsOut || []).includes(c.name)) || p.colors[0]);
    const firstHex = defaultColor.hex;
    const firstName = defaultColor.name;
    return `<article class="pcard ${s.cls === 'out' ? 'is-out' : ''}" data-id="${p.id}">
      <a class="pmedia" href="${base}product.html?id=${p.id}&color=${encodeURIComponent(firstName.toLowerCase())}" aria-label="${esc(p.name)}">${media(p, firstHex, 0, firstName)}
        ${sale ? `<span class="tag sale">−${Math.round((1 - p.salePrice / p.price) * 100)}%</span>` : (Date.now() - new Date(p.added) < 30 * 864e5 ? '<span class="tag new">New</span>' : '')}
        ${s.cls === 'out' ? '<span class="tag out">Sold out</span>' : ''}</a>
      <button class="wish ${on ? 'on' : ''}" data-wish="${p.id}" aria-pressed="${on}" aria-label="${on ? 'Remove from' : 'Add to'} wishlist">${heart}</button>
      <div class="pbody"><span class="pcat">${esc(p.category)}</span>
        <h3><a href="${base}product.html?id=${p.id}&color=${encodeURIComponent(firstName.toLowerCase())}">${esc(p.name)}</a></h3>
        <div class="pprice">${sale ? `<s>${money(p.price)}</s> <b>${money(p.salePrice)}</b>` : `<b>${money(p.price)}</b>`}</div>
        <div class="card-swatches" aria-label="Colours">
          <div class="dots">${p.colors.map(c => `<button type="button" class="card-swatch ${c.name === firstName ? 'on' : ''}" data-card-pid="${p.id}" data-color="${esc(c.name)}" data-hex="${esc(c.hex)}" style="background:${esc(c.hex)}" title="${esc(c.name)}" aria-label="${esc(c.name)}"></button>`).join('')}</div>
          <span class="card-color-name small muted">${esc(firstName)}</span>
        </div>
      </div>
    </article>`;
  }

  function updateCardSwatch(sw) {
    if (!sw) return;
    const pid = +sw.dataset.cardPid;
    const colorName = sw.dataset.color;
    const hex = sw.dataset.hex;
    const card = sw.closest('.pcard');
    if (!card) return;
    const p = product(pid);
    if (!p) return;

    if (card.dataset.activeColor === colorName && sw.classList.contains('on')) return;
    card.dataset.activeColor = colorName;

    // Highlight selected swatch with accent ring & update label
    qsa('.card-swatch', card).forEach(b => b.classList.remove('on'));
    sw.classList.add('on');
    const label = qs('.card-color-name', card);
    if (label) label.textContent = colorName;

    // Update links on card to preserve chosen color
    const links = qsa(`a[href*="product.html?id=${pid}"]`, card);
    links.forEach(a => {
      a.href = `${base}product.html?id=${pid}&color=${encodeURIComponent(colorName.toLowerCase())}`;
    });

    // Update image with short fade transition
    const pmedia = qs('.pmedia', card);
    if (pmedia) {
      const curMedia = qs('.media', pmedia);
      const newMediaHtml = media(p, hex, 0, colorName);
      if (curMedia) {
        curMedia.classList.add('fade-switch');
        curMedia.style.opacity = '0.35';
        setTimeout(() => {
          curMedia.outerHTML = newMediaHtml;
          const fresh = qs('.media', pmedia);
          if (fresh) {
            fresh.classList.add('fade-switch');
          }
        }, 80);
      } else {
        pmedia.insertAdjacentHTML('afterbegin', newMediaHtml);
      }
    }
  }

  /* Delegated handler for clicking swatches on product cards (mobile tap & click) */
  document.addEventListener('click', e => {
    const sw = e.target.closest('.card-swatch');
    if (!sw) return;
    e.preventDefault();
    e.stopPropagation();
    updateCardSwatch(sw);
  });

  /* Delegated handler for hovering swatches on desktop */
  document.addEventListener('pointerover', e => {
    if (e.pointerType === 'touch') return;
    const sw = e.target.closest('.card-swatch');
    if (!sw) return;
    updateCardSwatch(sw);
  });

  /* ---------- global UI wiring ---------- */
  function renderAuthLinks() {
    const u = currentUser(); const html = u
      ? `<details class="user-menu"><summary><span class="avatar">${esc(u.name[0].toUpperCase())}</span><span class="uname">${esc(u.name.split(' ')[0])}</span></summary>
          <div class="menu"><a href="${base}account.html">My account</a><a href="${base}orders.html">My orders</a><a href="${base}wishlist.html">Wishlist</a>
          ${u.role === 'admin' ? `<a href="${base}admin/index.html">Admin dashboard</a>` : ''}<button type="button" data-logout>Log out</button></div></details>`
      : `<a class="link-plain" href="${base}login.html">Log in</a><a class="btn small primary" href="${base}register.html">Sign up</a>`;
    qsa('[data-auth-links]').forEach(el => el.innerHTML = html);
  }
  function ensureSideDrawer() {
    if (qs('#sideDrawer')) return;
    const curPage = document.body.dataset.page || '';
    const wrap = document.createElement('div');
    wrap.innerHTML = `
      <div class="drawer-overlay" id="drawerOverlay" aria-hidden="true"></div>
      <aside class="side-drawer" id="sideDrawer" aria-hidden="true" role="dialog" aria-label="More navigation">
        <div class="drawer-header">
          <a class="logo" href="${base}index.html"><span class="logo-mark">T</span>THREAD</a>
          <button class="icon-btn drawer-close" id="drawerClose" type="button" aria-label="Close menu">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
          </button>
        </div>
        <div class="drawer-body">
          <div class="drawer-section">
            <span class="eyebrow" style="margin-bottom:12px">Information &amp; Policies</span>
            <nav class="drawer-nav">
              <a href="${base}regulations.html" class="drawer-link ${curPage === 'regulations' ? 'active' : ''}">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6"/><path d="M16 13H8"/><path d="M16 17H8"/><path d="M10 9H8"/></svg>
                </div>
                <div>
                  <b>Shopping Regulations</b>
                  <span>Policies, delivery &amp; consumer terms</span>
                </div>
              </a>
              <a href="${base}about.html" class="drawer-link ${curPage === 'about' ? 'active' : ''}">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/></svg>
                </div>
                <div>
                  <b>About Us</b>
                  <span>Our story, fabrics &amp; craftsmanship</span>
                </div>
              </a>
              <a href="${base}contact.html" class="drawer-link ${curPage === 'contact' ? 'active' : ''}">
                <div class="drawer-link-ico">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>
                </div>
                <div>
                  <b>Contact Us</b>
                  <span>Customer support &amp; inquiries</span>
                </div>
              </a>
            </nav>
          </div>
        </div>
        <div class="drawer-footer">
          <span>&copy; 2026 THREAD &middot; Everyday pieces sized right</span>
        </div>
      </aside>`;
    while (wrap.firstElementChild) document.body.appendChild(wrap.firstElementChild);
  }
  function wire() {
    renderAuthLinks(); updateBadge(); ensureSideDrawer();
    const openDrawer = () => {
      const d = qs('#sideDrawer'), ov = qs('#drawerOverlay');
      if (d && ov) {
        d.classList.add('open');
        ov.classList.add('open');
        d.setAttribute('aria-hidden', 'false');
        ov.setAttribute('aria-hidden', 'false');
        document.body.classList.add('no-scroll');
      }
    };
    const closeDrawer = () => {
      const d = qs('#sideDrawer'), ov = qs('#drawerOverlay');
      if (d && ov) {
        d.classList.remove('open');
        ov.classList.remove('open');
        d.setAttribute('aria-hidden', 'true');
        ov.setAttribute('aria-hidden', 'true');
        document.body.classList.remove('no-scroll');
      }
    };
    const t = qs('#navToggle'), nav = qs('#mainNav');
    if (t) t.addEventListener('click', () => { const o = nav.classList.toggle('open'); t.setAttribute('aria-expanded', o); });
    document.addEventListener('click', e => {
      if (e.target.closest('.side-menu-btn')) {
        e.preventDefault();
        openDrawer();
        return;
      }
      if (e.target.closest('#drawerClose') || e.target.closest('#drawerOverlay')) {
        e.preventDefault();
        closeDrawer();
        return;
      }
      if (e.target.closest('.drawer-link')) {
        closeDrawer();
      }
      if (e.target.closest('[data-logout]') || e.target.closest('#adminLogout')) { logout(); location.href = base + 'login.html?reason=out'; return; }
      const sIcon = e.target.closest('.header-search svg');
      if (sIcon) {
        const form = sIcon.closest('form');
        if (form) {
          if (form.requestSubmit) form.requestSubmit();
          else form.submit();
        }
      }
      const w = e.target.closest('[data-wish]');
      if (w) {
        e.preventDefault();
        if (!currentUser()) { toast('Please log in to use your wishlist.', 'info'); setTimeout(() => location.href = loginUrl('login'), 900); return; }
        const on = wish.toggle(w.dataset.wish); w.classList.toggle('on', on); w.setAttribute('aria-pressed', on);
        toast(on ? 'Added to your wishlist' : 'Removed from your wishlist', 'success'); document.dispatchEvent(new CustomEvent('wishchange', { detail: { pid: +w.dataset.wish, on } }));
      }
    });
    const st = qs('#sideToggle'); if (st) st.addEventListener('click', () => { const o = qs('#adminSide').classList.toggle('open'); st.setAttribute('aria-expanded', o); });
    const rt = qs('#reqToggle');
    if (rt && document.body.dataset.page === 'requirements') {
      rt.checked = !!store.get(KEY.req, 0);
      document.body.classList.toggle('show-req', rt.checked);
      rt.addEventListener('change', () => {
        document.body.classList.toggle('show-req', rt.checked);
        store.set(KEY.req, rt.checked ? 1 : 0);
      });
    } else {
      document.body.classList.remove('show-req');
    }
    const an = qs('[data-admin-name]'); const u = currentUser(); if (an && u) an.textContent = u.name;
    let last = 0; ['click', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if (Date.now() - last > 30000) { last = Date.now(); touchSession(); } }));
  }
  if (guard()) { if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', wire); else wire(); }

  /* ---------- public API ---------- */
  window.CMS = { SEED, KEY, MAX_QTY, STATUSES, PROMOS, qs, qsa, esc, money, fmtDate, slug, clone, store, toast, openModal, confirmDialog, sha256, pwHash, validate,
    shade, art, media, getProductColorImage, products, saveProducts, product, price, totalStock, stockInfo, charts, saveCharts, users, saveUsers, user: currentUser, login, logout, register,
    updateUser, loginUrl, resetDemo, requestPasswordReset, verifyResetToken, completePasswordReset, PLACEHOLDER_IMG,
    cart: { items: cartItems, save: saveCart, add: cartAdd, setQty: cartSetQty, remove: cartRemove, clear: cartClear, count: cartCount, validate: validateLine },
    DEFAULT_CATEGORY_WALLPAPERS, getCommittedWallpapers, getCategoryWallpapers, getCategoryWallpaper, saveCategoryWallpapers,
    fetchFirestoreCategoryWallpapers, saveFirestoreCategoryWallpapers, matchProductSearch, searchProducts,
    promo, totals, wish, orders: { all: ordersAll, save: saveOrders, mine: ordersMine, get: orderGet, create: orderCreate, setStatus: orderSetStatus, next: nextStatuses },
    pill, productCard, renderAuthLinks, updateBadge };
})();

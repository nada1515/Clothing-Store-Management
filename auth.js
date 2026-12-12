/* Login & Register (UFR-15..18, SFR-10..14, NFR-06, NFR-08, NFR-09, NFR-15) */
(function () {
  const { qs, qsa, esc, validate, art, products } = CMS;
  const params = new URLSearchParams(location.search);
  const safeNext = n => (n && /^[a-z0-9_\-\/]+\.html(\?[^\s]*)?$/i.test(n) && !n.startsWith('//')) ? n : '';
  const next = safeNext(params.get('next'));

  /* ----- login / register hero slider ----- */
  const heroSlides = [
    { src: 'assets/images/hero-store.jpg', alt: 'Thread boutique interior' }
    // Additional slides can be added to this array, e.g.:
    // { src: 'assets/images/another-photo.jpg', alt: 'Thread boutique seasonal collection' }
  ];

  function initAuthSlider() {
    const slider = qs('#authSlider');
    const track = qs('#authTrack');
    const prevBtn = qs('#authPrev');
    const nextBtn = qs('#authNext');
    const dotsWrap = qs('#authDots');
    if (!slider || !track) return;

    track.innerHTML = heroSlides.map((s, i) => `
      <div class="auth-slide" data-slide-index="${i}" aria-hidden="${i !== 0}">
        <img src="${esc(s.src)}" alt="${esc(s.alt || 'Thread boutique interior')}" class="auth-slide-img" loading="eager" width="627" height="350">
      </div>
    `).join('');

    let current = 0;
    const count = heroSlides.length;

    if (count <= 1) {
      if (prevBtn) prevBtn.hidden = true;
      if (nextBtn) nextBtn.hidden = true;
      if (dotsWrap) dotsWrap.hidden = true;
      return;
    }

    if (prevBtn) prevBtn.hidden = false;
    if (nextBtn) nextBtn.hidden = false;
    if (dotsWrap) {
      dotsWrap.hidden = false;
      dotsWrap.innerHTML = heroSlides.map((_, i) => `<button type="button" class="slider-dot ${i === 0 ? 'on' : ''}" data-goto="${i}" aria-label="Go to slide ${i + 1}"></button>`).join('');
    }

    function goTo(idx) {
      current = (idx + count) % count;
      track.style.transform = `translateX(-${current * 100}%)`;
      qsa('.auth-slide', track).forEach((el, i) => el.setAttribute('aria-hidden', String(i !== current)));
      if (dotsWrap) {
        qsa('.slider-dot', dotsWrap).forEach((dot, i) => {
          dot.classList.toggle('on', i === current);
          dot.setAttribute('aria-current', i === current ? 'true' : 'false');
        });
      }
    }

    if (prevBtn) prevBtn.addEventListener('click', () => { goTo(current - 1); resetTimer(); });
    if (nextBtn) nextBtn.addEventListener('click', () => { goTo(current + 1); resetTimer(); });
    if (dotsWrap) {
      dotsWrap.addEventListener('click', e => {
        const d = e.target.closest('[data-goto]');
        if (d) { goTo(+d.dataset.goto); resetTimer(); }
      });
    }

    slider.setAttribute('tabindex', '0');
    slider.addEventListener('keydown', e => {
      if (e.key === 'ArrowLeft') { goTo(current - 1); resetTimer(); }
      else if (e.key === 'ArrowRight') { goTo(current + 1); resetTimer(); }
    });

    let startX = 0, deltaX = 0, isDragging = false;
    const onStart = x => { isDragging = true; startX = x; deltaX = 0; stopTimer(); };
    const onMove = x => {
      if (!isDragging) return;
      deltaX = x - startX;
      track.style.transition = 'none';
      track.style.transform = `translateX(calc(-${current * 100}% + ${deltaX}px))`;
    };
    const onEnd = () => {
      if (!isDragging) return;
      isDragging = false;
      track.style.transition = '';
      if (deltaX > 45) goTo(current - 1);
      else if (deltaX < -45) goTo(current + 1);
      else goTo(current);
      startTimer();
    };

    slider.addEventListener('touchstart', e => onStart(e.touches[0].clientX), { passive: true });
    slider.addEventListener('touchmove', e => onMove(e.touches[0].clientX), { passive: true });
    slider.addEventListener('touchend', onEnd);
    slider.addEventListener('mousedown', e => { e.preventDefault(); onStart(e.clientX); });
    window.addEventListener('mousemove', e => { if (isDragging) onMove(e.clientX); });
    window.addEventListener('mouseup', () => { if (isDragging) onEnd(); });

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let timer = null;
    function startTimer() {
      if (prefersReducedMotion || timer || count <= 1) return;
      timer = setInterval(() => { goTo(current + 1); }, 5000);
    }
    function stopTimer() {
      if (timer) { clearInterval(timer); timer = null; }
    }
    function resetTimer() {
      stopTimer();
      startTimer();
    }

    slider.addEventListener('mouseenter', stopTimer);
    slider.addEventListener('mouseleave', startTimer);
    slider.addEventListener('focusin', stopTimer);
    slider.addEventListener('focusout', startTimer);

    startTimer();
  }
  initAuthSlider();

  qsa('[data-toggle-pw]').forEach(b => b.addEventListener('click', () => { const i = b.previousElementSibling, s = i.type === 'password'; i.type = s ? 'text' : 'password'; b.textContent = s ? 'Hide' : 'Show'; b.setAttribute('aria-label', (s ? 'Hide' : 'Show') + ' password'); }));
  const setErr = (el, msg) => { const f = el.closest('.field'); f.classList.toggle('invalid', !!msg); const e = qs('.err', f); if (e) e.textContent = msg || ''; return !msg; };

  /* ----- login ----- */
  const lf = qs('#loginForm');
  if (lf) {
    const reasons = { login: ['info', 'Please log in to continue.'], expired: ['warn', 'Your session expired for your security. Please log in again.'], admin: ['error', 'That area is for administrators only.'], out: ['success', 'You have been logged out.'], registered: ['success', 'Account created. Please log in.'] };
    const r = reasons[params.get('reason')]; if (r) qs('#notice').innerHTML = `<div class="alert ${r[0]}" role="alert">${r[1]}</div>`;
    if (CMS.user()) location.replace(next || 'account.html');
    lf.addEventListener('submit', async e => {
      e.preventDefault(); const em = qs('#email'), pw = qs('#password'), fe = qs('#formError'); fe.innerHTML = '';
      const a = setErr(em, !em.value.trim() ? 'Please enter your email address.' : !validate.email(em.value) ? 'That email address doesn’t look right.' : '');
      const b = setErr(pw, !pw.value ? 'Please enter your password.' : '');
      if (!a || !b) return;
      const btn = qs('#submitBtn'); btn.disabled = true; btn.textContent = 'Logging in…';
      const res = await CMS.login(em.value, pw.value);
      if (!res.ok) { btn.disabled = false; btn.textContent = 'Log in'; fe.innerHTML = `<div class="alert error" role="alert">${esc(res.error)}</div>`; pw.value = ''; pw.focus(); return; }
      location.href = next || (res.user.role === 'admin' ? 'admin/index.html' : 'index.html');
    });
  }

  /* ----- forgot password ----- */
  const ff = qs('#forgotForm');
  if (ff) {
    ff.addEventListener('submit', async e => {
      e.preventDefault();
      const em = qs('#email'), fe = qs('#formError'), notice = qs('#notice');
      fe.innerHTML = '';
      const ok = setErr(em, !em.value.trim() ? 'Please enter your email address.' : !validate.email(em.value) ? 'That email address doesn’t look right.' : '');
      if (!ok) return;
      const btn = qs('#submitBtn');
      btn.disabled = true;
      btn.textContent = 'Sending…';
      const res = await CMS.requestPasswordReset(em.value);
      btn.disabled = false;
      btn.textContent = 'Send reset link';
      if (res.ok) {
        notice.innerHTML = `<div class="alert info" role="alert" style="margin-bottom:18px">${esc(res.message)}</div>` +
          (res.resetUrl ? `<div class="hint small muted" style="margin-bottom:14px;padding:12px 14px;background:var(--surface-2);border-radius:var(--r-sm);border:1px solid var(--line);"><b>Simulated Email:</b> Reset link logged to console.<br><a href="${esc(res.resetUrl)}" style="color:var(--accent);text-decoration:underline;font-weight:600;display:inline-block;margin-top:6px;">Click here to open reset link</a></div>` : '');
        em.value = '';
      } else {
        fe.innerHTML = `<div class="alert error" role="alert">${esc(res.error)}</div>`;
      }
    });
  }

  /* ----- reset password ----- */
  const rpf = qs('#resetForm');
  if (rpf) {
    const token = params.get('token');
    const tokenErr = qs('#tokenError'), successBox = qs('#successBox'), pw = qs('#password'), conf = qs('#confirm'), notice = qs('#notice');
    const v = CMS.verifyResetToken(token);
    if (!v.ok) {
      rpf.style.display = 'none';
      if (tokenErr) {
        tokenErr.style.display = 'block';
        const alertEl = qs('.alert', tokenErr);
        if (alertEl) alertEl.textContent = v.error || 'This password reset link is invalid or has expired.';
      }
    } else {
      pw.addEventListener('input', () => { qs('#strength').className = 'strength s' + validate.strength(pw.value); });
      const checks = {
        password: () => { const i = validate.password(pw.value); return setErr(pw, i.length ? 'Password needs ' + i.join(', ') + '.' : ''); },
        confirm: () => setErr(conf, conf.value === pw.value && pw.value ? '' : 'Passwords do not match.')
      };
      Object.keys(checks).forEach(k => (k === 'password' ? pw : conf).addEventListener('blur', checks[k]));

      rpf.addEventListener('submit', async e => {
        e.preventDefault();
        qs('#formError').innerHTML = '';
        const okAll = Object.values(checks).map(fn => fn()).every(Boolean);
        if (!okAll) { const bad = qs('.field.invalid input', rpf); bad && bad.focus(); return; }
        const btn = qs('#submitBtn', rpf);
        btn.disabled = true;
        btn.textContent = 'Resetting password…';
        const res = await CMS.completePasswordReset(token, pw.value);
        if (!res.ok) {
          btn.disabled = false;
          btn.textContent = 'Reset password';
          qs('#formError').innerHTML = `<div class="alert error" role="alert">${esc(res.error)}</div>`;
          return;
        }
        rpf.style.display = 'none';
        if (notice) notice.innerHTML = '';
        if (successBox) successBox.style.display = 'block';
        const backLink = qs('#loginBackLink'); if (backLink) backLink.style.display = 'none';
        CMS.toast('Password reset successfully! Please log in.', 'success');
      });
    }
  }

  /* ----- register ----- */
  const rf = qs('#registerForm');
  if (rf) {
    const f = id => qs('#' + id), pw = f('password');
    pw.addEventListener('input', () => { qs('#strength').className = 'strength s' + validate.strength(pw.value); });
    const checks = {
      name: () => setErr(f('name'), validate.name(f('name').value) ? '' : 'Please enter your full name.'),
      email: () => setErr(f('email'), !f('email').value.trim() ? 'Please enter your email address.' : !validate.email(f('email').value) ? 'That email address doesn’t look right.' : ''),
      phone: () => setErr(f('phone'), validate.phone(f('phone').value) ? '' : 'Enter a valid Egyptian mobile number (e.g. 01012345678).'),
      password: () => { const i = validate.password(pw.value); return setErr(pw, i.length ? 'Password needs ' + i.join(', ') + '.' : ''); },
      confirm: () => setErr(f('confirm'), f('confirm').value === pw.value && pw.value ? '' : 'Passwords do not match.'),
      terms: () => setErr(f('terms'), f('terms').checked ? '' : 'Please accept the terms to continue.')
    };
    Object.keys(checks).forEach(k => f(k).addEventListener(k === 'terms' ? 'change' : 'blur', checks[k]));
    rf.addEventListener('submit', async e => {
      e.preventDefault(); qs('#formError').innerHTML = '';
      const okAll = Object.values(checks).map(fn => fn()).every(Boolean);      // run every check so all errors show
      if (!okAll) { const bad = qs('.field.invalid input'); bad && bad.focus(); return; }
      const res = await CMS.register({ name: f('name').value, email: f('email').value, phone: f('phone').value, password: pw.value });
      if (!res.ok) { setErr(f(res.field || 'email'), res.error); f(res.field || 'email').focus(); return; }
      CMS.toast('Welcome to THREAD, ' + res.user.name.split(' ')[0] + '!', 'success'); setTimeout(() => location.href = next || 'account.html', 700);
    });
  }
})();

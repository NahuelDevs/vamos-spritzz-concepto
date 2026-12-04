/* Vamos Spritzz — interactions */
(() => {
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hasGsap = !!window.gsap;
  const body = document.body;

  if (!hasGsap) { // graceful fallback: no animations, everything visible
    body.classList.remove('is-loading');
    $('.loader')?.remove();
    return;
  }
  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  /* Phones get a lighter, swipe-first experience; desktop keeps the scroll storytelling */
  const mqMobile = matchMedia('(max-width: 820px), (pointer: coarse) and (max-height: 520px)'); // phones in both orientations
  const isMobile = mqMobile.matches;
  const isTouch = matchMedia('(hover: none), (pointer: coarse)').matches;
  const saveData = !!(navigator.connection && navigator.connection.saveData);
  body.classList.toggle('is-mobile', isMobile);
  // crossing the breakpoint (e.g. rotating a tablet) needs a different layout: reload once
  let rl; mqMobile.addEventListener?.('change', () => { clearTimeout(rl); rl = setTimeout(() => location.reload(), 400); });
  if (isMobile) { // anchor #ritual should land on the mobile version
    $('.ritual').removeAttribute('id');
    $('.ritual-m').id = 'ritual';
  }

  /* safe play(): iOS Low Power Mode / data saver reject autoplay — keep the poster, retry on first touch */
  const tryPlay = (v) => { const p = v.play(); if (p) p.catch(() => v.classList.add('needs-tap')); };
  const pendingTap = new Set();
  addEventListener('touchend', () => { pendingTap.forEach((v) => tryPlay(v)); pendingTap.clear(); }, { once: true, passive: true });

  /* ---------- Smooth scroll (desktop only — phones keep native momentum) ---------- */
  let lenis = null;
  if (!reduce && !isTouch && window.Lenis) {
    lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1 });
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add((t) => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
    lenis.stop();
  }
  $$('a[href^="#"]').forEach((a) => a.addEventListener('click', (e) => {
    const id = a.getAttribute('href');
    const el = id === '#top' ? 0 : $(id);
    if (el === null) return;
    e.preventDefault();
    lenis ? lenis.scrollTo(el, { offset: 0, duration: 1.6 }) : (el === 0 ? scrollTo(0, 0) : el.scrollIntoView({ behavior: 'smooth' }));
  }));

  /* ---------- Text splitting helpers ---------- */
  const splitChars = (el) => {
    const text = el.firstChild.textContent;
    const rest = [...el.childNodes].slice(1);
    el.firstChild.remove();
    const frag = document.createDocumentFragment();
    [...text].forEach((c, i) => {
      const w = document.createElement('span'); w.className = 'tw';
      const s = document.createElement('span'); s.className = 'ch'; s.textContent = c;
      s.style.transitionDelay = (i * 0.035) + 's';
      w.appendChild(s); frag.appendChild(w);
    });
    el.prepend(frag);
    rest.forEach((r) => {
      if (r.nodeType === 1) { // the orange dot
        const w = document.createElement('span'); w.className = 'tw';
        r.classList.add('ch'); r.style.transitionDelay = (text.length * 0.035) + 's';
        r.replaceWith(w); w.appendChild(r);
      }
    });
  };
  const splitWords = (el) => {
    [...el.childNodes].forEach((n) => {
      if (n.nodeType === 3) {
        const frag = document.createDocumentFragment();
        n.textContent.split(/(\s+)/).forEach((t) => {
          if (!t) return;
          if (/^\s+$/.test(t)) { frag.appendChild(document.createTextNode(' ')); return; }
          const s = document.createElement('span'); s.className = 'w'; s.textContent = t; frag.appendChild(s);
        });
        n.replaceWith(frag);
      } else if (n.nodeType === 1) n.classList.add('w');
    });
  };
  $$('.ritual__title').forEach(splitChars);
  $$('.js-words').forEach(splitWords);

  /* ---------- Initial states ---------- */
  gsap.set('.hero .line > span', { yPercent: 110 });
  gsap.set('.hero__bottom', { opacity: 0, y: 20 });
  gsap.set('[data-reveal]', { y: 46, opacity: 0 });
  gsap.set('.drink__title .line > span', { yPercent: 110 });

  /* ---------- Preloader ---------- */
  const countEl = $('.js-count');
  const fill = $('.loader__fill');
  const state = { v: 0 };
  let loaded = false;
  const assetsAll = Promise.all([
    document.fonts ? document.fonts.ready : Promise.resolve(),
    new Promise((r) => (document.readyState === 'complete' ? r() : addEventListener('load', r, { once: true }))),
  ]);
  // iOS Safari may never fire "load" (video preload, low power…): the loader must not wait on it forever
  const assetsReady = Promise.race([assetsAll, new Promise((r) => setTimeout(r, isMobile ? 2500 : 6000))]).then(() => (loaded = true));

  const tick = gsap.to(state, {
    v: 88, duration: 1.6, ease: 'power2.out',
    onUpdate: () => { countEl.textContent = Math.round(state.v); fill.style.height = state.v + '%'; },
  });
  const finishLoader = () => {
    gsap.to(state, {
      v: 100, duration: 0.5, ease: 'power1.inOut',
      onUpdate: () => { countEl.textContent = Math.round(state.v); fill.style.height = (state.v * 1.15) + '%'; },
      onComplete: afterLoad,
    });
  };
  tick.then(() => (loaded ? finishLoader() : assetsReady.then(finishLoader)));

  const AGE_KEY = 'vs-age-ok';
  const store = { get: (k) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch {} } };
  let afterDone = false;
  function afterLoad() {
    if (afterDone) return; afterDone = true;
    if (store.get(AGE_KEY) === '1') return intro();
    const gate = $('.gate');
    gate.hidden = false;
    body.classList.add('is-gated');
    gsap.to('.loader', { autoAlpha: 0, duration: 0.5, delay: 0.1 });
    gsap.from('.gate__card > *', { y: 30, opacity: 0, stagger: 0.08, duration: 0.9, ease: 'expo.out' });
    $('.js-gate-yes').addEventListener('click', () => {
      store.set(AGE_KEY, '1');
      gsap.to(gate, { yPercent: -100, duration: 1.1, ease: 'expo.inOut', onComplete: () => { gate.hidden = true; body.classList.remove('is-gated'); } });
      intro(0.45);
    }, { once: true });
    $('.js-gate-no').addEventListener('click', () => { $('.gate__no').hidden = false; $('.gate__actions').style.display = 'none'; });
  }

  let introDone = false;
  function intro(delay = 0) {
    if (introDone) return; introDone = true;
    body.classList.remove('is-loading');
    const tl = gsap.timeline({ delay });
    if ($('.loader') && getComputedStyle($('.loader')).opacity !== '0') {
      tl.to('.loader', { yPercent: -100, duration: 1.1, ease: 'expo.inOut' });
    }
    if (isMobile) tl.from('.hero__media', { opacity: 0, duration: 1, ease: 'power2.out' }, '-=0.6'); // no zoom on phones: the video just appears
    else tl.from('.hero__video', { scale: 1.35, duration: 1.8, ease: 'expo.out' }, '-=0.6');
    tl
      .to('.hero .line > span', { yPercent: 0, duration: 1.3, stagger: 0.09, ease: 'expo.out' }, '-=1.5')
      .to('.hero__bottom', { opacity: 1, y: 0, duration: 1, ease: 'expo.out' }, '-=0.9')
      .add(() => { $('.loader')?.remove(); lenis?.start(); ScrollTrigger.refresh(); });
  }

  setTimeout(() => {
    if (introDone || !$('.gate').hidden) return;
    gsap.set('.hero .line > span', { yPercent: 0 }); gsap.set('.hero__bottom', { opacity: 1, y: 0 });
    $('.loader')?.remove(); body.classList.remove('is-loading');
    if (store.get(AGE_KEY) === '1') introDone = true; else afterLoad();
  }, 8000);

  /* ---------- Hero: video shrinks into a card ---------- */
  if (!isMobile) gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom bottom', scrub: true } })
    .to('.hero__media', { clipPath: 'inset(9% 6% 9% 6% round 32px)', ease: 'none' }, 0)
    .to('.hero__video', { scale: 1, ease: 'none' }, 0)
    .to('.hero__l--left', { xPercent: -40, opacity: 0, ease: 'none' }, 0)
    .to('.hero__l--right', { xPercent: 40, opacity: 0, ease: 'none' }, 0)
    .to('.hero__eyebrow, .hero__bottom', { opacity: 0, ease: 'none', duration: 0.4 }, 0);

  /* ---------- Manifesto word reveal ---------- */
  if (!isMobile) gsap.to('.manifesto .w', {
    opacity: 1, stagger: 0.1, ease: 'none',
    scrollTrigger: { trigger: '.manifesto__text', start: 'top 82%', end: 'bottom 55%', scrub: true },
  });
  else gsap.from('.manifesto__text', { y: 40, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: '.manifesto', start: 'top 80%' } });

  /* ---------- Hero video: pause when off-screen (battery) ---------- */
  const heroV = $('.hero__video');
  new IntersectionObserver(([e]) => { if (e.isIntersecting) tryPlay(heroV); else heroV.pause(); }).observe(heroV);
  pendingTap.add(heroV);

  /* ---------- Ritual (mobile): square cards that autoplay when on screen ---------- */
  if (isMobile) {
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src) { v.src = v.dataset.src; v.preload = 'auto'; }
        if (!saveData) tryPlay(v);
      } else v.pause();
    }), { threshold: 0.45, rootMargin: '0px 0px -5% 0px' });
    $$('.rcard__v').forEach((v) => {
      io.observe(v);
      v.addEventListener('click', () => (v.paused ? tryPlay(v) : v.pause()));
    });
    gsap.utils.toArray('.rcard').forEach((c) => gsap.from(c, { y: 60, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: c, start: 'top 88%' } }));
  }

  /* ---------- Ritual (desktop): scroll-scrubbed videos ---------- */
  const vids = isMobile ? [] : $$('.ritual__v');
  vids.forEach((v) => { v.src = v.dataset.src; v.preload = 'auto'; });
  const steps = $$('.ritual__step');
  const bars = $$('.ritual__bar i');
  const nEl = $('.js-ritual-n');
  let rTarget = 0, rCur = 0, rActive = 0;
  if (!isMobile) ScrollTrigger.create({
    trigger: '.ritual', start: 'top top', end: 'bottom bottom',
    onUpdate: (s) => (rTarget = s.progress),
  });
  const setStep = (i) => {
    if (i === rActive) return;
    vids.forEach((v, k) => v.classList.toggle('is-active', k === i));
    steps.forEach((s, k) => {
      s.classList.toggle('is-active', k === i);
      s.classList.toggle('is-out', k < i);
    });
    nEl.textContent = String(i + 1).padStart(2, '0');
    rActive = i;
  };
  if (!isMobile) gsap.ticker.add(() => {
    rCur += (rTarget - rCur) * 0.14;
    const p = Math.min(0.9999, Math.max(0, rCur)) * 3;
    const i = Math.floor(p);
    const t = p - i;
    setStep(i);
    bars.forEach((b, k) => (b.style.transform = `scaleX(${k < i ? 1 : k === i ? t : 0})`));
    const v = vids[i];
    if (v && v.readyState >= 1 && v.duration && !v.seeking) {
      const tt = Math.min(v.duration - 0.05, t * v.duration);
      if (Math.abs(v.currentTime - tt) > 0.015) v.currentTime = tt;
    }
  });
  // iOS needs a user gesture before seeking works reliably
  const unlock = () => { vids.forEach((v) => { const p = v.play(); if (p) p.then(() => v.pause()).catch(() => {}); }); };
  if (vids.length && isTouch) addEventListener('touchstart', unlock, { once: true, passive: true }); // iPad / touch laptops

  /* ---------- 1 = 3 ---------- */
  gsap.from('.math__side', {
    y: 80, opacity: 0, stagger: 0.15, duration: 1.2, ease: 'expo.out',
    scrollTrigger: { trigger: '.math__eq', start: 'top 80%' },
  });
  gsap.from('.math__op', { scale: 0, rotate: -90, duration: 1.2, ease: 'back.out(2)', scrollTrigger: { trigger: '.math__eq', start: 'top 70%' } });
  gsap.from('.glass', {
    y: -160, rotate: (i) => [-14, 6, 16][i], opacity: 0, stagger: 0.18, duration: 1.1, ease: 'bounce.out',
    scrollTrigger: { trigger: '.math__eq', start: 'top 70%' },
  });
  gsap.from('.math__can', {
    rotate: -18, y: 60, duration: 1.4, ease: 'elastic.out(1, .6)',
    scrollTrigger: { trigger: '.math__eq', start: 'top 75%' },
  });
  $$('.js-num').forEach((el) => {
    const to = parseFloat(el.dataset.to), dec = +el.dataset.dec || 0, o = { v: 0 };
    ScrollTrigger.create({
      trigger: el, start: 'top 90%', once: true,
      onEnter: () => gsap.to(o, { v: to, duration: 1.8, ease: 'expo.out', onUpdate: () => (el.textContent = o.v.toFixed(dec).replace('.', ',')) }),
    });
  });

  /* ---------- Marquee reacts to scroll velocity ---------- */
  const mq = $('.marquee__track');
  const mqAnim = mq.getAnimations ? mq.getAnimations()[0] : null;
  if (lenis && mqAnim) {
    let rate = 1;
    lenis.on('scroll', (e) => { rate = 1 + Math.min(6, Math.abs(e.velocity) * 0.25); });
    gsap.ticker.add(() => { mqAnim.playbackRate += (rate - mqAnim.playbackRate) * 0.08; rate += (1 - rate) * 0.05; });
  }

  /* ---------- Product parallax ---------- */
  const stage = $('.js-stage');
  const stl = gsap.timeline({ scrollTrigger: { trigger: '.product', start: 'top bottom', end: 'bottom top', scrub: true } });
  stl.fromTo('.stage__can', { rotate: -10, yPercent: 8 }, { rotate: 8, yPercent: -6, ease: 'none' }, 0)
    .fromTo('.stage__sun', { scale: 0.75 }, { scale: 1.05, ease: 'none' }, 0);
  $$('.fl', stage).forEach((el) => {
    const d = +el.dataset.d;
    stl.fromTo(el, { y: 120 * d, rotate: -30 * d }, { y: -120 * d, rotate: 30 * d, ease: 'none' }, 0);
  });
  // mouse depth (desktop)
  if (matchMedia('(pointer:fine)').matches) {
    const layers = [...$$('.fl', stage), $('.stage__can')].map((el) => ({ el, d: +el.dataset.d,
      x: gsap.quickTo(el, 'x', { duration: 0.9, ease: 'power3' }) }));
    $('.product__media').addEventListener('mousemove', (e) => {
      const r = stage.getBoundingClientRect();
      const mx = (e.clientX - r.left) / r.width - 0.5;
      layers.forEach((l) => l.x(mx * 40 * l.d));
    });
    const hx = gsap.quickTo('.hero__title', 'x', { duration: 1.2, ease: 'power3' });
    const hy = gsap.quickTo('.hero__title', 'y', { duration: 1.2, ease: 'power3' });
    $('.hero').addEventListener('mousemove', (e) => { hx((e.clientX / innerWidth - 0.5) * -30); hy((e.clientY / innerHeight - 0.5) * -20); });
    // cursor
    const cur = $('.cursor');
    const cx = gsap.quickTo(cur, 'x', { duration: 0.25, ease: 'power3' });
    const cy = gsap.quickTo(cur, 'y', { duration: 0.25, ease: 'power3' });
    addEventListener('mousemove', (e) => { cx(e.clientX); cy(e.clientY); });
    document.addEventListener('mouseover', (e) => cur.classList.toggle('is-link', !!e.target.closest('a,button,.mcard,.pack,.where__list li')));
  }

  /* ---------- Drink: card opens to full-bleed ---------- */
  if (!isMobile) gsap.to('.drink__media', {
    clipPath: 'inset(0% 0% round 0px)', ease: 'none',
    scrollTrigger: { trigger: '.drink', start: 'top bottom', end: 'top top', scrub: true },
  });
  ScrollTrigger.create({
    trigger: '.drink', start: 'top 45%', once: true,
    onEnter: () => gsap.to('.drink__title .line > span', { yPercent: 0, stagger: 0.1, duration: 1.3, ease: 'expo.out' }),
  });
  const drinkV = $('.drink__video');
  new IntersectionObserver(([e]) => { if (e.isIntersecting) { drinkV.preload = 'auto'; if (!saveData || !isMobile) tryPlay(drinkV); } else drinkV.pause(); }, { threshold: 0.15 }).observe(drinkV);
  drinkV.addEventListener('click', () => (drinkV.paused ? tryPlay(drinkV) : drinkV.pause()));

  /* ---------- Momentos: horizontal scroll ---------- */
  const mSec = $('.moments'), track = $('.moments__track');
  if (!isMobile) {
  const mDist = () => Math.max(0, track.scrollWidth - innerWidth);
  const sizeMoments = () => (mSec.style.height = (mDist() + innerHeight) + 'px');
  sizeMoments();
  ScrollTrigger.addEventListener('refreshInit', sizeMoments);
  gsap.to(track, {
    x: () => -mDist(), ease: 'none',
    scrollTrigger: { trigger: mSec, start: 'top top', end: 'bottom bottom', scrub: true, invalidateOnRefresh: true },
  });
  $$('.mcard__img img').forEach((img) => gsap.fromTo(img, { xPercent: 6 }, {
    xPercent: -6, ease: 'none',
    scrollTrigger: { trigger: mSec, start: 'top top', end: 'bottom bottom', scrub: true },
  }));
  }

  /* ---------- Generic reveals ---------- */
  ScrollTrigger.batch('[data-reveal]', {
    start: 'top 88%', once: true,
    onEnter: (b) => gsap.to(b, { y: 0, opacity: 1, stagger: 0.09, duration: 1.1, ease: 'expo.out', overwrite: true }),
  });
  gsap.from('.where__list li', {
    y: 50, opacity: 0, stagger: 0.06, duration: 1, ease: 'expo.out',
    scrollTrigger: { trigger: '.where__list', start: 'top 80%' },
  });
  gsap.from('.foot__big', {
    yPercent: 60, opacity: 0, duration: 1.4, ease: 'expo.out',
    scrollTrigger: { trigger: '.foot', start: 'top 75%' },
  });

  /* ---------- Nav + floating CTA ---------- */
  const nav = $('.nav'), fcta = $('.float-cta');
  let lastY = 0;
  const onScroll = (y) => {
    nav.classList.toggle('is-hidden', y > lastY && y > innerHeight * 0.6);
    lastY = y;
    const packsTop = $('#packs').getBoundingClientRect().top;
    fcta.classList.toggle('is-on', y > innerHeight * 1.2 && packsTop > innerHeight * 0.8);
  };
  lenis ? lenis.on('scroll', (e) => onScroll(e.scroll)) : addEventListener('scroll', () => onScroll(scrollY), { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) $$('video').forEach((v) => v.pause());
    else { if (heroV.getBoundingClientRect().bottom > 0) tryPlay(heroV); }
  });

  addEventListener('load', () => ScrollTrigger.refresh());
})();

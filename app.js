/* متجر حبوشة وكنوشة الچلبات — نموذج واجهة تجريبي (عربي RTL)
   السلة والطلب تجريبيان بالكامل: لا دفع، ولا إرسال طلبات، ولا جمع بيانات.
   العرض الحي يستخدم نفس المجسّم الذي ولّد منه مصيّر C++ صور المعاينة. */
(() => {
  'use strict';

  const PRICE = 49000;
  const CART_KEY = 'habusha-cart-v1';
  const MAX_QTY = 99;
  const CAM = Object.freeze({ yaw: -0.32, pitch: 0.14, distance: 2.55, progress: 1 });
  const PITCH_MIN = -0.6, PITCH_MAX = 0.7;
  const ZOOM_MIN = 2.35, ZOOM_MAX = 5.2, ZOOM_STEP = 0.35;
  const YAW_SENS = 0.0075, PITCH_SENS = 0.006;
  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

  const COLORWAYS = Object.freeze({
    coral: {
      name: 'مرجاني دافئ',
      short: 'المرجانية',
      desc: 'وردي مرجاني ناعم مع بطانة داخلية بلون بنفسجي رمادي.',
      detail: 'مرجاني دافئ — جسم وردي وبطانة رمادية بنفسجية',
      dot: 'c',
      alt: 'علبة شحن مفتوحة وردية مرجانية ببطانة بنفسجية رمادية وسماعتين لاسلكيتين.',
      colors: { 'case-shell': 0xe9b9ab, 'case-lid': 0xf0d5c8 },
      fallback: { src: 'generated/hero.png', view: 'hero' },
    },
    cobalt: {
      name: 'أزرق هادئ',
      short: 'الزرقاء',
      desc: 'أزرق هادئ مع بطانة داخلية بلون بنفسجي رمادي.',
      detail: 'أزرق هادئ — جسم أزرق وبطانة رمادية بنفسجية',
      dot: 'b',
      alt: 'علبة شحن مفتوحة زرقاء ببطانة بنفسجية رمادية وسماعتين لاسلكيتين.',
      colors: { 'case-shell': 0x9fb9d2, 'case-lid': 0xd9e1ea },
      fallback: { src: 'generated/cobalt.png', view: 'cobalt' },
    },
    sage: {
      name: 'أخضر هادئ',
      short: 'الخضراء',
      desc: 'أخضر هادئ مع بطانة داخلية بلون بنفسجي رمادي.',
      detail: 'أخضر هادئ — جسم أخضر وبطانة رمادية بنفسجية',
      dot: 's',
      alt: 'علبة شحن مفتوحة خضراء ببطانة بنفسجية رمادية وسماعتين لاسلكيتين.',
      colors: { 'case-shell': 0xb5c9b9, 'case-lid': 0xdce8dc },
      fallback: { src: 'generated/sage.png', view: 'sage' },
    },
  });
  const IDS = Object.keys(COLORWAYS);

  const $ = (sel, root = document) => root.querySelector(sel);
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
  const fmt = n => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, '٬').replace(/\d/g, d => AR_DIGITS[+d]);
  function qtyLabel(q) {
    if (q === 1) return 'قطعة واحدة';
    if (q === 2) return 'قطعتان';
    if (q >= 3 && q <= 10) return fmt(q) + ' قطع';
    return fmt(q) + ' قطعة';
  }

  // ---- عناصر الواجهة ----
  const visual = $('#visual');
  const canvas = $('#hero-canvas');
  const canvasWrap = $('#canvas-wrap');
  const heroFallback = $('.hero-fallback', visual);
  const zoomIn = $('#zoom-in'), zoomOut = $('#zoom-out');
  const toggleBtn = $('#toggle-open'), resetBtn = $('#reset-view');
  const heroAdd = $('#hero-add'), heroAdded = $('#hero-added');
  const chips = Array.from(document.querySelectorAll('.chip[data-color]'));
  const detailPreview = $('#detail-preview'), detailSwatch = $('#detail-swatch');
  const detailName = $('#detail-name-text'), detailDesc = $('#detail-desc'), detailColor = $('#detail-color');
  const detailAdd = $('#detail-add');
  const addButtons = Array.from(document.querySelectorAll('[data-add]'));
  const tryButtons = Array.from(document.querySelectorAll('[data-try]'));
  const cartTitle = $('#cart-title'), cartLines = $('#cart-lines'), cartEmpty = $('#cart-empty');
  const cartCount = $('#cart-count'), cartCount2 = $('#cart-count-2'), sumCount = $('#sum-count');
  const cartTotal = $('#cart-total'), checkoutBtn = $('#demo-checkout'), checkoutNote = $('#checkout-note');
  const clearBtn = $('#clear-cart'), navCart = $('#nav-cart'), live = $('#live');

  const reduceQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const fineHoverQuery = window.matchMedia('(hover: hover) and (pointer: fine)');
  let reduce = reduceQuery.matches;
  let fineHover = fineHoverQuery.matches;

  // ---- حالة المتجر ----
  let selected = 'coral';
  let cart = {};
  let clearArmed = false, clearTimer = 0;
  let heroAddedTimer = 0, sayTimer = 0, bumpTimer = 0;
  const flashTimers = new WeakMap();

  // ---- حالة العرض الحي ----
  let viewer = null, webglOk = false;
  let wantOpen = true;
  const goal = { yaw: CAM.yaw, pitch: CAM.pitch, distance: CAM.distance, progress: CAM.progress };
  const cur = { yaw: CAM.yaw, pitch: CAM.pitch, distance: CAM.distance, progress: CAM.progress };
  let hGoalYaw = 0, hGoalPitch = 0, hCurYaw = 0, hCurPitch = 0;
  let velYaw = 0, velPitch = 0, lastMoveT = 0;
  let drag = null, raf = 0, inView = true, lastTickT = 0;

  // ============ الإعلانات لقارئ الشاشة ============
  function say(msg) {
    clearTimeout(sayTimer);
    live.textContent = '';
    sayTimer = setTimeout(() => { live.textContent = msg; }, 25);
  }

  // ============ العرض ثلاثي الأبعاد (WebGL 2) ============
  function disposeViewer() {
    webglOk = false;
    if (raf) { cancelAnimationFrame(raf); raf = 0; }
    if (viewer) { try { viewer.dispose(); } catch (err) { /* السياق مفقود أصلًا */ } viewer = null; }
    drag = null;
    velYaw = velPitch = 0;
    lastTickT = 0;
    canvas.classList.remove('dragging');
  }

  // البديل الثابت: صورة من نفس المشهد بحسب اللون المختار
  function applyFallbackImage() {
    const cw = COLORWAYS[selected];
    heroFallback.dataset.saqlView = cw.fallback.view;
    if (heroFallback.getAttribute('src') !== cw.fallback.src) heroFallback.setAttribute('src', cw.fallback.src);
    heroFallback.alt = cw.alt;
  }

  function setFallback(announce) {
    disposeViewer();
    visual.dataset.mode = 'fallback';
    canvas.removeAttribute('aria-hidden');
    applyFallbackImage();
    if (announce) say('العرض ثلاثي الأبعاد غير متاح الآن، لذلك نعرض صورة معاينة ثابتة من المشهد نفسه. بقية المتجر تعمل كما هي.');
  }

  function syncCur() {
    cur.yaw = goal.yaw; cur.pitch = goal.pitch; cur.distance = goal.distance; cur.progress = goal.progress;
    hCurYaw = hGoalYaw; hCurPitch = hGoalPitch;
  }

  function drawNow() {
    if (!webglOk || !viewer) return;
    try {
      viewer.draw({
        yaw: cur.yaw, pitch: cur.pitch, distance: cur.distance, progress: cur.progress,
        colors: COLORWAYS[selected].colors,
      });
      canvas.dataset.yaw = cur.yaw.toFixed(4);
      canvas.dataset.pitch = cur.pitch.toFixed(4);
      canvas.dataset.distance = cur.distance.toFixed(3);
      canvas.dataset.progress = cur.progress.toFixed(4);
    } catch (err) {
      setFallback(true);
    }
  }

  function tryInitWebGL(announce) {
    if (!window.saql || !window.SAQL_SCENE || !window.SAQL_SCENE.parts) { setFallback(false); return; }
    try {
      // الوضع أولًا حتى تأخذ اللوحة أبعادها قبل أول رسم
      visual.dataset.mode = 'webgl';
      if (!viewer) viewer = window.saql(canvas, window.SAQL_SCENE);
      webglOk = true;
      syncCur();
      drawNow();
      if (!webglOk) return;
      if (announce) say('العرض ثلاثي الأبعاد جاهز من جديد.');
      requestDraw();
    } catch (err) {
      setFallback(announce);
    }
  }

  function requestDraw() {
    schedule();
  }

  function schedule() {
    if (raf || !webglOk || !viewer || document.hidden || !inView) return;
    raf = requestAnimationFrame(tick);
  }

  function tick() {
    raf = 0;
    if (!webglOk || !viewer || document.hidden) { lastTickT = 0; return; }
    // معامل الزمن: يبقي سرعة التخميد والقصور الذاتي نفسها بالثانية مهما اختلف معدل الإطارات
    const now = performance.now();
    const f = lastTickT ? clamp((now - lastTickT) / 16.667, 0.25, 15) : 1;
    lastTickT = now;
    const k = reduce ? 1 : 1 - Math.pow(0.8, f);

    // قصور الحركة بعد السحب
    if (!drag && !reduce) {
      if (now - lastMoveT > 90) { velYaw = 0; velPitch = 0; }
      if (velYaw || velPitch) {
        goal.yaw += velYaw * f;
        goal.pitch = clamp(goal.pitch + velPitch * f, PITCH_MIN, PITCH_MAX);
        const decay = Math.pow(0.9, f);
        velYaw *= decay; velPitch *= decay;
        if (Math.abs(velYaw) < 0.0008) velYaw = 0;
        if (Math.abs(velPitch) < 0.0008) velPitch = 0;
      }
    }

    // الميل اللطيف مع مؤشر الفأرة
    const hk = reduce ? 1 : 1 - Math.pow(0.88, f);
    hCurYaw += (hGoalYaw - hCurYaw) * hk;
    hCurPitch += (hGoalPitch - hCurPitch) * hk;
    if (Math.abs(hGoalYaw - hCurYaw) < 0.0005) hCurYaw = hGoalYaw;
    if (Math.abs(hGoalPitch - hCurPitch) < 0.0005) hCurPitch = hGoalPitch;

    const ty = goal.yaw + hCurYaw;
    const tp = clamp(goal.pitch + hCurPitch, PITCH_MIN, PITCH_MAX);
    const td = goal.distance, tpr = goal.progress;
    cur.yaw += (ty - cur.yaw) * k;
    cur.pitch += (tp - cur.pitch) * k;
    cur.distance += (td - cur.distance) * k;
    cur.progress += (tpr - cur.progress) * k;

    const settled = Math.abs(cur.yaw - ty) <= 0.0008 && Math.abs(cur.pitch - tp) <= 0.0008 &&
      Math.abs(cur.distance - td) <= 0.0008 && Math.abs(cur.progress - tpr) <= 0.0008 &&
      hCurYaw === hGoalYaw && hCurPitch === hGoalPitch && !velYaw && !velPitch;
    if (settled) { cur.yaw = ty; cur.pitch = tp; cur.distance = td; cur.progress = tpr; }

    drawNow();
    if (webglOk && !settled) schedule(); else lastTickT = 0;
  }

  function updateOpenUI() {
    toggleBtn.setAttribute('aria-pressed', String(wantOpen));
    toggleBtn.textContent = wantOpen ? 'العلبة مفتوحة' : 'العلبة مغلقة';
  }

  function setOpen(open, announce) {
    wantOpen = !!open;
    goal.progress = wantOpen ? 1 : 0;
    updateOpenUI();
    requestDraw();
    if (announce) say(wantOpen ? 'العلبة مفتوحة.' : 'العلبة مغلقة.');
  }

  function zoomBy(delta) {
    goal.distance = clamp(goal.distance + delta, ZOOM_MIN, ZOOM_MAX);
    requestDraw();
  }

  function resetView(announce) {
    goal.yaw = CAM.yaw; goal.pitch = CAM.pitch; goal.distance = CAM.distance;
    velYaw = velPitch = 0; hGoalYaw = hGoalPitch = 0;
    wantOpen = true; goal.progress = 1;
    updateOpenUI();
    requestDraw();
    if (announce) say('استُعيدت الزاوية الأصلية والعرض مفتوح.');
  }

  // ---- السحب والإفلات واللمس والنقر ----
  function endDrag(e) {
    if (!drag || (e && e.pointerId !== undefined && e.pointerId !== drag.id)) return;
    const d = drag;
    drag = null;
    canvas.classList.remove('dragging');
    try { if (canvas.hasPointerCapture && canvas.hasPointerCapture(d.id)) canvas.releasePointerCapture(d.id); } catch (err) {}
    const now = performance.now();
    if (e && e.type === 'pointerup' && d.moved < 6 && now - d.t < 400) {
      // نقرة قصيرة = فتح/إغلاق العلبة
      velYaw = velPitch = 0;
      setOpen(!wantOpen, true);
      return;
    }
    if (now - lastMoveT > 90) { velYaw = 0; velPitch = 0; }
    schedule();
  }

  canvas.addEventListener('pointerdown', e => {
    if (!webglOk || !viewer) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, moved: 0, t: performance.now() };
    lastMoveT = performance.now();
    velYaw = velPitch = 0;
    hGoalYaw = hGoalPitch = 0;
    canvas.classList.add('dragging');
  });

  canvas.addEventListener('pointermove', e => {
    if (!webglOk || !viewer) return;
    if (!drag) {
      if (e.pointerType === 'mouse' && fineHover && !reduce) {
        const r = canvas.getBoundingClientRect();
        hGoalYaw = ((e.clientX - r.left) / r.width - 0.5) * 2 * 0.12;
        hGoalPitch = ((e.clientY - r.top) / r.height - 0.5) * 2 * 0.07;
        schedule();
      }
      return;
    }
    if (e.pointerId !== drag.id) return;
    const now = performance.now();
    let dx = e.clientX - drag.x, dy = e.clientY - drag.y;
    if (e.pointerType !== 'mouse' && e.isPrimary === false) { dx = 0; dy = 0; }
    drag.x = e.clientX; drag.y = e.clientY;
    drag.moved += Math.abs(dx) + Math.abs(dy);
    lastMoveT = now;
    if (!dx && !dy) return;
    goal.yaw += dx * YAW_SENS;
    goal.pitch = clamp(goal.pitch + dy * PITCH_SENS, PITCH_MIN, PITCH_MAX);
    if (reduce) {
      cur.yaw = goal.yaw; cur.pitch = goal.pitch;
      velYaw = velPitch = 0;
    } else {
      // سرعة السحب تُغذّي القصور الذاتي (بالراديان لكل إطار تقريبًا)
      velYaw = clamp(velYaw * 0.5 + dx * YAW_SENS * 0.55, -0.12, 0.12);
      velPitch = clamp(velPitch * 0.5 + dy * PITCH_SENS * 0.55, -0.06, 0.06);
    }
    schedule();
  });

  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('lostpointercapture', e => { if (drag && e.pointerId === drag.id) endDrag(null); });
  canvas.addEventListener('pointerleave', () => {
    hGoalYaw = 0; hGoalPitch = 0;
    if (webglOk) schedule();
  });

  canvas.addEventListener('keydown', e => {
    if (!webglOk || !viewer) return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const k = e.key;
    let handled = true;
    if (k === 'ArrowLeft') goal.yaw -= 0.16;
    else if (k === 'ArrowRight') goal.yaw += 0.16;
    else if (k === 'ArrowUp') goal.pitch = clamp(goal.pitch + 0.1, PITCH_MIN, PITCH_MAX);
    else if (k === 'ArrowDown') goal.pitch = clamp(goal.pitch - 0.1, PITCH_MIN, PITCH_MAX);
    else if (k === '+' || k === '=') zoomBy(-ZOOM_STEP);
    else if (k === '-' || k === '_') zoomBy(ZOOM_STEP);
    else if (k === ' ' || k === 'Spacebar' || k === 'Enter') setOpen(!wantOpen, true);
    else if (k === 'r' || k === 'R' || k === 'Home') resetView(true);
    else handled = false;
    if (handled) {
      e.preventDefault();
      if (reduce) { /* التطبيق الفوري يتم في الإطار التالي */ }
      requestDraw();
    }
  });

  zoomIn.addEventListener('click', () => zoomBy(-ZOOM_STEP));
  zoomOut.addEventListener('click', () => zoomBy(ZOOM_STEP));
  toggleBtn.addEventListener('click', () => setOpen(!wantOpen, true));
  resetBtn.addEventListener('click', () => resetView(true));

  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault();
    setFallback(true);
  });
  canvas.addEventListener('webglcontextrestored', () => {
    tryInitWebGL(true);
  });

  if (typeof IntersectionObserver === 'function') {
    new IntersectionObserver(entries => {
      const entry = entries[entries.length - 1];
      inView = entry.isIntersecting;
      if (!inView) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
      else requestDraw();
    }, { threshold: 0 }).observe(canvas);
  }
  if (typeof ResizeObserver === 'function') {
    new ResizeObserver(() => { requestDraw(); }).observe(canvasWrap);
  }
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { if (raf) { cancelAnimationFrame(raf); raf = 0; } }
    else requestDraw();
  });
  window.addEventListener('resize', requestDraw);
  reduceQuery.addEventListener('change', e => {
    reduce = e.matches;
    if (reduce) { velYaw = velPitch = 0; hGoalYaw = hGoalPitch = 0; }
    requestDraw();
  });
  fineHoverQuery.addEventListener('change', e => { fineHover = e.matches; if (!fineHover) { hGoalYaw = hGoalPitch = 0; requestDraw(); } });

  // ============ اختيار اللون ============
  function selectColor(id, opts = {}) {
    if (!COLORWAYS[id]) return;
    selected = id;
    const cw = COLORWAYS[id];
    chips.forEach(ch => ch.setAttribute('aria-pressed', String(ch.dataset.color === id)));
    // بطاقة التفاصيل
    detailPreview.dataset.saqlView = id;
    const src = 'generated/' + id + '.png';
    if (detailPreview.getAttribute('src') !== src) detailPreview.setAttribute('src', src);
    detailPreview.alt = 'معاينة النسخة ' + cw.name + ' من العرض ثلاثي الأبعاد.';
    detailSwatch.className = 'dot ' + cw.dot;
    detailName.textContent = cw.name;
    detailDesc.textContent = cw.desc;
    detailColor.textContent = cw.detail;
    heroAdd.setAttribute('aria-label', 'أضف نسخة ' + cw.name + ' إلى السلة التجريبية');
    detailAdd.setAttribute('aria-label', 'أضف نسخة ' + cw.name + ' المختارة إلى السلة التجريبية');
    // صورة البديل الثابت (تظهر في وضع fallback فقط)
    applyFallbackImage();
    hideHeroAdded();
    if (webglOk && viewer) requestDraw();
    if (opts.announce) say('اللون المختار: ' + cw.name + '.');
  }

  function tryColor(id) {
    if (!COLORWAYS[id]) return;
    selectColor(id);
    const cw = COLORWAYS[id];
    window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
    if (webglOk && viewer) {
      try { canvas.focus({ preventScroll: true }); } catch (err) { canvas.focus(); }
      say('عرضنا نسخة ' + cw.name + '. اسحب السماعة لتدويرها، أو استخدم الأسهم وعلامة الزائد والناقص.');
    } else {
      const chip = chips.find(c => c.dataset.color === id);
      if (chip) chip.focus({ preventScroll: true });
      say('عرضنا صورة نسخة ' + cw.name + '. العرض ثلاثي الأبعاد غير متاح في هذا المتصفح.');
    }
  }

  chips.forEach(ch => ch.addEventListener('click', () => selectColor(ch.dataset.color, { announce: true })));
  tryButtons.forEach(btn => btn.addEventListener('click', () => tryColor(btn.dataset.try)));

  // ============ السلة التجريبية ============
  function sanitizeCart(raw) {
    const out = {};
    const put = (id, q) => {
      if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(COLORWAYS, id)) return;
      if (Object.prototype.hasOwnProperty.call(out, id)) return; // تجاهل التكرار
      if (typeof q === 'boolean' || q === null || q === undefined || q === '') return;
      q = Number(q);
      if (!Number.isFinite(q) || q <= 0) return;
      out[id] = Math.min(MAX_QTY, Math.max(1, Math.round(q)));
    };
    if (Array.isArray(raw)) {
      raw.forEach(it => {
        if (typeof it === 'string') put(it, 1);
        else if (it && typeof it === 'object') put(it.id, it.qty !== undefined ? it.qty : (it.q !== undefined ? it.q : 1));
      });
    } else if (raw && typeof raw === 'object') {
      Object.keys(raw).forEach(id => put(id, raw[id]));
    }
    return out;
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(CART_KEY);
      return raw ? sanitizeCart(JSON.parse(raw)) : {};
    } catch (err) { return {}; }
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch (err) { /* التخزين غير متاح: تبقى السلة في الجلسة */ }
  }

  function totalQty() {
    return IDS.reduce((sum, id) => sum + (cart[id] || 0), 0);
  }

  function lineHTML(id, q) {
    const cw = COLORWAYS[id];
    return '<li class="cart-line" data-id="' + id + '">' +
      '<div class="line-thumb"><img data-saql-view="' + id + '" src="generated/' + id + '.png" width="640" height="640" loading="lazy" decoding="async" alt="صورة مصغّرة لنسخة ' + cw.name + '"></div>' +
      '<div class="line-info">' +
        '<p class="line-name">' + cw.name + '</p>' +
        '<p class="line-unit">سعر القطعة: ' + fmt(PRICE) + ' د.ع · سعر تجريبي</p>' +
        '<div class="stepper" role="group" aria-label="كمية نسخة ' + cw.name + '">' +
          '<button type="button" data-act="dec" aria-label="أنقص كمية ' + cw.name + '"' + (q <= 1 ? ' disabled' : '') + '>−</button>' +
          '<output aria-label="الكمية">' + fmt(q) + '</output>' +
          '<button type="button" data-act="inc" aria-label="زد كمية ' + cw.name + '"' + (q >= MAX_QTY ? ' disabled' : '') + '>+</button>' +
        '</div>' +
      '</div>' +
      '<p class="line-total">' + fmt(q * PRICE) + ' د.ع</p>' +
      '<button type="button" class="line-remove" data-act="remove" aria-label="احذف نسخة ' + cw.name + ' من السلة">احذف</button>' +
    '</li>';
  }

  function renderCart() {
    const total = totalQty();
    const rows = IDS.filter(id => cart[id] > 0);
    if (rows.length) {
      cartLines.innerHTML = rows.map(id => lineHTML(id, cart[id])).join('');
      cartLines.hidden = false;
      cartEmpty.hidden = true;
    } else {
      cartLines.innerHTML = '';
      cartLines.hidden = true;
      cartEmpty.hidden = false;
    }
    const num = fmt(total);
    cartCount.textContent = num;
    cartCount2.textContent = num;
    sumCount.textContent = total ? qtyLabel(total) : '٠';
    cartTotal.textContent = fmt(total * PRICE) + ' د.ع';
    checkoutBtn.disabled = total === 0;
    clearBtn.disabled = total === 0;
    navCart.setAttribute('aria-label', 'السلة التجريبية، ' + (total ? qtyLabel(total) : 'فارغة'));
    if (total === 0) {
      checkoutNote.hidden = true;
      checkoutNote.textContent = '';
    }
  }

  function commitCart() {
    resetClear();
    saveCart();
    renderCart();
  }

  function refocusRow(id, act, index) {
    let target = null;
    if (act) {
      const row = cartLines.querySelector('.cart-line[data-id="' + id + '"]');
      if (row) {
        const primary = row.querySelector('[data-act="' + act + '"]');
        const other = row.querySelector('[data-act="' + (act === 'inc' ? 'dec' : 'inc') + '"]');
        target = (primary && !primary.disabled) ? primary : ((other && !other.disabled) ? other : row.querySelector('[data-act="remove"]'));
      }
    } else {
      const rows = cartLines.querySelectorAll('.cart-line');
      if (rows.length) {
        const i = Math.min(Math.max(0, index), rows.length - 1);
        target = rows[i].querySelector('[data-act="remove"]');
      }
    }
    (target || cartTitle).focus({ preventScroll: true });
  }

  function bumpCount() {
    navCart.classList.remove('bump');
    void navCart.offsetWidth;
    navCart.classList.add('bump');
    clearTimeout(bumpTimer);
    bumpTimer = setTimeout(() => navCart.classList.remove('bump'), 520);
  }

  function flashButton(btn) {
    if (!btn) return;
    if (!btn.dataset.label) btn.dataset.label = btn.textContent;
    btn.textContent = 'تمت الإضافة';
    btn.classList.add('added-flash');
    clearTimeout(flashTimers.get(btn));
    flashTimers.set(btn, setTimeout(() => {
      btn.textContent = btn.dataset.label;
      btn.classList.remove('added-flash');
    }, 1600));
  }

  function hideHeroAdded() {
    clearTimeout(heroAddedTimer);
    heroAdded.hidden = true;
    heroAdded.textContent = '';
  }

  function showHeroAdded(id) {
    clearTimeout(heroAddedTimer);
    heroAdded.hidden = false;
    heroAdded.textContent = 'أُضيفت نسخة ' + COLORWAYS[id].name + ' — عندك الآن ' + qtyLabel(totalQty()) + ' في السلة التجريبية.';
    heroAddedTimer = setTimeout(() => { heroAdded.hidden = true; heroAdded.textContent = ''; }, 5000);
  }

  function addToCart(id, source, btn) {
    if (!COLORWAYS[id]) return;
    const have = cart[id] || 0;
    if (have >= MAX_QTY) {
      say('وصلت للحد الأقصى: ' + fmt(MAX_QTY) + ' نسخة من ' + COLORWAYS[id].name + ' في السلة التجريبية.');
      return;
    }
    cart[id] = have + 1;
    commitCart();
    bumpCount();
    if (source === 'hero') {
      showHeroAdded(id);
    } else {
      flashButton(btn);
      say('أُضيفت نسخة ' + COLORWAYS[id].name + ' إلى السلة التجريبية. عندك الآن ' + qtyLabel(totalQty()) + ' في السلة.');
    }
  }

  function resetClear() {
    if (!clearArmed) return;
    clearArmed = false;
    clearTimeout(clearTimer);
    clearBtn.classList.remove('confirming');
    clearBtn.textContent = 'إفراغ السلة';
  }

  heroAdd.addEventListener('click', () => addToCart(selected, 'hero'));
  detailAdd.addEventListener('click', () => {
    flashButton(detailAdd);
    addToCart(selected, 'detail', null);
  });
  addButtons.forEach(btn => btn.addEventListener('click', () => addToCart(btn.dataset.add, 'catalog', btn)));

  cartLines.addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    if (!btn || btn.disabled) return;
    const li = btn.closest('.cart-line');
    const id = li && li.dataset.id;
    if (!id || !cart[id]) return;
    const act = btn.dataset.act;
    const before = IDS.filter(k => cart[k] > 0);
    const idx = before.indexOf(id);
    const cw = COLORWAYS[id];
    if (act === 'inc') {
      if (cart[id] >= MAX_QTY) { say('وصلت للحد الأقصى: ' + fmt(MAX_QTY) + ' نسخة من ' + cw.name + '.'); return; }
      cart[id] += 1;
      commitCart();
      say('كمية ' + cw.name + ' الآن ' + qtyLabel(cart[id]) + '، ومجموع السلة ' + fmt(totalQty() * PRICE) + ' د.ع.');
      refocusRow(id, 'inc', idx);
    } else if (act === 'dec') {
      if (cart[id] <= 1) return;
      cart[id] -= 1;
      commitCart();
      say('كمية ' + cw.name + ' الآن ' + qtyLabel(cart[id]) + '، ومجموع السلة ' + fmt(totalQty() * PRICE) + ' د.ع.');
      refocusRow(id, 'dec', idx);
    } else if (act === 'remove') {
      delete cart[id];
      commitCart();
      say('حُذفت نسخة ' + cw.name + ' من السلة. مجموع السلة ' + fmt(totalQty() * PRICE) + ' د.ع.');
      refocusRow(null, null, idx);
    }
  });

  checkoutBtn.addEventListener('click', () => {
    if (totalQty() === 0) return;
    checkoutNote.textContent = 'هذا متجر تجريبي: لم يُرسل أي طلب ولم يُخصم أي مبلغ. لا توجد صفحة دفع، والسلة تبقى محفوظة في متصفحك فقط.';
    checkoutNote.hidden = false;
  });

  clearBtn.addEventListener('click', () => {
    if (totalQty() === 0) return;
    if (!clearArmed) {
      clearArmed = true;
      clearBtn.classList.add('confirming');
      clearBtn.textContent = 'تأكيد الإفراغ؟';
      clearTimeout(clearTimer);
      clearTimer = setTimeout(resetClear, 5000);
      say('اضغط مرة أخرى خلال خمس ثوانٍ لتأكيد إفراغ السلة.');
      return;
    }
    cart = {};
    commitCart();
    say('أُفرغت السلة التجريبية.');
    cartTitle.focus({ preventScroll: true });
  });

  window.addEventListener('storage', e => {
    if (e.key === CART_KEY || e.key === null) {
      cart = loadCart();
      resetClear();
      renderCart();
      say('حُدّثت السلة التجريبية من نافذة أخرى.');
    }
  });

  // ============ الإقلاع ============
  cart = loadCart();
  if (!IDS.some(id => cart[id] > 0)) cart = {};
  selectColor('coral');
  updateOpenUI();
  renderCart();
  tryInitWebGL(false);
})();

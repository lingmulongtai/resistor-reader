(function () {
  'use strict';

  const D = window.ResistorDecode;
  const I = window.ResistorI18n;

  // DOM elements
  const appHeader = document.getElementById('appHeader');
  const titleUnderlinePath = document.querySelector('#titleUnderline path');
  const headerDoodle = document.querySelector('.header-doodle');
  const headerTitleWrap = document.querySelector('.header-title-wrap');
  const headerActions = document.querySelector('.header-actions');
  const langButtons = Array.from(document.querySelectorAll('.lang-btn'));
  const metaDescriptionEl = document.querySelector('meta[name="description"]');
  const tipsListEl = document.getElementById('tipsList');
  const tipsInlineEl = document.getElementById('tipsInline');
  const titleSparkle = document.querySelector('.title-sparkle');
  const photoCardEl = document.querySelector('.photo-card');
  const resultCardEl = document.querySelector('.result-card');
  const readoutValueWrap = document.getElementById('readoutValueWrap');
  const scribbleCirclePath = document.getElementById('scribbleCirclePath');
  const resistorMascotBtn = document.getElementById('resistorMascot');
  const idleJokeText = document.getElementById('idleJokeText');
  const idleJokePunch = document.getElementById('idleJokePunch');
  const idleJokeNextBtn = document.getElementById('idleJokeNextBtn');

  const tipsToggleBtn = document.getElementById('tipsToggleBtn');
  const tipsPopover = document.getElementById('tipsPopover');
  const cameraInput = document.getElementById('cameraInput');
  const fileInput = document.getElementById('fileInput');
  const cameraBtn = document.getElementById('cameraBtn');
  const fileBtn = document.getElementById('fileBtn');
  const replacePhotoBtn = document.getElementById('replacePhotoBtn');
  const clearLineBtn = document.getElementById('clearLineBtn');
  const photoToolbar = document.getElementById('photoToolbar');
  const canvasStatus = document.getElementById('canvasStatus');
  const dropZone = document.getElementById('dropZone');
  const canvasStage = document.getElementById('canvasStage');
  const photoCanvas = document.getElementById('photoCanvas');
  const zoomInBtn = document.getElementById('zoomInBtn');
  const zoomOutBtn = document.getElementById('zoomOutBtn');
  const zoomResetBtn = document.getElementById('zoomResetBtn');
  const canvasGuide = document.getElementById('canvasGuide');
  const analysisMeta = document.getElementById('analysisMeta');

  const segButtons = Array.from(document.querySelectorAll('.seg-btn'));
  const reverseBtn = document.getElementById('reverseBtn');
  const resistanceValueEl = document.getElementById('resistanceValue');
  const toleranceValueEl = document.getElementById('toleranceValue');
  const tempcoValueEl = document.getElementById('tempcoValue');
  const decodeErrorEl = document.getElementById('decodeError');
  const eSeriesRow = document.getElementById('eSeriesRow');
  const e24Info = document.getElementById('e24Info');
  const e96Info = document.getElementById('e96Info');
  const resistorSvg = document.getElementById('resistorSvg');
  const bandChipsEl = document.getElementById('bandChips');
  const modeBadgeEl = document.getElementById('modeBadge');
  const hintBoxEl = document.getElementById('hintBox');

  const ctx = photoCanvas.getContext('2d');

  // High-res sampling cap and interaction constants
  const MAX_OFFSCREEN_DIM = 4000;
  const ZOOM_STEP = 1.5;
  const LOUPE_SIZE = 112;
  const HANDLE_VISUAL_RADIUS = 7.5;
  const HANDLE_HIT_RADIUS_MOUSE = 22; // 44px diameter
  const HANDLE_HIT_RADIUS_TOUCH = 26; // 52px diameter (>= 44px)

  // Default band presets when switching counts manually
  const DEFAULT_BANDS = {
    4: ['brown', 'black', 'red', 'gold'],
    5: ['yellow', 'violet', 'black', 'brown', 'brown'],
    6: ['brown', 'black', 'black', 'red', 'brown', 'brown'],
  };

  function readSavedLang() {
    try {
      return window.localStorage.getItem(I.STORAGE_KEY);
    } catch {
      return null;
    }
  }

  function writeSavedLang(lang) {
    try {
      window.localStorage.setItem(I.STORAGE_KEY, lang);
    } catch {
      // Ignore storage errors in restricted contexts
    }
  }

  // App state
  const state = {
    lang: I.detectInitialLang(readSavedLang(), navigator.languages, navigator.language),
    bandCount: 4,
    bands: DEFAULT_BANDS[4].slice(),
    sourceMode: 'manual', // 'manual' | 'photo'
    bodyType: 'beige',
    image: null,
    offscreen: null, // full-res (capped at 4000px long side) source canvas for pixel sampling
    displayWidth: 0,
    displayHeight: 0,
    viewport: null, // { imgW, imgH, viewW, viewH, fitScale, zoom, scale, offsetX, offsetY }
    line: null, // { x0, y0, x1, y1 } in normalized [0..1] image coordinates
    dragMode: null, // 'new' | 'start' | 'end'
    gestureMode: 'none', // 'none' | 'draw' | 'pan' | 'pinch' | 'pinch-cooldown'
    activePointers: new Map(), // pointerId -> { x, y, pointerType }
    activeDrawPointerId: null,
    activeDrawPointerType: 'mouse',
    drawStartScreen: null,
    drawSnapshot: null,
    pinchPrev: null,
    panPrev: null,
    spacePressed: false,
    pointerOverCanvas: false,
    loupeVisible: false,
    loupeNormPoint: null,
    loupeScreenPoint: null,
    pendingTapStart: null, // { x, y } in normalized image coords for tap-then-tap
    canvasStatusKey: 'status.tracePrompt',
    canvasStatusParams: null,
    lastAnalysis: null,
    openDropdownIndex: -1,
    focusedOptionIndex: -1,
    lastReadoutKey: '',
    hasInitialRendered: false,
  };

  function t(key, params) {
    return I.t(state.lang, key, params);
  }

  function colorName(colorId) {
    return t(`colors.${colorId}`) || colorId;
  }

  function roleLabel(role) {
    return t(`roles.${role}`) || role;
  }

  function setCanvasStatus(key, params = null) {
    state.canvasStatusKey = key;
    state.canvasStatusParams = params;
    renderCanvasStatus();
  }

  function renderCanvasStatus() {
    if (!canvasStatus) return;
    canvasStatus.textContent = t(state.canvasStatusKey, state.canvasStatusParams) || '';
  }

  function applyStaticTranslations() {
    document.documentElement.lang = state.lang;
    document.title = t('meta.title');
    if (metaDescriptionEl) {
      metaDescriptionEl.setAttribute('content', t('meta.description'));
    }

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.getAttribute('data-i18n');
      const text = t(key);
      if (typeof text === 'string') el.textContent = text;
    });

    document.querySelectorAll('[data-i18n-aria-label]').forEach((el) => {
      const key = el.getAttribute('data-i18n-aria-label');
      const text = t(key);
      if (typeof text === 'string') el.setAttribute('aria-label', text);
    });

    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const key = el.getAttribute('data-i18n-title');
      const text = t(key);
      if (typeof text === 'string') el.setAttribute('title', text);
    });

    if (tipsListEl) {
      const items = t('tips.items') || [];
      const colon = t('tips.colon') || ': ';
      tipsListEl.innerHTML = '';
      for (const item of items) {
        const li = document.createElement('li');
        const strong = document.createElement('strong');
        strong.textContent = item.lead;
        li.appendChild(strong);
        li.appendChild(document.createTextNode(`${colon}${item.detail}`));
        tipsListEl.appendChild(li);
      }
    }

    if (tipsInlineEl) {
      const pills = t('tips.inline') || [];
      tipsInlineEl.innerHTML = '';
      for (const label of pills) {
        const li = document.createElement('li');
        li.textContent = label;
        tipsInlineEl.appendChild(li);
      }
    }

    for (const btn of langButtons) {
      const active = btn.dataset.lang === state.lang;
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-pressed', String(active));
    }
  }

  function setLanguage(nextLang, { persist = true } = {}) {
    const normalized = I.normalizeLang(nextLang);
    if (!normalized) return;
    state.lang = normalized;
    if (persist) writeSavedLang(normalized);
    applyStaticTranslations();
    showIdleJoke(currentJokeIdx, false);
    renderCanvasStatus();
    if (state.lastAnalysis && state.lastAnalysis.ok) {
      renderAnalysisMeta(state.lastAnalysis);
    }
    renderAll();
  }

  // --- Motion & Sketchbook Helpers (CSS + Web Animations API only) ---

  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  function prefersReducedMotion() {
    return reducedMotionQuery.matches;
  }

  function safeAnimate(el, keyframes, options) {
    if (!el || prefersReducedMotion() || typeof el.animate !== 'function') return null;
    try {
      return el.animate(keyframes, options);
    } catch {
      return null;
    }
  }

  function drawStrokePath(pathEl, duration = 560, delay = 0) {
    if (!pathEl || typeof pathEl.getTotalLength !== 'function') return;
    const len = pathEl.getTotalLength();
    if (!len || prefersReducedMotion()) {
      pathEl.style.strokeDasharray = '';
      pathEl.style.strokeDashoffset = '';
      pathEl.style.opacity = '';
      return;
    }
    const dash = Math.ceil(len + 8);
    pathEl.style.strokeDasharray = `${dash} ${dash}`;
    pathEl.style.strokeDashoffset = `${dash}`;
    const anim = safeAnimate(
      pathEl,
      [
        { strokeDashoffset: dash, opacity: 0.9 },
        { strokeDashoffset: 0, opacity: 1 },
      ],
      {
        duration,
        delay,
        easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
        fill: 'forwards',
      }
    );
    if (anim) {
      anim.onfinish = () => {
        pathEl.style.strokeDasharray = '';
        pathEl.style.strokeDashoffset = '';
        pathEl.style.opacity = '';
        try {
          anim.cancel();
        } catch {
          // Ignore cancel errors
        }
      };
    } else {
      pathEl.style.strokeDasharray = '';
      pathEl.style.strokeDashoffset = '';
    }
  }

  function setCanvasInteracting(active) {
    document.documentElement.classList.toggle('canvas-interacting', Boolean(active));
  }

  let currentJokeIdx = 0;
  let jokeTimerId = 0;

  function getIdleJokes() {
    const jokes = t('idleJokes');
    return Array.isArray(jokes) && jokes.length > 0 ? jokes : [];
  }

  function showIdleJoke(nextIdx, animateSwap = true) {
    if (!idleJokeText || !idleJokePunch) return;
    const jokes = getIdleJokes();
    if (jokes.length === 0) return;
    currentJokeIdx = ((nextIdx % jokes.length) + jokes.length) % jokes.length;
    const item = jokes[currentJokeIdx];
    const copyWrap = idleJokeText.parentElement;

    const applyText = () => {
      idleJokeText.textContent = item.setup;
      idleJokePunch.textContent = item.punch;
      if (animateSwap && copyWrap) {
        safeAnimate(
          copyWrap,
          [
            { opacity: 0, transform: 'translateY(5px)' },
            { opacity: 1, transform: 'translateY(0)' },
          ],
          { duration: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
    };

    if (animateSwap && copyWrap && !prefersReducedMotion()) {
      const out = safeAnimate(
        copyWrap,
        [
          { opacity: 1, transform: 'translateY(0)' },
          { opacity: 0, transform: 'translateY(-4px)' },
        ],
        { duration: 140, easing: 'ease-in' }
      );
      if (out) {
        out.onfinish = applyText;
        return;
      }
    }
    applyText();
  }

  function startJokeRotation() {
    stopJokeRotation();
    if (prefersReducedMotion() || document.hidden || dropZone.hidden) return;
    jokeTimerId = window.setInterval(() => {
      if (document.hidden || dropZone.hidden || prefersReducedMotion()) return;
      showIdleJoke(currentJokeIdx + 1, true);
    }, 7500);
  }

  function stopJokeRotation() {
    if (jokeTimerId) {
      clearInterval(jokeTimerId);
      jokeTimerId = 0;
    }
  }

  // --- Utilities ---

  function clamp(v, min, max) {
    return v < min ? min : v > max ? max : v;
  }

  function formatMultiplierShort(mult) {
    if (mult === null || mult === undefined) return t('result.nonStandard');
    if (mult >= 1e9) return '×1G';
    if (mult >= 1e6) return `×${mult / 1e6}M`;
    if (mult >= 1e3) return `×${mult / 1e3}k`;
    if (mult >= 1) return `×${mult}`;
    return `×${mult}`;
  }

  function roleMeaningForColor(colorId, role) {
    const c = D.COLOR_MAP[colorId];
    if (!c) return '—';
    if (role === 'digit1' || role === 'digit2' || role === 'digit3') {
      return c.digit !== null ? `${c.digit}` : t('result.nonStandard');
    }
    if (role === 'multiplier') {
      return formatMultiplierShort(c.multiplier);
    }
    if (role === 'tolerance') {
      return c.tolerance !== null ? `±${c.tolerance}%` : t('result.nonStandard');
    }
    if (role === 'tempco') {
      return c.tempco !== null ? `${c.tempco} ppm` : t('result.nonStandard');
    }
    return '—';
  }

  function isColorStandardForRole(colorId, role) {
    const c = D.COLOR_MAP[colorId];
    if (!c) return false;
    if (role === 'digit1' || role === 'digit2' || role === 'digit3') return c.digit !== null;
    if (role === 'multiplier') return c.multiplier !== null;
    if (role === 'tolerance') return c.tolerance !== null;
    if (role === 'tempco') return c.tempco !== null;
    return true;
  }

  function swatchClassAndStyle(colorId) {
    const c = D.COLOR_MAP[colorId];
    if (colorId === 'gold') return { cls: 'color-swatch metallic-gold', bg: '' };
    if (colorId === 'silver') return { cls: 'color-swatch metallic-silver', bg: '' };
    return { cls: 'color-swatch', bg: c ? c.hex : '#cccccc' };
  }

  // --- Image Loading & Canvas Scaling ---

  function loadImageFile(file) {
    if (!file || !file.type.startsWith('image/')) return;
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      setupLoadedImage(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setCanvasStatus('status.loadError');
    };
    img.src = url;
  }

  function setupLoadedImage(img) {
    state.image = img;
    state.line = null;
    state.pendingTapStart = null;
    state.lastAnalysis = null;
    state.dragMode = null;
    state.gestureMode = 'none';
    state.activePointers.clear();
    state.activeDrawPointerId = null;
    state.drawSnapshot = null;
    state.viewport = null;
    hideLoupe();

    // Keep full native resolution up to 4000px on longest side for zoom-independent pixel sampling
    let ow = img.naturalWidth || img.width;
    let oh = img.naturalHeight || img.height;
    if (Math.max(ow, oh) > MAX_OFFSCREEN_DIM) {
      const ratio = MAX_OFFSCREEN_DIM / Math.max(ow, oh);
      ow = Math.round(ow * ratio);
      oh = Math.round(oh * ratio);
    }
    const off = document.createElement('canvas');
    off.width = ow;
    off.height = oh;
    const octx = off.getContext('2d', { willReadFrequently: true });
    octx.drawImage(img, 0, 0, ow, oh);
    state.offscreen = off;

    dropZone.hidden = true;
    stopJokeRotation();
    canvasStage.hidden = false;
    photoToolbar.hidden = false;
    clearLineBtn.hidden = true;
    canvasGuide.hidden = false;
    analysisMeta.hidden = true;
    setCanvasStatus('status.tracePrompt');

    resizeDisplayCanvas(true);
    drawCanvas();
  }

  function resizeDisplayCanvas(resetToFit = false) {
    if (!state.offscreen) return;
    const stageWidth = Math.max(260, Math.floor(canvasStage.clientWidth || 340));
    const aspect = state.offscreen.width / state.offscreen.height;
    const isCompact = window.innerWidth < 880;
    const maxHeight = isCompact
      ? Math.min(540, Math.floor(window.innerHeight * 0.6))
      : Math.min(560, Math.floor(window.innerHeight * 0.62));
    const minHeight = Math.min(
      maxHeight,
      isCompact ? Math.max(240, Math.floor(window.innerHeight * 0.42)) : 340
    );

    const viewW = stageWidth;
    const viewH = clamp(Math.round(stageWidth / aspect), minHeight, maxHeight);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    state.displayWidth = viewW;
    state.displayHeight = viewH;

    photoCanvas.width = Math.round(viewW * dpr);
    photoCanvas.height = Math.round(viewH * dpr);
    photoCanvas.style.width = `${viewW}px`;
    photoCanvas.style.height = `${viewH}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (resetToFit || !state.viewport) {
      state.viewport = D.createFitViewport(
        state.offscreen.width,
        state.offscreen.height,
        viewW,
        viewH
      );
    } else {
      state.viewport = D.resizeViewport(state.viewport, viewW, viewH);
    }
    updateZoomControls();
  }

  function updateZoomControls() {
    const vp = state.viewport;
    if (!vp) return;
    const atFit = vp.zoom <= D.VIEWPORT_MIN_ZOOM + 0.001;
    const atMax = vp.zoom >= D.VIEWPORT_MAX_ZOOM - 0.001;
    zoomInBtn.disabled = atMax;
    zoomOutBtn.disabled = atFit;
    zoomResetBtn.disabled = atFit;
    canvasStage.dataset.zoom = vp.zoom.toFixed(2);
  }

  function updateCanvasCursor(hoverScreenPt = null) {
    photoCanvas.classList.remove('cursor-grab', 'cursor-grabbing');
    if (state.gestureMode === 'pan' || (state.gestureMode === 'draw' && state.dragMode !== 'new')) {
      photoCanvas.classList.add('cursor-grabbing');
      return;
    }
    if (state.spacePressed) {
      photoCanvas.classList.add('cursor-grab');
      return;
    }
    if (hoverScreenPt && state.line && state.viewport) {
      const hit = hitTestLineHandle(hoverScreenPt.x, hoverScreenPt.y, HANDLE_HIT_RADIUS_MOUSE);
      if (hit) {
        photoCanvas.classList.add('cursor-grab');
      }
    }
  }

  function strokeCrayonLine(x0, y0, x1, y1, color, lineWidth, wobbleAmp = 0.75) {
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    if (len < 1) return;
    const steps = clamp(Math.round(len / 14), 4, 24);
    const nx = -dy / len;
    const ny = dx / len;

    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const edgeFade = Math.sin(t * Math.PI);
      const wobble =
        wobbleAmp *
        edgeFade *
        (Math.sin(t * 17.3 + 0.6) * 0.65 + Math.cos(t * 29.1 + 1.4) * 0.35);
      const px = x0 + dx * t + nx * wobble;
      const py = y0 + dy * t + ny * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.stroke();
  }

  function traceSketchCircle(cx, cy, radius, seed = 0, wobble = 0.045) {
    const segs = 28;
    ctx.beginPath();
    for (let i = 0; i <= segs; i++) {
      const ang = (i / segs) * Math.PI * 2;
      const r =
        radius *
        (1 +
          wobble * Math.sin(ang * 3 + seed) +
          wobble * 0.55 * Math.cos(ang * 5 - seed * 1.3));
      const px = cx + Math.cos(ang) * r;
      const py = cy + Math.sin(ang) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawCanvas() {
    if (!state.offscreen || !state.viewport) return;
    const vp = state.viewport;
    ctx.clearRect(0, 0, vp.viewW, vp.viewH);

    // Draw zoomed/panned image from full-res offscreen source
    ctx.save();
    ctx.imageSmoothingEnabled = vp.scale < 2.5;
    ctx.drawImage(
      state.offscreen,
      vp.offsetX,
      vp.offsetY,
      vp.imgW * vp.scale,
      vp.imgH * vp.scale
    );
    ctx.restore();

    if (state.pendingTapStart && !state.line) {
      const pt = D.normToScreen(state.pendingTapStart.x, state.pendingTapStart.y, vp);
      drawHandle(pt.sx, pt.sy, true);
    }

    if (!state.line) return;

    const p0 = D.normToScreen(state.line.x0, state.line.y0, vp);
    const p1 = D.normToScreen(state.line.x1, state.line.y1, vp);
    const x0 = p0.sx;
    const y0 = p0.sy;
    const x1 = p1.sx;
    const y1 = p1.sy;
    const dx = x1 - x0;
    const dy = y1 - y0;
    const len = Math.hypot(dx, dy);

    if (len >= 4) {
      const samp = D.computeSamplingParams(state.line, vp.imgW, vp.imgH);
      const corridorHalfPx = clamp(samp.halfWidth * vp.scale, 4, 28);
      const nx = (-dy / len) * corridorHalfPx;
      const ny = (dx / len) * corridorHalfPx;

      // Soft flat leaf-green sampling corridor with dashed navy boundary
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x0 + nx, y0 + ny);
      ctx.lineTo(x1 + nx, y1 + ny);
      ctx.lineTo(x1 - nx, y1 - ny);
      ctx.lineTo(x0 - nx, y0 - ny);
      ctx.closePath();
      ctx.fillStyle = 'rgba(197, 222, 142, 0.28)';
      ctx.fill();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = 'rgba(34, 36, 74, 0.45)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.setLineDash([]);

      // Cream outer backing for clear contrast on dark or bright resistors
      strokeCrayonLine(x0, y0, x1, y1, 'rgba(255, 253, 247, 0.94)', 5.2, 0.7);
      // Crayon navy ink primary stroke
      strokeCrayonLine(x0, y0, x1, y1, '#22244A', 2.6, 0.85);

      // Draw detected band tick marks along the line (constant on-screen size)
      if (state.lastAnalysis && state.lastAnalysis.ok && state.lastAnalysis.bands.length > 0) {
        const rev = state.lastAnalysis.orientation.reversed;
        for (const band of state.lastAnalysis.bands) {
          // band.center is in original drag direction (0..1)
          const t = band.center;
          const bx = x0 + dx * t;
          const by = y0 + dy * t;
          const c = D.COLOR_MAP[band.classification.color];

          // Hard offset micro shadow
          ctx.beginPath();
          ctx.arc(bx + 1, by + 1.5, 6.2, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(34, 36, 74, 0.24)';
          ctx.fill();

          // Swatch dot + cream/navy outline
          ctx.beginPath();
          ctx.arc(bx, by, 5.8, 0, Math.PI * 2);
          ctx.fillStyle = c ? c.hex : '#FFFDF7';
          ctx.fill();
          ctx.lineWidth = 2.6;
          ctx.strokeStyle = band.classification.closeCall ? '#F5C842' : '#FFFDF7';
          ctx.stroke();
          ctx.lineWidth = 1.4;
          ctx.strokeStyle = '#22244A';
          ctx.stroke();
        }
        // Hand-drawn directional halo on the reading-order end
        const endX = rev ? x0 : x1;
        const endY = rev ? y0 : y1;
        traceSketchCircle(endX, endY, 14.5, 0.7, 0.055);
        ctx.strokeStyle = '#F5C842';
        ctx.lineWidth = 3.2;
        ctx.stroke();
        traceSketchCircle(endX, endY, 14.5, 0.7, 0.055);
        ctx.strokeStyle = '#22244A';
        ctx.lineWidth = 1.4;
        ctx.stroke();
      }
      ctx.restore();
    }

    drawHandle(x0, y0, state.dragMode === 'start');
    drawHandle(x1, y1, state.dragMode === 'end' || state.dragMode === 'new');
    drawLoupeOverlay();
  }

  function drawHandle(x, y, isActive = false) {
    ctx.save();
    // Flat riso offset shadow (no blur)
    traceSketchCircle(x + 1.6, y + 2.2, HANDLE_VISUAL_RADIUS + 0.5, 0.4, 0.055);
    ctx.fillStyle = 'rgba(34, 36, 74, 0.24)';
    ctx.fill();

    // Cream hand-drawn handle circle with navy outline
    traceSketchCircle(x, y, HANDLE_VISUAL_RADIUS + 0.5, 0.4, 0.055);
    ctx.fillStyle = '#FFFDF7';
    ctx.fill();
    ctx.lineWidth = 2.6;
    ctx.strokeStyle = '#22244A';
    ctx.stroke();

    // Inner accent dot
    ctx.beginPath();
    ctx.arc(x, y, 2.7, 0, Math.PI * 2);
    ctx.fillStyle = isActive ? '#F5C842' : '#C5DE8E';
    ctx.fill();
    ctx.restore();
  }

  // --- Precision Loupe Magnifier (drawn directly on #photoCanvas for crisp, flicker-free mobile rendering) ---

  function showLoupeAt(normPt, screenPt) {
    state.loupeVisible = true;
    state.loupeNormPoint = { x: normPt.x, y: normPt.y };
    state.loupeScreenPoint = { x: screenPt.x, y: screenPt.y };
  }

  function hideLoupe() {
    state.loupeVisible = false;
    state.loupeNormPoint = null;
    state.loupeScreenPoint = null;
    delete canvasStage.dataset.loupe;
    delete canvasStage.dataset.loupeCx;
    delete canvasStage.dataset.loupeCy;
  }

  function drawLoupeOverlay() {
    if (
      !state.loupeVisible ||
      !state.offscreen ||
      !state.viewport ||
      !state.loupeNormPoint ||
      !state.loupeScreenPoint
    ) {
      delete canvasStage.dataset.loupe;
      delete canvasStage.dataset.loupeCx;
      delete canvasStage.dataset.loupeCy;
      return;
    }

    const vp = state.viewport;
    const radius = LOUPE_SIZE / 2;
    const margin = 12;
    const gap = state.activeDrawPointerType === 'touch' ? 44 : 26;
    const sx = state.loupeScreenPoint.x;
    const sy = state.loupeScreenPoint.y;

    // Position offset above the finger/cursor so it isn't occluded; fall back to side/below near top edge
    let cx = clamp(sx, radius + margin, Math.max(radius + margin, vp.viewW - radius - margin));
    let cy = sy - radius - gap;
    if (cy < radius + margin) {
      const sideRight = sx + radius + gap;
      const sideLeft = sx - radius - gap;
      if (sideRight <= vp.viewW - radius - margin) {
        cx = sideRight;
        cy = clamp(sy, radius + margin, Math.max(radius + margin, vp.viewH - radius - margin));
      } else if (sideLeft >= radius + margin) {
        cx = sideLeft;
        cy = clamp(sy, radius + margin, Math.max(radius + margin, vp.viewH - radius - margin));
      } else {
        cy = Math.min(vp.viewH - radius - margin, sy + radius + gap);
      }
    }

    canvasStage.dataset.loupe = 'active';
    canvasStage.dataset.loupeCx = String(Math.round(cx));
    canvasStage.dataset.loupeCy = String(Math.round(cy));

    // 4x relative to fit (or at least 2.5x relative to current zoomed view)
    const loupeScale = Math.min(
      Math.max(vp.fitScale * 4, vp.scale * 2.5),
      Math.max(vp.fitScale * 16, 12)
    );
    const ix = state.loupeNormPoint.x * vp.imgW;
    const iy = state.loupeNormPoint.y * vp.imgH;

    // Flat riso offset shadow backdrop (no blur)
    ctx.save();
    traceSketchCircle(cx + 3.5, cy + 4.5, radius + 2, 1.1, 0.025);
    ctx.fillStyle = 'rgba(34, 36, 74, 0.24)';
    ctx.fill();
    ctx.restore();

    // Clipped magnified image + line + crosshair
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#F6EFE0';
    ctx.fillRect(cx - radius, cy - radius, LOUPE_SIZE, LOUPE_SIZE);

    ctx.imageSmoothingEnabled = loupeScale < 2;
    ctx.drawImage(
      state.offscreen,
      cx - ix * loupeScale,
      cy - iy * loupeScale,
      vp.imgW * loupeScale,
      vp.imgH * loupeScale
    );

    if (state.line) {
      const lx0 = cx + (state.line.x0 * vp.imgW - ix) * loupeScale;
      const ly0 = cy + (state.line.y0 * vp.imgH - iy) * loupeScale;
      const lx1 = cx + (state.line.x1 * vp.imgW - ix) * loupeScale;
      const ly1 = cy + (state.line.y1 * vp.imgH - iy) * loupeScale;
      if (Math.hypot(lx1 - lx0, ly1 - ly0) >= 2) {
        ctx.beginPath();
        ctx.moveTo(lx0, ly0);
        ctx.lineTo(lx1, ly1);
        ctx.strokeStyle = 'rgba(255, 253, 247, 0.9)';
        ctx.lineWidth = 4;
        ctx.lineCap = 'round';
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(lx0, ly0);
        ctx.lineTo(lx1, ly1);
        ctx.strokeStyle = '#22244A';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
        ctx.stroke();
      }
    }

    // Dual-contrast crosshair with open center so the target pixel remains unobstructed
    const gapR = 6.5;
    const drawCross = (strokeStyle, lineWidth) => {
      ctx.beginPath();
      ctx.moveTo(cx - radius + 7, cy);
      ctx.lineTo(cx - gapR, cy);
      ctx.moveTo(cx + gapR, cy);
      ctx.lineTo(cx + radius - 7, cy);
      ctx.moveTo(cx, cy - radius + 7);
      ctx.lineTo(cx, cy - gapR);
      ctx.moveTo(cx, cy + gapR);
      ctx.lineTo(cx, cy + radius - 7);
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = lineWidth;
      ctx.lineCap = 'round';
      ctx.stroke();
    };
    drawCross('rgba(255, 253, 247, 0.92)', 3.2);
    drawCross('#22244A', 1.4);

    // Subtle sketchbook target ring around exact center pixel
    ctx.beginPath();
    ctx.arc(cx, cy, gapR, 0, Math.PI * 2);
    ctx.strokeStyle = '#F5C842';
    ctx.lineWidth = 2.6;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, gapR, 0, Math.PI * 2);
    ctx.strokeStyle = '#22244A';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();

    // Sketchbook hand-drawn outer rim (cream band + organic navy double-ink ring)
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 4.5;
    ctx.stroke();

    traceSketchCircle(cx, cy, radius + 1.4, 1.1, 0.025);
    ctx.strokeStyle = '#22244A';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    traceSketchCircle(cx, cy, radius - 1.4, 2.7, 0.018);
    ctx.strokeStyle = 'rgba(34, 36, 74, 0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }

  // --- Pointer, Touch Pinch/Pan, Mouse Wheel & Line Drawing ---

  function getCanvasScreenPoint(ev) {
    const rect = photoCanvas.getBoundingClientRect();
    const scaleX = state.displayWidth / Math.max(1, rect.width);
    const scaleY = state.displayHeight / Math.max(1, rect.height);
    return {
      x: (ev.clientX - rect.left) * scaleX,
      y: (ev.clientY - rect.top) * scaleY,
    };
  }

  function hitTestLineHandle(sx, sy, hitRadius) {
    if (!state.line || !state.viewport) return null;
    const p0 = D.normToScreen(state.line.x0, state.line.y0, state.viewport);
    const p1 = D.normToScreen(state.line.x1, state.line.y1, state.viewport);
    const d0 = Math.hypot(sx - p0.sx, sy - p0.sy);
    const d1 = Math.hypot(sx - p1.sx, sy - p1.sy);
    const minDist = Math.min(d0, d1);
    if (minDist > hitRadius) return null;
    return d0 <= d1 ? 'start' : 'end';
  }

  function getTwoPointerPinchState() {
    const pts = Array.from(state.activePointers.values());
    if (pts.length < 2) return null;
    const a = pts[0];
    const b = pts[1];
    return {
      midX: (a.x + b.x) / 2,
      midY: (a.y + b.y) / 2,
      dist: Math.hypot(b.x - a.x, b.y - a.y),
    };
  }

  function saveDrawSnapshot() {
    state.drawSnapshot = {
      line: state.line ? { ...state.line } : null,
      lastAnalysis: state.lastAnalysis,
      pendingTapStart: state.pendingTapStart ? { ...state.pendingTapStart } : null,
    };
  }

  function restoreDrawSnapshot() {
    if (!state.drawSnapshot) return;
    state.line = state.drawSnapshot.line ? { ...state.drawSnapshot.line } : null;
    state.lastAnalysis = state.drawSnapshot.lastAnalysis;
    state.pendingTapStart = state.drawSnapshot.pendingTapStart
      ? { ...state.drawSnapshot.pendingTapStart }
      : null;
    state.drawSnapshot = null;
  }

  photoCanvas.addEventListener('pointerenter', () => {
    state.pointerOverCanvas = true;
    updateCanvasCursor();
  });

  photoCanvas.addEventListener('pointerleave', () => {
    state.pointerOverCanvas = false;
    if (state.gestureMode === 'none') {
      photoCanvas.classList.remove('cursor-grab', 'cursor-grabbing');
    }
  });

  photoCanvas.addEventListener('contextmenu', (ev) => {
    if (state.offscreen) ev.preventDefault();
  });

  // Prevent Safari legacy gesture zoom over the canvas
  photoCanvas.addEventListener('gesturestart', (ev) => ev.preventDefault());
  photoCanvas.addEventListener('gesturechange', (ev) => ev.preventDefault());

  photoCanvas.addEventListener('pointerdown', (ev) => {
    if (!state.offscreen || !state.viewport) return;
    ev.preventDefault();
    try {
      photoCanvas.setPointerCapture(ev.pointerId);
    } catch {
      // Synthetic pointer events may not support capture
    }

    const screenPt = getCanvasScreenPoint(ev);
    setCanvasInteracting(true);
    state.activePointers.set(ev.pointerId, {
      x: screenPt.x,
      y: screenPt.y,
      pointerType: ev.pointerType,
    });

    // Two or more pointers -> two-finger pinch zoom & drag pan
    if (state.activePointers.size >= 2) {
      if (state.gestureMode === 'draw') {
        restoreDrawSnapshot();
        state.dragMode = null;
        state.activeDrawPointerId = null;
        hideLoupe();
      }
      state.gestureMode = 'pinch';
      state.pinchPrev = getTwoPointerPinchState();
      updateCanvasCursor();
      drawCanvas();
      return;
    }

    // Mouse pan: middle button (1), right button (2), or Space + left button (0)
    const isMousePan =
      ev.pointerType !== 'touch' &&
      (ev.button === 1 || ev.button === 2 || (state.spacePressed && ev.button === 0));
    if (isMousePan) {
      state.gestureMode = 'pan';
      state.panPrev = { x: screenPt.x, y: screenPt.y };
      updateCanvasCursor();
      return;
    }

    // Ignore non-primary mouse buttons
    if (ev.pointerType === 'mouse' && ev.button !== 0) return;

    const normPt = D.screenToNorm(screenPt.x, screenPt.y, state.viewport, true);
    const hitRadius =
      ev.pointerType === 'touch' ? HANDLE_HIT_RADIUS_TOUCH : HANDLE_HIT_RADIUS_MOUSE;

    saveDrawSnapshot();
    state.activeDrawPointerId = ev.pointerId;
    state.activeDrawPointerType = ev.pointerType || 'mouse';
    state.drawStartScreen = { x: screenPt.x, y: screenPt.y };

    // 1. Check endpoint handle drag (constant screen hit-area >= 44px)
    const hitHandle = hitTestLineHandle(screenPt.x, screenPt.y, hitRadius);
    if (hitHandle) {
      state.gestureMode = 'draw';
      state.dragMode = hitHandle;
      const anchorNorm =
        hitHandle === 'start'
          ? { x: state.line.x0, y: state.line.y0 }
          : { x: state.line.x1, y: state.line.y1 };
      const anchorScreen = D.normToScreen(anchorNorm.x, anchorNorm.y, state.viewport);
      showLoupeAt(anchorNorm, { x: anchorScreen.sx, y: anchorScreen.sy });
      updateCanvasCursor();
      drawCanvas();
      return;
    }

    // 2. If user previously tapped a start point, complete the line (2-tap mode)
    if (state.pendingTapStart) {
      const startScreen = D.normToScreen(
        state.pendingTapStart.x,
        state.pendingTapStart.y,
        state.viewport
      );
      const distScreen = Math.hypot(screenPt.x - startScreen.sx, screenPt.y - startScreen.sy);
      if (distScreen >= 14) {
        state.line = {
          x0: state.pendingTapStart.x,
          y0: state.pendingTapStart.y,
          x1: normPt.x,
          y1: normPt.y,
        };
        state.pendingTapStart = null;
        state.gestureMode = 'draw';
        state.dragMode = 'end';
        showLoupeAt(normPt, screenPt);
        updateCanvasCursor();
        drawCanvas();
        return;
      }
    }

    // 3. Start drawing a new line
    state.gestureMode = 'draw';
    state.dragMode = 'new';
    state.lastAnalysis = null;
    state.line = { x0: normPt.x, y0: normPt.y, x1: normPt.x, y1: normPt.y };
    updateCanvasCursor();
    drawCanvas();
  });

  photoCanvas.addEventListener('pointermove', (ev) => {
    if (!state.offscreen || !state.viewport) return;
    const screenPt = getCanvasScreenPoint(ev);

    if (state.gestureMode === 'none') {
      if (ev.pointerType === 'mouse') {
        updateCanvasCursor(screenPt);
      }
      return;
    }

    if (!state.activePointers.has(ev.pointerId)) return;
    ev.preventDefault();
    state.activePointers.set(ev.pointerId, {
      x: screenPt.x,
      y: screenPt.y,
      pointerType: ev.pointerType,
    });

    if (state.gestureMode === 'pinch') {
      const nextPinch = getTwoPointerPinchState();
      if (nextPinch && state.pinchPrev) {
        state.viewport = D.pinchViewport(state.viewport, state.pinchPrev, nextPinch);
        state.pinchPrev = nextPinch;
        updateZoomControls();
        drawCanvas();
      }
      return;
    }

    if (state.gestureMode === 'pan' && state.panPrev) {
      const dx = screenPt.x - state.panPrev.x;
      const dy = screenPt.y - state.panPrev.y;
      state.viewport = D.panViewport(state.viewport, dx, dy);
      state.panPrev = { x: screenPt.x, y: screenPt.y };
      updateZoomControls();
      drawCanvas();
      return;
    }

    if (
      state.gestureMode === 'draw' &&
      ev.pointerId === state.activeDrawPointerId &&
      state.dragMode &&
      state.line
    ) {
      const normPt = D.screenToNorm(screenPt.x, screenPt.y, state.viewport, true);
      if (state.dragMode === 'start') {
        state.line.x0 = normPt.x;
        state.line.y0 = normPt.y;
      } else {
        state.line.x1 = normPt.x;
        state.line.y1 = normPt.y;
      }

      if (state.dragMode === 'new') {
        const moved = state.drawStartScreen
          ? Math.hypot(
              screenPt.x - state.drawStartScreen.x,
              screenPt.y - state.drawStartScreen.y
            )
          : 0;
        if (moved >= 4) {
          showLoupeAt(normPt, screenPt);
        }
      } else {
        showLoupeAt(normPt, screenPt);
      }

      drawCanvas();
    }
  });

  function finishLineGesture() {
    if (!state.dragMode || !state.line || !state.viewport) return;
    const mode = state.dragMode;
    state.dragMode = null;
    state.drawSnapshot = null;

    const p0 = D.normToScreen(state.line.x0, state.line.y0, state.viewport);
    const p1 = D.normToScreen(state.line.x1, state.line.y1, state.viewport);
    const screenDist = Math.hypot(p1.sx - p0.sx, p1.sy - p0.sy);
    const imgDist = Math.hypot(
      (state.line.x1 - state.line.x0) * (state.viewport.imgW - 1),
      (state.line.y1 - state.line.y0) * (state.viewport.imgH - 1)
    );

    if (mode === 'new' && screenDist < 14 && imgDist < 16) {
      // Short tap: keep as start anchor for tap-then-tap workflow
      state.pendingTapStart = { x: state.line.x0, y: state.line.y0 };
      state.line = null;
      setCanvasStatus('status.tapSecondEnd');
      drawCanvas();
      return;
    }

    state.pendingTapStart = null;
    canvasGuide.hidden = true;
    clearLineBtn.hidden = false;
    runLineAnalysis();
  }

  function handlePointerEnd(ev) {
    state.activePointers.delete(ev.pointerId);
    if (state.activePointers.size === 0) {
      setCanvasInteracting(false);
    }
    try {
      if (photoCanvas.hasPointerCapture(ev.pointerId)) {
        photoCanvas.releasePointerCapture(ev.pointerId);
      }
    } catch {
      // Ignore release errors on synthetic events
    }

    if (state.gestureMode === 'pinch') {
      state.pinchPrev = null;
      state.gestureMode = state.activePointers.size === 0 ? 'none' : 'pinch-cooldown';
      updateCanvasCursor();
      return;
    }

    if (state.gestureMode === 'pinch-cooldown') {
      if (state.activePointers.size === 0) {
        state.gestureMode = 'none';
        updateCanvasCursor();
      }
      return;
    }

    if (state.gestureMode === 'pan') {
      state.panPrev = null;
      state.gestureMode = 'none';
      updateCanvasCursor();
      return;
    }

    if (state.gestureMode === 'draw' && ev.pointerId === state.activeDrawPointerId) {
      hideLoupe();
      state.gestureMode = 'none';
      state.activeDrawPointerId = null;
      updateCanvasCursor();
      if (ev.type === 'pointercancel') {
        restoreDrawSnapshot();
        state.dragMode = null;
        drawCanvas();
        return;
      }
      finishLineGesture();
    }
  }

  photoCanvas.addEventListener('pointerup', handlePointerEnd);
  photoCanvas.addEventListener('pointercancel', handlePointerEnd);

  // Wheel / Trackpad pinch (ctrl+wheel) & two-finger trackpad scroll pan over the canvas
  photoCanvas.addEventListener(
    'wheel',
    (ev) => {
      if (!state.offscreen || !state.viewport) return;
      // Prevent page scroll/browser zoom only while the pointer is over the canvas
      ev.preventDefault();

      const vp = state.viewport;
      const screenPt = getCanvasScreenPoint(ev);
      const unitScale =
        ev.deltaMode === 1 ? 16 : ev.deltaMode === 2 ? vp.viewH : 1;
      const dx = ev.deltaX * unitScale;
      const dy = ev.deltaY * unitScale;

      if (ev.ctrlKey || ev.metaKey) {
        // Trackpad pinch or Ctrl+wheel -> zoom around cursor
        const factor = Math.exp(-clamp(dy, -160, 160) * 0.012);
        state.viewport = D.zoomViewportAt(vp, vp.zoom * factor, screenPt.x, screenPt.y);
      } else {
        const hasHorizontal = Math.abs(ev.deltaX) > 0;
        const absY = Math.abs(ev.deltaY);
        const isDiscreteMouseWheel =
          ev.deltaMode !== 0 ||
          (absY >= 40 &&
            (absY % 10 === 0 ||
              (typeof ev.wheelDeltaY === 'number' &&
                ev.wheelDeltaY !== 0 &&
                ev.wheelDeltaY % 120 === 0)));

        if (hasHorizontal || (vp.zoom > 1.001 && !isDiscreteMouseWheel)) {
          // Plain two-finger trackpad scroll -> pan
          state.viewport = D.panViewport(vp, -dx, -dy);
        } else {
          // Regular mouse wheel -> zoom around cursor
          const factor = Math.exp(-clamp(dy, -240, 240) * 0.0022);
          state.viewport = D.zoomViewportAt(vp, vp.zoom * factor, screenPt.x, screenPt.y);
        }
      }

      updateZoomControls();
      drawCanvas();
    },
    { passive: false }
  );

  // Spacebar hold for mouse drag pan
  function isTextOrMenuTarget(el) {
    if (!el || el === document.body || el === photoCanvas) return false;
    const tag = el.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      return true;
    }
    return Boolean(el.closest && el.closest('.dropdown-menu'));
  }

  window.addEventListener('keydown', (ev) => {
    if (ev.code !== 'Space') return;
    if (!state.offscreen || !state.pointerOverCanvas) return;
    if (isTextOrMenuTarget(ev.target) || isTextOrMenuTarget(document.activeElement)) {
      return;
    }
    ev.preventDefault();
    if (!state.spacePressed) {
      state.spacePressed = true;
      updateCanvasCursor();
    }
  });

  window.addEventListener('keyup', (ev) => {
    if (ev.code !== 'Space') return;
    if (state.spacePressed) {
      state.spacePressed = false;
      updateCanvasCursor();
    }
  });

  window.addEventListener('blur', () => {
    if (state.spacePressed) {
      state.spacePressed = false;
      updateCanvasCursor();
    }
  });

  // Zoom overlay buttons (+, -, Fit)
  function zoomByCenter(multiplier) {
    if (!state.offscreen || !state.viewport) return;
    const vp = state.viewport;
    state.viewport = D.zoomViewportAt(vp, vp.zoom * multiplier, vp.viewW / 2, vp.viewH / 2);
    updateZoomControls();
    drawCanvas();
  }

  zoomInBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (ev.detail > 0) ev.currentTarget.blur();
    zoomByCenter(ZOOM_STEP);
  });

  zoomOutBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (ev.detail > 0) ev.currentTarget.blur();
    zoomByCenter(1 / ZOOM_STEP);
  });

  zoomResetBtn.addEventListener('click', (ev) => {
    ev.stopPropagation();
    if (ev.detail > 0) ev.currentTarget.blur();
    if (!state.offscreen || !state.viewport) return;
    state.viewport = D.createFitViewport(
      state.viewport.imgW,
      state.viewport.imgH,
      state.viewport.viewW,
      state.viewport.viewH
    );
    updateZoomControls();
    drawCanvas();
  });

  // --- Pixel Sampling Along Line (Full-Resolution Image Space, Zoom-Independent) ---

  function sampleLinePixels() {
    const off = state.offscreen;
    const octx = off.getContext('2d', { willReadFrequently: true });
    const ow = off.width;
    const oh = off.height;

    const { x0, y0, x1, y1, dx, dy, len, sampleCount, halfWidth } = D.computeSamplingParams(
      state.line,
      ow,
      oh
    );
    if (len < 12) return [];

    // Read only the padded bounding box around the line from the full-res offscreen canvas
    const pad = halfWidth + 2;
    const minX = clamp(Math.floor(Math.min(x0, x1) - pad), 0, ow - 1);
    const minY = clamp(Math.floor(Math.min(y0, y1) - pad), 0, oh - 1);
    const maxX = clamp(Math.ceil(Math.max(x0, x1) + pad), 0, ow - 1);
    const maxY = clamp(Math.ceil(Math.max(y0, y1) + pad), 0, oh - 1);
    const boxW = Math.max(1, maxX - minX + 1);
    const boxH = Math.max(1, maxY - minY + 1);
    const imgData = octx.getImageData(minX, minY, boxW, boxH).data;

    const tx = dx / len;
    const ty = dy / len;
    const nx = -ty;
    const ny = tx;

    const samples = new Array(sampleCount);

    for (let i = 0; i < sampleCount; i++) {
      const t = i / (sampleCount - 1);
      const cx = x0 + dx * t;
      const cy = y0 + dy * t;

      const stripPixels = [];
      for (let d = -halfWidth; d <= halfWidth; d++) {
        const px = Math.round(cx + nx * d);
        const py = Math.round(cy + ny * d);
        if (px < minX || px > maxX || py < minY || py > maxY) continue;
        const idx = ((py - minY) * boxW + (px - minX)) * 4;
        const r = imgData[idx];
        const g = imgData[idx + 1];
        const b = imgData[idx + 2];
        const luma = 0.299 * r + 0.587 * g + 0.114 * b;
        stripPixels.push({ r, g, b, luma });
      }

      if (stripPixels.length === 0) {
        samples[i] = { r: 128, g: 128, b: 128 };
        continue;
      }

      // Trimmed mean: discard brightest 20% in the perpendicular strip to suppress specular glare
      stripPixels.sort((a, b) => a.luma - b.luma);
      const keepCount = Math.max(1, Math.ceil(stripPixels.length * 0.8));
      let sr = 0;
      let sg = 0;
      let sb = 0;
      for (let k = 0; k < keepCount; k++) {
        sr += stripPixels[k].r;
        sg += stripPixels[k].g;
        sb += stripPixels[k].b;
      }
      samples[i] = {
        r: Math.round(sr / keepCount),
        g: Math.round(sg / keepCount),
        b: Math.round(sb / keepCount),
      };
    }

    return samples;
  }

  function runLineAnalysis() {
    const samples = sampleLinePixels();
    const result = D.analyzeLineSamples(samples);
    state.lastAnalysis = result;

    if (!result.ok) {
      setCanvasStatus(result.errorCode === 'lineTooShort' ? 'status.lineTooShort' : 'status.tracePrompt');
      drawCanvas();
      return;
    }

    state.sourceMode = 'photo';
    state.bodyType = result.body.type === 'blue' ? 'blue' : 'beige';

    if ([4, 5, 6].includes(result.detectedCount)) {
      state.bandCount = result.detectedCount;
      state.bands = result.bandColors.slice();
    } else if (result.detectedCount > 0) {
      // Partial detection: fit into 4-band (or current count) so user can tweak the rest
      const target = result.detectedCount <= 4 ? 4 : result.detectedCount === 5 ? 5 : 6;
      state.bandCount = target;
      const fallback = DEFAULT_BANDS[target];
      const merged = [];
      for (let i = 0; i < target; i++) {
        merged.push(result.bandColors[i] || fallback[i]);
      }
      state.bands = merged;
    }

    setCanvasStatus(
      result.detectedCount === 1 ? 'status.detectedBandOne' : 'status.detectedBands',
      { count: result.detectedCount }
    );
    renderAnalysisMeta(result);
    drawCanvas();
    renderAll({ staggerChips: true });
  }

  function renderAnalysisMeta(result) {
    const raw = result.body.rawRgb;
    const bodyText =
      t(`analysisMeta.bodyTypes.${result.body.type}`) || t('analysisMeta.bodyTypes.default');
    const oriKey =
      result.orientation.reason === 'tolerance-metallic' ||
      result.orientation.reason === 'gap-asymmetry' ||
      result.orientation.reason === 'color-rules'
        ? result.orientation.reason
        : 'ambiguous';
    const oriText = t(`analysisMeta.orientation.${oriKey}`);
    const bodyPrefix = t('analysisMeta.bodyPrefix');
    const countText = t('analysisMeta.detectedCount', { count: result.detectedCount });

    analysisMeta.innerHTML = `
      <span><span class="meta-swatch" style="background:rgb(${raw.r},${raw.g},${raw.b})"></span>${bodyPrefix}: ${bodyText}</span>
      <span>${countText}</span>
      <span>${oriText}</span>
    `;
    analysisMeta.hidden = false;
  }

  // --- Rendering Result, SVG Preview, Custom Dropdown Chips, Hints ---

  function renderAll(animOpts = {}) {
    renderSegmentedControl();
    renderReadout();
    renderResistorSvg();
    renderBandChips(animOpts);
    renderHints();
    state.hasInitialRendered = true;
  }

  function renderSegmentedControl() {
    for (const btn of segButtons) {
      const c = Number(btn.dataset.count);
      const active = c === state.bandCount;
      btn.textContent = t('result.bandCountOption', { count: c });
      btn.classList.toggle('active', active);
      btn.setAttribute('aria-checked', String(active));
    }
    modeBadgeEl.textContent =
      state.sourceMode === 'photo' ? t('result.modePhoto') : t('result.modeManual');
    modeBadgeEl.classList.toggle('detected', state.sourceMode === 'photo');

    const highlightReverse =
      state.sourceMode === 'photo' &&
      state.lastAnalysis &&
      state.lastAnalysis.ok &&
      state.lastAnalysis.orientation.ambiguous;
    reverseBtn.classList.toggle('highlight', Boolean(highlightReverse));
  }

  function formatDecodeError(decoded) {
    if (!decoded || !decoded.errorCode) return decoded ? decoded.error || '' : '';
    const p = decoded.errorParams || {};
    return t(`errors.${decoded.errorCode}`, {
      role: p.role ? roleLabel(p.role) : '',
      color: p.color ? colorName(p.color) : '',
    });
  }

  function formatDecodeWarning(item) {
    if (!item || !item.code) return '';
    const p = item.params || {};
    return t(`warnings.${item.code}`, {
      color: p.color ? colorName(p.color) : '',
    });
  }

  function renderReadout() {
    const decoded = D.decodeBands(state.bands);
    if (!decoded.valid) {
      resistanceValueEl.textContent = '—';
      toleranceValueEl.hidden = true;
      tempcoValueEl.hidden = true;
      decodeErrorEl.textContent = formatDecodeError(decoded);
      decodeErrorEl.hidden = false;
      eSeriesRow.hidden = true;
      if (readoutValueWrap) readoutValueWrap.classList.add('is-invalid');
      state.lastReadoutKey = 'invalid';
      return;
    }

    if (readoutValueWrap) readoutValueWrap.classList.remove('is-invalid');
    decodeErrorEl.hidden = true;
    resistanceValueEl.textContent = decoded.formatted;

    if (decoded.formattedTolerance) {
      toleranceValueEl.textContent = decoded.formattedTolerance;
      toleranceValueEl.hidden = false;
    } else {
      toleranceValueEl.hidden = true;
    }

    if (state.bandCount === 6 && decoded.formattedTempco) {
      tempcoValueEl.textContent = decoded.formattedTempco;
      tempcoValueEl.hidden = false;
    } else {
      tempcoValueEl.hidden = true;
    }

    if (decoded.e24 && decoded.e96) {
      eSeriesRow.hidden = false;
      e24Info.innerHTML = formatESeriesHtml('E24', decoded.e24);
      e96Info.innerHTML = formatESeriesHtml('E96', decoded.e96);
    } else {
      eSeriesRow.hidden = true;
    }

    const nextKey = `${decoded.formatted}|${decoded.formattedTolerance || ''}|${decoded.formattedTempco || ''}`;
    if (state.hasInitialRendered && nextKey !== state.lastReadoutKey) {
      safeAnimate(
        resistanceValueEl,
        [
          { transform: 'scale(0.92) rotate(-2deg)' },
          { transform: 'scale(1.07) rotate(1.3deg)', offset: 0.55 },
          { transform: 'scale(1) rotate(0deg)' },
        ],
        { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      drawStrokePath(scribbleCirclePath, 520, 40);
    }
    state.lastReadoutKey = nextKey;
  }

  function formatESeriesHtml(label, match) {
    if (match.exact) {
      return `${label}: <strong>${match.formatted}</strong><span class="eseries-exact">${t('result.eSeriesExactBadge')}</span>`;
    }
    const sign = match.diffPercent > 0 ? '+' : '';
    return t('result.eSeriesNearest', {
      series: label,
      value: match.formatted,
      sign,
      diff: match.diffPercent,
    });
  }

  function renderResistorSvg() {
    const isBlue = state.bodyType === 'blue';
    const bodyFill = isBlue ? '#9ACBE6' : '#F3DEB6';

    // Band x positions inside organic body [62..258]
    const positionsMap = {
      4: [95, 128, 161, 214],
      5: [87, 113, 139, 165, 218],
      6: [83, 107, 131, 155, 195, 223],
    };
    const xs = positionsMap[state.bandCount] || positionsMap[4];
    const bandW = state.bandCount === 4 ? 14 : 12;

    const bodyPath =
      'M74 14 C88 10, 108 15, 160 15 C212 15, 232 10, 246 14 C258 18, 258 50, 246 54 C232 58, 212 53, 160 53 C108 53, 88 58, 74 54 C62 50, 62 18, 74 14 Z';

    const bandRects = state.bands
      .map((colorId, idx) => {
        const c = D.COLOR_MAP[colorId];
        const fill = colorId === 'gold' ? '#D4AA3F' : colorId === 'silver' ? '#BCC3CC' : c ? c.hex : '#ccc';
        const stroke = colorId === 'white' ? '#22244A' : 'rgba(34, 36, 74, 0.25)';
        const shine =
          colorId === 'gold' || colorId === 'silver'
            ? `<rect x="${xs[idx] + 3}" y="12" width="3.5" height="44" fill="#FFFDF7" opacity="0.52" />`
            : '';
        return `<rect x="${xs[idx]}" y="10" width="${bandW}" height="48" fill="${fill}" stroke="${stroke}" stroke-width="0.9" />${shine}`;
      })
      .join('');

    resistorSvg.innerHTML = `
      <defs>
        <clipPath id="resistorBodyClip">
          <path d="${bodyPath}" />
        </clipPath>
      </defs>
      <!-- Flat riso offset shadow -->
      <path d="${bodyPath}" transform="translate(2.5 3.5)" fill="rgba(34, 36, 74, 0.14)" />
      <!-- Slightly organic lead wires -->
      <path d="M12 34 C28 32.5, 45 35.5, 64 34" fill="none" stroke="#22244A" stroke-width="3.6" stroke-linecap="round" />
      <path d="M256 34 C275 32.5, 292 35.5, 308 34" fill="none" stroke="#22244A" stroke-width="3.6" stroke-linecap="round" />
      <!-- Ceramic body -->
      <path d="${bodyPath}" fill="${bodyFill}" />
      <!-- Clipped flat color bands -->
      <g clip-path="url(#resistorBodyClip)">
        ${bandRects}
        <path d="M74 21 C116 19, 204 19, 246 21" fill="none" stroke="#FFFDF7" stroke-width="3.5" stroke-linecap="round" opacity="0.6" />
      </g>
      <!-- Rounded navy ink outline -->
      <path d="${bodyPath}" fill="none" stroke="#22244A" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" />
    `;
  }

  function renderBandChips(animOpts = {}) {
    const roles = D.BAND_ROLES[state.bandCount];
    const closeSet = new Set(
      state.sourceMode === 'photo' && state.lastAnalysis && state.lastAnalysis.ok
        ? state.lastAnalysis.closeCallIndices
        : []
    );

    bandChipsEl.innerHTML = '';

    state.bands.forEach((colorId, idx) => {
      const role = roles[idx];
      const cName = colorName(colorId);
      const rLabel = roleLabel(role);
      const meaning = roleMeaningForColor(colorId, role);
      const isClose = closeSet.has(idx);
      const isOpen = state.openDropdownIndex === idx;
      const swatch = swatchClassAndStyle(colorId);

      const wrap = document.createElement('div');
      wrap.className = 'band-chip-wrap';

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `band-chip-btn${isClose ? ' close-call' : ''}`;
      btn.setAttribute('aria-haspopup', 'listbox');
      btn.setAttribute('aria-expanded', String(isOpen));
      btn.setAttribute(
        'aria-label',
        t('result.chipAriaLabel', { role: rLabel, color: cName, meaning })
      );
      btn.dataset.bandIndex = String(idx);

      btn.innerHTML = `
        <span class="chip-role-row">
          <span class="chip-role">${rLabel}</span>
          ${isClose ? `<span class="chip-warn-dot" title="${t('result.closeCallTitle')}"></span>` : ''}
        </span>
        <span class="chip-color-row">
          <span class="${swatch.cls}"${swatch.bg ? ` style="background:${swatch.bg}"` : ''}></span>
          <span class="chip-name">${cName}</span>
          <svg class="chip-chevron" viewBox="0 0 16 12" aria-hidden="true">
            <path d="M2.5 3.4 C4.8 5.5, 6.5 7.4, 8 8.6 C9.5 7.4, 11.2 5.5, 13.5 3.4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
          </svg>
        </span>
        <span class="chip-meaning">${meaning}</span>
      `;

      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        toggleDropdown(idx);
      });

      btn.addEventListener('keydown', (ev) => handleChipKeyDown(ev, idx));

      wrap.appendChild(btn);

      if (isOpen) {
        const menu = buildDropdownMenu(idx, role, colorId);
        wrap.appendChild(menu);
      }

      bandChipsEl.appendChild(wrap);

      if (animOpts.staggerChips) {
        const restRot = idx % 2 === 0 ? '-0.45deg' : '0.35deg';
        safeAnimate(
          btn,
          [
            { opacity: 0, transform: `translateY(10px) scale(0.92) rotate(${restRot})` },
            { opacity: 1, transform: `translateY(-2px) scale(1.03) rotate(${restRot})`, offset: 0.65 },
            { opacity: 1, transform: `translateY(0) scale(1) rotate(${restRot})` },
          ],
          {
            duration: 340,
            delay: idx * 48,
            easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
            fill: 'backwards',
          }
        );
      } else if (animOpts.wiggleBandIndex === idx) {
        const restRot = idx % 2 === 0 ? '-0.45deg' : '0.35deg';
        safeAnimate(
          btn,
          [
            { transform: `rotate(${restRot}) scale(1)` },
            { transform: 'rotate(-3.2deg) scale(1.04)', offset: 0.28 },
            { transform: 'rotate(2.6deg) scale(1.02)', offset: 0.58 },
            { transform: 'rotate(-1.1deg) scale(1)', offset: 0.82 },
            { transform: `rotate(${restRot}) scale(1)` },
          ],
          { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
        );
      }
    });
  }

  function getOrderedOptionsForRole(role) {
    const standard = [];
    const nonstandard = [];
    for (const c of D.COLORS) {
      if (isColorStandardForRole(c.id, role)) {
        standard.push({ color: c, standard: true });
      } else {
        nonstandard.push({ color: c, standard: false });
      }
    }
    return { standard, nonstandard, all: standard.concat(nonstandard) };
  }

  function buildDropdownMenu(bandIdx, role, selectedColorId) {
    const { standard, nonstandard, all } = getOrderedOptionsForRole(role);
    const menu = document.createElement('div');
    menu.className = 'dropdown-menu';
    menu.setAttribute('role', 'listbox');
    menu.setAttribute('aria-label', t('result.dropdownAriaLabel', { role: roleLabel(role) }));
    menu.tabIndex = -1;

    let optCounter = 0;
    const appendItem = (item) => {
      const idxInMenu = optCounter++;
      const c = item.color;
      const swatch = swatchClassAndStyle(c.id);
      const opt = document.createElement('button');
      opt.type = 'button';
      opt.className = `dropdown-option${item.standard ? '' : ' nonstandard'}${
        idxInMenu === state.focusedOptionIndex ? ' focused' : ''
      }`;
      opt.setAttribute('role', 'option');
      opt.setAttribute('aria-selected', String(c.id === selectedColorId));
      opt.dataset.colorId = c.id;
      opt.dataset.optIndex = String(idxInMenu);

      opt.innerHTML = `
        <span class="${swatch.cls}"${swatch.bg ? ` style="background:${swatch.bg}"` : ''}></span>
        <span class="opt-name">${colorName(c.id)}</span>
        <span class="opt-val">${roleMeaningForColor(c.id, role)}</span>
        <svg class="opt-sparkle" viewBox="0 0 36 36" aria-hidden="true"><use href="#doodle-sparkle-ink" /></svg>
      `;

      opt.addEventListener('click', (ev) => {
        ev.stopPropagation();
        selectBandColor(bandIdx, c.id);
      });
      menu.appendChild(opt);
    };

    standard.forEach(appendItem);
    if (nonstandard.length > 0) {
      const div = document.createElement('div');
      div.className = 'dropdown-divider';
      div.setAttribute('role', 'separator');
      menu.appendChild(div);
      nonstandard.forEach(appendItem);
    }

    // Keep keyboard support inside the open listbox
    menu.addEventListener('keydown', (ev) => handleMenuKeyDown(ev, bandIdx, all));
    return menu;
  }

  function toggleDropdown(bandIdx) {
    if (state.openDropdownIndex === bandIdx) {
      closeDropdown();
      return;
    }
    const role = D.BAND_ROLES[state.bandCount][bandIdx];
    const { all } = getOrderedOptionsForRole(role);
    const currentIdx = all.findIndex((o) => o.color.id === state.bands[bandIdx]);
    state.openDropdownIndex = bandIdx;
    state.focusedOptionIndex = currentIdx >= 0 ? currentIdx : 0;
    renderBandChips();

    const menu = bandChipsEl.querySelector('.dropdown-menu');
    if (menu) {
      // Keep popover strictly within viewport horizontally at all widths
      const rect = menu.getBoundingClientRect();
      const pad = 10;
      if (rect.right > window.innerWidth - pad) {
        menu.classList.add('align-right');
        const rect2 = menu.getBoundingClientRect();
        if (rect2.left < pad) {
          menu.style.right = `${Math.round(rect2.left - pad)}px`;
        }
      }
      menu.focus({ preventScroll: true });
      safeAnimate(
        menu,
        [
          { opacity: 0, transform: 'translateY(-6px) scale(0.96)' },
          { opacity: 1, transform: 'translateY(0) scale(1)' },
        ],
        { duration: 170, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      const activeOpt = menu.querySelector('.dropdown-option.focused');
      if (activeOpt) activeOpt.scrollIntoView({ block: 'nearest' });
    }
  }

  function closeDropdown(restoreFocusIndex = -1) {
    if (state.openDropdownIndex === -1) return;
    state.openDropdownIndex = -1;
    state.focusedOptionIndex = -1;
    renderBandChips();
    if (restoreFocusIndex >= 0) {
      const btn = bandChipsEl.querySelector(
        `.band-chip-btn[data-band-index="${restoreFocusIndex}"]`
      );
      if (btn) btn.focus();
    }
  }

  function handleChipKeyDown(ev, bandIdx) {
    if (ev.key === 'ArrowDown' || ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      toggleDropdown(bandIdx);
    }
  }

  function handleMenuKeyDown(ev, bandIdx, allOptions) {
    if (ev.key === 'Escape') {
      ev.preventDefault();
      closeDropdown(bandIdx);
      return;
    }
    if (ev.key === 'ArrowDown') {
      ev.preventDefault();
      state.focusedOptionIndex = (state.focusedOptionIndex + 1) % allOptions.length;
      updateFocusedOption();
      return;
    }
    if (ev.key === 'ArrowUp') {
      ev.preventDefault();
      state.focusedOptionIndex =
        (state.focusedOptionIndex - 1 + allOptions.length) % allOptions.length;
      updateFocusedOption();
      return;
    }
    if (ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      const chosen = allOptions[state.focusedOptionIndex];
      if (chosen) selectBandColor(bandIdx, chosen.color.id);
    }
  }

  function updateFocusedOption() {
    const opts = bandChipsEl.querySelectorAll('.dropdown-option');
    opts.forEach((el, i) => {
      const isFocused = i === state.focusedOptionIndex;
      el.classList.toggle('focused', isFocused);
      if (isFocused) el.scrollIntoView({ block: 'nearest' });
    });
  }

  function selectBandColor(bandIdx, colorId) {
    state.bands[bandIdx] = colorId;
    // Clear close-call warning on manually corrected band
    if (state.lastAnalysis && state.lastAnalysis.ok) {
      state.lastAnalysis.closeCallIndices = state.lastAnalysis.closeCallIndices.filter(
        (i) => i !== bandIdx
      );
    }
    state.openDropdownIndex = -1;
    state.focusedOptionIndex = -1;
    renderAll({ wiggleBandIndex: bandIdx });

    const btn = bandChipsEl.querySelector(`.band-chip-btn[data-band-index="${bandIdx}"]`);
    if (btn) btn.focus();
  }

  function renderHints() {
    const lines = [];
    const decoded = D.decodeBands(state.bands);

    if (state.sourceMode === 'photo' && state.lastAnalysis && state.lastAnalysis.ok) {
      const res = state.lastAnalysis;
      const roles = D.BAND_ROLES[state.bandCount];

      if (![4, 5, 6].includes(res.detectedCount)) {
        lines.push(
          t(res.detectedCount === 1 ? 'hints.unexpectedCountOne' : 'hints.unexpectedCount', {
            count: res.detectedCount,
          })
        );
      }

      if (res.closeCallIndices.length > 0) {
        const items = res.closeCallIndices
          .filter((i) => i < roles.length && res.bands[i])
          .map((i) => {
            const b = res.bands[i];
            return t('hints.closeCallItem', {
              role: roleLabel(roles[i]),
              c1: colorName(b.classification.color),
              c2: colorName(b.classification.runnerUp),
            });
          });
        if (items.length > 0) {
          lines.push(t('hints.closeCall', { items: items.join(t('hints.listSep')) }));
        }
      }

      if (res.orientation.ambiguous) {
        lines.push(t('hints.ambiguousOrientation'));
      }
    }

    if (decoded.valid && Array.isArray(decoded.warningItems) && decoded.warningItems.length > 0) {
      for (const item of decoded.warningItems) {
        const msg = formatDecodeWarning(item);
        if (msg) lines.push(msg);
      }
    }

    if (lines.length === 0) {
      hintBoxEl.hidden = true;
      hintBoxEl.innerHTML = '';
      return;
    }

    hintBoxEl.hidden = false;
    hintBoxEl.innerHTML = lines.map((line) => `<p>${line}</p>`).join('');
  }

  // --- Controls Event Handlers ---

  langButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.lang;
      if (next && next !== state.lang) {
        setLanguage(next, { persist: true });
      }
    });
  });

  tipsToggleBtn.addEventListener('click', () => {
    const expanded = tipsToggleBtn.getAttribute('aria-expanded') === 'true';
    tipsToggleBtn.setAttribute('aria-expanded', String(!expanded));
    tipsPopover.hidden = expanded;
    if (!expanded) {
      safeAnimate(
        tipsPopover,
        [
          { opacity: 0, transform: 'translateY(-8px) scale(0.98) rotate(-0.2deg)' },
          { opacity: 1, transform: 'translateY(0) scale(1) rotate(-0.2deg)' },
        ],
        { duration: 220, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
    }
  });

  if (idleJokeNextBtn) {
    idleJokeNextBtn.addEventListener('click', () => {
      showIdleJoke(currentJokeIdx + 1, true);
      startJokeRotation();
    });
  }

  if (resistorMascotBtn) {
    resistorMascotBtn.addEventListener('click', () => {
      safeAnimate(
        resistorMascotBtn,
        [
          { transform: 'scale(1) rotate(0deg)' },
          { transform: 'scale(1.08, 0.93) rotate(-3deg)', offset: 0.3 },
          { transform: 'scale(0.96, 1.05) rotate(2.5deg)', offset: 0.65 },
          { transform: 'scale(1) rotate(0deg)' },
        ],
        { duration: 360, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
      );
      showIdleJoke(currentJokeIdx + 1, true);
      startJokeRotation();
    });
  }

  cameraBtn.addEventListener('click', () => cameraInput.click());
  fileBtn.addEventListener('click', () => fileInput.click());
  replacePhotoBtn.addEventListener('click', () => fileInput.click());

  cameraInput.addEventListener('change', (ev) => {
    if (ev.target.files && ev.target.files[0]) {
      loadImageFile(ev.target.files[0]);
      ev.target.value = '';
    }
  });

  fileInput.addEventListener('change', (ev) => {
    if (ev.target.files && ev.target.files[0]) {
      loadImageFile(ev.target.files[0]);
      ev.target.value = '';
    }
  });

  // Drag & drop on dropZone and canvasStage
  for (const target of [dropZone, canvasStage]) {
    target.addEventListener('dragover', (ev) => {
      ev.preventDefault();
      dropZone.classList.add('drag-over');
    });
    target.addEventListener('dragleave', () => {
      dropZone.classList.remove('drag-over');
    });
    target.addEventListener('drop', (ev) => {
      ev.preventDefault();
      dropZone.classList.remove('drag-over');
      const file = ev.dataTransfer && ev.dataTransfer.files && ev.dataTransfer.files[0];
      if (file) loadImageFile(file);
    });
  }

  clearLineBtn.addEventListener('click', () => {
    state.line = null;
    state.pendingTapStart = null;
    state.lastAnalysis = null;
    state.dragMode = null;
    state.gestureMode = 'none';
    hideLoupe();
    clearLineBtn.hidden = true;
    canvasGuide.hidden = false;
    analysisMeta.hidden = true;
    setCanvasStatus('status.tracePrompt');
    drawCanvas();
    renderHints();
  });

  segButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextCount = Number(btn.dataset.count);
      if (nextCount === state.bandCount) return;

      const prev = state.bands.slice();
      state.bandCount = nextCount;
      state.openDropdownIndex = -1;

      if (nextCount === 4) {
        // Drop 3rd digit (or tempco) cleanly
        if (prev.length >= 5) {
          state.bands = [prev[0], prev[1], prev[3], prev[4]];
        } else {
          state.bands = DEFAULT_BANDS[4].slice();
        }
      } else if (nextCount === 5) {
        if (prev.length === 4) {
          state.bands = [prev[0], prev[1], 'black', prev[2], prev[3]];
        } else if (prev.length === 6) {
          state.bands = prev.slice(0, 5);
        }
      } else if (nextCount === 6) {
        if (prev.length === 5) {
          state.bands = prev.concat(['brown']);
        } else if (prev.length === 4) {
          state.bands = [prev[0], prev[1], 'black', prev[2], prev[3], 'brown'];
        }
      }

      renderAll();
    });
  });

  reverseBtn.addEventListener('click', () => {
    state.bands.reverse();
    if (state.lastAnalysis && state.lastAnalysis.ok) {
      state.lastAnalysis.orientation.reversed = !state.lastAnalysis.orientation.reversed;
      state.lastAnalysis.orientation.ambiguous = false;
      state.lastAnalysis.bands = state.lastAnalysis.bands.slice().reverse();
      state.lastAnalysis.closeCallIndices = state.lastAnalysis.closeCallIndices.map(
        (idx) => state.bandCount - 1 - idx
      );
      drawCanvas();
    }
    state.openDropdownIndex = -1;
    renderAll({ staggerChips: true });
    safeAnimate(
      resistorSvg,
      [
        { transform: 'scaleX(1)' },
        { transform: 'scaleX(0.84) rotate(-1.5deg)', offset: 0.45 },
        { transform: 'scaleX(1)' },
      ],
      { duration: 300, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' }
    );
  });

  // Close open dropdown on outside click
  document.addEventListener('click', () => {
    if (state.openDropdownIndex !== -1) {
      closeDropdown();
    }
  });

  window.addEventListener('resize', () => {
    if (state.offscreen) {
      resizeDisplayCanvas();
      drawCanvas();
    }
  });

  // --- Page Intro (waits for Google Fonts with a short timeout so text never jumps) ---

  function clearIntroVeil() {
    if (window.__introTimer) {
      clearTimeout(window.__introTimer);
      window.__introTimer = 0;
    }
    if (window.__introSkipEarly) {
      removeEventListener('pointerdown', window.__introSkipEarly, true);
      removeEventListener('keydown', window.__introSkipEarly, true);
      removeEventListener('touchstart', window.__introSkipEarly, true);
      window.__introSkipEarly = null;
    }
    document.documentElement.classList.remove('intro');
  }

  function animateHeaderRule(duration = 480) {
    if (!appHeader || prefersReducedMotion()) return;
    const start = performance.now();
    appHeader.style.setProperty('--header-rule-draw', '0');
    const step = (now) => {
      const t = clamp((now - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      appHeader.style.setProperty('--header-rule-draw', eased.toFixed(4));
      if (t < 1) {
        requestAnimationFrame(step);
      } else {
        appHeader.style.removeProperty('--header-rule-draw');
      }
    };
    requestAnimationFrame(step);
  }

  function playIntro() {
    if (prefersReducedMotion() || window.__introSkipped) {
      clearIntroVeil();
      return;
    }

    const waitFonts = (() => {
      const fonts = document.fonts;
      if (!fonts || typeof fonts.load !== 'function') return Promise.resolve();
      const titleSample = t('header.title');
      const subSample = t('header.subtitle');
      const loads =
        state.lang === 'en'
          ? [
              fonts.load('400 28px "Patrick Hand"', titleSample),
              fonts.load('600 15px "Quicksand"', subSample),
              fonts.load('700 32px "Quicksand"', '1kΩ±5%E24E96'),
            ]
          : [
              fonts.load('400 28px "Yomogi"', titleSample),
              fonts.load('500 15px "Zen Kaku Gothic New"', subSample),
              fonts.load('700 32px "Quicksand"', '1kΩ±5%E24E96'),
            ];
      if (fonts.ready && typeof fonts.ready.then === 'function') {
        loads.push(fonts.ready);
      }
      return Promise.race([
        Promise.allSettled(loads),
        new Promise((resolve) => setTimeout(resolve, 700)),
      ]);
    })();

    waitFonts.then(() => {
      if (prefersReducedMotion() || window.__introSkipped) {
        clearIntroVeil();
        return;
      }
      clearIntroVeil();

      // 1. Wavy header rule draws left -> right
      animateHeaderRule(500);

      // 2. Header resistor doodle, title & actions settle gently
      safeAnimate(
        headerDoodle,
        [
          { opacity: 0, transform: 'translateY(8px) scale(0.86) rotate(-10deg)' },
          { opacity: 1, transform: 'translateY(0) scale(1) rotate(-3deg)' },
        ],
        { duration: 420, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
      );

      safeAnimate(
        headerTitleWrap,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 380, delay: 40, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
      );

      safeAnimate(
        headerActions,
        [
          { opacity: 0, transform: 'translateY(8px)' },
          { opacity: 1, transform: 'translateY(0)' },
        ],
        { duration: 380, delay: 110, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
      );

      // 3. Leaf-green crayon title underline draws in
      drawStrokePath(titleUnderlinePath, 540, 140);

      // 4. Title sparkle twinkles once
      safeAnimate(
        titleSparkle,
        [
          { opacity: 0, transform: 'translateY(-2px) scale(0.45) rotate(-18deg)' },
          { opacity: 1, transform: 'translateY(-2px) scale(1.18) rotate(8deg)', offset: 0.6 },
          { opacity: 1, transform: 'translateY(-2px) scale(1) rotate(0deg)' },
        ],
        { duration: 460, delay: 240, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
      );

      // 5. Cards settle in with a small staggered rise + tilt
      safeAnimate(
        photoCardEl,
        [
          { opacity: 0, transform: 'translateY(16px) rotate(-1.1deg)' },
          { opacity: 1, transform: 'translateY(0) rotate(-0.35deg)' },
        ],
        { duration: 480, delay: 140, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
      );

      safeAnimate(
        resultCardEl,
        [
          { opacity: 0, transform: 'translateY(18px) rotate(0.95deg)' },
          { opacity: 1, transform: 'translateY(0) rotate(0.25deg)' },
        ],
        { duration: 500, delay: 230, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'backwards' }
      );

      // 6. Scribble circle draws around the initial resistance value
      drawStrokePath(scribbleCirclePath, 560, 360);
    });
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stopJokeRotation();
    else startJokeRotation();
  });

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', () => {
      if (prefersReducedMotion()) {
        stopJokeRotation();
        clearIntroVeil();
      } else {
        startJokeRotation();
      }
    });
  }

  // Initial render (manual mode ready immediately)
  applyStaticTranslations();
  renderCanvasStatus();
  showIdleJoke(0, false);
  renderAll();
  playIntro();
  startJokeRotation();
})();

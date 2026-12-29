/* ==========================================================================
   elena yang — ascii twilight preloader (Stage G)

   A full-viewport monospace canvas scene: dusk sky with stars and a crescent
   moon, snowy mountain ridges, and a spiral staff of notes rising through the
   peaks. The scene builds from sparse to dense over ~4.3s, then holds until the
   real page is ready (window load + fonts + first helix frame or its failsafe),
   never dismissing before the animation is fully formed. It dissolves into the
   hero and is skipped by click/tap or any key.

   - runs once per browser session (sessionStorage: elena-intro-seen)
   - skip with ?skipintro (handled by the inline head script)
   - prefers-reduced-motion: full static frame, short hold, no animation
   - grid refits on resize/orientation change (phones get fewer columns and a
     larger font); revealed cells are painted once onto a persistent canvas and
     only a small fx layer (twinkling stars, rising notes) redraws per frame
   ========================================================================== */

(function () {
  'use strict';

  const root = document.documentElement;
  const preloader = document.getElementById('preloader');
  function signalPreloaderDone() {
    document.dispatchEvent(new CustomEvent('site:preloaderdone'));
  }
  if (!preloader) {
    root.classList.remove('intro-pending');
    signalPreloaderDone();
    return;
  }

  /* nothing to do when the inline bootstrap decided the intro is already seen
     or skipped */
  if (!root.classList.contains('intro-pending')) {
    preloader.remove();
    signalPreloaderDone();
    return;
  }

  const sceneCanvas = document.getElementById('preloaderScene');
  const fxCanvas = document.getElementById('preloaderFx');
  const barEl = document.getElementById('preloaderBar');
  const captionEl = document.getElementById('preloaderCaption');
  const skipButton = document.getElementById('preloaderSkip');
  const mainContent = document.getElementById('main-content');

  const reduceMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  /* ---- timing ----------------------------------------------------------- */
  const BUILD_MS = 4300;      // scene is fully formed by here
  const MIN_MS = 4800;        // never starts leaving before this
  const HOLD_MS = 320;        // small beat at 100% before the dissolve
  const FADE_MS = 700;        // matches css .preloader.is-leaving transition
  const REDUCED_MS = 420;     // short static hold for reduced motion
  const MAX_WAIT_MS = 8200;   // failsafe if load/fonts/helix stall

  const BAR_SLOTS = 10;
  const PRE_LEAD = 0.032;     // brief sparkle before each cell settles
  /* bottom 22% of the grid is a reserved message zone: no ASCII is drawn there
     (the CSS .preloader::after band fades the night tone in at its top edge) */
  const MESSAGE_BAND_TOP = 0.78;

  const start = performance.now();
  let finished = false;
  let rafId = 0;
  let pollId = 0;
  let removeTimer = 0;
  let resizeTimer = 0;
  let lastBar = '';
  let lastCaption = '';

  /* ---- load readiness --------------------------------------------------- */
  let pageLoaded = document.readyState === 'complete';
  let fontsReady = !document.fonts || !document.fonts.ready;

  if (!pageLoaded) {
    window.addEventListener('load', () => {
      pageLoaded = true;
    }, { once: true });
  }
  if (!fontsReady) {
    document.fonts.ready
      .then(() => { fontsReady = true; })
      .catch(() => { fontsReady = true; });
  }

  function loadingFraction() {
    let f = 0;
    if (pageLoaded) f += 0.45;
    if (fontsReady) f += 0.15;
    if (!root.classList.contains('helix-pending')) f += 0.4;
    return Math.min(1, f);
  }

  function isReady(elapsed) {
    return loadingFraction() >= 0.999 || elapsed >= MAX_WAIT_MS;
  }

  /* ---- palette ---------------------------------------------------------- */
  function readPalette() {
    const styles = window.getComputedStyle(root);
    const read = (name, fallback) => {
      const value = styles.getPropertyValue(name).trim();
      return value || fallback;
    };
    const night = read('--color-night', '#2B1E33');
    const mauve = read('--color-mauve', '#9A7A94');
    const lilac = read('--color-lilac', '#C9B3C3');
    const blush = read('--color-blush', '#F7D5D0');
    const coral = read('--color-coral', '#D98880');
    return {
      night,
      colors: [
        mauve,
        lilac,
        blush,
        coral,
        withAlpha(mauve, 0.72),
        withAlpha(lilac, 0.62),
        withAlpha(blush, 0.74),
        withAlpha(coral, 0.82),
      ],
    };
  }

  function withAlpha(hex, alpha) {
    const value = String(hex).trim();
    const m = /^#([0-9a-f]{6})$/i.exec(value);
    if (!m) return value;
    const n = parseInt(m[1], 16);
    return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
  }

  const palette = readPalette();
  /* colour slots used by the scene */
  const C_MAUVE = 0;
  const C_LILAC = 1;
  const C_BLUSH = 2;
  const C_CORAL = 3;
  const C_MAUVE_SOFT = 4;
  const C_LILAC_SOFT = 5;
  const C_BLUSH_SOFT = 6;
  const C_CORAL_SOFT = 7;

  /* ---- deterministic noise ---------------------------------------------- */
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function hash01(n) {
    const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
    return s - Math.floor(s);
  }

  /* ---- grid + scene ----------------------------------------------------- */
  let cols = 0;
  let rows = 0;
  let messageTopRow = 0;
  let charW = 8;
  let rowH = 14;
  let fontSize = 12;
  let dpr = 1;
  let cells = [];
  let stars = [];
  let particles = [];
  let preIdx = 0;
  let finalIdx = 0;
  let lastReveal = -1;
  let sceneCtx = null;
  let fxCtx = null;

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function easeInOutQuad(t) {
    return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
  }

  function computeGrid() {
    const w = Math.max(1, window.innerWidth || document.documentElement.clientWidth || 800);
    const h = Math.max(1, window.innerHeight || document.documentElement.clientHeight || 600);
    const phone = w < 720;
    /* phones: fewer columns + larger font */
    fontSize = phone
      ? Math.max(11, Math.min(14, w / 32))
      : Math.max(12, Math.min(16, w / 88));
    /* measure the real advance of the monospace stack */
    const probe = document.createElement('canvas').getContext('2d');
    probe.font = `${fontSize}px ${MONO_FONT}`;
    const measured = probe.measureText('M').width;
    charW = Math.max(fontSize * 0.5, Math.min(fontSize * 0.72, measured || fontSize * 0.6));
    rowH = fontSize * 1.08;
    cols = Math.max(20, Math.ceil(w / charW));
    rows = Math.max(14, Math.ceil(h / rowH));
    messageTopRow = Math.floor(rows * MESSAGE_BAND_TOP);
    dpr = Math.min(phone ? 1.5 : 2, window.devicePixelRatio || 1);
    return { w, h };
  }

  const MONO_FONT = '"SFMono-Regular", Consolas, "Liberation Mono", "Courier New", monospace';

  function setupCanvas(canvas, w, h) {
    if (!canvas) return null;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.font = `${fontSize}px ${MONO_FONT}`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'center';
    return ctx;
  }

  function buildScene() {
    const rng = mulberry32(0x7c4a1e);
    const map = new Map();
    const starList = [];
    const W = cols * charW;
    const H = rows * rowH;

    function put(c, r, ch, color, time, opts) {
      if (c < 0 || c >= cols || r < 0 || r >= rows) return;
      if (r >= messageTopRow) return; // reserved message zone: keep it empty
      const key = r * cols + c;
      const overwrite = !opts || opts.overwrite !== false;
      if (!overwrite && map.has(key)) return;
      map.set(key, {
        c,
        r,
        ch,
        pre: opts && opts.pre !== undefined ? opts.pre : ch,
        color,
        start: Math.max(0, Math.min(0.99, time)),
        kind: (opts && opts.kind) || 'base',
        alpha: opts && opts.alpha,
      });
    }

    /* ---------------- 1. stars + sky dust (sparse, early) ---------------- */
    const starCount = Math.round((cols * rows) / 110);
    for (let i = 0; i < starCount; i += 1) {
      const x = rng();
      const y = rng() * 0.62;
      const c = Math.floor(x * cols);
      const r = Math.floor(y * rows);
      const roll = rng();
      const ch = roll < 0.42 ? '.' : roll < 0.7 ? '*' : roll < 0.86 ? '+' : roll < 0.94 ? '`' : "'";
      const color = roll < 0.5 ? C_BLUSH : roll < 0.78 ? C_LILAC : roll < 0.92 ? C_CORAL : C_LILAC_SOFT;
      const t = 0.015 + 0.26 * (0.45 * (1 - y / 0.62) + 0.55 * rng()) + 0.05 * Math.abs(x - 0.5);
      put(c, r, ch, color, t, { overwrite: false, pre: '.', kind: 'star' });
      if (map.get(r * cols + c) && map.get(r * cols + c).ch === ch) {
        starList.push({ c, r, phase: rng() * Math.PI * 2, color, t });
      }
    }

    /* ---------------- 2. crescent moon + halo (top right) ---------------- */
    const moonX = W * 0.79;
    const moonY = H * 0.17;
    const moonR = Math.min(W, H) * 0.082;
    const cutX = moonX + moonR * 0.46;
    const cutY = moonY - moonR * 0.14;
    const cutR = moonR * 0.86;
    const c0 = Math.max(0, Math.floor((moonX - moonR * 1.7) / charW));
    const c1 = Math.min(cols - 1, Math.ceil((moonX + moonR * 1.4) / charW));
    const r0 = Math.max(0, Math.floor((moonY - moonR * 1.7) / rowH));
    const r1 = Math.min(rows - 1, Math.ceil((moonY + moonR * 1.6) / rowH));
    for (let r = r0; r <= r1; r += 1) {
      for (let c = c0; c <= c1; c += 1) {
        const px = c * charW + charW * 0.5;
        const py = r * rowH + rowH * 0.5;
        const d = Math.hypot(px - moonX, py - moonY);
        if (d <= moonR) {
          const dc = Math.hypot(px - cutX, py - cutY);
          if (dc > cutR) {
            const edge = moonR - d;
            const ch = edge > moonR * 0.34 ? '@' : dc < cutR * 1.14 ? '#' : edge > moonR * 0.14 ? '*' : '.';
            const color = edge > moonR * 0.14 ? C_BLUSH : C_BLUSH_SOFT;
            put(c, r, ch, color, 0.05 + 0.2 * (d / (moonR * 1.6)), { kind: 'moon', pre: '*', overwrite: true });
          } else if (d > cutR + moonR * 0.06) {
            put(c, r, '.', C_LILAC_SOFT, 0.1 + 0.16 * rng(), { kind: 'moonhalo', pre: ' ', overwrite: false });
          }
        } else if (d <= moonR * 1.55 && d > moonR * 1.16 && rng() < 0.16) {
          put(c, r, rng() < 0.5 ? '.' : '+', C_LILAC, 0.12 + 0.16 * rng(), { kind: 'moonhalo', pre: ' ', overwrite: false });
        }
      }
    }

    /* ---------------- 3. dusk wisps / clouds (mid sky) ------------------- */
    const wispCount = Math.round(cols / 7);
    for (let i = 0; i < wispCount; i += 1) {
      const r = Math.floor((0.34 + rng() * 0.3) * rows);
      const cStart = Math.floor(rng() * cols);
      const len = 4 + Math.floor(rng() * 12);
      const t0 = 0.1 + rng() * 0.16;
      for (let k = 0; k < len; k += 1) {
        const c = cStart + k;
        const wave = Math.round(Math.sin((c + i * 7) * 0.42) * 0.9);
        const roll = rng();
        const ch = roll < 0.5 ? '~' : roll < 0.78 ? '-' : roll < 0.92 ? '.' : '=';
        const color = roll < 0.45 ? C_MAUVE_SOFT : roll < 0.85 ? C_LILAC_SOFT : C_BLUSH_SOFT;
        put(c, r + wave, ch, color, t0 + k * 0.012, { overwrite: false, pre: '.', kind: 'wisp', alpha: 0.8 });
      }
    }

    /* ---------------- 4. snowy mountains (two ridges) -------------------- */
    function ridgeHeight(x, peaks, base) {
      let lift = 0;
      for (let i = 0; i < peaks.length; i += 1) {
        const p = peaks[i];
        const d = Math.abs(x - p.x) / p.w;
        lift = Math.max(lift, p.h * Math.max(0, 1 - d));
      }
      return base - lift;
    }

    function addRidge(peaks, base, jitterAmp, firstTime, timeSpan, snowColor, rockColor, rockChars, seed, depthSnow, snowBias) {
      const bottom = rows - 1;
      for (let c = 0; c < cols; c += 1) {
        const x = cols > 1 ? c / (cols - 1) : 0.5;
        const jitter = (hash01(c * 1.7 + seed) - 0.5) * jitterAmp;
        const ridge = ridgeHeight(x, peaks, base) + jitter;
        const topRow = Math.max(1, Math.round(ridge * rows));
        const height = Math.max(1, bottom - topRow);
        const snowRows = Math.max(1, Math.round(height * depthSnow));
        for (let r = topRow; r <= bottom; r += 1) {
          const depth = r - topRow;
          const h = hash01(c * 2.31 + r * 5.17 + seed * 3.1);
          let ch;
          let color;
          const snowCut = snowRows * (0.7 + 0.5 * hash01(c * 0.9 + seed));
          if (depth <= snowCut && h < snowBias) {
            /* snow cap: bright crest, hatch marks, then sparkle falling into rock */
            if (depth === 0) ch = h < 0.28 ? '^' : h < 0.55 ? '*' : h < 0.8 ? '/' : '\\';
            else if (depth === 1) ch = h < 0.4 ? '/' : h < 0.72 ? '\\' : '*';
            else if (depth === 2) ch = h < 0.42 ? '+' : h < 0.7 ? '.' : '*';
            else ch = h < 0.45 ? '.' : h < 0.72 ? '+' : '^';
            color = depth <= 1 ? snowColor : h < 0.75 ? snowColor : rockColor;
          } else {
            /* rock face */
            const idx = Math.min(rockChars.length - 1, Math.floor(h * rockChars.length));
            ch = rockChars[idx];
            color = h < 0.16 ? snowColor : rockColor;
          }
          const downFrac = (r - topRow) / Math.max(1, height);
          const t = firstTime + timeSpan * (0.42 * downFrac + 0.36 * Math.abs(x - 0.5) + 0.22 * h);
          put(c, r, ch, color, t, {
            overwrite: true,
            kind: 'mountain',
            pre: depth <= snowCut ? '*' : '.',
          });
        }
      }
    }

    /* far ridge: lighter lilac rock, bright blush snow */
    addRidge(
      [
        { x: 0.14, w: 0.3, h: 0.34 },
        { x: 0.43, w: 0.26, h: 0.26 },
        { x: 0.7, w: 0.24, h: 0.3 },
        { x: 0.94, w: 0.22, h: 0.2 },
      ],
      0.76,
      0.05,
      0.19,
      0.27,
      C_BLUSH,
      C_LILAC,
      ['#', '%', '&', '/', '\\', ':', '+', '.'],
      1.3,
      0.3,
      0.86
    );

    /* near ridge: darker mauve rock, blush/lilac snow */
    addRidge(
      [
        { x: 0.24, w: 0.26, h: 0.24 },
        { x: 0.58, w: 0.24, h: 0.3 },
        { x: 0.86, w: 0.22, h: 0.22 },
      ],
      0.87,
      0.04,
      0.25,
      0.29,
      C_BLUSH_SOFT,
      C_MAUVE,
      ['%', '#', '=', '~', ':', '\\', '/', '+'],
      7.9,
      0.26,
      0.8
    );

    /* ---------------- 5. spiral staff of notes rising ---------------- */
    const cx = W * 0.5;
    const yStart = H * 0.93;
    const yEnd = H * 0.11;
    const turns = 2.35;
    const thetaMax = turns * Math.PI * 2;
    const staffLineOffsets = [-2, -1, 0, 1, 2];
    const staffLineColors = [C_MAUVE_SOFT, C_LILAC, C_BLUSH_SOFT, C_LILAC, C_MAUVE_SOFT];
    const spiralSteps = 520;

    function spiralPoint(t, thetaOffset) {
      const angle = t * thetaMax + (thetaOffset || 0);
      const radius = W * (0.2 - 0.145 * t);
      const x = cx + Math.cos(angle) * radius;
      const yBase = yStart + (yEnd - yStart) * t;
      const y = yBase + Math.sin(angle) * radius * 0.34;
      return { x, y, angle, radius };
    }

    for (let i = 0; i <= spiralSteps; i += 1) {
      const t = i / spiralSteps;
      const p = spiralPoint(t, 0);
      const p2 = spiralPoint(Math.min(1, t + 0.004), 0);
      const dx = p2.x - p.x;
      const dy = p2.y - p.y;
      const slopeChar = Math.abs(dy) > Math.abs(dx) * 1.8
        ? '|'
        : Math.abs(dy) < Math.abs(dx) * 0.42
          ? (t < 0.5 ? '~' : '-')
          : dy / (dx || 0.0001) > 0
            ? '\\'
            : '/';
      const baseC = p.x / charW;
      const baseR = p.y / rowH;
      const tCurve = 0.4 + 0.34 * t;
      for (let k = 0; k < staffLineOffsets.length; k += 1) {
        const c = Math.round(baseC);
        const r = Math.round(baseR + staffLineOffsets[k]);
        let ch = slopeChar;
        const h = hash01(c * 0.77 + r * 1.91 + k);
        if (slopeChar === '-' || slopeChar === '~') ch = h < 0.55 ? '-' : '~';
        if (slopeChar === '|' && h < 0.3) ch = ':';
        put(c, r, ch, staffLineColors[k], tCurve, {
          overwrite: true,
          pre: h < 0.5 ? '.' : '-',
          kind: 'staff',
        });
      }
    }

    /* notes placed along the rising spiral, climbing with it */
    const noteCount = Math.max(18, Math.round(cols * 0.16));
    const noteHeads = ['o', '@', 'd', '8'];
    for (let n = 0; n < noteCount; n += 1) {
      const t = 0.04 + (n / noteCount) * 0.9 + (rng() - 0.5) * 0.02;
      const p = spiralPoint(t, 0);
      const baseC = Math.round(p.x / charW);
      const baseR = Math.round(p.y / rowH);
      const stepRow = [-4, -3, -2, -1, 0, 1, 2, 3, 4][Math.floor(rng() * 9)];
      const headR = baseR + stepRow;
      const accent = rng() < 0.34;
      const color = accent ? C_BLUSH : C_CORAL;
      const stemColor = C_BLUSH_SOFT;
      const tNote = 0.47 + 0.42 * t;
      const roll = rng();
      if (roll < 0.1) {
        /* rest */
        put(baseC, headR, 'z', C_LILAC, tNote, { pre: '.', kind: 'note', overwrite: true });
        continue;
      }
      const head = noteHeads[Math.floor(rng() * noteHeads.length)];
      put(baseC, headR, head, color, tNote, { pre: '*', kind: 'note', overwrite: true });
      const stemLen = 2 + (rng() < 0.45 ? 1 : 0);
      const stemDir = headR > rows * 0.5 ? -1 : 1;
      for (let s = 1; s <= stemLen; s += 1) {
        put(baseC + (stemDir < 0 ? 1 : 0), headR + s * stemDir, '|', stemColor, tNote, {
          pre: '.',
          kind: 'note',
          overwrite: true,
        });
      }
      if (roll > 0.45 && roll < 0.78) {
        /* eighth flag */
        put(baseC + 1 + (stemDir < 0 ? 1 : 0), headR + stemDir * (stemLen + 1), '\\', stemColor, tNote, {
          pre: '*',
          kind: 'note',
          overwrite: true,
        });
      }
      if (roll >= 0.78) {
        /* ledger line for notes far from the staff */
        if (Math.abs(stepRow) >= 3) {
          put(baseC - 1, headR, '-', C_LILAC_SOFT, tNote, { pre: '.', kind: 'note', overwrite: true });
          put(baseC + 1, headR, '-', C_LILAC_SOFT, tNote, { pre: '.', kind: 'note', overwrite: true });
        }
      }
    }

    /* clefs at the bottom and top of the spiral */
    for (let k = 0; k < 2; k += 1) {
      const t = k === 0 ? 0.015 : 0.985;
      const p = spiralPoint(t, 0);
      const c = Math.round(p.x / charW);
      const r = Math.round(p.y / rowH);
      put(c, r, '&', C_BLUSH, 0.4 + 0.45 * t, { pre: '*', kind: 'clef', overwrite: true });
    }

    /* flatten + sort by appearance time */
    cells = Array.from(map.values()).sort((a, b) => a.start - b.start);
    preIdx = 0;
    finalIdx = 0;

    /* phones get half the fx budget (fewer twinkling stars + rising notes) */
    const compactFx = cols < 80 || window.innerWidth < 900;

    /* twinkle subset (fx layer): only stars that were not overwritten by
       the moon, ridges or the spiral staff */
    stars = starList
      .filter((s) => {
        const cell = map.get(s.r * cols + s.c);
        return cell && cell.kind === 'star' && cell.ch === cell.pre;
      })
      .sort((a, b) => a.phase - b.phase)
      .slice(0, Math.min(compactFx ? 22 : 44, starList.length));

    /* rising notes / dust (fx layer), in normalized build time */
    particles = [];
    const pCount = compactFx ? 11 : 40;
    for (let i = 0; i < pCount; i += 1) {
      const spawn = 0.28 + rng() * 0.58;
      particles.push({
        spawn,
        life: 0.16 + rng() * 0.14,
        xFrac: 0.3 + rng() * 0.4,
        drift: (rng() - 0.5) * 0.16,
        wave: rng() * Math.PI * 2,
        glyph: rng() < 0.3 ? '*' : rng() < 0.55 ? 'o' : rng() < 0.78 ? 'd' : rng() < 0.9 ? '+' : '.',
        color: rng() < 0.45 ? C_CORAL : rng() < 0.8 ? C_BLUSH : C_LILAC,
        delay: rng() * 0.4,
      });
    }
  }

  function paintCell(ctx, cell, ch) {
    if (ch === ' ') return;
    ctx.fillStyle = palette.colors[cell.color] || palette.colors[C_LILAC];
    ctx.globalAlpha = cell.kind === 'wisp' ? 0.72 : cell.kind === 'moonhalo' ? 0.6 : 1;
    ctx.fillText(ch, cell.c * charW + charW * 0.5, cell.r * rowH + rowH * 0.54);
    ctx.globalAlpha = 1;
  }

  function clearCell(ctx, cell) {
    ctx.clearRect(cell.c * charW - 0.5, cell.r * rowH, charW + 1.5, rowH + 1);
  }

  function renderBaseUpTo(reveal) {
    if (!sceneCtx) return;
    const target = Math.max(0, Math.min(1, reveal));
    while (preIdx < cells.length && cells[preIdx].start - PRE_LEAD <= target) {
      const cell = cells[preIdx];
      paintCell(sceneCtx, cell, cell.pre);
      preIdx += 1;
    }
    while (finalIdx < preIdx && cells[finalIdx].start <= target) {
      const cell = cells[finalIdx];
      if (cell.pre !== cell.ch) {
        clearCell(sceneCtx, cell);
        paintCell(sceneCtx, cell, cell.ch);
      }
      finalIdx += 1;
    }
    lastReveal = target;
  }

  function renderBaseComplete() {
    if (!sceneCtx) return;
    sceneCtx.clearRect(0, 0, cols * charW + charW, rows * rowH + rowH);
    for (let i = 0; i < cells.length; i += 1) {
      paintCell(sceneCtx, cells[i], cells[i].ch);
    }
    preIdx = cells.length;
    finalIdx = cells.length;
    lastReveal = 1;
  }

  function renderFx(now, reveal) {
    if (!fxCtx) return;
    const W = cols * charW;
    const H = rows * rowH;
    fxCtx.clearRect(0, 0, W, H);
    if (finished) return;

    /* twinkling stars drawn over the static base */
    const tSec = now * 0.001;
    for (let i = 0; i < stars.length; i += 1) {
      const s = stars[i];
      if (s.t > reveal || s.r >= messageTopRow) continue;
      const wave = 0.5 + 0.5 * Math.sin(tSec * 2.3 + s.phase);
      if (wave < 0.32) continue;
      fxCtx.globalAlpha = 0.25 + wave * 0.72;
      fxCtx.fillStyle = palette.colors[s.color] || palette.colors[C_BLUSH];
      const ch = wave > 0.82 ? (s.c % 3 === 0 ? '+' : '*') : wave > 0.55 ? '*' : '.';
      fxCtx.fillText(ch, s.c * charW + charW * 0.5, s.r * rowH + rowH * 0.54);
    }
    fxCtx.globalAlpha = 1;

    /* rising notes and dust drifting up through the scene */
    if (reveal < 0.99) {
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        const lt = (reveal - p.spawn) / p.life;
        if (lt <= 0 || lt >= 1) continue;
        const row = rows + 1 - lt * (rows + 3);
        const sway = Math.sin(reveal * 34 + p.wave) * 1.6 + p.delay * 2;
        const col = Math.round((p.xFrac + p.drift * lt) * cols + sway);
        const r = Math.max(0, Math.min(rows - 1, Math.round(row)));
        if (col < 0 || col >= cols || r >= messageTopRow) continue;
        fxCtx.globalAlpha = Math.sin(Math.min(1, lt) * Math.PI) * 0.9;
        fxCtx.fillStyle = palette.colors[p.color] || palette.colors[C_CORAL];
        fxCtx.fillText(p.glyph, col * charW + charW * 0.5, r * rowH + rowH * 0.54);
      }
      fxCtx.globalAlpha = 1;
    }
  }

  function rebuild() {
    const { w, h } = computeGrid();
    sceneCtx = setupCanvas(sceneCanvas, w, h);
    fxCtx = setupCanvas(fxCanvas, w, h);
    buildScene();

    const elapsed = performance.now() - start;
    const reveal = reduceMotion.matches ? 1 : easeInOutQuad(Math.min(1, elapsed / BUILD_MS));
    if (sceneCtx) sceneCtx.clearRect(0, 0, w + 4, h + 4);
    if (reduceMotion.matches || reveal >= 1) {
      renderBaseComplete();
    } else {
      renderBaseUpTo(reveal);
    }
    if (fxCtx) fxCtx.clearRect(0, 0, w + 4, h + 4);
  }

  /* ---- HUD -------------------------------------------------------------- */
  function formatBar(progress) {
    const clamped = Math.max(0, Math.min(1, progress));
    const percent = Math.round(clamped * 100);
    const filled = Math.round(clamped * BAR_SLOTS);
    return `[${'#'.repeat(filled)}${'-'.repeat(BAR_SLOTS - filled)}] ${percent}%`;
  }

  function renderBar(progress) {
    const text = formatBar(progress);
    if (text !== lastBar) {
      lastBar = text;
      if (barEl) barEl.textContent = text;
    }
  }

  function setCaption(text) {
    if (text !== lastCaption) {
      lastCaption = text;
      if (captionEl) captionEl.textContent = text;
    }
  }

  function captionFor(reveal, waiting) {
    if (waiting) return 'the silence after the string breaks\u2026';
    if (reveal < 0.16) return 'the sky settles into dusk';
    if (reveal < 0.42) return 'snow gathers on the ridge';
    if (reveal < 0.74) return 'the moon rises through the peaks';
    return 'the silence after the string breaks\u2026';
  }

  /* ---- finishing -------------------------------------------------------- */
  function cleanup() {
    root.classList.remove('intro-pending');
    preloader.remove();
    document.removeEventListener('keydown', onKeydown, true);
    preloader.removeEventListener('click', onSkip);
    window.removeEventListener('resize', onResize);
    window.removeEventListener('orientationchange', onResize);
    signalPreloaderDone();
  }

  function finish() {
    if (finished) return;
    finished = true;

    if (rafId) window.cancelAnimationFrame(rafId);
    if (pollId) window.clearInterval(pollId);
    if (removeTimer) window.clearTimeout(removeTimer);
    if (resizeTimer) window.clearTimeout(resizeTimer);

    /* ensure the completed scene + hud are shown even if skipped early */
    renderBaseComplete();
    if (fxCtx) fxCtx.clearRect(0, 0, cols * charW + charW, rows * rowH + rowH);
    renderBar(1);
    setCaption('tuning the twilight\u2026');

    try {
      window.sessionStorage.setItem('elena-intro-seen', '1');
    } catch (error) {
      /* storage can be unavailable in private contexts */
    }

    const focusWasInside = preloader.contains(document.activeElement);

    /* drop the overlay from the tab order and accessibility tree before the
       dissolve; move focus to the page instead of a hidden control */
    preloader.classList.add('is-leaving');
    preloader.inert = true;
    if (skipButton) skipButton.disabled = true;
    if (focusWasInside && mainContent) {
      mainContent.focus({ preventScroll: true });
    }

    const finishCleanup = () => cleanup();

    if (reduceMotion.matches) {
      finishCleanup();
    } else {
      removeTimer = window.setTimeout(finishCleanup, FADE_MS);
    }
  }

  function skip() {
    finish();
  }

  function onSkip(event) {
    if (event) event.preventDefault();
    skip();
  }

  function onKeydown(event) {
    if (finished) return;

    /* keep keyboard focus on the skip control while the intro covers the page */
    if (event.key === 'Tab') {
      event.preventDefault();
      if (skipButton) skipButton.focus({ preventScroll: true });
      return;
    }

    /* let browser shortcuts and modifier-only presses pass through */
    if (event.key === 'Shift' || event.key === 'Control' || event.key === 'Alt' || event.key === 'Meta') return;
    if (/^F\d{1,2}$/.test(event.key)) return;

    if (event.key === ' ' || event.key === 'Enter' || event.key === 'Escape' || event.key.startsWith('Arrow') || event.key === 'PageDown' || event.key === 'PageUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
    }
    skip();
  }

  function onResize() {
    if (finished) return;
    if (resizeTimer) window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      resizeTimer = 0;
      if (!finished) rebuild();
    }, 100);
  }

  /* ---- animated path ---------------------------------------------------- */
  function runAnimated() {
    const frame = (now) => {
      if (finished) return;

      const elapsed = now - start;
      const reveal = easeInOutQuad(Math.min(1, elapsed / BUILD_MS));
      renderBaseUpTo(reveal);
      renderFx(now, reveal);

      /* bar is tied to real loading: animation * loading fraction; it only
         reaches 100% when the scene is built AND the page is actually ready */
      const load = loadingFraction();
      const ready = isReady(elapsed);
      const shown = ready ? Math.max(reveal, Math.min(1, elapsed / (BUILD_MS + 300))) : reveal * (0.35 + 0.65 * load);
      renderBar(shown);
      setCaption(captionFor(reveal, reveal >= 0.98 && !ready));

      if (reveal >= 1 && elapsed >= MIN_MS + HOLD_MS && ready) {
        renderBar(1);
        finish();
        return;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
  }

  /* ---- reduced-motion path (static frame, short hold) ------------------- */
  function runReduced() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    renderBaseComplete();
    if (fxCtx) fxCtx.clearRect(0, 0, cols * charW + charW, rows * rowH + rowH);
    renderBar(1);
    setCaption('tuning the twilight\u2026');

    if (pollId) window.clearInterval(pollId);
    pollId = window.setInterval(() => {
      if (finished) return;
      const elapsed = performance.now() - start;
      if (elapsed >= REDUCED_MS && isReady(elapsed)) {
        window.clearInterval(pollId);
        pollId = 0;
        finish();
      }
    }, 90);
  }

  /* ---- wire up ---------------------------------------------------------- */
  preloader.addEventListener('click', onSkip);
  document.addEventListener('keydown', onKeydown, true);
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });

  rebuild();

  window.requestAnimationFrame(() => {
    if (!finished && skipButton) skipButton.focus({ preventScroll: true });
  });

  reduceMotion.addEventListener?.('change', () => {
    if (finished) return;
    if (reduceMotion.matches) runReduced();
  });

  if (reduceMotion.matches) {
    runReduced();
  } else {
    runAnimated();
  }
})();

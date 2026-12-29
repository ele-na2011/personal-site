/* ==========================================================================
   elena yang - background music visualizer

   A full-viewport 2D canvas dot matrix behind the content: a dim horizontal
   center line of dots (always visible) plus symmetric bars that rise and fall
   with the concerto playing through #soundToggle. Audio comes from the one
   hidden element exposed by js/audio.js (window.elenaAudio); one AudioContext
   and one MediaElementSource are created lazily on the first user gesture.

   Tuning lives in CONFIG below. Honors prefers-reduced-motion (static center
   line), pauses while the tab is hidden and lowers the frame rate on weak
   devices.
   ========================================================================== */

(function () {
  'use strict';

  /* --- tuning ------------------------------------------------------------- */
  const CONFIG = {
    columnsDesktop: 52,     // dot columns across the screen on desktop
    columnsCompact: 40,     // columns on small laptops / tablets
    columnsPhone: 24,       // columns on phones
    dotRadiusRatio: 0.14,   // dot radius as a fraction of column spacing
    dotRadiusMin: 1.1,      // px floor for the dot radius
    dotRadiusMax: 3.2,      // px ceiling for the dot radius
    dotSpacingRatio: 1,     // vertical dot spacing as a fraction of column spacing
    maxHeightFrac: 0.4,     // tallest bar: fraction of viewport height above/below center
    sensitivity: 1.45,      // input gain on the frequency magnitudes
    smoothing: 0.8,         // AnalyserNode smoothingTimeConstant
    fftSize: 512,           // AnalyserNode fftSize (256-512)
    attack: 16,             // exponential ease rate per second toward a louder target
    release: 5,             // exponential ease rate per second toward a quieter target
    mirrorFalloff: 0.55,    // brightness lost from the center dot to the bar tip
    opacity: 0.58,          // canvas opacity: low enough that text stays AA-legible
    idleAlpha: 0.42,        // center-line dot alpha when idle
    idleWaveAlpha: 0.07,    // faint idle wave amplitude along the center line
    idleWaveSpeed: 0.9,     // idle wave speed (radians/s)
    rippleDecay: 2.4,       // beat ripple fade rate (per second)
    rippleBoost: 0.16,      // extra bar height from a beat ripple
    rippleSpeed: 4.5,       // beat ripple travel speed along the columns
    bassBins: 6,            // leading FFT bins used for beat detection
    beatThreshold: 0.16,    // bass jump above its running average that counts as a beat
    beatCooldown: 0.22,     // seconds between beat ripples
    weakFps: 30,            // frame-rate cap on weak devices
    strongFps: 60,          // frame-rate cap on capable devices
    maxDpr: 2,              // devicePixelRatio cap
    lowBin: 1,              // lowest FFT bin used by the log frequency mapping
    highBinFrac: 0.82,      // highest FFT bin used, as a fraction of binCount
  };

  const canvas = document.getElementById('bgVisualizer');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const root = document.documentElement;
  const reduceMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false, addEventListener: null };

  /* --- palette (read from CSS custom properties) -------------------------- */
  function parseColor(value, fallback) {
    const hex = String(value || '').trim().match(/^#([0-9a-f]{6})$/i);
    if (hex) {
      const n = parseInt(hex[1], 16);
      return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
    }
    return fallback;
  }
  function readVar(name, fallback) {
    const style = getComputedStyle(root).getPropertyValue(name).trim();
    return parseColor(style, fallback);
  }
  const COLORS = {
    mauve: readVar('--color-mauve', [154, 122, 148]),
    lilac: readVar('--color-lilac', [201, 179, 195]),
    blush: readVar('--color-blush', [247, 213, 208]),
    coral: readVar('--color-coral', [217, 136, 128]),
  };
  const rgba = (c, a) => `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${Math.max(0, Math.min(1, a)).toFixed(3)})`;

  /* --- audio graph (created once, from the existing hidden audio element) -- */
  let audioCtx = null;
  let analyser = null;
  let source = null;
  let freqData = null;
  let soundOn = root.dataset.sound === 'on';

  function ensureAudioGraph() {
    if (audioCtx || !window.elenaAudio) return;
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return;
    try {
      audioCtx = new AudioCtor();
      source = audioCtx.createMediaElementSource(window.elenaAudio);
      analyser = audioCtx.createAnalyser();
      analyser.fftSize = CONFIG.fftSize;
      analyser.smoothingTimeConstant = CONFIG.smoothing;
      source.connect(analyser);
      analyser.connect(audioCtx.destination);
      freqData = new Uint8Array(analyser.frequencyBinCount);
    } catch (error) {
      audioCtx = null;
      analyser = null;
      source = null;
      freqData = null;
    }
  }

  function resumeAudio() {
    ensureAudioGraph();
    if (audioCtx && audioCtx.state === 'suspended') {
      const resumed = audioCtx.resume();
      if (resumed && typeof resumed.catch === 'function') resumed.catch(() => {});
    }
  }

  const toggle = document.getElementById('soundToggle');
  if (toggle) {
    /* create/resume the graph on the gesture that turns sound on, before the
       audio controller's click handler calls play() on the same element */
    toggle.addEventListener('pointerdown', resumeAudio, { passive: true, capture: true });
    toggle.addEventListener('keydown', resumeAudio, { capture: true });
    toggle.addEventListener('click', resumeAudio, { capture: true });
  }
  function gestureIfSoundOn() {
    if (soundOn) resumeAudio();
  }
  window.addEventListener('pointerdown', gestureIfSoundOn, { passive: true, capture: true });
  window.addEventListener('touchstart', gestureIfSoundOn, { passive: true, capture: true });
  window.addEventListener('keydown', gestureIfSoundOn, { capture: true });

  /* --- layout state ------------------------------------------------------- */
  let viewW = 1;
  let viewH = 1;
  let dpr = 1;
  let cols = 0;
  let spacing = 1;
  let vSpacing = 1;
  let radius = 2;
  let centerY = 0;
  let maxRows = 1;
  let binStarts = [];
  let binEnds = [];
  let levels = new Float32Array(0);
  let prevRows = new Uint16Array(0);
  let ripples = [];
  let bassAvg = 0;
  let lastBeat = 0;
  let presence = 0;
  let rafId = 0;
  let lastDraw = 0;
  let running = false;

  function pickColumns(w) {
    if (w < 720) return CONFIG.columnsPhone;
    if (w < 1100) return CONFIG.columnsCompact;
    return CONFIG.columnsDesktop;
  }

  function layout() {
    viewW = Math.max(1, window.innerWidth || 1);
    viewH = Math.max(1, window.innerHeight || 1);
    dpr = Math.min(CONFIG.maxDpr, window.devicePixelRatio || 1);
    canvas.width = Math.round(viewW * dpr);
    canvas.height = Math.round(viewH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    canvas.style.opacity = String(CONFIG.opacity);

    cols = pickColumns(viewW);
    spacing = viewW / cols;
    vSpacing = Math.max(4, spacing * CONFIG.dotSpacingRatio);
    radius = Math.min(CONFIG.dotRadiusMax, Math.max(CONFIG.dotRadiusMin, spacing * CONFIG.dotRadiusRatio));
    centerY = viewH / 2;
    const maxHeightPx = viewH * CONFIG.maxHeightFrac;
    maxRows = Math.max(1, Math.floor((maxHeightPx - radius) / vSpacing));

    levels = new Float32Array(cols);
    prevRows = new Uint16Array(cols);
    ripples = [];
    bassAvg = 0;

    /* logarithmic frequency band per column (low left -> high right) */
    const binCount = CONFIG.fftSize / 2;
    const lo = Math.max(1, CONFIG.lowBin);
    const hi = Math.max(lo + 1, Math.floor(binCount * CONFIG.highBinFrac));
    binStarts = new Array(cols);
    binEnds = new Array(cols);
    for (let c = 0; c < cols; c += 1) {
      const f0 = c / cols;
      const f1 = (c + 1) / cols;
      const b0 = Math.floor(lo * Math.pow(hi / lo, f0));
      const b1 = Math.max(b0 + 1, Math.ceil(lo * Math.pow(hi / lo, f1)));
      binStarts[c] = Math.min(binCount - 1, b0);
      binEnds[c] = Math.min(binCount, b1);
    }
  }

  /* --- drawing ------------------------------------------------------------ */
  function clearColumn(c, oldRows, newRows) {
    const rows = Math.max(oldRows, newRows, 0);
    const top = centerY - (rows + 1) * vSpacing - radius - 2;
    const height = 2 * ((rows + 1) * vSpacing + radius + 2);
    ctx.clearRect(c * spacing, top, spacing + 1, height);
  }

  function drawColumn(c, level, presenceNow, time) {
    const x = c * spacing + spacing / 2;
    const litRows = level > 0.045 ? Math.min(maxRows, Math.floor(level * maxRows)) : 0;
    clearColumn(c, prevRows[c], litRows + 1);
    prevRows[c] = litRows;

    /* idle center line: dim dots with a very faint slow wave */
    const wave = Math.sin(c * 0.55 - time * CONFIG.idleWaveSpeed) * CONFIG.idleWaveAlpha;
    const active = presenceNow > 0.02;
    const centerAlpha = CONFIG.idleAlpha + wave + (active ? presenceNow * level * 0.4 : 0);
    ctx.fillStyle = active && level > 0.04
      ? rgba(COLORS.blush, centerAlpha)
      : rgba(COLORS.mauve, centerAlpha);
    ctx.beginPath();
    ctx.arc(x, centerY, radius * (active ? 1 + level * 0.35 : 1), 0, Math.PI * 2);
    ctx.fill();

    if (!active || litRows < 1) return;

    /* symmetric bars above and below the center line */
    const ripple = rippleAmount(c, time);
    for (let k = 1; k <= litRows; k += 1) {
      const yOff = k * vSpacing;
      const falloff = 1 - ((k - 1) / Math.max(1, litRows - 1)) * CONFIG.mirrorFalloff;
      const alpha = presenceNow * falloff * (0.95 + ripple * 0.25);
      const tip = k === litRows;
      const color = tip ? COLORS.coral : k <= 2 ? COLORS.blush : COLORS.lilac;
      ctx.fillStyle = rgba(color, alpha);
      ctx.beginPath();
      ctx.arc(x, centerY - yOff, radius, 0, Math.PI * 2);
      ctx.arc(x, centerY + yOff, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  function rippleAmount(c, time) {
    if (!ripples.length) return 0;
    let total = 0;
    for (let i = 0; i < ripples.length; i += 1) {
      const r = ripples[i];
      const env = r.strength * Math.exp(-r.age * CONFIG.rippleDecay);
      total += env * Math.cos((c / Math.max(1, cols - 1) - 0.5) * 2.4 - r.age * CONFIG.rippleSpeed + time * 0.6);
    }
    return total;
  }

  function drawFrame(now, dt) {
    const time = now * 0.001;
    const reduced = reduceMotion.matches;
    const graphReady = Boolean(analyser && audioCtx && freqData);
    if (graphReady && soundOn) {
      try {
        analyser.getByteFrequencyData(freqData);
      } catch (error) {
        /* tab hidden or context closed: fall back to silence */
      }
    }

    /* beat ripple from low-frequency energy */
    if (graphReady && soundOn && !reduced) {
      let bass = 0;
      const bins = Math.min(CONFIG.bassBins, freqData.length);
      for (let i = 1; i < bins; i += 1) bass += freqData[i] / 255;
      bass /= Math.max(1, bins - 1);
      bassAvg += (bass - bassAvg) * 0.04;
      if (bass > bassAvg + CONFIG.beatThreshold && bass > 0.32 && time - lastBeat > CONFIG.beatCooldown) {
        lastBeat = time;
        ripples.push({ age: 0, strength: Math.min(1, bass) });
        if (ripples.length > 4) ripples.shift();
      }
    }
    for (let i = ripples.length - 1; i >= 0; i -= 1) {
      ripples[i].age += dt;
      if (ripples[i].age > 1.8) ripples.splice(i, 1);
    }

    const targetPresence = soundOn && graphReady ? 1 : 0;
    presence += (targetPresence - presence) * (1 - Math.exp(-4 * dt));

    for (let c = 0; c < cols; c += 1) {
      let target = 0;
      if (graphReady && soundOn && freqData && presence > 0.01) {
        const start = binStarts[c];
        const end = binEnds[c];
        let sum = 0;
        for (let b = start; b < end; b += 1) sum += freqData[b];
        const avg = sum / Math.max(1, end - start) / 255;
        const shaped = Math.max(0, (avg - 0.06) / 0.94);
        target = Math.min(1, Math.pow(shaped, 0.85) * CONFIG.sensitivity);
        if (!reduced) {
          const rip = rippleAmount(c, time);
          target = Math.max(0, Math.min(1, target + rip * CONFIG.rippleBoost));
        }
      }
      const rate = target > levels[c] ? CONFIG.attack : CONFIG.release;
      levels[c] += (target - levels[c]) * (1 - Math.exp(-rate * dt));
      if (levels[c] < 0.004) levels[c] = 0;
      drawColumn(c, levels[c], presence, time);
    }
  }

  function drawStatic() {
    ctx.clearRect(0, 0, viewW, viewH);
    canvas.style.opacity = String(CONFIG.opacity);
    ctx.fillStyle = rgba(COLORS.mauve, CONFIG.idleAlpha);
    for (let c = 0; c < cols; c += 1) {
      ctx.beginPath();
      ctx.arc(c * spacing + spacing / 2, centerY, radius, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  /* --- loop life-cycle ---------------------------------------------------- */
  function isWeakDevice() {
    const cores = navigator.hardwareConcurrency || 4;
    const memory = navigator.deviceMemory || 4;
    return cores <= 4 || memory <= 4 || Boolean(navigator.connection && navigator.connection.saveData);
  }
  let frameInterval = 1000 / (isWeakDevice() ? CONFIG.weakFps : CONFIG.strongFps);

  function frame(now) {
    rafId = 0;
    if (!running) return;
    rafId = window.requestAnimationFrame(frame);
    if (document.hidden || reduceMotion.matches) return;
    if (lastDraw && now - lastDraw < frameInterval - 1) return;
    const dt = lastDraw ? Math.min(0.05, Math.max(0.001, (now - lastDraw) / 1000)) : 1 / 60;
    lastDraw = now;
    drawFrame(now, dt);
  }

  function start() {
    if (running) return;
    running = true;
    lastDraw = 0;
    if (reduceMotion.matches) {
      drawStatic();
      return;
    }
    if (!document.hidden && !rafId) rafId = window.requestAnimationFrame(frame);
  }

  function syncReducedMotion() {
    if (reduceMotion.matches) {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
      drawStatic();
    } else {
      lastDraw = 0;
      if (running && !rafId && !document.hidden) rafId = window.requestAnimationFrame(frame);
    }
  }

  document.addEventListener('site:soundchange', (event) => {
    soundOn = Boolean(event.detail && event.detail.on);
    if (soundOn) resumeAudio();
  });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = 0;
    } else if (running && !reduceMotion.matches && !rafId) {
      lastDraw = 0;
      rafId = window.requestAnimationFrame(frame);
    }
  });

  let resizeTimer = 0;
  function onResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      layout();
      if (reduceMotion.matches) drawStatic();
      else lastDraw = 0;
    }, 100);
  }
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('orientationchange', onResize, { passive: true });
  reduceMotion.addEventListener?.('change', syncReducedMotion);

  layout();
  start();
})();

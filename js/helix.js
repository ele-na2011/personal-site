/* ==========================================================================
   elena yang — the twilight helix

   The helix — staff ribbons, notes, connectors and cards — is completely
   STATIC in world space. Native page scroll moves the CAMERA along an
   orbiting, climbing path: camera angle = progress * TOTAL_ORBIT_TURNS * 2pi,
   camera height = progress * TOTAL_HEIGHT, at a fixed CAMERA_DISTANCE from the
   column axis, looking at the column at the camera's height (+ a small
   CAMERA_LOOK_AHEAD). Cards are level (roll 0) and face outward radially;
   the active card is the one the camera faces most directly, so it reaches
   front-centre naturally as the camera arrives at its angle and height.

   Every point on a ribbon/note/card uses helixPoint(t) / ribbonPoint().
   Section backgrounds (CSS gradient + WebGL clear/fog colour) are driven from
   the same interpolated palette values along the camera's climb, and ink
   colours flip from light to dark on light sections.

   Tuning constants are at the very top of this file. Add ?debug=1 to the URL
   to draw the camera path + helix curve and show the camera angle/height and
   active card id. ?still=1 disables the idle orbit drift.
   Reduced motion, missing WebGL or a failed import all keep the plain
   single-column flow (with the SVG staff spiral from js/spiral.js).
   ========================================================================== */

/* --- primary helix constants (shared by ribbon, notes and cards) --- */
const RADIUS = 5.6;                 // helix / staff-ribbon radius (world units)
const CARD_PITCH = 2.2;             // vertical rise per card step: half of the old 4.4 -> a spiral staircase with a visible gap (> CARD_H)
const ANGLE_STEP = 30;              // degrees around the column per card step (neighbours peek in without covering the active card)
const CARD_OFFSET = 0.22;           // outward offset from ribbon to card face
const HELIX_TILT_MULTIPLIER = 0;    // cards are level: 0 = no slope roll
const CAMERA_LOOK_AHEAD = 0.3;      // world units the camera looks above its own height (~1.2 deg pitch)
const IDLE_DRIFT_DEG = 2.4;         // subtle slow orbit drift, applied to the camera
const FOCAL_ANGLE = 0;              // radians; angle of card 0 / camera start
const VISIBLE_RANGE = 2.4;          // card steps above/below the active card that stay readable

/* --- mobile / compact preset ------------------------------------------------
   Applied by viewport width + aspect ratio (and re-evaluated on resize /
   orientation change; a preset switch rebuilds the helix world in place).
   CAMERA_DISTANCE is the minimum distance from the column axis: narrow phones
   pull back further so the active card lands at cardWidthFrac of the viewport. */
const MOBILE_PRESET = {
  RADIUS: 5.6,
  CAMERA_DISTANCE: 11,
  FOV: 40,
  CARD_PITCH: 2.2,
  ANGLE_STEP: 15,
  cardWidthFrac: 0.87,
  cardMaxWidth: 600,
};
const PRESET_BREAKPOINT = 900;

function isCoarsePointer() {
  return window.matchMedia ? window.matchMedia('(pointer: coarse)').matches : false;
}

function pickPresetName() {
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  if (w < PRESET_BREAKPOINT || w / h < 0.85 || (isCoarsePointer() && h < 520)) return 'mobile';
  return 'desktop';
}

function presetFor(name) {
  const mobile = name === 'mobile';
  return {
    name,
    RADIUS: mobile ? MOBILE_PRESET.RADIUS : RADIUS,
    CAMERA_DISTANCE: mobile ? MOBILE_PRESET.CAMERA_DISTANCE : CONFIG.CAMERA_DISTANCE,
    FOV: mobile ? MOBILE_PRESET.FOV : CONFIG.fov,
    CARD_PITCH: mobile ? MOBILE_PRESET.CARD_PITCH : CARD_PITCH,
    ANGLE_STEP: mobile ? MOBILE_PRESET.ANGLE_STEP : ANGLE_STEP,
    cardWidthFrac: mobile ? MOBILE_PRESET.cardWidthFrac : CONFIG.cardWidthFrac,
    cardMaxWidth: mobile ? MOBILE_PRESET.cardMaxWidth : CONFIG.cardMaxWidth,
  };
}

/* Derived per card count (exposed on elenaHelix.config / getState()):
   TOTAL_HEIGHT       = (count - 1) * CARD_PITCH
   TOTAL_ORBIT_TURNS  = (count - 1) * ANGLE_STEP / 360   (camera orbit)
   TURNS              = (count - 1) * (ribbonLoopsPerStep + ANGLE_STEP / 360)
                        how many times the main staff ribbon winds around
                        the column across the card journey. */

const CONFIG = {
  /* --- card plaque size (world units) --- */
  CARD_W: 2.2,
  CARD_H: 2.05,
  BACK_OPACITY: 0.14,       // dimmest opacity for far-side cards
  SIDE_FALLOFF: 1.6,        // larger values dim side cards faster
  MAX_BLUR: 1.8,            // px of soft focus on far / side-facing cards (per-tier override in `tiers`)
  CARD_INTERACT_STEPS: 0.42,// nearest card must be this close to the camera to be clickable

  /* --- staff ribbons + score (airier: fewer coils, wider woven offsets) --- */
  ribbonLoopsPerStep: 1.25, // extra full staff loops between consecutive cards
  padTurns: 2,              // extra turns of ribbon padding below the first / above the last card
  staffLines: 5,
  staffSpacing: 0.085,
  ribbonHalf: 0.29,         // half height of the main score ribbon
  ribbonTileLength: 5.2,    // world length of one texture tile (4 measures + clefs)
  beatsPerUnit: 1.65,       // note density along a ribbon (per world unit of length)
  beatsPerBar: 4,
  noteSeed: 2011,
  noteSize: 0.5,
  noteCoralBand: 0.075,
  extraRibbons: [
    // thinner, fainter woven ribbons wound behind the cards
    { radiusOffset: -0.74, phase: 140,  dir: -1, turnsFactor: 0.78, width: 0.62, alpha: 0.40, density: 0.55, noteScale: 0.80, noteAlpha: 0.62, segmentsPerTurn: 54 },
    { radiusOffset: -1.42, phase: -105, dir: 1,  turnsFactor: 0.62, width: 0.55, alpha: 0.30, density: 0.45, noteScale: 0.72, noteAlpha: 0.50, segmentsPerTurn: 48 },
    { radiusOffset: -2.14, phase: 60,   dir: -1, turnsFactor: 1.02, width: 0.45, alpha: 0.21, density: 0.36, noteScale: 0.62, noteAlpha: 0.42, segmentsPerTurn: 44 },
  ],
  mainSegmentsPerTurn: 120,

  /* --- camera + depth cue --- */
  fov: 34,
  CAMERA_DISTANCE: 12.9,    // desktop minimum camera distance from the column axis
  maxDpr: 2,
  staffMinAlpha: 0.05,
  staffMaxAlpha: 0.92,
  noteMinOpacity: 0.10,
  noteBackScale: 0.72,
  cullMargin: 2.2,          // extra world units kept live above/below the view
  columnWidth: 3.4,
  columnHeight: 18,
  columnZ: 0,
  columnOpacityDark: 0.28,
  columnOpacityLight: 0.16,

  /* --- scroll tuning (single source of truth for scroll feel) --- */
  SCROLL_LENGTH_PER_CARD: 0.46, // scroll runway per card, in viewport heights (restored pre-slowdown value)
  stepMin: 340,             // px floor for the per-card scroll distance
  stepMax: 520,             // px ceiling for the per-card scroll distance
  WHEEL_SENSITIVITY: 1,     // multiplier on wheel delta while the helix owns the scroll (1 = native speed)
  DAMPING: 8,               // exponential camera follow rate (higher = follows input more closely)
  SNAP_STRENGTH: 0,         // 0 disables magnetic snap; > 0 gently eases to the nearest card after scrolling stops
  SNAP_DELAY_MS: 190,       // quiet time after the last input before the magnetic snap would start
  idleDriftSpeed: 0.00022,  // radians/s-ish; ~28s per drift cycle
  canvasFadeVh: 0.55,       // scroll span (fraction of vh) for the helix fade in/out
  entryTwistDeg: 12,        // camera rotation easing into the first project card
  cardMaxWidth: 470,        // px width of the front card on desktop
  cardWidthFrac: 0.42,      // fraction of desktop viewport width

  /* --- performance tiers (chosen from viewport + device hints) --- */
  tiers: {
    high: { dpr: 2,    budget: 1,    extraRibbons: 3, segmentScale: 1,   blur: 1.8 },
    mid:  { dpr: 1.75, budget: 0.72, extraRibbons: 2, segmentScale: 0.8, blur: 1.4 },
    low:  { dpr: 1.5,  budget: 0.5,  extraRibbons: 1, segmentScale: 0.6, blur: 0 },
  },

  /* --- palette fallbacks (live values come from the CSS custom properties) --- */
  fallbackColors: {
    night: '#2B1E33',
    mauve: '#9A7A94',
    lilac: '#C9B3C3',
    blush: '#F7D5D0',
    coral: '#D98880',
  },
};

function pickTierName() {
  const w = window.innerWidth || 1;
  const h = window.innerHeight || 1;
  const cores = navigator.hardwareConcurrency || 4;
  const memory = navigator.deviceMemory || 4;
  if (navigator.connection && navigator.connection.saveData) return 'low';
  if (isCoarsePointer() || w < PRESET_BREAKPOINT) {
    if (cores <= 4 || memory <= 3 || Math.min(w, h) <= 360) return 'low';
    return 'mid';
  }
  if (cores <= 4 || memory <= 4 || w < 1200) return 'mid';
  return 'high';
}

const TAU = Math.PI * 2;
const THREE_URL = new URL('../vendor/three/three.module.min.js', import.meta.url).href;
const DEBUG = /[?&]debug=1\b/.test(window.location.search);
const STILL = /[?&]still=1\b/.test(window.location.search);
/* remembered before the first draw can replace the URL hash with the active
   section, so deep links like #projects or #project-no-school still land */
const INITIAL_HASH_ID = (() => {
  try {
    return window.location.hash.length > 1 ? decodeURIComponent(window.location.hash.slice(1)) : '';
  } catch (error) {
    return '';
  }
})();

const root = document.documentElement;
const mount = document.getElementById('spiralMount');
const backdrop = document.getElementById('helixBackdrop');
const cardsLayer = document.getElementById('helixCards');
const helixSection = document.getElementById('helix');
const statusEl = document.getElementById('helixStatus');
const heroEl = document.getElementById('home');
const aboutEl = document.getElementById('about');
const contactEl = document.getElementById('contact');
const cardEls = cardsLayer ? [...cardsLayer.querySelectorAll('[data-card]')] : [];
const cardIds = cardEls.map((card) => card.dataset.card || card.id);
/* the nav section each card belongs to: individual project cards carry
   data-section="projects", inspiration cards data-section="inspiration". */
const cardSections = cardEls.map((card, index) => card.dataset.section || cardIds[index]);
/* full-bleed bridge sections sit in the page flow around the helix runway */
const sectionIds = ['home', 'about', ...new Set(cardSections), 'contact'];

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

/* the one easing curve used for every scroll-linked stage */
function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function lerp(from, to, t) {
  return from + (to - from) * t;
}

let activeHelix = null;

/* --------------------------------------------------------------------------
   Colour helpers — palette tokens are read from CSS, blends stay in-palette
   -------------------------------------------------------------------------- */

const COLOR_FALLBACKS = {
  night: CONFIG.fallbackColors.night,
  mauve: CONFIG.fallbackColors.mauve,
  lilac: CONFIG.fallbackColors.lilac,
  blush: CONFIG.fallbackColors.blush,
  coral: CONFIG.fallbackColors.coral,
};

function parseColor(value, fallback) {
  const text = String(value || '').trim();
  let match = text.match(/^#([0-9a-f]{6})$/i);
  if (match) {
    const n = parseInt(match[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  match = text.match(/^#([0-9a-f]{3})$/i);
  if (match) {
    const h = match[1];
    return [parseInt(h[0] + h[0], 16), parseInt(h[1] + h[1], 16), parseInt(h[2] + h[2], 16)];
  }
  return parseColor(fallback || '#2B1E33', '#2B1E33');
}

function mixRgb(a, b, t) {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

function rgbCss(c, alpha) {
  if (alpha === undefined) return `rgb(${c[0]}, ${c[1]}, ${c[2]})`;
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${alpha})`;
}

function toLinear(c) {
  const v = c / 255;
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function luminance(c) {
  return 0.2126 * toLinear(c[0]) + 0.7152 * toLinear(c[1]) + 0.0722 * toLinear(c[2]);
}

function readPalette() {
  const styles = window.getComputedStyle(root);
  const read = (name) => {
    const value = styles.getPropertyValue(name).trim();
    return value && !value.includes('var(') ? value : '';
  };
  return {
    night: parseColor(read('--color-night'), COLOR_FALLBACKS.night),
    mauve: parseColor(read('--color-mauve'), COLOR_FALLBACKS.mauve),
    lilac: parseColor(read('--color-lilac'), COLOR_FALLBACKS.lilac),
    blush: parseColor(read('--color-blush'), COLOR_FALLBACKS.blush),
    coral: parseColor(read('--color-coral'), COLOR_FALLBACKS.coral),
  };
}

/* Section tones: only palette colours and blends of them.
   { a, b, c, radial } — linear gradients run a (top) -> b (bottom);
   radial gradients glow c at the centre into b at the edges. */
function buildTones(p) {
  const { night, mauve, lilac, blush, coral } = p;
  return {
    home: {
      a: night,
      b: mixRgb(night, mauve, 0.28),
      c: mixRgb(night, mauve, 0.10),
      radial: 1,
    },
    about: {
      /* starts a touch past pure mauve so night ink clears AA even at the top */
      a: mixRgb(mauve, lilac, 0.24),
      b: lilac,
      c: mixRgb(mauve, lilac, 0.4),
      radial: 0,
    },
    projects: {
      a: night,
      b: night,
      c: mixRgb(night, mauve, 0.42),
      radial: 1,
    },
    inspiration: {
      a: mixRgb(mauve, lilac, 0.30),
      b: lilac,
      c: mixRgb(mauve, lilac, 0.6),
      radial: 0,
    },
    contact: {
      a: blush,
      b: coral,
      c: mixRgb(blush, coral, 0.42),
      radial: 0,
    },
  };
}

function toneKeyForCard(el, index) {
  /* group section first (projects / inspiration), then the single card id */
  const section = String(el.dataset.section || '').toLowerCase();
  const id = String(el.dataset.card || el.id || '').toLowerCase();
  const key = section || id;
  if (key === 'home') return 'home';
  if (key === 'about') return 'about';
  if (key === 'projects' || key.startsWith('project') || key.startsWith('work')) return 'projects';
  if (key === 'inspiration' || key === 'inspo' || key.startsWith('inspo')) return 'inspiration';
  if (key === 'contact' || key === 'message' || key === 'guestbook') return 'contact';
  return index % 2 === 0 ? 'home' : 'inspiration';
}

function toneMid(tone) {
  return tone.radial > 0.5 ? tone.c : mixRgb(tone.a, tone.b, 0.5);
}

function lerpTone(t0, t1, f) {
  return {
    a: mixRgb(t0.a, t1.a, f),
    b: mixRgb(t0.b, t1.b, f),
    c: mixRgb(t0.c, t1.c, f),
    radial: lerp(t0.radial, t1.radial, f),
  };
}

function toneBackgroundCss(tone) {
  if (tone.radial > 0.5) {
    return (
      `radial-gradient(120% 95% at 50% 47%, ${rgbCss(tone.c)} 0%, ` +
      `${rgbCss(mixRgb(tone.c, tone.b, 0.5))} 45%, ${rgbCss(tone.b)} 100%)`
    );
  }
  return `linear-gradient(180deg, ${rgbCss(tone.a)} 0%, ${rgbCss(tone.b)} 100%)`;
}

/* Light/dark ink sets. Light sections darken the staff + notes to night/mauve. */
function inkForTone(tone, palette) {
  const { night, mauve, lilac, blush, coral } = palette;
  const mid = toneMid(tone);
  const L = luminance(mid);
  const inkMix = smoothstep(clamp((L - 0.16) / 0.12, 0, 1)); // 0 = dark bg -> light ink
  const lightInk = {
    staffFront: lilac,
    staffBack: mixRgb(mauve, night, 0.12),
    noteFront: blush,
    noteBack: mauve,
    accent: coral,
    bracket: lilac,
    connector: coral,
    column: mauve,
    glow: mixRgb(coral, blush, 0.45),
  };
  const darkInk = {
    staffFront: night,
    staffBack: mixRgb(night, mauve, 0.34),
    noteFront: night,
    noteBack: mixRgb(night, mauve, 0.38),
    accent: mixRgb(night, coral, 0.34),
    bracket: mixRgb(night, mauve, 0.12),
    connector: mixRgb(night, coral, 0.34),
    column: mixRgb(night, mauve, 0.24),
    glow: mixRgb(night, coral, 0.52),
  };
  const ink = {};
  Object.keys(lightInk).forEach((key) => {
    ink[key] = mixRgb(lightInk[key], darkInk[key], inkMix);
  });
  ink.inkMix = inkMix;
  ink.light = inkMix > 0.5;
  ink.fog = mid;
  ink.surface = rgbCss(night, lerp(0.87, 0.93, inkMix));
  ink.surfaceLine = rgbCss(lilac, lerp(0.30, 0.42, inkMix));
  return ink;
}

/* Fallback (no WebGL / reduced motion): paint every section's background
   from the same palette blends, with dark text on the light sections. */
function paintFallbackTones() {
  if (!heroEl && !cardEls.length && !aboutEl && !contactEl) return;
  const palette = readPalette();
  const tones = buildTones(palette);
  const paint = (el, tone, key) => {
    if (!el) return;
    el.style.setProperty('--tone-a', rgbCss(tone.a));
    el.style.setProperty('--tone-b', rgbCss(tone.b));
    el.style.setProperty('--tone-c', rgbCss(tone.c));
    el.dataset.light = luminance(toneMid(tone)) > 0.2 ? 'true' : 'false';
    el.dataset.tone = key;
  };
  paint(heroEl, tones.home, 'home');
  paint(aboutEl, tones.about, 'about');
  cardEls.forEach((el, index) => {
    const key = toneKeyForCard(el, index);
    paint(el, tones[key], key);
  });
  paint(contactEl, tones.contact, 'contact');
}

/* --------------------------------------------------------------------------
   Availability helpers
   -------------------------------------------------------------------------- */

function clearPending() {
  root.classList.remove('helix-pending');
}

function resetCards() {
  cardEls.forEach((card) => {
    card.style.removeProperty('opacity');
    card.style.removeProperty('transform');
    card.style.removeProperty('visibility');
    card.style.removeProperty('z-index');
    card.style.removeProperty('pointer-events');
    card.style.removeProperty('filter');
    card.removeAttribute('inert');
    card.removeAttribute('aria-hidden');
    card.classList.remove('is-front');
  });
  if (cardsLayer) {
    cardsLayer.style.removeProperty('perspective');
    cardsLayer.style.removeProperty('perspective-origin');
    cardsLayer.style.removeProperty('--card-w');
    cardsLayer.style.removeProperty('--card-h');
  }
}

function unwrapCards() {
  if (!cardsLayer) return;
  const world = cardsLayer.querySelector(':scope > .helix-world');
  if (!world) return;
  cardEls.forEach((card) => cardsLayer.appendChild(card));
  world.remove();
}

function markFallback() {
  clearPending();
  root.classList.remove('helix-mode');
  unwrapCards();
  resetCards();
  root.dataset.helix = 'fallback';
  paintFallbackTones();
  document.dispatchEvent(new CustomEvent('site:helixfallback'));
}

function reduceMotionQuery() {
  return window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
}

function webglAvailable() {
  try {
    const probe = document.createElement('canvas');
    const gl = probe.getContext('webgl2') || probe.getContext('webgl');
    if (!gl) return false;
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    return true;
  } catch (error) {
    return false;
  }
}

function domReady() {
  if (document.readyState !== 'loading') return Promise.resolve();
  return new Promise((resolve) => document.addEventListener('DOMContentLoaded', resolve, { once: true }));
}

/* --------------------------------------------------------------------------
   Texture helpers (canvas drawn once, reused by Three.js materials)
   -------------------------------------------------------------------------- */

function mulberry32(seed) {
  let state = seed >>> 0;
  return function rand() {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* phones and low-power devices draw fewer notes; the pattern stays seeded */
function noteBudget() {
  let scale = 1;
  /* fewer notes whenever the compact/mobile preset is active */
  if (pickPresetName() === 'mobile' || (window.matchMedia && window.matchMedia('(max-width: 900px)').matches)) {
    scale *= 0.46;
  }
  const memory = navigator.deviceMemory;
  const cores = navigator.hardwareConcurrency;
  if ((memory && memory <= 4) || (cores && cores <= 4)) scale *= 0.62;
  const connection = navigator.connection;
  if (connection && connection.saveData) scale *= 0.55;
  return clamp(scale, 0.28, 1);
}

/* Soft radial light used by the pointer halo; a plain canvas sprite so it
   costs one draw call and follows the cursor point on the helix surface. */
function makePointerGlowTexture(THREE) {
  const SIZE = 128;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  const g = ctx.createRadialGradient(SIZE / 2, SIZE / 2, 0, SIZE / 2, SIZE / 2, SIZE / 2);
  g.addColorStop(0, 'rgba(255, 255, 255, 0.9)');
  g.addColorStop(0.35, 'rgba(255, 255, 255, 0.42)');
  g.addColorStop(0.7, 'rgba(255, 255, 255, 0.12)');
  g.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, SIZE, SIZE);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

function makeNoteTexture(THREE, spec, maxAnisotropy) {
  const kind = spec.kind;
  const accidental = spec.accidental || '';
  const ledgers = spec.ledgers || 0;
  /* design space stays 256x256 square; the canvas is 4x supersampled and then
     cropped to the glyph's real bounds so its plane keeps the intrinsic aspect */
  const DESIGN = 1024;
  const LOGICAL = 256;
  const canvas = document.createElement('canvas');
  canvas.width = DESIGN;
  canvas.height = DESIGN;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.scale(DESIGN / LOGICAL, DESIGN / LOGICAL);
  ctx.clearRect(0, 0, LOGICAL, LOGICAL);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const head = (x, y, rx, ry, open) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.34);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, TAU);
    ctx.fill();
    if (open) {
      ctx.globalCompositeOperation = 'destination-out';
      ctx.shadowBlur = 0;
      ctx.beginPath();
      ctx.ellipse(0, 0, rx * 0.62, ry * 0.46, 0, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 10;
    }
    ctx.restore();
  };

  const stem = (x, top, bottom, width = 8) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, bottom);
    ctx.lineTo(x, top);
    ctx.stroke();
  };

  const ledgerLines = (x, y) => {
    if (!ledgers) return;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.lineWidth = 6;
    const gap = 28;
    const above = spec.ledgerSign >= 0;
    for (let i = 0; i < ledgers; i += 1) {
      const ly = y + (above ? -gap * i : gap * i);
      ctx.beginPath();
      ctx.moveTo(x - 46, ly);
      ctx.lineTo(x + 34, ly);
      ctx.stroke();
    }
    ctx.restore();
  };

  /* vector accidentals (sharp / flat / natural) so proportions never depend
     on a system music font; each sits left of its note head at the same staff
     step as the note, so it follows the right pitch position. */
  const accidentalMark = (x, y) => {
    if (!accidental) return;
    ctx.save();
    const h = 78;
    if (accidental === 'flat') {
      ctx.fillRect(x - 14, y - h / 2, 7, h);
      ctx.beginPath();
      ctx.moveTo(x - 7, y - 2);
      ctx.bezierCurveTo(x + 8, y - 20, x + 28, y - 8, x + 24, y + 10);
      ctx.bezierCurveTo(x + 20, y + 26, x + 2, y + 36, x - 12, y + 40);
      ctx.bezierCurveTo(x + 4, y + 26, x + 10, y + 10, x - 7, y + 2);
      ctx.closePath();
      ctx.fill();
    } else if (accidental === 'natural') {
      ctx.fillRect(x - 15, y - h / 2, 6, h);
      ctx.fillRect(x + 9, y - h / 2, 6, h);
      for (const barY of [-14, 8]) {
        ctx.beginPath();
        ctx.moveTo(x - 19, y + barY);
        ctx.lineTo(x + 19, y + barY - 7);
        ctx.lineTo(x + 19, y + barY - 1);
        ctx.lineTo(x - 19, y + barY + 6);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      ctx.fillRect(x - 13, y - h / 2, 6, h);
      ctx.fillRect(x + 7, y - h / 2, 6, h);
      for (const barY of [-14, 10]) {
        ctx.beginPath();
        ctx.moveTo(x - 21, y + barY + 7);
        ctx.lineTo(x + 21, y + barY - 7);
        ctx.lineTo(x + 21, y + barY - 1);
        ctx.lineTo(x - 21, y + barY + 13);
        ctx.closePath();
        ctx.fill();
      }
    }
    ctx.restore();
  };

  const dotMark = (x, y) => {
    if (!spec.dotted) return;
    ctx.save();
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.arc(x, y, 11, 0, TAU);
    ctx.fill();
    ctx.restore();
  };

  const single = (open, flagged) => {
    const hx = 132;
    const hy = 150;
    accidentalMark(58, hy);
    ledgerLines(hx, hy + 4);
    head(hx, hy, 32, 22, open);
    stem(160, 36, 142);
    if (flagged) {
      ctx.beginPath();
      ctx.moveTo(160, 36);
      ctx.bezierCurveTo(184, 48, 204, 68, 194, 108);
      ctx.bezierCurveTo(190, 82, 178, 62, 160, 54);
      ctx.closePath();
      ctx.fill();
    }
    dotMark(open ? 196 : 186, hy + (open ? 0 : 2));
  };

  if (kind === 'clef') {
    ctx.shadowBlur = 14;
    ctx.font = '188px "Segoe UI Symbol", "Noto Music", "Apple Symbols", "Bravura Text", "DejaVu Sans", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('\u{1D11E}', 128, 136);
  } else if (kind === 'barline') {
    ctx.shadowBlur = 0;
    ctx.lineWidth = 9;
    ctx.beginPath();
    ctx.moveTo(128, 34);
    ctx.lineTo(128, 222);
    ctx.stroke();
  } else if (kind === 'finalBar') {
    ctx.shadowBlur = 0;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(110, 34);
    ctx.lineTo(110, 222);
    ctx.stroke();
    ctx.lineWidth = 15;
    ctx.beginPath();
    ctx.moveTo(152, 34);
    ctx.lineTo(152, 222);
    ctx.stroke();
  } else if (kind === 'rest') {
    ctx.shadowBlur = 0;
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(92, 108);
    ctx.lineTo(164, 108);
    ctx.moveTo(108, 128);
    ctx.bezierCurveTo(148, 128, 156, 168, 112, 176);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(124, 92, 14, 0, TAU);
    ctx.fill();
  } else if (kind === 'eighth') {
    single(false, true);
  } else if (kind === 'half') {
    single(true, false);
  } else if (kind === 'beamed') {
    accidentalMark(40, 168);
    ledgerLines(86, 176);
    head(86, 172, 28, 20, false);
    head(186, 156, 28, 20, false);
    stem(112, 48, 164);
    stem(212, 32, 148);
    ctx.beginPath();
    ctx.moveTo(112, 46);
    ctx.lineTo(212, 30);
    ctx.lineTo(212, 48);
    ctx.lineTo(112, 64);
    ctx.closePath();
    ctx.fill();
    dotMark(226, 158);
  } else {
    single(false, false);
  }

  /* crop to the drawn glyph's real alpha bounds (intrinsic aspect ratio) */
  const pixels = ctx.getImageData(0, 0, DESIGN, DESIGN).data;
  let minX = DESIGN;
  let minY = DESIGN;
  let maxX = -1;
  let maxY = -1;
  for (let py = 0; py < DESIGN; py += 2) {
    for (let px = 0; px < DESIGN; px += 2) {
      if (pixels[(py * DESIGN + px) * 4 + 3] > 8) {
        if (px < minX) minX = px;
        if (px > maxX) maxX = px;
        if (py < minY) minY = py;
        if (py > maxY) maxY = py;
      }
    }
  }
  if (maxX < 0) return null;
  const pad = 4;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(DESIGN, maxX + pad + 2);
  maxY = Math.min(DESIGN, maxY + pad + 2);
  const cropW = maxX - minX;
  const cropH = maxY - minY;
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  const out = document.createElement('canvas');
  out.width = Math.max(2, Math.round((cropW / DESIGN) * LOGICAL * dpr));
  out.height = Math.max(2, Math.round((cropH / DESIGN) * LOGICAL * dpr));
  const outCtx = out.getContext('2d');
  if (!outCtx) return null;
  outCtx.imageSmoothingEnabled = true;
  outCtx.imageSmoothingQuality = 'high';
  outCtx.drawImage(canvas, minX, minY, cropW, cropH, 0, 0, out.width, out.height);

  const texture = new THREE.CanvasTexture(out);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = Math.min(16, maxAnisotropy || 1);
  return {
    texture,
    /* plane size as fractions of the old 256x256 design box, so on-screen
       glyph sizes stay the same while the aspect ratio is now exact */
    widthFrac: (cropW / DESIGN) * (LOGICAL / 256),
    heightFrac: (cropH / DESIGN) * (LOGICAL / 256),
    aspect: cropW / cropH,
  };
}

/* Long strip drawn like a real score: five staff lines, bar lines and clefs,
   with a faint paper body. Tinted by the ribbon shader so it lives in the
   palette and depth-fades with the rest of the helix. */
function makeRibbonTexture(THREE, maxAnisotropy, keySharps = 0) {
  /* exact world-space aspect: the strip is ribbonTileLength x (2 * ribbonHalf)
     world units, so canvas W/H matches it and glyphs are never stretched */
  const H = 256;
  const pxPerWorld = H / (CONFIG.ribbonHalf * 2);
  const W = Math.round(CONFIG.ribbonTileLength * pxPerWorld);
  const dpr = clamp(window.devicePixelRatio || 1, 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(dpr, dpr);

  const mid = H / 2;
  const ink = (alpha) => `rgba(255, 255, 255, ${alpha})`;

  /* paper body + soft edges */
  ctx.fillStyle = ink(0.1);
  ctx.fillRect(0, 0, W, H);
  const edge = ctx.createLinearGradient(0, 0, 0, H);
  edge.addColorStop(0, ink(0.32));
  edge.addColorStop(0.07, ink(0));
  edge.addColorStop(0.93, ink(0));
  edge.addColorStop(1, ink(0.32));
  ctx.fillStyle = edge;
  ctx.fillRect(0, 0, W, H);

  /* five staff lines */
  ctx.strokeStyle = ink(0.86);
  ctx.lineWidth = 3.2;
  for (let line = 0; line < CONFIG.staffLines; line += 1) {
    const y = mid + (line - (CONFIG.staffLines - 1) / 2) * CONFIG.staffSpacing * pxPerWorld;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.stroke();
  }

  /* one treble clef at the head of each tile. Bar lines are NOT painted into
     this texture: at coarse mip levels a 4px bar smears into a wide block, so
     measures are marked by real bar-line note glyphs placed along the score
     instead, which fade individually with distance. */
  ctx.fillStyle = ink(0.95);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '168px "Segoe UI Symbol", "Noto Music", "Apple Symbols", "Bravura Text", "DejaVu Sans", serif';
  ctx.fillText('\u{1D11E}', 74, mid + 6);

  /* key signature: sharp glyphs on the score's two sharp lines (F# top, C# space) */
  if (keySharps > 0) {
    const sharpSlots = [mid - 2 * CONFIG.staffSpacing * pxPerWorld, mid - 0.5 * CONFIG.staffSpacing * pxPerWorld,
      mid + 1.5 * CONFIG.staffSpacing * pxPerWorld, mid + 3 * CONFIG.staffSpacing * pxPerWorld];
    ctx.font = '74px "Segoe UI Symbol", "Noto Music", "Apple Symbols", "DejaVu Sans", serif';
    for (let i = 0; i < Math.min(keySharps, sharpSlots.length); i += 1) {
      ctx.fillText('\u266F', 132 + i * 30, sharpSlots[i] + 6);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.ClampToEdgeWrapping;
  texture.anisotropy = Math.min(16, maxAnisotropy || 1);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  return texture;
}

/* A walking melody along one ribbon. Notes are generated proportional to the
   ribbon's length; the main ribbon gets an opening treble clef and a final
   double bar line, every ribbon gets bar lines + mixed note values. */
function buildRibbonScore(ribbon, budget, rand, score) {
  if (ribbon.main && score) {
    const fromScore = buildScoreRibbonNotes(ribbon, score);
    if (fromScore.length) return fromScore;
  }
  const span = ribbon.yMax - ribbon.yMin;
  const length = ribbon.totalTurns * TAU * ribbon.radius;
  const beats = Math.max(8, Math.round(length * CONFIG.beatsPerUnit * budget * ribbon.density));
  const padFrac = ribbon.padHeight / span;
  const startF = ribbon.main ? Math.min(0.45, padFrac * 0.3) : padFrac * 0.55;
  const endF = 1 - padFrac * (ribbon.main ? 0.18 : 0.5);
  const tAtBeat = (beat) => lerp(startF, endF, beat / beats);
  const notes = [];
  const deltas = [-1, -0.5, -0.5, 0, 0.5, 0.5, 1, 1.5];
  let step = 0;
  let beat = ribbon.main ? 2 : 0;
  let guard = 0;

  if (ribbon.main) {
    notes.push({ t: lerp(startF, endF, 0.004), step: 0, kind: 'clef', accidental: '', ledgers: 0, ledgerSign: 1, size: 1.1 });
    notes.push({ t: lerp(startF, endF, 0.994), step: 0, kind: 'finalBar', accidental: '', ledgers: 0, ledgerSign: 1, size: 1.06 });
  }

  const barSpan = CONFIG.beatsPerBar * 4;
  while (beat < beats && guard < beats * 3) {
    guard += 1;
    const t = tAtBeat(beat);
    const roll = rand();
    let kind = 'quarter';
    let advance = 1;
    if (roll >= 0.24 && roll < 0.44) kind = 'eighth';
    else if (roll >= 0.44 && roll < 0.62) {
      kind = 'beamed';
      advance = 2;
    } else if (roll >= 0.62 && roll < 0.75) {
      kind = 'half';
      advance = 2;
    } else if (roll >= 0.75 && roll < 0.88) kind = 'rest';

    if (kind !== 'rest') {
      step = clamp(step + deltas[Math.floor(rand() * deltas.length)], -3, 3);
    }
    const outside = Math.abs(step) - 2;
    const ledgers = outside > 0 ? Math.ceil(outside) : 0;
    let accidental = '';
    if (kind !== 'rest' && kind !== 'half' && rand() < 0.15) {
      accidental = rand() < 0.55 ? 'sharp' : 'flat';
    }
    notes.push({
      t,
      step,
      kind,
      accidental,
      ledgers,
      ledgerSign: step >= 0 ? 1 : -1,
      size: kind === 'beamed' ? 1.02 : kind === 'half' ? 0.96 : 0.9,
    });
    const prevBar = Math.floor((beat - 0.0001) / barSpan);
    beat += advance;
    const nextBar = Math.floor(beat / barSpan);
    if (beat < beats && nextBar !== prevBar) {
      notes.push({ t: tAtBeat(Math.min(beat, beats - 0.01)), step: 0, kind: 'barline', accidental: '', ledgers: 0, ledgerSign: 1, size: 1.04 });
    }
  }
  return notes;
}

/* --------------------------------------------------------------------------
   Score data (Tchaikovsky, Violin Concerto in D major, Op. 35)
   assets/score.json is produced by tools/build_score.py from assets/score.pdf.
   If it is missing (or marked placeholder), a clearly labelled D-major motif
   with two sharps stands in, so nothing throws and the ribbon still reads.
   -------------------------------------------------------------------------- */

const SCORE_URL = (() => {
  try {
    return new URL('../assets/score.json', import.meta.url).href;
  } catch (error) {
    return 'assets/score.json';
  }
})();

const PLACEHOLDER_SCORE = {
  title: 'Tchaikovsky, Violin Concerto in D major, Op. 35',
  credit: 'Tchaikovsky, Violin Concerto in D major, Op. 35',
  placeholder: true,
  placeholderNote: 'placeholder D-major motif (2 sharps) - no score.json was loaded',
  clef: 'treble',
  keySignature: { name: 'D major', sharps: 2, accidentals: ['F#', 'C#'] },
  timeSignature: '4/4',
  measures: [
    { number: 1, notes: [
      { pitch: 'D4', duration: 'quarter', beats: 1 }, { pitch: 'F#4', duration: 'quarter', beats: 1 },
      { pitch: 'A4', duration: 'quarter', beats: 1 }, { pitch: 'D5', duration: 'quarter', beats: 1 },
    ] },
    { number: 2, notes: [
      { pitch: 'D5', duration: 'half', beats: 2 }, { pitch: 'A4', duration: 'quarter', beats: 1 },
      { pitch: 'F#4', duration: 'quarter', beats: 1 },
    ] },
    { number: 3, notes: [
      { pitch: 'G4', duration: 'eighth', beats: 0.5 }, { pitch: 'A4', duration: 'eighth', beats: 0.5 },
      { pitch: 'B4', duration: 'quarter', beats: 1 }, { pitch: 'A4', duration: 'quarter', beats: 1 },
      { pitch: 'F#4', duration: 'quarter', beats: 1 },
    ] },
    { number: 4, notes: [
      { pitch: 'E4', duration: 'quarter', beats: 1 }, { pitch: 'F#4', duration: 'quarter', beats: 1 },
      { pitch: 'D4', duration: 'half', beats: 2 },
    ] },
  ],
};

async function loadScore() {
  try {
    const response = await fetch(SCORE_URL, { cache: 'force-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (!data || !Array.isArray(data.measures) || !data.measures.length) throw new Error('empty score');
    return data;
  } catch (error) {
    return PLACEHOLDER_SCORE;
  }
}

const SCORE_LETTERS = { C: 0, D: 1, E: 2, F: 3, G: 4, A: 5, B: 6 };

function pitchDiatonic(pitch) {
  const match = /^([A-G])(#|b)?(-?\d+)$/.exec(String(pitch || ''));
  if (!match) return null;
  return SCORE_LETTERS[match[1]] + (Number(match[3]) - 4) * 7;
}

/* Flatten the measures into an ordered, beat-timed phrase. A measure with no
   notes (the 18-bar multi-rest) contributes a barline but no notes; grace
   notes sit at their current beat without advancing it. Nothing is corrected:
   every note is placed exactly as read (its `uncertain` flag is passed through). */
function scoreTimeline(score) {
  const measures = (score && Array.isArray(score.measures)) ? score.measures : [];
  const events = [];
  const bars = [];
  let beat = 0;
  let barIndex = 0;
  measures.forEach((measure) => {
    const list = Array.isArray(measure.notes) ? measure.notes : [];
    if (!list.length) return;
    barIndex += 1;
    bars.push({ number: measure.number, startBeat: beat });
    let local = 0;
    list.forEach((ev) => {
      const beats = Number(ev && ev.beats) > 0 ? Number(ev.beats) : 0.5;
      const onset = beat + local;
      events.push({
        pitch: ev && ev.pitch ? String(ev.pitch) : null,
        duration: ev && ev.duration ? String(ev.duration) : 'quarter',
        beats,
        onset,
        barBeat: local,
        accidental: ev && ev.accidental ? ev.accidental : '',
        dotted: Boolean(ev && ev.dotted),
        grace: Boolean(ev && ev.grace),
        tie: Boolean(ev && ev.tie),
        rest: Boolean(ev && ev.rest) || !(ev && ev.pitch),
        uncertain: Boolean(ev && ev.uncertain),
      });
      if (!(ev && ev.grace)) local += beats;
    });
    beat += local;
  });
  return { events, bars, totalBeats: Math.max(1, beat) };
}

function noteKindForDuration(duration) {
  if (duration === 'half' || duration === 'whole') return 'half';
  if (duration === 'quarter' || duration === 'dotted-quarter') return 'quarter';
  return 'eighth';
}

/* The main staff ribbon carries the score, in order, one pass per coil. Extra
   ribbons keep the procedural pattern. */
function buildScoreRibbonNotes(ribbon, score) {
  const timeline = scoreTimeline(score);
  const notes = [];
  if (!timeline.events.length) return notes;
  const span = ribbon.yMax - ribbon.yMin;
  const padFrac = ribbon.padHeight / span;
  const startF = Math.min(0.45, padFrac * 0.3);
  const endF = 1 - padFrac * 0.18;
  const passes = Math.max(4, Math.round(ribbon.totalTurns));
  const passSpan = (endF - startF) / passes;
  const totalBeats = timeline.totalBeats;

  for (let pass = 0; pass < passes; pass += 1) {
    const base = startF + pass * passSpan;
    const at = (beat) => base + passSpan * (beat / totalBeats);
    notes.push({ t: at(0), step: 0, kind: 'clef', accidental: '', ledgers: 0, ledgerSign: 1, size: 1.0 });
    timeline.bars.forEach((bar, index) => {
      if (index > 0) {
        notes.push({ t: at(bar.startBeat), step: 0, kind: 'barline', accidental: '', ledgers: 0, ledgerSign: 1, size: 0.95 });
      }
    });
    timeline.events.forEach((ev) => {
      const t = at(ev.onset);
      if (ev.rest) {
        notes.push({ t, step: 0, kind: 'rest', accidental: '', ledgers: 0, ledgerSign: 1, size: 0.62 });
        return;
      }
      const diatonic = pitchDiatonic(ev.pitch);
      if (diatonic === null) return;
      /* B4 = middle line = 0; a diatonic step is half a staff-line gap, so the
         structured step (one per line gap) is stepReal / 2. */
      const stepReal = diatonic - 6;
      const ledgers = Math.max(0, Math.ceil((Math.abs(stepReal) - 4) / 2));
      const kind = noteKindForDuration(ev.duration);
      notes.push({
        t,
        step: stepReal / 2,
        kind,
        accidental: ev.accidental || '',
        dotted: ev.dotted,
        ledgers,
        ledgerSign: stepReal >= 0 ? 1 : -1,
        size: ev.grace ? 0.68 : kind === 'half' ? 0.96 : 0.86,
        uncertain: ev.uncertain,
      });
    });
  }
  notes.push({ t: endF, step: 0, kind: 'finalBar', accidental: '', ledgers: 0, ledgerSign: 1, size: 1.05 });
  notes.sort((a, b) => a.t - b.t);
  return notes;
}

function makeColumnTexture(THREE) {
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  const across = ctx.createLinearGradient(0, 0, 96, 0);
  across.addColorStop(0, 'rgba(255, 255, 255, 0)');
  across.addColorStop(0.3, 'rgba(255, 255, 255, 0.14)');
  across.addColorStop(0.5, 'rgba(255, 255, 255, 0.72)');
  across.addColorStop(0.7, 'rgba(255, 255, 255, 0.14)');
  across.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = across;
  ctx.fillRect(0, 0, 96, 512);

  ctx.globalCompositeOperation = 'destination-in';
  const along = ctx.createLinearGradient(0, 0, 0, 512);
  along.addColorStop(0, 'rgba(0, 0, 0, 0)');
  along.addColorStop(0.2, 'rgba(0, 0, 0, 0.88)');
  along.addColorStop(0.5, 'rgba(0, 0, 0, 1)');
  along.addColorStop(0.8, 'rgba(0, 0, 0, 0.88)');
  along.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = along;
  ctx.fillRect(0, 0, 96, 512);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
}

/* --------------------------------------------------------------------------
   Scene
   -------------------------------------------------------------------------- */

function createHelix(THREE, reduceMotion, score) {
  /* ------------------------------------------------------------------------
     Preset + performance tier
     ------------------------------------------------------------------------ */

  const count = Math.max(1, cardEls.length);
  const maxU = Math.max(1, count - 1);
  const scoreInfo = score || PLACEHOLDER_SCORE;
  const scoreKeys = scoreInfo.keySignature || {};
  const scoreKeySharps = Number.isFinite(Number(scoreKeys.sharps)) ? Number(scoreKeys.sharps) : 0;
  let soundOn = root.dataset.sound === 'on';
  const onSoundChange = (event) => {
    const detail = event && event.detail;
    soundOn = Boolean(detail && detail.on && detail.playing);
  };
  document.addEventListener('site:soundchange', onSoundChange);
  const palette = readPalette();
  const tones = buildTones(palette);
  const toneCards = cardEls.map((el, index) => tones[toneKeyForCard(el, index)]);

  let presetName = pickPresetName();
  let preset = presetFor(presetName);
  let tierName = pickTierName();
  let tier = CONFIG.tiers[tierName] || CONFIG.tiers.high;

  /* world-derived values: filled by buildWorld(), rebuilt in place when the
     viewport preset or performance tier changes (never remounts the canvas) */
  let angleStep = (preset.ANGLE_STEP * Math.PI) / 180;
  let totalHeight = 0;
  let totalOrbitTurns = 0;
  let turns = 0;
  let pitchPerTurn = 0;
  let padHeight = 0;
  let yMin = 0;
  let yMax = 1;
  let cardRadius = preset.RADIUS + CARD_OFFSET;
  let tiltAngle = 0;
  let items = [];
  let ribbons = [];
  let mainRibbon = null;
  let halfW = CONFIG.CARD_W / 2;
  let halfH = CONFIG.CARD_H / 2;
  let mainNotes = [];
  let allNotes = [];
  let noteGroups = new Map();
  let worldGeometries = [];
  let worldMaterials = [];
  let worldTextures = [];
  const sharedTextures = [];
  const coreGeometries = [];

  let disposed = false;
  let firstFrameDone = false;
  let firstRaf = 0;
  let rafId = 0;
  let lastFrameTime = 0;
  let currentY = 0;
  let targetY = 0;
  let needsDraw = true;
  let inView = true;
  let documentVisible = !document.hidden;
  let resizeObserver = null;
  let intersectionObserver = null;
  let lastFrontIndex = -2;
  let activeIndex = -1;
  let activeSection = 'home';
  let debugMode = DEBUG;
  let debugPanel = null;
  let debugMarker = null;

  /* viewport + mapping state (filled by layout()) */
  let vw = 1;
  let vh = 1;
  let stepPx = 500;
  let helixTop = 0;
  let helixScrollStart = 0;
  let aboutTop = 0;
  let aboutHeight = 0;
  let contactTop = 0;
  let contactHeight = 0;
  let navOffset = 0;
  let pxPerUnit = 100;
  let perspectivePx = 1000;
  let cameraDistance = 14;
  let halfViewHeight = 3;
  let lastW = 0;
  let lastH = 0;
  let lastDpr = 0;
  let frontCardTarget = 440;

  /* camera state (updated in draw) */
  let camAngle = FOCAL_ANGLE;
  let camBaseAngle = FOCAL_ANGLE;
  let camHeight = 0;
  let camProgress = 0;
  let camIdle = 0;
  const camPos = new THREE.Vector3(0, 0, cameraDistance);
  const camTarget = new THREE.Vector3(0, 0, 0);

  /* pointer reaction state (notes lift around the pointer; shared uniforms only,
     so no per-note objects are created or updated on the CPU) */
  const pointerNdc = new THREE.Vector2(0, 0);
  const pointerWorld = new THREE.Vector3(0, -999, 0);
  const pointerRay = new THREE.Raycaster();
  let pointerInside = false;
  let pointerIsTouch = false;
  let pointerTouchDown = false;
  let touchHoldUntil = 0;
  let pointerLift = 0;
  let pointerLiftVel = 0;
  let pointerLiftTime = 0;

  /* scroll interaction state (magnetic snap) */
  let lastInputAt = -1e9;
  let snapActive = false;
  let snapTargetY = 0;
  let syncingScroll = false;
  let fpsTime = 0;
  let fpsFrames = 0;

  /* last timeline output, exposed for the API/tests */
  let state = {
    s: 0,
    progress: 0,
    cardsAlpha: 0,
    sceneAlpha: 1,
    entryTwist: 0,
    camAngle: 0,
    camHeight: 0,
    activeIndex: -1,
    activeSection: 'home',
  };

  THREE.ColorManagement.enabled = false;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: false,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x2b1e33, 1);

  const canvas = renderer.domElement;
  canvas.className = 'helix-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.tabIndex = -1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(preset.FOV, 1, 0.08, 160);

  /* the helix group is static in world space — never rotated or translated */
  const helixGroup = new THREE.Group();
  scene.add(helixGroup);
  const debugGroup = new THREE.Group();
  debugGroup.visible = debugMode;
  scene.add(debugGroup);

  /* soft light that follows the pointer across the helix surface */
  const pointerGlowTexture = makePointerGlowTexture(THREE);
  if (pointerGlowTexture) sharedTextures.push(pointerGlowTexture);
  const pointerGlowMaterial = new THREE.SpriteMaterial({
    map: pointerGlowTexture,
    color: new THREE.Color(),
    transparent: true,
    opacity: 0,
    depthTest: false,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pointerGlow = new THREE.Sprite(pointerGlowMaterial);
  pointerGlow.scale.set(4.4, 4.4, 1);
  pointerGlow.renderOrder = 2;
  pointerGlow.visible = false;
  helixGroup.add(pointerGlow);

/* --- full-viewport background gradient (CSS mirrors the same values) --- */
  const bgGeometry = new THREE.PlaneGeometry(2, 2);
  coreGeometries.push(bgGeometry);
  const bgUniforms = {
    uA: { value: new THREE.Color() },
    uB: { value: new THREE.Color() },
    uC: { value: new THREE.Color() },
    uRadial: { value: 0 },
    uAspect: { value: 1 },
  };
  const bgMaterial = new THREE.ShaderMaterial({
    uniforms: bgUniforms,
    depthTest: false,
    depthWrite: false,
    fog: false,
    vertexShader: `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position.xy, 0.9999, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 uA;
      uniform vec3 uB;
      uniform vec3 uC;
      uniform float uRadial;
      uniform float uAspect;
      varying vec2 vUv;
      void main() {
        vec3 linear = mix(uB, uA, vUv.y);
        vec2 q = (vUv - 0.5) * vec2(uAspect, 1.0);
        float glow = smoothstep(0.95, 0.0, length(q));
        vec3 radial = mix(uB, uC, glow);
        gl_FragColor = vec4(mix(linear, radial, uRadial), 1.0);
      }
    `,
  });
  const bgMesh = new THREE.Mesh(bgGeometry, bgMaterial);
  bgMesh.frustumCulled = false;
  bgMesh.renderOrder = -1000;
  scene.add(bgMesh);

  /* --- shared uniforms for palette ink, depth cue and culling --- */
  const shared = {
    uNear: { value: 8 },
    uFar: { value: 16 },
    uCamY: { value: 0 },
    uCullHalf: { value: 16 },
    uYMin: { value: 0 },
    uYMax: { value: 1 },
    uFadeLen: { value: 1 },
    uFrontStaff: { value: new THREE.Color() },
    uBackStaff: { value: new THREE.Color() },
    uFrontNote: { value: new THREE.Color() },
    uBackNote: { value: new THREE.Color() },
    uAccent: { value: new THREE.Color() },
    uFog: { value: new THREE.Color() },
    uActiveT: { value: -10 },
    uTime: { value: 0 },
    uSound: { value: 0 },
    uPointer: { value: new THREE.Vector3(0, -999, 0) },
    uPointerRadius: { value: 1.75 },
    uLift: { value: 0 },
    uLiftMotion: { value: 1 },
    uGlow: { value: new THREE.Color() },
  };

  const ribbonVertex = `
    varying vec2 vUv;
    varying float vDepth;
    varying float vWorldY;
    void main() {
      vUv = uv;
      vWorldY = position.y;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
      vDepth = -mvPosition.z;
      gl_Position = projectionMatrix * mvPosition;
    }
  `;
  const ribbonFragment = `
    uniform sampler2D map;
    uniform vec3 uFront;
    uniform vec3 uBack;
    uniform vec3 uFog;
    uniform float uNear;
    uniform float uFar;
    uniform float uMinAlpha;
    uniform float uMaxAlpha;
    uniform float uOpacity;
    uniform float uCamY;
    uniform float uCullHalf;
    uniform float uYMin;
    uniform float uYMax;
    uniform float uFadeLen;
    varying vec2 vUv;
    varying float vDepth;
    varying float vWorldY;
    void main() {
      if (abs(vWorldY - uCamY) > uCullHalf) discard;
      vec4 texel = texture2D(map, vUv);
      if (texel.a < 0.012) discard;
      float front = 1.0 - smoothstep(uNear, uFar, vDepth);
      float endFade = smoothstep(uYMin, uYMin + uFadeLen, vWorldY) *
                      (1.0 - smoothstep(uYMax - uFadeLen, uYMax, vWorldY));
      vec3 color = mix(mix(uBack, uFog, 0.35), uFront, front);
      float alpha = texel.a * uOpacity * endFade * mix(uMinAlpha, uMaxAlpha, front);
      if (alpha < 0.004) discard;
      gl_FragColor = vec4(color, alpha);
    }
  `;

  const ribbonTexture = makeRibbonTexture(THREE, renderer.capabilities.getMaxAnisotropy(), scoreKeySharps);
  if (ribbonTexture) sharedTextures.push(ribbonTexture);

  /* --- soft central column glow, sitting behind the coil --- */
  const columnTexture = makeColumnTexture(THREE);
  if (columnTexture) sharedTextures.push(columnTexture);
  const columnGeometry = new THREE.PlaneGeometry(CONFIG.columnWidth, CONFIG.columnHeight);
  coreGeometries.push(columnGeometry);
  const columnMaterial = new THREE.MeshBasicMaterial({
    map: columnTexture,
    color: new THREE.Color(),
    transparent: true,
    opacity: CONFIG.columnOpacityDark,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const column = new THREE.Mesh(columnGeometry, columnMaterial);
  column.position.set(0, 0, CONFIG.columnZ);
  column.renderOrder = 0;
  scene.add(column);

  const noteVertex = `
    attribute float aT;
    attribute float aAlpha;
    uniform float uNear;
    uniform float uFar;
    uniform float uBackScale;
    uniform float uCamY;
    uniform float uCullHalf;
    uniform float uYMin;
    uniform float uYMax;
    uniform float uFadeLen;
    uniform vec3 uPointer;
    uniform float uPointerRadius;
    uniform float uLift;
    uniform float uLiftMotion;
    uniform float uTime;
    varying float vFront;
    varying float vT;
    varying float vUvMix;
    varying vec2 vUv;
    varying float vAlpha;
    varying float vCulled;
    varying float vLift;
    void main() {
      vec4 worldCenter = modelMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float pd = distance(worldCenter.xyz, uPointer);
      float falloff = 1.0 - smoothstep(0.0, uPointerRadius, pd);
      falloff = falloff * falloff * (3.0 - 2.0 * falloff);
      float ripple = 0.9 + 0.1 * sin(uTime * 5.0 - pd * 5.5);
      float lift = falloff * uLift * ripple;
      float motion = lift * uLiftMotion;
      vec3 radial = normalize(vec3(worldCenter.x, 0.0, worldCenter.z) + vec3(0.00001));
      vec3 offset = radial * (motion * 0.62) + vec3(0.0, motion * 0.28, 0.0);
      vec3 offsetView = (modelViewMatrix * vec4(offset, 0.0)).xyz;
      vec4 center = modelViewMatrix * instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
      float front = 1.0 - smoothstep(uNear, uFar, -center.z);
      float s = mix(uBackScale, 1.0, front) * (1.0 + motion * 0.32);
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(position * s, 1.0);
      mvPosition.xyz += offsetView;
      float endFade = smoothstep(uYMin, uYMin + uFadeLen, worldCenter.y) *
                      (1.0 - smoothstep(uYMax - uFadeLen, uYMax, worldCenter.y));
      vFront = front;
      vT = aT;
      vUv = uv;
      vUvMix = aT;
      vAlpha = aAlpha * endFade;
      vLift = clamp(lift, 0.0, 1.5);
      vCulled = step(uCullHalf, abs(worldCenter.y - uCamY));
      gl_Position = projectionMatrix * mvPosition;
      if (vCulled > 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    }
  `;
  const noteFragment = `
    uniform vec3 uFront;
    uniform vec3 uBack;
    uniform vec3 uAccent;
    uniform vec3 uFog;
    uniform float uMinAlpha;
    uniform float uActiveT;
    uniform float uBand;
    uniform float uBlur;
    uniform float uTime;
    uniform float uSound;
    uniform vec3 uGlow;
    uniform sampler2D map;
    varying float vFront;
    varying float vT;
    varying float vUvMix;
    varying vec2 vUv;
    varying float vAlpha;
    varying float vCulled;
    varying float vLift;
    void main() {
      if (vCulled > 0.5) discard;
      float front = vFront * vFront * (3.0 - 2.0 * vFront);
      float b = (1.0 - front) * uBlur;
      vec4 texel = texture2D(map, vUv) * 0.4;
      texel += texture2D(map, vUv + vec2(b, 0.0)) * 0.15;
      texel += texture2D(map, vUv - vec2(b, 0.0)) * 0.15;
      texel += texture2D(map, vUv + vec2(0.0, b)) * 0.15;
      texel += texture2D(map, vUv - vec2(0.0, b)) * 0.15;
      if (texel.a < 0.045) discard;
      vec3 color = mix(mix(uBack, uFog, 0.35), uFront, front);
      float band = 1.0 - smoothstep(uBand * 0.4, uBand, abs(vT - uActiveT));
      float lift = clamp(vLift, 0.0, 1.0);
      color = mix(color, uAccent, clamp(band * front + lift * 0.55 * front, 0.0, 1.0));
      /* lifted notes glow coral/blush and gain a soft halo */
      color = mix(color, uGlow, lift * 0.35 * front);
      color += uGlow * lift * 0.22 * front;
      color *= 1.0 + 0.16 * uSound * front * (0.5 + 0.5 * sin(uTime * 2.4 + vT * 36.0));
      float alpha = texel.a * vAlpha * mix(uMinAlpha, 0.95 + 0.05 * lift, front);
      if (alpha < 0.004) discard;
      gl_FragColor = vec4(color, alpha);
    }
  `;

  /* --- brackets, pins + note connectors (fixed to the cards + ribbons) --- */
  const bracketMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(),
    transparent: true,
    opacity: 0.55,
    depthTest: false,
    depthWrite: false,
  });
  const connectorMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(),
    transparent: true,
    opacity: 0.78,
    depthTest: false,
    depthWrite: false,
  });

  function addRod(parent, a, b, radius, material, order = 4) {
    const delta = new THREE.Vector3().subVectors(b, a);
    const length = delta.length();
    if (length < 0.0001) return;
    const geometry = new THREE.CylinderGeometry(radius, radius, length, 6, 1, false);
    worldGeometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.position.copy(a).addScaledVector(delta, 0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), delta.clone().normalize());
    mesh.renderOrder = order;
    parent.add(mesh);
  }

  function nearestEdgePoint(localX, localY, halfWidth, halfHeight) {
    const dx = halfWidth - Math.abs(localX);
    const dy = halfHeight - Math.abs(localY);
    if (dx < 0 || dy < 0) {
      return { x: clamp(localX, -halfWidth, halfWidth), y: clamp(localY, -halfHeight, halfHeight) };
    }
    if (dx < dy) return { x: (localX < 0 ? -1 : 1) * halfWidth, y: localY };
    return { x: localX, y: (localY < 0 ? -1 : 1) * halfHeight };
  }

  function cardFrame(item) {
    const sin = Math.sin(item.theta);
    const cos = Math.cos(item.theta);
    return {
      cx: cardRadius * sin,
      cy: item.y,
      cz: cardRadius * cos,
      rx: cos,
      rz: -sin,
      ox: sin,
      oz: cos,
      world(x, y, z) {
        return new THREE.Vector3(
          this.cx + this.rx * x + this.ox * z,
          this.cy + y,
          this.cz + this.rz * x + this.oz * z
        );
      },
    };
  }

  /* --- ?debug=1: refs filled by buildWorld() --- */
  let cameraPathLine = null;
  let cameraPathGeometry = null;
  let debugCurveMaterial = null;
  let debugPathMaterial = null;
  let debugDotMaterial = null;
  let debugMarkerMaterial = null;

  function rebuildCameraPath() {
    if (!cameraPathLine || !cameraPathGeometry) return;
    const pts = [];
    const steps = 240;
    for (let i = 0; i <= steps; i += 1) {
      const p = i / steps;
      const angle = FOCAL_ANGLE + p * totalOrbitTurns * TAU;
      pts.push(
        new THREE.Vector3(
          cameraDistance * Math.sin(angle),
          p * totalHeight,
          cameraDistance * Math.cos(angle)
        )
      );
    }
    cameraPathGeometry.setFromPoints(pts);
  }

  /* ------------------------------------------------------------------------
     World: everything derived from the active preset + tier. Tear down and
     rebuild in place (same canvas / renderer / scene) on preset or tier change.
     ------------------------------------------------------------------------ */

  function clearWorld() {
    helixGroup.clear();
    debugGroup.clear();
    worldGeometries.forEach((geometry) => geometry.dispose());
    worldMaterials.forEach((material) => material.dispose());
    worldTextures.forEach((texture) => texture.dispose());
    worldGeometries = [];
    worldMaterials = [];
    worldTextures = [];
    cameraPathLine = null;
    cameraPathGeometry = null;
    debugCurveMaterial = null;
    debugPathMaterial = null;
    debugDotMaterial = null;
    debugMarkerMaterial = null;
    debugMarker = null;
    items = [];
    ribbons = [];
    mainRibbon = null;
    mainNotes = [];
    allNotes = [];
    noteGroups = new Map();
  }

  function buildWorld() {
    clearWorld();

    angleStep = (preset.ANGLE_STEP * Math.PI) / 180;
    totalHeight = maxU * preset.CARD_PITCH;
    totalOrbitTurns = (maxU * preset.ANGLE_STEP) / 360;
    turns = maxU * (CONFIG.ribbonLoopsPerStep + preset.ANGLE_STEP / 360);
    pitchPerTurn = totalHeight / turns;
    padHeight = CONFIG.padTurns * pitchPerTurn;
    yMin = -padHeight;
    yMax = totalHeight + padHeight;
    cardRadius = preset.RADIUS + CARD_OFFSET;
    /* cards are level: the slope roll is zeroed out by default */
    tiltAngle = Math.atan(preset.CARD_PITCH / angleStep / preset.RADIUS) * clamp(HELIX_TILT_MULTIPLIER, 0, 1);
    halfW = CONFIG.CARD_W / 2;
    halfH = CONFIG.CARD_H / 2;
    root.style.setProperty('--helix-steps', String(maxU));

    shared.uYMin.value = yMin;
    shared.uYMax.value = yMax;
    shared.uFadeLen.value = Math.max(0.8, CONFIG.padTurns * pitchPerTurn * 0.9);

  /* --- item layout: fixed world positions along the helix --- */
    items = cardEls.map((el, index) => {
    const id = el.dataset.card || el.id;
    const theta = FOCAL_ANGLE + index * angleStep;
    const y = index * preset.CARD_PITCH;
    return {
      el,
      index,
      id,
      u: index,
      t: index / maxU,
      theta,
      y,
      x: cardRadius * Math.sin(theta),
      z: cardRadius * Math.cos(theta),
    };
  });


  /* --- ribbons: the main score plus thinner woven extras --- */
    ribbons = [];
  function addRibbon(def) {
    const ribbon = {
      main: Boolean(def.main),
      radius: RADIUS + (def.radiusOffset || 0),
      phase: def.main ? FOCAL_ANGLE : ((def.phase || 0) * Math.PI) / 180,
      dir: def.dir || 1,
      turns: (def.main ? 1 : def.turnsFactor) * turns,
      halfHeight: CONFIG.ribbonHalf * (def.width || 1),
      alpha: def.alpha === undefined ? 1 : def.alpha,
      density: def.density === undefined ? 1 : def.density,
      noteScale: def.noteScale === undefined ? 1 : def.noteScale,
      noteAlpha: def.noteAlpha === undefined ? 1 : def.noteAlpha,
      segmentsPerTurn: def.segmentsPerTurn || CONFIG.mainSegmentsPerTurn,
      yMin,
      yMax,
      padHeight,
      totalHeight,
    };
    ribbon.totalTurns = Math.abs(ribbon.turns) * ((yMax - yMin) / totalHeight);
    ribbon.length = ribbon.totalTurns * TAU * ribbon.radius;
    ribbons.push(ribbon);
    return ribbon;
  }
    mainRibbon = addRibbon({
    main: true,
    radiusOffset: 0,
    dir: 1,
    width: 1,
    alpha: 1,
    density: 1,
    noteScale: 1,
    noteAlpha: 1,
    segmentsPerTurn: CONFIG.mainSegmentsPerTurn,
  });
    /* phones keep the main score ribbon + at most one woven extra */
    const mobileWorld = presetName === 'mobile';
    const extraLimit = mobileWorld ? Math.min(1, tier.extraRibbons === undefined ? 1 : tier.extraRibbons) : (tier.extraRibbons === undefined ? CONFIG.extraRibbons.length : tier.extraRibbons);
    const extra = CONFIG.extraRibbons.slice(0, clamp(extraLimit, 0, CONFIG.extraRibbons.length));
    extra.forEach((def) => addRibbon(def));


  /* the single source of truth for points on a ribbon:
     angle(y) = phase + dir * (y / TOTAL_HEIGHT) * turns * 2pi */
  function ribbonPoint(ribbon, y, radiusOffset = 0, yOffset = 0) {
    const angle = ribbon.phase + ribbon.dir * (y / totalHeight) * ribbon.turns * TAU;
    const radius = ribbon.radius + radiusOffset;
    return {
      x: radius * Math.sin(angle),
      y: y + yOffset,
      z: radius * Math.cos(angle),
      angle,
    };
  }

  /* shared card-space helix point: t in card steps (0..maxU), y = t * CARD_PITCH */
  function helixPoint(t, radiusOffset = 0, yOffset = 0) {
    const y = t * preset.CARD_PITCH;
    const angle = FOCAL_ANGLE + t * angleStep;
    const radius = preset.RADIUS + radiusOffset;
    return { x: radius * Math.sin(angle), y: y + yOffset, z: radius * Math.cos(angle), angle };
  }

  /* --- staff ribbons: one merged buffer per ribbon, static in world space --- */
  ribbons.forEach((ribbon, index) => {
    const material = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: ribbonTexture },
        uFront: shared.uFrontStaff,
        uBack: shared.uBackStaff,
        uFog: shared.uFog,
        uNear: shared.uNear,
        uFar: shared.uFar,
        uMinAlpha: { value: CONFIG.staffMinAlpha },
        uMaxAlpha: { value: CONFIG.staffMaxAlpha },
        uOpacity: { value: ribbon.alpha },
        uCamY: shared.uCamY,
        uCullHalf: shared.uCullHalf,
        uYMin: shared.uYMin,
        uYMax: shared.uYMax,
        uFadeLen: shared.uFadeLen,
      },
      vertexShader: ribbonVertex,
      fragmentShader: ribbonFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    worldMaterials.push(material);

    const segmentScale = mobileWorld ? Math.min(tier.segmentScale, CONFIG.tiers.low.segmentScale) : tier.segmentScale;
    const segments = Math.max(36, Math.round(ribbon.totalTurns * ribbon.segmentsPerTurn * segmentScale));
    const positions = [];
    const uvs = [];
    const indices = [];
    for (let i = 0; i <= segments; i += 1) {
      const y = lerp(ribbon.yMin, ribbon.yMax, i / segments);
      const bottom = ribbonPoint(ribbon, y, 0, -ribbon.halfHeight);
      const top = ribbonPoint(ribbon, y, 0, ribbon.halfHeight);
      positions.push(bottom.x, bottom.y, bottom.z, top.x, top.y, top.z);
      const u = (y - ribbon.yMin) / CONFIG.ribbonTileLength;
      uvs.push(u, 0, u, 1);
      if (i < segments) {
        const a = i * 2;
        indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
      }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geometry.setIndex(indices);
    worldGeometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.renderOrder = index === 0 ? 2 : 1;
    helixGroup.add(mesh);
  });

  /* --- notes: one InstancedMesh per glyph type, shared across all ribbons --- */
    const budget = clamp(noteBudget() * (mobileWorld ? Math.min(tier.budget, 0.62) : tier.budget), 0.22, 1);
    const rand = mulberry32(CONFIG.noteSeed);
    allNotes = [];
  ribbons.forEach((ribbon) => {
    const list = buildRibbonScore(ribbon, budget, rand, scoreInfo);
    list.forEach((note) => {
      note.ribbon = ribbon;
      note.worldY = lerp(ribbon.yMin, ribbon.yMax, note.t);
      allNotes.push(note);
    });
  });


    noteGroups = new Map();
  allNotes.forEach((note) => {
    const key = `${note.kind}|${note.accidental || ''}|${note.ledgers || 0}|${note.ledgerSign || 1}|${note.dotted ? 1 : 0}`;
    if (!noteGroups.has(key)) noteGroups.set(key, []);
    noteGroups.get(key).push(note);
  });

  const noteDummy = new THREE.Object3D();
  noteDummy.rotation.order = 'YZX';
  noteGroups.forEach((group) => {
    const glyph = makeNoteTexture(THREE, group[0], renderer.capabilities.getMaxAnisotropy());
    if (!glyph) return;
    worldTextures.push(glyph.texture);
    /* width and height follow the glyph's own intrinsic aspect ratio */
    const geometry = new THREE.PlaneGeometry(
      CONFIG.noteSize * glyph.widthFrac,
      CONFIG.noteSize * glyph.heightFrac
    );
    worldGeometries.push(geometry);
    const ts = new Float32Array(group.length);
    const alphas = new Float32Array(group.length);
    group.forEach((note, index) => {
      ts[index] = note.t;
      alphas[index] = note.ribbon.noteAlpha;
    });
    geometry.setAttribute('aT', new THREE.InstancedBufferAttribute(ts, 1));
    geometry.setAttribute('aAlpha', new THREE.InstancedBufferAttribute(alphas, 1));

    const material = new THREE.ShaderMaterial({
      uniforms: {
        uFront: shared.uFrontNote,
        uBack: shared.uBackNote,
        uAccent: shared.uAccent,
        uFog: shared.uFog,
        uNear: shared.uNear,
        uFar: shared.uFar,
        uCamY: shared.uCamY,
        uCullHalf: shared.uCullHalf,
        uYMin: shared.uYMin,
        uYMax: shared.uYMax,
        uFadeLen: shared.uFadeLen,
        uMinAlpha: { value: CONFIG.noteMinOpacity },
        uActiveT: shared.uActiveT,
        uBand: { value: CONFIG.noteCoralBand },
        uBlur: { value: 0.0075 },
        uTime: shared.uTime,
        uSound: shared.uSound,
        uPointer: shared.uPointer,
        uPointerRadius: shared.uPointerRadius,
        uLift: shared.uLift,
        uLiftMotion: shared.uLiftMotion,
        uGlow: shared.uGlow,
        map: { value: glyph.texture },
      },
      vertexShader: noteVertex,
      fragmentShader: noteFragment,
      transparent: true,
      depthTest: false,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    worldMaterials.push(material);

    const mesh = new THREE.InstancedMesh(geometry, material, group.length);
    mesh.frustumCulled = false;
    mesh.renderOrder = 3;
    group.forEach((note, index) => {
      const ribbon = note.ribbon;
      const p = ribbonPoint(ribbon, note.worldY, 0.075, note.step * CONFIG.staffSpacing);
      const slope = Math.atan(totalHeight / (ribbon.dir * ribbon.turns * TAU) / ribbon.radius);
      noteDummy.position.set(p.x, p.y, p.z);
      noteDummy.rotation.set(0, p.angle, slope);
      const size = note.size * ribbon.noteScale;
      noteDummy.scale.set(size, size, 1);
      noteDummy.updateMatrix();
      mesh.setMatrixAt(index, noteDummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
    helixGroup.add(mesh);
  });


    mainNotes = allNotes.filter(
    (note) => note.ribbon.main && note.kind !== 'clef' && note.kind !== 'barline' && note.kind !== 'finalBar'
  );

  function cardFrame(item) {
    const sin = Math.sin(item.theta);
    const cos = Math.cos(item.theta);
    return {
      cx: cardRadius * sin,
      cy: item.y,
      cz: cardRadius * cos,
      rx: cos,
      rz: -sin,
      ox: sin,
      oz: cos,
      world(x, y, z) {
        return new THREE.Vector3(
          this.cx + this.rx * x + this.ox * z,
          this.cy + y,
          this.cz + this.rz * x + this.oz * z
        );
      },
    };
  }

    items.forEach((item) => {
    const frame = cardFrame(item);
    /* pins attach on the card's side edges and reach back to the ribbon plane */
    [-1, 1].forEach((side) => {
      const x = side * (halfW - 0.07);
      const pinCard = frame.world(x, 0.16, -0.008);
      const pinRibbon = frame.world(x, 0.16, -CARD_OFFSET);
      addRod(helixGroup, pinRibbon, pinCard, 0.024, bracketMaterial, 4);
    });
    addRod(
      helixGroup,
      frame.world(-(halfW - 0.07), 0.16, -CARD_OFFSET * 0.5),
      frame.world(halfW - 0.07, 0.16, -CARD_OFFSET * 0.5),
      0.02,
      bracketMaterial,
      4
    );

    /* thin connector from the nearest note on the main ribbon to the edge */
    let nearest = null;
    let best = Infinity;
    mainNotes.forEach((note) => {
      const d = Math.abs(note.worldY - item.y);
      if (d < best) {
        best = d;
        nearest = note;
      }
    });
    if (nearest) {
      const np = ribbonPoint(mainRibbon, nearest.worldY, 0.1, nearest.step * CONFIG.staffSpacing);
      const anchor = new THREE.Vector3(np.x, np.y, np.z);
      const dx = anchor.x - frame.cx;
      const dz = anchor.z - frame.cz;
      const localX = dx * frame.rx + dz * frame.rz;
      const localY = anchor.y - frame.cy;
      const edge = nearestEdgePoint(localX, localY, halfW * 0.96, halfH * 0.96);
      addRod(helixGroup, anchor, frame.world(edge.x, edge.y, 0), 0.016, connectorMaterial, 4);
    }
  });


  /* --- ?debug=1: helix curve, card markers/normals, camera path --- */
    {
    const helixLineMaterial = new THREE.LineBasicMaterial({
      color: 0xf7d5d0,
      depthTest: false,
      transparent: true,
      opacity: 0.85,
    });
    worldMaterials.push(helixLineMaterial);
    debugCurveMaterial = helixLineMaterial;
    debugDotMaterial = new THREE.MeshBasicMaterial({ color: 0xf7d5d0, depthTest: false });
    worldMaterials.push(debugDotMaterial);
    const curvePoints = [];
    const steps = Math.max(120, Math.round((yMax - yMin) * 12));
    for (let i = 0; i <= steps; i += 1) {
      const y = lerp(yMin, yMax, i / steps);
      const p = ribbonPoint(mainRibbon, y, CARD_OFFSET, 0);
      curvePoints.push(new THREE.Vector3(p.x, p.y, p.z));
    }
    const curveGeometry = new THREE.BufferGeometry().setFromPoints(curvePoints);
    worldGeometries.push(curveGeometry);
    const curveLine = new THREE.Line(curveGeometry, helixLineMaterial);
    curveLine.renderOrder = 20;
    debugGroup.add(curveLine);

    const dotGeometry = new THREE.SphereGeometry(0.075, 10, 8);
    worldGeometries.push(dotGeometry);
    const dotMaterial = debugDotMaterial;
    items.forEach((item) => {
      const origin = new THREE.Vector3(item.x, item.y, item.z);
      const dot = new THREE.Mesh(dotGeometry, dotMaterial);
      dot.position.copy(origin);
      dot.renderOrder = 21;
      debugGroup.add(dot);

      const normal = new THREE.Vector3(Math.sin(item.theta), 0, Math.cos(item.theta));
      const arrow = new THREE.ArrowHelper(normal, origin, 1.35, 0xd98880, 0.3, 0.17);
      worldMaterials.push(arrow.line.material, arrow.cone.material);
      arrow.line.material.depthTest = false;
      arrow.cone.material.depthTest = false;
      arrow.line.renderOrder = 22;
      arrow.cone.renderOrder = 22;
      debugGroup.add(arrow);
    });

    const pathMaterial = new THREE.LineBasicMaterial({
      color: 0xd98880,
      depthTest: false,
      transparent: true,
      opacity: 0.95,
    });
    worldMaterials.push(pathMaterial);
    debugPathMaterial = pathMaterial;
    cameraPathGeometry = new THREE.BufferGeometry();
    worldGeometries.push(cameraPathGeometry);
    cameraPathLine = new THREE.Line(cameraPathGeometry, pathMaterial);
    cameraPathLine.frustumCulled = false;
    cameraPathLine.renderOrder = 23;
    debugGroup.add(cameraPathLine);

    debugMarkerMaterial = new THREE.MeshBasicMaterial({ color: 0xd98880, depthTest: false });
    worldMaterials.push(debugMarkerMaterial);
    debugMarker = new THREE.Mesh(dotGeometry, debugMarkerMaterial);
    debugMarker.renderOrder = 24;
    debugGroup.add(debugMarker);
  }

    rebuildCameraPath();
  }

  /* re-evaluate preset + tier (resize / orientation); rebuilds only if changed */
  function refreshPreset() {
    const nextPresetName = pickPresetName();
    const nextTierName = pickTierName();
    if (nextPresetName === presetName && nextTierName === tierName) return false;
    presetName = nextPresetName;
    preset = presetFor(presetName);
    tierName = nextTierName;
    tier = CONFIG.tiers[tierName] || CONFIG.tiers.high;
    buildWorld();
    return true;
  }

  function dropTier() {
    const order = ['high', 'mid', 'low'];
    const idx = order.indexOf(tierName);
    if (idx < 0 || idx >= order.length - 1) return false;
    tierName = order[idx + 1];
    tier = CONFIG.tiers[tierName] || CONFIG.tiers.low;
    buildWorld();
    layout();
    return true;
  }

  /* --- palette + section-background runtime (same values feed CSS + WebGL) --- */
  const clearColor = new THREE.Color();
  let lastToneKey = '';

  function setUniformColor(uniform, rgb) {
    uniform.value.setRGB(rgb[0] / 255, rgb[1] / 255, rgb[2] / 255);
  }

  /* One scroll timeline for the whole page: hero wash -> About -> helix
     (projects -> inspiration) -> Message. Every stage reads these anchors so
     the tone, the canvas fade and the camera can never drift apart. */
  function lastCardY() {
    return helixScrollStart + maxU * stepPx;
  }

  function helixFadeStart() {
    return Math.max(aboutTop, helixTop - CONFIG.canvasFadeVh * vh);
  }

  function contactExitEnd() {
    return Math.max(lastCardY() + 1, contactTop);
  }

  function homeAboutF(y) {
    return smoothstep(clamp((y / Math.max(1, aboutTop) - 0.3) / 0.7, 0, 1));
  }

  function aboutToHelixF(y) {
    const start = helixFadeStart();
    return smoothstep(clamp((y - start) / Math.max(1, helixTop - start), 0, 1));
  }

  function helixToContactF(y) {
    const start = lastCardY();
    return smoothstep(clamp((y - start) / Math.max(1, contactExitEnd() - start), 0, 1));
  }

  function sceneAlphaAt(y) {
    if (y <= 0) return 1;
    if (y < aboutTop) return 1 - homeAboutF(y);
    const fadeStart = helixFadeStart();
    if (y < fadeStart) return 0;
    if (y < helixTop) return aboutToHelixF(y);
    const exitStart = lastCardY();
    if (y < exitStart) return 1;
    return 1 - helixToContactF(y);
  }

  function toneAt(y) {
    const firstTone = toneCards[0];
    const lastTone = toneCards[count - 1];
    if (y < aboutTop) {
      if (y <= 0) return tones.home;
      return lerpTone(tones.home, tones.about, homeAboutF(y));
    }
    const fadeStart = helixFadeStart();
    if (y < fadeStart) return tones.about;
    if (y < helixTop) return lerpTone(tones.about, firstTone, aboutToHelixF(y));
    const exitStart = lastCardY();
    if (y < exitStart) {
      const raw = (y - helixScrollStart) / stepPx;
      if (raw <= 0) return firstTone;
      if (raw >= maxU || count <= 1) return lastTone;
      const i = Math.min(maxU - 1, Math.floor(raw));
      const f = smoothstep(raw - i);
      return lerpTone(toneCards[i], toneCards[i + 1], f);
    }
    return lerpTone(lastTone, tones.contact, helixToContactF(y));
  }

  function applyTone(y) {
    const tone = toneAt(y);
    const ink = inkForTone(tone, palette);
    const key =
      `${tone.a.join(',')}|${tone.b.join(',')}|${tone.c.join(',')}|${tone.radial.toFixed(3)}|` +
      `${ink.inkMix.toFixed(3)}`;
    if (key === lastToneKey) return ink;
    lastToneKey = key;

    setUniformColor(bgUniforms.uA, tone.a);
    setUniformColor(bgUniforms.uB, tone.b);
    setUniformColor(bgUniforms.uC, tone.c);
    bgUniforms.uRadial.value = tone.radial;
    bgUniforms.uAspect.value = vw / Math.max(1, vh);

    clearColor.setRGB(ink.fog[0] / 255, ink.fog[1] / 255, ink.fog[2] / 255);
    renderer.setClearColor(clearColor, 1);

    setUniformColor(shared.uFrontStaff, ink.staffFront);
    setUniformColor(shared.uBackStaff, ink.staffBack);
    setUniformColor(shared.uFrontNote, ink.noteFront);
    setUniformColor(shared.uBackNote, ink.noteBack);
    setUniformColor(shared.uAccent, ink.accent);
    setUniformColor(shared.uGlow, ink.glow);
    setUniformColor(shared.uFog, ink.fog);
    setUniformColor({ value: pointerGlowMaterial.color }, ink.glow);
    setUniformColor({ value: columnMaterial.color }, ink.column);
    columnMaterial.opacity = lerp(CONFIG.columnOpacityDark, CONFIG.columnOpacityLight, ink.inkMix);
    setUniformColor({ value: bracketMaterial.color }, ink.bracket);
    setUniformColor({ value: connectorMaterial.color }, ink.connector);

    /* debug marks stay legible on both dark and light section tones */
    if (debugCurveMaterial) debugCurveMaterial.color.setRGB(ink.noteFront[0] / 255, ink.noteFront[1] / 255, ink.noteFront[2] / 255);
    if (debugDotMaterial) debugDotMaterial.color.setRGB(ink.noteFront[0] / 255, ink.noteFront[1] / 255, ink.noteFront[2] / 255);
    if (debugPathMaterial) debugPathMaterial.color.setRGB(ink.accent[0] / 255, ink.accent[1] / 255, ink.accent[2] / 255);
    if (debugMarkerMaterial) debugMarkerMaterial.color.setRGB(ink.accent[0] / 255, ink.accent[1] / 255, ink.accent[2] / 255);

    root.style.setProperty('--helix-card-surface', ink.surface);
    root.style.setProperty('--helix-card-line', ink.surfaceLine);
    root.dataset.tone = ink.light ? 'light' : 'dark';
    if (backdrop) backdrop.style.background = toneBackgroundCss(tone);
    return ink;
  }

  function refreshTones() {
    lastToneKey = '';
    needsDraw = true;
  }

  /* ------------------------------------------------------------------------
     Cards: DOM plaques fixed in world space, projected through the camera
     ------------------------------------------------------------------------ */
  const cardsWorld = document.createElement('div');
  cardsWorld.className = 'helix-world';
  cardEls.forEach((el) => cardsWorld.appendChild(el));
  cardsLayer.appendChild(cardsWorld);

  const upAxis = new THREE.Vector3(0, 1, 0);
  const camForward = new THREE.Vector3();
  const camRight = new THREE.Vector3();
  const camUp = new THREE.Vector3();

  /* camera world -> CSS coordinates (X right, Y down, Z toward viewer).
     The cards stay fixed in world space; only this container transform moves. */
  function updateWorldTransform() {
    camForward.subVectors(camTarget, camPos).normalize();
    camRight.crossVectors(camForward, upAxis).normalize();
    camUp.crossVectors(camRight, camForward);

    const m00 = camRight.x;
    const m01 = -camRight.y;
    const m02 = camRight.z;
    const m10 = -camUp.x;
    const m11 = camUp.y;
    const m12 = -camUp.z;
    const m20 = -camForward.x;
    const m21 = camForward.y;
    const m22 = -camForward.z;

    const cx = pxPerUnit * camPos.x;
    const cy = -pxPerUnit * camPos.y;
    const cz = pxPerUnit * camPos.z;
    const tx = -(m00 * cx + m01 * cy + m02 * cz);
    const ty = -(m10 * cx + m11 * cy + m12 * cz);
    const tz = -(m20 * cx + m21 * cy + m22 * cz) + perspectivePx;

    cardsWorld.style.transform =
      `matrix3d(${m00},${m10},${m20},0,` +
      `${m01},${m11},${m21},0,` +
      `${m02},${m12},${m22},0,` +
      `${tx},${ty},${tz},1)`;
  }

  function updateCards(s, groupAlpha) {
    if (!items.length) return;

    let nearest = -1;
    let nearestDist = Infinity;

    items.forEach((item, index) => {
      const el = item.el;
      const du = item.u - s;
      const distance = Math.abs(du);
      if (distance < nearestDist) {
        nearestDist = distance;
        nearest = index;
      }

      /* the camera faces card i most directly when cos(theta_i - camAngle) = 1 */
      const facingCos = Math.cos(item.theta - camAngle);
      const rangeFade = 1 - smoothstep((distance - (VISIBLE_RANGE - 0.85)) / 0.85);
      const facing = Math.pow(clamp(facingCos, 0, 1), CONFIG.SIDE_FALLOFF);
      const opacity = groupAlpha * rangeFade * (CONFIG.BACK_OPACITY + (1 - CONFIG.BACK_OPACITY) * facing);
      const visible = opacity > 0.006;
      const blur = tier.blur > 0 && presetName !== 'mobile' ? (1 - smoothstep(clamp((facingCos - 0.2) / 0.65, 0, 1))) * tier.blur : 0;

      el.style.opacity = opacity.toFixed(3);
      el.style.visibility = visible ? 'visible' : 'hidden';
      const filter = visible && blur > 0.08 ? `blur(${blur.toFixed(2)}px)` : 'none';
      if (el.style.filter !== filter) el.style.filter = filter;
    });

    const showCards = groupAlpha > 0.2;
    const interactive =
      showCards && groupAlpha > 0.55 && nearestDist < CONFIG.CARD_INTERACT_STEPS ? nearest : -1;

    if (interactive !== lastFrontIndex) {
      lastFrontIndex = interactive;
      cardEls.forEach((card, index) => {
        const isFront = index === interactive;
        card.classList.toggle('is-front', isFront);
        if (isFront) {
          card.style.pointerEvents = 'auto';
          card.removeAttribute('inert');
          card.removeAttribute('aria-hidden');
        } else {
          card.style.pointerEvents = 'none';
          card.setAttribute('inert', '');
          card.setAttribute('aria-hidden', 'true');
        }
      });
    } else if (interactive >= 0) {
      const front = cardEls[interactive];
      if (front.style.pointerEvents !== 'auto') front.style.pointerEvents = 'auto';
    }

    /* Which section is active? The full-bleed About / Message sections take
       over at their top edge; inside the helix runway the camera's nearest
       card picks both the individual card and its group. */
    const navY = currentY + navOffset;
    let nextActive = -1;
    let section = 'home';
    if (navY >= contactTop) {
      section = 'contact';
    } else if (navY >= helixTop) {
      nextActive = nearest;
      section = nextActive >= 0 ? cardSections[nextActive] : (cardSections[0] || 'projects');
    } else if (navY >= aboutTop) {
      section = 'about';
    }

    const sectionChanged = section !== activeSection;
    const cardChanged = nextActive !== activeIndex;
    activeIndex = nextActive;
    state.activeIndex = nextActive;

    if (sectionChanged) {
      activeSection = section;
      state.activeSection = section;
      if (statusEl) statusEl.textContent = section === 'home' ? 'home' : `section: ${section}`;
      document.dispatchEvent(new CustomEvent('site:sectionchange', { detail: { id: section } }));
    }

    if (sectionChanged || (cardChanged && activeIndex >= 0)) {
      /* keep the URL hash in step (replace, never push). A card deep link
         (#project-no-school) stays put while that card is the active one;
         moving on returns the URL to the section group. */
      let currentHash = location.hash.length > 1 ? location.hash.slice(1) : '';
      try {
        currentHash = decodeURIComponent(currentHash);
      } catch (error) {
        /* keep raw fragment */
      }
      const cardId = activeIndex >= 0 ? cardIds[activeIndex] : '';
      const keepCardHash = cardId && currentHash === cardId;
      const want = keepCardHash ? currentHash : section;
      if (currentHash !== want) {
        try {
          history.replaceState(null, '', `#${want}`);
        } catch (error) {
          /* file: or sandboxed contexts may forbid history updates */
        }
      }
    }

    shared.uActiveT.value = activeIndex >= 0 ? items[activeIndex].t : -10;
  }

  /* ------------------------------------------------------------------------
     Camera path — scroll moves the POV around and up the static helix
     ------------------------------------------------------------------------ */

  function updateCamera(time) {
    const rawS = clamp((currentY - helixScrollStart) / stepPx, 0, maxU);
    const progress = maxU > 0 ? rawS / maxU : 0;
    const height = progress * totalHeight;

    camIdle =
      STILL || reduceMotion.matches
        ? 0
        : ((IDLE_DRIFT_DEG * Math.PI) / 180) * Math.sin((time || 0) * CONFIG.idleDriftSpeed);
    camProgress = progress;
    camHeight = height;
    /* ease the camera into the focal point of the first project card as the
       helix returns out of the About wash */
    const twistAmount = currentY < helixTop ? 1 - aboutToHelixF(currentY) : 0;
    const entryTwist = -((CONFIG.entryTwistDeg * Math.PI) / 180) * twistAmount;
    state.entryTwist = entryTwist;
    camBaseAngle = FOCAL_ANGLE + progress * totalOrbitTurns * TAU + entryTwist;
    camAngle = camBaseAngle + camIdle;

    camPos.set(cameraDistance * Math.sin(camAngle), height, cameraDistance * Math.cos(camAngle));
    camTarget.set(0, height + CAMERA_LOOK_AHEAD, 0);
    shared.uCamY.value = height;
    camera.position.copy(camPos);
    camera.up.set(0, 1, 0);
    camera.lookAt(camTarget);
    camera.updateMatrixWorld();

    state.s = rawS;
    state.progress = progress;
    state.camAngle = camAngle;
    state.camHeight = height;

    updateWorldTransform();
    column.position.set(0, height, 0);
    column.rotation.y = camAngle;
    if (debugMarker) debugMarker.position.set(0, height + CAMERA_LOOK_AHEAD, 0);
  }

  let lastHudText = '';
  function updateDebugHud() {
    if (!debugPanel || !debugMode) return;
    const deg = (((camAngle * 180) / Math.PI) % 360 + 360) % 360;
    const activeCard = activeIndex >= 0 ? cardIds[activeIndex] : activeSection || 'home';
    const group = activeIndex >= 0 && activeSection && activeSection !== activeCard ? ` (${activeSection})` : '';
    const text =
      `camera ${deg.toFixed(1)}° · height ${camHeight.toFixed(2)} / ${totalHeight.toFixed(2)} · ` +
      `progress ${camProgress.toFixed(3)} · active ${activeCard}${group}`;
    if (text !== lastHudText) {
      lastHudText = text;
      debugPanel.textContent = text;
    }
  }

  function ensureDebugPanel() {
    if (debugPanel) return;
    debugPanel = document.createElement('div');
    debugPanel.className = 'helix-debug';
    debugPanel.setAttribute('aria-hidden', 'true');
    document.body.appendChild(debugPanel);
  }

  function draw(time) {
    if (disposed) return;
    shared.uTime.value = time * 0.001;
    const soundTarget = soundOn ? 1 : 0;
    shared.uSound.value += (soundTarget - shared.uSound.value) * 0.08;
    if (Math.abs(soundTarget - shared.uSound.value) < 0.002) shared.uSound.value = soundTarget;
    updateCamera(time);
    updatePointer(time);

    /* the helix canvas + cards fade out under the hero->About wash, return as
       the first project card rotates into place, and leave again for Message */
    const fade = Math.max(1, CONFIG.canvasFadeVh * vh);
    const alphaIn = smoothstep(clamp((currentY - (helixTop - fade)) / fade, 0, 1));
    const alphaOut = 1 - helixToContactF(currentY);
    state.cardsAlpha = clamp(alphaIn * alphaOut, 0, 1);

    const sceneAlpha = sceneAlphaAt(currentY);
    state.sceneAlpha = sceneAlpha;
    if (canvas.style.opacity !== sceneAlpha.toFixed(3)) {
      canvas.style.opacity = sceneAlpha.toFixed(3);
    }

    applyTone(currentY);
    updateCards(state.s, state.cardsAlpha);
    renderer.render(scene, camera);
    updateDebugHud();
  }

  /* ------------------------------------------------------------------------
     Layout + sizing
     ------------------------------------------------------------------------ */

  function layout() {
    if (disposed) return false;
    const w = (backdrop && backdrop.clientWidth) || window.innerWidth;
    const h = (backdrop && backdrop.clientHeight) || window.innerHeight;
    if (!w || !h) return false;

    const sizeChanged = w !== vw || h !== vh;
    vw = w;
    vh = h;
    stepPx = clamp(vh * CONFIG.SCROLL_LENGTH_PER_CARD, CONFIG.stepMin, CONFIG.stepMax);
    root.style.setProperty('--helix-step', `${stepPx}px`);
    root.style.setProperty('--helix-steps', String(maxU));

    /* re-measure every scroll anchor after layout settles. About and Message
       are full-bleed flow sections around the helix runway. */
    const scrollY = window.scrollY || 0;
    const docTop = (el) => (el ? el.getBoundingClientRect().top + scrollY : 0);
    aboutTop = aboutEl ? docTop(aboutEl) : 0;
    aboutHeight = aboutEl ? aboutEl.offsetHeight : 0;
    helixTop = helixSection ? docTop(helixSection) : h;
    helixScrollStart = helixTop;
    contactTop = contactEl ? docTop(contactEl) : helixTop + h + maxU * stepPx;
    contactHeight = contactEl ? contactEl.offsetHeight : 0;
    const headerEl = document.querySelector('[data-header]');
    navOffset = (headerEl ? headerEl.offsetHeight : 0) + 0.28 * h;

    const dprCap = Math.min(CONFIG.maxDpr, tier.dpr);
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const deviceChanged = dpr !== lastDpr;
    if (sizeChanged || deviceChanged) {
      lastW = w;
      lastH = h;
      lastDpr = dpr;
      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    }

    if (camera.fov !== preset.FOV) {
      camera.fov = preset.FOV;
      camera.updateProjectionMatrix();
    }
    const tanHalfFov = Math.tan((preset.FOV * Math.PI) / 360);
    perspectivePx = h / 2 / tanHalfFov;
    /* compact preset: 87% of the viewport width in portrait. In short
       landscape (phones on their side) shrink the card to the band between
       the header and the bottom dock so it never clips or hides content. */
    const shortLandscape = presetName === 'mobile' && h < 520 && w > h;
    const cardRatio = CONFIG.CARD_W / CONFIG.CARD_H;
    const targetW = shortLandscape
      ? Math.min(preset.cardWidthFrac * w, Math.max(180, (h - 144) * cardRatio))
      : Math.min(preset.cardWidthFrac * w, preset.cardMaxWidth);
    frontCardTarget = targetW;
    /* 1 world unit = pxPerUnit CSS px; the front card sits at distance
       perspectivePx / pxPerUnit from the camera, so it renders 1:1 (crisp).
       CAMERA_DISTANCE is the minimum pull-back for that viewport preset. */
    pxPerUnit = targetW / CONFIG.CARD_W;
    cameraDistance = Math.max(preset.CAMERA_DISTANCE, cardRadius + perspectivePx / pxPerUnit);
    halfViewHeight = cameraDistance * tanHalfFov;

    camera.aspect = w / h;
    camera.updateProjectionMatrix();

    const frontDist = cameraDistance - cardRadius;
    shared.uNear.value = frontDist - 0.4;
    shared.uFar.value = frontDist + preset.RADIUS * 1.65;
    shared.uCullHalf.value = halfViewHeight + CONFIG.cullMargin + CONFIG.CARD_H;
    bgUniforms.uAspect.value = w / Math.max(1, h);
    column.scale.y = clamp(halfViewHeight / 4.6, 1, 2.4);

    if (cardsLayer) {
      cardsLayer.style.perspective = `${perspectivePx.toFixed(2)}px`;
      cardsLayer.style.perspectiveOrigin = '50% 50%';
      cardsLayer.style.setProperty('--card-w', `${(pxPerUnit * CONFIG.CARD_W).toFixed(2)}px`);
      cardsLayer.style.setProperty('--card-h', `${(pxPerUnit * CONFIG.CARD_H).toFixed(2)}px`);
    }

    /* cards are fixed world-space plaques: set their transforms once per layout */
    items.forEach((item) => {
      const x = item.x * pxPerUnit;
      const y = -item.y * pxPerUnit;
      const z = item.z * pxPerUnit;
      item.el.style.transform =
        `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${z.toFixed(2)}px) ` +
        `rotateY(${item.theta.toFixed(5)}rad)`;
    });

    rebuildCameraPath();
    if (!snapActive) targetY = window.scrollY || 0;
    lastToneKey = '';
    applyTone(currentY);
    needsDraw = true;
    return sizeChanged || deviceChanged;
  }

  /* ------------------------------------------------------------------------
     Frame loop — damped camera follow, magnetic snap, subtle idle orbit
     ------------------------------------------------------------------------ */

  function frame(time) {
    rafId = 0;
    if (disposed) return;
    if (!inView || !documentVisible) {
      lastFrameTime = 0;
      return;
    }
    const rawDt = lastFrameTime ? (time - lastFrameTime) / 1000 : 0.01667;
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    lastFrameTime = time;

    /* ---- magnetic snap: after the input goes quiet, ease the scroll onto
       the nearest card. Any new wheel/touch/key input cancels it at once.
       Never fight the full-screen overlay's scroll lock. */
    if (CONFIG.SNAP_STRENGTH > 0 && !STILL && !reduceMotion.matches && !document.body.classList.contains('modal-open')) {
      const quiet = time - lastInputAt;
      if (!snapActive && quiet > CONFIG.SNAP_DELAY_MS) {
        const y = targetY;
        const span = stepPx * 0.42;
        if (y > helixScrollStart - span && y < lastCardY() + span) {
          const u = clamp((y - helixScrollStart) / stepPx, 0, maxU);
          const snapped = helixScrollStart + Math.round(u) * stepPx;
          if (Math.abs(snapped - y) > 0.75) {
            snapTargetY = snapped;
            snapActive = true;
          }
        }
      }
      if (snapActive) {
        if (quiet <= CONFIG.SNAP_DELAY_MS) {
          snapActive = false;
        } else {
          const k = 1 - Math.exp(-CONFIG.SNAP_STRENGTH * dt);
          targetY += (snapTargetY - targetY) * k;
          if (Math.abs(snapTargetY - targetY) < 0.4) {
            targetY = snapTargetY;
            snapActive = false;
            lastInputAt = time;
          }
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          syncingScroll = true;
          window.scrollTo(0, clamp(targetY, 0, maxScroll));
          syncingScroll = false;
        }
      }
    }

    const diff = targetY - currentY;
    if (Math.abs(diff) > 0.05) {
      currentY += diff * (1 - Math.exp(-CONFIG.DAMPING * dt));
      if (Math.abs(targetY - currentY) < 0.05) currentY = targetY;
    } else if (currentY !== targetY) {
      currentY = targetY;
    }

    draw(time);

    /* ---- auto-drop a performance tier when frames stay under ~40fps for 2s */
    if (!STILL && rawDt > 0 && rawDt < 0.5) {
      fpsTime += rawDt;
      fpsFrames += 1;
      if (fpsTime >= 2) {
        const fps = fpsFrames / fpsTime;
        fpsTime = 0;
        fpsFrames = 0;
        if (fps < 40 && tierName !== 'low') {
          if (dropTier()) {
            lastToneKey = '';
            applyTone(currentY);
            draw(time);
          }
        }
      }
    }

    /* pause rendering once everything has settled off the helix / at rest */
    const settled = Math.abs(targetY - currentY) < 0.2 && !snapActive;
    const idleDrifting = state.sceneAlpha > 0.001 && !STILL && (!reduceMotion.matches || soundOn || pointerLift > 0.01 || pointerInside);
    if (settled && !idleDrifting) {
      return;
    }
    rafId = window.requestAnimationFrame(frame);
  }

  function startLoop() {
    if (disposed || rafId || !firstFrameDone) return;
    if (!inView || !documentVisible) return;
    lastFrameTime = 0;
    rafId = window.requestAnimationFrame(frame);
  }

  function onScroll() {
    if (document.body.classList.contains('modal-open')) {
      /* body is position:fixed behind the overlay; ignore synthetic 0 scroll */
      snapActive = false;
      return;
    }
    const y = window.scrollY || 0;
    targetY = y;
    if (!syncingScroll) {
      snapActive = false;
      lastInputAt = performance.now();
    }
    startLoop();
  }

  /* Slower wheel travel while the helix runway owns the viewport (fine
     pointers only; touch keeps native scrolling + momentum untouched). */
  function onWheel(event) {
    if (event.defaultPrevented || event.ctrlKey || event.metaKey) return;
    if (reduceMotion.matches || document.body.classList.contains('modal-open')) return;
    if (isCoarsePointer() || vw < PRESET_BREAKPOINT) return;
    const y = window.scrollY || 0;
    const y0 = helixScrollStart - vh * 0.85;
    const y1 = lastCardY() + vh * 0.85;
    if (y < y0 || y > y1) return;

    /* let a focused card's inner scroll area scroll before turning the helix */
    const target = event.target;
    if (target && target.closest) {
      if (target.closest('dialog[open]')) return;
      const scrollBox = target.closest('.helix-card.is-front .helix-card__scroll');
      if (scrollBox && scrollBox.scrollHeight > scrollBox.clientHeight + 1) {
        const atTop = scrollBox.scrollTop <= 0;
        const atBottom = scrollBox.scrollTop + scrollBox.clientHeight >= scrollBox.scrollHeight - 1;
        if (!(event.deltaY < 0 && atTop) && !(event.deltaY > 0 && atBottom)) return;
      }
    }

    let delta = event.deltaY;
    if (event.deltaMode === 1) delta *= 16;
    else if (event.deltaMode === 2) delta *= vh;
    delta *= CONFIG.WHEEL_SENSITIVITY;
    if (!Number.isFinite(delta) || delta === 0) return;
    event.preventDefault();
    lastInputAt = performance.now();
    snapActive = false;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo(0, clamp(y + delta, 0, maxScroll));
  }

  function onUserInput() {
    if (document.body.classList.contains('modal-open')) return;
    lastInputAt = performance.now();
    snapActive = false;
    if (reduceMotion.matches) return;
    startLoop();
  }

  /* ------------------------------------------------------------------------
     Pointer reaction: project the pointer ray onto a cylinder just outside the
     helix ribbons and lift nearby notes along the outward normal + slightly up.
     ------------------------------------------------------------------------ */
  function pointerCylinderPoint(out) {
    camera.updateMatrixWorld();
    pointerRay.setFromCamera(pointerNdc, camera);
    const o = pointerRay.ray.origin;
    const d = pointerRay.ray.direction;
    const radius = preset.RADIUS + 0.12;
    const a = d.x * d.x + d.z * d.z;
    const b = 2 * (o.x * d.x + o.z * d.z);
    const c = o.x * o.x + o.z * o.z - radius * radius;
    const disc = b * b - 4 * a * c;
    let t = -1;
    if (disc >= 0 && a > 1e-6) {
      const sq = Math.sqrt(disc);
      const t1 = (-b - sq) / (2 * a);
      const t2 = (-b + sq) / (2 * a);
      t = t1 > 0.05 ? t1 : t2 > 0.05 ? t2 : -1;
    }
    if (t > 0) {
      out.set(o.x + d.x * t, o.y + d.y * t, o.z + d.z * t);
    } else {
      /* ray misses the cylinder: use the closest approach, pushed to the surface */
      const tc = a > 1e-6 ? -(o.x * d.x + o.z * d.z) / a : 0;
      const px = o.x + d.x * tc;
      const py = o.y + d.y * tc;
      const pz = o.z + d.z * tc;
      const len = Math.hypot(px, pz) || 1;
      out.set((px / len) * radius, py, (pz / len) * radius);
    }
    out.y = clamp(out.y, yMin, yMax);
    return out;
  }

  function updatePointer(time) {
    const now = time * 0.001;
    const dt = pointerLiftTime ? Math.min(0.05, Math.max(0.001, now - pointerLiftTime)) : 0.016;
    pointerLiftTime = now;

    if (pointerIsTouch && !pointerTouchDown && now * 1000 > touchHoldUntil) {
      pointerInside = false;
    }
    const active = pointerInside && !STILL && state.sceneAlpha > 0.03;
    const target = active ? 1 : 0;
    const touch = pointerIsTouch;
    const stiffness = touch ? 118 : 88;
    const damping = touch ? 21 : 15;
    pointerLiftVel += (target - pointerLift) * stiffness * dt;
    pointerLiftVel *= Math.exp(-damping * dt);
    pointerLift = clamp(pointerLift + pointerLiftVel * dt, 0, 1.2);
    if (Math.abs(target - pointerLift) < 0.003 && Math.abs(pointerLiftVel) < 0.003) {
      pointerLift = target;
      pointerLiftVel = 0;
    }

    shared.uLift.value = pointerLift;
    /* reduced motion: keep the soft glow, drop the physical lift/scale */
    shared.uLiftMotion.value = reduceMotion.matches ? 0 : 1;
    state.pointerLift = pointerLift;

    if (pointerLift > 0.01) {
      pointerCylinderPoint(pointerWorld);
      shared.uPointer.value.copy(pointerWorld);
      pointerGlow.visible = true;
      pointerGlow.position.copy(pointerWorld);
      pointerGlowMaterial.opacity = pointerLift * (touch ? 0.36 : 0.46);
    } else {
      pointerGlow.visible = false;
      pointerGlowMaterial.opacity = 0;
    }
  }

  function updatePointerFromEvent(event) {
    const w = vw || window.innerWidth;
    const h = vh || window.innerHeight;
    pointerNdc.x = clamp((event.clientX / Math.max(1, w)) * 2 - 1, -1.2, 1.2);
    pointerNdc.y = clamp(-(event.clientY / Math.max(1, h)) * 2 + 1, -1.2, 1.2);
  }

  function onPointerMove(event) {
    if (event.pointerType === 'touch') {
      if (!pointerTouchDown) return;
      pointerIsTouch = true;
    } else if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') {
      return;
    } else {
      pointerIsTouch = false;
    }
    pointerInside = true;
    updatePointerFromEvent(event);
    if (!STILL) startLoop();
  }

  function onPointerDown(event) {
    if (event.pointerType === 'touch') {
      pointerTouchDown = true;
      pointerIsTouch = true;
      pointerInside = true;
      updatePointerFromEvent(event);
      touchHoldUntil = performance.now() + 520;
      if (!STILL) startLoop();
    }
  }

  function onPointerUp(event) {
    if (event.pointerType === 'touch' || pointerTouchDown) {
      pointerTouchDown = false;
      touchHoldUntil = performance.now() + 520;
      if (!STILL) startLoop();
    }
  }

  function onPointerLeave() {
    if (!pointerIsTouch) pointerInside = false;
  }

  function onVisibilityChange() {
    documentVisible = !document.hidden;
    lastFrameTime = 0;
    fpsTime = 0;
    fpsFrames = 0;
    if (documentVisible) {
      startLoop();
    } else if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  let resizeTimer = 0;
  function onWindowResize() {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      if (disposed) return;
      const oldStep = stepPx;
      const oldStart = helixScrollStart;
      const u = oldStep > 0 ? (targetY - oldStart) / oldStep : null;
      const inRunway = u !== null && targetY >= oldStart - 2 && targetY <= oldStart + maxU * oldStep + 2;
      if (refreshPreset()) {
        layout();
        if (inRunway) {
          /* keep the same card in front across the preset switch */
          const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
          const y = clamp(Math.round(helixScrollStart + clamp(u, 0, maxU) * stepPx), 0, maxScroll);
          syncingScroll = true;
          window.scrollTo(0, y);
          syncingScroll = false;
          targetY = y;
          currentY = y;
          snapActive = false;
        }
      } else {
        layout();
      }
      lastInputAt = -1e9;
      draw(performance.now());
      startLoop();
    }, 80);
  }

  function onContextLost(event) {
    event.preventDefault();
    dispose(true);
  }

  /* ------------------------------------------------------------------------
     Section navigation
     ------------------------------------------------------------------------ */

  function targetForId(id) {
    if (!id) return null;
    if (id === 'home') return 0;
    /* full-bleed flow sections: align their top with the viewport */
    if (id === 'about') return aboutTop;
    if (id === 'contact') return contactTop;
    /* a card id (e.g. "project-sidequest") lands on that card; a nav section
       (e.g. "projects") lands on the first card in that group */
    let cardIndex = cardIds.indexOf(id);
    if (cardIndex < 0) cardIndex = cardSections.indexOf(id);
    if (cardIndex >= 0) return helixScrollStart + items[cardIndex].u * stepPx;
    return null;
  }

  function goToSection(id, options = {}) {
    const top = targetForId(id);
    if (top === null) return false;
    const maxScroll = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
    const clamped = clamp(Math.round(top), 0, maxScroll);

    if (options.instant) {
      const previous = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, clamped);
      root.style.scrollBehavior = previous;
      targetY = clamped;
      currentY = clamped;
      if (firstFrameDone) draw(performance.now());
    } else {
      /* same scroll mechanism + camera damping as manual scrolling */
      window.scrollTo({ top: clamped, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
    }

    if (!options.keepHash) {
      try {
        history.replaceState(null, '', `#${id}`);
      } catch (error) {
        /* file: or sandboxed contexts may forbid history updates */
      }
    }
    return true;
  }

  function stepSection(direction) {
    if (activeIndex < 0) return;
    const next = clamp(activeIndex + direction, 0, cardIds.length - 1);
    if (next === activeIndex) return;
    goToSection(cardIds[next]);
  }

  function onKeydown(event) {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const target = event.target;
    if (
      target &&
      target.closest &&
      target.closest('input, textarea, select, [contenteditable="true"], dialog')
    ) {
      return;
    }
    if (activeIndex < 0) return;
    event.preventDefault();
    stepSection(event.key === 'ArrowRight' ? 1 : -1);
  }

  /* ------------------------------------------------------------------------
     Teardown / fallback
     ------------------------------------------------------------------------ */

  function restoreFallback() {
    root.classList.remove('helix-mode');
    clearPending();
    unwrapCards();
    resetCards();
    if (canvas.parentNode) canvas.remove();
    if (debugPanel) debugPanel.remove();
    debugPanel = null;
    root.dataset.helix = 'fallback';
    paintFallbackTones();
    document.dispatchEvent(new CustomEvent('site:helixfallback'));
  }

  function dispose(restore = true) {
    if (disposed) return;
    disposed = true;
    if (firstRaf) window.cancelAnimationFrame(firstRaf);
    if (rafId) window.cancelAnimationFrame(rafId);
    firstRaf = 0;
    rafId = 0;
    window.clearTimeout(resizeTimer);
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('keydown', onKeydown);
    window.removeEventListener('scroll', onScroll);
    window.removeEventListener('wheel', onWheel);
    window.removeEventListener('resize', onWindowResize);
    window.removeEventListener('orientationchange', onWindowResize);
    window.removeEventListener('load', onWindowResize);
    window.removeEventListener('touchstart', onUserInput);
    window.removeEventListener('touchmove', onUserInput);
    window.removeEventListener('pointerdown', onUserInput);
    window.removeEventListener('keydown', onUserInput);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('blur', onPointerLeave);
    canvas.removeEventListener('webglcontextlost', onContextLost);
    document.removeEventListener('site:soundchange', onSoundChange);

    clearWorld();
    coreGeometries.forEach((geometry) => geometry.dispose());
    sharedTextures.forEach((texture) => texture.dispose());
    bgMaterial.dispose();
    columnMaterial.dispose();
    bracketMaterial.dispose();
    connectorMaterial.dispose();
    renderer.dispose();
    try {
      renderer.forceContextLoss();
    } catch (error) {
      /* context may already be gone */
    }

    column.removeFromParent();
    helixGroup.clear();
    debugGroup.clear();
    scene.clear();

    if (restore) {
      restoreFallback();
    } else if (canvas.parentNode) {
      canvas.remove();
    }
  }

  const api = {
    config: {
      ...CONFIG,
      CARD_OFFSET,
      HELIX_TILT_MULTIPLIER,
      CAMERA_LOOK_AHEAD,
      IDLE_DRIFT_DEG,
      FOCAL_ANGLE,
      VISIBLE_RANGE,
      MOBILE_PRESET,
      PRESET_BREAKPOINT,
      get RADIUS() {
        return preset.RADIUS;
      },
      get CARD_PITCH() {
        return preset.CARD_PITCH;
      },
      get ANGLE_STEP() {
        return preset.ANGLE_STEP;
      },
      get FOV() {
        return preset.FOV;
      },
      get CAMERA_DISTANCE() {
        return cameraDistance;
      },
      get CAMERA_DISTANCE_MIN() {
        return preset.CAMERA_DISTANCE;
      },
      get TOTAL_HEIGHT() {
        return totalHeight;
      },
      get TOTAL_ORBIT_TURNS() {
        return totalOrbitTurns;
      },
      get TURNS() {
        return turns;
      },
      get PRESET() {
        return preset;
      },
      get TIER() {
        return { name: tierName, ...tier };
      },
    },
    get ready() {
      return firstFrameDone && !disposed;
    },
    getState() {
      return {
        ready: firstFrameDone && !disposed,
        disposed,
        s: state.s,
        progress: camProgress,
        targetY,
        currentY,
        snapActive,
        camAngle,
        camAngleDeg: (((camAngle * 180) / Math.PI) % 360 + 360) % 360,
        camBaseAngle,
        camIdleDeg: (camIdle * 180) / Math.PI,
        camHeight,
        camPos: [camPos.x, camPos.y, camPos.z],
        totalHeight,
        totalOrbitTurns,
        turns,
        orbitRadiusSteps: totalOrbitTurns,
        cameraDistance,
        cameraDistanceMin: preset.CAMERA_DISTANCE,
        lookAhead: CAMERA_LOOK_AHEAD,
        tiltAngle,
        cardPitch: preset.CARD_PITCH,
        angleStep: preset.ANGLE_STEP,
        radius: preset.RADIUS,
        fov: preset.FOV,
        preset: preset.name,
        tier: tierName,
        stepPx,
        helixTop,
        helixScrollStart,
        aboutTop,
        aboutHeight,
        contactTop,
        contactHeight,
        lastCardY: lastCardY(),
        navOffset,
        maxU,
        cardsAlpha: state.cardsAlpha,
        sceneAlpha: state.sceneAlpha,
        entryTwist: state.entryTwist,
        activeIndex,
        activeSection,
        activeCard: activeIndex >= 0 ? cardIds[activeIndex] : null,
        frontCard: activeIndex >= 0 ? cardEls[activeIndex]?.id || null : null,
        cards: cardIds,
        cardSections,
        sectionIds,
        pxPerUnit,
        perspectivePx,
        width: vw,
        height: vh,
        dpr: renderer.getPixelRatio(),
        tris: renderer.info.render.triangles,
        debug: debugGroup.visible,
        notes: allNotes.length,
        score: {
          placeholder: Boolean(scoreInfo.placeholder),
          title: scoreInfo.title || null,
          noteCount: scoreInfo.measureCount || (scoreInfo.measures ? scoreInfo.measures.length : 0),
        },
        ribbons: ribbons.length,
        drift: STILL ? 0 : IDLE_DRIFT_DEG,
      };
    },
    helixPoint(t, radiusOffset, yOffset) {
      return helixPoint(t, radiusOffset || 0, yOffset || 0);
    },
    goToSection(id, options) {
      return goToSection(id, options || {});
    },
    setDebug(on) {
      debugMode = Boolean(on);
      debugGroup.visible = debugMode;
      if (debugMode) ensureDebugPanel();
      if (debugPanel) debugPanel.style.display = debugMode ? 'block' : 'none';
      lastHudText = '';
      needsDraw = true;
      if (firstFrameDone && !disposed) draw(performance.now());
    },
    dispose() {
      dispose(true);
    },
  };

  /* ------------------------------------------------------------------------
     Wire up
     ------------------------------------------------------------------------ */

  root.classList.add('helix-mode');
  cardsLayer?.classList.add('is-live');
  mount.classList.add('is-helix');
  mount.appendChild(canvas);
  if (debugMode) ensureDebugPanel();

  buildWorld();
  layout();
  currentY = targetY;

  /* land on a deep-linked card/section before the very first draw so the
     camera and URL hash start there instead of flashing at the browser's raw
     fragment position */
  if (INITIAL_HASH_ID && targetForId(INITIAL_HASH_ID) !== null) {
    goToSection(INITIAL_HASH_ID, { instant: true, keepHash: true });
  }
  draw(performance.now());

  const descEl = document.createElement('p');
  descEl.id = 'helixDescription';
  descEl.className = 'visually-hidden';
  descEl.textContent =
    'a three-dimensional woven helix of musical staff ribbons and notes around a glowing column. scrolling orbits the camera around the column and climbs to each card; use the navigation links to move between sections.';
  mount.appendChild(descEl);

  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('wheel', onWheel, { passive: false });
  window.addEventListener('resize', onWindowResize, { passive: true });
  window.addEventListener('orientationchange', onWindowResize, { passive: true });
  window.addEventListener('load', onWindowResize, { once: true });
  window.addEventListener('touchstart', onUserInput, { passive: true });
  window.addEventListener('touchmove', onUserInput, { passive: true });
  window.addEventListener('pointerdown', onUserInput, { passive: true });
  window.addEventListener('keydown', onUserInput, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerdown', onPointerDown, { passive: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerUp, { passive: true });
  document.documentElement.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('blur', onPointerLeave);
  document.fonts?.ready.then(() => {
    if (!disposed) {
      layout();
      draw(performance.now());
    }
  });
  canvas.addEventListener('webglcontextlost', onContextLost);

  if ('ResizeObserver' in window && backdrop) {
    resizeObserver = new ResizeObserver(() => {
      if (disposed) return;
      layout();
      draw(performance.now());
    });
    resizeObserver.observe(backdrop);
  }

  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        inView = entries[entries.length - 1].isIntersecting;
        if (inView) startLoop();
      },
      { threshold: 0.02 }
    );
    intersectionObserver.observe(mount);
  }

  reduceMotion.addEventListener?.('change', (event) => {
    if (event.matches) dispose(true);
  });

  firstRaf = window.requestAnimationFrame(() => {
    firstRaf = 0;
    if (disposed) return;
    try {
      layout();
      currentY = targetY;

      /* jump to a deep-linked card before the first draw so the camera starts
         there instead of drawing at the hero and overwriting the hash */
      if (INITIAL_HASH_ID && targetForId(INITIAL_HASH_ID) !== null) {
        goToSection(INITIAL_HASH_ID, { instant: true, keepHash: true });
      }

      draw(performance.now());
      firstFrameDone = true;
      mount.querySelectorAll('svg').forEach((svg) => svg.remove());
      root.classList.remove('helix-pending');
      root.dataset.helix = 'ready';
      document.dispatchEvent(new CustomEvent('site:helixready', { detail: { config: api.config } }));
      startLoop();
    } catch (error) {
      console.warn('helix: first frame failed, keeping the single-column fallback', error);
      dispose(true);
    }
  });

  return { dispose, api };
}

/* --------------------------------------------------------------------------
   Boot
   -------------------------------------------------------------------------- */

async function boot() {
  await domReady();

  /* always paint the section tone fallbacks first (used by fallback mode) */
  try {
    paintFallbackTones();
  } catch (error) {
    /* non-fatal */
  }

  if (!mount || !backdrop || !cardsLayer || !helixSection) {
    clearPending();
    return;
  }

  const reduceMotion = reduceMotionQuery();
  if (reduceMotion.matches || !webglAvailable()) {
    markFallback();
    return;
  }

  let THREE;
  try {
    THREE = await import(THREE_URL);
  } catch (error) {
    console.warn('helix: three.js unavailable, keeping the single-column fallback', error);
    markFallback();
    return;
  }

  if (reduceMotion.matches) {
    markFallback();
    return;
  }

  const score = await loadScore();
  root.dataset.score = score.placeholder ? 'placeholder' : 'score';
  if (score.placeholder) {
    const hint = document.querySelector('.helix__hint');
    if (hint) hint.textContent = 'score: placeholder d-major motif (add assets/score.pdf)';
  }

  try {
    activeHelix = createHelix(THREE, reduceMotion, score);
    window.elenaHelix = activeHelix.api;
  } catch (error) {
    console.warn('helix: webgl init failed, keeping the single-column fallback', error);
    activeHelix = null;
    markFallback();
  }
}

boot();

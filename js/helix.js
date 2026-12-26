/* ==========================================================================
   elena yang — the twilight helix (minimal prototype)
   A five-line staff ribbon coiled around a subtly glowing column, with a few
   notes and a treble clef. Native page scroll drives the helix through GSAP
   ScrollTrigger; Three.js renders it. Reduced-motion, missing WebGL or a
   failed library load all keep the 2D SVG spiral from js/spiral.js.

   Tweak the look in CONFIG below.
   ========================================================================== */

const CONFIG = {
  /* --- helix shape (world units) --- */
  radius: 2.15,          // column radius the staff winds around
  pitch: 4.6,            // vertical rise per full turn
  turns: 2.75,           // how many times the staff wraps the column
  staffLines: 5,         // parallel lines in the staff
  staffSpacing: 0.105,   // vertical gap between staff lines
  tubeRadius: 0.021,     // visible thickness of each staff line
  tubeSegments: 440,     // segments along each helical line
  barRadius: 0.016,      // thickness of the bar lines crossing the staff
  barTurns: [0.125, 0.285, 0.45, 0.61, 0.78, 0.935], // bar line positions along the coil (0..1)

  /* --- decorative notes (swap for section-anchored clusters in the next pass) --- */
  notes: [
    { t: 0.068, line: 0, kind: 'clef', size: 1.06 },
    { t: 0.158, line: 1, kind: 'eighth', size: 0.84 },
    { t: 0.252, line: -1, kind: 'quarter', size: 0.84 },
    { t: 0.362, line: 2, kind: 'beamed', size: 0.92 },
    { t: 0.47, line: -2, kind: 'half', size: 0.84 },
    { t: 0.572, line: 1, kind: 'quarter', size: 0.84 },
    { t: 0.668, line: -1, kind: 'eighth', size: 0.84 },
    { t: 0.762, line: 2, kind: 'beamed', size: 0.92 },
    { t: 0.858, line: -2, kind: 'quarter', size: 0.84 },
    { t: 0.935, line: 1, kind: 'half', size: 0.84 },
  ],

  /* --- materials + depth cue --- */
  fov: 34,               // camera field of view (deg)
  fitWidth: 3.25,        // minimum half-width the camera must keep visible
  fitHeight: 2.4,        // minimum half-height kept visible on short/wide canvases
  staffMinAlpha: 0.1,    // back-facing staff line opacity
  staffMaxAlpha: 0.86,   // front-facing staff line opacity
  noteMinOpacity: 0.16,  // back-facing notes
  noteBackScale: 0.68,   // back-facing note size multiplier
  edgePad: 0.28,         // breathing room at the ends of the coil
  tipReach: 0.2,         // extra vertical allowance for the clef/notes
  columnDepth: 1.1,      // how far behind the coil the soft column glow sits
  columnWidth: 4.6,
  columnHeight: 20,
  columnOpacityDark: 0.3,
  columnOpacityLight: 0.2,

  /* --- scroll -> animation mapping --- */
  startRotation: -0.35,  // radians; phase of the coil at scroll top
  rotationTurns: 1.5,    // extra full turns around the axis over the whole page
  damping: 6.5,          // higher = snappier scroll follow (frame-rate independent)
  maxDpr: 2,

  /* --- section cards on the staff (tune the ring here) --- */
  cards: {
    sideOffset: 0.94,      // side-card centre offset (card widths) at 1 step from front
    backOffset: 0.52,      // back-card centre offset (card widths) at 2 steps from front
    sideRotate: 58,        // deg, rotateY on side cards
    backRotate: 64,        // deg, rotateY on back cards
    sideScale: 0.84,       // visual scale at 1 step from front
    backScale: 0.58,       // visual scale at 2 steps from front
    sideOpacity: 0.5,      // opacity at 1 step from front
    backOpacity: 0.16,     // opacity at 2 steps from front
    lift: 8,               // px subtle vertical lift on side/back cards
    dragSpan: 0.36,        // stage widths dragged to turn one card
    swipeThreshold: 0.22,  // drag phase needed to commit a swipe
    edgeFade: 0.1,         // fade the outermost sliver as the 5-card ring wraps
  },

  /* --- palette fallbacks (live values are read from the CSS custom properties) --- */
  fallbackColors: {
    staffFront: '#C9B3C3',
    staffBack: '#9A7A94',
    noteFront: '#F7D5D0',
    noteBack: '#9A7A94',
    column: '#9A7A94',
  },
};

const TAU = Math.PI * 2;
const THREE_URL = new URL('../vendor/three/three.module.min.js', import.meta.url).href;
const GSAP_URL = new URL('../vendor/gsap/gsap.min.js', import.meta.url).href;
const SCROLLTRIGGER_URL = new URL('../vendor/gsap/ScrollTrigger.min.js', import.meta.url).href;

const root = document.documentElement;
const mount = document.getElementById('spiralMount');
const stage = mount ? mount.closest('.spiral-stage') : null;
const stageEl = document.getElementById('helixStage');
const cardsLayer = document.getElementById('helixCards');
const cardEls = cardsLayer ? [...cardsLayer.querySelectorAll('[data-card]')] : [];
const cardIds = cardEls.map((card) => card.dataset.card || card.id);
const sectionIds = ['home', ...cardIds];
const statusEl = document.getElementById('helixStatus');

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function smoothstep(t) {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

function lerp(from, to, t) {
  return from + (to - from) * t;
}

/* nearest signed step around a ring of `count` cards, in [-count/2, count/2) */
function wrapDelta(delta, count) {
  let value = ((delta % count) + count) % count;
  if (value > count / 2) value -= count;
  return value;
}

let activeHelix = null;

/* --------------------------------------------------------------------------
   Availability helpers
   -------------------------------------------------------------------------- */

function clearPending() {
  root.classList.remove('helix-pending');
}

function markFallback() {
  clearPending();
  root.classList.remove('helix-mode');
  document.getElementById('helixStage')?.classList.remove('is-home', 'is-cards');
  cardEls.forEach((card) => {
    card.removeAttribute('style');
    card.removeAttribute('inert');
    card.removeAttribute('aria-hidden');
    card.classList.remove('is-front');
  });
  root.dataset.helix = 'fallback';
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

function loadScript(url) {
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = url;
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      script.remove();
      reject(new Error(`helix: could not load ${url}`));
    };
    document.head.appendChild(script);
  });
}

/* --------------------------------------------------------------------------
   Note textures (drawn once on a canvas, reused by tinted sprites)
   -------------------------------------------------------------------------- */

function makeNoteTexture(THREE, kind) {
  const SIZE = 256;
  const canvas = document.createElement('canvas');
  canvas.width = SIZE;
  canvas.height = SIZE;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.clearRect(0, 0, SIZE, SIZE);
  ctx.fillStyle = '#ffffff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(255, 255, 255, 0.5)';
  ctx.shadowBlur = 12;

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
      ctx.ellipse(0, 0, rx * 0.66, ry * 0.5, 0, 0, TAU);
      ctx.fill();
      ctx.globalCompositeOperation = 'source-over';
      ctx.shadowBlur = 12;
    }
    ctx.restore();
  };

  const stem = (x, top, bottom, width = 9) => {
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(x, bottom);
    ctx.lineTo(x, top);
    ctx.stroke();
  };

  const single = (open, flagged) => {
    head(88, 176, 34, 24, open);
    stem(118, 44, 168);
    if (flagged) {
      ctx.beginPath();
      ctx.moveTo(118, 44);
      ctx.bezierCurveTo(140, 54, 160, 72, 151, 110);
      ctx.bezierCurveTo(147, 86, 136, 68, 118, 62);
      ctx.closePath();
      ctx.fill();
    }
  };

  if (kind === 'clef') {
    ctx.shadowColor = 'rgba(255, 255, 255, 0.55)';
    ctx.shadowBlur = 16;
    ctx.font = '196px "Segoe UI Symbol", "Noto Music", "Apple Symbols", "Bravura Text", "DejaVu Sans", serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('\u{1D11E}', 128, 134);
  } else if (kind === 'eighth') {
    single(false, true);
  } else if (kind === 'half') {
    single(true, false);
  } else if (kind === 'beamed') {
    head(64, 186, 30, 21, false);
    head(174, 168, 30, 21, false);
    stem(92, 58, 177);
    stem(202, 38, 158);
    ctx.beginPath();
    ctx.moveTo(92, 56);
    ctx.lineTo(202, 36);
    ctx.lineTo(202, 57);
    ctx.lineTo(92, 77);
    ctx.closePath();
    ctx.fill();
  } else {
    single(false, false);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.NoColorSpace;
  texture.minFilter = THREE.LinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = false;
  return texture;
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

function createHelix(THREE, gsap, ScrollTrigger, reduceMotion) {
  const STAFF_LINES = CONFIG.staffLines;
  const HALF_STAFF = ((STAFF_LINES - 1) / 2) * CONFIG.staffSpacing;
  const TOTAL_Y = CONFIG.pitch * CONFIG.turns;
  const CONTENT_HALF = TOTAL_Y / 2 + HALF_STAFF + CONFIG.tipReach;
  const ROTATION_SPAN = TAU * CONFIG.rotationTurns;

  const fallbackSvg = mount.querySelector('svg');
  const geometries = [];
  const noteTextures = [];
  const noteMaterials = [];

  let disposed = false;
  let firstFrameDone = false;
  let firstRaf = 0;
  let tickerAttached = false;
  let inView = true;
  let documentVisible = !document.hidden;
  let target = 0;
  let current = 0;
  let needsDraw = true;
  let lastW = 0;
  let lastH = 0;
  let lastDpr = 0;
  let visibleHalf = CONFIG.fitHeight;
  let startY = 0;
  let endY = 0;
  let descEl = null;
  let scrollTrigger = null;
  let resizeObserver = null;
  let intersectionObserver = null;
  let themeObserver = null;
  let cardW = 0;
  let activeIndex = -1;
  let lastFrontIndex = -2;
  let dragState = null;

  THREE.ColorManagement.enabled = false;

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    alpha: true,
    powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  renderer.setClearColor(0x000000, 0);

  const canvas = renderer.domElement;
  canvas.className = 'helix-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.tabIndex = -1;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(CONFIG.fov, 1, 0.1, 80);
  camera.position.set(0, 0, 12);

  const tiltGroup = new THREE.Group();
  tiltGroup.rotation.z = -0.1;
  scene.add(tiltGroup);

  const rotor = new THREE.Group();
  tiltGroup.add(rotor);

  /* --- staff shader: lilac at the front, fading to mauve at the back --- */
  const staffUniforms = {
    uFront: { value: new THREE.Color(CONFIG.fallbackColors.staffFront) },
    uBack: { value: new THREE.Color(CONFIG.fallbackColors.staffBack) },
    uNear: { value: 8 },
    uFar: { value: 16 },
    uMinAlpha: { value: CONFIG.staffMinAlpha },
    uMaxAlpha: { value: CONFIG.staffMaxAlpha },
  };
  const staffMaterial = new THREE.ShaderMaterial({
    uniforms: staffUniforms,
    transparent: true,
    depthTest: false,
    depthWrite: false,
    vertexShader: `
      varying float vDepth;
      void main() {
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vDepth = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 uFront;
      uniform vec3 uBack;
      uniform float uNear;
      uniform float uFar;
      uniform float uMinAlpha;
      uniform float uMaxAlpha;
      varying float vDepth;
      void main() {
        float front = 1.0 - smoothstep(uNear, uFar, vDepth);
        vec3 color = mix(uBack, uFront, front);
        float alpha = mix(uMinAlpha, uMaxAlpha, front);
        if (alpha < 0.012) discard;
        gl_FragColor = vec4(color, alpha);
      }
    `,
  });

  class HelixCurve extends THREE.Curve {
    constructor(offsetY) {
      super();
      this.offsetY = offsetY;
    }
    getPoint(t, targetVec = new THREE.Vector3()) {
      const angle = t * TAU * CONFIG.turns;
      return targetVec.set(
        Math.cos(angle) * CONFIG.radius,
        (t - 0.5) * TOTAL_Y + this.offsetY,
        Math.sin(angle) * CONFIG.radius
      );
    }
  }

  for (let line = 0; line < STAFF_LINES; line += 1) {
    const offset = (line - (STAFF_LINES - 1) / 2) * CONFIG.staffSpacing;
    const geometry = new THREE.TubeGeometry(
      new HelixCurve(offset),
      CONFIG.tubeSegments,
      CONFIG.tubeRadius,
      6,
      false
    );
    geometries.push(geometry);
    const mesh = new THREE.Mesh(geometry, staffMaterial);
    mesh.renderOrder = 1;
    rotor.add(mesh);
  }

  /* bar lines crossing the ribbon */
  const barHalf = HALF_STAFF + 0.065;
  CONFIG.barTurns.forEach((t) => {
    const angle = t * TAU * CONFIG.turns;
    const x = Math.cos(angle) * (CONFIG.radius + 0.012);
    const z = Math.sin(angle) * (CONFIG.radius + 0.012);
    const y = (t - 0.5) * TOTAL_Y;
    const curve = new THREE.LineCurve3(
      new THREE.Vector3(x, y - barHalf, z),
      new THREE.Vector3(x, y + barHalf, z)
    );
    const geometry = new THREE.TubeGeometry(curve, 2, CONFIG.barRadius, 4, false);
    geometries.push(geometry);
    const bar = new THREE.Mesh(geometry, staffMaterial);
    bar.renderOrder = 1;
    rotor.add(bar);
  });

  /* soft central column glow, sitting behind the coil */
  const columnTexture = makeColumnTexture(THREE);
  const columnGeometry = new THREE.PlaneGeometry(CONFIG.columnWidth, CONFIG.columnHeight);
  geometries.push(columnGeometry);
  const columnMaterial = new THREE.MeshBasicMaterial({
    map: columnTexture,
    color: new THREE.Color(CONFIG.fallbackColors.column),
    transparent: true,
    opacity: CONFIG.columnOpacityDark,
    depthTest: false,
    depthWrite: false,
    fog: false,
  });
  const column = new THREE.Mesh(columnGeometry, columnMaterial);
  column.position.set(0, 0, -CONFIG.radius - CONFIG.columnDepth);
  column.renderOrder = 0;
  scene.add(column);

  /* notes + clef as camera-facing sprites */
  const textures = new Map();
  const spriteItems = CONFIG.notes.map((note) => {
    if (!textures.has(note.kind)) {
      const texture = makeNoteTexture(THREE, note.kind);
      if (texture) {
        textures.set(note.kind, texture);
        noteTextures.push(texture);
      }
    }
    const map = textures.get(note.kind);
    if (!map) return null;

    const angle = note.t * TAU * CONFIG.turns;
    const y = (note.t - 0.5) * TOTAL_Y + note.line * CONFIG.staffSpacing;
    const r = CONFIG.radius + 0.05;
    const material = new THREE.SpriteMaterial({
      map,
      color: new THREE.Color(CONFIG.fallbackColors.noteFront),
      transparent: true,
      opacity: 1,
      depthTest: false,
      depthWrite: false,
      fog: false,
    });
    noteMaterials.push(material);

    const sprite = new THREE.Sprite(material);
    sprite.position.set(Math.cos(angle) * r, y, Math.sin(angle) * r);
    sprite.scale.set(note.size, note.size, 1);
    sprite.renderOrder = 2;
    rotor.add(sprite);

    return { sprite, material, angle, size: note.size };
  }).filter(Boolean);

  const noteFrontColor = new THREE.Color(CONFIG.fallbackColors.noteFront);
  const noteBackColor = new THREE.Color(CONFIG.fallbackColors.noteBack);
  const noteColor = new THREE.Color();

  /* --- palette stays in sync with the CSS variables + theme toggle --- */
  function readPalette() {
    const styles = window.getComputedStyle(root);
    const read = (name, fallback) => {
      const value = styles.getPropertyValue(name).trim();
      return value && !value.includes('var(') ? value : fallback;
    };
    const light = root.dataset.theme === 'light';
    return {
      staffFront: read('--staff', light ? '#7d5a75' : CONFIG.fallbackColors.staffFront),
      staffBack: read('--color-mauve', CONFIG.fallbackColors.staffBack),
      noteFront: read('--note', light ? '#2b1e33' : CONFIG.fallbackColors.noteFront),
      noteBack: read('--color-mauve', CONFIG.fallbackColors.noteBack),
      column: read('--color-mauve', CONFIG.fallbackColors.column),
      light,
    };
  }

  function refreshPalette(markDirty = true) {
    if (disposed) return;
    const palette = readPalette();
    staffUniforms.uFront.value.set(palette.staffFront);
    staffUniforms.uBack.value.set(palette.staffBack);
    noteFrontColor.set(palette.noteFront);
    noteBackColor.set(palette.noteBack);
    columnMaterial.color.set(palette.column);
    columnMaterial.opacity = palette.light ? CONFIG.columnOpacityLight : CONFIG.columnOpacityDark;
    if (markDirty) {
      needsDraw = true;
      ensureTicker();
    }
  }

  /* ------------------------------------------------------------------------
     Section cards — a ring of real cards turned by the scroll position
     ------------------------------------------------------------------------ */

  function resetCards() {
    cardEls.forEach((card) => {
      card.style.removeProperty('opacity');
      card.style.removeProperty('transform');
      card.style.removeProperty('visibility');
      card.style.removeProperty('z-index');
      card.removeAttribute('inert');
      card.removeAttribute('aria-hidden');
      card.classList.remove('is-front');
    });
    lastFrontIndex = -2;
  }

  function updateCards(progress) {
    if (!cardEls.length) return;
    const count = cardEls.length;
    const stepCount = sectionIds.length - 1;
    const s = clamp(progress, 0, 1) * stepCount;
    const index = clamp(Math.round(s), 0, stepCount);
    const ringPhase = s - 1; /* card 0 sits at the front when s = 1 */
    const cfg = CONFIG.cards;
    const width = cardW || cardEls[0].offsetWidth || 360;
    const frontIndex = ((Math.round(ringPhase) % count) + count) % count;

    for (let i = 0; i < count; i += 1) {
      const card = cardEls[i];
      const delta = wrapDelta(ringPhase - i, count);
      const distance = Math.abs(delta);
      const sign = delta < 0 ? -1 : 1;

      let x = 0;
      let rotate = 0;
      let scale = 1;
      let opacity = 1;

      if (distance <= 1) {
        const t = smoothstep(distance);
        x = sign * lerp(0, cfg.sideOffset, t) * width;
        rotate = sign * lerp(0, cfg.sideRotate, t);
        scale = lerp(1, cfg.sideScale, t);
        opacity = lerp(1, cfg.sideOpacity, t);
      } else if (distance <= 2) {
        const t = smoothstep(distance - 1);
        x = sign * lerp(cfg.sideOffset, cfg.backOffset, t) * width;
        rotate = sign * lerp(cfg.sideRotate, cfg.backRotate, t);
        scale = lerp(cfg.sideScale, cfg.backScale, t);
        opacity = lerp(cfg.sideOpacity, cfg.backOpacity * (1 - cfg.edgeFade), t);
      } else {
        const t = clamp((distance - 2) / 0.5, 0, 1);
        x = sign * cfg.backOffset * width;
        rotate = sign * cfg.backRotate;
        scale = cfg.backScale;
        opacity = lerp(cfg.backOpacity * (1 - cfg.edgeFade), 0, t);
      }

      const y = -cfg.lift * clamp(distance, 0, 1);
      card.style.transform =
        `translate(-50%, -50%) translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) ` +
        `rotateY(${rotate.toFixed(2)}deg) scale(${scale.toFixed(4)})`;
      card.style.opacity = opacity.toFixed(3);
      card.style.visibility = distance < 2.5 ? 'visible' : 'hidden';
      card.style.zIndex = String(Math.round((2.5 - distance) * 100));
    }

    if (index !== activeIndex) {
      activeIndex = index;
      const id = sectionIds[index];
      stageEl?.classList.toggle('is-home', index === 0);
      stageEl?.classList.toggle('is-cards', index > 0);
      if (statusEl) statusEl.textContent = index === 0 ? 'home' : `section: ${id}`;
      document.dispatchEvent(new CustomEvent('site:sectionchange', { detail: { id } }));
    }

    const frontInteractive = activeIndex > 0 ? frontIndex : -1;
    if (frontInteractive !== lastFrontIndex) {
      lastFrontIndex = frontInteractive;
      cardEls.forEach((card, i) => {
        const isFront = i === frontInteractive;
        card.classList.toggle('is-front', isFront);
        if (isFront) {
          card.removeAttribute('inert');
          card.removeAttribute('aria-hidden');
        } else {
          card.setAttribute('inert', '');
          card.setAttribute('aria-hidden', 'true');
        }
      });
    }
  }

  function goToSection(id, options = {}) {
    const index = sectionIds.indexOf(id);
    if (index < 0) return false;
    const stepCount = sectionIds.length - 1;
    const progress = stepCount ? index / stepCount : 0;
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    const top = Math.round(progress * maxScroll);

    if (options.instant) {
      const previous = root.style.scrollBehavior;
      root.style.scrollBehavior = 'auto';
      window.scrollTo(0, top);
      root.style.scrollBehavior = previous;
      if (firstFrameDone) {
        current = progress;
        target = progress;
        draw();
      }
    } else {
      window.scrollTo({ top, behavior: 'smooth' });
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
    const next = clamp(activeIndex + direction, 0, sectionIds.length - 1);
    if (next === activeIndex) return;
    goToSection(sectionIds[next]);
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

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.isPrimary === false) return;
    const target = event.target;
    if (
      target &&
      target.closest &&
      target.closest('a, button, input, textarea, select, label, summary, details, dialog')
    ) {
      return;
    }
    if (
      event.pointerType === 'mouse' &&
      target &&
      target.closest &&
      target.closest('.helix-card__scroll')
    ) {
      return;
    }
    dragState = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }

  function onPointerUp(event) {
    if (!dragState || event.pointerId !== dragState.id) return;
    const dx = event.clientX - dragState.x;
    const dy = event.clientY - dragState.y;
    dragState = null;
    if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.15) return;
    stepSection(dx < 0 ? 1 : -1);
  }

  function onPointerCancel() {
    dragState = null;
  }

  /* ------------------------------------------------------------------------
     Sizing + scroll mapping
     ------------------------------------------------------------------------ */

  function resize() {
    if (disposed) return false;
    const w = mount.clientWidth;
    const h = mount.clientHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, CONFIG.maxDpr);
    if (!w || !h) return false;
    if (w === lastW && h === lastH && dpr === lastDpr) return false;

    lastW = w;
    lastH = h;
    lastDpr = dpr;
    cardW = cardEls[0]?.offsetWidth || cardW;

    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);

    camera.aspect = w / h;
    const tanHalfFov = Math.tan((CONFIG.fov * Math.PI) / 360);
    const distance = Math.max(
      CONFIG.fitHeight / tanHalfFov,
      CONFIG.fitWidth / (tanHalfFov * camera.aspect)
    );
    camera.position.set(0, 0, distance);
    camera.lookAt(0, 0, 0);
    camera.updateProjectionMatrix();

    visibleHalf = tanHalfFov * distance;
    staffUniforms.uNear.value = distance - CONFIG.radius - 0.3;
    staffUniforms.uFar.value = distance + CONFIG.radius + 0.3;

    /* travel from showing the base of the coil at scroll top to its top at
       the end of the page, whatever the viewport aspect ratio is */
    startY = CONFIG.edgePad - visibleHalf + CONTENT_HALF;
    endY = visibleHalf - CONFIG.edgePad - CONTENT_HALF;

    needsDraw = true;
    ensureTicker();
    return true;
  }

  function draw() {
    if (disposed) return;
    const phi = CONFIG.startRotation + current * ROTATION_SPAN;
    rotor.rotation.y = phi;
    rotor.position.y = startY + (endY - startY) * current;
    updateCards(current);

    for (const item of spriteItems) {
      const w = Math.sin(item.angle - phi) * 0.5 + 0.5; // 0 = back, 1 = front
      const front = w * w * (3 - 2 * w);
      const scale = item.size * (CONFIG.noteBackScale + (1 - CONFIG.noteBackScale) * front);
      item.sprite.scale.set(scale, scale, 1);
      item.material.opacity = CONFIG.noteMinOpacity + (1 - CONFIG.noteMinOpacity) * front;
      noteColor.copy(noteBackColor).lerp(noteFrontColor, front);
      item.material.color.copy(noteColor);
    }

    renderer.render(scene, camera);
  }

  /* ------------------------------------------------------------------------
     Render scheduling: damped follow while scrolling, paused off-screen/hidden
     ------------------------------------------------------------------------ */

  function tick(time, deltaTime) {
    if (disposed) return;

    if (needsDraw) {
      draw();
      needsDraw = false;
    }

    const diff = target - current;
    if (Math.abs(diff) < 0.00035) {
      if (current !== target) {
        current = target;
        draw();
      }
      detachTicker();
      return;
    }

    const dt = Math.min(0.05, Math.max(0.001, (deltaTime || 16.67) / 1000));
    const ease = 1 - Math.exp(-CONFIG.damping * dt);
    current += diff * ease;
    if (Math.abs(target - current) < 0.00025) current = target;
    draw();
    if (current === target) detachTicker();
  }

  function ensureTicker() {
    if (disposed || tickerAttached || !firstFrameDone || !inView || !documentVisible) return;
    gsap.ticker.add(tick);
    tickerAttached = true;
  }

  function detachTicker() {
    if (!tickerAttached) return;
    gsap.ticker.remove(tick);
    tickerAttached = false;
  }

  function onVisibilityChange() {
    documentVisible = !document.hidden;
    if (documentVisible) ensureTicker();
    else detachTicker();
  }

  function onWindowResize() {
    resize();
  }

  function onWindowLoad() {
    if (disposed) return;
    ScrollTrigger.refresh();
  }

  function onContextLost(event) {
    event.preventDefault();
    dispose(true);
  }

  function scrollTarget(self) {
    target = self.progress;
    ensureTicker();
  }

  /* ------------------------------------------------------------------------
     Teardown / fallback
     ------------------------------------------------------------------------ */

  function restoreFallback() {
    root.classList.remove('helix-mode');
    stage?.classList.remove('is-helix');
    stageEl?.classList.remove('is-home', 'is-cards');
    mount.classList.remove('is-helix');
    resetCards();
    if (descEl && descEl.parentNode) descEl.remove();
    if (canvas.parentNode) canvas.remove();
    if (fallbackSvg) {
      fallbackSvg.hidden = false;
      mount.replaceChildren(fallbackSvg);
    }
    clearPending();
    root.dataset.helix = 'fallback';
  }

  function dispose(restore = true) {
    if (disposed) return;
    disposed = true;
    dragState = null;
    if (firstRaf) window.cancelAnimationFrame(firstRaf);
    firstRaf = 0;
    detachTicker();
    scrollTrigger?.kill();
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    themeObserver?.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    document.removeEventListener('keydown', onKeydown);
    window.removeEventListener('resize', onWindowResize);
    window.removeEventListener('load', onWindowLoad);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerCancel);
    stageEl?.removeEventListener('pointerdown', onPointerDown);
    canvas.removeEventListener('webglcontextlost', onContextLost);

    geometries.forEach((geometry) => geometry.dispose());
    noteTextures.forEach((texture) => texture.dispose());
    columnTexture?.dispose();
    staffMaterial.dispose();
    columnMaterial.dispose();
    noteMaterials.forEach((material) => material.dispose());
    renderer.dispose();
    try {
      renderer.forceContextLoss();
    } catch (error) {
      /* context may already be gone */
    }

    column.removeFromParent();
    rotor.clear();
    tiltGroup.clear();
    scene.clear();

    if (restore) {
      restoreFallback();
    } else if (canvas.parentNode) {
      canvas.remove();
    }
  }

  const api = {
    config: CONFIG,
    get ready() {
      return firstFrameDone && !disposed;
    },
    getState() {
      return {
        ready: firstFrameDone && !disposed,
        disposed,
        progress: current,
        target,
        rotationY: rotor.rotation.y,
        rotorY: rotor.position.y,
        cameraZ: camera.position.z,
        startY,
        endY,
        visibleHalf,
        inView,
        documentVisible,
        tickerAttached,
        dpr: renderer.getPixelRatio(),
        draws: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        activeIndex,
        activeSection: activeIndex >= 0 ? sectionIds[activeIndex] : null,
        sectionIds,
        cardWidth: cardW,
        frontCard: cardEls[Math.max(0, lastFrontIndex)]?.id || null,
      };
    },
    goToSection(id, options) {
      return goToSection(id, options || {});
    },
    dispose() {
      dispose(true);
    },
  };

  /* ------------------------------------------------------------------------
     Wire up
     ------------------------------------------------------------------------ */

  /* enter helix mode before measuring so the pinned stage has its height */
  fallbackSvg?.setAttribute('hidden', '');
  root.classList.add('helix-mode');
  stageEl?.classList.add('is-home');
  stage?.classList.add('is-helix');
  mount.classList.add('is-helix');
  mount.appendChild(canvas);

  refreshPalette(false);
  resize();

  scrollTrigger = ScrollTrigger.create({
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: scrollTarget,
    onRefresh: scrollTarget,
  });
  target = scrollTrigger.progress || 0;
  current = target;
  updateCards(current);

  descEl = document.createElement('p');
  descEl.id = 'helixDescription';
  descEl.className = 'visually-hidden';
  descEl.textContent =
    'a three-dimensional helix of five musical staff lines with notes winding around a glowing column. scroll to turn and climb it; use the navigation links to move between sections.';
  mount.appendChild(descEl);

  themeObserver = new MutationObserver(() => refreshPalette(true));
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  document.addEventListener('visibilitychange', onVisibilityChange);
  document.addEventListener('keydown', onKeydown);
  window.addEventListener('resize', onWindowResize, { passive: true });
  window.addEventListener('load', onWindowLoad, { once: true });
  window.addEventListener('pointerup', onPointerUp, { passive: true });
  window.addEventListener('pointercancel', onPointerCancel, { passive: true });
  stageEl?.addEventListener('pointerdown', onPointerDown, { passive: true });
  document.fonts?.ready.then(() => {
    if (!disposed) ScrollTrigger.refresh();
  });
  canvas.addEventListener('webglcontextlost', onContextLost);

  if ('ResizeObserver' in window) {
    resizeObserver = new ResizeObserver(() => resize());
    resizeObserver.observe(mount);
  }

  if ('IntersectionObserver' in window) {
    intersectionObserver = new IntersectionObserver(
      (entries) => {
        inView = entries[entries.length - 1].isIntersecting;
        if (inView) ensureTicker();
        else detachTicker();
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
      resize();
      current = target;
      draw();
      needsDraw = false;
      firstFrameDone = true;
      fallbackSvg?.remove();
      descEl?.removeAttribute('hidden');
      root.classList.remove('helix-pending');
      root.dataset.helix = 'ready';
      const hashId = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : '';
      if (sectionIds.includes(hashId)) {
        goToSection(hashId, { instant: true, keepHash: true });
      }
      document.dispatchEvent(new CustomEvent('site:helixready', { detail: { config: CONFIG } }));
      ensureTicker();
    } catch (error) {
      console.warn('helix: first frame failed, keeping the svg spiral', error);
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

  if (!mount) {
    clearPending();
    return;
  }

  const reduceMotion = reduceMotionQuery();
  if (reduceMotion.matches || !webglAvailable()) {
    markFallback();
    return;
  }

  /* Three.js is imported only now; none of these downloads block first paint
     or window.load. GSAP + ScrollTrigger are plain scripts that expose globals. */
  let THREE;
  try {
    const threePromise = import(THREE_URL);
    const libsPromise = loadScript(GSAP_URL).then(() => loadScript(SCROLLTRIGGER_URL));
    [THREE] = await Promise.all([threePromise, libsPromise]);
  } catch (error) {
    console.warn('helix: 3d libraries unavailable, keeping the svg spiral', error);
    markFallback();
    return;
  }

  if (reduceMotion.matches) {
    markFallback();
    return;
  }

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  if (!gsap || !ScrollTrigger) {
    markFallback();
    return;
  }

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  try {
    activeHelix = createHelix(THREE, gsap, ScrollTrigger, reduceMotion);
    window.elenaHelix = activeHelix.api;
  } catch (error) {
    console.warn('helix: webgl init failed, keeping the svg spiral', error);
    activeHelix = null;
    markFallback();
  }
}

boot();

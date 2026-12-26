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

let activeHelix = null;

/* --------------------------------------------------------------------------
   Availability helpers
   -------------------------------------------------------------------------- */

function clearPending() {
  root.classList.remove('helix-pending');
}

function markFallback() {
  clearPending();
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
    stage?.classList.remove('is-helix');
    mount.classList.remove('is-helix');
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
    if (firstRaf) window.cancelAnimationFrame(firstRaf);
    firstRaf = 0;
    detachTicker();
    scrollTrigger?.kill();
    resizeObserver?.disconnect();
    intersectionObserver?.disconnect();
    themeObserver?.disconnect();
    document.removeEventListener('visibilitychange', onVisibilityChange);
    window.removeEventListener('resize', onWindowResize);
    window.removeEventListener('load', onWindowLoad);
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
      };
    },
    dispose() {
      dispose(true);
    },
  };

  /* ------------------------------------------------------------------------
     Wire up
     ------------------------------------------------------------------------ */

  scrollTrigger = ScrollTrigger.create({
    trigger: document.documentElement,
    start: 'top top',
    end: 'bottom bottom',
    onUpdate: scrollTarget,
    onRefresh: scrollTarget,
  });
  target = scrollTrigger.progress || 0;
  current = target;

  refreshPalette(false);
  resize();

  fallbackSvg?.setAttribute('hidden', '');
  stage?.classList.add('is-helix');
  mount.classList.add('is-helix');
  mount.appendChild(canvas);

  descEl = document.createElement('p');
  descEl.id = 'helixDescription';
  descEl.className = 'visually-hidden';
  descEl.textContent =
    'a three-dimensional helix of five musical staff lines with notes winding around a glowing column. scroll to turn and climb it; use the navigation links to move between sections.';
  mount.appendChild(descEl);

  themeObserver = new MutationObserver(() => refreshPalette(true));
  themeObserver.observe(root, { attributes: true, attributeFilter: ['data-theme'] });

  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('resize', onWindowResize, { passive: true });
  window.addEventListener('load', onWindowLoad, { once: true });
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

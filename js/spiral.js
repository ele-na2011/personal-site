/* ==========================================================================
   elena yang — the twilight score
   Programmatically draws a five-line staff curled into a spiral (treble clef,
   bar lines, rests, notes and sparkles). Notes link to page sections, the
   whole score reacts gently to scroll, and an optional Web Audio tone plays
   only after the visitor explicitly turns sound on.
   ========================================================================== */

(function () {
  'use strict';

  const mount = document.getElementById('spiralMount');
  if (!mount) return;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const SIZE = 600;
  const CENTER = SIZE / 2;
  const STAFF_GAP = 8.4;
  const START_ANGLE = -Math.PI / 2;
  const TURNS = 2.175;
  const TOTAL_ANGLE = TURNS * Math.PI * 2;
  const INNER_RADIUS = 58;
  const OUTER_RADIUS = 214;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /* section id, human label, spiral position (t along the curve), staff line
     index (-2 = innermost … +2 = outermost), coral accent and note style */
  const NOTES = [
    { id: 'home', label: 'measure 00 · home', title: 'home', t: 0.128, line: 2, coral: false, flag: true },
    { id: 'about', label: 'measure 01 · about', title: 'about', t: 0.285, line: 4, coral: true, flag: false },
    { id: 'projects', label: 'measure 02 · projects', title: 'projects', t: 0.405, line: 1, coral: false, flag: true },
    { id: 'devlog', label: 'measure 03 · devlog', title: 'devlog', t: 0.575, line: 3, coral: true, flag: true },
    { id: 'inspiration', label: 'measure 04 · inspiration', title: 'inspiration', t: 0.715, line: 0, coral: false, flag: false },
    { id: 'contact', label: 'measure 05 · contact', title: 'contact', t: 0.875, line: 4, coral: true, flag: true },
  ];

  const SECTION_COPY = {
    home: '00 · home',
    about: '01 · about',
    projects: '02 · projects',
    devlog: '03 · devlog',
    inspiration: '04 · inspiration',
    contact: '05 · contact',
  };

  /* soft G major pentatonic-ish tones, one per section */
  const NOTE_HZ = {
    home: 392.0,
    about: 440.0,
    projects: 493.88,
    devlog: 587.33,
    inspiration: 659.25,
    contact: 783.99,
  };

  /* ------------------------------------------------------------------------
     Geometry
     ------------------------------------------------------------------------ */

  const radiusAt = (t) => INNER_RADIUS + (OUTER_RADIUS - INNER_RADIUS) * t;
  const angleAt = (t) => START_ANGLE + TOTAL_ANGLE * t;

  function pointAt(t, radius) {
    const angle = angleAt(t);
    const r = radius === undefined ? radiusAt(t) : radius;
    return {
      x: CENTER + r * Math.cos(angle),
      y: CENTER + r * Math.sin(angle),
    };
  }

  function staffLinePath(lineIndex) {
    const offset = (lineIndex - 2) * STAFF_GAP;
    const steps = 320;
    const points = [];
    for (let i = 0; i <= steps; i += 1) {
      const t = i / steps;
      const p = pointAt(t, radiusAt(t) + offset);
      points.push(`${i ? 'L' : 'M'}${p.x.toFixed(1)} ${p.y.toFixed(1)}`);
    }
    return points.join(' ');
  }

  /* deterministic pseudo-random helper so the artwork is identical each load */
  const frac = (n) => n - Math.floor(n);

  /* ------------------------------------------------------------------------
     SVG construction
     ------------------------------------------------------------------------ */

  function svgEl(name, attrs, parent) {
    const node = document.createElementNS(SVG_NS, name);
    if (attrs) {
      for (const [key, value] of Object.entries(attrs)) {
        if (value !== undefined && value !== null) node.setAttribute(key, String(value));
      }
    }
    if (parent) parent.appendChild(node);
    return node;
  }

  const svg = svgEl('svg', {
    class: 'spiral-svg',
    viewBox: `0 0 ${SIZE} ${SIZE}`,
    role: 'group',
    'aria-labelledby': 'spiralTitle spiralDesc',
    focusable: 'false',
  });

  svgEl('title', { id: 'spiralTitle' }, svg).textContent = 'The twilight score';
  svgEl('desc', { id: 'spiralDesc' }, svg).textContent =
    'A five-line musical staff curled into a spiral with a treble clef, rests, bar lines and six notes. Each note is a link to a section of the page.';

  /* faint orbit guides behind the score */
  const guides = svgEl('g', { class: 'spiral-guides', 'aria-hidden': 'true' }, svg);
  svgEl('circle', {
    class: 'spiral-guide',
    cx: CENTER,
    cy: CENTER,
    r: OUTER_RADIUS + 26,
  }, guides);
  svgEl('circle', {
    class: 'spiral-guide spiral-guide--faint',
    cx: CENTER,
    cy: CENTER,
    r: INNER_RADIUS - 16,
  }, guides);

  /* the rotor holds everything that eases with scroll */
  const rotor = svgEl('g', { class: 'spiral-rotor' }, svg);

  /* staff lines */
  const staffGroup = svgEl('g', { class: 'spiral-staff', 'aria-hidden': 'true' }, rotor);
  for (let line = 0; line < 5; line += 1) {
    svgEl('path', {
      class: 'spiral-line',
      d: staffLinePath(line),
      pathLength: 1,
      style: `--order:${line}`,
    }, staffGroup);
  }

  /* bar lines crossing the staff */
  const barGroup = svgEl('g', { class: 'spiral-bars', 'aria-hidden': 'true' }, rotor);
  [0.175, 0.335, 0.49, 0.645, 0.795, 0.94].forEach((t, index) => {
    const inner = pointAt(t, radiusAt(t) - 2 * STAFF_GAP - 7);
    const outer = pointAt(t, radiusAt(t) + 2 * STAFF_GAP + 7);
    svgEl('path', {
      class: 'spiral-bar spiral-el',
      d: `M${inner.x.toFixed(1)} ${inner.y.toFixed(1)} L${outer.x.toFixed(1)} ${outer.y.toFixed(1)}`,
      style: `--delay:${(0.55 + index * 0.08).toFixed(2)}s`,
    }, barGroup);
  });

  /* treble clef at the heart of the spiral */
  const clef = svgEl('text', {
    class: 'spiral-clef spiral-el',
    x: CENTER,
    y: CENTER,
    dy: '0.34em',
    'text-anchor': 'middle',
    'font-size': '138',
    style: '--delay:0.12s',
  }, rotor);
  clef.textContent = '\u{1D11E}';

  /* rests sitting on the staff */
  const restGroup = svgEl('g', { class: 'spiral-rests', 'aria-hidden': 'true' }, rotor);
  [
    { t: 0.105, line: 0.4 },
    { t: 0.475, line: 2.8 },
    { t: 0.765, line: 1.2 },
  ].forEach((rest, index) => {
    const offset = (rest.line - 2) * STAFF_GAP;
    const p = pointAt(rest.t, radiusAt(rest.t) + offset);
    const rotation = (angleAt(rest.t) * 180) / Math.PI + 90;
    const group = svgEl('g', {
      class: 'spiral-rest spiral-el',
      transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${rotation.toFixed(1)})`,
      style: `--delay:${(0.82 + index * 0.1).toFixed(2)}s`,
    }, restGroup);
    svgEl('path', {
      d: 'M -4.5 -12.5 L 4.5 -5.5 L -4.5 0.5 L 4.5 7.5 C 4.5 10.5 -1.5 11.5 -3 14',
    }, group);
  });

  /* notes — real links into the page */
  const notesGroup = svgEl('g', { class: 'spiral-notes' }, rotor);
  const noteNodes = new Map();

  NOTES.forEach((note, index) => {
    const offset = (note.line - 2) * STAFF_GAP;
    const p = pointAt(note.t, radiusAt(note.t) + offset);
    const rotation = (angleAt(note.t) * 180) / Math.PI + 90;
    const delay = (1.05 + index * 0.11).toFixed(2);

    const link = svgEl('a', {
      href: `#${note.id}`,
      class: `spiral-note spiral-el${note.coral ? ' spiral-note--coral' : ''}`,
      transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${rotation.toFixed(1)})`,
      'data-note': note.id,
      'aria-label': `Go to ${note.title}`,
      style: `--delay:${delay}s`,
    }, notesGroup);

    svgEl('title', {}, link).textContent = note.label;
    svgEl('circle', { class: 'note-hit', r: 24 }, link);
    svgEl('circle', { class: 'note-halo', r: 22 }, link);
    svgEl('circle', { class: 'note-ring', r: 16 }, link);
    svgEl('ellipse', { class: 'note-head', rx: 8.7, ry: 6.2 }, link);
    svgEl('path', { class: 'note-stem', d: 'M 7.7 -1.4 L 7.7 -31' }, link);
    if (note.flag) {
      svgEl('path', {
        class: 'note-flag',
        d: 'M 7.7 -31 C 12.4 -27.4 17.4 -25.6 16.9 -15.2 C 15.1 -20.2 11.8 -22.1 7.7 -23.7 Z',
      }, link);
    } else {
      /* half note: open head drawn as a ring on top of the filled head */
      svgEl('ellipse', { class: 'note-head-open', rx: 4.6, ry: 2.6 }, link);
    }

    noteNodes.set(note.id, link);
  });

  /* sparkles scattered around the outer rim */
  const sparkles = svgEl('g', { class: 'spiral-sparkles', 'aria-hidden': 'true' }, svg);
  for (let i = 0; i < 16; i += 1) {
    const angle = i * 2.399963 + 0.6;
    const radius = 238 + frac(i * 0.6180339 + 0.27) * 44;
    const x = CENTER + radius * Math.cos(angle);
    const y = CENTER + radius * Math.sin(angle);
    const scale = 0.5 + frac(i * 0.381966 + 0.11) * 1.1;
    const delay = (1.25 + (i % 6) * 0.08).toFixed(2);
    const holder = svgEl('g', { transform: `translate(${x.toFixed(1)} ${y.toFixed(1)})` }, sparkles);
    svgEl('path', {
      class: 'spiral-sparkle spiral-el',
      d: 'M 0 -6 L 1.5 -1.5 L 6 0 L 1.5 1.5 L 0 6 L -1.5 1.5 L -6 0 L -1.5 -1.5 Z',
      style: `--delay:${delay}s; --spark-scale:${scale.toFixed(2)}`,
    }, holder);
  }

  mount.appendChild(svg);
  window.requestAnimationFrame(() => svg.classList.add('is-playing'));

  /* ------------------------------------------------------------------------
     Active section -> spiral counter + highlighted note
     ------------------------------------------------------------------------ */

  const activeLabel = document.getElementById('spiralActive');
  let activeSection = 'home';

  function setActiveSection(id) {
    if (!SECTION_COPY[id]) return;
    activeSection = id;
    if (activeLabel) activeLabel.textContent = SECTION_COPY[id];
    noteNodes.forEach((node, noteId) => {
      const isActive = noteId === id;
      node.classList.toggle('is-active', isActive);
      if (isActive) {
        node.setAttribute('aria-current', 'location');
      } else {
        node.removeAttribute('aria-current');
      }
    });
  }

  document.addEventListener('site:sectionchange', (event) => {
    const id = event.detail && event.detail.id;
    if (id) setActiveSection(id);
  });

  /* the initial site:sectionchange fires before this module runs */
  (function initActiveSection() {
    const current = document.querySelector('[data-nav-link][aria-current]');
    const fromNav = current && current.getAttribute('href')
      ? current.getAttribute('href').replace('#', '')
      : null;
    const fromHash = location.hash.length > 1 ? decodeURIComponent(location.hash.slice(1)) : null;
    const initial = SECTION_COPY[fromNav] ? fromNav : (fromHash && SECTION_COPY[fromHash] ? fromHash : 'home');
    setActiveSection(initial);
  })();

  /* ------------------------------------------------------------------------
     Scroll reaction — the whole score turns gently with reading progress
     ------------------------------------------------------------------------ */

  let scrollProgress = 0;
  let lastTransform = '';

  function readProgress() {
    if (activeSection && document.documentElement.style.getPropertyValue('--read-progress')) {
      const value = parseFloat(document.documentElement.style.getPropertyValue('--read-progress'));
      if (!Number.isNaN(value)) scrollProgress = Math.min(1, Math.max(0, value));
    }
  }

  function applyScrollReaction() {
    if (reduceMotion.matches) {
      if (lastTransform !== '') {
        rotor.style.transform = '';
        lastTransform = '';
      }
      return;
    }
    readProgress();
    const angle = (scrollProgress - 0.5) * 26;
    const scale = 1 + scrollProgress * 0.035;
    const next = `rotate(${angle.toFixed(2)}deg) scale(${scale.toFixed(3)})`;
    if (next !== lastTransform) {
      rotor.style.transform = next;
      lastTransform = next;
    }
  }

  document.addEventListener('site:scroll', (event) => {
    if (event.detail && typeof event.detail.progress === 'number') {
      scrollProgress = event.detail.progress;
    }
    applyScrollReaction();
  });

  reduceMotion.addEventListener?.('change', applyScrollReaction);
  readProgress();
  applyScrollReaction();

  /* ------------------------------------------------------------------------
     Optional soft sound — muted by default, Web Audio created on first turn-on
     ------------------------------------------------------------------------ */

  const soundToggle = document.getElementById('soundToggle');
  const soundLabel = soundToggle ? soundToggle.querySelector('.sound-toggle__label') : null;
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audioCtx = null;
  let soundOn = false;

  function ensureAudio() {
    if (!AudioEngine) return null;
    if (!audioCtx) {
      try {
        audioCtx = new AudioEngine();
      } catch (error) {
        return null;
      }
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch(() => {});
    }
    return audioCtx;
  }

  function playTone(frequency) {
    if (!soundOn) return;
    const ctx = ensureAudio();
    if (!ctx) return;

    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.0001, now);
    master.gain.exponentialRampToValueAtTime(0.075, now + 0.045);
    master.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
    master.connect(ctx.destination);

    const fundamental = ctx.createOscillator();
    fundamental.type = 'sine';
    fundamental.frequency.setValueAtTime(frequency, now);
    fundamental.connect(master);
    fundamental.start(now);
    fundamental.stop(now + 1.65);

    const shimmer = ctx.createGain();
    shimmer.gain.setValueAtTime(0.0001, now);
    shimmer.gain.exponentialRampToValueAtTime(0.018, now + 0.05);
    shimmer.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
    shimmer.connect(ctx.destination);

    const harmonic = ctx.createOscillator();
    harmonic.type = 'triangle';
    harmonic.frequency.setValueAtTime(frequency * 2, now);
    harmonic.connect(shimmer);
    harmonic.start(now);
    harmonic.stop(now + 1.2);
  }

  function syncSoundControl() {
    if (!soundToggle) return;
    soundToggle.setAttribute('aria-pressed', String(soundOn));
    if (soundLabel) soundLabel.textContent = soundOn ? 'sound on' : 'sound off';
    soundToggle.title = soundOn
      ? 'Mute the soft notes'
      : 'Play a soft tone when a measure is chosen';
  }

  if (soundToggle) {
    if (!AudioEngine) {
      soundToggle.disabled = true;
      soundToggle.title = 'Sound is not supported in this browser';
      if (soundLabel) soundLabel.textContent = 'no sound';
    } else {
      syncSoundControl();
      soundToggle.addEventListener('click', () => {
        soundOn = !soundOn;
        syncSoundControl();
        if (soundOn) {
          ensureAudio();
          playTone(440);
        }
      });
    }
  }

  noteNodes.forEach((node, id) => {
    node.addEventListener('click', () => {
      if (soundOn) playTone(NOTE_HZ[id] || 440);
    });
  });
})();

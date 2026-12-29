/* ==========================================================================
   elena yang - floating music notes
   - one lightweight CSS-animated layer in the hero, About and Message sections
   - fixed-aspect vector glyphs (quarter, eighth, beamed, sharp, flat)
   - transform/opacity drift only; paused off-screen or while the tab is hidden
   - config in js/content.js: siteContent.musicNotes
   ========================================================================== */

(function () {
  'use strict';

  const root = document.documentElement;
  const raw = (window.siteContent && window.siteContent.musicNotes) || {};
  const cfg = {
    enabled: true,
    count: 10,
    mobileCount: 5,
    speed: 1,
    soundSpeed: 1.35,
    opacityMin: 0.16,
    opacityMax: 0.38,
    sizeMin: 14,
    sizeMax: 28,
    colors: ['#C9B3C3', '#9A7A94', '#F7D5D0'],
    ...raw,
  };
  if (!cfg.enabled) return;

  const allSvg =
    'viewBox="0 0 24 32" preserveAspectRatio="xMidYMid meet" aria-hidden="true" focusable="false"';
  const ICONS = [
    /* quarter note */
    `<svg ${allSvg}><ellipse cx="6.4" cy="25.6" rx="4.8" ry="3.5" fill="currentColor" transform="rotate(-20 6.4 25.6)"/><rect x="9.6" y="5" width="2" height="21" rx="1" fill="currentColor"/></svg>`,
    /* eighth note */
    `<svg ${allSvg}><ellipse cx="6.4" cy="25.6" rx="4.8" ry="3.5" fill="currentColor" transform="rotate(-20 6.4 25.6)"/><rect x="9.6" y="5" width="2" height="21" rx="1" fill="currentColor"/><path d="M11.6 5c5.6 3.2 6.6 8.2 3.2 13.2 1.4-4.8.2-7.8-3.2-9V5Z" fill="currentColor"/></svg>`,
    /* beamed eighth notes */
    `<svg ${allSvg}><ellipse cx="5.4" cy="26.2" rx="4.3" ry="3.1" fill="currentColor" transform="rotate(-20 5.4 26.2)"/><ellipse cx="16.6" cy="24.3" rx="4.3" ry="3.1" fill="currentColor" transform="rotate(-20 16.6 24.3)"/><rect x="8.2" y="6" width="1.9" height="20" fill="currentColor"/><rect x="19.4" y="4" width="1.9" height="20" fill="currentColor"/><path d="M8.2 6 21.3 3.4v4.1L8.2 10.1V6Z" fill="currentColor"/></svg>`,
    /* sharp */
    `<svg ${allSvg}><path d="M9.4 4 7.6 28M15.6 4 13.8 28M4 12.2l16-2.8M4 22.6l16-2.8" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>`,
    /* flat */
    `<svg ${allSvg}><path d="M8.4 4v23.5M8.4 14.8c5.4-3.2 9.4-1.6 9.4 2.8 0 4.6-5.4 6.6-9.4 7.2" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"/></svg>`,
  ];

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function num(value, fallback) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function rand(min, max) {
    return min + Math.random() * (max - min);
  }

  const count = clamp(Math.round(num(cfg.count, 10)), 4, 14);
  const mobileCount = clamp(Math.round(num(cfg.mobileCount, 5)), 3, count);
  const colors = Array.isArray(cfg.colors) && cfg.colors.length
    ? cfg.colors.filter((color) => typeof color === 'string' && color)
    : ['#C9B3C3', '#9A7A94', '#F7D5D0'];
  const palette = colors.length ? colors : ['#C9B3C3'];
  const opacityMin = clamp(num(cfg.opacityMin, 0.16), 0.05, 0.45);
  const opacityMax = clamp(num(cfg.opacityMax, 0.38), opacityMin, 0.55);
  const sizeMin = clamp(num(cfg.sizeMin, 14), 8, 48);
  const sizeMax = clamp(num(cfg.sizeMax, 28), sizeMin, 56);

  const targets = [
    { key: 'hero', parent: document.querySelector('.hero__inner'), cls: 'music-notes--hero' },
    { key: 'about', parent: document.querySelector('.about-section'), cls: 'music-notes--about' },
    { key: 'message', parent: document.querySelector('.message-section'), cls: 'music-notes--message' },
  ];

  const layers = [];
  const allNotes = [];

  function shuffledIcons() {
    const list = ICONS.slice();
    for (let i = list.length - 1; i > 0; i -= 1) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = list[i];
      list[i] = list[j];
      list[j] = tmp;
    }
    return list;
  }

  function buildLayer(target, layerIndex) {
    if (!target.parent) return;
    const layerEl = document.createElement('div');
    layerEl.className = `music-notes ${target.cls}`;
    layerEl.dataset.notesLayer = target.key;
    layerEl.setAttribute('aria-hidden', 'true');
    target.parent.append(layerEl);

    const layer = { key: target.key, el: layerEl, notes: [], visible: false };
    const icons = shuffledIcons();

    for (let i = 0; i < count; i += 1) {
      const isMobile = i < mobileCount;
      const el = document.createElement('span');
      el.className = 'music-notes__note';
      el.setAttribute('aria-hidden', 'true');
      el.dataset.icon = String(i % ICONS.length);
      if (isMobile) el.dataset.mobile = 'true';
      el.innerHTML = icons[i % icons.length];

      const slot = (i + 0.5) / count;
      const left = clamp(6 + slot * 82 + rand(-4, 4), 5, 90);
      const top = clamp(14 + slot * 58 + rand(-5, 5), 12, 78);

      const mSlot = (i + 0.5) / mobileCount;
      const mLeft = clamp(12 + mSlot * 72 + rand(-3, 3), 10, 85);
      const mTop = clamp(20 + mSlot * 54 + rand(-4, 4), 18, 76);

      const minTopFrac = isMobile ? Math.min(top, mTop) / 100 : top / 100;
      const riseFrac = clamp(minTopFrac * 0.72, 0.06, 0.3);

      const size = rand(sizeMin, sizeMax);
      const opacity = rand(opacityMin, opacityMax);
      const baseRot = rand(-14, 14);
      const endRot = clamp(baseRot + rand(-10, 10), -22, 22);
      const sway = rand(8, 22) * (Math.random() < 0.5 ? -1 : 1);
      const baseDuration = rand(22, 36);
      const phase = Math.random();

      el.style.setProperty('--left', `${left.toFixed(2)}%`);
      el.style.setProperty('--top', `${top.toFixed(2)}%`);
      if (isMobile) {
        el.style.setProperty('--left-mobile', `${mLeft.toFixed(2)}%`);
        el.style.setProperty('--top-mobile', `${mTop.toFixed(2)}%`);
      }
      el.style.setProperty('--size', `${size.toFixed(1)}px`);
      el.style.setProperty('--note-color', palette[(i + layerIndex) % palette.length]);
      el.style.setProperty('--o', opacity.toFixed(3));
      el.style.setProperty('--r0', `${baseRot.toFixed(1)}deg`);
      el.style.setProperty('--r1', `${endRot.toFixed(1)}deg`);
      el.style.setProperty('--sway-x', `${sway.toFixed(1)}px`);

      const note = {
        el,
        baseDuration,
        phase,
        riseFrac,
      };
      layerEl.append(el);
      layer.notes.push(note);
      allNotes.push(note);
    }
    layers.push(layer);
  }

  targets.forEach(buildLayer);
  if (!layers.length) return;

  /* ---- speed (base + gentle boost while music is on) ---- */
  let soundOn = root.dataset.sound === 'on';
  {
    const toggle = document.getElementById('soundToggle');
    if (!root.dataset.sound && toggle) {
      soundOn = toggle.getAttribute('aria-pressed') === 'true';
    }
  }

  function applySpeed() {
    const base = Math.max(0.2, num(cfg.speed, 1));
    const boost = soundOn ? Math.max(0.2, num(cfg.soundSpeed, 1.35)) : 1;
    const speed = base * boost;
    allNotes.forEach((note) => {
      const dur = note.baseDuration / speed;
      note.el.style.animationDuration = `${dur.toFixed(2)}s`;
      /* keep the current cycle phase when the speed changes */
      note.el.style.animationDelay = `${(-note.phase * dur).toFixed(2)}s`;
    });
  }
  applySpeed();

  document.addEventListener('site:soundchange', (event) => {
    const next = Boolean(event && event.detail && event.detail.on);
    if (next === soundOn) return;
    soundOn = next;
    applySpeed();
  });

  /* ---- vertical travel scales with each section layer's height ---- */
  function setLayerHeight(layer, height) {
    if (!height || height < 1) return;
    layer.el.style.setProperty('--layer-h', `${height.toFixed(1)}px`);
    layer.notes.forEach((note) => {
      const rise = Math.max(18, height * note.riseFrac);
      note.el.style.setProperty('--rise', `${rise.toFixed(1)}px`);
    });
  }

  layers.forEach((layer) => {
    setLayerHeight(layer, layer.el.getBoundingClientRect().height || window.innerHeight);
  });

  if ('ResizeObserver' in window) {
    const ro = new ResizeObserver((entries) => {
      entries.forEach((entry) => {
        const layer = layers.find((item) => item.el === entry.target);
        if (layer) setLayerHeight(layer, entry.contentRect.height);
      });
    });
    layers.forEach((layer) => ro.observe(layer.el));
  } else {
    let resizeTimer = 0;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        layers.forEach((layer) => {
          setLayerHeight(layer, layer.el.getBoundingClientRect().height);
        });
      }, 160);
    });
  }

  /* ---- pause off-screen and while the tab is hidden ---- */
  function updateActive() {
    const tabVisible = !document.hidden;
    layers.forEach((layer) => {
      layer.el.classList.toggle('is-active', Boolean(layer.visible) && tabVisible);
    });
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const layer = layers.find((item) => item.el === entry.target);
          if (layer) layer.visible = entry.isIntersecting && entry.intersectionRatio >= 0.02;
        });
        updateActive();
      },
      { threshold: 0.02 }
    );
    layers.forEach((layer) => io.observe(layer.el));
  } else {
    layers.forEach((layer) => {
      layer.visible = true;
    });
    updateActive();
  }

  document.addEventListener('visibilitychange', updateActive);
})();

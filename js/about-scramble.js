/* ==========================================================================
   elena yang - About Me scramble/decode
   - one-shot left-to-right decode when the About paragraph enters the viewport
   - real text stays in the DOM (visually hidden, accessible to AT/search);
     the animated copy is aria-hidden and layered over a hidden sizer so the
     final width + height are reserved up front and nothing shifts
   - no per-frame layout reads; waits for scroll to settle before starting
   - config in js/content.js: siteContent.aboutScramble
   ========================================================================== */

(function () {
  'use strict';

  const root = document.documentElement;
  const host = document.querySelector('[data-about-scramble]');
  if (!host) return;

  const raw = (window.siteContent && window.siteContent.aboutScramble) || {};
  const cfg = {
    enabled: true,
    durationMs: 1150,
    lineStaggerMs: 90,
    tickMs: 55,
    idleDelayMs: 160,
    charset: 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz0123456789#%&@*+♪♫♩♭♯',
    ...raw,
  };
  if (!cfg.enabled) return;

  const reduceMotion = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };
  if (reduceMotion.matches) return;

  const originalText = host.textContent.trim();
  if (!originalText) return;

  const charset = Array.from(String(cfg.charset || 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789'));
  if (!charset.length) charset.push('X');

  /* ---- build the stacked layers once, preserving the final block size ---- */
  const sr = document.createElement('span');
  sr.className = 'visually-hidden';
  sr.textContent = originalText;

  const visual = document.createElement('span');
  visual.className = 'about-scramble__visual';
  visual.setAttribute('aria-hidden', 'true');

  const sizer = document.createElement('span');
  sizer.className = 'about-scramble__sizer';
  sizer.textContent = originalText;

  const fx = document.createElement('span');
  fx.className = 'about-scramble__fx';

  visual.append(sizer, fx);
  host.textContent = '';
  host.append(sr, visual);
  host.classList.add('about-scramble');

  let started = false;
  let observer = null;
  let idleTimer = 0;
  let rafId = 0;
  let lastScrollAt = performance.now();
  let arranged = null;

  function randomGlyph() {
    return charset[Math.floor(Math.random() * charset.length)];
  }

  function scrambled(length) {
    let out = '';
    for (let i = 0; i < length; i += 1) out += randomGlyph();
    return out;
  }

  function clamp01(n) {
    return n < 0 ? 0 : n > 1 ? 1 : n;
  }

  /* split into word glyphs (scrambled) and static text (spaces, punctuation,
     line breaks are left untouched) */
  function buildTokens(text) {
    const words = [];
    fx.textContent = '';
    const re = /[A-Za-z0-9]+|[^A-Za-z0-9]+/g;
    let match;
    while ((match = re.exec(text))) {
      const piece = match[0];
      if (/^[A-Za-z0-9]+$/.test(piece)) {
        const word = document.createElement('span');
        word.className = 'about-scramble__word';
        word.textContent = piece;
        fx.append(word);
        words.push({ el: word, text: piece, top: 0, left: 0 });
      } else {
        fx.append(document.createTextNode(piece));
      }
    }
    return words;
  }

  function begin() {
    if (started) return;
    started = true;
    window.removeEventListener('scroll', onScroll);

    const words = buildTokens(originalText);
    if (!words.length) {
      host.classList.remove('about-scramble');
      host.textContent = originalText;
      return;
    }

    /* one-time layout reads (fx is hidden but laid out): line tops, x positions */
    const hostRect = fx.getBoundingClientRect();
    const width = Math.max(1, hostRect.width);
    let lastTop = null;
    let lineIndex = -1;
    words.forEach((word) => {
      const rect = word.el.getBoundingClientRect();
      word.top = rect.top;
      word.left = rect.left;
      if (lastTop === null || Math.abs(rect.top - lastTop) > 4) {
        lastTop = rect.top;
        lineIndex += 1;
      }
      word.line = Math.max(0, lineIndex);
    });

    const duration = Math.max(200, Number(cfg.durationMs) || 1150);
    const stagger = Math.max(0, Number(cfg.lineStaggerMs) || 0);
    const tickMs = Math.max(25, Number(cfg.tickMs) || 55);
    let total = duration;

    words.forEach((word) => {
      const frac = clamp01((word.left - hostRect.left) / width);
      word.resolveAt = word.line * stagger + frac * duration;
      word.done = false;
      word.phase = Math.random() * tickMs;
      total = Math.max(total, word.resolveAt);
    });

    /* start with random glyphs in the reserved space (no layout reads after) */
    words.forEach((word) => {
      word.el.textContent = scrambled(word.text.length);
    });
    host.classList.add('is-decoding');
    arranged = { words, total: total + 40, lastTick: 0, tickMs };

    /* pause while the tab is hidden so the one-shot doesn't jump ahead */
    document.addEventListener('visibilitychange', onVisibility);
    rafId = window.requestAnimationFrame(step);
  }

  let startAt = 0;
  let pausedAt = 0;

  function onVisibility() {
    if (!arranged) return;
    if (document.hidden) {
      pausedAt = performance.now();
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else if (pausedAt) {
      const gap = performance.now() - pausedAt;
      pausedAt = 0;
      startAt += gap;
      rafId = window.requestAnimationFrame(step);
    }
  }

  function clearFx() {
    fx.textContent = '';
    host.classList.remove('is-decoding');
  }

  function finish() {
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
    document.removeEventListener('visibilitychange', onVisibility);
    if (arranged) {
      arranged.words.forEach((word) => {
        word.el.textContent = word.text;
        word.el.classList.add('is-resolved');
      });
    }
    /* sizer (visible again) now carries the final text; animated copy hides */
    host.classList.remove('is-decoding');
    clearFx();
    arranged = null;
    if (observer) {
      observer.disconnect();
      observer = null;
    }
  }

  function step(now) {
    if (!arranged) return;
    if (document.hidden) return;
    if (!startAt) startAt = now;
    const elapsed = now - startAt;
    const tickDue = elapsed - arranged.lastTick >= arranged.tickMs;
    if (tickDue) arranged.lastTick = elapsed;

    let remaining = false;
    for (let i = 0; i < arranged.words.length; i += 1) {
      const word = arranged.words[i];
      if (word.done) continue;
      if (elapsed >= word.resolveAt) {
        word.el.textContent = word.text;
        word.el.classList.add('is-resolved');
        word.done = true;
      } else {
        remaining = true;
        if (tickDue) word.el.textContent = scrambled(word.text.length);
      }
    }

    if (!remaining || elapsed >= arranged.total) {
      finish();
      return;
    }
    rafId = window.requestAnimationFrame(step);
  }

  /* ---- wait for the About paragraph to come into view, once ---- */
  function onScroll() {
    lastScrollAt = performance.now();
    if (observer === null && !started) scheduleIdle();
  }

  function scheduleIdle() {
    window.clearTimeout(idleTimer);
    const delay = Math.max(0, Number(cfg.idleDelayMs) || 160);
    const wait = Math.max(0, delay - (performance.now() - lastScrollAt));
    idleTimer = window.setTimeout(function () {
      if (started) return;
      if (performance.now() - lastScrollAt < delay) {
        scheduleIdle();
        return;
      }
      begin();
    }, wait);
  }

  function arm() {
    if (started) return;
    if (!('IntersectionObserver' in window)) {
      window.addEventListener('scroll', onScroll, { passive: true });
      scheduleIdle();
      return;
    }
    observer = new IntersectionObserver(
      function (entries) {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        observer = null;
        window.addEventListener('scroll', onScroll, { passive: true });
        scheduleIdle();
      },
      { threshold: 0.35 }
    );
    observer.observe(host);
  }

  if (root.classList.contains('intro-pending')) {
    document.addEventListener(
      'site:preloaderdone',
      function () {
        arm();
      },
      { once: true }
    );
  } else {
    arm();
  }
})();

/* ==========================================================================
   elena yang — ascii intro preloader
   - runs once per browser session (sessionStorage: elena-intro-seen)
   - skip with ?skipintro, any click/key, or the skip button
   - types the ASCII twilight mark line by line while a [####------] bar fills
   - waits for window load + fonts + the helix's first frame, keeps a minimum
     on-screen time, then fades
   - prefers-reduced-motion: full art and bar at once, short static hold
   ========================================================================== */

(function () {
  'use strict';

  const root = document.documentElement;
  const preloader = document.getElementById('preloader');
  if (!preloader) {
    root.classList.remove('intro-pending');
    return;
  }

  /* nothing to do when the boot script decided the intro is already seen or skipped */
  if (!root.classList.contains('intro-pending')) {
    preloader.remove();
    return;
  }

  const artEl = document.getElementById('preloaderArt');
  const barEl = document.getElementById('preloaderBar');
  const captionEl = document.getElementById('preloaderCaption');
  const skipButton = document.getElementById('preloaderSkip');
  const mainContent = document.getElementById('main-content');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const ART = [
    '        .    *    .    *    .',
    '    *  .-------------------------.  *',
    '     .\'  .-------------------.  \'.',
    '   .\'  .\'  .-------------.  \'.  \'.',
    '  /   /   /  .---------.  \\   \\   \\',
    ' |   |   |  |     *     |  |   |   |',
    '  \\   \\   \\  \'---------\'  /   /   /',
    '   \'.  \'.  \'-------------\'  \'.  \'.',
    '     \'.  \'-------------------\'  \'.',
    '    *  \'-------------------------\'  *',
    '        \'    *    \'    *    \'',
  ].join('\n');

  const BAR_SLOTS = 10;
  const MIN_MS = 1600;       // minimum time before the intro starts fading
  const TYPE_MS = 980;       // how long the ASCII art takes to type out
  const HOLD_MS = 180;       // brief beat at 100% before the fade
  const REDUCED_MS = 360;    // short static hold for reduced motion
  const MAX_WAIT_MS = 6500;  // never hang past this, even if load/fonts stall
  const FADE_MS = 600;

  const start = performance.now();
  let finished = false;
  let rafId = 0;
  let pollId = 0;
  let removeTimer = 0;
  let lastChars = -1;
  let lastBar = '';

  /* ------------------------------------------------------------------------
     Formats + rendering
     ------------------------------------------------------------------------ */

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

  function renderArt(chars) {
    const count = Math.max(0, Math.min(ART.length, chars));
    if (count === lastChars) return;
    lastChars = count;
    if (artEl) artEl.textContent = ART.slice(0, count);
  }

  function setCaption(text) {
    if (captionEl && captionEl.textContent !== text) captionEl.textContent = text;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  /* ------------------------------------------------------------------------
     Load + font readiness (window.load and document.fonts)
     ------------------------------------------------------------------------ */

  let pageLoaded = document.readyState === 'complete';
  let fontsReady = !document.fonts || !document.fonts.ready;

  if (!pageLoaded) {
    window.addEventListener('load', () => {
      pageLoaded = true;
    }, { once: true });
  }

  if (!fontsReady) {
    document.fonts.ready
      .then(() => {
        fontsReady = true;
      })
      .catch(() => {
        fontsReady = true;
      });
  }

  function isReady(elapsed) {
    /* when the 3d helix is pending, hold at ~88% until its first frame renders
       (or the 6s failsafe removes .helix-pending and the svg fallback stays) */
    const helixPending = root.classList.contains('helix-pending');
    return (pageLoaded && fontsReady && !helixPending) || elapsed >= MAX_WAIT_MS;
  }

  /* ------------------------------------------------------------------------
     Finishing
     ------------------------------------------------------------------------ */

  function cleanup() {
    root.classList.remove('intro-pending');
    preloader.remove();
    document.removeEventListener('keydown', onKeydown, true);
    preloader.removeEventListener('click', onSkip);
  }

  function finish() {
    if (finished) return;
    finished = true;

    if (rafId) window.cancelAnimationFrame(rafId);
    if (pollId) window.clearInterval(pollId);
    if (removeTimer) window.clearTimeout(removeTimer);

    /* show the completed state even if skipped early */
    renderArt(ART.length);
    renderBar(1);
    if (artEl) artEl.classList.remove('is-typing');

    try {
      window.sessionStorage.setItem('elena-intro-seen', '1');
    } catch (error) {
      /* storage can be unavailable in private contexts */
    }

    const focusWasInside = preloader.contains(document.activeElement);

    /* drop the overlay out of the tab order and accessibility tree before the
       fade; move focus to the page instead of leaving it on a hidden control */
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

    /* any other key skips the intro */
    if (event.key === ' ' || event.key === 'Enter' || event.key === 'Escape' || event.key.startsWith('Arrow') || event.key === 'PageDown' || event.key === 'PageUp' || event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
    }
    skip();
  }

  /* ------------------------------------------------------------------------
     Motion path — types the art, fills the bar, waits for ready + minimum
     ------------------------------------------------------------------------ */

  function runAnimated() {
    if (artEl) artEl.classList.add('is-typing');

    const frame = (now) => {
      if (finished) return;

      const elapsed = now - start;
      const ready = isReady(elapsed);

      /* type the art line by line during TYPE_MS */
      const typeProgress = Math.min(1, elapsed / TYPE_MS);
      renderArt(Math.floor(easeOutCubic(typeProgress) * ART.length));

      /* progress eases toward 100%; it waits near 88% if the page is not ready yet */
      let progress;
      if (ready) {
        progress = Math.min(1, elapsed / MIN_MS);
      } else {
        progress = 0.88 * Math.min(1, elapsed / MIN_MS);
      }
      renderBar(progress);

      if (ready && typeProgress >= 1 && elapsed >= MIN_MS + HOLD_MS) {
        finish();
        return;
      }

      rafId = window.requestAnimationFrame(frame);
    };

    rafId = window.requestAnimationFrame(frame);
  }

  /* ------------------------------------------------------------------------
     Reduced-motion path — full art, full bar, no typing or bar animation
     ------------------------------------------------------------------------ */

  function runReduced() {
    renderArt(ART.length);
    renderBar(1);
    setCaption('tuning the twilight\u2026');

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

  /* ------------------------------------------------------------------------
     Wire up skip interactions and focus
     ------------------------------------------------------------------------ */

  preloader.addEventListener('click', onSkip);
  document.addEventListener('keydown', onKeydown, true);

  window.requestAnimationFrame(() => {
    if (!finished && skipButton) skipButton.focus({ preventScroll: true });
  });

  reduceMotion.addEventListener?.('change', () => {
    if (finished) return;
    if (reduceMotion.matches) {
      /* switched to reduced mid-intro: settle into the static state */
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (pollId) window.clearInterval(pollId);
      renderArt(ART.length);
      renderBar(1);
      if (artEl) artEl.classList.remove('is-typing');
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
  });

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */

  if (reduceMotion.matches) {
    runReduced();
  } else {
    runAnimated();
  }
})();

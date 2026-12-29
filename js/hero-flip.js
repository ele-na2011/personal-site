/* ==========================================================================
   elena yang - hero split-flap name
   - one-shot airport-board flip: first name -> second name -> endOn
   - editable names/holds/endOn in js/content.js (`siteContent.heroName`)
   - CSS rotateX top-half fold; no layout properties; timers clean up
   ========================================================================== */

(function () {
  'use strict';

  const heading = document.getElementById('home-title');
  const host = document.getElementById('heroName');
  if (!heading || !host) return;

  const root = document.documentElement;
  const raw = (window.siteContent && window.siteContent.heroName) || {};
  const cfg = {
    first: 'elena',
    second: 'qifei',
    holdFirstMs: 2000,
    holdSecondMs: 2500,
    endOn: 'elena',
    staggerMs: 75,
    flipMs: 500,
    flashMs: 140,
    randomFlashes: 2,
    replayOnHover: false,
    chars: 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789',
    ...raw,
  };
   
  const first = String(cfg.first || 'Elena');
  const second = String(cfg.second || 'Qifei');
  const endLower = String(cfg.endOn || first).trim().toLowerCase();
  const finalName = endLower === second.toLowerCase()
    ? second
    : endLower === first.toLowerCase()
      ? first
      : first;
  const maxLen = Math.max(first.length, second.length, 1);
  const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  let tiles = [];
  let timeline = null;
  let playing = false;
  let autoStarted = false;

  function setLabel(name) {
    heading.setAttribute('aria-label', `hi, i'm ${name}`);
  }

  function displayChar(ch) {
    return ch === ' ' ? '' : ch;
  }

  function padName(name) {
    return String(name).padEnd(maxLen, ' ');
  }

  function createTile() {
    const el = document.createElement('span');
    el.className = 'flap';

    const makeHalf = (cls) => {
      const half = document.createElement('span');
      half.className = `flap__half ${cls}`;
      const ch = document.createElement('span');
      ch.className = 'flap__char';
      half.append(ch);
      return { half, ch };
    };

    const top = makeHalf('flap__half--top');
    const bottom = makeHalf('flap__half--bottom');

    const leaf = document.createElement('span');
    leaf.className = 'flap__leaf';
    const leafChar = document.createElement('span');
    leafChar.className = 'flap__char';
    leaf.append(leafChar);

    el.append(top.half, bottom.half, leaf);
    return {
      el,
      topChar: top.ch,
      bottomChar: bottom.ch,
      leaf,
      leafChar,
      current: ' ',
    };
  }

  function initTiles() {
    if (tiles.length) return;
    host.textContent = '';
    host.classList.add('is-flap');
    host.setAttribute('aria-hidden', 'true');

    const wrap = document.createElement('span');
    wrap.className = 'splitflap';
    wrap.setAttribute('aria-hidden', 'true');
    for (let i = 0; i < maxLen; i += 1) {
      const tile = createTile();
      wrap.append(tile.el);
      tiles.push(tile);
    }
    host.append(wrap);
  }

  function initPlain() {
    host.classList.remove('is-flap', 'flaps-paused');
    host.removeAttribute('aria-hidden');
    host.textContent = first;
    setLabel(first);
    tiles = [];
  }

  function renderInstant(name) {
    if (!tiles.length) return;
    const padded = padName(name);
    tiles.forEach((tile, i) => {
      const ch = padded[i] || ' ';
      tile.current = ch;
      tile.el.classList.remove('is-flipping');
      const shown = displayChar(ch);
      tile.topChar.textContent = shown;
      tile.bottomChar.textContent = shown;
      tile.leafChar.textContent = shown;
    });
    setLabel(name);
  }

  /* ---- tiny single-timer timeline (pauses while the tab is hidden) ---- */
  function scheduleNext() {
    if (!timeline) return;
    if (document.hidden) {
      timeline.pausedElapsed = performance.now() - timeline.startAt;
      host.classList.add('flaps-paused');
      return;
    }

    let guard = 0;
    while (timeline && timeline.index < timeline.events.length) {
      const elapsed = performance.now() - timeline.startAt;
      const next = timeline.events[timeline.index];
      if (next.t > elapsed) break;
      timeline.index += 1;
      next.fn();
      if (guard++ > 1000) break;
    }
    if (!timeline) return;

    if (timeline.index >= timeline.events.length) {
      const done = timeline.onDone;
      cancelTimeline();
      if (done) done();
      return;
    }

    const next = timeline.events[timeline.index];
    const remaining = next.t - (performance.now() - timeline.startAt);
    timeline.timer = window.setTimeout(scheduleNext, Math.max(0, remaining));
  }

  function onVisibilityChange() {
    if (!timeline) return;
    if (document.hidden) {
      if (timeline.timer) {
        window.clearTimeout(timeline.timer);
        timeline.timer = 0;
      }
      timeline.pausedElapsed = performance.now() - timeline.startAt;
      host.classList.add('flaps-paused');
    } else {
      timeline.startAt = performance.now() - (timeline.pausedElapsed || 0);
      host.classList.remove('flaps-paused');
      scheduleNext();
    }
  }

  function cancelTimeline() {
    if (!timeline) return;
    if (timeline.timer) window.clearTimeout(timeline.timer);
    document.removeEventListener('visibilitychange', onVisibilityChange);
    timeline = null;
    host.classList.remove('flaps-paused');
  }

  function runTimeline(events, onDone) {
    cancelTimeline();
    events.sort((a, b) => a.t - b.t);
    timeline = {
      events,
      index: 0,
      startAt: performance.now(),
      onDone,
      timer: 0,
      pausedElapsed: 0,
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    scheduleNext();
  }

  /* ---- flip events ---- */
  function randomChar(avoid) {
    const chars = String(cfg.chars || 'ABCDEFGHJKLMNPQRSTUVWXYZ0123456789');
    let ch = chars[0] || 'X';
    for (let tries = 0; tries < 12; tries += 1) {
      const pick = chars[Math.floor(Math.random() * chars.length)];
      if (pick && !avoid.includes(pick)) return pick;
      ch = pick || ch;
    }
    return ch;
  }

  function scheduleFlip(events, tile, nextChar, start, duration) {
    events.push({
      t: start,
      fn: () => {
        const oldChar = tile.current;
        tile.leafChar.textContent = displayChar(oldChar);
        tile.topChar.textContent = displayChar(nextChar);
        tile.el.style.setProperty('--flip-duration', `${Math.max(1, duration)}ms`);
        tile.el.classList.remove('is-flipping');
        void tile.leaf.offsetWidth;
        tile.el.classList.add('is-flipping');
      },
    });
    events.push({
      t: start + duration * 0.55,
      fn: () => {
        tile.bottomChar.textContent = displayChar(nextChar);
      },
    });
    events.push({
      t: start + duration,
      fn: () => {
        tile.el.classList.remove('is-flipping');
        tile.current = nextChar;
        const shown = displayChar(nextChar);
        tile.topChar.textContent = shown;
        tile.bottomChar.textContent = shown;
        tile.leafChar.textContent = shown;
      },
    });
  }

  function addTransitionEvents(events, targetName, baseTime) {
    const padded = padName(targetName);
    const stagger = Math.max(0, Number(cfg.staggerMs) || 75);
    const flipMs = Math.max(120, Number(cfg.flipMs) || 500);
    const flashMs = Math.max(60, Number(cfg.flashMs) || 140);
    const flashCount = Math.max(0, Math.min(3, Math.round(Number(cfg.randomFlashes) || 0)));
    let settleEnd = baseTime;

    tiles.forEach((tile, i) => {
      const targetChar = padded[i] || ' ';
      let cursor = baseTime + i * stagger + Math.random() * 24;
      const avoid = [targetChar];
      for (let f = 0; f < flashCount; f += 1) {
        const flash = randomChar(avoid);
        avoid.push(flash);
        scheduleFlip(events, tile, flash, cursor, flashMs);
        cursor += flashMs + 14 + Math.random() * 22;
      }
      scheduleFlip(events, tile, targetChar, cursor, flipMs);
      settleEnd = Math.max(settleEnd, cursor + flipMs);
    });

    return settleEnd;
  }

  function playSequence() {
    if (playing || reduceMotion.matches || !tiles.length) return;
    playing = true;
    renderInstant(first);

    const holdFirst = Math.max(0, Number(cfg.holdFirstMs) || 0);
    const holdSecond = Math.max(0, Number(cfg.holdSecondMs) || 0);
    const events = [];

    const flipSecondEnd = addTransitionEvents(events, second, holdFirst);
    events.push({
      t: flipSecondEnd + 1,
      fn: () => setLabel(second),
    });

    if (finalName.toLowerCase() === second.toLowerCase()) {
      events.push({ t: flipSecondEnd + holdSecond, fn: () => {} });
    } else {
      const flipBackStart = flipSecondEnd + holdSecond;
      const flipBackEnd = addTransitionEvents(events, finalName, flipBackStart);
      events.push({
        t: flipBackEnd + 1,
        fn: () => setLabel(finalName),
      });
    }

    runTimeline(events, () => {
      playing = false;
    });
  }

  function start() {
    if (autoStarted) return;
    autoStarted = true;
    if (reduceMotion.matches) {
      initPlain();
      return;
    }
    initTiles();
    playSequence();
  }

  if (cfg.replayOnHover) {
    host.addEventListener('pointerenter', (event) => {
      if (event.pointerType === 'mouse' || event.pointerType === 'pen') playSequence();
    });
    host.addEventListener('click', () => playSequence());
  }

  reduceMotion.addEventListener?.('change', () => {
    if (reduceMotion.matches) {
      cancelTimeline();
      playing = false;
      initPlain();
    } else if (!tiles.length) {
      initTiles();
      renderInstant(first);
    }
  });

  if (root.classList.contains('intro-pending')) {
    document.addEventListener('site:preloaderdone', start, { once: true });
  } else {
    start();
  }
})();

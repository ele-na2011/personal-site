/* ==========================================================================
   elena yang — background music (single looping track)

   - one hidden HTMLAudioElement (loop, preload="metadata"), no player UI
   - reuses the existing #soundToggle button in the hero (kept where it is)
   - default OFF; turning it on is a user gesture, so playback starts cleanly
   - if the visitor left sound on last visit (localStorage "elena-sound"), the
     track starts on the first click / tap / keypress instead of autoplaying
   - ~1s fade in / fade out; pauses while the tab is hidden and resumes when
     it is visible again (if sound is on)
   - missing or blocked audio never logs errors; the toggle still flips its
     visual / aria state so the control always works

   Configure the track (and volume / fade) in js/content.js under `audio`.
   ========================================================================== */

(function () {
  'use strict';

  const STORAGE_KEY = 'elena-sound';
  const DEFAULTS = {
    track: 'assets/audio/concertoindmajor.mp3',
    volume: 0.55,
    fadeMs: 1000,
  };

  const root = document.documentElement;
  const toggle = document.getElementById('soundToggle');
  if (!toggle) return;

  const label = toggle.querySelector('.sound-toggle__label');

  function audioConfig() {
    const fromContent = (window.siteContent && window.siteContent.audio) || {};
    return {
      track: String(fromContent.track || DEFAULTS.track),
      volume: typeof fromContent.volume === 'number' ? fromContent.volume : DEFAULTS.volume,
      fadeMs: typeof fromContent.fadeMs === 'number' ? fromContent.fadeMs : DEFAULTS.fadeMs,
    };
  }

  /* --- state ------------------------------------------------------------- */
  let on = false;
  try {
    on = window.localStorage.getItem(STORAGE_KEY) === 'on';
  } catch (error) {
    on = false;
  }
  let unlocked = false;   // a user gesture has happened since page load
  let srcSet = false;
  let playing = false;    // the element is actually producing sound
  let fadeRaf = 0;
  let fadeToken = 0;
  let targetVolume = audioConfig().volume;

  /* the single hidden looping <audio>; its src is only attached on first use
     so a missing file stays silent (no network 404 in the console on load) */
  const audioEl = new Audio();
  audioEl.loop = true;
  audioEl.preload = 'metadata';
  audioEl.hidden = true;
  audioEl.setAttribute('aria-hidden', 'true');
  audioEl.volume = 0;
  /* exposed once so the background visualizer can reuse this same element */
  window.elenaAudio = audioEl;
  audioEl.addEventListener('error', () => {
    /* missing / unsupported file: keep the toggle usable, stay quiet */
    playing = false;
    emit();
  });

  function ensureSrc() {
    if (srcSet) return;
    const { track } = audioConfig();
    targetVolume = audioConfig().volume;
    if (!track) return;
    srcSet = true;
    try {
      /* cross-origin tracks need CORS so the analyser can read real samples */
      const url = new URL(track, window.location.href);
      if (url.origin !== window.location.origin) audioEl.crossOrigin = 'anonymous';
      audioEl.src = track;
      audioEl.preload = 'metadata';
    } catch (error) {
      /* ignore */
    }
  }

  function emit() {
    const detail = { on, playing };
    root.dataset.sound = on ? 'on' : 'off';
    document.dispatchEvent(new CustomEvent('site:soundchange', { detail }));
  }

  function syncUI() {
    toggle.setAttribute('aria-pressed', String(on));
    toggle.classList.toggle('is-on', on);
    toggle.classList.toggle('is-playing', on && playing);
    if (label) label.textContent = on ? 'sound on' : 'sound off';
    toggle.title = on
      ? 'Turn the music off'
      : 'Play the background music (Tchaikovsky, Violin Concerto in D major, Op. 35)';
    toggle.setAttribute('aria-label', on ? 'turn music off' : 'turn music on');
    emit();
  }

  /* --- fades ------------------------------------------------------------- */
  function stopFade() {
    fadeToken += 1;
    if (fadeRaf) {
      window.cancelAnimationFrame(fadeRaf);
      fadeRaf = 0;
    }
  }

  function fadeTo(target, duration, done) {
    stopFade();
    const token = fadeToken;
    const from = audioEl.volume;
    const to = Math.max(0, Math.min(1, target));
    const ms = Math.max(0, duration);
    if (!ms) {
      audioEl.volume = to;
      if (done) done();
      return;
    }
    const start = performance.now();
    const step = (now) => {
      if (token !== fadeToken) return;
      const t = Math.min(1, (now - start) / ms);
      const eased = t * t * (3 - 2 * t);
      try {
        audioEl.volume = Math.max(0, Math.min(1, from + (to - from) * eased));
      } catch (error) {
        /* ignore */
      }
      if (t < 1) {
        fadeRaf = window.requestAnimationFrame(step);
      } else {
        fadeRaf = 0;
        if (done) done();
      }
    };
    fadeRaf = window.requestAnimationFrame(step);
  }

  function start(instant) {
    if (!on) return;
    ensureSrc();
    if (!srcSet) return;
    const cfg = audioConfig();
    targetVolume = cfg.volume;
    stopFade();
    try {
      audioEl.volume = instant ? targetVolume : 0;
    } catch (error) {
      /* ignore */
    }
    let promise;
    try {
      promise = audioEl.play();
    } catch (error) {
      promise = null;
    }
    if (promise && typeof promise.then === 'function') {
      promise.then(() => {
        if (!on) return;
        playing = true;
        if (!instant) fadeTo(targetVolume, cfg.fadeMs);
        syncUI();
      }).catch(() => {
        /* autoplay blocked or file missing — no error surfaced */
        playing = false;
        syncUI();
      });
    } else {
      playing = !audioEl.paused;
      if (playing && !instant) fadeTo(targetVolume, cfg.fadeMs);
      syncUI();
    }
  }

  function stop(instant) {
    if (!srcSet) {
      playing = false;
      syncUI();
      return;
    }
    const cfg = audioConfig();
    const finish = () => {
      if (on) return;
      try {
        audioEl.pause();
      } catch (error) {
        /* ignore */
      }
      playing = false;
      syncUI();
    };
    if (instant) {
      stopFade();
      finish();
    } else {
      fadeTo(0, cfg.fadeMs, finish);
    }
  }

  /* --- state changes ----------------------------------------------------- */
  function setOn(next) {
    on = Boolean(next);
    try {
      window.localStorage.setItem(STORAGE_KEY, on ? 'on' : 'off');
    } catch (error) {
      /* private mode / file: — ignore */
    }
    if (on) {
      unlocked = true;
      start(false);
    } else {
      stop(false);
    }
    syncUI();
  }

  toggle.addEventListener('click', () => {
    unlocked = true;
    setOn(!on);
  });

  /* if sound was left on last visit, wait for the first gesture, then start */
  function firstGesture() {
    unlocked = true;
    if (on && !playing && document.visibilityState !== 'hidden') start(false);
  }
  ['pointerdown', 'touchstart', 'keydown'].forEach((type) => {
    window.addEventListener(type, firstGesture, { passive: true, capture: true });
  });

  /* pause while the tab is hidden; resume on return when sound is on */
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      if (playing) {
        stopFade();
        try {
          audioEl.pause();
        } catch (error) {
          /* ignore */
        }
        playing = false;
        syncUI();
      }
    } else if (on && unlocked && !playing) {
      start(false);
    }
  });

  syncUI();
})();

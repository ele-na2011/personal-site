/* ==========================================================================
   elena yang - guestbook (Supabase)
   - messages render as matte sticky notes in a compact slideshow board
   - the compose form is itself a sticky note; on a successful post the newest
     note slides in from the right as the first slide
   - backend + storage are unchanged: table `guestbook_messages`
     (name, message, created_at), public read policy + anonymous inserts
   ========================================================================== */

(function () {
  'use strict';

  const SUPABASE_URL = 'https://omdeuvzwkqikxxjsgtsy.supabase.co';
  const SUPABASE_ANON_KEY = 'sb_publishable_VuZ2OfHVgfJG9eCrRJmDow_D_xj4h99';

  const form = document.getElementById('guestbookForm');
  const messagesBox = document.getElementById('guestbookMessages');
  const status = document.getElementById('guestbookStatus');
  if (!form || !messagesBox) return;

  const board = messagesBox.closest('.guestbook-board');
  const controls = document.getElementById('guestbookControls');
  const prevButton = board?.querySelector('[data-guestbook-prev]');
  const nextButton = board?.querySelector('[data-guestbook-next]');
  const counter = board?.querySelector('[data-guestbook-counter]');
  const dotsBox = board?.querySelector('[data-guestbook-dots]');
  const liveRegion = document.getElementById('guestbookLive');

  const configured =
    Boolean(SUPABASE_URL) && !SUPABASE_URL.startsWith('YOUR_') &&
    Boolean(SUPABASE_ANON_KEY) && !SUPABASE_ANON_KEY.startsWith('YOUR_');

  /* slideshow config */
  const TINTS = ['blush', 'lilac', 'mauve', 'coral'];
  const TILTS = [-1.8, 1.4, -0.9, 1.9, -1.5, 1.1, 1.7, -0.6];
  const AUTOPLAY = false;       /* optional autoplay: off by default */
  const AUTOPLAY_MS = 6000;

  const coarsePointer = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
  const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };

  let pendingKey = '';
  let lastMessages = [];
  let slides = [];
  let dotButtons = [];
  let currentIndex = 0;
  let total = 0;

  function setStatus(message, isError = false) {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('error', isError);
  }

  /* ---- mobile keyboard: keep the focused field above the keyboard + dock --- */
  let fieldFocusTimer = 0;
  let viewportRaf = 0;
  let viewportSettleTimer = 0;

  function ensureFieldInView(field) {
    if (!field || !coarsePointer.matches) return;
    if (!field.matches || !field.matches('input, textarea')) return;
    const vv = window.visualViewport;
    const viewTop = vv ? vv.offsetTop : 0;
    const viewBottom = viewTop + (vv ? vv.height : window.innerHeight);
    const rect = field.getBoundingClientRect();
    const clearTop = viewTop + 16;
    const clearBottom = viewBottom - 76; /* room for the bottom dock + accessory bar */
    if (rect.top < clearTop || rect.bottom > clearBottom) {
      field.scrollIntoView({
        behavior: reduceMotion.matches ? 'auto' : 'smooth',
        block: 'center',
        inline: 'nearest',
      });
    }
  }

  function queueFieldVisible() {
    if (viewportRaf) return;
    viewportRaf = window.requestAnimationFrame(() => {
      viewportRaf = 0;
      const active = document.activeElement;
      if (active && form.contains(active)) ensureFieldInView(active);
    });
  }

  function onViewportResize() {
    queueFieldVisible();
    window.clearTimeout(viewportSettleTimer);
    viewportSettleTimer = window.setTimeout(queueFieldVisible, 280);
  }

  form.addEventListener('focusin', (event) => {
    const field = event.target;
    if (!field || field.name === 'website') return;
    window.clearTimeout(fieldFocusTimer);
    fieldFocusTimer = window.setTimeout(() => ensureFieldInView(field), 320);
  });

  window.visualViewport?.addEventListener('resize', onViewportResize, { passive: true });
  window.visualViewport?.addEventListener('scroll', queueFieldVisible, { passive: true });

  /* stable per-message hash so a note keeps its color + tilt across reloads */
  function hashString(value) {
    let hash = 2166136261;
    const text = String(value || '');
    for (let i = 0; i < text.length; i += 1) {
      hash ^= text.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    return hash >>> 0;
  }

  async function request(path, options = {}) {
    const response = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
      ...options,
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        'Content-Type': 'application/json',
        ...(options.headers || {})
      }
    });

    if (!response.ok) {
      const details = await response.text();
      throw new Error(details || `Request failed with status ${response.status}`);
    }

    return response.status === 204 ? null : response.json();
  }

  function buildSlide(message, index, count) {
    const seed = hashString(`${message.name}|${message.created_at}|${message.message}`);
    const tint = TINTS[(seed + index) % TINTS.length];
    const tilt = TILTS[(seed >>> 3) % TILTS.length];

    const slide = document.createElement('article');
    slide.className = 'guestbook-slide';
    slide.setAttribute('role', 'group');
    slide.setAttribute('aria-roledescription', 'slide');
    slide.setAttribute('aria-label', `note ${index + 1} of ${count}`);
    slide.setAttribute('aria-hidden', 'true');

    const note = document.createElement('div');
    note.className = `guestbook-note guestbook-note--${tint}`;
    note.style.setProperty('--note-rot', `${tilt}deg`);

    const mark = document.createElement('span');
    mark.className = 'guestbook-note__mark';
    mark.setAttribute('aria-hidden', 'true');
    mark.textContent = '\u266A';

    const name = document.createElement('h4');
    name.className = 'guestbook-note__name';
    name.textContent = message.name;

    const body = document.createElement('p');
    body.className = 'guestbook-note__body';
    body.textContent = message.message;

    const time = document.createElement('time');
    time.dateTime = message.created_at;
    const parsed = new Date(message.created_at);
    time.textContent = Number.isNaN(parsed.getTime())
      ? message.created_at
      : parsed.toLocaleDateString();

    note.append(mark, name, body, time);
    slide.append(note);
    return slide;
  }

  function applyRestingClasses(index) {
    const prevIndex = total > 1 ? (index - 1 + total) % total : -1;
    const nextIndex = total > 1 ? (index + 1) % total : -1;
    slides.forEach((slide, i) => {
      let cls = 'is-parked';
      if (i === index) cls = 'is-current';
      else if (i === nextIndex) cls = 'is-next';
      else if (i === prevIndex) cls = 'is-prev';
      slide.className = `guestbook-slide ${cls}`;
      slide.setAttribute('aria-hidden', i === index ? 'false' : 'true');
    });
  }

  function announceCurrent() {
    if (!liveRegion) return;
    const message = lastMessages[currentIndex];
    if (!message || !total) {
      liveRegion.textContent = '';
      return;
    }
    liveRegion.textContent = `Note ${currentIndex + 1} of ${total}: ${message.name}. ${message.message}`;
  }

  function buildDots() {
    if (!dotsBox) return;
    const show = total >= 2 && total <= 12;
    dotsBox.hidden = !show;
    dotsBox.replaceChildren();
    dotButtons = [];
    if (!show) return;

    for (let i = 0; i < total; i += 1) {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'guestbook-dot';
      dot.setAttribute('aria-label', `go to note ${i + 1}`);
      dot.addEventListener('click', () => {
        if (i === currentIndex) return;
        navigateTo(i, i > currentIndex ? 1 : -1);
      });
      dotsBox.append(dot);
      dotButtons.push(dot);
    }
  }

  function updateControls() {
    if (controls) controls.hidden = total === 0;
    if (counter) counter.textContent = total ? `${currentIndex + 1} / ${total}` : '0 / 0';
    if (prevButton) prevButton.disabled = total < 2;
    if (nextButton) nextButton.disabled = total < 2;
    dotButtons.forEach((dot, i) => {
      dot.classList.toggle('is-active', i === currentIndex);
      dot.setAttribute('aria-current', i === currentIndex ? 'true' : 'false');
    });
  }

  function restartAutoplay() {
    if (!AUTOPLAY) return;
    syncAutoplay();
  }

  function navigateTo(index, direction) {
    if (total < 2) return;
    const newIndex = ((index % total) + total) % total;
    if (newIndex === currentIndex) return;

    const oldSlide = slides[currentIndex];
    const newSlide = slides[newIndex];
    const forward = direction >= 0;
    currentIndex = newIndex;

    /* make sure the incoming slide starts on the correct side */
    if (forward) {
      if (!newSlide.classList.contains('is-next')) {
        newSlide.className = 'guestbook-slide is-parked';
        void newSlide.offsetWidth;
      }
    } else if (!newSlide.classList.contains('is-prev')) {
      newSlide.className = 'guestbook-slide is-left';
      void newSlide.offsetWidth;
    }

    /* outgoing slide leaves the opposite way */
    oldSlide.className = forward ? 'guestbook-slide is-prev' : 'guestbook-slide is-next';
    oldSlide.setAttribute('aria-hidden', 'true');

    const prevIndex = (newIndex - 1 + total) % total;
    const nextIndex = (newIndex + 1) % total;
    slides.forEach((slide, i) => {
      if (slide === oldSlide || slide === newSlide) return;
      let cls = 'is-parked';
      if (i === nextIndex) cls = 'is-next';
      else if (i === prevIndex) cls = 'is-prev';
      slide.className = `guestbook-slide ${cls}`;
      slide.setAttribute('aria-hidden', 'true');
    });

    newSlide.className = 'guestbook-slide is-current';
    newSlide.setAttribute('aria-hidden', 'false');

    updateControls();
    announceCurrent();
    restartAutoplay();
  }

  function step(direction) {
    if (total < 2) return;
    navigateTo(currentIndex + direction, direction);
  }

  function renderMessages(messages, options = {}) {
    lastMessages = messages;
    slides = [];
    messagesBox.replaceChildren();

    if (!messages.length) {
      total = 0;
      currentIndex = 0;
      const empty = document.createElement('p');
      empty.className = 'guestbook-empty';
      empty.textContent = 'no notes yet \u2014 be the first to sign it!';
      messagesBox.append(empty);
      buildDots();
      updateControls();
      announceCurrent();
      return;
    }

    const pendingIndex = pendingKey
      ? messages.findIndex((m) => `${m.name}|${m.message}` === pendingKey)
      : -1;
    if (pendingIndex >= 0) currentIndex = pendingIndex;
    currentIndex = Math.min(Math.max(currentIndex, 0), messages.length - 1);
    total = messages.length;

    const fragment = document.createDocumentFragment();
    slides = messages.map((message, index) => {
      const slide = buildSlide(message, index, total);
      fragment.append(slide);
      return slide;
    });
    messagesBox.append(fragment);
    applyRestingClasses(currentIndex);

    /* fresh posts arrive as the latest slide, sliding in from the right */
    if (pendingIndex >= 0) {
      const fresh = slides[currentIndex];
      fresh.className = 'guestbook-slide is-parked';
      void fresh.offsetWidth;
      window.requestAnimationFrame(() => {
        if (slides[currentIndex] !== fresh) return;
        fresh.className = 'guestbook-slide is-current';
        fresh.setAttribute('aria-hidden', 'false');
      });
    }

    buildDots();
    updateControls();
    announceCurrent();
    restartAutoplay();
    if (options.focusStage) messagesBox.focus({ preventScroll: true });
  }

  async function loadMessages() {
    if (!configured) {
      renderMessages([]);
      messagesBox.replaceChildren();
      const setup = document.createElement('p');
      setup.className = 'guestbook-empty';
      setup.textContent = 'guestbook setup is not complete yet.';
      messagesBox.append(setup);
      return;
    }

    try {
      const messages = await request(
        'guestbook_messages?select=name,message,created_at&order=created_at.desc&limit=50'
      );
      renderMessages(Array.isArray(messages) ? messages : []);
    } catch (error) {
      console.error('Unable to load guestbook messages:', error);
      renderMessages([]);
      messagesBox.replaceChildren();
      const failure = document.createElement('p');
      failure.className = 'guestbook-empty';
      failure.textContent = 'please refresh the page';
      messagesBox.append(failure);
    }
  }

  /* ---- slideshow controls: buttons, keyboard, touch swipe, optional autoplay ---- */
  prevButton?.addEventListener('click', () => step(-1));
  nextButton?.addEventListener('click', () => step(1));

  board?.addEventListener('keydown', (event) => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
    const target = event.target;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });

  let touchX = 0;
  let touchY = 0;
  let touchActive = false;
  messagesBox.addEventListener('touchstart', (event) => {
    if (event.touches.length !== 1) return;
    touchX = event.touches[0].clientX;
    touchY = event.touches[0].clientY;
    touchActive = true;
  }, { passive: true });
  messagesBox.addEventListener('touchend', (event) => {
    if (!touchActive) return;
    touchActive = false;
    const touch = event.changedTouches[0];
    if (!touch) return;
    const dx = touch.clientX - touchX;
    const dy = touch.clientY - touchY;
    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy) * 1.2) return;
    step(dx < 0 ? 1 : -1);
  }, { passive: true });
  messagesBox.addEventListener('touchcancel', () => { touchActive = false; }, { passive: true });

  let autoplayTimer = 0;
  let boardInView = true;
  let boardHover = false;
  let boardFocus = false;

  function syncAutoplay() {
    if (autoplayTimer) {
      window.clearInterval(autoplayTimer);
      autoplayTimer = 0;
    }
    if (!AUTOPLAY || total < 2 || reduceMotion.matches || document.hidden || !boardInView || boardHover || boardFocus) return;
    autoplayTimer = window.setInterval(() => step(1), AUTOPLAY_MS);
  }

  if (AUTOPLAY) {
    board?.addEventListener('pointerenter', () => { boardHover = true; syncAutoplay(); });
    board?.addEventListener('pointerleave', () => { boardHover = false; syncAutoplay(); });
    board?.addEventListener('focusin', () => { boardFocus = true; syncAutoplay(); });
    board?.addEventListener('focusout', () => { boardFocus = false; syncAutoplay(); });
    document.addEventListener('visibilitychange', syncAutoplay);
    reduceMotion.addEventListener?.('change', syncAutoplay);
    if (board && 'IntersectionObserver' in window) {
      new IntersectionObserver((entries) => {
        boardInView = entries.some((entry) => entry.isIntersecting);
        syncAutoplay();
      }, { threshold: 0.15 }).observe(board);
    }
  }

  form.addEventListener('submit', async (event) => {
    event.preventDefault();

    if (!configured) {
      setStatus('the guestbook is not configured yet.', true);
      return;
    }

    const data = new FormData(form);
    const name = String(data.get('name') || '').trim();
    const message = String(data.get('message') || '').trim();

    // honeypot: silently drop bot submissions
    if (String(data.get('website') || '').trim()) return;

    if (!name || !message) {
      setStatus('please add your name and a message.', true);
      const field = name ? form.querySelector('#guestbookMessage') : form.querySelector('#guestbookName');
      field?.focus();
      window.setTimeout(() => ensureFieldInView(field), 320);
      return;
    }

    const submitButton = form.querySelector('button[type="submit"]');
    if (submitButton) submitButton.disabled = true;
    setStatus('posting...');

    try {
      await request('guestbook_messages', {
        method: 'POST',
        headers: { Prefer: 'return=minimal' },
        body: JSON.stringify({ name, message })
      });
      pendingKey = `${name}|${message}`;
      form.reset();
      form.classList.remove('is-posted');
      // restart the peel/pulse feedback on the compose note
      void form.offsetWidth;
      form.classList.add('is-posted');
      setStatus('your message is on the wall!');
      /* dismiss the phone keyboard so the freshly posted note is visible */
      if (document.activeElement && form.contains(document.activeElement)) {
        try {
          document.activeElement.blur();
        } catch (error) {
          /* ignore */
        }
      }
      await loadMessages();
      pendingKey = '';
    } catch (error) {
      pendingKey = '';
      console.error('Unable to post guestbook message:', error);
      setStatus('please refresh the page', true);
    } finally {
      if (submitButton) submitButton.disabled = false;
    }
  });

  form.addEventListener('input', () => {
    if (status && status.textContent && status.classList.contains('error')) {
      setStatus('');
    }
  });

  loadMessages();
})();

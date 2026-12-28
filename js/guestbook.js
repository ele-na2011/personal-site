/* ==========================================================================
   elena yang — guestbook (Supabase)
   - messages render as sticky notes on the board (palette tints, slight
     random tilt, clef mark in the corner)
   - the compose form is itself a sticky note; on a successful post the newest
     note drops onto the board with a little bounce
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

  const configured =
    Boolean(SUPABASE_URL) && !SUPABASE_URL.startsWith('YOUR_') &&
    Boolean(SUPABASE_ANON_KEY) && !SUPABASE_ANON_KEY.startsWith('YOUR_');

  const TINTS = ['blush', 'lilac', 'mauve', 'coral'];
  /* desktop scatter keeps its playful angles; the single-column phone board
     stays within +-2 degrees so notes never clip the viewport */
  const TILTS = [-3.8, 2.6, -1.4, 3.9, -2.7, 1.1, 3.1, -0.6];
  const MOBILE_TILTS = [-1.8, 1.4, -0.9, 1.9, -1.5, 1.1, 1.7, -0.6];
  const coarsePointer = window.matchMedia ? window.matchMedia('(pointer: coarse)') : { matches: false };
  const reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  const mobileBoardQuery = window.matchMedia
    ? window.matchMedia('(max-width: 720px), (pointer: coarse) and (max-width: 900px), (max-height: 520px) and (pointer: coarse)')
    : { matches: false };

  let pendingKey = '';
  let lastMessages = [];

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

  function buildNote(message, index) {
    const seed = hashString(`${message.name}|${message.created_at}|${message.message}`);
    const tint = TINTS[(seed + index) % TINTS.length];
    const tilts = mobileBoardQuery.matches ? MOBILE_TILTS : TILTS;
    const tilt = tilts[(seed >>> 3) % tilts.length];

    const note = document.createElement('article');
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
    return note;
  }

  function renderMessages(messages) {
    lastMessages = messages;
    messagesBox.replaceChildren();

    if (!messages.length) {
      const empty = document.createElement('p');
      empty.className = 'guestbook-empty';
      empty.textContent = 'be the first to sign it!';
      messagesBox.append(empty);
      return;
    }

    const fragment = document.createDocumentFragment();
    const shown = messages.slice(0, 16);
    let newNote = null;
    shown.forEach((message, index) => {
      const note = buildNote(message, index);
      if (pendingKey && !newNote && `${message.name}|${message.message}` === pendingKey) {
        newNote = note;
      }
      fragment.append(note);
    });
    messagesBox.append(fragment);

    if (messages.length > shown.length) {
      const more = document.createElement('p');
      more.className = 'guestbook-empty guestbook-empty--more';
      more.textContent = `showing the newest ${shown.length} of ${messages.length} notes`;
      messagesBox.append(more);
    }

    /* fresh posts drop onto the board with a little bounce */
    if (newNote) {
      newNote.classList.add('guestbook-note--new');
      newNote.addEventListener(
        'animationend',
        () => {
          newNote.classList.remove('guestbook-note--new');
        },
        { once: true }
      );
    }
  }

  async function loadMessages() {
    if (!configured) {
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
      messagesBox.replaceChildren();
      const failure = document.createElement('p');
      failure.className = 'guestbook-empty';
      failure.textContent = 'please refresh the page';
      messagesBox.append(failure);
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

  /* re-tilt notes when rotating between phone board and desktop */
  mobileBoardQuery.addEventListener?.('change', () => {
    if (lastMessages.length) renderMessages(lastMessages);
  });

  loadMessages();
})();

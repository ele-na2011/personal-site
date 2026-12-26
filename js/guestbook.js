/* ==========================================================================
   elena yang — guestbook (Supabase)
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

  function setStatus(message, isError = false) {
    if (!status) return;
    status.textContent = message;
    status.classList.toggle('error', isError);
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

  function renderMessages(messages) {
    messagesBox.replaceChildren();

    if (!messages.length) {
      const empty = document.createElement('p');
      empty.textContent = 'be the first to sign it!';
      messagesBox.append(empty);
      return;
    }

    messages.forEach((message) => {
      const note = document.createElement('article');
      note.className = 'guestbook-note';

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

      note.append(name, body, time);
      messagesBox.append(note);
    });
  }

  async function loadMessages() {
    if (!configured) {
      messagesBox.replaceChildren();
      const setup = document.createElement('p');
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
      (name ? form.querySelector('#guestbookMessage') : form.querySelector('#guestbookName'))?.focus();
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
      form.reset();
      setStatus('your message is on the wall!');
      await loadMessages();
    } catch (error) {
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

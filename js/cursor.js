/* ==========================================================================
   elena yang — custom desktop cursor (Stage F)

   - blush/coral dot + lagging eased ring (fixed, pointer-events:none, transforms
     only, above everything)
   - over the helix it morphs into a quarter note
   - over links / buttons / cards the ring expands with a label
     ("open", "play"/"pause", "send", or an arrow)
   - over the message board it becomes a sticky-note corner
   - contracts on press
   - never shown on coarse pointers, reduced motion or forced-colors; editable
     fields keep the native I-beam
   ========================================================================== */

(function () {
  'use strict';

  const html = document.documentElement;
  const fineQuery = window.matchMedia ? window.matchMedia('(pointer: fine)') : null;
  const hoverQuery = window.matchMedia ? window.matchMedia('(hover: hover)') : null;
  const reduceQuery = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const forcedQuery = window.matchMedia ? window.matchMedia('(forced-colors: active)') : null;

  function supported() {
    if (fineQuery && !fineQuery.matches) return false;
    if (hoverQuery && !hoverQuery.matches) return false;
    if (reduceQuery && reduceQuery.matches) return false;
    if (forcedQuery && forcedQuery.matches) return false;
    return true;
  }

  const root = document.createElement('div');
  root.className = 'cursor';
  root.setAttribute('aria-hidden', 'true');
  root.innerHTML =
    '<span class="cursor__dot"></span>' +
    '<span class="cursor__ring">' +
    '<svg class="cursor__note" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
    '<ellipse cx="8.4" cy="17.4" rx="5.3" ry="3.9" transform="rotate(-20 8.4 17.4)" fill="currentColor"/>' +
    '<path d="M12.6 16.4V4.4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>' +
    '</svg>' +
    '</span>' +
    '<span class="cursor__pin"></span>' +
    '<span class="cursor__label"></span>';

  const dot = root.querySelector('.cursor__dot');
  const ring = root.querySelector('.cursor__ring');
  const pin = root.querySelector('.cursor__pin');
  const label = root.querySelector('.cursor__label');

  let enabled = false;
  let attached = false;
  let rafId = 0;
  let x = -100;
  let y = -100;
  let rx = -100;
  let ry = -100;
  let lastTime = 0;
  let pressed = false;
  let visible = false;

  function setClass(name, on) {
    root.classList.toggle(name, Boolean(on));
  }

  function classify(target) {
    if (!target || typeof target.closest !== 'function') return {};
    const el = target;

    if (el.closest('input, textarea, select, [contenteditable=""], [contenteditable="true"]')) {
      return { hidden: true };
    }

    const sound = el.closest('#soundToggle');
    if (sound) {
      const isOn = sound.getAttribute('aria-pressed') === 'true';
      return { label: isOn ? 'pause' : 'play', variant: 'play' };
    }

    const form = el.closest('#guestbookForm');
    if (form) {
      const submit = el.closest('button, [type="submit"]');
      if (submit) return { label: 'send', variant: 'send' };
      return { hidden: true };
    }

    const board = el.closest('.message-section, .guestbook');
    if (board) {
      if (el.closest('.guestbook-board, .guestbook-note, .guestbook-messages')) return { pin: true };
      if (el.closest('a, button')) return classifyLink(el);
      return { pin: true };
    }

    const card = el.closest('.helix-card, [data-card]');
    if (card) return { note: true, label: 'open', variant: 'card' };

    if (el.closest('.helix-section, .helix-canvas, .helix-mount')) return { note: true };

    const control = el.closest('a[href], button, [role="button"], summary, label');
    if (control) return classifyLink(control);

    return {};
  }

  function classifyLink(el) {
    if (el.closest('.site-nav')) return { label: '\u2192', variant: 'arrow' };
    const tag = el.tagName ? el.tagName.toLowerCase() : '';
    if (tag === 'a') {
      const href = el.getAttribute('href') || '';
      if (href.startsWith('#')) return { label: '\u2192', variant: 'arrow' };
      return { label: 'open', variant: 'open' };
    }
    const text = (el.textContent || '').toLowerCase();
    if (el.matches('.card-overlay__close') || /close|back/.test(text)) return { label: '\u2192', variant: 'arrow' };
    return { label: 'open', variant: 'open' };
  }

  function applyState(state) {
    const hidden = Boolean(state.hidden);
    setClass('is-hidden', hidden);
    setClass('is-note', Boolean(state.note));
    setClass('is-label', Boolean(state.label));
    setClass('is-send', state.variant === 'send');
    setClass('is-pin', Boolean(state.pin));
    if (state.label) label.textContent = state.label;
    else label.textContent = '';
  }

  function renderFrame(now) {
    rafId = 0;
    if (!enabled) return;
    const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 0.016;
    lastTime = now;

    /* lagging ring: critically-eased follow; dot stays locked to the pointer */
    const k = 1 - Math.exp(-14 * dt);
    rx += (x - rx) * k;
    ry += (y - ry) * k;
    if (Math.abs(x - rx) < 0.05) rx = x;
    if (Math.abs(y - ry) < 0.05) ry = y;

    const dotScale = pressed ? 0.65 : 1;
    const ringScale = pressed ? 0.8 : 1;
    dot.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${dotScale})`;
    ring.style.transform = `translate3d(${rx.toFixed(1)}px, ${ry.toFixed(1)}px, 0) scale(${ringScale})`;
    pin.style.transform = `translate3d(${(rx - 6).toFixed(1)}px, ${(ry - 4).toFixed(1)}px, 0) scale(${pressed ? 0.86 : 1}) rotate(-6deg)`;
    label.style.transform = `translate3d(${(rx + 24).toFixed(1)}px, ${(ry + 18).toFixed(1)}px, 0)`;

    /* keep easing only while the ring is still catching up; otherwise idle */
    const moving = Math.abs(x - rx) > 0.05 || Math.abs(y - ry) > 0.05;
    if (moving) {
      rafId = window.requestAnimationFrame(renderFrame);
    }
  }

  function kick() {
    if (!enabled || rafId) return;
    rafId = window.requestAnimationFrame(renderFrame);
  }

  function show(on) {
    if (visible === on) return;
    visible = on;
    setClass('is-visible', on);
    kick();
  }

  function onPointerMove(event) {
    if (event.pointerType === 'touch') {
      show(false);
      return;
    }
    x = event.clientX;
    y = event.clientY;
    if (rx < -50) {
      rx = x;
      ry = y;
    }
    show(true);
    applyState(classify(event.target));
    kick();
  }

  function onPointerOver(event) {
    if (!visible) return;
    applyState(classify(event.target));
  }

  function onPointerDown(event) {
    if (event.pointerType === 'touch') return;
    pressed = true;
    applyState(classify(event.target));
    kick();
  }

  function onPointerUp() {
    if (!pressed) return;
    pressed = false;
    kick();
  }

  function onPointerLeave() {
    pressed = false;
    show(false);
  }

  function attach() {
    if (attached) return;
    attached = true;
    document.body.appendChild(root);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerover', onPointerOver, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave, { passive: true });
    window.addEventListener('blur', onPointerLeave);
  }

  function detach() {
    if (!attached) return;
    attached = false;
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerover', onPointerOver);
    window.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointerup', onPointerUp);
    window.removeEventListener('pointercancel', onPointerUp);
    document.documentElement.removeEventListener('pointerleave', onPointerLeave);
    window.removeEventListener('blur', onPointerLeave);
    show(false);
    root.remove();
  }

  function sync() {
    enabled = supported();
    html.classList.toggle('has-custom-cursor', enabled);
    if (enabled) attach();
    else detach();
  }

  sync();
  [fineQuery, hoverQuery, reduceQuery, forcedQuery].forEach((query) => {
    if (!query) return;
    if (query.addEventListener) query.addEventListener('change', sync);
    else if (query.addListener) query.addListener(sync);
  });
})();

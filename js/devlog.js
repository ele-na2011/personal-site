/* ==========================================================================
   elena yang — devlog
   Entries are a flat list and only ever open when the visitor clicks
   "read more". Nothing opens from scrolling, focus or observers.
   The full entry opens in a native <dialog>; if the dialog API is missing
   the entry expands in place instead.
   ========================================================================== */

(function () {
  'use strict';

  const entries = [...document.querySelectorAll('[data-log]')];
  if (!entries.length) return;

  const dialog = document.getElementById('logDialog');
  const dialogTag = document.getElementById('logDialogTag');
  const dialogMeta = document.getElementById('logDialogMeta');
  const dialogTitle = document.getElementById('logDialogTitle');
  const dialogBody = document.getElementById('logDialogBody');
  const dialogClose = document.getElementById('logDialogClose');
  const hasModal = Boolean(dialog && typeof dialog.showModal === 'function');
  let lastFocused = null;

  function fillDialog(entry) {
    const bodySource = entry.querySelector('.log-body');
    if (dialogTag) dialogTag.textContent = entry.dataset.tag || '';
    if (dialogMeta) {
      const date = entry.dataset.date || '';
      const read = entry.dataset.read || '';
      dialogMeta.textContent = [date, read ? `${read} read` : ''].filter(Boolean).join(' \u00b7 ');
    }
    if (dialogTitle) {
      dialogTitle.textContent =
        entry.dataset.title || entry.querySelector('.log-title')?.textContent || 'devlog';
    }
    if (dialogBody) {
      dialogBody.replaceChildren();
      if (bodySource) {
        const clone = bodySource.cloneNode(true);
        while (clone.firstChild) dialogBody.appendChild(clone.firstChild);
      }
    }
  }

  function openEntry(entry, trigger) {
    lastFocused = trigger || document.activeElement;

    if (!hasModal) {
      const willOpen = !entry.classList.contains('is-open');
      entries.forEach((other) => {
        const otherTrigger = other.querySelector('.log-open');
        if (other !== entry) {
          other.classList.remove('is-open');
          if (otherTrigger) {
            otherTrigger.textContent = 'read more';
            otherTrigger.setAttribute('aria-expanded', 'false');
          }
        }
      });
      entry.classList.toggle('is-open', willOpen);
      if (trigger) {
        trigger.textContent = willOpen ? 'show less' : 'read more';
        trigger.setAttribute('aria-expanded', String(willOpen));
      }
      return;
    }

    fillDialog(entry);
    dialog.showModal();
    document.body.classList.add('modal-open');
  }

  if (hasModal) {
    entries.forEach((entry) => {
      const trigger = entry.querySelector('.log-open');
      if (!trigger) return;
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.addEventListener('click', () => openEntry(entry, trigger));
    });

    dialogClose?.addEventListener('click', () => dialog.close());

    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close();
    });

    dialog.addEventListener('close', () => {
      document.body.classList.remove('modal-open');
      if (lastFocused && document.contains(lastFocused)) {
        lastFocused.focus();
      }
      lastFocused = null;
    });
  } else {
    entries.forEach((entry) => {
      const trigger = entry.querySelector('.log-open');
      if (!trigger) return;
      trigger.setAttribute('aria-expanded', 'false');
      trigger.addEventListener('click', () => openEntry(entry, trigger));
    });
  }
})();

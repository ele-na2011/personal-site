/* ==========================================================================
   elena yang — devlog notebook
   - cover opens as the notebook scrolls into view
   - 3 entries per page
   - full entry opens in a native <dialog>
   ========================================================================== */

(function () {
  'use strict';

  const notebook = document.getElementById('logNotebook');
  const entries = [...document.querySelectorAll('[data-log]')];
  if (!notebook || !entries.length) return;

  const previousPage = document.getElementById('previousPage');
  const nextPage = document.getElementById('nextPage');
  const pageStatus = document.getElementById('pageStatus');
  const logList = document.getElementById('logList');

  const dialog = document.getElementById('logDialog');
  const dialogTag = document.getElementById('logDialogTag');
  const dialogMeta = document.getElementById('logDialogMeta');
  const dialogTitle = document.getElementById('logDialogTitle');
  const dialogBody = document.getElementById('logDialogBody');
  const dialogClose = document.getElementById('logDialogClose');

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const pageSize = 3;
  let currentPage = 0;
  let isTurning = false;
  let lastFocused = null;

  notebook.classList.add('is-enhanced');

  /* ------------------------------------------------------------------------
     Notebook cover
     ------------------------------------------------------------------------ */

  const openNotebook = () => notebook.classList.add('is-open');

  if (reducedMotion.matches || !('IntersectionObserver' in window)) {
    openNotebook();
  } else {
    let hasScrolled = window.scrollY > 0;
    let observer = null;

    const maybeOpen = () => {
      if (!hasScrolled) return;
      if (notebook.getBoundingClientRect().top > window.innerHeight * 0.85) return;
      openNotebook();
      observer?.disconnect();
      window.removeEventListener('scroll', onScroll);
    };

    const onScroll = () => {
      hasScrolled = true;
      maybeOpen();
    };

    observer = new IntersectionObserver(
      (observations) => {
        if (observations.some((entry) => entry.isIntersecting)) maybeOpen();
      },
      { threshold: 0.3 }
    );
    observer.observe(notebook);
    window.addEventListener('scroll', onScroll, { passive: true });

    notebook.addEventListener('focusin', openNotebook);
  }

  notebook.addEventListener(
    'click',
    (event) => {
      if (notebook.classList.contains('is-open')) return;
      event.preventDefault();
      event.stopPropagation();
      openNotebook();
    },
    true
  );

  /* ------------------------------------------------------------------------
     Pagination
     ------------------------------------------------------------------------ */

  const pageCount = Math.ceil(entries.length / pageSize);

  function renderPage() {
    const first = currentPage * pageSize;
    entries.forEach((entry, index) => {
      entry.classList.toggle('is-on-page', index >= first && index < first + pageSize);
    });
    if (previousPage) previousPage.disabled = currentPage === 0;
    if (nextPage) nextPage.disabled = currentPage === pageCount - 1;
    if (pageStatus) pageStatus.textContent = `page ${currentPage + 1} of ${pageCount}`;
  }

  renderPage();

  function turnPage(direction) {
    if (isTurning) return;
    const target = currentPage + direction;
    if (target < 0 || target >= pageCount) return;

    if (reducedMotion.matches || !logList) {
      currentPage = target;
      renderPage();
      return;
    }

    isTurning = true;
    if (previousPage) previousPage.disabled = true;
    if (nextPage) nextPage.disabled = true;
    notebook.classList.add(direction > 0 ? 'is-turning' : 'is-turning-back');

    window.setTimeout(() => {
      currentPage = target;
      renderPage();
    }, 170);

    window.setTimeout(() => {
      notebook.classList.remove('is-turning', 'is-turning-back');
      isTurning = false;
      renderPage();
    }, 380);
  }

  previousPage?.addEventListener('click', () => turnPage(-1));
  nextPage?.addEventListener('click', () => turnPage(1));

  /* ------------------------------------------------------------------------
     Reading dialog
     ------------------------------------------------------------------------ */

  if (!dialog || typeof dialog.showModal !== 'function') return;

  function openEntry(entry, trigger) {
    lastFocused = trigger || null;
    const bodySource = entry.querySelector('.log-body');
    if (dialogTag) dialogTag.textContent = entry.dataset.tag || '';
    if (dialogMeta) {
      const date = entry.dataset.date || '';
      const read = entry.dataset.read || '';
      dialogMeta.textContent = [date, read ? `${read} read` : ''].filter(Boolean).join(' \u00b7 ');
    }
    if (dialogTitle) dialogTitle.textContent = entry.dataset.title || entry.querySelector('.log-title')?.textContent || 'devlog';
    if (dialogBody) {
      dialogBody.replaceChildren();
      if (bodySource) {
        const clone = bodySource.cloneNode(true);
        while (clone.firstChild) dialogBody.appendChild(clone.firstChild);
      }
    }
    dialog.showModal();
    document.body.classList.add('modal-open');
  }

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
})();

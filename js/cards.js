/* ==========================================================================
   elena yang — content-driven cards + overlay
   - renders one helix card per project and one template card for inspiration
     from window.siteContent (js/content.js), inserted before the contact card
   - clicking a card (or its "read more" button) opens the full entry in the
     shared <dialog id="cardOverlay"> overlay; Esc, the close button or a
     backdrop click closes it and returns focus to the card that opened it
   ========================================================================== */

(function () {
  'use strict';

  const content = window.siteContent || {};
  const layer = document.getElementById('helixCards');
  if (!layer) return;

  const projects = Array.isArray(content.projects) ? content.projects : [];
  const inspo = content.inspiration || null;
  const inspoEntries = inspo && Array.isArray(inspo.entries) ? inspo.entries : [];
  const entries = new Map();

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */

  const escapeHtml = (value) =>
    String(value === undefined || value === null ? '' : value).replace(/[&<>"']/g, (char) => {
      switch (char) {
        case '&':
          return '&amp;';
        case '<':
          return '&lt;';
        case '>':
          return '&gt;';
        case '"':
          return '&quot;';
        default:
          return '&#39;';
      }
    });

  const pad = (number) => String(number).padStart(2, '0');

  function toFragment(html) {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content;
  }

  /* ------------------------------------------------------------------------
     Card templates
     ------------------------------------------------------------------------ */

  function projectCard(project, index, total) {
    const id = `project-${project.id}`;
    const titleId = `${id}-title`;
    return `
      <article class="helix-card helix-card--entry helix-card--project" id="${escapeHtml(id)}" data-card="${escapeHtml(id)}" data-section="projects" data-entry="${escapeHtml(id)}" aria-labelledby="${escapeHtml(titleId)}" tabindex="-1">
        <div class="helix-card__scroll">
          <div class="entry-card">
            <p class="entry-card__meta">
              <span class="entry-card__kicker">project ${pad(index + 1)} / ${pad(total)}</span>
              <span class="entry-card__year">${escapeHtml(project.year || '')}</span>
            </p>
            <h2 class="entry-card__title" id="${escapeHtml(titleId)}">${escapeHtml(project.title)}</h2>
            <p class="entry-card__teaser">${escapeHtml(project.teaser || '')}</p>
            ${project.preview ? `<p class="entry-card__preview">${escapeHtml(project.preview)}</p>` : ''}
            <p class="entry-card__action">
              <button class="entry-card__open" type="button" aria-haspopup="dialog">read more <span aria-hidden="true">&rarr;</span></button>
            </p>
          </div>
        </div>
      </article>
    `;
  }

  function inspirationCard(data) {
    const previewItems = inspoEntries.slice(0, 2);
    const list = previewItems.length
      ? `<ul class="entry-card__list">${previewItems
          .map(
            (entry) =>
              `<li><strong>${escapeHtml(entry.title)}</strong>${
                entry.note ? `<span> &mdash; ${escapeHtml(entry.note)}</span>` : ''
              }</li>`
          )
          .join('')}</ul>`
      : '';
    const count = inspoEntries.length;
    return `
      <article class="helix-card helix-card--entry helix-card--inspo" id="inspiration" data-card="inspiration" data-section="inspiration" data-entry="inspiration" aria-labelledby="inspiration-title" tabindex="-1">
        <div class="helix-card__scroll">
          <div class="entry-card">
            <p class="entry-card__meta">
              <span class="entry-card__kicker">${escapeHtml(data.kicker || 'inspirations')}</span>
            </p>
            <h2 class="entry-card__title" id="inspiration-title">${escapeHtml(data.title || 'inspirations')}</h2>
            ${data.lede ? `<p class="entry-card__teaser">${escapeHtml(data.lede)}</p>` : ''}
            ${list}
            <p class="entry-card__action">
              <button class="entry-card__open" type="button" aria-haspopup="dialog">open list${
                count ? ` <span aria-hidden="true">(${count})</span>` : ''
              }</button>
            </p>
          </div>
        </div>
      </article>
    `;
  }

  /* ------------------------------------------------------------------------
     Overlay content
     ------------------------------------------------------------------------ */

  function projectOverlay(project) {
    const sections = Array.isArray(project.sections) ? project.sections : [];
    const links = Array.isArray(project.links) ? project.links : [];
    const linksHtml = links.length
      ? `<p class="card-overlay__links">${links
          .map(
            (link) =>
              `<a href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                link.label || link.href
              )}</a>`
          )
          .join('')}</p>`
      : '';
    const bodyHtml = sections
      .map(
        (section) =>
          `<section class="card-overlay__section"><h3>${section.heading}</h3>${section.html || ''}</section>`
      )
      .join('');
    return {
      kicker: project.year ? `project \u00b7 ${project.year}` : 'project',
      title: project.title,
      body: `${project.preview ? `<p class="card-overlay__lede">${escapeHtml(project.preview)}</p>` : ''}${bodyHtml}${linksHtml}`,
    };
  }

  function inspirationOverlay(data) {
    const list = inspoEntries.length
      ? `<ul class="inspo-entries">${inspoEntries
          .map((entry) => {
            const thumb = entry.image
              ? `<img class="inspo-entry__thumb" src="${escapeHtml(entry.image)}" alt="${escapeHtml(
                  entry.imageAlt || ''
                )}" loading="lazy" decoding="async">`
              : '';
            const link = entry.href
              ? `<p class="inspo-entry__link"><a href="${escapeHtml(entry.href)}" target="_blank" rel="noopener noreferrer">${escapeHtml(
                  entry.hrefLabel || 'visit'
                )}</a></p>`
              : '';
            return `<li class="inspo-entry${entry.image ? '' : ' inspo-entry--text'}">${thumb}<div class="inspo-entry__copy"><h3>${escapeHtml(
              entry.title
            )}</h3>${entry.note ? `<p>${escapeHtml(entry.note)}</p>` : ''}${link}</div></li>`;
          })
          .join('')}</ul>`
      : '<p class="card-overlay__empty">nothing here yet &mdash; add a couple of entries in <code>js/content.js</code>.</p>';
    return {
      kicker: data.kicker || 'inspirations',
      title: data.title || 'inspirations',
      body: `${data.lede ? `<p class="card-overlay__lede">${escapeHtml(data.lede)}</p>` : ''}${list}`,
    };
  }

  /* ------------------------------------------------------------------------
     Render cards into #helixCards (before the contact card)
     ------------------------------------------------------------------------ */

  projects.forEach((project) => entries.set(`project-${project.id}`, { type: 'project', data: project }));
  if (inspo) entries.set('inspiration', { type: 'inspiration', data: inspo });

  const markup =
    projects.map((project, index) => projectCard(project, index, projects.length)).join('') +
    (inspo ? inspirationCard(inspo) : '');

  if (markup) {
    const fragment = toFragment(markup);
    const contact = document.getElementById('contact');
    if (contact && contact.parentNode === layer) {
      layer.insertBefore(fragment, contact);
    } else {
      layer.appendChild(fragment);
    }
  }

  /* ------------------------------------------------------------------------
     Overlay open / close
     ------------------------------------------------------------------------ */

  const overlay = document.getElementById('cardOverlay');
  const overlayKicker = document.getElementById('cardOverlayKicker');
  const overlayTitle = document.getElementById('cardOverlayTitle');
  const overlayBody = document.getElementById('cardOverlayBody');
  const overlayClose = document.getElementById('cardOverlayClose');
  const hasModal = Boolean(overlay && typeof overlay.showModal === 'function');
  let lastTrigger = null;

  function fillOverlay(key) {
    const entry = entries.get(key);
    if (!entry) return false;
    const view = entry.type === 'project' ? projectOverlay(entry.data) : inspirationOverlay(entry.data);
    if (overlayKicker) overlayKicker.textContent = view.kicker;
    if (overlayTitle) overlayTitle.textContent = view.title;
    if (overlayBody) overlayBody.innerHTML = view.body;
    return true;
  }

  function openOverlay(key, trigger) {
    if (!overlay || !fillOverlay(key)) return;
    lastTrigger = trigger || document.activeElement;
    if (hasModal) {
      if (!overlay.open) overlay.showModal();
    } else {
      overlay.setAttribute('open', '');
    }
    document.body.classList.add('modal-open');
    overlay.classList.add('is-open');
    /* let Chrome's scrollable panel take focus before moving it to close */
    if (overlayClose) {
      try {
        overlayClose.focus({ preventScroll: true });
      } catch (error) {
        /* ignore focus errors */
      }
    }
  }

  function afterClose() {
    if (!overlay) return;
    overlay.classList.remove('is-open');
    document.body.classList.remove('modal-open');
    const trigger = lastTrigger;
    lastTrigger = null;
    if (trigger && document.contains(trigger) && !trigger.closest('[inert]')) {
      try {
        trigger.focus({ preventScroll: true });
      } catch (error) {
        /* ignore focus errors on detached or hidden triggers */
      }
    }
  }

  function closeOverlay() {
    if (!overlay) return;
    if (hasModal) {
      if (overlay.open) overlay.close();
    } else {
      overlay.removeAttribute('open');
      afterClose();
    }
  }

  if (overlay) {
    overlayClose?.addEventListener('click', closeOverlay);

    /* click on the backdrop (not the panel) closes the overlay */
    overlay.addEventListener('click', (event) => {
      if (event.target === overlay) closeOverlay();
    });

    if (hasModal) {
      overlay.addEventListener('close', afterClose);
      /* Esc is handled natively by <dialog>; make sure cancel also closes
         when a browser leaves the dialog open on cancel */
      overlay.addEventListener('cancel', (event) => {
        event.preventDefault();
        closeOverlay();
      });
    } else {
      document.addEventListener('keydown', (event) => {
        if (event.key === 'Escape' && overlay.hasAttribute('open')) closeOverlay();
      });
    }
  }

  /* every entry card opens its own overlay entry */
  layer.querySelectorAll('[data-entry]').forEach((card) => {
    const key = card.dataset.entry;
    if (!entries.has(key)) return;
    card.addEventListener('click', (event) => {
      if (event.target.closest && event.target.closest('a[href]')) return;
      const trigger = (event.target.closest && event.target.closest('button')) || card;
      openOverlay(key, trigger);
    });
  });
})();

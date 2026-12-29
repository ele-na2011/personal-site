/* ==========================================================================
   elena yang - content-driven cards + overlay
   - renders the Projects and Inspo landing intro cards, one helix card per
     project and one card per inspiration sub-section from window.siteContent
     into #helixCards
   - project cards start with a 16:10 media block: setting `image` (with
     `imageAlt`) on a project swaps the palette placeholder for the real image
     (loading="lazy", object-fit: cover; optional imageSrcset/imageSizes)
   - clicking an entry card opens the shared <dialog id="cardOverlay"> overlay;
     Esc, the close button, a backdrop click or a swipe-down closes it
   ========================================================================== */

(function () {
  'use strict';

  const content = window.siteContent || {};
  const layer = document.getElementById('helixCards');
  if (!layer) return;

  const projects = Array.isArray(content.projects) ? content.projects : [];
  const intro = content.projectsIntro || null;
  const inspoIntro = content.inspirationIntro || null;
  /* the Inspo landing card is rendered first in the inspiration group */
  const inspo = content.inspiration || null;
  const KICKER_COLORS = ['coral', 'lilac', 'blush', 'mauve'];
  const DEFAULT_KICKER = 'Project';

  function kickerText(entry) {
    const text = entry && entry.kicker !== undefined && entry.kicker !== null ? String(entry.kicker).trim() : '';
    return text || DEFAULT_KICKER;
  }

  function kickerColor(entry) {
    const color = entry && entry.kickerColor ? String(entry.kickerColor).trim().toLowerCase() : '';
    return KICKER_COLORS.includes(color) ? color : '';
  }

  function kickerAttrs(entry) {
    const color = kickerColor(entry);
    return color ? ` data-kicker-color="${color}"` : '';
  }
  const inspoSections = inspo
    ? Array.isArray(inspo.sections)
      ? inspo.sections
      : Array.isArray(inspo.entries)
        ? [{ id: 'inspo', title: inspo.title || 'inspirations', kicker: inspo.kicker, lede: inspo.lede, entries: inspo.entries }]
        : []
    : [];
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

  function toFragment(html) {
    const template = document.createElement('template');
    template.innerHTML = html.trim();
    return template.content;
  }

  /* faint music motif drawn over the gradient placeholder (decorative) */
  const NOTE_MOTIF = `
    <svg class="entry-card__motif-svg" viewBox="0 0 160 100" fill="none" aria-hidden="true" focusable="false">
      <path d="M-8 62 C 28 50, 58 72, 90 60 S 142 48, 172 58" stroke="currentColor" stroke-width="1.4"/>
      <path d="M-8 72 C 28 60, 58 82, 90 70 S 142 58, 172 68" stroke="currentColor" stroke-width="1.4"/>
      <path d="M-8 82 C 28 70, 58 92, 90 80 S 142 68, 172 78" stroke="currentColor" stroke-width="1.4"/>
      <g transform="translate(74 34) rotate(-14)">
        <ellipse cx="0" cy="26" rx="11" ry="8" fill="currentColor" transform="rotate(-20 0 26)"/>
        <path d="M10 24 V-10 C 20 -6, 30 -2, 28 10 C 25 2, 18 0, 10 -2" fill="currentColor"/>
      </g>
      <text x="124" y="56" font-size="46" fill="currentColor" opacity="0.85" font-family="'Cormorant Garamond', Georgia, serif">&#x266A;</text>
      <text x="18" y="42" font-size="34" fill="currentColor" opacity="0.6" font-family="'Cormorant Garamond', Georgia, serif">&#x266B;</text>
    </svg>`;

  /* ------------------------------------------------------------------------
     Card templates
     ------------------------------------------------------------------------ */

  function introCard(data, section) {
    const id = `${section === 'inspiration' ? 'inspo' : 'project'}-${data.id || 'intro'}`;
    const titleId = `${id}-title`;
    return `
      <article class="helix-card helix-card--entry helix-card--intro" id="${escapeHtml(id)}" data-card="${escapeHtml(id)}" data-section="${section}" aria-labelledby="${escapeHtml(titleId)}" tabindex="-1">
        <div class="helix-card__scroll">
          <div class="entry-card entry-card--intro">
            <p class="entry-card__meta">
              <span class="entry-card__kicker">${escapeHtml((data.kicker || '').trim() || (section === 'inspiration' ? 'inspirations' : 'what i\'m making'))}</span>
              <span class="entry-card__year">${escapeHtml(data.year || '')}</span>
            </p>
            <span class="entry-card__intro-mark" aria-hidden="true">&#x266A;</span>
            <h2 class="entry-card__title" id="${escapeHtml(titleId)}">${escapeHtml(data.title || (section === 'inspiration' ? 'inspirations' : 'what i\'m making'))}</h2>
            ${data.teaser ? `<p class="entry-card__teaser">${escapeHtml(data.teaser)}</p>` : ''}
            ${data.preview ? `<p class="entry-card__preview">${escapeHtml(data.preview)}</p>` : ''}
            ${data.hint ? `<p class="entry-card__hint">${escapeHtml(data.hint)} <span aria-hidden="true">&rarr;</span></p>` : ''}
          </div>
        </div>
      </article>
    `;
  }

  function mediaBlock(project) {
    if (project.image) {
      const srcset = project.imageSrcset
        ? ` srcset="${escapeHtml(project.imageSrcset)}" sizes="${escapeHtml(project.imageSizes || '(max-width: 900px) 86vw, 470px')}"`
        : '';
      return `
        <figure class="entry-card__media entry-card__media--photo">
          <img class="entry-card__img" src="${escapeHtml(project.image)}" alt="${escapeHtml(project.imageAlt || '')}" loading="lazy" decoding="async"${srcset}>
        </figure>`;
    }
    return `
      <figure class="entry-card__media entry-card__media--placeholder" role="img" aria-label="image placeholder for ${escapeHtml(project.title)}">
        <span class="entry-card__motif" aria-hidden="true">${NOTE_MOTIF}</span>
        <figcaption class="entry-card__media-label">image</figcaption>
      </figure>`;
  }

  function projectCard(project) {
    const id = `project-${project.id}`;
    const titleId = `${id}-title`;
    return `
      <article class="helix-card helix-card--entry helix-card--project" id="${escapeHtml(id)}" data-card="${escapeHtml(id)}" data-section="projects" data-entry="${escapeHtml(id)}" aria-labelledby="${escapeHtml(titleId)}" tabindex="-1">
        <div class="helix-card__scroll">
          <div class="entry-card entry-card--has-media">
            ${mediaBlock(project)}
            <p class="entry-card__meta">
              <span class="entry-card__kicker"${kickerAttrs(project)}>${escapeHtml(kickerText(project))}</span>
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

  function inspirationCard(section) {
    const sectionId = `inspo-${section.id}`;
    const titleId = `${sectionId}-title`;
    const listEntries = Array.isArray(section.entries) ? section.entries : [];
    const previewItems = listEntries.slice(0, 2);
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
    const count = listEntries.length;
    return `
      <article class="helix-card helix-card--entry helix-card--inspo" id="${escapeHtml(sectionId)}" data-card="${escapeHtml(sectionId)}" data-section="inspiration" data-entry="${escapeHtml(sectionId)}" aria-labelledby="${escapeHtml(titleId)}" tabindex="-1">
        <div class="helix-card__scroll">
          <div class="entry-card entry-card--inspo">
            <p class="entry-card__meta">
              <span class="entry-card__kicker">${escapeHtml(section.kicker || 'inspirations')}</span>
              <span class="entry-card__year">${count ? `${count} picks` : ''}</span>
            </p>
            <h2 class="entry-card__title" id="${escapeHtml(titleId)}">${escapeHtml(section.title || 'inspirations')}</h2>
            ${section.lede ? `<p class="entry-card__teaser">${escapeHtml(section.lede)}</p>` : ''}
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
    const mediaSrcset = project.imageSrcset
      ? ` srcset="${escapeHtml(project.imageSrcset)}" sizes="${escapeHtml(project.imageSizes || '(max-width: 900px) 92vw, 46rem')}"`
      : '';
    const mediaHtml = project.image
      ? `<img class="card-overlay__media" src="${escapeHtml(project.image)}" alt="${escapeHtml(project.imageAlt || '')}" loading="lazy" decoding="async"${mediaSrcset}>`
      : '';
    const kicker = kickerText(project);
    return {
      kicker: project.year ? `${kicker} \u00b7 ${project.year}` : kicker,
      kickerColor: kickerColor(project),
      title: project.title,
      body: `${mediaHtml}${project.preview ? `<p class="card-overlay__lede">${escapeHtml(project.preview)}</p>` : ''}${bodyHtml}${linksHtml}`,
    };
  }

  function inspirationOverlay(section) {
    const listEntries = Array.isArray(section.entries) ? section.entries : [];
    const list = listEntries.length
      ? `<ul class="inspo-entries">${listEntries
          .map((entry) => {
            const thumbSrcset = entry.imageSrcset
              ? ` srcset="${escapeHtml(entry.imageSrcset)}" sizes="${escapeHtml(entry.imageSizes || '(max-width: 900px) 68px, 72px')}"`
              : '';
            const thumb = entry.image
              ? `<img class="inspo-entry__thumb" src="${escapeHtml(entry.image)}" alt="${escapeHtml(
                  entry.imageAlt || ''
                )}" loading="lazy" decoding="async"${thumbSrcset}>`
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
      kicker: section.kicker || 'inspirations',
      kickerColor: '',
      title: section.title || 'inspirations',
      body: `${section.lede ? `<p class="card-overlay__lede">${escapeHtml(section.lede)}</p>` : ''}${list}`,
    };
  }

  /* ------------------------------------------------------------------------
     Render cards into #helixCards (intro card -> project cards -> inspo cards)
     ------------------------------------------------------------------------ */

  const markup = [];
  if (intro) markup.push(introCard(intro, 'projects'));
  projects.forEach((project) => {
    entries.set(`project-${project.id}`, { type: 'project', data: project });
    markup.push(projectCard(project));
  });
  if (inspoIntro) markup.push(introCard(inspoIntro, 'inspiration'));
  inspoSections.forEach((section) => {
    const key = `inspo-${section.id}`;
    entries.set(key, { type: 'inspiration', data: section });
    markup.push(inspirationCard(section));
  });

  if (markup.length) {
    layer.appendChild(toFragment(markup.join('')));
  }

  /* ------------------------------------------------------------------------
     Overlay open / close (with scroll lock that restores the exact position)
     ------------------------------------------------------------------------ */

  const overlay = document.getElementById('cardOverlay');
  const overlayPanel = overlay ? overlay.querySelector('.card-overlay__panel') : null;
  const overlayKicker = document.getElementById('cardOverlayKicker');
  const overlayTitle = document.getElementById('cardOverlayTitle');
  const overlayBody = document.getElementById('cardOverlayBody');
  const overlayClose = document.getElementById('cardOverlayClose');
  const hasModal = Boolean(overlay && typeof overlay.showModal === 'function');
  const body = document.body;
  let lastTrigger = null;
  let lockedScrollY = 0;

  /* Lock without moving the page: overflow:hidden on the root keeps the
     scroll offset untouched (scrollbar-gutter: stable avoids a width shift),
     so the helix camera, active card and page position never change. */
  function lockScroll() {
    if (body.classList.contains('modal-open')) return;
    lockedScrollY = window.scrollY || 0;
    body.classList.add('modal-open');
    document.documentElement.classList.add('modal-open');
  }

  function unlockScroll() {
    if (!body.classList.contains('modal-open')) return;
    body.classList.remove('modal-open');
    document.documentElement.classList.remove('modal-open');
    const y = lockedScrollY;
    lockedScrollY = 0;
    /* only correct the offset if the browser moved it while locked */
    if (Math.abs((window.scrollY || 0) - y) > 1) {
      const prev = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, y);
      document.documentElement.style.scrollBehavior = prev;
    }
  }

  function fillOverlay(key) {
    const entry = entries.get(key);
    if (!entry) return false;
    const view = entry.type === 'project' ? projectOverlay(entry.data) : inspirationOverlay(entry.data);
    if (overlayKicker) {
      overlayKicker.textContent = view.kicker;
      if (view.kickerColor) overlayKicker.dataset.kickerColor = view.kickerColor;
      else delete overlayKicker.dataset.kickerColor;
    }
    if (overlayTitle) overlayTitle.textContent = view.title;
    if (overlayBody) overlayBody.innerHTML = view.body;
    if (overlayPanel) overlayPanel.scrollTop = 0;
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
    lockScroll();
    overlay.classList.add('is-open');
    /* let the browser's scrollable panel take focus before moving it to close */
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
    unlockScroll();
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

    /* swipe down on the sheet (at its top) closes it on touch screens */
    if (overlayPanel) {
      let swipeStartY = 0;
      let swipeStartX = 0;
      let swipeTracking = false;
      overlayPanel.addEventListener(
        'touchstart',
        (event) => {
          if (event.touches.length !== 1) return;
          swipeStartY = event.touches[0].clientY;
          swipeStartX = event.touches[0].clientX;
          swipeTracking = overlayPanel.scrollTop <= 0;
        },
        { passive: true }
      );
      overlayPanel.addEventListener(
        'touchmove',
        (event) => {
          if (!swipeTracking || event.touches.length !== 1) return;
          const dy = event.touches[0].clientY - swipeStartY;
          const dx = Math.abs(event.touches[0].clientX - swipeStartX);
          if (overlayPanel.scrollTop > 0 && dy < 0) swipeTracking = false;
          if (dy > 84 && dx < 70) {
            swipeTracking = false;
            closeOverlay();
          }
        },
        { passive: true }
      );
      overlayPanel.addEventListener('touchend', () => { swipeTracking = false; }, { passive: true });
    }

    if (hasModal) {
      overlay.addEventListener('close', afterClose);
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

  /* every entry card opens its own overlay entry (the intro card is read-only) */
  layer.querySelectorAll('[data-entry]').forEach((card) => {
    const key = card.dataset.entry;
    if (!entries.has(key)) return;
    card.addEventListener('click', (event) => {
      if (event.target.closest && event.target.closest('a[href]')) return;
      if (overlay && overlay.open) return;
      const trigger = (event.target.closest && event.target.closest('button')) || card;
      openOverlay(key, trigger);
    });
  });
})();

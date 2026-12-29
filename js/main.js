/* ==========================================================================
   elena yang — shared interactions
   - transparent header nav (active section, inspiration popover on mobile)
   - scroll progress + twilight sky gradient
   - pointer spotlight, deep links
   ========================================================================== */

(function () {
  'use strict';

  const root = document.documentElement;
  const header = document.querySelector('[data-header]');
  const sky = document.querySelector('.sky');
  const navLinks = [...document.querySelectorAll('[data-nav-link]')];
  const sections = [...document.querySelectorAll('[data-section]')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /* captured before the helix replaces the hash with the active section */
  const initialHash = window.location.hash;

  /* ------------------------------------------------------------------------
     Scroll: progress bar, active section, twilight sky gradient
     ------------------------------------------------------------------------ */

  let ticking = false;
  let lastActiveId = null;
  let viewportHeight = window.innerHeight || 1;
  let maxScroll = 1;
  let headerHeight = 64;
  let sectionTops = [];
  let lastProgressText = '';
  let lastDusk = '';
  let lastGlow = '';
  let lastScrolled = null;

  function measureScrollRange() {
    viewportHeight = window.innerHeight || 1;
    maxScroll = Math.max(1, document.documentElement.scrollHeight - viewportHeight);
    headerHeight = header?.offsetHeight || 64;
    if (!root.classList.contains('helix-mode')) {
      const scrollY = window.scrollY || 0;
      sectionTops = sections.map((el) => ({
        el,
        top: el.getBoundingClientRect().top + scrollY,
      }));
    }
  }

  function setActiveSection(id, announce) {
    navLinks.forEach((link) => {
      const isActive = link.getAttribute('href') === `#${id}`;
      link.classList.toggle('is-active', isActive);
      if (isActive) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });

    if (id !== lastActiveId) {
      lastActiveId = id;
      if (announce) {
        document.dispatchEvent(new CustomEvent('site:sectionchange', { detail: { id } }));
      }
    }
  }

  /* a section id can live on one element or be shared by a group of cards
     (e.g. every project card carries data-section="projects") */
  function resolveSectionTarget(id) {
    if (!id) return null;
    const byId = document.getElementById(id);
    if (byId) return byId;
    return sections.find((el) => el.dataset.section === id) || null;
  }

  function sectionKey(el) {
    return (el && (el.dataset.section || el.id)) || '';
  }

  function updateActiveSection() {
    if (!sections.length) return;
    /* In helix mode js/helix.js owns the active section and announces it. */
    if (root.classList.contains('helix-mode')) return;
    const offset = headerHeight + viewportHeight * 0.28;
    let active = sections[0];

    if (sectionTops.length !== sections.length) measureScrollRange();
    for (const entry of sectionTops) {
      if (entry.top <= offset) active = entry.el;
    }

    const atBottom = (window.scrollY || 0) >= maxScroll - 2;
    if (atBottom) active = sections[sections.length - 1];

    /* fallback mode has no shared WebGL tone: let the transparent nav ink
       follow whichever section is behind it */
    const activeKey = sectionKey(active);
    const toneEl = activeKey === 'projects' || activeKey === 'inspiration'
      ? sections.find((el) => el.dataset.section === activeKey)
      : active;
    root.dataset.tone = toneEl && toneEl.dataset.light === 'true' ? 'light' : 'dark';
    setActiveSection(activeKey, true);
  }

  /* helix.js announces section changes while the card ring is active */
  document.addEventListener('site:sectionchange', (event) => {
    const id = event.detail && event.detail.id;
    if (id) setActiveSection(id, false);
  });

  function updateScrollState() {
    ticking = false;

    const scrollTop = window.scrollY || 0;
    const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));
    const progressText = progress.toFixed(4);
    const progressChanged = progressText !== lastProgressText;
    lastProgressText = progressText;
    /* plain JS value for the fallback spiral; no document-wide CSS invalidation */
    window.elenaScrollProgress = progress;

    const scrolled = scrollTop > 12;
    if (header && scrolled !== lastScrolled) {
      header.classList.toggle('is-scrolled', scrolled);
      lastScrolled = scrolled;
    }

    if (!reduceMotion.matches && sky) {
      // night at the top -> mauve dusk through the middle -> coral glow at the end
      const dusk = Math.min(1, progress * 2.1).toFixed(3);
      const glowRaw = Math.min(1, Math.max(0, (progress - 0.16) / 0.84));
      const glow = (glowRaw * glowRaw * (3 - 2 * glowRaw)).toFixed(3);
      if (dusk !== lastDusk) {
        sky.style.setProperty('--sky-dusk', dusk);
        lastDusk = dusk;
      }
      if (glow !== lastGlow) {
        sky.style.setProperty('--sky-glow', glow);
        lastGlow = glow;
      }
    }

    updateActiveSection();
    if (progressChanged) {
      document.dispatchEvent(new CustomEvent('site:scroll', { detail: { progress } }));
    }
  }

  function requestScrollUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateScrollState);
  }

  function refreshScrollMetrics() {
    measureScrollRange();
    requestScrollUpdate();
  }

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', refreshScrollMetrics, { passive: true });
  window.addEventListener('load', refreshScrollMetrics, { once: true });
  document.addEventListener('site:helixready', refreshScrollMetrics);
  document.addEventListener('site:helixfallback', refreshScrollMetrics);
  document.fonts?.ready.then(refreshScrollMetrics);
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      measureScrollRange();
      requestScrollUpdate();
    }).observe(document.body);
  }
  reduceMotion.addEventListener?.('change', () => {
    if (reduceMotion.matches) {
      sky?.style.removeProperty('--sky-dusk');
      sky?.style.removeProperty('--sky-glow');
      lastDusk = '';
      lastGlow = '';
    }
    requestScrollUpdate();
  });

  measureScrollRange();
  updateScrollState();

  /* ------------------------------------------------------------------------
     Mobile inspiration popover: on the bottom-dock layout the "inspiration"
     link opens a small disclosure above the dock listing every inspo
     sub-section as a real anchor link (reads / movies / music). Closes on an
     outside tap, Escape, section changes or selecting a link.
     ------------------------------------------------------------------------ */

  const inspoPopover = document.getElementById('inspoPopover');
  const inspoLink = navLinks.find((link) => link.getAttribute('href') === '#inspiration') || null;
  const mobileNavQuery = window.matchMedia
    ? window.matchMedia('(max-width: 899.98px), (max-height: 520px) and (pointer: coarse)')
    : { matches: false };
  let inspoOpen = false;

  function inspoSectionList() {
    const inspo = window.siteContent && window.siteContent.inspiration;
    if (!inspo) return [];
    if (Array.isArray(inspo.sections)) return inspo.sections;
    if (Array.isArray(inspo.entries)) {
      return [{ id: 'inspo', title: inspo.title || 'inspirations', kicker: inspo.kicker, entries: inspo.entries }];
    }
    return [];
  }

  function buildInspoPopover() {
    if (!inspoPopover || !inspoLink) return;
    const sections = inspoSectionList();
    if (!sections.length) {
      inspoPopover.hidden = true;
      return;
    }

    inspoPopover.setAttribute('role', 'group');
    const title = document.createElement('p');
    title.className = 'inspo-popover__title';
    title.id = 'inspoPopoverTitle';
    title.textContent = 'inspiration';

    const list = document.createElement('ul');
    list.className = 'inspo-popover__list';

    /* the landing intro card is always the first item in the Inspo menu */
    const intro = window.siteContent && window.siteContent.inspirationIntro;
    if (intro) {
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'inspo-popover__link';
      link.href = '#inspo-intro';
      link.dataset.inspoLink = 'inspo-intro';
      const label = document.createElement('span');
      label.textContent = intro.title || 'inspiration';
      link.append(label);
      item.append(link);
      list.append(item);
    }

    sections.forEach((section) => {
      const cardId = `inspo-${section.id}`;
      const item = document.createElement('li');
      const link = document.createElement('a');
      link.className = 'inspo-popover__link';
      link.href = `#${cardId}`;
      link.dataset.inspoLink = cardId;

      const label = document.createElement('span');
      label.textContent = section.title || section.id || 'inspiration';
      link.append(label);

      const count = Array.isArray(section.entries) ? section.entries.length : 0;
      if (count) {
        const meta = document.createElement('span');
        meta.className = 'inspo-popover__count';
        meta.textContent = `${count} picks`;
        link.append(meta);
      }
      item.append(link);
      list.append(item);
    });

    inspoPopover.replaceChildren(title, list);
    inspoPopover.setAttribute('aria-labelledby', title.id);
  }

  function syncInspoCurrent() {
    if (!inspoPopover) return;
    let activeCard = '';
    try {
      activeCard = (window.elenaHelix && window.elenaHelix.getState && window.elenaHelix.getState().activeCard) || '';
    } catch (error) {
      activeCard = '';
    }
    inspoPopover.querySelectorAll('[data-inspo-link]').forEach((link) => {
      if (activeCard && link.dataset.inspoLink === activeCard) {
        link.setAttribute('aria-current', 'location');
      } else {
        link.removeAttribute('aria-current');
      }
    });
  }

  function setInspoOpen(open, restoreFocus) {
    if (!inspoPopover || !inspoLink) return;
    const next = Boolean(open) && mobileNavQuery.matches;
    if (next && !inspoPopover.childElementCount) buildInspoPopover();
    inspoOpen = next;
    if (next) syncInspoCurrent();
    inspoPopover.hidden = !next;
    inspoLink.setAttribute('aria-expanded', String(next));
    inspoLink.classList.toggle('is-popover-open', next);
    if (!next && restoreFocus) {
      try {
        inspoLink.focus({ preventScroll: true });
      } catch (error) {
        /* ignore focus errors */
      }
    }
  }

  function syncInspoMode() {
    if (!inspoLink) return;
    if (mobileNavQuery.matches) {
      /* disclosure pattern: aria-expanded + aria-controls, no menu role */
      inspoLink.removeAttribute('aria-haspopup');
      inspoLink.setAttribute('aria-controls', 'inspoPopover');
      inspoLink.setAttribute('aria-expanded', String(inspoOpen));
    } else {
      setInspoOpen(false);
      inspoLink.removeAttribute('aria-haspopup');
      inspoLink.removeAttribute('aria-controls');
      inspoLink.removeAttribute('aria-expanded');
      inspoLink.classList.remove('is-popover-open');
    }
  }

  if (inspoPopover && inspoLink) {
    buildInspoPopover();
    syncInspoMode();

    inspoLink.addEventListener('click', (event) => {
      if (!mobileNavQuery.matches) return;
      event.preventDefault();
      event.stopPropagation();
      setInspoOpen(!inspoOpen);
    });

    inspoPopover.addEventListener('click', (event) => {
      const link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
      if (link) setInspoOpen(false);
    });

    document.addEventListener('pointerdown', (event) => {
      if (!inspoOpen) return;
      const target = event.target;
      if (inspoPopover.contains(target) || inspoLink.contains(target)) return;
      setInspoOpen(false);
    });

    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && inspoOpen) {
        event.preventDefault();
        setInspoOpen(false, true);
      }
    });

    mobileNavQuery.addEventListener?.('change', syncInspoMode);
    document.addEventListener('site:sectionchange', () => {
      syncInspoCurrent();
      if (inspoOpen) setInspoOpen(false);
    });
  }

  /* ------------------------------------------------------------------------
     Initial deep links: fonts can shift the page after the browser's first
     fragment scroll. Re-align once fonts + page load are settled, unless the
     visitor has already started moving around.
     ------------------------------------------------------------------------ */

  function initDeepLink() {
    if (!initialHash || initialHash.length < 2 || !root.classList.contains('has-initial-hash')) return;

    let initialId = initialHash.slice(1);
    try {
      initialId = decodeURIComponent(initialId);
    } catch (error) {
      /* keep raw fragment if it is not valid percent-encoding */
    }

    let cancelled = false;
    let aligned = false;

    const cancel = () => {
      cancelled = true;
      root.classList.remove('has-initial-hash');
    };

    ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((type) => {
      window.addEventListener(type, cancel, { passive: true, once: true });
    });

    const align = () => {
      if (aligned) return;
      if (cancelled) {
        root.classList.remove('has-initial-hash');
        return;
      }

      /* the 3D helix takes over deep links once its first frame is up; until
         then (or if it falls back) leave the page alone so we never scroll
         the fixed stage into a random position */
      const helixTakingOver =
        root.classList.contains('helix-mode') ||
        root.classList.contains('helix-pending') ||
        root.dataset.helix === 'ready';
      if (helixTakingOver && !window.elenaHelix?.ready) return;

      aligned = true;
      const target = resolveSectionTarget(initialId);
      if (root.classList.contains('helix-mode') && window.elenaHelix?.goToSection?.(initialId, { instant: true })) {
        /* helix.js handles the pinned card-ring scroll position */
      } else if (target) {
        target.scrollIntoView({ block: 'start' });
      }
      root.classList.remove('has-initial-hash');
      updateScrollState();
    };

    const schedule = () => window.requestAnimationFrame(align);

    /* resume once the helix either draws its first frame or gives up */
    document.addEventListener('site:helixready', align);
    document.addEventListener('site:helixfallback', align);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedule);
    }
    if (document.readyState === 'complete') {
      schedule();
    } else {
      window.addEventListener('load', schedule, { once: true });
    }
    window.setTimeout(schedule, 2500);
  }

  initDeepLink();

  /* ------------------------------------------------------------------------
     Keep hash navigation tidy when clicking the current section
     ------------------------------------------------------------------------ */

  /* delegated so links added after this script (SVG spiral notes, generated
     cards, overlay links) are handled too */
  document.addEventListener('click', (event) => {
    const link = event.target.closest ? event.target.closest('a[href^="#"]') : null;
    if (!link) return;
    const hash = link.getAttribute('href');
    if (!hash || hash === '#') return;
    const id = decodeURIComponent(hash.slice(1));

    /* in helix mode, section links drive the pinned stage instead of native
       fragment scrolling to an absolutely positioned card */
    if (root.classList.contains('helix-mode') && id) {
      if (window.elenaHelix?.goToSection?.(id)) {
        event.preventDefault();
        return;
      }
    }

    const target = resolveSectionTarget(id);
    if (!target) return;

    /* a grouped section (#projects = several cards) has no element of its own:
       scroll to the first card in the group instead of letting the browser
       ignore the fragment */
    if (document.getElementById(id) !== target) {
      event.preventDefault();
      target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
      if (history.replaceState) {
        try {
          history.replaceState(null, '', hash);
        } catch (error) {
          /* ignore history restrictions */
        }
      }
      return;
    }

    if (history.replaceState && location.hash === hash) {
      history.replaceState(null, '', hash);
    }
  });

  /* ------------------------------------------------------------------------
     Pointer spotlight: a soft glow trails a hovering mouse / trackpad.
     Compositor-only transform, no work on touch, reduced motion or while idle.
     ------------------------------------------------------------------------ */

  const spotlight = document.getElementById('spotlight');
  const finePointer = window.matchMedia
    ? window.matchMedia('(hover: hover) and (pointer: fine)')
    : { matches: false };

  if (spotlight) {
    const spot = { x: 0, y: 0, tx: 0, ty: 0, raf: 0, started: false };
    let spotRunning = false;

    const spotEnabled = () => finePointer.matches && !reduceMotion.matches;

    const placeSpotlight = () => {
      spotlight.style.transform =
        `translate3d(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px, 0) translate(-50%, -50%)`;
    };

    const stepSpotlight = () => {
      const dx = spot.tx - spot.x;
      const dy = spot.ty - spot.y;
      spot.x += dx * 0.16;
      spot.y += dy * 0.16;

      if (Math.abs(dx) + Math.abs(dy) < 0.35) {
        spot.x = spot.tx;
        spot.y = spot.ty;
        spotRunning = false;
        spot.raf = 0;
      } else {
        spot.raf = window.requestAnimationFrame(stepSpotlight);
      }
      placeSpotlight();
    };

    const moveSpotlight = (event) => {
      if (!spotEnabled() || (event.pointerType && event.pointerType !== 'mouse')) return;
      spot.tx = event.clientX;
      spot.ty = event.clientY;
      if (!spot.started) {
        spot.started = true;
        spot.x = spot.tx;
        spot.y = spot.ty;
      }
      spotlight.classList.add('is-on');
      if (!spotRunning) {
        spotRunning = true;
        placeSpotlight();
        spot.raf = window.requestAnimationFrame(stepSpotlight);
      }
    };

    const hideSpotlight = () => {
      spotlight.classList.remove('is-on');
    };

    const syncSpotlight = () => {
      if (spotEnabled()) return;
      if (spot.raf) window.cancelAnimationFrame(spot.raf);
      spot.raf = 0;
      spotRunning = false;
      spot.started = false;
      hideSpotlight();
    };

    window.addEventListener('pointermove', moveSpotlight, { passive: true });
    window.addEventListener('pointerdown', moveSpotlight, { passive: true });
    document.addEventListener('mouseout', (event) => {
      if (!event.relatedTarget) hideSpotlight();
    });
    window.addEventListener('blur', hideSpotlight);
    finePointer.addEventListener?.('change', syncSpotlight);
    reduceMotion.addEventListener?.('change', syncSpotlight);
    syncSpotlight();
  }
})();

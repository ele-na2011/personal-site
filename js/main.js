/* ==========================================================================
   elena yang — shared interactions
   - mobile navigation + active section
   - theme toggle (dark / light)
   - scroll progress + twilight sky gradient
   ========================================================================== */

(function () {
  'use strict';

  const root = document.documentElement;
  const header = document.querySelector('[data-header]');
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('primary-menu');
  const themeToggle = document.getElementById('themeToggle');
  const themeMeta = document.querySelector('meta[name="theme-color"]');
  const navLinks = [...document.querySelectorAll('[data-nav-link]')];
  const sections = [...document.querySelectorAll('[data-section]')];
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  /* captured before the helix replaces the hash with the active section */
  const initialHash = window.location.hash;

  /* ------------------------------------------------------------------------
     Mobile navigation
     ------------------------------------------------------------------------ */

  const setNavOpen = (open) => {
    if (!header || !navToggle) return;
    header.classList.toggle('nav-open', open);
    document.body.classList.toggle('nav-open', open);
    navToggle.setAttribute('aria-expanded', String(open));
    navToggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
  };

  navToggle?.addEventListener('click', () => {
    setNavOpen(!header.classList.contains('nav-open'));
  });

  navMenu?.addEventListener('click', (event) => {
    if (event.target.closest('a')) setNavOpen(false);
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && header?.classList.contains('nav-open')) {
      setNavOpen(false);
      navToggle?.focus();
    }
  });

  document.addEventListener('click', (event) => {
    if (!header?.classList.contains('nav-open')) return;
    if (event.target.closest('.site-header')) return;
    setNavOpen(false);
  });

  window.addEventListener('resize', () => {
    if (window.innerWidth > 860 && header?.classList.contains('nav-open')) {
      setNavOpen(false);
    }
  });

  /* ------------------------------------------------------------------------
     Theme toggle
     ------------------------------------------------------------------------ */

  function syncThemeControls() {
    const isLight = root.dataset.theme === 'light';
    if (themeToggle) {
      const label = isLight ? 'Switch to dark mode' : 'Switch to light mode';
      themeToggle.setAttribute('aria-label', label);
      themeToggle.setAttribute('title', label);
    }
    if (themeMeta) themeMeta.setAttribute('content', isLight ? '#F7D5D0' : '#2B1E33');
  }

  themeToggle?.addEventListener('click', () => {
    const next = root.dataset.theme === 'light' ? 'dark' : 'light';
    if (next === 'light') {
      root.dataset.theme = 'light';
    } else {
      root.dataset.theme = 'dark';
    }
    try {
      window.localStorage.setItem('elena-theme', next);
    } catch (error) {
      /* storage can be unavailable in private contexts */
    }
    syncThemeControls();
  });

  syncThemeControls();

  /* ------------------------------------------------------------------------
     Scroll: progress bar, active section, twilight sky gradient
     ------------------------------------------------------------------------ */

  let ticking = false;
  let lastActiveId = null;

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
    const offset = (header?.offsetHeight || 64) + window.innerHeight * 0.28;
    let active = sections[0];

    for (const section of sections) {
      if (section.getBoundingClientRect().top <= offset) active = section;
    }

    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    if (atBottom) active = sections[sections.length - 1];

    setActiveSection(sectionKey(active), true);
  }

  /* helix.js announces section changes while the card ring is active */
  document.addEventListener('site:sectionchange', (event) => {
    const id = event.detail && event.detail.id;
    if (id) setActiveSection(id, false);
  });

  function updateScrollState() {
    ticking = false;

    const doc = document.documentElement;
    const scrollTop = window.scrollY || doc.scrollTop || 0;
    const maxScroll = Math.max(1, doc.scrollHeight - window.innerHeight);
    const progress = Math.min(1, Math.max(0, scrollTop / maxScroll));

    root.style.setProperty('--read-progress', progress.toFixed(4));
    if (header) header.classList.toggle('is-scrolled', scrollTop > 12);

    if (!reduceMotion.matches) {
      // night at the top -> mauve dusk through the middle -> coral glow at the end
      const dusk = Math.min(1, progress * 2.1);
      const glow = Math.min(1, Math.max(0, (progress - 0.16) / 0.84));
      root.style.setProperty('--sky-dusk', dusk.toFixed(3));
      root.style.setProperty('--sky-glow', (glow * glow * (3 - 2 * glow)).toFixed(3));
    }

    updateActiveSection();
    document.dispatchEvent(new CustomEvent('site:scroll', { detail: { progress } }));
  }

  function requestScrollUpdate() {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(updateScrollState);
  }

  window.addEventListener('scroll', requestScrollUpdate, { passive: true });
  window.addEventListener('resize', requestScrollUpdate);
  reduceMotion.addEventListener?.('change', () => {
    if (reduceMotion.matches) {
      root.style.removeProperty('--sky-dusk');
      root.style.removeProperty('--sky-glow');
    }
    requestScrollUpdate();
  });

  updateScrollState();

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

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

  function updateActiveSection() {
    if (!sections.length) return;
    const offset = (header?.offsetHeight || 72) + window.innerHeight * 0.28;
    let active = sections[0];

    for (const section of sections) {
      if (section.getBoundingClientRect().top <= offset) active = section;
    }

    const atBottom = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    if (atBottom) active = sections[sections.length - 1];

    const id = active.id;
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
      document.dispatchEvent(new CustomEvent('site:sectionchange', { detail: { id } }));
    }
  }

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
    if (!location.hash || location.hash.length < 2 || !root.classList.contains('has-initial-hash')) return;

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
      aligned = true;
      const target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
      if (target) {
        target.scrollIntoView({ block: 'start' });
      }
      root.classList.remove('has-initial-hash');
      updateScrollState();
    };

    const schedule = () => window.requestAnimationFrame(align);

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(schedule);
    }
    if (document.readyState === 'complete') {
      schedule();
    } else {
      window.addEventListener('load', schedule, { once: true });
    }
    window.setTimeout(align, 2500);
  }

  initDeepLink();

  /* ------------------------------------------------------------------------
     About — community roles carousel
     ------------------------------------------------------------------------ */

  document.querySelectorAll('[data-carousel]').forEach((carousel) => {
    const slides = [...carousel.querySelectorAll('[data-slide]')];
    const previousButton = carousel.querySelector('[data-previous]');
    const nextButton = carousel.querySelector('[data-next]');
    const status = carousel.querySelector('[data-status]');
    if (!slides.length || !previousButton || !nextButton || !status) return;

    let activeIndex = slides.findIndex((slide) => slide.classList.contains('is-active'));
    if (activeIndex < 0) activeIndex = 0;

    const showSlide = (index) => {
      activeIndex = (index + slides.length) % slides.length;
      slides.forEach((slide, slideIndex) => {
        const isActive = slideIndex === activeIndex;
        slide.classList.toggle('is-active', isActive);
        slide.setAttribute('aria-hidden', String(!isActive));
        slide.toggleAttribute('inert', !isActive);
      });
      status.textContent = `${activeIndex + 1} / ${slides.length}`;
    };

    previousButton.addEventListener('click', () => showSlide(activeIndex - 1));
    nextButton.addEventListener('click', () => showSlide(activeIndex + 1));
    showSlide(activeIndex);
  });

  /* ------------------------------------------------------------------------
     Keep hash navigation tidy when clicking the current section
     ------------------------------------------------------------------------ */

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', () => {
      const hash = link.getAttribute('href');
      if (!hash || hash === '#') return;
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (!target) return;
      if (history.replaceState) {
        // Native anchor scrolling handles the movement; update the hash for
        // browsers that do not push it for same-page targets.
        if (location.hash === hash) {
          history.replaceState(null, '', hash);
        }
      }
    });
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

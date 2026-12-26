/* ==========================================================================
   elena yang — project accordion
   Native <details name="projects"> handles most of this; the listener keeps
   one card open at a time in browsers without named-details support.
   ========================================================================== */

(function () {
  'use strict';

  const cards = [...document.querySelectorAll('[data-project]')];
  if (!cards.length) return;

  cards.forEach((card) => {
    card.addEventListener('toggle', () => {
      if (!card.open) return;
      cards.forEach((other) => {
        if (other !== card && other.open) other.open = false;
      });
    });
  });
})();

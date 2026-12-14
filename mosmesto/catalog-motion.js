(function () {
  "use strict";

  const seen = new Set();
  const waiting = new Map();
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
  const motionOff = () => reduced.matches || document.documentElement.dataset.msMotion === "off";
  let observer;

  function forget(card) {
    observer.unobserve(card);
    waiting.delete(card);
    card.classList.remove("ms-card-pending");
  }

  function scan(list) {
    if (!list || !("IntersectionObserver" in window)) return;
    if (!observer) observer = new IntersectionObserver(entries => {
      entries.forEach(entry => {
        if (!entry.isIntersecting || entry.intersectionRatio < .18) return;
        const card = entry.target;
        const id = waiting.get(card);
        if (!id) return;
        if (card.isConnected) {
          seen.add(id);
          if (!motionOff()) card.classList.add("ms-card-entering");
        }
        forget(card);
      });
    }, {rootMargin:"0px 0px -28px 0px", threshold:.18});

    waiting.forEach((_, card) => {
      if (!card.isConnected || motionOff()) forget(card);
    });
    if (motionOff() || !list.getClientRects().length) return;

    list.querySelectorAll(".listing[data-id], .ms-b2b-venue[data-business-id]").forEach(card => {
      const id = list.id + ":" + (card.dataset.id || card.dataset.businessId);
      if (seen.has(id) || waiting.has(card)) return;
      card.classList.add("ms-card-pending");
      waiting.set(card, id);
      observer.observe(card);
    });
  }

  window.MosCatalogMotion = {scan};
})();

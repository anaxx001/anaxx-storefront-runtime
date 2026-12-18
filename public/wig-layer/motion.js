/*
 * ANAXX Wig Growth touch-motion layer (behaviour half).
 *
 * No dependency, no build step, no library. It only ever adds or removes
 * classes and inline transition delays; it never touches markup, text, sizes or
 * the template's own scripts. If it throws, the page is exactly the template.
 *
 * Contract with the serve route (src/wig/serve.ts): the route puts .anaxx-m on
 * <html> and loads this file with defer. Nothing below runs unless that class
 * is present, so one deleted <link>/<script> pair removes the layer.
 */
(function () {
  var root = document.documentElement;
  if (!root || !root.classList.contains("anaxx-m")) return;

  /* 8. Reduced motion: stop here. No class is added, nothing is hidden, no
     observer is registered, so every element keeps its resting transform and
     opacity and the page is fully static. */
  try {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  } catch (err) {
    return;
  }
  if (!("IntersectionObserver" in window)) return;

  /* 1 + 2. Tap targets. Transform only, so a press cannot move layout. */
  var TAP =
    ".p-card,.c-tile,.btn,.icon-btn,.cart-btn,.qty button,.mobile-dock a," +
    ".site-header__menu,.site-header__actions a,.wa-float,.pdp__add,.cart-btn";

  function markTap(scope) {
    var nodes = scope.querySelectorAll(TAP);
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.add("anaxx-tap");
  }

  /* touchstart/touchend rather than :active alone: iOS Safari does not apply
     :active reliably to a non-link element while the page is scrolling. */
  document.addEventListener(
    "touchstart",
    function (e) {
      var el = e.target && e.target.closest ? e.target.closest(".anaxx-tap") : null;
      if (el) el.classList.add("anaxx-press");
    },
    { passive: true }
  );
  function release(e) {
    var el = e.target && e.target.closest ? e.target.closest(".anaxx-press") : null;
    if (el) el.classList.remove("anaxx-press");
  }
  document.addEventListener("touchend", release, { passive: true });
  document.addEventListener("touchcancel", release, { passive: true });

  /* 4. Cards and tiles, staggered by index, capped at 300ms. */
  var CARD = ".p-card,.c-tile";
  var IMG = ".p-card__media img,.c-tile img,.hero__media img";
  var cardIO = new IntersectionObserver(
    function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var en = entries[i];
        if (!en.isIntersecting) continue;
        cardIO.unobserve(en.target);
        reveal(en.target);
      }
    },
    { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
  );

  var imgIO = new IntersectionObserver(
    function (entries) {
      for (var i = 0; i < entries.length; i++) {
        var en = entries[i];
        if (!en.isIntersecting) continue;
        imgIO.unobserve(en.target);
        en.target.classList.add("anaxx-img-in");
      }
    },
    { rootMargin: "0px 0px -5% 0px", threshold: 0.05 }
  );

  function reveal(el) {
    var idx = parseInt(el.getAttribute("data-anaxx-i") || "0", 10) || 0;
    el.style.transitionDelay = Math.min(idx * 40, 300) + "ms";
    el.classList.add("anaxx-in");
    /* clear the delay so a later interaction on the same node is instant */
    window.setTimeout(function () {
      el.style.transitionDelay = "";
    }, 700);
  }

  function sweep() {
    markTap(document);

    var cards = document.querySelectorAll(CARD);
    var n = 0;
    for (var i = 0; i < cards.length; i++) {
      var el = cards[i];
      if (el.classList.contains("anaxx-r")) continue;
      el.classList.add("anaxx-r");
      el.setAttribute("data-anaxx-i", String(n % 8));
      n++;
      cardIO.observe(el);
    }

    var imgs = document.querySelectorAll(IMG);
    for (var j = 0; j < imgs.length; j++) {
      if (imgs[j].classList.contains("anaxx-img-in")) continue;
      imgIO.observe(imgs[j]);
    }
  }

  /* 5. Hero, once per rendered element, in order: eyebrow, headline, support,
     CTAs. Growth swaps its mobile and desktop hero components at 760px, so a
     single page-level boolean would leave the remounted mobile hero unmarked. */
  var heroNode = null;
  function hero() {
    var current = document.querySelector(".hero,.growth-desktop-hero");
    if (!current || current === heroNode) return;
    heroNode = current;
    var parts = [
      ".hero__eyebrow",
      ".hero__line, .hero__title",
      ".hero__support",
      ".hero__ctas",
    ];
    for (var i = 0; i < parts.length; i++) {
      var nodes = current.querySelectorAll(parts[i]);
      for (var j = 0; j < nodes.length; j++) {
        var el = nodes[j];
        if (el.classList.contains("anaxx-h")) continue;
        el.classList.add("anaxx-h");
        el.style.transitionDelay = i * 70 + "ms";
        el.classList.add("anaxx-in");
      }
    }
  }

  /* 6. Header: 40px, transitioned, never snapped. */
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (!header) return;
    if (window.scrollY > 40) header.classList.add("anaxx-scrolled");
    else header.classList.remove("anaxx-scrolled");
  }
  var ticking = false;
  window.addEventListener(
    "scroll",
    function () {
      if (ticking) return;
      ticking = true;
      window.requestAnimationFrame(function () {
        ticking = false;
        onScroll();
      });
    },
    { passive: true }
  );

  /* The template routes in memory, so new cards arrive without a load. Re-scan
     on mutation rather than on scroll, so nothing runs per frame. */
  var pending = 0;
  var mo = new MutationObserver(function () {
    if (pending) return;
    pending = window.setTimeout(function () {
      pending = 0;
      header = document.querySelector(".site-header") || header;
      sweep();
      hero();
      onScroll();
    }, 120);
  });

  function start() {
    sweep();
    hero();
    onScroll();
    var rootEl = document.getElementById("root");
    if (rootEl) mo.observe(rootEl, { childList: true, subtree: true });
    else mo.observe(document.body, { childList: true, subtree: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();

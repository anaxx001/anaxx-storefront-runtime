/* ANAXX skincare Growth motion layer — Wig Growth interaction parity. */
(function () {
  "use strict";
  var root = document.documentElement;
  if (!root) return;
  root.classList.add("ax-skin-motion");

  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  catch (_) { reduced = true; }
  if (reduced || !("IntersectionObserver" in window)) return;

  var TAP = ".btn,.navbtn,.cart-trigger,.wa-float,.mobile-tabbar__item," +
    ".quickview__close,.product-card,.category-card,.collection-card,.value-card," +
    ".hamburger,[data-cart-trigger],button[aria-label]";
  function markTap(scope) {
    if (!scope || !scope.querySelectorAll) return;
    var nodes = scope.querySelectorAll(TAP);
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.add("ax-skin-tap");
  }
  var pressed = null;
  document.addEventListener("pointerdown", function (event) {
    var el = event.target && event.target.closest ? event.target.closest(".ax-skin-tap") : null;
    if (pressed) pressed.classList.remove("ax-skin-pressed");
    pressed = el && event.pointerType !== "mouse" ? el : null;
    if (pressed) pressed.classList.add("ax-skin-pressed");
  }, { passive: true });
  function release() {
    if (pressed) pressed.classList.remove("ax-skin-pressed");
    pressed = null;
  }
  document.addEventListener("pointerup", release, { passive: true });
  document.addEventListener("pointercancel", release, { passive: true });
  document.addEventListener("touchend", release, { passive: true });
  document.addEventListener("touchcancel", release, { passive: true });

  var revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("ax-skin-in");
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -7% 0px", threshold: 0.06 });

  var imageObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("ax-skin-image-in");
      imageObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -5% 0px", threshold: 0.05 });

  function observeReveal(el, delay) {
    if (el.classList.contains("ax-skin-reveal")) return;
    el.classList.add("ax-skin-reveal");
    el.style.transitionDelay = delay + "ms";
    revealObserver.observe(el);
    window.setTimeout(function () { el.style.transitionDelay = ""; }, 850);
  }

  var heroNode = null;
  function prepareHero() {
    var hero = document.querySelector(".hero");
    if (!hero || hero === heroNode) return;
    heroNode = hero;
    var parts = [
      ".hero__eyebrow",
      ".hero__heading,.hero__title",
      ".hero__subtext,.hero__support",
      ".hero__actions,.hero__ctas",
      ".hero__note,.hero__floating",
      ".hero__media-frame,.hero__media-img"
    ];
    parts.forEach(function (selector, index) {
      hero.querySelectorAll(selector).forEach(function (el) {
        var isMedia = index === 5;
        el.classList.add(isMedia ? "ax-skin-hero-media" : "ax-skin-hero");
        el.style.transitionDelay = (isMedia ? 180 : index * 105) + "ms";
        window.requestAnimationFrame(function () {
          window.requestAnimationFrame(function () { el.classList.add("ax-skin-in"); });
        });
      });
    });
  }

  function prepare(scope) {
    if (!scope || !scope.querySelectorAll) return;
    markTap(scope);
    var cards = scope.querySelectorAll(".product-card,.category-card,.collection-card,.value-card");
    var index = 0;
    for (var i = 0; i < cards.length; i++) {
      var card = cards[i];
      if (card.classList.contains("ax-skin-reveal")) continue;
      observeReveal(card, Math.min((index % 7) * 55, 330));
      index++;
    }
    var reveals = scope.querySelectorAll(".reveal:not(.is-visible)");
    for (var j = 0; j < reveals.length; j++) {
      var el = reveals[j];
      if (el.classList.contains("ax-skin-reveal")) continue;
      observeReveal(el, Math.min((j % 5) * 45, 180));
    }
    var imgs = scope.querySelectorAll(".product-card img,.category-card__img,.collection-card__img");
    for (var k = 0; k < imgs.length; k++) {
      var img = imgs[k];
      if (img.classList.contains("ax-skin-image-in")) continue;
      img.style.transform = "scale(1.025)";
      imageObserver.observe(img);
    }
  }


  /* The skincare drawer must behave as a modal surface, not sit underneath
     the fixed mobile dock or allow the page behind it to scroll. */
  function syncMobileMenu() {
    var menu = document.querySelector(".mobile-nav");
    var overlay = document.querySelector(".nav-overlay");
    if (!menu) return;
    var open = menu.classList.contains("is-open");
    root.classList.toggle("ax-skin-menu-open", open);
    menu.setAttribute("role", "dialog");
    menu.setAttribute("aria-modal", open ? "true" : "false");
    if (overlay) overlay.setAttribute("aria-hidden", open ? "false" : "true");
  }
  document.addEventListener("click", function (event) {
    var target = event.target;
    if (!target || !target.closest) return;
    if (target.closest(".hamburger,.nav-overlay,.mobile-nav a")) {
      window.requestAnimationFrame(syncMobileMenu);
    }
  }, true);
  var menuNode = document.querySelector(".mobile-nav");
  if (menuNode && "MutationObserver" in window) {
    new MutationObserver(syncMobileMenu).observe(menuNode, { attributes: true, attributeFilter: ["class"] });
  }
  syncMobileMenu();

  var header = null;
  function updateHeader() {
    if (!header || !header.isConnected) header = document.querySelector(".site-header,.head");
    if (header) header.classList.toggle("ax-skin-scrolled", window.scrollY > 32);
  }
  var ticking = false;
  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () { ticking = false; updateHeader(); });
  }, { passive: true });

  function start() {
    prepare(document);
    prepareHero();
    updateHeader();
    var app = document.getElementById("root") || document.body;
    if (!app || !("MutationObserver" in window)) return;
    var pending = false;
    var observer = new MutationObserver(function (records) {
      var added = records.some(function (record) { return record.addedNodes && record.addedNodes.length; });
      if (!added || pending) return;
      pending = true;
      window.requestAnimationFrame(function () {
        pending = false;
        prepare(app);
        prepareHero();
        updateHeader();
      });
    });
    observer.observe(app, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", start, { once: true });
  else start();
})();
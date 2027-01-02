/* ANAXX skincare Growth interaction layer. */
(function () {
  var root = document.documentElement;
  if (!root) return;
  root.classList.add("ax-skin-motion");

  var reduced = false;
  try { reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches; }
  catch (_) { reduced = true; }
  if (reduced) return;

  var TAP = ".btn,.navbtn,.cart-trigger,.wa-float,.mobile-tabbar__item," +
    ".quickview__close,.product-card,.category-card,.collection-card,.value-card," +
    ".hamburger,[data-cart-trigger]";
  function markTap(scope) {
    if (!scope || !scope.querySelectorAll) return;
    var nodes = scope.querySelectorAll(TAP);
    for (var i = 0; i < nodes.length; i++) nodes[i].classList.add("ax-skin-tap");
  }
  function closestTap(target) {
    return target && target.closest ? target.closest(".ax-skin-tap") : null;
  }
  var pressed = null;
  document.addEventListener("pointerdown", function (event) {
    var el = closestTap(event.target);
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

  if (!("IntersectionObserver" in window)) {
    var all = document.querySelectorAll(".reveal");
    for (var i = 0; i < all.length; i++) all[i].classList.add("is-visible");
    return;
  }

  var revealObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("is-visible");
      entry.target.classList.add("ax-skin-in");
      revealObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -7% 0px", threshold: 0.06 });

  var cardObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (!entry.isIntersecting) return;
      entry.target.classList.add("ax-skin-in");
      cardObserver.unobserve(entry.target);
    });
  }, { rootMargin: "0px 0px -6% 0px", threshold: 0.05 });

  function prepare(scope) {
    if (!scope || !scope.querySelectorAll) return;
    markTap(scope);
    var reveals = scope.querySelectorAll(".reveal");
    for (var i = 0; i < reveals.length; i++) {
      var el = reveals[i];
      if (el.classList.contains("is-visible")) continue;
      if (el.getBoundingClientRect().top < window.innerHeight - 24) {
        el.classList.add("is-visible");
      } else {
        revealObserver.observe(el);
      }
    }
    var cards = scope.querySelectorAll(".product-card,.category-card,.collection-card,.value-card");
    for (var j = 0; j < cards.length; j++) {
      var card = cards[j];
      if (card.classList.contains("ax-skin-reveal")) continue;
      card.classList.add("ax-skin-reveal");
      if (card.getBoundingClientRect().top < window.innerHeight - 24) {
        card.classList.add("ax-skin-in");
      } else {
        cardObserver.observe(card);
      }
    }
  }

  var header = document.querySelector(".site-header,.head");
  var ticking = false;
  function updateHeader() {
    if (!header) header = document.querySelector(".site-header,.head");
    if (header) header.classList.toggle("ax-skin-scrolled", window.scrollY > 24);
  }
  window.addEventListener("scroll", function () {
    if (ticking) return;
    ticking = true;
    window.requestAnimationFrame(function () {
      ticking = false;
      updateHeader();
    });
  }, { passive: true });

  function start() {
    prepare(document);
    updateHeader();
    var app = document.getElementById("root") || document.body;
    if (!app || !("MutationObserver" in window)) return;
    var pending = false;
    var observer = new MutationObserver(function (records) {
      var added = false;
      for (var i = 0; i < records.length; i++) {
        if (records[i].addedNodes && records[i].addedNodes.length) { added = true; break; }
      }
      if (!added || pending) return;
      pending = true;
      window.requestAnimationFrame(function () {
        pending = false;
        header = document.querySelector(".site-header,.head") || header;
        prepare(app);
        updateHeader();
      });
    });
    observer.observe(app, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();

(function () {
  "use strict";
  var root = document.documentElement;
  var slug = root.getAttribute("data-anaxx-store") || "";
  if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)) return;
  var preview = new URLSearchParams(window.location.search).get("preview") === "1";
  var endpoint = root.getAttribute("data-anaxx-reviews-url") || ("/__anaxx/reviews/" + encodeURIComponent(slug) + ".json");
  endpoint += (endpoint.indexOf("?") === -1 ? "?" : "&") + (preview ? "preview=1" : "");
  if (!preview) endpoint = endpoint.replace(/[?&]$/, "");

  function makeStar(rated) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    svg.classList.add("ax-review__star");
    if (rated) svg.classList.add("is-rated");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", "M12 2.35 14.96 8.34 21.57 9.3 16.78 13.97 17.91 20.58 12 17.47 6.09 20.58 7.22 13.97 2.43 9.3 9.04 8.34 12 2.35Z");
    svg.appendChild(path);
    return svg;
  }

  function buildSection(rows) {
    var section = document.createElement("section");
    section.className = "ax-reviews";
    section.setAttribute("aria-labelledby", "ax-reviews-title");
    var container = document.createElement("div");
    container.className = "ax-reviews__inner";
    var head = document.createElement("div");
    head.className = "ax-reviews__head";
    var eyebrow = document.createElement("p");
    eyebrow.className = "ax-reviews__eyebrow";
    eyebrow.textContent = "Customer words";
    var title = document.createElement("h2");
    title.id = "ax-reviews-title";
    title.textContent = "Loved by customers";
    var note = document.createElement("p");
    note.className = "ax-reviews__note";
    note.textContent = "Shared with permission.";
    head.append(eyebrow, title, note);
    var grid = document.createElement("div");
    grid.className = "ax-reviews__grid";

    rows.forEach(function (row) {
      if (!row || typeof row.customer_name !== "string" || typeof row.quote !== "string") return;
      var card = document.createElement("article");
      card.className = "ax-review";
      var identity = document.createElement("div");
      identity.className = "ax-review__identity";
      if (typeof row.photo_url === "string" && /^https:\/\//i.test(row.photo_url)) {
        var photo = document.createElement("img");
        photo.className = "ax-review__photo";
        photo.src = row.photo_url;
        photo.alt = "";
        photo.loading = "lazy";
        photo.decoding = "async";
        identity.appendChild(photo);
      }
      var meta = document.createElement("div");
      var name = document.createElement("h3");
      name.className = "ax-review__name";
      name.textContent = row.customer_name.slice(0, 120);
      meta.appendChild(name);
      if (typeof row.review_date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(row.review_date)) {
        var date = document.createElement("time");
        date.className = "ax-review__date";
        date.dateTime = row.review_date;
        var parsed = new Date(row.review_date + "T00:00:00");
        date.textContent = Number.isNaN(parsed.getTime()) ? "" : parsed.toLocaleDateString("en", { year: "numeric", month: "short" });
        meta.appendChild(date);
      }
      identity.appendChild(meta);
      card.appendChild(identity);

      var rating = Number(row.rating);
      if (Number.isInteger(rating) && rating >= 1 && rating <= 5) {
        var stars = document.createElement("div");
        stars.className = "ax-review__stars";
        stars.setAttribute("role", "img");
        stars.setAttribute("aria-label", rating + " out of 5 stars");
        for (var i = 1; i <= 5; i++) stars.appendChild(makeStar(i <= rating));
        card.appendChild(stars);
      }
      var quote = document.createElement("blockquote");
      quote.className = "ax-review__quote";
      quote.textContent = row.quote.slice(0, 1500);
      card.appendChild(quote);
      grid.appendChild(card);
    });
    if (!grid.children.length) return null;
    container.append(head, grid);
    section.appendChild(container);
    return section;
  }

  function place(rows) {
    var route = window.location.pathname.replace(/\/$/, "");
    if (/\/(shop|cart|collections|product|wishlist|about|contact|faq|faqs)(\/|$)/i.test(route)) return false;
    var rootNode = document.getElementById("root");
    if (!rootNode) return false;
    if (rootNode.querySelector(".ax-reviews")) return true;
    var section = buildSection(rows);
    if (!section) return true;

    // A template can declare an exact insertion point. Otherwise use its footer,
    // then its main content, and finally the app root as a safe generic fallback.
    var explicit = rootNode.querySelector("[data-anaxx-reviews-anchor]");
    if (explicit && explicit.parentNode) {
      explicit.parentNode.insertBefore(section, explicit.nextSibling);
      return true;
    }
    var footer = rootNode.querySelector("footer,[role='contentinfo'],.site-footer,.footer,[class*='footer']");
    if (footer && footer.parentNode) {
      footer.parentNode.insertBefore(section, footer);
      return true;
    }
    var host = rootNode.querySelector("main") || rootNode;
    host.appendChild(section);
    return true;
  }

  fetch(endpoint, { credentials: "omit", headers: { Accept: "application/json" } })
    .then(function (response) { if (!response.ok) throw new Error("Reviews unavailable"); return response.json(); })
    .then(function (rows) {
      if (!Array.isArray(rows) || !rows.length) return;
      var target = document.getElementById("root") || document.body;
      var observer = new MutationObserver(function () { place(rows); });
      observer.observe(target, { childList: true, subtree: true });
      place(rows);
    })
    .catch(function () { /* No reviews is a valid empty state; do not disrupt the storefront. */ });
})();

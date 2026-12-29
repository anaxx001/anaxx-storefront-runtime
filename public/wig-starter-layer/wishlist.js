/*
 * The starter template's wishlist, served as its own layer.
 *
 * Deliberately a plain script with no build step: the template's compiled
 * bundle is copied byte for byte and never re-bundled, so the wishlist is an
 * additive layer on top of it (src/wig/starter.ts injects this file after the
 * bundle). It owns three things, all client side:
 *
 *   - a heart on every product card,
 *   - a Wishlist tab in the mobile dock (with a live count),
 *   - a wishlist panel listing the saved pieces, each addable to the bag.
 *
 * State is localStorage only, under this store's own key
 * (<slug>.wishlist.v1), so it survives a reload and two stores on the same
 * deployment never see each other's saves. No account, no server write.
 *
 * Adding to the bag writes the same item shape the template's own cart does,
 * into the same key the template hydrates from (<slug>.cart.v1), then opens
 * the bag page: the cart is the template's own cart, with its own totals and
 * its own WhatsApp message.
 */
(function () {
  'use strict';

  var cfg = window.__STORE_CONFIG__ || {};
  if (!cfg.slug) return;

  var BASE = String(cfg.base || '/s/' + cfg.slug).replace(/\/+$/, '');
  var WL_KEY = cfg.wishlistKey || cfg.slug + '.wishlist.v1';
  var CART_KEY = cfg.cartKey || cfg.slug + '.cart.v1';
  var CODE = String(cfg.currency || 'NGN').toUpperCase();
  var SYMBOL = cfg.currencySymbol || (CODE === 'NGN' ? '₦' : CODE === 'KES' ? 'KSh ' : CODE + ' ');
  var LOCALE = cfg.locale || (CODE === 'NGN' ? 'en-NG' : CODE === 'KES' ? 'en-KE' : 'en');

  /* ------------------------------------------------------------- storage */

  function readList(key) {
    try {
      var raw = window.localStorage.getItem(key);
      if (!raw) return [];
      var parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch (err) {
      return [];
    }
  }

  function writeList(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch (err) {
      /* private mode: the wishlist simply does not persist */
    }
  }

  function saved() {
    return readList(WL_KEY).filter(function (item) {
      return item && typeof item === 'object' && item.slug;
    });
  }

  function isSaved(slug) {
    return saved().some(function (item) {
      return item.slug === slug;
    });
  }

  function money(value) {
    var n = Number(value);
    if (!isFinite(n)) return '';
    try {
      return SYMBOL + new Intl.NumberFormat(LOCALE, { maximumFractionDigits: 0 }).format(n);
    } catch (err) {
      return SYMBOL + String(Math.round(n));
    }
  }

  /* ----------------------------------------------------------- catalogue */

  /* The template's own product shape, read from the same bridge the page
   * reads. Used only to build a bag item (id, price, stock) for a piece the
   * wishlist saved; the panel's text comes from what was saved on screen. */
  var catalogue = null;
  var catalogueWaiters = [];

  function loadCatalogue() {
    if (catalogue) return Promise.resolve(catalogue);
    return new Promise(function (resolve) {
      catalogueWaiters.push(resolve);
      if (catalogueWaiters.length > 1) return;
      var headers = {
        apikey: cfg.supabaseAnonKey || '',
        Authorization: 'Bearer ' + (cfg.supabaseAnonKey || ''),
        Accept: 'application/json',
      };
      fetch(cfg.supabaseUrl + '/rest/v1/stores?slug=eq.' + encodeURIComponent(cfg.slug) + '&limit=1', { headers: headers })
        .then(function (res) {
          return res.ok ? res.json() : [];
        })
        .then(function (rows) {
          var id = rows && rows[0] && rows[0].id;
          if (!id) return [];
          return fetch(
            cfg.supabaseUrl + '/rest/v1/store_products?store_id=eq.' + encodeURIComponent(id) + '&is_visible=eq.true',
            { headers: headers }
          ).then(function (res) {
            return res.ok ? res.json() : [];
          });
        })
        .then(function (rows) {
          var map = { byId: {}, bySlug: {} };
          (Array.isArray(rows) ? rows : []).forEach(function (row) {
            if (!row || typeof row.id !== 'string') return;
            map.byId[row.id] = row;
            /* Saved cards are keyed by slug (that is what the URL carries),
               so the bag line is resolvable without trusting the DOM. */
            var slug = slugOf(row.name);
            if (slug) map.bySlug[slug] = row;
          });
          catalogue = map;
          catalogueWaiters.splice(0).forEach(function (fn) {
            fn(map);
          });
        })
        .catch(function () {
          catalogue = { byId: {}, bySlug: {} };
          catalogueWaiters.splice(0).forEach(function (fn) {
            fn(catalogue);
          });
        });
    });
  }

  /* ------------------------------------------------------------- add to bag */

  /* The template's own slug rule: the product name, slugified. */
  function slugOf(name) {
    return String(name || '')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function addToBag(item) {
    loadCatalogue().then(function (map) {
      var row = (item.id && map.byId[item.id]) || map.bySlug[item.slug] || null;
      var id = row ? row.id : item.id;
      var unitPrice = row ? Number(row.price) : Number(item.price);
      if (!isFinite(unitPrice)) unitPrice = Number(item.price) || 0;
      if (!id) return;
      var entry = {
        key: id + '::' + (item.slug || ''),
        productId: id,
        slug: item.slug,
        name: item.name,
        image: item.image,
        unitPrice: unitPrice,
        quantity: 1,
        selections: [],
        maxQuantity: 5,
      };
      var current = readList(CART_KEY).filter(function (line) {
        return line && typeof line === 'object';
      });
      var existing = null;
      for (var i = 0; i < current.length; i += 1) {
        if (current[i].key === entry.key) {
          existing = current[i];
          break;
        }
      }
      if (existing) {
        existing.quantity = Math.min((existing.quantity || 1) + 1, entry.maxQuantity);
      } else {
        current.push(entry);
      }
      writeList(CART_KEY, current);
      window.location.assign(BASE + '/cart');
    });
  }

  /* --------------------------------------------------------------- the UI */

  var HEART =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
    '<path d="M12 20s-7-4.4-7-9.3A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7 3.1C19 15.6 12 20 12 20z"/></svg>';

  var DOCK_HEART =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
    '<path d="M12 20s-7-4.4-7-9.3A4.1 4.1 0 0 1 12 7.6a4.1 4.1 0 0 1 7 3.1C19 15.6 12 20 12 20z"/></svg>';

  var BAG_ICON =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">' +
    '<path d="M6.5 8h11l-1 12h-9l-1-12z"/><path d="M9.5 8V6.2a2.5 2.5 0 0 1 5 0V8"/></svg>';

  function productSlug(card) {
    var link = card.querySelector('.p-card__name a') || card.querySelector('.p-card__media');
    var href = link && link.getAttribute('href');
    if (!href) return null;
    var match = /\/product\/([^/?#]+)/.exec(href);
    return match ? decodeURIComponent(match[1]) : null;
  }

  function cardSnapshot(card, slug) {
    var nameEl = card.querySelector('.p-card__name');
    var priceEl = card.querySelector('.p-card__price') || card.querySelector('.p-card__meta');
    var img = card.querySelector('.p-card__media img');
    /* The card's price block is <p class="p-card__price"><span>now</span><s>was</s></p>.
       Reading its textContent swallowed both numbers into the saved snapshot, so a
       saved piece rendered "KSh 22,500KSh 26,500". Take the current price on its own
       and keep the compare price in a field of its own. */
    var nowEl =
      (priceEl && (priceEl.querySelector('span:not(.p-card__from)') || priceEl.querySelector('span'))) || null;
    var wasEl = (priceEl && priceEl.querySelector('s')) || null;
    return {
      slug: slug,
      id: '',
      name: nameEl ? nameEl.textContent.trim() : slug,
      priceText: nowEl ? nowEl.textContent.trim() : priceEl ? priceEl.textContent.trim() : '',
      priceWasText: wasEl ? wasEl.textContent.trim() : '',
      image: img ? img.getAttribute('src') : '',
    };
  }

  function paintHearts() {
    var cards = document.querySelectorAll('article.p-card');
    for (var i = 0; i < cards.length; i += 1) {
      var card = cards[i];
      if (card.hasAttribute('data-wl-heart')) continue;
      var media = card.querySelector('.p-card__media');
      var slug = productSlug(card);
      if (!media || !slug) continue;
      card.setAttribute('data-wl-heart', '1');
      var button = document.createElement('button');
      button.type = 'button';
      button.className = 'wl-heart';
      button.setAttribute('data-wl-slug', slug);
      button.setAttribute('aria-label', 'Save to wishlist');
      button.innerHTML = HEART;
      button.addEventListener('click', function (event) {
        event.preventDefault();
        event.stopPropagation();
        toggle(this.getAttribute('data-wl-slug'), this.closest('article.p-card'));
        this.blur();
      });
      media.appendChild(button);
    }
    syncHearts();
  }

  function syncHearts() {
    var buttons = document.querySelectorAll('.wl-heart[data-wl-slug]');
    for (var i = 0; i < buttons.length; i += 1) {
      var on = isSaved(buttons[i].getAttribute('data-wl-slug'));
      buttons[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      buttons[i].setAttribute('aria-label', on ? 'Remove from wishlist' : 'Save to wishlist');
    }
  }

  function toggle(slug, card) {
    var list = saved();
    var index = -1;
    for (var i = 0; i < list.length; i += 1) {
      if (list[i].slug === slug) {
        index = i;
        break;
      }
    }
    if (index >= 0) {
      list.splice(index, 1);
      writeList(WL_KEY, list);
    } else {
      var snap = card ? cardSnapshot(card, slug) : { slug: slug, id: '', name: slug, priceText: '', image: '' };
      if (!snap.priceText && catalogue) {
        var row = catalogue.bySlug[snap.slug];
        if (row) snap.priceText = money(row.price);
      }
      list.push(snap);
      writeList(WL_KEY, list);
    }
    syncHearts();
    paintCount();
    if (panel && panel.classList.contains('is-open')) renderPanel();
  }

  /* ------------------------------------------------------------- the panel */

  var panel = null;

  function buildPanel() {
    panel = document.createElement('div');
    panel.className = 'wl-panel';
    panel.setAttribute('role', 'dialog');
    panel.setAttribute('aria-modal', 'true');
    panel.setAttribute('aria-label', 'Wishlist');
    panel.innerHTML =
      '<div class="wl-panel__head">' +
      '<h2 class="wl-panel__title">Wishlist</h2>' +
      '<button type="button" class="wl-panel__close">Close</button>' +
      '</div><div class="wl-panel__body"></div>';
    panel.querySelector('.wl-panel__close').addEventListener('click', closePanel);
    document.body.appendChild(panel);
    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape' && panel.classList.contains('is-open')) closePanel();
    });
  }

  function openPanel() {
    if (!panel) buildPanel();
    renderPanel();
    panel.classList.add('is-open');
    document.body.classList.add('wl-open');
  }

  function closePanel() {
    if (!panel) return;
    panel.classList.remove('is-open');
    document.body.classList.remove('wl-open');
  }

  function renderPanel() {
    if (!panel) return;
    var body = panel.querySelector('.wl-panel__body');
    var list = saved();
    if (list.length === 0) {
      body.innerHTML =
        '<p class="wl-empty">Nothing saved yet. Tap the heart on a piece to keep it here.</p>';
      return;
    }
    var html = '';
    list.forEach(function (item, index) {
      html +=
        '<div class="wl-item" data-index="' + index + '">' +
        '<img src="' + escapeAttr(item.image) + '" alt="" loading="lazy" />' +
        '<div>' +
        '<p class="wl-item__name">' +
        escapeHtml(item.name) +
        '</p>' +
        '<p class="wl-item__price">' +
        escapeHtml(item.priceText || '') +
        (item.priceWasText ? ' <s class="wl-item__was">' + escapeHtml(item.priceWasText) + '</s>' : '') +
        '</p>' +
        '</div>' +
        '<div class="wl-item__actions">' +
        '<button type="button" class="wl-add">Add to bag</button>' +
        '<button type="button" class="wl-remove">Remove</button>' +
        '</div>' +
        '</div>';
    });
    body.innerHTML = html;
    var rows = body.querySelectorAll('.wl-item');
    for (var i = 0; i < rows.length; i += 1) {
      (function (row) {
        var item = list[Number(row.getAttribute('data-index'))];
        if (!item) return;
        row.querySelector('.wl-add').addEventListener('click', function () {
          addToBag(item);
        });
        row.querySelector('.wl-remove').addEventListener('click', function () {
          var next = saved().filter(function (line) {
            return line.slug !== item.slug;
          });
          writeList(WL_KEY, next);
          syncHearts();
          paintCount();
          renderPanel();
        });
      })(rows[i]);
    }
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function escapeAttr(value) {
    return escapeHtml(value).replace(/"/g, '&quot;');
  }

  /* --------------------------------------------------------------- the dock */

  function cartCount() {
    return readList(CART_KEY).reduce(function (sum, line) {
      var q = Number(line && line.quantity);
      return sum + (isFinite(q) && q > 0 ? q : 0);
    }, 0);
  }

  function paintCount() {
    var badge = document.querySelector('.wl-dock .wl-count');
    if (!badge) return;
    var n = saved().length;
    badge.textContent = String(n);
    if (n > 0) badge.removeAttribute('hidden');
    else badge.setAttribute('hidden', '');
    var bagBadge = document.querySelector('.wl-dock-bag .wl-count');
    if (bagBadge) {
      var c = cartCount();
      bagBadge.textContent = String(c);
      if (c > 0) bagBadge.removeAttribute('hidden');
      else bagBadge.setAttribute('hidden', '');
    }
  }

  /* The template's own drawer is opened by its header button. Press that rather
     than build a second bag UI, so the shopper only ever meets one. */
  function openTemplateBag() {
    var opener = document.querySelector(
      '.site-header button[aria-label*="bag" i], .site-header .cart-btn, header button[aria-label*="bag" i]'
    );
    if (!opener) return false;
    opener.click();
    return true;
  }

  /* The starter keeps a lean page set: home, shop, product, bag and the
     WhatsApp hand-off. The template still carries links to the pages it used
     to ship (about, contact, collections), so anything that survives in the
     rendered DOM is retargeted here: "contact" becomes the store's own
     WhatsApp thread, "about"/"collections" become the shop. No dead links. */
  function retargetRemovedLinks() {
    var float = document.querySelector('a.wa-float[href]');
    var wa = float ? float.getAttribute('href') : '';
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var el = links[i];
      if (el.classList.contains('wl-dock') || el.classList.contains('wl-dock-bag')) continue;
      var href = el.getAttribute('href') || '';
      var path = href.split('#')[0].split('?')[0];
      var rel = path.indexOf(BASE) === 0 ? path.slice(BASE.length) || '/' : path;
      if (rel === '/contact' || rel === '/contact/') {
        if (wa) el.setAttribute('href', wa);
      } else if (rel === '/about' || rel === '/about/' || rel === '/collections' || rel === '/collections/') {
        el.setAttribute('href', BASE + '/shop');
      }
    }
  }

  /* A preview page is gated by ?preview=1, so any same-store link the template
     renders has to carry it too, or a click lands on "No store at <slug>". */
  function preservePreview() {
    if (new URL(window.location.href).searchParams.get('preview') !== '1') return;
    var links = document.querySelectorAll('a[href]');
    for (var i = 0; i < links.length; i++) {
      var href = links[i].getAttribute('href');
      if (!href || href.indexOf(BASE) !== 0) continue;
      if (/[?&]preview=1(&|$)/.test(href)) continue;
      links[i].setAttribute('href', href + (href.indexOf('?') >= 0 ? '&' : '?') + 'preview=1');
    }
  }

  function dockLink(className, label, icon, badge) {
    var a = document.createElement('a');
    a.className = className;
    a.innerHTML =
      icon + '<span>' + label + '</span>' + '<span class="wl-count" hidden>0</span>';
    return a;
  }

  function paintDock() {
    var dock = document.querySelector('nav.mobile-dock');
    if (!dock) return;
    if (dock.querySelector('.wl-dock')) {
      paintCount();
      return;
    }
    var wishlist = dockLink('wl-dock', 'Wishlist', DOCK_HEART);
    wishlist.href = BASE + '/wishlist';
    wishlist.setAttribute('role', 'button');
    wishlist.setAttribute('aria-label', 'Open wishlist');
    wishlist.addEventListener('click', function (event) {
      event.preventDefault();
      openPanel();
    });

    /* The bag entry opens the template's own drawer rather than navigating: its
       /cart page is a live-store route, so an anchor here would reload the page
       and lose a preview's flag. One bag control, one drawer. */
    var bag = dockLink('wl-dock-bag', 'Bag', BAG_ICON);
    bag.href = BASE + '/cart';
    bag.setAttribute('role', 'button');
    bag.setAttribute('aria-label', 'Open bag');
    bag.addEventListener('click', function (event) {
      if (openTemplateBag()) event.preventDefault();
    });

    /* Home, Shop come from the template; the starter keeps exactly four dock
       entries, so the two this layer adds go last: Home, Shop, Wishlist, Bag. */
    dock.appendChild(wishlist);
    dock.appendChild(bag);
    paintCount();
  }

  /* ------------------------------------------------------------ observation */

  var scheduled = false;
  function schedule() {
    if (scheduled) return;
    scheduled = true;
    window.requestAnimationFrame(function () {
      scheduled = false;
      paintHearts();
      paintDock();
      retargetRemovedLinks();
      preservePreview();
    });
  }

  function start() {
    schedule();
    var observer = new MutationObserver(schedule);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('storage', function (event) {
      if (event.key === WL_KEY) {
        syncHearts();
        paintCount();
        if (panel && panel.classList.contains('is-open')) renderPanel();
      }
    });
    /* The card hearts need the product id to build a bag line; warm it up. */
    loadCatalogue();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();

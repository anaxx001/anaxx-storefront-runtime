import { matchesFilter } from '../lib/filter';
import {
  addLine,
  cartTotals,
  clampQty,
  decrement,
  increment,
  readCart,
  removeLine,
  toLine,
  tryCartUrl,
  writeCart,
  lineKey,
} from '../lib/cart';
import { formatMoney } from '../lib/format';

/**
 * Runtime client. No framework: the page is already meaningful HTML when this
 * loads, so this file only upgrades what the tier allows and repairs failures.
 *
 *   1. failed-image fallback (also catches images that failed before JS ran)
 *   2. Growth: category filter + search, sort, quick view, related products
 *   3. cart: add from card or detail, persisted per store slug
 *   4. retry: skeleton -> partial fetch -> swap (used by the error state)
 *
 * Everything reads from server-rendered DOM + one JSON island. No product
 * markup is rebuilt here except the cart lines, which only exist client-side.
 */

const doc = document;
doc.documentElement.classList.add('js');

/* ── 1. failed images ─────────────────────────────────────────────────── */
function markBroken(img) {
  const media = img.closest('.card__media, .qv__media, .hero__media, .hero__figure, .pd__media');
  if (media) media.setAttribute('data-broken', '1');
  img.setAttribute('data-src', img.getAttribute('src') || '');
  img.removeAttribute('src');
  img.setAttribute('aria-hidden', 'true');
  img.style.visibility = 'hidden';
}

function wireImage(img) {
  if (img.dataset.wired) return;
  img.dataset.wired = '1';
  img.addEventListener('error', () => markBroken(img), { once: true });
  if (img.complete && img.naturalWidth === 0) markBroken(img);
}

const watchImages = () => doc.querySelectorAll('img[loading], img[decoding], img').forEach(wireImage);

/* ── 2. Growth controls ───────────────────────────────────────────────── */
/* ── toast ────────────────────────────────────────────────────────────────
 * One line of feedback that names the piece and the quantity, replacing the
 * silent counter bump. It is position:fixed so it can never shift layout, and
 * it lives in a role="status" aria-live="polite" region so a screen reader
 * announces it without stealing focus.
 */
let toastHide = 0;
let toastFade = 0;
let toastOpenCart = null;

function toast(message) {
  const el = doc.getElementById('toast');
  if (!el) return;
  window.clearTimeout(toastHide);
  window.clearTimeout(toastFade);
  el.textContent = message;
  el.hidden = false;
  // restart the pop so a second add looks like a second add
  el.classList.remove('is-on');
  void el.offsetWidth;
  el.classList.add('is-on');
  toastHide = window.setTimeout(() => {
    el.classList.remove('is-on');
    toastFade = window.setTimeout(() => {
      el.hidden = true;
      el.textContent = '';
    }, 240);
  }, 2600);
}

/**
 * Add-to-cart feedback that says what actually happened: the product name, the
 * option summary when there is one, whether this created a line or raised the
 * quantity of the identical line, plus a View bag action that really opens the
 * cart. Timers are cleared on every call, so rapid adds restart the same pill
 * instead of stacking stale text.
 */
function toastAdd({ name, options, merged, qty }) {
  const el = doc.getElementById('toast');
  if (!el) return;
  window.clearTimeout(toastHide);
  window.clearTimeout(toastFade);
  el.textContent = '';

  const text = doc.createElement('span');
  text.className = 'toast__text';
  const head = doc.createElement('strong');
  head.className = 'toast__name';
  head.textContent = merged ? `${name} · quantity ${qty}` : `${name} added to your bag`;
  text.appendChild(head);
  if (options) {
    const sub = doc.createElement('span');
    sub.className = 'toast__opt';
    sub.textContent = options;
    text.appendChild(sub);
  }
  el.appendChild(text);

  if (typeof toastOpenCart === 'function') {
    const view = doc.createElement('button');
    view.type = 'button';
    view.className = 'toast__action';
    view.textContent = 'View bag';
    view.addEventListener('click', () => {
      el.hidden = true;
      el.classList.remove('is-on');
      toastOpenCart();
    });
    el.appendChild(view);
  }

  el.hidden = false;
  el.classList.remove('is-on');
  void el.offsetWidth;
  el.classList.add('is-on');
  toastHide = window.setTimeout(() => {
    el.classList.remove('is-on');
    toastFade = window.setTimeout(() => {
      el.hidden = true;
      el.textContent = '';
    }, 240);
  }, 3200);
}

function growth() {
  const grid = doc.getElementById('product-grid');
  if (!grid) return;
  const dataEl = doc.getElementById('anaxx-products');

  let data = [];
  if (dataEl) {
    try {
      const parsed = JSON.parse(dataEl.textContent || '[]');
      if (Array.isArray(parsed)) data = parsed;
    } catch {
      data = [];
    }
  }

  const cards = Array.from(grid.querySelectorAll('[data-card]'));
  const order = new Map(cards.map((c, i) => [c, i]));
  const chips = Array.from(doc.querySelectorAll('[data-filter]'));
  const sort = doc.getElementById('sort');
  const status = doc.getElementById('grid-status');
  const nores = doc.getElementById('no-results');
  const search = doc.querySelector('[data-search]');
  const searchClear = doc.querySelector('[data-search-clear]');

  let category = 'all';
  let sortKey = 'featured';
  let query = '';

  const announce = (shown) => {
    if (!status) return;
    const total = cards.length;
    if (query) {
      const label = category === 'all' ? 'all categories' : category;
      status.textContent = `${shown} of ${total} ${shown === 1 ? 'piece' : 'pieces'} matching "${query}" · ${label}`;
      return;
    }
    const label = category === 'all' ? 'all categories' : category;
    status.textContent = `${shown} ${shown === 1 ? 'piece' : 'pieces'} · ${label}`;
  };

  function apply() {
    const compare = (a, b) => {
      // Unpriced items have an empty data-price: sort them last, never as 0.
      const pa = a.dataset.price === '' ? Infinity : Number(a.dataset.price);
      const pb = b.dataset.price === '' ? Infinity : Number(b.dataset.price);
      const na = (a.dataset.name || '').toLowerCase();
      const nb = (b.dataset.name || '').toLowerCase();
      switch (sortKey) {
        case 'price-asc':
          return pa - pb || na.localeCompare(nb);
        case 'price-desc':
          return pb - pa || na.localeCompare(nb);
        case 'name':
          return na.localeCompare(nb);
        default:
          return (order.get(a) ?? 0) - (order.get(b) ?? 0);
      }
    };

    const sorted = cards.slice().sort(compare);
    for (const card of sorted) grid.appendChild(card);

    let shown = 0;
    for (const card of cards) {
      // One shared predicate with the unit tests: chip AND search box.
      const match = matchesFilter(
        { name: card.dataset.name || '', category: card.dataset.cat || '' },
        { query, category }
      );
      card.hidden = !match;
      if (match) shown += 1;
    }
    if (nores) nores.hidden = shown > 0;
    announce(shown);
    return shown;
  }

  chips.forEach((chip) => {
    chip.addEventListener('click', () => {
      category = chip.dataset.filter || 'all';
      chips.forEach((c) => {
        const on = c === chip;
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      apply();
    });
  });

  if (sort) {
    sort.addEventListener('change', () => {
      sortKey = sort.value;
      apply();
    });
  }

  if (search) {
    const syncClear = () => {
      if (searchClear) searchClear.hidden = !search.value;
    };
    search.addEventListener('input', () => {
      query = search.value;
      syncClear();
      apply();
    });
    search.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        search.value = '';
        query = '';
        syncClear();
        apply();
      }
    });
    if (searchClear) {
      searchClear.addEventListener('click', () => {
        search.value = '';
        query = '';
        syncClear();
        search.focus();
        apply();
      });
    }
    syncClear();
  }

  /* the no-results card offers a way out instead of a dead end */
  const clearFilters = doc.querySelector('[data-clear-filters]');
  if (clearFilters) {
    clearFilters.addEventListener('click', () => {
      query = '';
      category = 'all';
      if (search) {
        search.value = '';
        if (searchClear) searchClear.hidden = true;
      }
      chips.forEach((c) => {
        const on = (c.dataset.filter || 'all') === 'all';
        c.classList.toggle('is-on', on);
        c.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
      apply();
      if (search && typeof search.focus === 'function') search.focus();
    });
  }

  /* category links elsewhere on the page (the category list, the detail page) */
  doc.addEventListener('click', (event) => {
    const link = event.target.closest('[data-scroll-cat]');
    if (!link) return;
    const wanted = link.getAttribute('data-scroll-cat') || 'all';
    const chip = chips.find((c) => c.dataset.filter === wanted);
    if (!chip) return;
    category = wanted;
    chips.forEach((c) => {
      const on = c === chip;
      c.classList.toggle('is-on', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    apply();
  });

}


/* ── 3. cart ──────────────────────────────────────────────────────────── */

/**
 * The cart shell is server-rendered but empty; every line below is built from
 * localStorage for THIS slug only. Storage key = anaxx:cart:v1:<slug>, so a
 * cart filled on one store can never surface on another.
 */
function cart() {
  const root = doc.getElementById('cart');
  if (!root) return;
  const slug = root.dataset.slug || '';
  if (!slug) return;

  const storeName = root.dataset.store || 'this store';
  const number = root.dataset.number || '';
  const currency = root.dataset.currency || 'NGN';
  // What the stored line prices mean: naira ('major') or kobo ('minor').
  const priceUnit = root.dataset.priceUnit === 'major' ? 'major' : 'minor';

  const list = root.querySelector('[data-cart-list]');
  const panel = root.querySelector('[data-cart-panel]');
  const empty = root.querySelector('[data-cart-empty]');
  const totalEl = root.querySelector('[data-cart-total]');
  const sumEl = root.querySelector('[data-cart-sum]');
  const noteEl = root.querySelector('[data-cart-note]');
  const warnEl = root.querySelector('[data-cart-warn]');
  const checkout = root.querySelector('[data-cart-checkout]');
  const clearBtn = root.querySelector('[data-cart-clear]');
  const badges = Array.from(doc.querySelectorAll('[data-cart-count]'));
  const openers = Array.from(doc.querySelectorAll('[data-cart-open]'));

  const money = (value) => formatMoney(value, currency, priceUnit);

  let storage = null;
  try {
    storage = window.localStorage;
  } catch {
    storage = null;
  }
  const safeStorage = storage || { getItem: () => null, setItem() {}, removeItem() {} };
  let lines = readCart(safeStorage, slug);

  const persist = () => writeCart(safeStorage, slug, lines);

  function setBadge(count) {
    for (const badge of badges) {
      badge.textContent = String(count);
      badge.hidden = count === 0;
      badge.setAttribute('aria-label', `${count} ${count === 1 ? 'item' : 'items'} in cart`);
      const host = badge.closest('[data-cart-open]');
      if (host) host.setAttribute('aria-label', `Cart, ${count} ${count === 1 ? 'item' : 'items'}`);
    }
  }

  function row(line) {
    const li = doc.createElement('li');
    li.className = 'cart__item';
    li.dataset.id = line.id;

    const name = doc.createElement('p');
    name.className = 'cart__name';
    const link = doc.createElement('a');
    link.href = `${root.dataset.base || ''}/p/${encodeURIComponent(line.id)}${
      root.dataset.preview === '1' ? '?preview=1' : ''
    }`;
    link.textContent = line.name || 'Item';
    name.appendChild(link);

    const unit = doc.createElement('p');
    unit.className = 'cart__unit';
    unit.textContent = line.price == null ? 'Price on request' : `each ${line.priceLabel || money(line.price)}`;

    const qty = doc.createElement('div');
    qty.className = 'cart__qty';
    const key = lineKey(line);
    const optText = (line.selections || []).map((s) => `${s.group}: ${s.option}`).join(' · ');
    if (optText) {
      const opts = doc.createElement('p');
      opts.className = 'cart__opts';
      opts.textContent = optText;
      li.appendChild(opts);
    }
    const minus = doc.createElement('button');
    minus.type = 'button';
    minus.className = 'cart__step';
    minus.dataset.cartDec = key;
    minus.setAttribute('aria-label', `Reduce ${line.name}${optText ? ` (${optText})` : ''}`);
    minus.textContent = '−';
    const count = doc.createElement('span');
    count.className = 'cart__n';
    count.textContent = String(clampQty(line.qty));
    const plus = doc.createElement('button');
    plus.type = 'button';
    plus.className = 'cart__step';
    plus.dataset.cartInc = key;
    plus.setAttribute('aria-label', `Add another ${line.name}${optText ? ` (${optText})` : ''}`);
    plus.textContent = '+';
    qty.append(minus, count, plus);

    const lineTotal = doc.createElement('p');
    lineTotal.className = 'cart__line-total';
    lineTotal.textContent = line.price == null ? 'At enquiry' : money(line.price * clampQty(line.qty));

    const remove = doc.createElement('button');
    remove.type = 'button';
    remove.className = 'cart__remove';
    remove.dataset.cartRemove = key;
    remove.setAttribute('aria-label', `Remove ${line.name}${optText ? ` (${optText})` : ''}`);
    remove.textContent = 'Remove';

    li.append(name, unit, qty, lineTotal, remove);
    return li;
  }

  function render() {
    const totals = cartTotals(lines);
    if (list) {
      list.textContent = '';
      for (const line of lines) list.appendChild(row(line));
    }
    if (panel) panel.hidden = lines.length === 0;
    if (empty) empty.hidden = lines.length > 0;
    setBadge(totals.count);

    // Never a naira zero: no priced line means no total, not "₦0".
    if (totalEl) totalEl.textContent = totals.pricedCount ? money(totals.total) : '';
    if (sumEl) sumEl.hidden = totals.pricedCount === 0;

    if (noteEl) {
      if (totals.hasUnpriced && totals.pricedCount > 0) {
        noteEl.hidden = false;
        noteEl.textContent = `${totals.unpricedCount} ${totals.unpricedCount === 1 ? 'piece has' : 'pieces have'} no published price: the total above covers priced items only. The rest goes to ${storeName} as an enquiry in the same message.`;
      } else if (totals.hasUnpriced && totals.pricedCount === 0) {
        noteEl.hidden = false;
        noteEl.textContent = 'Nothing in this cart has a published price yet, so there is no total to show. Send the list and the store answers with a quote.';
      } else {
        noteEl.hidden = true;
        noteEl.textContent = '';
      }
    }

    if (checkout) {
      const url = lines.length ? tryCartUrl({ storeName, lines, currency, priceUnit, number }) : null;
      if (url) {
        checkout.href = url;
        checkout.classList.remove('is-disabled');
        checkout.removeAttribute('aria-disabled');
      } else {
        checkout.removeAttribute('href');
        checkout.classList.add('is-disabled');
        checkout.setAttribute('aria-disabled', 'true');
      }
      const label = checkout.querySelector('span');
      if (label) label.textContent = totals.pricedCount ? 'Order on WhatsApp' : 'Ask for a price';
    }

    if (warnEl) {
      if (!number) {
        warnEl.hidden = false;
        warnEl.textContent = 'This store has no WhatsApp number on file, so the order cannot be sent from here.';
      } else {
        warnEl.hidden = true;
        warnEl.textContent = '';
      }
    }
  }

  function update(next) {
    lines = next;
    persist();
    render();
  }

  /* add from a card, a detail page, anywhere: the button carries the data */
  doc.addEventListener('click', (event) => {
    const add = event.target.closest('[data-add]');
    if (!add) return;
    event.preventDefault();
    const priced = add.dataset.priced === '1';
    const price = priced ? Number(add.dataset.price) : null;
    // Selections are written onto the button by the variant picker (see
    // variants() below), so a card, a PDP and a sticky bar all carry them.
    let selections = [];
    if (add.dataset.selections) {
      try {
        const parsed = JSON.parse(add.dataset.selections);
        if (Array.isArray(parsed)) selections = parsed;
      } catch {
        selections = [];
      }
    }
    const line = toLine({
      id: add.dataset.add,
      name: add.dataset.name || 'Item',
      price: Number.isFinite(price) ? price : null,
      priceLabel: add.dataset.priceLabel || '',
      selections,
    });
    const wanted = Math.max(1, Math.min(99, Number(add.dataset.qty) || 1));
    const key = lineKey(line);
    const existed = lines.some((l) => lineKey(l) === key);
    const next = addLine(lines, { ...line, qty: wanted });
    update(next);
    const stored = Array.isArray(next) ? next.find((l) => l && lineKey(l) === key) : null;
    const qty = stored && Number.isFinite(Number(stored.qty)) ? Number(stored.qty) : wanted;
    toastAdd({
      name: line.name,
      options: selections.map((s) => `${s.group}: ${s.option}`).join(' · '),
      merged: existed,
      qty,
    });
    const original = add.textContent;
    add.textContent = 'Added';
    add.classList.add('is-added');
    window.setTimeout(() => {
      add.textContent = original;
      add.classList.remove('is-added');
    }, 1200);
  });

  root.addEventListener('click', (event) => {
    const target = event.target;
    const inc = target.closest('[data-cart-inc]');
    if (inc) return update(increment(lines, inc.dataset.cartInc));
    const dec = target.closest('[data-cart-dec]');
    if (dec) {
      const id = dec.dataset.cartDec;
      const line = lines.find((l) => l.id === id);
      if (line && line.qty <= 1) return update(removeLine(lines, id));
      return update(decrement(lines, id));
    }
    const rm = target.closest('[data-cart-remove]');
    if (rm) return update(removeLine(lines, rm.dataset.cartRemove));
  });

  if (clearBtn) {
    clearBtn.addEventListener('click', () => update([]));
  }

  for (const opener of openers) {
    // Growth stores point the trigger at /cart; let the browser navigate there
    if (opener.tagName === 'A' && (opener.getAttribute('href') || '').indexOf('#') === -1) continue;
    opener.addEventListener('click', (event) => {
      event.preventDefault();
      openPanel();
    });
  }

  function openPanel() {
    root.hidden = false;
    render();
    root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const first = root.querySelector('[data-cart-inc], [data-cart-checkout]');
    if (first && typeof first.focus === 'function') first.focus({ preventScroll: true });
  }

  // "View bag" in the toast opens the cart the same way the header bag does.
  toastOpenCart = openPanel;

  /* another tab of the same store changed the cart */
  window.addEventListener('storage', (event) => {
    if (!event.key || event.key.indexOf('anaxx:cart:v1:') !== 0) return;
    lines = readCart(safeStorage, slug);
    render();
  });

  render();
}

/* ── 3a. product options (product detail) ────────────────────────────────
 * One picker per product page, rendered by the server only when the product
 * carries variation groups. This wires three things that must stay in step:
 * the pressed state of each option, the price the buyer sees, and the
 * selections carried by every add-to-cart button for that product (inline,
 * mobile sticky bar, anything else the page grows later).
 *
 * Required groups must be answered before any add button is live, and an
 * unavailable option is never pressable, so a rejected add cannot produce a
 * success toast.
 */
function variants() {
  const roots = Array.from(doc.querySelectorAll('[data-variants]'));
  if (!roots.length) return;

  for (const root of roots) {
    const pid = root.dataset.pid || '';
    if (!pid) continue;
    const priced = root.dataset.priced === '1';
    const base = priced ? Number(root.dataset.basePrice) : null;
    const currency = root.dataset.currency || null;
    const unit = root.dataset.unit || 'minor';
    const money = (value) => formatMoney(value, currency, unit);
    const adds = Array.from(doc.querySelectorAll('[data-add]')).filter(
      (el) => el.dataset.add === pid
    );
    const prices = Array.from(doc.querySelectorAll('[data-pd-price]'));
    const groups = Array.from(root.querySelectorAll('[data-vgroup]'));

    // Write the price adjustment onto each option once, from the delta the
    // server shipped. Text only: no store data is parsed as markup.
    for (const opt of root.querySelectorAll('[data-vopt]')) {
      const delta = Number(opt.dataset.delta) || 0;
      opt.textContent = opt.dataset.label || '';
      if (delta !== 0) {
        const tag = doc.createElement('span');
        tag.className = 'pd__opt-delta';
        tag.textContent = `${delta > 0 ? '+' : '−'}${money(Math.abs(delta))}`;
        opt.appendChild(tag);
      }
      if (opt.disabled) {
        const note = doc.createElement('span');
        note.className = 'pd__opt-note';
        note.textContent = 'Unavailable';
        opt.appendChild(note);
      }
    }

    const sync = () => {
      const chosen = [];
      let delta = 0;
      let complete = true;
      for (const group of groups) {
        const on = group.querySelector('[data-vopt][aria-pressed="true"]');
        if (on) {
          chosen.push({ group: group.dataset.gname || '', option: on.dataset.label || '' });
          delta += Number(on.dataset.delta) || 0;
        } else if (group.dataset.required === '1') {
          complete = false;
        }
      }
      const total = base == null ? null : base + delta;
      const label = total == null ? root.dataset.baseLabel || '' : money(total);
      for (const el of prices) el.textContent = label;
      const selections = JSON.stringify(chosen);
      for (const add of adds) {
        add.dataset.selections = selections;
        if (total != null) {
          add.dataset.price = String(total);
          add.dataset.priceLabel = label;
        }
        add.disabled = !complete;
        if (complete) delete add.dataset.needsPick;
        else add.dataset.needsPick = '1';
        // Never stomp the transient "Added" label the click handler writes.
        if (!add.classList.contains('is-added')) {
          add.textContent = complete ? 'Add to cart' : 'Choose options';
        }
      }
    };

    root.addEventListener('click', (event) => {
      const opt = event.target.closest('[data-vopt]');
      if (!opt || opt.disabled || !root.contains(opt)) return;
      event.preventDefault();
      const group = opt.closest('[data-vgroup]');
      if (group) {
        for (const other of group.querySelectorAll('[data-vopt]')) {
          const mine = other === opt && opt.getAttribute('aria-pressed') !== 'true';
          other.setAttribute('aria-pressed', mine ? 'true' : 'false');
          other.classList.toggle('is-on', mine);
        }
      }
      sync();
    });

    sync();
  }
}

/* ── 3b. mobile sticky buy bar (product detail) ──────────────────────────
 * The bar is server-rendered but hidden, so a no-JS visitor never sees a dead
 * control: the inline "Add to cart" button is the only add path without JS.
 * It appears the moment the real button scrolls off the top of the viewport,
 * and hides again when it comes back.
 */
function pdbuy() {
  const bar = doc.getElementById('pdbuy');
  if (!bar) return;
  const main = doc.querySelector('.pd__add');
  if (!main) return;

  let shown = false;
  const apply = (next) => {
    if (next === shown) return;
    shown = next;
    bar.hidden = !next;
    if (next) {
      // unhide first, then slide in on the next frame so the transition runs
      window.requestAnimationFrame(() => bar.classList.add('is-on'));
    } else {
      bar.classList.remove('is-on');
    }
    if (doc.body) doc.body.classList.toggle('has-pdbuy', next);
    // keep the focus ring honest if the bar is dismissed under a focused button
    if (!next && bar.contains(doc.activeElement) && typeof main.focus === 'function') {
      main.focus({ preventScroll: true });
    }
  };

  if (typeof window.IntersectionObserver === 'function') {
    const io = new window.IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // out of view AND above the fold: the buyer has scrolled past it
          apply(!entry.isIntersecting && entry.boundingClientRect.top < 0);
        }
      },
      { threshold: 0 }
    );
    io.observe(main);
    return;
  }

  const onScroll = () => {
    const box = main.getBoundingClientRect();
    apply(box.bottom < 0);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
  onScroll();
}

/* ── 4. retry (error state) ───────────────────────────────────────────── */
function retry() {
  const button = doc.getElementById('retry');
  const mount = doc.getElementById('app');
  const tpl = doc.getElementById('tpl-skeleton');
  if (!button) return;
  // Error pages rendered by the server carry no templates: a plain reload is
  // the honest retry there.
  if (!mount || !tpl) {
    button.addEventListener('click', () => window.location.reload());
    return;
  }

  button.addEventListener('click', async () => {
    const url = new URL(window.location.href);
    url.searchParams.set('partial', 'body');
    button.disabled = true;
    button.textContent = 'Retrying…';
    mount.setAttribute('aria-busy', 'true');
    mount.textContent = '';
    mount.appendChild(tpl.content.cloneNode(true));
    try {
      const res = await fetch(url.toString(), { headers: { 'x-anaxx-client': '1' } });
      if (!res.ok) throw new Error(String(res.status));
      const html = await res.text();
      mount.textContent = '';
      mount.insertAdjacentHTML('afterbegin', html);
      watchImages();
      growth();
      cart();
      variants();
      pdbuy();
      doc.getElementById('shop')?.scrollIntoView({ block: 'start' });
    } catch {
      const wrap = doc.getElementById('tpl-error');
      if (wrap) {
        mount.textContent = '';
        mount.appendChild(wrap.content.cloneNode(true));
        const again = doc.getElementById('retry');
        if (again) {
          again.textContent = 'Try again';
          again.focus();
        }
      }
      mount.removeAttribute('aria-busy');
    }
  });
}

/* ── mobile menu ──────────────────────────────────────────────────────── */

/**
 * The header nav collapses under 860px. This is the button + panel that
 * replaces it: opens on tap, traps Tab while open, closes on Escape, on the
 * close button, on any link tap and when the viewport grows back to desktop.
 * Without JS the panel stays hidden and every link it carries is reachable
 * from the page body and the footer.
 */
function menu() {
  const panel = doc.getElementById('navpanel');
  const opener = doc.querySelector('[data-nav-open]');
  if (!panel || !opener) return;

  const closeBtn = panel.querySelector('[data-nav-close]');
  const focusables = () =>
    Array.from(panel.querySelectorAll('a[href], button:not([disabled])')).filter(
      (el) => el.offsetParent !== null
    );

  let open = false;

  function setOpen(next) {
    if (next === open) return;
    open = next;
    panel.hidden = !open;
    opener.setAttribute('aria-expanded', String(open));
    doc.body.classList.toggle('nav-open', open);
    if (open) {
      const first = focusables()[0];
      if (first) first.focus();
    } else {
      opener.focus();
    }
  }

  opener.addEventListener('click', () => setOpen(true));
  if (closeBtn) closeBtn.addEventListener('click', () => setOpen(false));

  // Any navigation inside the panel closes it, before the jump happens.
  panel.addEventListener('click', (e) => {
    const link = e.target instanceof Element ? e.target.closest('a[href]') : null;
    if (link) setOpen(false);
  });

  panel.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      setOpen(false);
      return;
    }
    if (e.key !== 'Tab') return;
    const items = focusables();
    if (items.length < 2) return;
    const firstItem = items[0];
    const lastItem = items[items.length - 1];
    if (e.shiftKey && doc.activeElement === firstItem) {
      e.preventDefault();
      lastItem.focus();
    } else if (!e.shiftKey && doc.activeElement === lastItem) {
      e.preventDefault();
      firstItem.focus();
    }
  });

  // Escape also works if focus wandered out of the panel.
  doc.addEventListener('keydown', (e) => {
    if (open && e.key === 'Escape') setOpen(false);
  });

  // Growing past 860px hides the button: don't leave a stuck panel behind.
  const wide = window.matchMedia('(min-width: 860px)');
  const onWide = (e) => {
    if (e.matches && open) setOpen(false);
  };
  if (typeof wide.addEventListener === 'function') wide.addEventListener('change', onWide);
  else if (typeof wide.addListener === 'function') wide.addListener(onWide);
}

/* ── boot ─────────────────────────────────────────────────────────────── */

// floating bottom nav: mark the destination the reader is actually looking at.
// Only the in-page anchors can be active; Cart and WhatsApp are actions.
function tabbarActive() {
  // Growth routes: the active tab is the page whose path we are on, matched by
  // href rather than by hash section.
  const bar0 = document.getElementById('tabbar');
  if (bar0) {
    const here = location.pathname.replace(/\/+$/, '');
    const hit = Array.from(bar0.querySelectorAll('a[data-tab]')).find((el) => {
      const href = el.getAttribute('href') || '';
      if (href.indexOf('#') !== -1) return false;
      try {
        return new URL(href, location.href).pathname.replace(/\/+$/, '') === here;
      } catch (err) {
        return false;
      }
    });
    if (hit) {
      hit.classList.add('is-active');
      hit.setAttribute('aria-current', 'page');
    }
  }
  const bar = doc.getElementById('tabbar');
  if (!bar) return;
  const items = Array.from(bar.querySelectorAll('[data-tab]'));
  if (!items.length) return;
  const targets = items
    .map((el) => {
      const id = el.getAttribute('data-tab');
      const node = id ? doc.getElementById(id) : null;
      return node ? { el, node } : null;
    })
    .filter(Boolean);
  if (!targets.length) return;

  let current = '';
  const apply = (id) => {
    if (id === current) return;
    current = id;
    for (const t of targets) {
      const mine = t.el.getAttribute('data-tab') === id;
      t.el.classList.toggle('is-active', mine);
      if (mine) t.el.setAttribute('aria-current', 'true');
      else t.el.removeAttribute('aria-current');
    }
  };

  if (typeof window.IntersectionObserver === 'function') {
    const seen = new Map();
    const io = new window.IntersectionObserver(
      (entries) => {
        for (const entry of entries) seen.set(entry.target.id, entry);
        let best = '';
        let bestRatio = 0;
        for (const entry of seen.values()) {
          if (!entry.isIntersecting) continue;
          if (entry.intersectionRatio > bestRatio) {
            bestRatio = entry.intersectionRatio;
            best = entry.target.id;
          }
        }
        if (best) apply(best);
      },
      { threshold: [0.15, 0.4, 0.75], rootMargin: '-15% 0px -35% 0px' }
    );
    for (const t of targets) io.observe(t.node);
    // At the very top of a store the hero sits above the first anchor, so
    // nothing is inside the observation band and the pill would read as
    // all-inactive the moment the page loads. Land on the first in-page
    // destination instead; the observer takes over once a section enters.
    const topTab = targets[0].el.getAttribute('data-tab') || '';
    const onTop = () => {
      if (window.scrollY < 40) apply(topTab);
    };
    window.addEventListener('scroll', onTop, { passive: true });
    onTop();
    return;
  }

  const onScroll = () => {
    let best = '';
    let top = Infinity;
    for (const t of targets) {
      const box = t.node.getBoundingClientRect();
      if (box.top <= 120 && box.top < top) {
        top = box.top;
        best = t.el.getAttribute('data-tab') || '';
      }
    }
    if (best) apply(best);
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}

/* ── 8. header fit ────────────────────────────────────────────────────── */
/**
 * The bar can outgrow --head-h now that a long brand name wraps to a second
 * line, so the real height is measured back into --head-h (--head-total then
 * follows it through calc). Everything offset by the bar - scroll margins, the
 * sticky buy bar, the tab bar's own spacing - clears it, whichever name a
 * store happens to have. Re-measured on resize and once webfonts land, because
 * a display face swaps in late and can change the line count.
 */
function headFit() {
  const head = doc.querySelector('.head');
  if (!head) return;
  const root = doc.documentElement;
  const set = () => {
    // Measure the bar's own content height with its floor removed, otherwise
    // the floor we just wrote would be measured back and a name that wrapped on
    // a narrow phone would leave the bar tall after a wider resize.
    const previous = root.style.getPropertyValue('--head-h');
    root.style.setProperty('--head-h', '0px');
    const h = Math.round(head.getBoundingClientRect().height);
    root.style.setProperty('--head-h', h > 0 ? h + 'px' : previous || '');
  };
  set();
  if (doc.fonts && doc.fonts.ready && typeof doc.fonts.ready.then === 'function') {
    doc.fonts.ready.then(set).catch(() => {});
  }
}

/* ── 9. growth reveal ─────────────────────────────────────────────────── */
/**
 * Growth only: sections still below the fold fade up 12px as they come in.
 * Nothing above the fold is ever touched (no hidden content, no flash), only
 * opacity and transform move (no layout shift), and prefers-reduced-motion
 * opts out before a single section is marked. Starter pages carry no
 * data-tier, so this returns immediately there.
 */
function luxReveal() {
  if (doc.documentElement.getAttribute('data-tier') !== 'growth') return;
  if (typeof window.IntersectionObserver !== 'function') return;
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const sections = Array.prototype.slice.call(doc.querySelectorAll('main > section'));
  const below = sections.filter(function (s) {
    return s.getBoundingClientRect().top > window.innerHeight - 40;
  });
  if (!below.length) return;

  const io = new window.IntersectionObserver(
    function (entries) {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.setAttribute('data-lux', 'in');
        io.unobserve(entry.target);
      }
    },
    { threshold: 0.08, rootMargin: '0px 0px -8% 0px' }
  );
  for (const s of below) {
    s.setAttribute('data-lux', 'out');
    io.observe(s);
  }
}

/* ── 9b. product gallery (wig growth master, opt-in) ─────────────────────
 * Tap a thumbnail to swap the main photo. The markup only exists in a document
 * that carries data-wig="master" + data-tier="growth", so on every other store
 * this finds nothing and returns. No fade, no layout change: the main image is
 * the same box, only its src and the active thumb change.
 */
function pdGallery() {
  const shots = doc.querySelector('.pd__shots');
  if (!shots) return;
  const img = shots.querySelector('.pd__img');
  if (!img) return;
  shots.addEventListener('click', (event) => {
    const thumb = event.target.closest('[data-pdimg]');
    if (!thumb) return;
    event.preventDefault();
    const src = thumb.getAttribute('data-pdimg');
    if (!src || img.getAttribute('src') === src) return;
    img.setAttribute('src', src);
    const all = shots.querySelectorAll('.pd__thumb');
    for (const b of all) {
      const on = b === thumb;
      b.classList.toggle('is-active', on);
      if (on) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    }
  });
}

function boot() {
  watchImages();
  growth();
  cart();
  variants();
  pdbuy();
  menu();
  quickView();
  tabbarActive();
  headFit();
  luxReveal();
  pdGallery();
  retry();
  window.addEventListener('resize', headFit, { passive: true });
}

if (doc.readyState === 'loading') {
  doc.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

/**
 * Quick view. Wired on every storefront page, not inside growth(): growth()
 * bails out when the page has no #product-grid, and the growth landing page
 * renders featured cards instead of a grid, so binding the dialog there left
 * every Quick View button on that page clicking into nothing.
 *
 * Product data comes from the #anaxx-products JSON island the server emits
 * whenever the package offers quick view. Dialog content is built with
 * textContent only (no innerHTML of store data).
 */
function quickView() {
  const dialog = doc.getElementById('quick-view');
  const dataEl = doc.getElementById('anaxx-products');
  if (!dialog || typeof dialog.showModal !== 'function' || !dataEl) return;

  let data = [];
  try {
    const parsed = JSON.parse(dataEl.textContent || '[]');
    if (Array.isArray(parsed)) data = parsed;
  } catch {
    data = [];
  }
  if (!data.length) return;

    const $ = (id) => doc.getElementById(id);
    let qty = 1;

    const step = (delta) => {
      qty = Math.min(99, Math.max(1, qty + delta));
      const count = $('qv-count');
      if (count) count.textContent = String(qty);
      const add = $('qv-add');
      if (add) add.dataset.qty = String(qty);
    };

    doc.addEventListener('click', (event) => {
      const hit = event.target.closest('[data-qv-step]');
      if (!hit) return;
      event.preventDefault();
      step(Number(hit.dataset.qvStep) === -1 ? -1 : 1);
    });
    let opener = null;

    const fill = (product) => {
      $('qv-title').textContent = product.name;
      const media = $('qv-media');
      media.textContent = '';
      if (product.image) {
        const img = doc.createElement('img');
        img.alt = product.name;
        img.decoding = 'async';
        img.src = product.image;
        img.addEventListener('error', () => markBroken(img), { once: true });
        media.appendChild(img);
      }
      $('qv-cat').textContent = product.category || '';
      $('qv-price').textContent = '';
      const now = doc.createElement('strong');
      now.textContent = product.priceLabel || '';
      $('qv-price').appendChild(now);
      if (product.priceWasLabel) {
        const was = doc.createElement('s');
        was.textContent = product.priceWasLabel;
        $('qv-price').appendChild(was);
      }
      $('qv-desc').textContent = product.description || '';
      qty = 1;
      const count = $('qv-count');
      if (count) count.textContent = '1';
      const add = $('qv-add');
      if (add) {
        const buyable =
          !product.outOfStock &&
          !product.needsPick &&
          product.price !== null &&
          product.price !== undefined;
        add.hidden = !buyable;
        add.disabled = !buyable;
        if (buyable) {
          add.dataset.add = product.id;
          add.dataset.name = product.name;
          add.dataset.price = String(product.price);
          add.dataset.priced = '1';
          add.dataset.priceLabel = product.priceLabel || '';
          add.dataset.qty = '1';
        }
      }
      const cta = $('qv-cta');
      const oos = $('qv-oos');
      if (product.outOfStock || product.needsPick || !product.order) {
        cta.hidden = true;
        oos.hidden = false;
        oos.textContent = product.outOfStock
          ? 'Out of stock right now'
          : product.needsPick
            ? 'Choose length and options on the product page'
            : 'This store has no WhatsApp number on file';
      } else {
        cta.hidden = false;
        oos.hidden = true;
        cta.href = product.order;
        cta.setAttribute('aria-label', `Order ${product.name} on WhatsApp`);
      }

      const rel = $('qv-related');
      const list = $('qv-rel-list');
      list.textContent = '';
      const related = data
        .filter((p) => p.id !== product.id && p.category === product.category)
        .slice(0, 3);
      if (related.length) {
        rel.hidden = false;
        for (const p of related) {
          const li = doc.createElement('li');
          const a = doc.createElement('a');
          a.href = '#';
          a.dataset.qv = p.id;
          a.textContent = p.name;
          const price = doc.createElement('span');
          price.textContent = p.priceLabel || '';
          a.appendChild(price);
          li.appendChild(a);
          list.appendChild(li);
        }
      } else {
        rel.hidden = true;
      }
    };

    const open = (id, trigger) => {
      const product = data.find((p) => p.id === id);
      if (!product) return;
      opener = trigger || null;
      fill(product);
      dialog.showModal();
      doc.body.style.overflow = 'hidden';
    };

    const close = () => {
      if (dialog.open) dialog.close();
    };

    doc.addEventListener('click', (event) => {
      const trigger = event.target.closest('[data-qv]');
      if (!trigger) return;
      event.preventDefault();
      open(trigger.dataset.qv, trigger);
    });

    doc.getElementById('qv-close')?.addEventListener('click', close);
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) close();
    });
    dialog.addEventListener('close', () => {
      doc.body.style.overflow = '';
      qty = 1;
      if (opener && doc.contains(opener)) opener.focus();
    });
    dialog.addEventListener('cancel', () => {
      /* Escape: let the dialog close, then the close handler restores state. */
      doc.body.style.overflow = '';
    });
}

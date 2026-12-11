/**
 * Runtime client. No framework: the page is already meaningful HTML when this
 * loads, so this file only upgrades what the tier allows and repairs failures.
 *
 *   1. failed-image fallback (also catches images that failed before JS ran)
 *   2. Growth: category filter, sort, quick view, related products
 *   3. retry: skeleton -> partial fetch -> swap (used by the error state)
 *
 * Everything reads from server-rendered DOM + one JSON island. No product
 * markup is rebuilt here.
 */

const doc = document;
doc.documentElement.classList.add('js');

/* ── 1. failed images ─────────────────────────────────────────────────── */
function markBroken(img) {
  const media = img.closest('.card__media, .qv__media, .hero__media, .hero__figure');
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
function growth() {
  const grid = doc.getElementById('product-grid');
  const dataEl = doc.getElementById('anaxx-products');
  if (!grid || !dataEl) return;

  let data = null;
  try {
    data = JSON.parse(dataEl.textContent || '[]');
  } catch {
    return;
  }
  if (!Array.isArray(data)) return;

  const cards = Array.from(grid.querySelectorAll('[data-card]'));
  const order = new Map(cards.map((c, i) => [c, i]));
  const chips = Array.from(doc.querySelectorAll('[data-filter]'));
  const sort = doc.getElementById('sort');
  const status = doc.getElementById('grid-status');
  const nores = doc.getElementById('no-results');

  let category = 'all';
  let sortKey = 'featured';

  const announce = (shown) => {
    if (!status) return;
    const label = category === 'all' ? 'all categories' : category;
    status.textContent = `${shown} ${shown === 1 ? 'product' : 'products'} · ${label}`;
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
      const match = category === 'all' || card.dataset.cat === category;
      card.hidden = !match;
      if (match) shown += 1;
    }
    if (nores) nores.hidden = shown > 0;
    announce(shown);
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

  /* quick view — dialog content is built with textContent only */
  const dialog = doc.getElementById('quick-view');
  if (dialog && typeof dialog.showModal === 'function') {
    const $ = (id) => doc.getElementById(id);
    let opener = null;

    const fill = (product) => {
      $('qv-title').textContent = product.name;
      const media = $('qv-media');
      media.textContent = '';
      const img = doc.createElement('img');
      img.alt = product.name;
      img.decoding = 'async';
      img.src = product.image || '';
      if (product.image) {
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
      const cta = $('qv-cta');
      const oos = $('qv-oos');
      if (product.outOfStock || !product.order) {
        cta.hidden = true;
        oos.hidden = false;
        oos.textContent = product.outOfStock ? 'Out of stock right now' : 'This store has no WhatsApp number on file';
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
      if (opener && doc.contains(opener)) opener.focus();
    });
  }
}

/* ── 3. retry (error state) ───────────────────────────────────────────── */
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

/* ── boot ─────────────────────────────────────────────────────────────── */
function boot() {
  watchImages();
  if (doc.getElementById('product-grid')) growth();
  retry();
}

if (doc.readyState === 'loading') {
  doc.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}

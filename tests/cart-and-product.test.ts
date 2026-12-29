import { describe, expect, it } from 'vitest';
import {
  addLine,
  buildCartMessage,
  buildCartUrl,
  CART_KEY_PREFIX,
  cartStorageKey,
  cartTotals,
  decrement,
  increment,
  readCart,
  removeLine,
  toLine,
  tryCartUrl,
  writeCart,
} from '../src/lib/cart';
import { MissingWhatsAppNumber } from '../src/lib/whatsapp';
import { filterItems, filterStatus, matchesFilter, normaliseQuery } from '../src/lib/filter';
import { featuresForTier, FEATURE_MAP } from '../src/lib/theme';
import { locateProduct } from '../src/lib/view-model';
import { productHref, storeHref } from '../src/lib/paths';
import { productIdFromPath } from '../src/lib/resolve';

const PRISCO = 'priscofresh-test-2026-12';
const VELORA = 'velora-hair';

function memoryStorage() {
  const map = new Map<string, string>();
  return {
    getItem: (k: string) => (map.has(k) ? (map.get(k) as string) : null),
    setItem: (k: string, v: string) => void map.set(k, String(v)),
    removeItem: (k: string) => void map.delete(k),
    _dump: () => map,
  };
}

const tomato = { id: 'p-tomato', name: 'Fresh Tomatoes', price: 850_000, priceLabel: '₦8,500' };
const pepper = { id: 'p-pepper', name: 'Scotch Bonnet', price: 1_200_000, priceLabel: '₦12,000' };
const yam = { id: 'p-yam', name: 'Whole Yam Tubers', price: null };

describe('cart is per store slug', () => {
  it('keys storage by slug and never leaks one store into another', () => {
    expect(cartStorageKey(PRISCO)).toBe(`${CART_KEY_PREFIX}${PRISCO}`);
    expect(cartStorageKey(PRISCO)).not.toBe(cartStorageKey(VELORA));

    const store = memoryStorage();
    writeCart(store, PRISCO, addLine([], tomato, 2));
    expect(readCart(store, PRISCO)).toHaveLength(1);
    expect(readCart(store, VELORA)).toEqual([]);

    writeCart(store, VELORA, addLine([], toLine({ id: 'v-1', name: 'Bone Straight', price: 61_000_000 })));
    expect(readCart(store, PRISCO)[0].id).toBe('p-tomato');
    expect(readCart(store, VELORA)[0].id).toBe('v-1');
  });

  it('survives a reload because it round-trips through storage', () => {
    const store = memoryStorage();
    const lines = addLine(addLine([], tomato), pepper);
    writeCart(store, PRISCO, lines);
    const reloaded = readCart(store, PRISCO);
    expect(reloaded.map((l) => l.id)).toEqual(['p-tomato', 'p-pepper']);
    expect(reloaded[0].qty).toBe(1);
  });

  it('drops a corrupt blob instead of throwing', () => {
    const store = memoryStorage();
    store.setItem(cartStorageKey(PRISCO), '{not json');
    expect(readCart(store, PRISCO)).toEqual([]);
  });
});

describe('cart quantity math and totals', () => {
  it('increments, decrements, removes and clamps at 1 and 99', () => {
    let lines = addLine([], tomato);
    lines = increment(lines, tomato.id);
    expect(lines[0].qty).toBe(2);
    lines = increment(lines, tomato.id, 200);
    expect(lines[0].qty).toBe(99);
    lines = decrement(lines, tomato.id, 500);
    expect(lines[0].qty).toBe(1);
    expect(decrement(lines, tomato.id)[0].qty).toBe(1);
    expect(removeLine(lines, tomato.id)).toEqual([]);
  });

  it('keeps different variation selections as separate cart lines and preserves them in checkout', () => {
    const short = { ...tomato, selections: [{ group: 'Length', option: '18 inch' }] };
    const long = { ...tomato, price: 1_050_000, priceLabel: '₦10,500', selections: [{ group: 'Length', option: '22 inch' }] };
    const lines = addLine(addLine([], short), long);
    expect(lines).toHaveLength(2);
    expect(lines[0].selections).toEqual([{ group: 'Length', option: '18 inch' }]);
    const storage = memoryStorage();
    writeCart(storage, PRISCO, lines);
    expect(readCart(storage, PRISCO)[1].selections).toEqual([{ group: 'Length', option: '22 inch' }]);
    const message = buildCartMessage({ storeName: 'PriscoFresh', lines });
    expect(message).toContain('Length: 18 inch');
    expect(message).toContain('Length: 22 inch');
    expect(message).toContain('Total: ₦19,000');
  });

  it('merges a repeat add instead of duplicating the line', () => {
    const lines = addLine(addLine([], tomato, 2), tomato, 3);
    expect(lines).toHaveLength(1);
    expect(lines[0].qty).toBe(5);
  });

  it('totals only priced lines and routes unpriced ones to enquiry', () => {
    const lines = addLine(addLine(addLine([], tomato, 2), pepper, 1), yam, 3);
    const totals = cartTotals(lines);
    // 2 x ₦8,500 + 1 x ₦12,000 = ₦29,000 in kobo
    expect(totals.total).toBe(2_900_000);
    expect(totals.count).toBe(6);
    expect(totals.lines).toBe(3);
    expect(totals.complete).toBe(false);
    // pricedCount/unpricedCount count UNITS, matching totals.count
    expect(totals.pricedCount).toBe(3);
    expect(totals.unpricedCount).toBe(3);
    expect(totals.hasUnpriced).toBe(true);
  });

  it('never reports a naira zero for an all-unpriced cart', () => {
    const totals = cartTotals(addLine([], yam, 2));
    expect(totals.pricedCount).toBe(0);
    expect(totals.total).toBe(0);
    expect(totals.hasUnpriced).toBe(true);
    const msg = buildCartMessage({ storeName: 'PriscoFresh', lines: addLine([], yam, 2) });
    expect(msg).not.toContain('₦0');
    expect(msg).toContain('price to confirm');
  });
});

describe('cart checkout URL', () => {
  it('encodes a two-item cart for this store number', () => {
    const lines = addLine(addLine([], tomato, 2), pepper, 1);
    const url = buildCartUrl({
      storeName: 'PriscoFresh Test',
      number: '2348140458027',
      lines,
    });
    expect(url.startsWith('https://wa.me/2348140458027?text=')).toBe(true);

    const message = new URL(url).searchParams.get('text') as string;
    expect(message).toContain('PriscoFresh Test');
    expect(message).toContain('Fresh Tomatoes x2 - ₦17,000');
    expect(message).toContain('Scotch Bonnet x1 - ₦12,000');
    expect(message).toContain('Total: ₦29,000');
    // every newline and space is percent-encoded, not raw in the URL
    expect(url).not.toContain(' ');
    expect(url).not.toContain('\n');
    expect(url).toContain('%0A');
    expect(url).toContain('%20');
  });

  it('a second store gets its own number and its own store name', () => {
    const lines = addLine([], toLine({ id: 'v-1', name: 'Bone Straight 20"', price: 61_000_000 }));
    const url = buildCartUrl({ storeName: 'Velora Hair', number: '08031234567', lines });
    expect(url.startsWith('https://wa.me/2348031234567?text=')).toBe(true);
    const message = new URL(url).searchParams.get('text') as string;
    expect(message).toContain('Velora Hair');
    expect(message).toContain('Bone Straight 20" x1');
    expect(message).toContain('Total: ₦610,000');
    expect(url).not.toContain('2348140458027');
  });

  it('refuses to build a link when the row has no number (no fallback)', () => {
    const lines = addLine([], tomato);
    expect(() => buildCartUrl({ storeName: 'X', number: null, lines })).toThrow(MissingWhatsAppNumber);
    expect(tryCartUrl({ storeName: 'X', number: '  ', lines })).toBeNull();
  });
});

describe('product pages belong to one store', () => {
  const priscoVm = {
    products: [
      { id: 'a-1', name: 'Tomatoes' },
      { id: 'a-2', name: 'Peppers' },
    ],
  } as never;
  const veloraVm = { products: [{ id: 'b-1', name: 'Bone Straight' }] } as never;

  it('finds a product under its own store', () => {
    expect(locateProduct(priscoVm, 'a-1')).toMatchObject({ id: 'a-1' });
    expect(locateProduct(veloraVm, 'b-1')).toMatchObject({ id: 'b-1' });
  });

  it('404s a store A product id requested under store B', () => {
    expect(locateProduct(veloraVm, 'a-1')).toBeNull();
    expect(locateProduct(priscoVm, 'b-1')).toBeNull();
    expect(locateProduct(priscoVm, '')).toBeNull();
    expect(locateProduct(priscoVm, null)).toBeNull();
  });

  it('parses /s/<slug>/p/<id> and rejects junk tails', () => {
    expect(productIdFromPath(`/s/${PRISCO}/p/a-1`)).toBe('a-1');
    expect(productIdFromPath(`/s/${PRISCO}/p/`)).toBeNull();
    expect(productIdFromPath(`/s/${PRISCO}`)).toBeNull();
    expect(productIdFromPath(`/s/${PRISCO}/p/${'x'.repeat(300)}`)).toBeNull();
  });

  it('builds product links that keep the preview flag', () => {
    expect(productHref(PRISCO, 'a-1')).toBe(`/s/${PRISCO}/p/a-1`);
    expect(productHref(PRISCO, 'a-1', true)).toBe(`/s/${PRISCO}/p/a-1?preview=1`);
    expect(storeHref(PRISCO, true)).toBe(`/s/${PRISCO}?preview=1`);
  });
});

describe('search filters name and category, and composes with chips', () => {
  const items = [
    { id: '1', name: 'Fresh Tomatoes', category: 'Vegetables' },
    { id: '2', name: 'Red Pepper', category: 'Vegetables' },
    { id: '3', name: 'Whole Chicken', category: 'Meat & Poultry' },
    { id: '4', name: 'Tomato Paste', category: 'Pantry' },
  ];

  it('matches name case-insensitively', () => {
    expect(filterItems(items, { query: 'tomATO' }).map((i) => i.id)).toEqual(['1', '4']);
  });

  it('matches category too', () => {
    expect(filterItems(items, { query: 'poultry' }).map((i) => i.id)).toEqual(['3']);
  });

  it('an empty query restores everything', () => {
    expect(filterItems(items, { query: '' })).toHaveLength(4);
    expect(filterItems(items, { query: '   ' })).toHaveLength(4);
    expect(normaliseQuery(undefined)).toBe('');
  });

  it('composes with the category chip instead of overriding it', () => {
    expect(filterItems(items, { query: 'tomato', category: 'Vegetables' }).map((i) => i.id)).toEqual(['1']);
    expect(filterItems(items, { query: 'tomato', category: 'Pantry' }).map((i) => i.id)).toEqual(['4']);
    expect(filterItems(items, { query: 'tomato', category: 'Meat & Poultry' })).toEqual([]);
    expect(filterItems(items, { category: 'all' })).toHaveLength(4);
  });

  it('reports the honest count line', () => {
    expect(filterStatus(4, 4, {})).toContain('4');
    expect(filterStatus(0, 4, { query: 'zzz' })).toMatch(/0|nothing|no/i);
    expect(matchesFilter({ name: 'Yam', category: 'Tubers' }, { query: 'tub' })).toBe(true);
  });
});

describe('tiers: starter has no search, both get cart and product pages', () => {
  it('starter hides the search box but keeps cart and product pages', () => {
    const starter = featuresForTier('starter');
    expect(starter.search).toBe(false);
    expect(starter.cart).toBe(true);
    expect(starter.productPage).toBe(true);
  });

  it('growth turns search on and keeps everything else', () => {
    const growth = featuresForTier('growth');
    expect(growth.search).toBe(true);
    expect(growth.cart).toBe(true);
    expect(growth.productPage).toBe(true);
  });

  it('unknown tiers fall back to starter, so no accidental search', () => {
    expect(FEATURE_MAP.growth.search).toBe(true);
    expect(featuresForTier('mystery' as never).search).toBe(false);
  });
});

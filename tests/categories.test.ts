/**
 * Per-store category lists (migration_011, public.store_categories).
 *
 * The category list is now a table the owner edits, so the storefront has to
 * read it without ever breaking the old behaviour:
 *
 *   1. a store with no rows renders exactly as it did before the migration
 *   2. rows give the order, and matching is case-insensitive so "wigs" and
 *      "Wigs" are one category, not two
 *   3. deleting a row never touches a product: no product disappears, no
 *      product's category text is rewritten
 */

import { describe, expect, it } from 'vitest';
import {
  applyCategoryRows,
  buildCategoryList,
  buildViewModel,
  categoryKey,
  slugifyCategory,
} from '../src/lib/view-model';
import { filterItems, matchesCategory } from '../src/lib/filter';
import type { Filterable } from '../src/lib/filter';
import type { Product, Store, StoreCategory } from '../src/lib/types';

function product(over: Partial<Product> = {}): Product {
  return {
    id: 'p-1',
    name: 'Body Butter',
    description: null,
    price: 4500,
    price_was: null,
    currency: 'NGN',
    category: 'Skincare',
    image_url: null,
    images: null,
    stock_status: 'in_stock',
    sort_order: 10,
    ...over,
  };
}

function row(name: string, display_order: number, id = `c-${name}`): StoreCategory {
  return { id, name, display_order };
}

function store(over: Partial<Store> = {}): Store {
  return {
    id: 'store-1',
    name: 'Neria Skin',
    slug: 'neria-skin',
    tagline: 'Skin, sorted.',
    logo_url: null,
    theme: { preset: 'navy-amber' },
    currency: 'NGN',
    whatsapp_number: '2348000000000',
    status: 'live',
    ...over,
  } as Store;
}

const resolution = {
  slug: 'neria-skin',
  source: 'path',
  preview: false,
  tierOverride: null,
  host: 'anaxx-storefront-preview.pages.dev',
  malformed: false,
  reason: null,
} as const;

function vm(products: Product[], categories?: StoreCategory[]) {
  return buildViewModel(store(), products, {
    resolution: resolution as never,
    tierOverride: 'growth',
    categories,
  });
}

describe('category matching', () => {
  it('ignores case and surrounding space', () => {
    expect(categoryKey('  Wigs ')).toBe('wigs');
    expect(categoryKey(null)).toBe('');
    expect(categoryKey(undefined)).toBe('');
  });
});

describe('fallback when a store has no category rows', () => {
  const products = [
    product({ id: 'a', category: 'Glueless Wigs' }),
    product({ id: 'b', category: 'HD Lace Wigs' }),
    product({ id: 'c', category: 'Glueless Wigs' }),
  ];

  it('derives the list from the products, in arrival order', () => {
    const list = buildCategoryList(products, []);
    expect(list.map((c) => c.category)).toEqual(['Glueless Wigs', 'HD Lace Wigs']);
    expect(list.map((c) => c.count)).toEqual([2, 1]);
  });

  it('leaves the view model identical to a pre-migration build', () => {
    const withEmpty = vm(products, []);
    const withoutOption = buildViewModel(store(), products, {
      resolution: resolution as never,
      tierOverride: 'growth',
    });
    expect(withEmpty.categories).toEqual(withoutOption.categories);
    expect(withEmpty.products.map((p) => p.category)).toEqual(
      withoutOption.products.map((p) => p.category)
    );
  });

  it('still falls back when the table is missing entirely (empty array)', () => {
    const v = vm(products); // no categories key at all
    expect(v.categories.length).toBe(2);
    expect(v.counts.categories).toBe(2);
  });

  it('keeps uncategorised products under the Collection fallback', () => {
    const v = vm([product({ category: '   ' })], []);
    expect(v.products[0].category).toBe('Collection');
    expect(v.categories[0].category).toBe('Collection');
  });
});

describe('a store with category rows', () => {
  const products = [
    product({ id: 'a', category: 'wigs' }),
    product({ id: 'b', category: 'Wigs' }),
    product({ id: 'c', category: 'Bundles' }),
  ];

  it('uses the owner order, not the order products arrive in', () => {
    const rows = [row('Bundles', 10), row('Wigs', 20)];
    const list = buildCategoryList(products, rows);
    expect(list.map((c) => c.category)).toEqual(['Bundles', 'Wigs']);
  });

  it('groups "wigs" and "Wigs" under the row one time, spelled the row way', () => {
    const rows = [row('Wigs', 10)];
    const list = buildCategoryList(products, rows);
    expect(list).toHaveLength(1);
    expect(list[0].category).toBe('Wigs');
    expect(list[0].count).toBe(2);
    const displayed = applyCategoryRows(products, rows).map((p) => p.category);
    expect(displayed).toEqual(['Wigs', 'Wigs', 'Bundles']);
  });

  it('a chip filters exactly the products the count promised', () => {
    const rows = [row('Wigs', 10), row('Bundles', 20)];
    const listed = applyCategoryRows(products, rows);
    const chip = buildCategoryList(listed, rows)[0];
    const shown = filterItems(listed as unknown as readonly Filterable[], { category: chip.category });
    expect(shown).toHaveLength(chip.count);
    expect(shown.every((p) => matchesCategory(p, chip.category))).toBe(true);
  });

  it('hides a category that has no products rather than showing an empty chip', () => {
    const rows = [row('Wigs', 10), row('Sunscreens', 20)];
    const list = buildCategoryList(products, rows);
    expect(list.map((c) => c.category)).toEqual(['Wigs']);
  });

  it('slugs the owner spelling, so a renamed category keeps a stable link', () => {
    const loose = [product({ id: 'h', category: 'hair bundles' })];
    const rows = [row('Hair Bundles', 10)];
    const listed = applyCategoryRows(loose, rows);
    expect(listed[0].category).toBe('Hair Bundles');
    expect(buildCategoryList(listed, rows)[0].slug).toBe(slugifyCategory('Hair Bundles'));
  });
});

describe('deleting a category never touches products', () => {
  const before = [
    product({ id: 'a', category: 'Wigs', sort_order: 10 }),
    product({ id: 'b', category: 'Wigs', sort_order: 20 }),
    product({ id: 'c', category: 'Bundles', sort_order: 30 }),
  ];
  const rowsBefore = [row('Wigs', 10, 'cat-wigs'), row('Bundles', 20, 'cat-bundles')];
  // What the table looks like after the owner deletes "Bundles". The product
  // row "c" keeps its category text: nothing in the delete path writes to
  // store_products.
  const rowsAfter = [row('Wigs', 10, 'cat-wigs')];
  const productsAfter = before;

  it('keeps every product and every product category string', () => {
    const a = vm(before, rowsBefore);
    const b = vm(productsAfter, rowsAfter);
    expect(b.products).toHaveLength(a.products.length);
    expect(b.products.map((p) => [p.id, p.category])).toEqual(
      a.products.map((p) => [p.id, p.category])
    );
    expect(b.products.find((p) => p.id === 'c')?.category).toBe('Bundles');
    expect(b.counts.products).toBe(3);
  });

  it('drops the chip and keeps the product reachable under All', () => {
    const b = vm(productsAfter, rowsAfter);
    expect(b.categories.map((c) => c.category)).toEqual(['Wigs']);
    const all = filterItems(b.products, { category: 'all' });
    expect(all.map((p) => p.id)).toEqual(['a', 'b', 'c']);
  });

  it('falls back to product-derived categories if the last row is deleted', () => {
    const b = vm(productsAfter, []);
    expect(b.categories.map((c) => c.category)).toEqual(['Wigs', 'Bundles']);
    expect(b.counts.products).toBe(3);
  });
});

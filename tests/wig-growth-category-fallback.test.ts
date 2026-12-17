import { describe, expect, it } from 'vitest';
import { buildWigBridge } from '../src/wig/bridge';
import { FIXTURE_CATEGORIES, FIXTURE_PRODUCTS, FIXTURE_STORE } from '../src/wig/fixture';

describe('wig growth catalogue bridge', () => {
  it('uses the mounted template mark when a category has no product image', () => {
    const products = FIXTURE_PRODUCTS.map((product) => ({
      ...product,
      image_url: 'https://cdn.example.test/products/example.jpg',
    }));
    const categories = [
      ...FIXTURE_CATEGORIES,
      { id: 'fx-cat-empty', name: 'New Arrivals', display_order: 4 },
    ];

    const result = buildWigBridge({
      store: FIXTURE_STORE,
      products,
      categories,
      mount: '/tpl/wig-fixture',
    });

    const emptyCategory = result.catalogue.categories.find((category) => category.name === 'New Arrivals');
    expect(emptyCategory?.image).toBe('/tpl/wig-fixture/assets/strand.svg');
    expect(result.catalogue.categories.every((category) => category.image.startsWith('https://') || category.image.startsWith('/'))).toBe(true);
  });
});

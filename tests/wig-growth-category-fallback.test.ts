import { describe, expect, it } from 'vitest';
import { buildWigBridge } from '../src/wig/bridge';
import { FIXTURE_CATEGORIES, FIXTURE_PRODUCTS, FIXTURE_STORE } from '../src/wig/fixture';

describe('wig growth catalogue bridge', () => {
  it('uses brand text when no dedicated wordmark exists, not the circular store logo', () => {
    const result = buildWigBridge({
      store: { ...FIXTURE_STORE, logo_url: 'https://cdn.example.test/logo.png' },
      products: FIXTURE_PRODUCTS,
      categories: FIXTURE_CATEGORIES,
      mount: '/tpl/wig-fixture',
    });
    expect(result.store.logo).toBe('https://cdn.example.test/logo.png');
    expect(result.store.wordmarkImage).toBe('');
    expect(result.store.wordmark).toBe(FIXTURE_STORE.name);
  });

  it('uses the dedicated wordmark image when one exists', () => {
    const wordmark = 'https://cdn.example.test/brand/wordmark-test.svg';
    const result = buildWigBridge({
      store: { ...FIXTURE_STORE, logo_url: 'https://cdn.example.test/logo.png', theme: { template: 'wig', wordmark_image_url: wordmark } },
      products: FIXTURE_PRODUCTS,
      categories: FIXTURE_CATEGORIES,
      mount: '/tpl/wig-fixture',
    });
    expect(result.store.logo).toBe('https://cdn.example.test/logo.png');
    expect(result.store.wordmarkImage).toBe(wordmark);
  });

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
  
  it('prefers a category image uploaded in Store Management over product photography', () => {
    const categoryImage = 'https://cdn.example.test/categories/girlfriend.jpg';
    const categories = [
      ...FIXTURE_CATEGORIES,
      { id: 'fx-cat-own-image', name: 'Girlfriend', display_order: 5, image_url: categoryImage },
    ];
    const result = buildWigBridge({
      store: FIXTURE_STORE,
      products: FIXTURE_PRODUCTS,
      categories,
      mount: '/tpl/wig-fixture',
    });
    expect(result.catalogue.categories.find((category) => category.name === 'Girlfriend')?.image).toBe(categoryImage);
  });

});

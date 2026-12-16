import { describe, expect, it } from 'vitest';
import { buildWigBridge } from '../src/wig/bridge';
import { heroPositionFor } from '../src/wig/hero-image';

describe('store-specific storefront presentation', () => {
  it('uses a safe centred hero crop unless the owner selected a supported focal point', () => {
    expect(heroPositionFor(null)).toBe('50% 50%');
    expect(heroPositionFor(JSON.stringify({ hero_image_position: '50% 35%' }))).toBe('50% 35%');
    expect(heroPositionFor(JSON.stringify({ hero_image_position: 'url(javascript:alert(1))' }))).toBe('50% 50%');
  });

  it('uses each store own brand copy and never injects a generic image placeholder', () => {
    const input = {
      store: {
        id: 'store-test',
        name: 'Naya Hair House',
        slug: 'naya-hair',
        tagline: 'Hair chosen for your everyday',
        whatsapp_number: '2348012345678',
        currency: 'NGN',
        status: 'live',
        tier: 'growth',
        theme: JSON.stringify({
          template: 'wig',
          hero_image_position: '50% 35%',
          copy_heroTitle: 'Hair that feels like you',
          copy_heroSub: 'A considered edit of everyday pieces.',
          copy_wordmark: 'NAYA',
          copy_wordmarkAccent: 'HAIR HOUSE',
          copy_aboutTitle: 'Our promise',
          copy_aboutBody: 'Honest descriptions. Personal service.',
          copy_announce: 'Orders open this week',
          copy_footerBlurb: 'Message us for help choosing.',
          copy_contactLine: 'We are here to help.',
          copy_email: 'hello@naya.example',
          copy_hours: 'Mon–Sat, 9–5',
          copy_benefit1: 'Personal styling',
          copy_featuredTitle: 'Customer favourites',
        }),
      },
      products: [{
        id: 'product-1',
        store_id: 'store-test',
        name: 'Body Wave Wig',
        description: 'Soft body wave texture.',
        price: 85000,
        price_was: null,
        currency: 'NGN',
        category: 'Wigs',
        image_url: null,
        images: [],
        stock_status: 'in_stock',
        is_visible: true,
        sort_order: 1,
      }],
      categories: [],
      mount: '/tpl/naya-hair',
    } as unknown as Parameters<typeof buildWigBridge>[0];

    const result = buildWigBridge(input);
    expect(result.store.wordmark).toBe('NAYA');
    expect(result.store.submark).toBe('HAIR HOUSE');
    expect(result.store.tagline).toBe('Hair chosen for your everyday');
    expect(result.store.hero.lines).toEqual(['Hair that feels like you']);
    expect(result.store.hero.position).toBe('50% 35%');
    expect(result.store.featuredTitle).toBe('Customer favourites');
    expect(result.store.footer).toBe('Message us for help choosing.');
    expect(result.store.email).toBe('hello@naya.example');
    expect(result.store.hours).toBe('Mon–Sat, 9–5');
    expect(result.catalogue.categories[0].image).toBe('');
    expect(result.catalogue.products[0].images).toEqual([]);
    expect(result.store.hero.image).toBe('');
    expect(result.store.about.image).toBe('');
  });
});

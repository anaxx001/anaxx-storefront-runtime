import { describe, expect, it } from 'vitest';
import { buildWigBridge } from '../src/wig/bridge';
import { heroDesktopImageFor, heroDesktopPositionFor, heroPositionFor } from '../src/wig/hero-image';
import { reviewsSection } from '../src/render/markup';
import { applyStoreChrome } from '../src/wig/store-chrome';

describe('shared template review injection', () => {
  it('adds the store-scoped review endpoint and assets to every chrome-managed template', () => {
    const html = applyStoreChrome(
      '<html><head></head><body><main></main></body></html>',
      { slug: 'sample-store', name: 'Sample Store', theme: {} },
      '/favicon.svg',
      '/new.json',
    );
    expect(html).toContain('data-anaxx-store="sample-store"');
    expect(html).toContain('data-anaxx-reviews-url="/__anaxx/reviews/sample-store.json"');
    expect(html).toContain('/wig-layer/reviews.css');
    expect(html).toContain('/wig-layer/reviews.js');
  });
});

describe('customer review presentation', () => {
  it('renders a precise gold SVG star count and never invents a rating', () => {
    const html = reviewsSection({
      reviews: [
        { id: 'r1', customer_name: 'Customer One', quote: 'The hair arrived exactly as described.', rating: 4, photo_url: null, review_date: null },
        { id: 'r2', customer_name: 'Customer Two', quote: 'Very helpful service and a smooth order.', rating: null, photo_url: null, review_date: null },
      ],
    } as never);
    expect((html.match(/review__star is-rated/g) || []).length).toBe(4);
    expect((html.match(/class="review__star"/g) || []).length).toBe(1);
    expect(html).toContain('4 out of 5 stars');
    expect(html).toContain('Customer Two');
    expect(html).not.toContain('No rating supplied');
  });
});

describe('store-specific storefront presentation', () => {
  it('uses a safe centred hero crop unless the owner selected a supported focal point', () => {
    expect(heroPositionFor(null)).toBe('50% 50%');
    expect(heroPositionFor(JSON.stringify({ hero_image_position: '50% 35%' }))).toBe('50% 35%');
    expect(heroPositionFor(JSON.stringify({ hero_image_position: 'url(javascript:alert(1))' }))).toBe('50% 50%');
  });

  it('bridges an optional desktop banner separately from the main/mobile hero', () => {
    const build = (theme: Record<string, string>) => buildWigBridge({
      store: {
        id: 'store-desktop-hero',
        name: 'Naya Hair House',
        slug: 'naya-hair',
        theme: JSON.stringify(theme),
        currency: 'NGN',
        whatsapp_number: '2348012345678',
        status: 'live',
        tier: 'growth',
      } as never,
      products: [],
      categories: [],
      mount: '/tpl/naya-hair',
    });
    const main = 'https://cdn.example.test/portrait.png';
    const desktop = 'https://cdn.example.test/banner.png';
    const withDesktop = build({
      template: 'wig',
      hero_image_url: main,
      hero_image_position: '50% 65%',
      hero_desktop_image_url: desktop,
      hero_desktop_image_position: '65% 50%',
    });
    expect((withDesktop.store as any).hero).toMatchObject({
      image: main,
      position: '50% 65%',
      desktopImage: desktop,
      desktopPosition: '65% 50%',
    });
    const fallback = build({ template: 'wig', hero_image_url: main, hero_image_position: '50% 65%' });
    expect((fallback.store as any).hero).toMatchObject({
      image: main,
      position: '50% 65%',
      desktopImage: '',
      desktopPosition: '50% 50%',
    });
    expect(heroDesktopImageFor({ hero_desktop_image_url: 'javascript:alert(1)' })).toBe('');
    expect(heroDesktopPositionFor({ hero_desktop_image_position: 'invalid' })).toBe('50% 50%');
  });

  it('prefers an uploaded wordmark asset over the circular logo field', () => {
    const result = buildWigBridge({
      store: {
        id: 'store-wordmark',
        name: 'Naya Hair House',
        slug: 'naya-hair',
        logo_url: 'https://cdn.example/logo.png',
        theme: JSON.stringify({
          template: 'wig',
          wordmark_image_url: 'https://project.supabase.co/storage/v1/object/public/media/stores/naya-hair/brand/wordmark-123.svg',
        }),
        currency: 'NGN',
        whatsapp_number: '2348012345678',
        status: 'live',
        tier: 'growth',
      } as never,
      products: [],
      categories: [],
      mount: '/tpl/naya-hair',
    });
    expect((result.store as any).logo).toBe('https://cdn.example/logo.png');
    expect((result.store as any).wordmarkImage).toContain('/brand/wordmark-123.svg');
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
    const store = result.store as any;
    expect(store.wordmark).toBe('NAYA');
    expect(store.submark).toBe('HAIR HOUSE');
    expect(store.tagline).toBe('Hair chosen for your everyday');
    expect(store.hero.lines).toEqual(['Hair that feels', 'like you']);
    expect(store.hero.position).toBe('50% 35%');
    expect(store.featuredTitle).toBe('Customer favourites');
    expect(store.footer).toBe('Message us for help choosing.');
    expect(store.email).toBe('hello@naya.example');
    expect(store.hours).toBe('Mon–Sat, 9–5');
    expect(result.catalogue.categories[0].image).toBe('/tpl/naya-hair/assets/strand.svg');
    // A product with no photograph gets the runtime's own neutral tile: never a
    // borrowed, stock or other-store picture, and never an empty gallery (the
    // growth bundle treats an empty gallery as fatal and blanks the page).
    expect(result.catalogue.products[0].images).toEqual([
      { src: '/tpl/naya-hair/assets/no-image.svg', alt: 'Body Wave Wig' },
    ]);
    expect(store.hero.image).toBe('/tpl/naya-hair/assets/strand.svg');
    expect(store.about.image).toBe('/tpl/naya-hair/assets/strand.svg');
  });
});

import { describe, expect, it } from 'vitest';
import { decorateStoreHtml, storeChromeCss } from '../src/wig/store-chrome';

const STORE = {
  id: 'store-neria',
  name: 'Neria Skin',
  slug: 'neria-skin',
  tagline: null,
  logo_url: null,
  theme: JSON.stringify({
    template: 'skin-growth',
    wordmark_image_url: 'https://cdn.example.test/brand/wordmark.png',
    wordmark_position: 'center',
    favicon_url: 'https://cdn.example.test/brand/favicon.png',
    hero_desktop_image_url: 'https://cdn.example.test/hero/desktop.jpg',
    hero_mobile_image_url: 'https://cdn.example.test/hero/mobile.jpg',
  }),
  currency: 'NGN',
  whatsapp_number: '2347036637197',
  status: 'live',
  tier: 'growth',
} as any;

describe('per-store storefront chrome', () => {
  it('uses the uploaded wordmark, selected alignment and separate responsive hero images', () => {
    const css = storeChromeCss(STORE);
    expect(css).toContain('background-image:var(--anaxx-wordmark-image)');
    expect(css).toContain('data-anaxx-wordmark-position="center"');
    expect(css).toContain('https://cdn.example.test/hero/desktop.jpg');
    expect(css).toContain('https://cdn.example.test/hero/mobile.jpg');
  });

  it('adds store-specific favicon and a WhatsApp float without exposing another store', () => {
    const html = decorateStoreHtml('<html><head><link rel="icon" href="/favicon.svg"></head><body><div id="root"></div></body></html>', STORE);
    expect(html).toContain('https://cdn.example.test/brand/favicon.png');
    expect(html).toContain('data-anaxx-wordmark-position="center"');
    expect(html).toContain('https://wa.me/2347036637197');
    expect(html).toContain('class="anaxx-store-whatsapp"');
  });

  it('does not inject a duplicate WhatsApp button when the template already owns one', () => {
    const html = decorateStoreHtml('<html><head></head><body></body></html>', STORE, false);
    expect(html).not.toContain('class="anaxx-store-whatsapp"');
  });
});

import { describe, expect, it } from 'vitest';
import { applySocialMetadata } from '../src/wig/serve';
import { buildWigBridge } from '../src/wig/bridge';
import type { Store } from '../src/lib/types';

describe('Wig Growth social metadata', () => {
  it('emits all six store-owned Open Graph and Twitter tags', () => {
    const store = {
      id: 'zawadi',
      name: 'Zawadi Crown',
      slug: 'zawadi-crown',
      tagline: 'A little luxury, made wearable.',
      logo_url: null,
      theme: JSON.stringify({
        social_title: 'Zawadi Crown | Discover Your Signature Look',
        social_description: 'Discover Zawadi Crown\'s hair collection.',
        social_image_url: 'https://cdn.example.test/zawadi-social.jpg',
      }),
      currency: 'KES',
      whatsapp_number: '254719231692',
      status: 'live',
    } as Store;
    const html = '<!doctype html><html><head><title>Hair boutique</title></head><body></body></html>';

    const output = applySocialMetadata(html, store, 'https://anaxx-storefront-preview.pages.dev');

    expect(output).toContain('<meta property="og:title" content="Zawadi Crown | Discover Your Signature Look" />');
    expect(output).toContain('<meta property="og:description" content="Discover Zawadi Crown&#39;s hair collection." />');
    expect(output).toContain('<meta property="og:image" content="https://cdn.example.test/zawadi-social.jpg" />');
    expect(output).toContain('<meta name="twitter:title" content="Zawadi Crown | Discover Your Signature Look" />');
    expect(output).toContain('<meta name="twitter:description" content="Discover Zawadi Crown&#39;s hair collection." />');
    expect(output).toContain('<meta name="twitter:image" content="https://cdn.example.test/zawadi-social.jpg" />');
    expect((output.match(/property="og:title"/g) || []).length).toBe(1);
    expect((output.match(/name="twitter:title"/g) || []).length).toBe(1);
  });

  it('uses the store logo as a safe fallback when no social image is configured', () => {
    const store = {
      id: 'fallback',
      name: 'Fallback Store',
      slug: 'fallback-store',
      tagline: 'A clear store description.',
      logo_url: 'https://cdn.example.test/logo.png',
      theme: {},
      currency: 'NGN',
      whatsapp_number: null,
      status: 'live',
    } as Store;
    const output = applySocialMetadata('<html><head></head><body></body></html>', store, 'https://example.test');
    expect(output).toContain('property="og:image" content="https://cdn.example.test/logo.png"');
  });
});

describe('Wig Growth currency locale', () => {
  it('uses the Kenyan locale for KES storefront prices', () => {
    const store = {
      id: 'zawadi',
      name: 'Zawadi Crown',
      slug: 'zawadi-crown',
      theme: { template: 'wig' },
      currency: 'KES',
      whatsapp_number: '254719231692',
      status: 'live',
      tier: 'growth',
    } as Store;
    const result = buildWigBridge({ store, products: [], categories: [], mount: '/tpl/zawadi-crown' });
    expect(result.store.locale).toBe('en-KE');
  });
});

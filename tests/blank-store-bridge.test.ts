import { describe, expect, it } from 'vitest';
import { buildWigBridge } from '../src/wig/bridge';
import type { Store } from '../src/lib/types';

describe('blank first-run wig growth stores', () => {
  it('keeps the template functional without inventing brand copy or categories', () => {
    const store = {
      id: 'store-client',
      name: 'Client Store',
      slug: 'client-store',
      tagline: null,
      logo_url: null,
      theme: JSON.stringify({ template: 'wig', blankCopy: true }),
      currency: 'NGN',
      whatsapp_number: '08031234567',
      status: 'draft',
      tier: 'growth',
    } as unknown as Store;
    const result = buildWigBridge({ store, products: [], categories: [], mount: '/tpl/client-store' });
    const page = result.store as any;
    expect(result.catalogue.products).toEqual([]);
    expect(result.catalogue.categories).toEqual([]);
    expect(page.announcements).toEqual([]);
    expect(page.hero.eyebrow).toBe('');
    expect(page.hero.lines).toEqual(['Client Store']);
    expect(page.hero.description).toBe('Client Store');
    expect(page.benefits).toEqual([]);
    expect(page.featuredTitle).toBe('');
    expect(page.tagline).toBe('');
    expect(page.about.title).toBe('');
    expect(page.about.paragraphs).toEqual(['Client Store']);
    expect(page.delivery).toBe('Delivery details are confirmed on WhatsApp.');
  });
});

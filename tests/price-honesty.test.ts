/**
 * Price honesty, WhatsApp links, the consult/pickup bands, and tier-gated
 * controls. Rendered from a real ViewModel through the real markup, not strings
 * copied by hand.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildViewModel } from '../src/lib/view-model';
import { productCard, toolbar, bands, storeBody } from '../src/render/markup';
import { buildEnquiryUrl, buildOrderUrl } from '../src/lib/whatsapp';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

function store(over: Partial<Store> = {}): Store {
  return {
    id: 'st-1',
    name: 'PriscoFresh',
    slug: 'priscofresh-test-2026-12',
    tagline: 'Skincare, tested',
    logo_url: null,
    theme: null,
    currency: 'NGN',
    whatsapp_number: '2348140458027',
    status: 'draft',
    tier: 'growth',
    ...over,
  };
}

function product(over: Partial<Product> = {}): Product {
  return {
    id: 'p-1',
    name: 'Oxyprolane Lotion',
    description: 'A lotion.',
    price: 1200000,
    price_was: null,
    currency: 'NGN',
    category: 'Face Care',
    image_url: null,
    images: null,
    stock_status: 'in_stock',
    sort_order: 1,
    ...over,
  };
}

function res(preview = true): Resolution {
  return {
    slug: 'priscofresh-test-2026-12',
    source: 'path',
    preview,
    tierOverride: null,
    host: 'anaxx-storefront-preview.pages.dev',
    malformed: false,
    reason: null,
  };
}

function vm(s: Store, products: Product[], preview = true) {
  return buildViewModel(s, products, { resolution: res(preview) });
}

describe('price honesty', () => {
  it('a null price renders "Contact for price", never a naira zero', () => {
    const v = vm(store(), [product({ price: null as unknown as number })]);
    const p = v.products[0];
    expect(p.price).toBeNull();
    expect(p.priced).toBe(false);
    expect(p.priceLabel).toBe('Contact for price');
    const html = productCard(p, v);
    expect(html).toContain('Contact for price');
    expect(html).not.toContain('₦0');
    expect(html).not.toContain('data-price="0"');
    expect(html).toContain('data-priced="0"');
    expect(html).toContain('Ask the price');
    expect(v.counts.unpriced).toBe(1);
  });

  it('the unpriced card links to a price enquiry on the store own number', () => {
    const v = vm(store(), [product({ price: null as unknown as number })]);
    const url = v.products[0].orderUrl as string;
    expect(url).toBe(v.products[0].enquiryUrl);
    expect(url.startsWith('https://wa.me/2348140458027?text=')).toBe(true);
    expect(url).toContain('how%20much%20is%20Oxyprolane%20Lotion');
    const decoded = decodeURIComponent(url.split('text=')[1]);
    expect(decoded).toContain('how much is Oxyprolane Lotion');
  });

  it('a priced product shows the price, not the enquiry copy', () => {
    const v = vm(store(), [product()]);
    const p = v.products[0];
    expect(p.priced).toBe(true);
    expect(p.priceLabel).toBe('₦12,000');
    expect(p.enquiryUrl).toBeNull();
    expect(productCard(p, v)).not.toContain('Contact for price');
  });

  it('a zero-priced row is treated as unknown, not as free', () => {
    const v = vm(store(), [product({ price: 0 })]);
    expect(v.products[0].priced).toBe(false);
    expect(v.products[0].priceLabel).toBe('Contact for price');
  });

  it('out of stock priced product keeps its price and loses the order button', () => {
    const v = vm(store(), [product({ stock_status: 'out_of_stock' })]);
    expect(v.products[0].priceLabel).toBe('₦12,000');
    expect(v.products[0].orderUrl).toBeNull();
    expect(productCard(v.products[0], v)).toContain('Sold out');
  });
});

describe('whatsapp url construction', () => {
  it('uses each store own number and encodes spaces and the naira sign', () => {
    const a = buildOrderUrl({
      number: '07036637197',
      storeName: 'Velora Hair',
      productName: 'Raw Bundles',
      priceLabel: '₦80,000',
    });
    const b = buildEnquiryUrl({
      number: '2348140458027',
      storeName: 'PriscoFresh',
      productName: 'Oxyprolane Lotion',
    });
    expect(a.startsWith('https://wa.me/2347036637197?text=')).toBe(true);
    expect(b.startsWith('https://wa.me/2348140458027?text=')).toBe(true);
    expect(a).not.toBe(b);
    expect(a).toContain('%20');
    expect(a).toContain('%E2%82%A6');
    expect(a).not.toContain('+');
    const text = decodeURIComponent(a.split('text=')[1]);
    expect(text).toContain('Velora Hair');
    expect(text).toContain('Raw Bundles (₦80,000)');
  });

  it('a store without a usable number produces no link at all', () => {
    const v = vm(store({ whatsapp_number: null }), [product()]);
    expect(v.products[0].orderUrl).toBeNull();
    expect(v.products[0].enquiryUrl).toBeNull();
    expect(productCard(v.products[0], v)).toContain('Ordering unavailable');
  });
});

describe('pickup band: the store owns it, or there is none', () => {
  it('renders no static copy, no consult block and no borrowed address', () => {
    for (const status of ['live', 'draft']) {
      const v = vm(store({ status, pickup_line: null, pickup_note: null }), [product()], true);
      const html = bands(v);
      // nothing at all: no consult band, no placeholder pickup address, no
      // cross-store delivery promise, no enquiry link borrowed from a demo
      expect(html, status).toBe('');
      expect(html).not.toContain('Ask about your skin concern');
      expect(html).not.toContain('consult');
      expect(html).not.toContain('Port Harcourt');
      expect(html).not.toContain('Delivery fee and coverage are confirmed per order');
      expect(html).not.toContain('2348140458027');
    }
  });

  it('renders only the owner-typed pickup note, on a live store too', () => {
    const v = vm(
      store({
        status: 'live',
        pickup_line: 'INTERNAL: he gave me nothing to work with, should customers drop by his school??',
        pickup_note: 'Weekdays 10am to 6pm, call before you come.',
      }),
      [product()],
      false
    );
    const html = bands(v);
    expect(html).toContain('Weekdays 10am to 6pm');
    // the admin-only line is never public, whatever it says
    expect(html).not.toContain('INTERNAL');
    expect(html).not.toContain('drop by his school');
    expect(html).not.toContain('Port Harcourt');
  });

  it('returns an empty string when the note is blank, so no empty heading ships', () => {
    for (const blank of ['', '   ', null]) {
      const v = vm(store({ status: 'live', pickup_note: blank, pickup_line: 'Pickup: 12 Aba Road, Port Harcourt' }), [product()], false);
      expect(bands(v), String(blank)).toBe('');
    }
  });

  it('has no static band left anywhere in the config', () => {
    const src = readFileSync(new URL('../src/config/bands.ts', import.meta.url), 'utf8');
    expect(src).not.toMatch(/export const CONSULT_BAND/);
    expect(src).not.toMatch(/export const PICKUP_BAND/);
    expect(src).not.toMatch(/Rukpokwu/);
    expect(src).not.toMatch(/Ask about your skin concern/);
  });
});

describe('tier-gated catalogue controls', () => {
  it('Growth renders category chips and sort', () => {
    const v = vm(store({ tier: 'growth' }), [product()], true);
    const html = toolbar(v);
    expect(html).toContain('data-filter="all"');
    expect(html).toContain('data-filter="Face Care"');
    expect(html).toContain('id="sort"');
    expect(html).toContain('price-asc');
  });

  it('Starter renders no filter chips and no sort', () => {
    const v = vm(store({ tier: 'starter', slug: 'neria-skin-starter' }), [product()], true);
    expect(v.features.filters).toBe(false);
    expect(toolbar(v)).toBe('');
    expect(storeBody(v)).not.toContain('data-filter=');
    expect(storeBody(v)).not.toContain('id="sort"');
  });
});

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker from '../src/server/worker';

const STORE = {
  id: 'mismatched-store',
  name: 'Tier mismatch test',
  slug: 'tier-mismatch-test',
  tagline: null,
  logo_url: null,
  theme: JSON.stringify({ template: 'skin-starter' }),
  currency: 'NGN',
  whatsapp_number: '2348031234567',
  status: 'live',
  tier: 'growth',
};

const productReads: string[] = [];

beforeEach(() => {
  productReads.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (input: RequestInfo | URL) => {
      const url = String(input);
      if (url.includes('/rest/v1/stores')) {
        return new Response(JSON.stringify([STORE]), { status: 200 });
      }
      if (url.includes('/rest/v1/store_products')) {
        productReads.push(url);
        return new Response('[]', { status: 200 });
      }
      return new Response('[]', { status: 200 });
    }),
  );
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('assigned storefront template tier', () => {
  it.each([
    ['wig-starter', 'growth', 'starter'],
    ['skin-starter', 'growth', 'starter'],
    ['wig', 'starter', 'growth'],
    ['skin-growth', 'starter', 'growth'],
  ])('rejects %s assigned to %s rather than silently rendering the generic store', async (template, tier, requiredTier) => {
    STORE.slug = `tier-mismatch-${template}`;
    STORE.theme = JSON.stringify({ template });
    STORE.tier = tier;
    const response = await worker.fetch(
      new Request(`https://anaxx-storefront-preview.pages.dev/s/${STORE.slug}`),
      { ASSETS: { fetch: async () => new Response('asset') }, SUPABASE_SERVICE_KEY: 'test-service-key' },
    );

    expect(response.status).toBe(409);
    expect(response.headers.get('x-anaxx-template-error')).toBe('tier-mismatch');
    expect(await response.text()).toContain(`requires the ${requiredTier} package`);
    expect(productReads).toEqual([]);
  });
});

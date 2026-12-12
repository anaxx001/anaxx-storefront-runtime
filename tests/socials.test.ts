/**
 * Social links in the footer.
 *
 * Three things matter and each has a way to go wrong:
 *  1. only real https links to the right network become tappable (no
 *     javascript:, no unrelated host, no http downgrade)
 *  2. the footer renders icons ONLY, one per network that is actually set,
 *     and nothing at all when the store has none
 *  3. a store read before migration_010 (columns absent) renders exactly as
 *     today: no social row, no crash
 *
 * Rendered through the real ViewModel and the real footer markup.
 */
import { describe, expect, it } from 'vitest';
import { buildViewModel } from '../src/lib/view-model';
import { normaliseSocialUrl, socialLinks, socialIcon } from '../src/lib/socials';
import { footer } from '../src/render/markup';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const resolution: Resolution = {
  slug: 'priscofresh-test-2026-12',
  host: 'anaxx-storefront-preview.pages.dev',
  source: 'subdomain',
  preview: false,
  tierOverride: null,
  malformed: false,
  reason: null as unknown as Resolution['reason'],
};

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
    status: 'live',
    tier: 'growth',
    ...over,
  };
}

const products: Product[] = [];

function view(over: Partial<Store> = {}) {
  return buildViewModel(store(over), products, { resolution });
}

describe('social url validation', () => {
  it('accepts the real profile urls for each network', () => {
    expect(normaliseSocialUrl('https://instagram.com/velora', 'instagram')).toBe(
      'https://instagram.com/velora'
    );
    expect(normaliseSocialUrl('https://www.tiktok.com/@velora', 'tiktok')).toBe(
      'https://www.tiktok.com/@velora'
    );
    expect(normaliseSocialUrl('https://facebook.com/velora', 'facebook')).toBe(
      'https://facebook.com/velora'
    );
    expect(normaliseSocialUrl('https://x.com/velora', 'x')).toBe('https://x.com/velora');
    // the old twitter.com host still resolves to the same profile
    expect(normaliseSocialUrl('https://twitter.com/velora', 'x')).toBe('https://twitter.com/velora');
  });

  it('assumes https for a bare host but never downgrades', () => {
    expect(normaliseSocialUrl('instagram.com/velora', 'instagram')).toBe('https://instagram.com/velora');
    expect(normaliseSocialUrl('http://instagram.com/velora', 'instagram')).toBe(
      'https://instagram.com/velora'
    );
  });

  it('refuses anything that is not that network over https', () => {
    expect(normaliseSocialUrl('javascript:alert(1)', 'instagram')).toBeNull();
    expect(normaliseSocialUrl('data:text/html,<script>x</script>', 'instagram')).toBeNull();
    expect(normaliseSocialUrl('https://evil.example/instagram', 'instagram')).toBeNull();
    expect(normaliseSocialUrl('https://instagram.com.evil.example/x', 'instagram')).toBeNull();
    expect(normaliseSocialUrl('https://tiktok.com/@x', 'instagram')).toBeNull();
    expect(normaliseSocialUrl('', 'x')).toBeNull();
    expect(normaliseSocialUrl(null, 'x')).toBeNull();
    expect(normaliseSocialUrl(42, 'x')).toBeNull();
  });
});

describe('footer social icons', () => {
  it('renders one icon-only link per set network, in brand order', () => {
    const vm = view({
      instagram_url: 'https://instagram.com/velora',
      tiktok_url: 'https://tiktok.com/@velora',
      facebook_url: 'https://facebook.com/velora',
      x_url: 'https://x.com/velora',
    });
    const html = footer(vm);
    expect(vm.socials.map((s) => s.key)).toEqual(['instagram', 'tiktok', 'facebook', 'x']);
    expect(html).toContain('class="foot__social"');
    expect(html.match(/class="foot__social-link"/g)).toHaveLength(4);
    // icon only: the network name is the accessible name, never visible text
    expect(html).toContain('aria-label="Instagram"');
    expect(html).not.toContain('>Instagram<');
    expect(html).not.toContain('>TikTok<');
    for (const key of ['instagram', 'tiktok', 'facebook', 'x'] as const) {
      expect(html).toContain(socialIcon(key, 18));
    }
  });

  it('renders nothing when the store has no socials, and no social row at all', () => {
    const vm = view();
    expect(vm.socials).toEqual([]);
    expect(footer(vm)).not.toContain('foot__social');
  });

  it('drops a bad row instead of linking it, keeping the good ones', () => {
    const vm = view({
      instagram_url: 'javascript:alert(1)',
      facebook_url: 'https://facebook.com/velora',
    });
    expect(vm.socials.map((s) => s.key)).toEqual(['facebook']);
    expect(footer(vm)).not.toContain('javascript:');
  });

  it('a store read before migration_010 still renders a footer', () => {
    const vm = view(); // the six new columns are simply absent
    const html = footer(vm);
    expect(html).toContain('PriscoFresh');
    expect(html).toContain('Storefront by Anaxx Commerce');
    expect(socialLinks(undefined)).toEqual([]);
  });
});

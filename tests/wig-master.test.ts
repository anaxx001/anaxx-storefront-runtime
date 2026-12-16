import { describe, expect, it } from 'vitest';
import { buildTheme, isWigMaster, WIG_BODY_FONT, WIG_DISPLAY_FONT } from '../src/lib/theme';
import { documentShell } from '../src/render/document';
import { CRITICAL_CSS } from '../src/render/critical-css.generated';
import { buildViewModel } from '../src/lib/view-model';
import { wigMasterHome, wigMasterPage } from '../src/render/wig-master';
import type { Store, Product } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const base = { ink: '#291c1b', cream: '#faf6f0', accent: '#c5a16b', accentDeep: '#a8854f', sand: '#e9dfd3' };

describe('the wig growth master template', () => {
  it('is opted into by the store own theme, never guessed', () => {
    expect(isWigMaster({ ...base })).toBe(false);
    expect(isWigMaster('navy-amber')).toBe(false);
    expect(isWigMaster({ ...base, template: 'wig' })).toBe(true);
    expect(isWigMaster(JSON.stringify({ ...base, vertical: 'wigs' }))).toBe(true);
    expect(isWigMaster({ ...base, preset: 'wig-master' })).toBe(true);
  });

  it('sets the master typefaces and corners, and leaves the palette alone', () => {
    const plain = buildTheme({ ...base });
    const wig = buildTheme({ ...base, template: 'wig' });
    expect(plain.wigMaster).toBe(false);
    expect(wig.wigMaster).toBe(true);
    expect(wig.displayFont).toBe(WIG_DISPLAY_FONT);
    expect(wig.bodyFont).toBe(WIG_BODY_FONT);
    expect(wig.radius).toBe('10px');
    expect(wig.bg).toBe(plain.bg);
    expect(wig.accent).toBe(plain.accent);
    expect(wig.accentText).toBe(plain.accentText);
  });

  it('hooks the document and inlines the master fonts only when opted in', () => {
    const opts = {
      seo: {
        title: 'Store · Anaxx',
        description: 'x',
        canonical: 'https://anaxx-storefront-preview.pages.dev/s/x',
        image: null,
        robots: 'index',
      },
      body: '<main id="main"></main>',
      preview: false,
      status: 'ok' as const,
    };
    const plain = documentShell({ ...opts, theme: buildTheme({ ...base }) });
    expect(/<html[^>]*data-wig="master"/.test(plain)).toBe(false);
    expect(plain).not.toContain('V-Cormorant');

    const wig = documentShell({ ...opts, tier: 'growth' as const, theme: buildTheme({ ...base, template: 'wig' }) });
    expect(/<html[^>]*data-wig="master"/.test(wig)).toBe(true);
    expect(wig).toContain("data-tier='growth'".replace(/'/g, '"'));
    expect(wig).toContain('@font-face');
    expect(wig).toContain('V-Cormorant');
    expect(wig).toContain('V-Dmsans');
    expect(wig).toContain('/assets/fonts/cormorant-400-normal.woff2');
    expect(wig).toContain('/assets/wig-master.css');
    expect(wig).toContain('data-wig-theme');
  });

  it('scopes the token layer to a growth wig document, so starter never sees it', () => {
    expect(CRITICAL_CSS).toContain("[data-tier='growth'][data-wig='master']");
    const all = CRITICAL_CSS.split('}');
    for (const rule of all) {
      if (!rule.includes("data-wig='master'")) continue;
      const selector = rule.split('{')[0].trim();
      if (!selector || selector.startsWith('@')) continue;
      expect(selector).toContain("[data-tier='growth']");
    }
  });

  it('renders the master storefront composition from the store view model', () => {
    const resolution: Resolution = {
      slug: 'new-wig-store', source: 'path', preview: false, tierOverride: null,
      host: 'anaxx-storefront-preview.pages.dev', malformed: false, reason: null,
    };
    const store = {
      id: 'store-1', name: 'New Wig Store', slug: 'new-wig-store',
      tagline: 'Luxury hair, made effortless', logo_url: null,
      theme: { preset: 'navy-amber', template: 'wig-master' },
      currency: 'NGN', whatsapp_number: '08031234567', status: 'live', tier: null,
    } as unknown as Store;
    const products = [{
      id: 'wig-1', name: 'Silk Straight Wig', description: 'Premium human hair',
      price: 150000, price_was: null, currency: 'NGN', category: 'Wigs',
      image_url: 'https://images.example/wig.jpg', images: [], stock_status: 'in_stock',
      is_visible: true, sort_order: 1,
    }] as unknown as Product[];
    const vm = buildViewModel(store, products, { resolution });
    const html = wigMasterHome(vm);
    expect(vm.tier).toBe('growth');
    // The contract is the reference DOM at https://anaxx-wig-growth.pages.dev/,
    // captured at 390 and 1366: it has class="hero is-loaded" and no hero--bleed
    // modifier anywhere in base.css / boutique.css / master.css.
    for (const selector of ['class="announce"', 'class="site-header"', 'class="hero is-loaded"', 'marquee', 'c-grid', 'c-tile', 'p-card', 'story split-promo', 'class="site-footer"', 'class="mobile-dock"', 'class="mobile-menu"', 'class="search-overlay"']) {
      expect(html).toContain(selector);
    }
    expect(html).toContain('New Wig Store');
    expect(html).toContain('Silk Straight Wig');
    const shopVm = buildViewModel(store, products, {
      resolution: { ...resolution, page: 'shop' },
    });
    const shop = wigMasterPage(shopVm);
    expect(shop).toContain('id="product-grid"');
    expect(shop).toContain('data-search');
    expect(shop).toContain('data-filter="Wigs"');
  });

});

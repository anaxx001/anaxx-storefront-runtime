/**
 * Local fixture render: a Wig Growth store and a Starter store, rendered through
 * the real worker render path (buildViewModel -> storeBody -> documentShell).
 *
 * It never touches Supabase: the rows below are hard-coded, the images are SVGs
 * written to /tmp/preview/img, and the branding differs from the reference on
 * purpose so a screenshot can only match on structure and styling, never on
 * copied content.
 */
import { writeFileSync, readFileSync, mkdirSync } from 'node:fs';
import { buildViewModel } from '../src/lib/view-model';
import { storeBody } from '../src/render/markup';
import { documentShell } from '../src/render/document';
import { buildTheme } from '../src/lib/theme';

const OUT = '/tmp/preview';
mkdirSync(`${OUT}/img`, { recursive: true });

function svg(file: string, a: string, b: string, label: string, tall = true) {
  const w = tall ? 900 : 900;
  const h = tall ? 1200 : 700;
  writeFileSync(
    `${OUT}/img/${file}`,
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/>
<circle cx="${w / 2}" cy="${h * 0.42}" r="${w * 0.22}" fill="#ffffff" opacity="0.16"/>
<text x="50%" y="${h - 90}" text-anchor="middle" font-family="Georgia,serif" font-size="64" fill="#ffffff" opacity="0.86">${label}</text>
</svg>`
  );
}

svg('hero.svg', '#3a2a24', '#c9a98b', 'hero');
svg('p1.svg', '#efe4d6', '#cbb49c', 'p1');
svg('p2.svg', '#e6d8c6', '#b99d82', 'p2');
svg('p3.svg', '#f2ece2', '#d3bfa7', 'p3');
svg('p4.svg', '#e9dccb', '#c0a488', 'p4');
svg('p5.svg', '#f4ece1', '#d8c3ab', 'p5');
svg('p6.svg', '#ece1d0', '#c6ab90', 'p6');
svg('c1.svg', '#3a2a24', '#8d6a52', 'c1', false);
svg('c2.svg', '#8d6a52', '#d9c2a6', 'c2', false);
svg('c3.svg', '#c9a98b', '#efe4d6', 'c3', false);

const wigStore = {
  id: 'fx-wig', name: 'Velora Hair Studio', slug: 'velora-hair-studio',
  tagline: 'Hand-tied units, quietly luxurious',
  logo_url: null,
  description: 'A small atelier in Port Harcourt making wigs and closures to order.',
  theme: { preset: 'espresso-champagne', template: 'wig-master' },
  currency: 'NGN', whatsapp_number: '2349012345678', status: 'live', tier: 'growth',
  socials: { instagram: 'https://instagram.com/velora.hair', tiktok: 'https://tiktok.com/@velora.hair' },
};

const P = (i: number, name: string, price: number, was: number | null, cat: string, stock = 'in_stock') => ({
  store_id: 'fx-wig', id: `fx-${i}`, name, description: 'Hand-tied, pre-plucked.', price, price_was: was,
  currency: 'NGN', category: cat, image_url: `img/p${i}.svg`, images: [`img/p${i}.svg`],
  stock_status: stock, is_visible: true, sort_order: i,
});

const wigProducts = [
  P(1, 'Adaeze Straight 26"', 42000000, 52000000, 'Wigs'),
  P(2, 'Omalicha Body Wave 24"', 36000000, null, 'Wigs'),
  P(3, 'Ihuoma Closure 5x5', 15000000, 18500000, 'Closures'),
  P(4, 'Chidinma Bundle Set', 9900000, null, 'Bundles'),
  P(5, 'Nneka Curly Frontal 22"', 48000000, null, 'Wigs', 'out_of_stock'),
  P(6, 'Amarachi Deep Wave 20"', 27500000, 31000000, 'Wigs'),
];

const starterStore = {
  id: 'fx-start', name: 'Labubu Starter', slug: 'labubu-starter',
  tagline: 'A fresh store', logo_url: null, description: null,
  theme: null, currency: 'NGN', whatsapp_number: '2348140458027', status: 'live', tier: 'starter',
};

const res = (page: string | null, slug: string) => ({
  slug, source: 'path' as const, preview: false, tierOverride: null,
  host: 'anaxx-storefront-preview.pages.dev', malformed: false, reason: null, page,
});

function renderHtml(vm: ReturnType<typeof buildViewModel>, canonical: string) {
  return documentShell({
    seo: {
      title: vm.name,
      description: vm.tagline ?? vm.name,
      canonical,
      image: null,
      robots: 'index,follow',
    },
    theme: vm.theme,
    tier: vm.tier,
    body: storeBody(vm),
  });
}

const pages: Array<{ file: string; page: string | null }> = [
  { file: 'home.html', page: null },
  { file: 'shop.html', page: 'shop' },
  { file: 'collections.html', page: 'categories' },
  { file: 'contact.html', page: 'contact' },
];

const report: Record<string, unknown> = {};
for (const { file, page } of pages) {
  const vm = buildViewModel(wigStore as never, wigProducts as never, { resolution: res(page, 'velora-hair-studio') as never });
  const html = renderHtml(vm, `https://example.test/s/velora-hair-studio/${file.replace('.html', '')}`);
  writeFileSync(`${OUT}/${file}`, html);
  report[file] = {
    tier: vm.tier, page: vm.page, wig: (vm.theme as { wigMaster?: boolean }).wigMaster ?? false,
    bytes: html.length, hasHeroImg: html.includes('hero__media'),
  };
}

// Same store, no hero and no product photos: the designed fallback path.
const bareVm = buildViewModel(
  { ...wigStore, id: 'fx-bare', slug: 'velora-bare' } as never,
  wigProducts.map((p) => ({ ...p, image_url: null, images: null })) as never,
  { resolution: res(null, 'velora-bare') as never }
);
writeFileSync(`${OUT}/bare.html`, renderHtml(bareVm, 'https://example.test/s/velora-bare'));
report['bare.html'] = {
  tier: bareVm.tier, wig: (bareVm.theme as { wigMaster?: boolean }).wigMaster ?? false,
  bytes: (await readFileSync(`${OUT}/bare.html`)).length,
};

// Starter store: must not inherit the master layout.
const startVm = buildViewModel(starterStore as never, [
  { store_id: 'fx-start', id: 's-1', name: 'Bone Straight 30"', description: 'A bundle.', price: 28500000,
    price_was: null, currency: 'NGN', category: 'Bundles', image_url: 'img/p4.svg', images: null,
    stock_status: 'in_stock', is_visible: true, sort_order: 1 },
] as never, { resolution: res(null, 'labubu-starter') as never });
const startHtml = renderHtml(startVm, 'https://example.test/s/labubu-starter');
writeFileSync(`${OUT}/starter.html`, startHtml);
report['starter.html'] = {
  tier: startVm.tier, wig: (startVm.theme as { wigMaster?: boolean }).wigMaster ?? false,
  hasMasterHeader: startHtml.includes('class="site-header"'),
  hasMasterHero: startHtml.includes('class="hero is-loaded"'),
  hasDock: startHtml.includes('class="mobile-dock"'),
};

console.log(JSON.stringify(report, null, 2));

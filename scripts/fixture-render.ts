/**
 * Local visual fixture: renders the wig master storefront and a starter store
 * to HTML files under public/, so a headless browser can screenshot them at
 * 390 and 1366. No database, no network: rows are literals in this file.
 */
import { writeFileSync } from 'node:fs';
import { buildViewModel } from '../src/lib/view-model';
import { buildTheme } from '../src/lib/theme';
import { storeBody } from '../src/render/markup';
import { documentShell } from '../src/render/document';
import type { Product, Store } from '../src/lib/types';

const base = {
  status: 'live',
  is_demo: false,
  currency: 'NGN',
  locale: 'en-NG',
  whatsapp_number: '08031234567',
  email: 'hello@example.com',
  socials: [],
};

const wigStore = {
  ...base,
  id: 's-fixture-wig',
  slug: 'emeka-luxe-hair',
  name: 'Emeka Luxe Hair',
  tagline: 'Hand-finished units for everyday wear',
  description:
    'A small studio in Port Harcourt finishing ready-to-wear units. Every piece is steamed, plucked and cut by hand before it leaves us.',
  logo_url: null,
  theme: { preset: 'plum-rose', template: 'wig-master', wig_master: true },
  tier: 'growth',
} as unknown as Store;

const starterStore = {
  ...base,
  id: 's-fixture-starter',
  slug: 'sun-threads',
  name: 'Sun Threads',
  tagline: 'Scarves and wraps',
  description: 'Lightweight scarves for warm days.',
  logo_url: null,
  theme: { preset: 'navy-amber' },
  tier: 'starter',
} as unknown as Store;

const cats = ['Ready-to-wear', 'Bundles', 'Closures', 'Accessories'];
const names = [
  'Adaeze Bone Straight 20"',
  'Nneka Body Wave 24"',
  'Amara Deep Curly 18"',
  'Ifeoma Silky Straight 26"',
  'Zara Kinky Curly 22"',
  'Chidinma Loose Wave 20"',
  'Bundle Deal: 3 x 18"',
  'HD Lace Closure 5x5',
];
const img = (n: number) => `https://picsum.photos/seed/anaxx${n}/640/800`;

const wigProducts = names.map((name, i) => ({
  id: `w-${i + 1}`,
  store_id: 's-fixture-wig',
  name,
  description: null,
  price: 185000 + i * 24000,
  price_was: i % 3 === 0 ? 240000 + i * 24000 : null,
  currency: 'NGN',
  category: cats[i % cats.length],
  image_url: img(i + 1),
  images: [img(i + 1), img(i + 40)],
  stock_status: i === 5 ? 'out_of_stock' : 'in_stock',
  is_visible: true,
  sort_order: i,
})) as unknown as Product[];

const starterProducts = [
  { id: 'p1', store_id: 's-fixture-starter', name: 'Linen Wrap', description: null, price: 18000, price_was: null, currency: 'NGN', category: 'Wraps', image_url: img(70), images: [img(70)], stock_status: 'in_stock', is_visible: true, sort_order: 0 },
  { id: 'p2', store_id: 's-fixture-starter', name: 'Cotton Scarf', description: null, price: 12000, price_was: null, currency: 'NGN', category: 'Scarves', image_url: img(71), images: [img(71)], stock_status: 'in_stock', is_visible: true, sort_order: 1 },
] as unknown as Product[];

const resolution = { resolution: 'ok', tier: 'growth' } as const;

function doc(vm: ReturnType<typeof buildViewModel>): string {
  const store = vm.slug === 'emeka-luxe-hair' ? wigStore : starterStore;
  return documentShell({
    seo: {
      title: `${vm.name} · ${vm.tagline || 'Store'}`,
      description: vm.hero.lede || '',
      canonical: `http://127.0.0.1:8899/`,
      image: null,
      robots: 'noindex',
    },
    theme: buildTheme((store as unknown as { theme: unknown }).theme),
    body: storeBody(vm),
    tier: vm.tier,
  });
}

function tokens(t: ReturnType<typeof buildTheme>): string {
  return `--espresso:${t.ink};--espresso-soft:${t.inkSoft};--champagne:${t.accent};--champagne-deep:${t.accentDeep};--rose:${t.accent};--beige:${t.surface};--ivory:${t.bg};--white:${t.surface};--paper:${t.bg};--wash:${t.heroBg};--ink:${t.ink};--ink-muted:${t.inkSoft};--line:${t.line};--line-strong:${t.lineStrong};--radius:${t.radius};--font-display:${t.displayFont};--font-body:${t.bodyFont}`;
}

const wigVm = buildViewModel(wigStore, wigProducts, { resolution } as never);
const starterVm = buildViewModel(starterStore, starterProducts, {
  resolution: { resolution: 'ok', tier: 'starter' },
} as never);

console.log('wig wigMaster =', wigVm.theme.wigMaster, 'tier', wigVm.tier, 'features', JSON.stringify(wigVm.features));
console.log('starter wigMaster =', starterVm.theme.wigMaster, 'tier', starterVm.tier);

writeFileSync('public/__fixture-wig.html', doc(wigVm));
writeFileSync('public/__fixture-starter.html', doc(starterVm));
console.log('wrote public/__fixture-wig.html and public/__fixture-starter.html');

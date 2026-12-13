
/**
 * Price units, both conventions, proven at the formatter and at the page.
 *
 * The runtime holds two price conventions at once and cannot tell them apart
 * from the number alone, so the unit is resolved per STORE:
 *   1. stores.price_unit, when the deployment can read it (server-side only)
 *   2. a declared slug prefix (prisco* -> kobo; velora*, neria*, glow* -> naira)
 *   3. default: naira, the amount the admin types (kobo stores are declared)
 */

import { describe, expect, it } from 'vitest';
import { formatMoney } from '../src/lib/format';
import { resolvePriceUnit } from '../src/config/price-units';
import { buildViewModel } from '../src/lib/view-model';
import { tryCartUrl } from '../src/lib/cart';

const product = (id: string, name: string, price: number) => ({
  store_id: 's',
  id,
  name,
  description: null,
  price,
  price_was: null,
  currency: 'NGN',
  category: 'Fresh',
  image_url: null,
  images: [] as string[],
  stock_status: 'in_stock',
  is_visible: true,
  sort_order: 1,
});

const store = (slug: string, extra: Record<string, unknown> = {}) => ({
  id: 's',
  name: 'Store',
  slug,
  tagline: null,
  logo_url: null,
  theme: null,
  currency: 'NGN',
  whatsapp_number: '2348030000000',
  status: 'live',
  ...extra,
});

describe('formatMoney', () => {
  it('major unit prints the stored number as the amount', () => {
    expect(formatMoney(285000, 'NGN', 'major')).toBe('₦285,000');
    expect(formatMoney(28500, 'NGN', 'major')).toBe('₦28,500');
  });
  it('minor unit divides by 100 exactly once', () => {
    expect(formatMoney(285000, 'NGN', 'minor')).toBe('₦2,850');
    expect(formatMoney(2850000, 'NGN', 'minor')).toBe('₦28,500');
  });
});

describe('resolvePriceUnit', () => {
  it('a database value wins over the slug map', () => {
    expect(resolvePriceUnit({ slug: 'priscofresh-test-2026-12', dbUnit: 'major', prices: [250000] }).unit).toBe('major');
    expect(resolvePriceUnit({ slug: 'velora-hair', dbUnit: 'minor', prices: [285000] }).unit).toBe('minor');
  });
  it('declared kobo stores stay kobo, declared naira stores are naira', () => {
    expect(resolvePriceUnit({ slug: 'priscofresh-test-2026-12', prices: [250000] }).unit).toBe('minor');
    expect(resolvePriceUnit({ slug: 'velora-hair', prices: [285000] }).unit).toBe('major');
  });
  it('an unknown store resolves to naira, what the admin writes', () => {
    expect(resolvePriceUnit({ slug: 'some-new-shop', prices: [12345] }).unit).toBe('major');
  });
});

describe('a kobo store renders kobo (PriscoFresh convention)', () => {
  const s = store('priscofresh-test-2026-12');
  const rows = [product('p1', 'Tomatoes (basket)', 250000), product('p2', 'Peppers (kg)', 450000)];
  const vm = buildViewModel(s, rows as any, { resolution: {} } as any);

  it('unit is kobo and the label divides by 100', () => {
    expect(vm.priceUnit).toBe('minor');
    expect(vm.products.map((p) => p.priceLabel)).toEqual(['₦2,500', '₦4,500']);
  });

  it('the WhatsApp order text carries the same amount as the page', () => {
    const url = tryCartUrl({
      storeName: vm.name,
      lines: [{ id: 'p1', name: 'Tomatoes (basket)', price: 250000, qty: 1, currency: 'NGN' }],
      currency: vm.currency,
      priceUnit: vm.priceUnit,
      number: vm.whatsapp.number,
    } as any)!;
    expect(decodeURIComponent(url)).toContain('₦2,500');
  });
});

describe('a naira store renders naira (Velora convention)', () => {
  const s = store('velora-hair');
  const rows = [product('p1', 'Adaeze Bone Straight Lace Front', 285000)];
  const vm = buildViewModel(s, rows as any, { resolution: {} } as any);

  it('unit is major and the label is the stored amount', () => {
    expect(vm.priceUnit).toBe('major');
    expect(vm.products[0].priceLabel).toBe('₦285,000');
  });

  it('the WhatsApp order text carries ₦285,000, never ₦2,850', () => {
    const url = tryCartUrl({
      storeName: vm.name,
      lines: [{ id: 'p1', name: 'Adaeze Bone Straight Lace Front', price: 285000, qty: 1, currency: 'NGN' }],
      currency: vm.currency,
      priceUnit: vm.priceUnit,
      number: vm.whatsapp.number,
    } as any)!;
    const text = decodeURIComponent(url);
    expect(text).toContain('₦285,000');
    expect(text).not.toContain('₦2,850');
  });
});

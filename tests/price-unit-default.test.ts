/**
 * Regression: the DEFAULT price unit for a store that is not declared.
 *
 * Reported by the owner: a product priced 50,000 in the admin showed around
 * 500 on the live store. Root cause was the resolver's fallback, which treated
 * every unknown slug as kobo and divided the stored number by 100. The admin
 * stores the naira amount as typed, so an unknown store's number is already
 * the amount.
 *
 * These cases use the real rows read from the live project on 2026-12-12 so a
 * future change to the default cannot silently re-break them:
 *   scarves-by-nita   50000            -> ₦50,000   (owner-typed 50,000)
 *   me-big-men        285000/310000    -> ₦285,000 / ₦310,000
 *   jolly-boys        3000 / was 6000  -> ₦3,000 / ₦6,000
 *   priscofresh*      250000           -> ₦2,500    (declared kobo, unchanged)
 */

import { describe, expect, it } from 'vitest';
import { formatMoney } from '../src/lib/format';
import { resolvePriceUnit, FALLBACK_UNIT, declaredUnits } from '../src/config/price-units';
import { buildViewModel } from '../src/lib/view-model';
import { tryCartUrl } from '../src/lib/cart';

const product = (id: string, name: string, price: number, priceWas: number | null = null) => ({
  store_id: 's',
  id,
  name,
  description: null,
  price,
  price_was: priceWas,
  currency: 'NGN',
  category: 'Pieces',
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

describe('price unit fallback', () => {
  it('the fallback unit is the naira amount, not kobo', () => {
    expect(FALLBACK_UNIT).toBe('major');
  });

  it('an undeclared store resolves to major', () => {
    expect(resolvePriceUnit({ slug: 'scarves-by-nita', prices: [50000] })).toEqual({
      unit: 'major',
      source: 'default',
    });
    expect(resolvePriceUnit({ slug: 'some-new-shop', prices: [12345] }).unit).toBe('major');
  });

  it('declared kobo stores are still kobo, and a database value still wins', () => {
    expect(resolvePriceUnit({ slug: 'priscofresh-test-2026-12' }).unit).toBe('minor');
    expect(resolvePriceUnit({ slug: 'priscofresh-test-2026-12', dbUnit: 'major' }).unit).toBe('major');
    expect(declaredUnits().some((row) => row.unit === 'minor')).toBe(true);
  });
});

describe('scarves-by-nita renders the typed 50,000 (owner report)', () => {
  const vm = buildViewModel(store('scarves-by-nita'), [product('p1', 'Scarf', 50000)] as any, {
    resolution: {} as any,
  } as any);

  it('the page label is ₦50,000, never ₦500', () => {
    expect(vm.priceUnit).toBe('major');
    expect(vm.products[0].priceLabel).toBe('₦50,000');
    expect(vm.products[0].priceLabel).not.toBe('₦500');
  });

  it('the WhatsApp order text carries ₦50,000', () => {
    const url = tryCartUrl({
      storeName: vm.name,
      lines: [{ id: 'p1', name: 'Scarf', price: 50000, qty: 1, currency: 'NGN' }],
      currency: vm.currency,
      priceUnit: vm.priceUnit,
      number: vm.whatsapp.number,
    } as any)!;
    expect(decodeURIComponent(url)).toContain('₦50,000');
  });
});

describe('other undeclared live stores (me-big-men, jolly-boys)', () => {
  const mbm = buildViewModel(
    store('me-big-men'),
    [
      product('a', 'Adaeze Bone Straight Lace Front', 285000, 320000),
      product('b', 'Mimi Body Wave Lace Front', 310000),
    ] as any,
    { resolution: {} as any } as any,
  );

  it('me-big-men prices are naira amounts, not hundreds', () => {
    expect(mbm.priceUnit).toBe('major');
    expect(mbm.products.map((p) => p.priceLabel)).toEqual(['₦285,000', '₦310,000']);
  });

  it('me-big-men compare-at is ₦320,000', () => {
    const labels = mbm.products.map((p: any) => p.priceWasLabel).filter(Boolean);
    expect(labels).toContain('₦320,000');
  });

  it('jolly-boys is ₦3,000 with a ₦6,000 compare-at', () => {
    const jb = buildViewModel(store('jolly-boys'), [product('c', 'OG sweet boy', 3000, 6000)] as any, {
      resolution: {} as any,
    } as any);
    expect(jb.products[0].priceLabel).toBe('₦3,000');
    expect((jb.products[0] as any).priceWasLabel).toBe('₦6,000');
  });
});

describe('declared conventions are untouched', () => {
  const neria = buildViewModel(
    store('neria-skin'),
    [product('n1', 'Cloud Cleansing Gel', 28500, 34000)] as any,
    { resolution: {} as any } as any,
  );
  const velora = buildViewModel(
    store('velora-hair-growth'),
    [product('v1', 'Adaeze Bone Straight Lace Front', 285000)] as any,
    { resolution: {} as any } as any,
  );
  const prisco = buildViewModel(
    store('priscofresh-test-2026-12'),
    [product('k1', 'Tomatoes (basket)', 250000)] as any,
    { resolution: {} as any } as any,
  );

  it('neria renders whole naira', () => {
    expect(neria.products[0].priceLabel).toBe('₦28,500');
  });
  it('velora renders whole naira', () => {
    expect(velora.products[0].priceLabel).toBe('₦285,000');
  });
  it('prisco still renders kobo', () => {
    expect(prisco.priceUnit).toBe('minor');
    expect(prisco.products[0].priceLabel).toBe('₦2,500');
  });
  it('the formatter still divides exactly once for minor', () => {
    expect(formatMoney(250000, 'NGN', 'minor')).toBe('₦2,500');
    expect(formatMoney(50000, 'NGN', 'major')).toBe('₦50,000');
  });
});

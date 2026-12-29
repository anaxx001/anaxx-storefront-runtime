import { describe, expect, it } from 'vitest';
import {
  addLine,
  buildCartMessage,
  cartLineText,
  cartTotals,
  decrement,
  increment,
  lineKey,
  readCart,
  removeLine,
  setQty,
  toLine,
  writeCart,
  type CartLine,
} from '../src/lib/cart';

const wig = { id: 'lace-wig', name: 'Lace Wig', price: 500000, priceLabel: '₦5,000.00' };
const long = [{ group: 'Length', option: '24 inch' }];
const short = [{ group: 'Length', option: '18 inch' }];

function seeded(): CartLine[] {
  return addLine([], toLine({ ...wig, selections: long }), 1);
}

describe('variant cart lines', () => {
  it('same product + same selections merges', () => {
    const first = addLine([], toLine({ ...wig, selections: long }), 1);
    const merged = addLine(first, toLine({ ...wig, selections: long }), 2);
    expect(merged).toHaveLength(1);
    expect(merged[0].qty).toBe(3);
  });

  it('same product + different selections stays separate', () => {
    const both = addLine(addLine([], toLine({ ...wig, selections: long }), 1), toLine({ ...wig, selections: short }), 1);
    expect(both).toHaveLength(2);
    expect(both.map((l) => l.selections[0].option)).toEqual(['24 inch', '18 inch']);
    expect(cartTotals(both).count).toBe(2);
  });

  it('lines without selections key off the bare product id', () => {
    expect(lineKey(toLine({ ...wig }))).toBe('lace-wig');
    expect(lineKey(toLine({ ...wig, selections: long }))).not.toBe('lace-wig');
  });

  it('quantity change on one variant leaves the other variant alone', () => {
    const both = addLine(addLine([], toLine({ ...wig, selections: long }), 1), toLine({ ...wig, selections: short }), 1);
    const target = lineKey(both[0]);
    expect(increment(both, target).map((l) => l.qty)).toEqual([2, 1]);
    expect(decrement(both, target).map((l) => l.qty)).toEqual([1, 1]);
    expect(setQty(both, target, 4).map((l) => l.qty)).toEqual([4, 1]);
  });

  it('removing one variant keeps the other', () => {
    const both = addLine(addLine([], toLine({ ...wig, selections: long }), 1), toLine({ ...wig, selections: short }), 1);
    const left = removeLine(both, lineKey(both[1]));
    expect(left).toHaveLength(1);
    expect(left[0].selections[0].option).toBe('24 inch');
  });

  it('legacy plain-id operations still work on lines with no selections', () => {
    const plain = addLine([], toLine({ ...wig }), 1);
    expect(increment(plain, 'lace-wig')[0].qty).toBe(2);
    expect(removeLine(plain, 'lace-wig')).toHaveLength(0);
  });

  it('selections survive storage round-trip and legacy rows load', () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
      removeItem: (k: string) => void store.delete(k),
    };
    const both = addLine(addLine([], toLine({ ...wig, selections: long }), 1), toLine({ ...wig, selections: short }), 2);
    writeCart(storage, 'demo', both);
    expect(readCart(storage, 'demo').map((l) => l.selections[0].option)).toEqual(['24 inch', '18 inch']);
    store.set('anaxx:cart:v1:legacy', JSON.stringify([{ id: 'lace-wig', name: 'Lace Wig', price: 500000, qty: 2 }]));
    const legacy = readCart(storage, 'legacy');
    expect(legacy).toHaveLength(1);
    expect(legacy[0].selections).toEqual([]);
    expect(legacy[0].qty).toBe(2);
  });

  it('whatsapp text keeps options, adjusted prices and totals', () => {
    const both = addLine(addLine([], toLine({ ...wig, selections: long, price: 620000 }), 1), toLine({ ...wig, selections: short, price: 500000 }), 2);
    const line = cartLineText(both[0]);
    expect(line).toContain('Lace Wig');
    expect(line).toContain('Length: 24 inch');
    expect(line).toContain('x1');
    const message = buildCartMessage({ storeName: 'Ana Store', lines: both, priceUnit: 'minor' });
    expect(message).toContain('Length: 24 inch');
    expect(message).toContain('Length: 18 inch');
    expect(message).toContain('x2');
    expect(message).toContain('Total:');
    // 620000 + 2 * 500000 = 1,620,000 minor units
    expect(cartTotals(both).total).toBe(1620000);
    expect(message).toContain('₦16,200');
  });

  it('a product with no variants still round-trips', () => {
    const plain = addLine([], toLine({ id: 'soap', name: 'Shea Soap', price: 150000, priceLabel: '₦1,500.00' }), 2);
    const message = buildCartMessage({ storeName: 'Ana Store', lines: plain, priceUnit: 'minor' });
    expect(message).toContain('Shea Soap x2');
    expect(plain[0].selections).toEqual([]);
  });
});

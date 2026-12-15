
import { describe, expect, it } from 'vitest';
import { buildOrderUrl, MissingWhatsAppNumber, normaliseWhatsAppNumber } from '../src/lib/whatsapp';
import { wigWhatsapp } from '../src/wig/bridge';

describe('whatsapp number normalisation', () => {
  it('handles the formats actually stored in the database', () => {
    expect(normaliseWhatsAppNumber('07031234567')).toBe('2347031234567');
    expect(normaliseWhatsAppNumber('+234 703 123 4567')).toBe('2347031234567');
    expect(normaliseWhatsAppNumber('2347031234567')).toBe('2347031234567');
    expect(normaliseWhatsAppNumber('0802 222 3333')).toBe('2348022223333');
    expect(normaliseWhatsAppNumber(2347031234567)).toBe('2347031234567');
  });

  it('refuses implausible values instead of producing a broken link', () => {
    for (const bad of [null, undefined, '', '   ', '0', 'abc', '12345', '000000000000']) {
      expect(normaliseWhatsAppNumber(bad), String(bad)).toBeNull();
    }
  });

  it('normalises local numbers before the wig template builds its checkout link', () => {
    expect(wigWhatsapp('0703 123 4567')).toBe('2347031234567');
    expect(wigWhatsapp('+234 703 123 4567')).toBe('2347031234567');
    expect(wigWhatsapp('not a number')).toBe('');
  });
});

describe('order URL', () => {
  it('uses store A number and prefilled product + price', () => {
    const url = buildOrderUrl({
      number: '07031234567',
      storeName: 'Velora Hair',
      productName: 'Silk Repair Serum',
      priceLabel: '₦12,000',
    });
    expect(url.startsWith('https://wa.me/2347031234567?text=')).toBe(true);
    const text = new URL(url).searchParams.get('text') as string;
    expect(text).toContain('Silk Repair Serum');
    expect(text).toContain('₦12,000');
    expect(text).toContain('Velora Hair');
  });

  it('produces a different number for a different store', () => {
    const a = buildOrderUrl({ number: '07031234567', storeName: 'A', productName: 'X', priceLabel: '₦1' });
    const b = buildOrderUrl({ number: '08022223333', storeName: 'B', productName: 'X', priceLabel: '₦1' });
    expect(a).toContain('wa.me/2347031234567');
    expect(b).toContain('wa.me/2348022223333');
    expect(a).not.toBe(b);
  });

  it('encodes spaces, ampersands, quotes, emoji and newlines safely', () => {
    const url = buildOrderUrl({
      number: '07031234567',
      storeName: 'Néria Skin',
      productName: 'Rose & Oud "Deluxe" 50ml ✨',
      priceLabel: '₦12,000',
    });
    const q = url.split('?text=')[1];
    expect(q).not.toMatch(/[ "]/);
    expect(q).not.toMatch(/&(?!amp;)/);
    const text = new URL(url).searchParams.get('text') as string;
    expect(text).toContain('Rose & Oud "Deluxe" 50ml ✨');
    expect(text).toContain('\n');
  });

  it('throws rather than falling back to another number', () => {
    expect(() => buildOrderUrl({ number: null, storeName: 'A', productName: 'X', priceLabel: '₦1' }))
      .toThrow(MissingWhatsAppNumber);
    expect(() => buildOrderUrl({ number: 'nope', storeName: 'A', productName: 'X', priceLabel: '₦1' }))
      .toThrow(MissingWhatsAppNumber);
    expect(() => buildOrderUrl({ number: '000000000000', storeName: 'A', productName: 'X' }))
      .toThrow(MissingWhatsAppNumber);
  });
});

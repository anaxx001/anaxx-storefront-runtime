const SYMBOLS: Record<string, string> = {
  NGN: '₦',
  USD: '$',
  GBP: '£',
  EUR: '€',
  GHS: 'GH₵',
  KES: 'KSh',
  ZAR: 'R',
  CAD: 'CA$',
  AED: 'AED ',
};

export function currencySymbol(currency: string | null | undefined): string {
  const code = (currency || 'NGN').toUpperCase();
  return SYMBOLS[code] ?? code + ' ';
}

export function formatMinor(minor: number, currency: string | null | undefined): string {
  if (!Number.isFinite(minor)) return '';
  const symbol = currencySymbol(currency);
  const value = minor / 100;
  // Prices are whole naira in practice; drop ".00" but keep real decimals.
  const rounded = Math.round(value * 100) / 100;
  const text =
    Number.isInteger(rounded) || Math.abs(rounded - Math.round(rounded)) < 0.005
      ? Math.round(rounded).toLocaleString('en-NG')
      : rounded.toLocaleString('en-NG', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return `${symbol}${text}`;
}

/** Discount percentage for a sale badge, or null. */
export function discountPercent(price: number, priceWas: number | null | undefined): number | null {
  if (!priceWas || priceWas <= price) return null;
  const pct = Math.round(((priceWas - price) / priceWas) * 100);
  return pct > 0 ? pct : null;
}

/** Two initials for the failed-image fallback tile. */
export function initials(name: string): string {
  const words = (name || '?').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '?';
  const first = words[0][0] ?? '';
  const second = words.length > 1 ? words[words.length - 1][0] ?? '' : words[0][1] ?? '';
  return (first + second).toUpperCase();
}

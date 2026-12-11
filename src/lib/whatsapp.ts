/**
 * WhatsApp ordering.
 *
 * The number ALWAYS comes from the stores row at runtime. There is no
 * fallback number anywhere in this codebase: if a store has no usable number,
 * the order button is rendered as unavailable instead of silently messaging
 * someone else's phone (which is how a "hardcoded number" bug shows up).
 */

export class MissingWhatsAppNumber extends Error {
  constructor() {
    super('store has no usable whatsapp_number');
    this.name = 'MissingWhatsAppNumber';
  }
}

/**
 * Normalise a stored number to international digits (no +, no spaces).
 * Handles the Nigerian formats actually in the database:
 *   07031234567      → 2347031234567
 *   +234 703 123 4567 → 2347031234567
 *   2347031234567    → 2347031234567
 * Returns null for anything that is not a plausible number, so a bad row can
 * never produce a broken wa.me link.
 */
export function normaliseWhatsAppNumber(raw: unknown): string | null {
  if (typeof raw !== 'string' && typeof raw !== 'number') return null;
  let digits = String(raw).replace(/[^\d]/g, '');
  if (!digits) return null;
  if (digits.startsWith('00')) digits = digits.slice(2);
  if (digits.startsWith('0')) {
    // Local format: drop the trunk 0 and add the country code.
    digits = '234' + digits.slice(1);
  } else if (digits.length === 10 && /^[789]/.test(digits)) {
    // Local mobile without trunk 0.
    digits = '234' + digits;
  }
  if (digits.length < 10 || digits.length > 15) return null;
  if (/^0+$/.test(digits)) return null;
  // Require a real leading digit per country block, so 0000000000 or a row
  // full of zeros can never become a wa.me link to a stranger.
  const national = digits.startsWith('234') ? digits.slice(3) : digits.slice(-10);
  if (!/^[1-9]/.test(national)) return null;
  return digits;
}

export interface OrderLinkInput {
  number: unknown;
  storeName: string;
  productName: string;
  /** Already formatted for display, e.g. ₦285,000 */
  priceLabel?: string | null;
  /** Optional product URL appended as context. */
  url?: string | null;
}

/** Human message body that gets prefilled in WhatsApp. */
export function buildOrderMessage(input: OrderLinkInput): string {
  const name = (input.productName || 'this item').trim();
  const store = (input.storeName || 'your store').trim();
  const price = (input.priceLabel || '').trim();
  const lines = [`Hello ${store}, I'd like to order:`, ''];
  lines.push(price ? `${name} (${price})` : name);
  if (input.url) {
    lines.push('', input.url);
  }
  lines.push('', 'Is this available?');
  return lines.join('\n');
}

/**
 * wa.me URL. encodeURIComponent is applied to the message; newlines become
 * %0A, spaces %20, and non-ASCII currency symbols are percent-encoded as UTF-8.
 */
export function buildOrderUrl(input: OrderLinkInput): string {
  const number = normaliseWhatsAppNumber(input.number);
  if (!number) throw new MissingWhatsAppNumber();
  const text = buildOrderMessage(input);
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/** Non-throwing variant for rendering: null means "button unavailable". */
export function tryOrderUrl(input: OrderLinkInput): string | null {
  try {
    return buildOrderUrl(input);
  } catch {
    return null;
  }
}

export interface EnquiryLinkInput {
  number: unknown;
  storeName: string;
  productName: string;
  url?: string | null;
}

/**
 * Price enquiry. Used when a product has no price on the row: the customer asks
 * for the price instead of being shown a made-up number.
 */
export function buildEnquiryMessage(input: EnquiryLinkInput): string {
  const name = (input.productName || 'this item').trim();
  const store = (input.storeName || 'your store').trim();
  const lines = [`Hello ${store}, how much is ${name}?`, '', 'The price is not shown on your page yet.'];
  if (input.url) lines.push('', input.url);
  lines.push('', 'Please send the price and how I can order.');
  return lines.join('\n');
}

export function buildEnquiryUrl(input: EnquiryLinkInput): string {
  const number = normaliseWhatsAppNumber(input.number);
  if (!number) throw new MissingWhatsAppNumber();
  return `https://wa.me/${number}?text=${encodeURIComponent(buildEnquiryMessage(input))}`;
}

/** Any free-text link to the store's own number. Null when the row has no number. */
export function buildTextUrl(number: unknown, text: string): string | null {
  const n = normaliseWhatsAppNumber(number);
  if (!n) return null;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

/** Store-level contact link (footer / header CTA) with no product context. */
export function buildStoreContactUrl(number: unknown, storeName: string): string | null {
  const n = normaliseWhatsAppNumber(number);
  if (!n) return null;
  const text = `Hello ${storeName.trim()}, I'd like to ask about your store.`;
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
}

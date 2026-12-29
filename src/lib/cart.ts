/**
 * Cart model. Pure functions only: no DOM, no storage object, no network.
 *
 * The cart is client-side and there is no cart table. State lives in
 * localStorage under a key that includes the store slug, so one store's cart
 * can never be read (or shown) under another store's storefront:
 *
 *   anaxx:cart:v1:<slug>
 *
 * Every total in this module is in MINOR units, matching the prices stored on
 * store_products. A product row with a null price is kept in the cart as a
 * line with price null: it can be counted, listed and sent for a quote, but it
 * can never contribute to a money total, because there is no number to add.
 */

import { formatMoney } from './format';
import type { PriceUnit } from '../config/price-units';
import { MissingWhatsAppNumber, normaliseWhatsAppNumber } from './whatsapp';

export const CART_KEY_PREFIX = 'anaxx:cart:v1:';
export const MAX_QTY = 99;

export interface CartLine {
  id: string;
  name: string;
  /** minor units, or null when the row has no price. Never coerced to 0. */
  price: number | null;
  /** How the price was shown on the product page, e.g. ₦61,000. */
  priceLabel: string;
  qty: number;
  /** Selected product options, retained through storage and WhatsApp checkout. */
  selections: Array<{ group: string; option: string }>;
}

export interface CartTotals {
  /** units in the cart (sum of qty) */
  count: number;
  lines: number;
  /** units on priced lines */
  pricedCount: number;
  /** units on unpriced lines */
  unpricedCount: number;
  /** minor units. Only priced lines contribute. */
  total: number;
  hasUnpriced: boolean;
  /** every line is priced, so the total is a complete quote */
  complete: boolean;
}

/** Storage key for a store. Slug is required: there is no cross-store bucket. */
export function cartStorageKey(slug: string): string {
  const clean = (slug || '').trim().toLowerCase();
  if (!clean) throw new Error('cartStorageKey needs a store slug');
  return `${CART_KEY_PREFIX}${clean}`;
}

export function clampQty(qty: number): number {
  if (!Number.isFinite(qty)) return 1;
  const n = Math.trunc(qty);
  if (n < 1) return 1;
  return n > MAX_QTY ? MAX_QTY : n;
}

function isPriced(price: unknown): price is number {
  return typeof price === 'number' && Number.isFinite(price) && price > 0;
}

export interface CartLineInput {
  id: string;
  name: string;
  price: number | null;
  priceLabel?: string;
  qty?: number;
  /** What the number means for this store; see src/config/price-units.ts. */
  priceUnit?: PriceUnit;
  currency?: string;
  selections?: Array<{ group: string; option: string }>;
}

/**
 * Normalise anything coming from storage or the page into a clean line.
 *
 * `priceLabel` is the label the server already rendered, so it is trusted when
 * present. The `formatMoney` fallback only exists for legacy storage rows and
 * follows the same per-store unit as the page, never a bare /100.
 */
export function toLine(input: CartLineInput): CartLine {
  const price = isPriced(input.price) ? input.price : null;
  return {
    id: String(input.id),
    name: String(input.name || '').trim(),
    price,
    priceLabel:
      price == null
        ? ''
        : String(input.priceLabel || formatMoney(price, input.currency || 'NGN', input.priceUnit || 'minor')),
    qty: clampQty(input.qty ?? 1),
    selections: Array.isArray(input.selections) ? input.selections
      .filter((s) => s && typeof s.group === 'string' && typeof s.option === 'string')
      .map((s) => ({ group: s.group.trim(), option: s.option.trim() }))
      .filter((s) => s.group && s.option) : [],
  };
}

/** Add one unit (or n) of a product. Same id merges, never duplicates. */
export function addLine(lines: CartLine[], input: CartLineInput, qty = 1): CartLine[] {
  const next = toLine(input);
  const add = clampQty(qty);
  const selectionKey = JSON.stringify(next.selections);
  const at = lines.findIndex((l) => l.id === next.id && JSON.stringify(l.selections ?? []) === selectionKey);
  if (at === -1) return [...lines, { ...next, qty: add }];
  const merged = lines.slice();
  merged[at] = { ...lines[at], qty: clampQty(lines[at].qty + add) };
  return merged;
}

/**
 * Identity of ONE cart line: the product plus its exact selections.
 *
 * Two lines of the same product with different options must be independent, so
 * every line-level operation (qty change, remove) targets a key, never a bare
 * product id. A line with no selections keeps the plain product id as its key,
 * which is what every older cart payload and wishlist line already stores.
 */
export function lineKey(line: { id: string; selections?: Array<{ group: string; option: string }> }): string {
  const selections = Array.isArray(line.selections) ? line.selections : [];
  if (!selections.length) return String(line.id);
  return `${line.id}|${JSON.stringify(selections)}`;
}

function matches(line: CartLine, target: string): boolean {
  return lineKey(line) === target;
}

/** Set an exact quantity. 0 or less removes the line. */
export function setQty(lines: CartLine[], target: string, qty: number): CartLine[] {
  const n = Math.trunc(qty);
  if (!Number.isFinite(n) || n <= 0) return removeLine(lines, target);
  return lines.map((l) => (matches(l, target) ? { ...l, qty: clampQty(n) } : l));
}

export function increment(lines: CartLine[], target: string, by = 1): CartLine[] {
  return lines.map((l) => (matches(l, target) ? { ...l, qty: clampQty(l.qty + by) } : l));
}

export function decrement(lines: CartLine[], target: string, by = 1): CartLine[] {
  return lines.map((l) => (matches(l, target) ? { ...l, qty: clampQty(l.qty - by) } : l));
}

export function removeLine(lines: CartLine[], target: string): CartLine[] {
  return lines.filter((l) => !matches(l, target));
}

/** Unpriced lines sort after priced ones so the quote reads top-down. */
export function cartTotals(lines: CartLine[]): CartTotals {
  let count = 0;
  let pricedCount = 0;
  let unpricedCount = 0;
  let total = 0;
  for (const line of lines) {
    const qty = clampQty(line.qty);
    count += qty;
    if (isPriced(line.price)) {
      pricedCount += qty;
      total += line.price * qty;
    } else {
      unpricedCount += qty;
    }
  }
  return {
    count,
    lines: lines.length,
    pricedCount,
    unpricedCount,
    total,
    hasUnpriced: unpricedCount > 0,
    complete: lines.length > 0 && unpricedCount === 0,
  };
}

export function lineTotal(line: CartLine): number | null {
  return isPriced(line.price) ? line.price * clampQty(line.qty) : null;
}

/* ── storage ──────────────────────────────────────────────────────────── */

export interface CartStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function parseLines(raw: string | null): CartLine[] {
  if (!raw) return [];
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(data)) return [];
  const out: CartLine[] = [];
  for (const row of data) {
    if (!row || typeof row !== 'object') continue;
    const r = row as Record<string, unknown>;
    if (typeof r.id !== 'string' || !r.id) continue;
    out.push(
      toLine({
        id: r.id,
        name: typeof r.name === 'string' ? r.name : '',
        price: typeof r.price === 'number' ? r.price : null,
        priceLabel: typeof r.priceLabel === 'string' ? r.priceLabel : '',
        qty: typeof r.qty === 'number' ? r.qty : 1,
        selections: Array.isArray(r.selections) ? r.selections as Array<{group:string;option:string}> : [],
      })
    );
  }
  return out;
}

/** Read a store's cart. A corrupt or foreign payload reads as empty. */
export function readCart(storage: CartStorage, slug: string): CartLine[] {
  try {
    return parseLines(storage.getItem(cartStorageKey(slug)));
  } catch {
    return [];
  }
}

export function writeCart(storage: CartStorage, slug: string, lines: CartLine[]): void {
  const key = cartStorageKey(slug);
  try {
    if (!lines.length) {
      storage.removeItem(key);
      return;
    }
    storage.setItem(
      key,
      JSON.stringify(
        lines.map((l) => ({ id: l.id, name: l.name, price: l.price, priceLabel: l.priceLabel, qty: l.qty, selections: l.selections ?? [] }))
      )
    );
  } catch {
    // Private mode / quota: the cart stays in memory for this page view.
  }
}

/* ── WhatsApp checkout ────────────────────────────────────────────────── */

export interface CartMessageInput {
  storeName: string;
  lines: CartLine[];
  currency?: string;
  /** What the line prices mean: 'major' naira, 'minor' kobo. Defaults to minor. */
  priceUnit?: PriceUnit;
}

/** One line of the message: "Name x2 - ₦114,000" or "Name x2 - price to confirm". */
export function cartLineText(line: CartLine, currency = 'NGN', priceUnit: PriceUnit = 'minor'): string {
  const qty = clampQty(line.qty);
  const total = lineTotal(line);
  const money = total == null ? 'price to confirm' : formatMoney(total, currency, priceUnit);
  const selected = (line.selections ?? []).map((s) => `${s.group}: ${s.option}`).join(', ');
  return `${line.name.trim() || 'Item'}${selected ? ` (${selected})` : ''} x${qty} - ${money}`;
}

/**
 * The message prefilled in WhatsApp for a whole cart.
 * Plain text with newlines; buildCartUrl percent-encodes it.
 */
export function buildCartMessage(input: CartMessageInput): string {
  const store = (input.storeName || 'your store').trim();
  const currency = input.currency || 'NGN';
  const priceUnit: PriceUnit = input.priceUnit || 'minor';
  const totals = cartTotals(input.lines);
  const body = input.lines.map((l) => cartLineText(l, currency, priceUnit));
  const out = [`Hello ${store}, I'd like to order:`, '', ...body];
  if (totals.pricedCount > 0) out.push('', `Total: ${formatMoney(totals.total, currency, priceUnit)}`);
  if (totals.hasUnpriced) {
    out.push(
      '',
      totals.pricedCount > 0
        ? 'Please confirm the price on the item(s) marked "price to confirm".'
        : 'Please send me the price for these.'
    );
  }
  out.push('', 'Thank you.');
  return out.join('\n');
}

export interface CartCheckoutInput extends CartMessageInput {
  /** The store's own whatsapp_number, straight from its row. */
  number: unknown;
}

/**
 * The single checkout link: wa.me to THIS store's number with the cart message.
 * Throws MissingWhatsAppNumber (never a fallback number) when the row has none.
 */
export function buildCartUrl(input: CartCheckoutInput): string {
  const number = normaliseWhatsAppNumber(input.number);
  if (!number) throw new MissingWhatsAppNumber();
  return `https://wa.me/${number}?text=${encodeURIComponent(buildCartMessage(input))}`;
}

/** Non-throwing variant: null means "checkout unavailable". */
export function tryCartUrl(input: CartCheckoutInput): string | null {
  try {
    return buildCartUrl(input);
  } catch {
    return null;
  }
}

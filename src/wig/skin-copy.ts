/**
 * Per-store copy for the SKINCARE GROWTH master template.
 *
 * The approved template compiles its marketing copy (src/config/brand.ts) into
 * the JS bundle as string literals. The port keeps those files untouched, so the
 * copy is swapped on the way out: every sample line below is replaced by the
 * store's own wording when the store supplies it, and left as the template's own
 * line (brand tokens substituted, see src/wig/skin.ts) when it does not.
 *
 * Where the template's line is sample-only rather than brand-only (a delivery
 * threshold in the sample tenant's currency, for example) there is a neutral
 * fallback: a line that claims nothing a store has not confirmed.
 *
 * How a store supplies copy, either shape works, because the admin writes the
 * theme JSON and both are plain strings in it:
 *   { "copy": { "heroHeading": "…", "announcement": "…" } }
 *   { "copy_heroHeading": "…", "copy_announcement": "…" }
 */

import { parsePalette } from '../lib/theme';

export interface SkinCopyEntry {
  /** Key the store uses in its theme JSON. */
  key: string;
  /** The sample literal compiled into the template bundle, byte for byte. */
  sample: string;
  /** Used only when the store supplies nothing and the sample line is not
   *  honest for a different store. Absent = keep the template's own line. */
  fallback?: string;
  /** What the line is, so the admin editor can label it. */
  label: string;
}

export const SKIN_COPY: SkinCopyEntry[] = [
  {
    key: 'announcement',
    sample: 'Complimentary delivery on orders over ₦50,000 — this week only.',
    fallback: 'Order support is available on WhatsApp during business hours.',
    label: 'Announcement bar',
  },
  {
    key: 'heroEyebrow',
    sample: 'Radiant · Healthy · Confident',
    fallback: 'Everyday skincare, thoughtfully chosen',
    label: 'Hero eyebrow',
  },
  {
    key: 'heroHeadline',
    sample: 'Premium Skincare for\nYour Natural Glow',
    fallback: 'Skincare for\nyour everyday routine',
    label: 'Hero headline',
  },
  {
    key: 'heroSubtext',
    sample:
      'Skincare that cares. Results you’ll love — a considered edit of everyday essentials, chosen for the way you actually live.',
    label: 'Hero paragraph',
  },
  {
    key: 'floatingTitle',
    sample: 'Thoughtful care, beautifully simple.',
    label: 'Hero floating card title',
  },
  {
    key: 'floatingText',
    sample: 'Skincare essentials chosen for how they feel, fit, and support your everyday glow.',
    label: 'Hero floating card text',
  },
  {
    key: 'floatingLabel',
    sample: 'The Aureum Ritual',
    label: 'Hero floating card label',
  },
  {
    key: 'promoEyebrow',
    sample: 'The Everyday Edit',
    label: 'Promo band eyebrow',
  },
  {
    key: 'promoHeading',
    sample: 'Build a routine you’ll look forward to.',
    label: 'Promo band heading',
  },
  {
    key: 'promoText',
    sample:
      'From gentle cleansers to daily protection, explore essentials chosen for the way you actually live.',
    label: 'Promo band text',
  },
  {
    key: 'storyEyebrow',
    sample: 'Our Philosophy',
    label: 'Brand story eyebrow',
  },
  {
    key: 'storyHeading',
    sample: 'A More Thoughtful Approach to Skincare.',
    label: 'Brand story heading',
  },
  {
    key: 'newsletterHeading',
    sample: 'A little care, in your inbox.',
    label: 'Newsletter heading',
  },
  {
    key: 'newsletterText',
    sample:
      'Be the first to hear about new arrivals, curated edits, and skincare notes from AUREUM SKIN.',
    label: 'Newsletter text',
  },
  {
    key: 'orderNote',
    sample: 'Orders are confirmed manually via WhatsApp. Prices include applicable taxes.',
    label: 'Footer order note',
  },
  {
    key: 'whatsappNote',
    sample: 'Orders are confirmed manually via WhatsApp during business hours.',
    label: 'WhatsApp note',
  },
  {
    key: 'storyParagraph1',
    sample: 'AUREUM SKIN was created around a simple belief: skincare should feel considered, not complicated. We bring together a curated selection of essentials designed to fit naturally into your daily routine.',
    label: 'Brand story paragraph 1',
  },
  {
    key: 'storyParagraph2',
    sample: 'Every product in our collection is chosen with care — for how it feels, how it fits, and how it supports the quiet confidence that comes from looking after yourself well.',
    label: 'Brand story paragraph 2',
  },
  {
    key: 'heroPrimaryCta',
    sample: 'Explore the Collection',
    label: 'Hero primary button',
  },
  {
    key: 'heroSecondaryCta',
    sample: 'Discover Your Routine',
    label: 'Hero secondary button',
  },
  {
    key: 'storyCta',
    sample: 'Read Our Story',
    label: 'Brand story button',
  },
  {
    key: 'promoCta',
    sample: 'Shop the Collection',
    label: 'Promotion button',
  },
  {
    key: 'newsletterEyebrow',
    sample: 'Stay in Touch',
    label: 'Newsletter eyebrow',
  },
  {
    key: 'newsletterSuccessNote',
    sample: 'Your email app will open to confirm your subscription request.',
    label: 'Newsletter success note',
  },
  {
    key: 'newsletterPrivacyNote',
    sample: 'No spam, ever. Just thoughtful skincare notes.',
    label: 'Newsletter privacy note',
  },
];

/** True only for freshly created stores that must not inherit demo marketing copy. */
export function isBlankCopyTheme(themeRaw: unknown): boolean {
  let raw: unknown = themeRaw;
  if (typeof raw === 'string' && raw.trim().startsWith('{')) {
    try { raw = JSON.parse(raw); } catch { return false; }
  }
  return !!raw && typeof raw === 'object' && (raw as Record<string, unknown>).blankCopy === true;
}

/** Values the store supplied itself, keyed by copy key. */
export function suppliedCopy(themeRaw: unknown): Record<string, string> {
  const p = parsePalette(themeRaw);
  const out: Record<string, string> = {};
  for (const entry of SKIN_COPY) {
    const direct = p[`copy_${entry.key}`];
    if (typeof direct === 'string') out[entry.key] = direct.trim();
  }
  // Nested { copy: {…} } is the shape the admin's copy editor writes.
  const nestedRaw = p.copy;
  if (typeof nestedRaw === 'string' && nestedRaw.trim().startsWith('{')) {
    try {
      const nested = JSON.parse(nestedRaw) as Record<string, unknown>;
      for (const entry of SKIN_COPY) {
        const v = nested[entry.key];
        // A nested value never overwrites a flat one, but either is fine.
        if (typeof v === 'string' && !(entry.key in out)) out[entry.key] = v.trim();
      }
    } catch {
      /* a malformed copy blob is ignored rather than taking the page down */
    }
  }
  return out;
}

/**
 * The replacements to apply to the served bundle: sample literal -> store text.
 * A store that supplies nothing still gets the neutral fallback where one
 * exists, so no store ever ships another store's delivery claim.
 */
export function suppliedCopyFor(themeRaw: unknown): Record<string, string> {
  return suppliedCopy(themeRaw);
}

export function skinCopyReplacements(themeRaw: unknown): Array<{ sample: string; value: string }> {
  const own = suppliedCopy(themeRaw);
  const blank = isBlankCopyTheme(themeRaw);
  const out: Array<{ sample: string; value: string }> = [];
  const blankUiDefaults: Record<string, string> = {
    heroPrimaryCta: 'Shop now',
    heroSecondaryCta: 'Browse products',
    storyCta: 'Our story',
    promoCta: 'Shop now',
  };
  for (const entry of SKIN_COPY) {
    const value = blank
      ? (own[entry.key] ?? blankUiDefaults[entry.key] ?? '')
      : (own[entry.key] ?? entry.fallback);
    const explicitlySet = Object.prototype.hasOwnProperty.call(own, entry.key);
    if (typeof value === 'string' && (blank || explicitlySet || (value.length > 0 && value !== entry.sample))) {
      out.push({ sample: entry.sample, value });
    }
  }
  return out;
}

/**
 * The skincare STARTER master is a different build of the same brand, so a
 * handful of its literals differ by a word or two from the growth build's. A
 * literal that does not match byte for byte is never replaced, which is why the
 * starter's hero paragraph ignored the store's own text. These are the starter's
 * exact sample lines, keyed by the same copy key.
 */
export const SKIN_STARTER_SAMPLES: Record<string, string> = {
  announcement: 'Complimentary delivery on orders over ₦50,000.',
  heroEyebrow: 'Radiant · Healthy · Confident',
  heroHeadline: 'Premium Skincare for\nYour Natural Glow',
  heroSubtext: 'A considered edit of everyday skincare essentials, chosen for the way you actually live.',
  heroPrimaryCta: 'Shop Now',
  heroImageAlt: 'A woman with radiant skin and a soft towel wrap, gently touching her face',
  benefit1Title: 'Thoughtfully Curated',
  benefit1Text: 'A considered edit of everyday essentials.',
  benefit2Title: 'Personal Order Support',
  benefit2Text: 'Every order confirmed with you on WhatsApp.',
  benefit3Title: 'Delivery Nationwide',
  benefit3Text: 'Timelines agreed before your order is finalised.',
  featuredEyebrow: 'The Essentials',
  featuredTitle: 'A considered edit.',
  featuredDesc: 'A small, deliberate selection for your daily ritual.',
  collectionEyebrow: 'The Collection',
  collectionTitle: 'Shop All Skincare',
  collectionDesc: 'Essential products for every step of your ritual, from cleanse to protect.',
  bagEyebrow: 'Your Selection',
  bagTitle: 'Shopping Bag',
  bagEmptyTitle: 'Your bag is empty',
  bagEmptyText: 'Discover skincare essentials curated for your daily ritual.',
  bagNote: 'Delivery is not included in this subtotal. Your final total, including delivery, is confirmed with you on WhatsApp after you send the order.',
  bagCta: 'Order on WhatsApp',
};

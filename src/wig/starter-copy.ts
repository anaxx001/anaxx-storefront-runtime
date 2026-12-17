/**
 * Starter template copy, per store.
 *
 * The approved Starter template is served byte-for-byte as compiled: nothing is
 * rewritten on disk (see scripts/build.mjs and MANIFEST.json). Every word it
 * ships with belongs to the store it was designed for, so this module is the
 * one seam that replaces that copy in memory at serve time, per store.
 *
 * Two rules, both from the owner:
 *
 *   1. every piece of placeholder copy is editable per store. A store's own
 *      `theme.starterCopy` object wins; when a key is unset the value falls back
 *      to NEUTRAL generic text, never to the template's own marketing words.
 *   2. the fallbacks are generic on purpose. No invented client claims, no
 *      "nationwide", no opening hours that were never given, no brand voice.
 *
 * Substitution is literal and audited: each entry names an exact string from
 * the compiled bundle, and tests/wig-starter-copy.test.ts fails loudly if any
 * of them stops occurring exactly once, so a future template rebuild cannot
 * quietly serve the wrong words.
 */

import type { Store } from '../lib/types';

export interface CopyProbe {
  /** Key an owner edits: `theme.starterCopy[copyKey]`. */
  key: string;
  /** Exact string in the compiled template bundle. */
  literal: string;
  /** Neutral generic fallback, used when the store has not set the key. */
  fallback: string;
  /** Only replace the occurrence at or after this marker (disambiguation). */
  after?: string;
  /** Only replace the occurrence that immediately follows this text. */
  before?: string;
  /** Stop looking for the occurrence at this marker. */
  until?: string;
}

/** Store-owned copy surface: everything a Starter store may reword. */
export const STARTER_COPY_PROBES: CopyProbe[] = [
  {
    key: "site.tagline",
    literal: "Confidence begins with the right hair.",
    fallback: "Wigs and hair extensions",
  },
  {
    key: "site.description",
    literal: "Velora Hair is a premium hair boutique offering hand-selected wigs, bundles, closures and frontals — crafted for women who wear their confidence beautifully.",
    fallback: "Wigs, bundles, closures and frontals for everyday wear and special occasions.",
  },
  {
    key: "footer.shop.1",
    literal: "All products",
    fallback: "All products",
    before: 'shop:[{label:"',
  },
  {
    key: "footer.shop.2",
    literal: "Lace front wigs",
    fallback: "Lace front wigs",
    before: 'to:"/shop"},{label:"',
  },
  {
    key: "footer.shop.3",
    literal: "Glueless wigs",
    fallback: "Glueless wigs",
    before: 'to:"/shop?category=lace-front-wigs"},{label:"',
  },
  {
    key: "footer.shop.4",
    literal: "HD lace wigs",
    fallback: "HD lace wigs",
    before: 'to:"/shop?category=glueless-wigs"},{label:"',
  },
  {
    key: "footer.shop.5",
    literal: "Bundles",
    fallback: "Bundles",
    before: 'to:"/shop?category=hd-lace-wigs"},{label:"',
  },
  {
    key: "hero.eyebrow",
    literal: "Your hair. Your confidence.",
    fallback: "Hair, chosen with care",
  },
  {
    key: "hero.support",
    literal: "Discover beautifully crafted wigs and premium hair extensions designed to make every look feel unforgettable.",
    fallback: "A considered collection of wigs and extensions, ready for everyday wear and special occasions.",
  },
  {
    key: "hero.imageAlt",
    literal: "Model with long, glossy waves wearing a Velora Hair wig, photographed in warm evening light",
    fallback: "Model wearing a wig, photographed in warm evening light",
  },
  {
    key: "hero.cta.primary",
    literal: "Shop Wigs",
    fallback: "Shop the collection",
  },
  {
    key: "hero.cta.secondary",
    literal: "Explore Collections",
    fallback: "Browse collections",
  },
  {
    key: "editorial.eyebrow",
    literal: "Our story",
    fallback: "About the collection",
    before: "eyebrow:\"",
  },
  {
    key: "editorial.heading",
    literal: "Beauty in every detail",
    fallback: "Made with care",
  },
  {
    key: "editorial.body.1",
    literal: "Velora Hair was created for the woman who knows that hair is never just hair. It is the finishing note of a look, the quiet confidence in a room, the way you feel when everything sits exactly right.",
    fallback: "Buying hair online often means guessing: the photograph is flattering, the description is vague, and the piece that arrives is not the one you pictured.",
  },
  {
    key: "editorial.body.2",
    literal: "Every piece in our collection is selected for its density, its movement and the honesty of its finish — from glueless everyday wigs to HD lace made for photographs. We keep the range small and considered, so choosing feels effortless rather than overwhelming.",
    fallback: "Every piece is chosen for its density, its movement and the honesty of its finish. The range is kept small, so choosing feels straightforward rather than overwhelming.",
  },
  {
    key: "editorial.imageAlt",
    literal: "Editorial portrait from the Velora Hair campaign",
    fallback: "Editorial portrait from the collection",
  },
  {
    key: "editorial.caption",
    literal: "The Velora campaign — shot in warm evening light",
    fallback: "Collection photographed in warm evening light",
  },
  {
    key: "promo.eyebrow",
    literal: "The HD lace edit",
    fallback: "Featured collection",
  },
  {
    key: "promo.heading",
    literal: "Lace so fine,\nit disappears.",
    fallback: "Pieces to reach for\\nevery day.",
  },
  {
    key: "promo.body",
    literal: "Our HD lace wigs are knotted onto an ultra-thin Swiss lace base for a hairline that reads as your own — no bulk, no compromise.",
    fallback: "A small edit of the pieces we reach for most, chosen for how they wear through a full day.",
  },
  {
    key: "promo.cta.label",
    literal: "Shop HD Lace",
    fallback: "Shop the edit",
  },
  {
    key: "reassurance.1.body",
    literal: "Unsure which lace, length or density suits you? Send us a message and we will help you choose before you buy.",
    fallback: "Unsure which lace, length or density suits you? Send a message and we will help you choose before you buy.",
  },
  {
    key: "reassurance.2.body",
    literal: "Orders are confirmed personally on WhatsApp, so you can adjust a length, add a bundle or ask a question before payment.",
    fallback: "Orders are confirmed personally on WhatsApp, so you can change a length, add a bundle or ask a question before payment.",
  },
  {
    key: "reassurance.3.body",
    literal: "Dispatch timelines and delivery fees are confirmed on WhatsApp per location. Example text — replace with your own policy.",
    fallback: "Dispatch timelines and delivery fees are confirmed on WhatsApp for your location.",
  },
  {
    key: "reassurance.4.body",
    literal: "Styling, care and after-purchase questions are welcome. We reply within business hours, Monday to Saturday.",
    fallback: "Styling, care and after-purchase questions are welcome. We reply within business hours, Monday to Saturday.",
  },
  {
    key: "footer.email",
    literal: "hello@velorahair.example",
    fallback: "hello@example.com",
  },
  {
    key: "footer.address.line1",
    literal: "Design studio — address to be confirmed",
    fallback: "Address to be confirmed",
  },
  {
    key: "footer.hours",
    literal: "Mon – Sat, 9:00am – 6:00pm (WAT)",
    fallback: "Mon to Sat, 9:00am to 6:00pm",
  },
  {
    key: "footer.note",
    literal: "Demo storefront — contact details, delivery terms and photography are editable placeholders.",
    fallback: "Contact details, delivery terms and photographs are editable in your store settings.",
  },
  {
    key: "about.hero.prefix",
    literal: "Confidence begins with the ",
    fallback: "Hair, chosen with ",
    after: "eyebrow:\"The house\"",
  },
  {
    key: "about.hero.emphasis",
    literal: "right hair.",
    fallback: "care.",
    after: "eyebrow:\"The house\"",
    until: "eyebrow:\"Contact & help\"",
  },
  {
    key: "about.eyebrow",
    literal: "Why Velora exists",
    fallback: "About the store",
  },
  {
    key: "about.heading",
    literal: "Hair should feel like a decision you made, not a compromise.",
    fallback: "Hair should feel like a decision you made, not a compromise.",
  },
  {
    key: "about.body.1",
    literal: "Too often, buying hair means guessing. The photograph is flattering, the description is vague, and the piece that arrives is not the one you thought you chose. Velora Hair exists to remove that guesswork.",
    fallback: "Too often, buying hair means guessing. The photograph is flattering, the description is vague, and the piece that arrives is not the one you pictured.",
  },
  {
    key: "about.body.2",
    literal: "We are a small, curated hair house. Each collection is built around a handful of constructions — lace front, glueless, HD lace, bundles, closures — and every piece in it is photographed as it actually looks, specified as it actually is, and priced without theatre.",
    fallback: "This is a small, curated collection. Each range is built around a handful of constructions, and every piece is photographed as it looks and specified as it is.",
  },
  {
    key: "about.body.3",
    literal: "Our promise is straightforward: the right hair, honestly described, styled with your routine in mind.",
    fallback: "The promise is simple: hair honestly described, chosen for how you actually wear it.",
  },
  {
    key: "about.media.alt",
    literal: "Velora Hair campaign portrait",
    fallback: "Campaign portrait from the collection",
    after: "className:\"about__media\"",
    until: "className:\"contact",
  },
  {
    key: "collections.support",
    literal: "Every collection begins with a question: how do you want to feel when you walk into the room? These are our answers, arranged so you can find yours faster.",
    fallback: "Collections grouped by construction and by occasion, arranged so you can find what you need faster.",
  },
  {
    key: "collections.imageAlt",
    literal: "Velora Hair campaign portrait in warm evening light",
    fallback: "Campaign portrait in warm evening light",
  },
  {
    key: "collections.intro",
    literal: "Six collections, each built around a way of wearing hair — not a trend.",
    fallback: "Collections built around how a piece is made and how you intend to wear it.",
  },
  {
    key: "collections.newArrivals.body",
    literal: "Fresh into the studio: HD lace for photographs, a glueless bob for the mornings you have ten minutes, and finishing pieces for the details.",
    fallback: "The latest pieces added to the collection, photographed and specified as they are.",
  },
  {
    key: "collections.standards.1.title",
    literal: "Selected, not stocked",
    fallback: "Chosen with care",
  },
  {
    key: "collections.standards.1.body",
    literal: "We keep the range deliberately small. Every unit is chosen for how it falls, how it holds and how it photographs — not simply to fill a category.",
    fallback: "The range is kept deliberately small. Every unit is chosen for how it falls, how it holds and how it photographs.",
  },
  {
    key: "collections.standards.2.title",
    literal: "Stated honestly",
    fallback: "Described honestly",
  },
  {
    key: "collections.standards.2.body",
    literal: "Hair type, density, lace and length are listed for every product. If something is not right for you, we will say so before you order.",
    fallback: "Hair type, density, lace and length are listed for every product, so you know what you are ordering.",
  },
  {
    key: "collections.standards.3.title",
    literal: "Styled with you",
    fallback: "Answered by a person",
  },
  {
    key: "collections.standards.3.body",
    literal: "Ordering is a conversation on WhatsApp. Length, colour and install questions are answered by someone who knows the collection.",
    fallback: "Ordering is a conversation on WhatsApp. Length, colour and install questions are answered directly.",
  },
  {
    key: "collections.help.heading",
    literal: "Tell us how you wear your hair.",
    fallback: "Tell us how you wear your hair.",
  },
  {
    key: "collections.help.body",
    literal: "Share your routine, the look you are after and your budget — we will narrow the collection down to two or three honest options.",
    fallback: "Share your routine, the look you are after and your budget, and we will narrow the collection down for you.",
  },
  {
    key: "contact.hero.prefix",
    literal: "Let’s find your ",
    fallback: "Let’s find your ",
    after: "eyebrow:\"Contact & help\"",
  },
  {
    key: "contact.hero.emphasis",
    literal: "right hair.",
    fallback: "right hair.",
    after: "eyebrow:\"Contact & help\"",
  },
  {
    key: "contact.support",
    literal: "Questions about length, lace, density or delivery? Send one message and we will answer with something genuinely useful.",
    fallback: "Questions about length, lace, density or delivery? Send one message and we will answer.",
  },
  {
    key: "contact.whatsapp.body",
    literal: "Orders, styling questions and delivery checks all happen in one place. We reply within business hours, Monday to Saturday.",
    fallback: "Orders, styling questions and delivery checks all happen in one place. We reply within business hours.",
  },
  {
    key: "contact.studio.body",
    literal: "Visits by appointment — message us first.",
    fallback: "Visits by appointment — message first.",
  },
  {
    key: "contact.ordering.body",
    literal: "Orders are confirmed personally on WhatsApp. No payment is collected on this website.",
    fallback: "Orders are confirmed personally on WhatsApp. No payment is collected on this website.",
  },
  {
    key: "contact.recommend.body",
    literal: "Tell us your routine and budget — we will narrow the collection down for you.",
    fallback: "Tell us your routine and budget and we will narrow the collection down for you.",
  },
  {
    key: "shop.eyebrow",
    literal: "The collection",
    fallback: "The collection",
    before: "eyebrow:\"",
  },
  {
    key: "shop.heading",
    literal: "Hair, considered.",
    fallback: "The collection",
  },
  {
    key: "shop.description",
    literal: "Hand-selected wigs, bundles, closures and accessories — each chosen for density, movement and an honest finish.",
    fallback: "Wigs, bundles, closures and accessories, each listed with its own specification.",
  },
  {
    key: "home.categories.eyebrow",
    literal: "Find your fit",
    fallback: "Find your fit",
  },
  {
    key: "home.categories.heading",
    literal: "Shop by category",
    fallback: "Shop by category",
  },
  {
    key: "home.bestsellers.eyebrow",
    literal: "Most wanted",
    fallback: "Popular pieces",
  },
  {
    key: "home.bestsellers.heading",
    literal: "Bestsellers",
    fallback: "Bestsellers",
    before: "children:\"",
  },
  {
    key: "home.bestsellers.body",
    literal: "The pieces our customers return for — chosen for density, movement and an honest finish.",
    fallback: "The pieces customers come back for, chosen for density and movement.",
  },
  {
    key: "home.styles.eyebrow",
    literal: "Looks",
    fallback: "Looks",
  },
  {
    key: "home.styles.heading",
    literal: "Shop by style",
    fallback: "Shop by style",
  },
  {
    key: "home.styles.body",
    literal: "Three moods, one collection. Choose the finish that matches how you want to be seen.",
    fallback: "Choose the finish that matches how you want to look.",
  },
  {
    key: "home.new.eyebrow",
    literal: "Just in",
    fallback: "Just in",
  },
  {
    key: "home.new.heading",
    literal: "New arrivals",
    fallback: "New arrivals",
    before: "children:\"",
  },
  {
    key: "home.help.eyebrow",
    literal: "Here to help",
    fallback: "Here to help",
  },
  {
    key: "home.help.heading",
    literal: "Shopping with confidence",
    fallback: "Shopping with confidence",
  },
  {
    key: "whatsapp.float",
    literal: "Hello Velora Hair, I would like to ask about your hair.",
    fallback: "Hello, I would like to ask about your hair.",
  },
  {
    key: "whatsapp.floatLabel",
    literal: "Chat with Velora Hair on WhatsApp at ",
    fallback: "Chat with us on WhatsApp at ",
  },
  {
    key: "whatsapp.contactQuestion",
    literal: "Hello Velora Hair, I have a question about your hair collection.",
    fallback: "Hello, I have a question about your hair collection.",
  },
  {
    key: "whatsapp.askRecommendation",
    literal: "Hello Velora Hair, could you recommend a unit for me?",
    fallback: "Hello, could you recommend a unit for me?",
  },
  {
    key: "whatsapp.productQuestion",
    literal: "Hello Velora Hair, I have a question about the ",
    fallback: "Hello, I have a question about the ",
  },
  {
    key: "checkout.intro",
    literal: "Velora Hair takes orders personally on WhatsApp. ",
    fallback: "Orders are taken personally on WhatsApp. ",
  },
  {
    key: "marquee.label",
    literal: "Why shop Velora Hair",
    fallback: "Why shop here",
  },
  {
    key: "social.instagram.label",
    literal: "Velora Hair on Instagram",
    fallback: "Instagram",
  },
  {
    key: "social.tiktok.label",
    literal: "Velora Hair on TikTok",
    fallback: "TikTok",
  },
  {
    key: "cart.empty",
    literal: "Nothing in your bag yet. Start with a piece you have been thinking about.",
    fallback: "Nothing in your bag yet. Add a piece to get started.",
  },
  {
    key: "cart.deliveryNote",
    literal: "Delivery is confirmed on WhatsApp after you place your order.",
    fallback: "Delivery is confirmed on WhatsApp after you place your order.",
  },
];

/**
 * Values that live in the template's config object as `field:"..."`. Each field
 * name occurs once, so these are addressed by field rather than by literal.
 */
export interface CopyField {
  key: string;
  field: string;
  fallback: string;
}

export const STARTER_COPY_FIELDS: CopyField[] = [
  { key: 'footer.address.line2', field: 'line2', fallback: '' },
  { key: 'footer.address.country', field: 'country', fallback: '' },
  { key: 'footer.social.instagram', field: 'instagram', fallback: 'https://instagram.com/' },
  { key: 'footer.social.tiktok', field: 'tiktok', fallback: 'https://tiktok.com/' },
];

/** Announced marquee and trust strip: whole array literals, rebuilt in place. */
export interface CopyArray {
  key: string;
  literal: string;
  fallback: string[];
}

export const STARTER_COPY_ARRAYS: CopyArray[] = [
  {
    key: 'hero.headline',
    literal: '["The Hair You Love.","The Confidence","You Deserve."]',
    fallback: ['Hair You Love.', 'Chosen With', 'Care.'],
  },
  {
    key: 'announcement',
    literal:
      '["Free styling consultation on WhatsApp orders","Nationwide delivery across Nigeria","New arrivals: the HD lace collection"]',
    fallback: [
      'Order directly on WhatsApp',
      'Delivery arranged for every order',
      'New arrivals added regularly',
    ],
  },
  {
    key: 'trust',
    literal:
      '["100% human hair","Hand-selected quality","Nationwide delivery","Personal styling support"]',
    fallback: [
      'Quality checked before dispatch',
      'Hand-selected quality',
      'Delivery arranged with you',
      'Styling support',
    ],
  },
];

/** The template's six category tiles, keyed by the id its links already use. */
export const STARTER_CATEGORY_IDS = [
  'lace-front-wigs',
  'glueless-wigs',
  'hd-lace-wigs',
  'human-hair-bundles',
  'closures-frontals',
  'hair-accessories',
] as const;

export type StarterCategoryId = (typeof STARTER_CATEGORY_IDS)[number];

export interface CategoryFallback {
  name: string;
  shortName: string;
  caption: string;
  description: string;
}

/**
 * Neutral, industry-generic names. These are product terms, not anyone's
 * marketing: a store that wants its own words sets `category.<id>.name`.
 */
export const STARTER_CATEGORY_FALLBACKS: Record<StarterCategoryId, CategoryFallback> = {
  'lace-front-wigs': {
    name: 'Lace Front Wigs',
    shortName: 'Lace Front',
    caption: 'Natural hairline, full styling freedom',
    description:
      'Lace front units with a hand-tied hairline you can part, sweep or pull back for everyday wear.',
  },
  'glueless-wigs': {
    name: 'Glueless Wigs',
    shortName: 'Glueless',
    caption: 'Wear it in minutes, no adhesive',
    description: 'Pre-cut and adjustable units for a quick install without glue.',
  },
  'hd-lace-wigs': {
    name: 'HD Lace Wigs',
    shortName: 'HD Lace',
    caption: 'Fine lace, natural hairline',
    description:
      'Thin HD lace base for a hairline that reads as your own, in daylight and in photographs.',
  },
  'human-hair-bundles': {
    name: 'Human Hair Bundles',
    shortName: 'Bundles',
    caption: 'Build your own unit',
    description: 'Hair bundles to pair with a closure or frontal for a full install.',
  },
  'closures-frontals': {
    name: 'Closures & Frontals',
    shortName: 'Closures',
    caption: 'The finishing piece',
    description:
      'Closures and frontals matched to your bundles by texture and tone so the finish looks seamless.',
  },
  'hair-accessories': {
    name: 'Hair Accessories',
    shortName: 'Accessories',
    caption: 'Care and finishing touches',
    description: 'Wraps, pins and finishing pieces to protect your unit between wears.',
  },
};

export type StarterCopyValues = Record<string, string>;

/** Everything the template says that an owner can reword, with fallbacks. */
export function starterCopyDefaults(): StarterCopyValues {
  const values: StarterCopyValues = { 'site.name': 'Hair Store' };
  for (const probe of STARTER_COPY_PROBES) values[probe.key] = probe.fallback;
  for (const field of STARTER_COPY_FIELDS) values[field.key] = field.fallback;
  for (const array of STARTER_COPY_ARRAYS) {
    values[array.key] = array.fallback.join(' | ');
    array.fallback.forEach((item, index) => {
      values[`${array.key}.${index + 1}`] = item;
    });
  }
  for (const id of STARTER_CATEGORY_IDS) {
    const fb = STARTER_CATEGORY_FALLBACKS[id];
    values[`category.${id}.name`] = fb.name;
    values[`category.${id}.shortName`] = fb.shortName;
    values[`category.${id}.caption`] = fb.caption;
    values[`category.${id}.description`] = fb.description;
  }
  return values;
}

function clean(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

/**
 * A store's copy: neutral defaults, then the store's own rows, then its
 * `theme.starterCopy` overrides. Nothing here can introduce a credential, and
 * nothing is read from the browser, so ?preview=1 drafts show their real copy.
 */
export function starterCopyFor(store: Store): StarterCopyValues {
  const values = starterCopyDefaults();
  /* `stores.theme` is a TEXT column: the admin writes JSON text, so the row can
     arrive as a string. It used to be read as an object only, which silently
     dropped every override a store saved and left the template's own wording in
     place. Parse it here, and keep a plain preset name harmless. */
  const rawTheme = store.theme as unknown;
  let theme: Record<string, unknown> = {};
  if (rawTheme && typeof rawTheme === 'object') theme = rawTheme as Record<string, unknown>;
  else if (typeof rawTheme === 'string' && rawTheme.trim().startsWith('{')) {
    try { theme = JSON.parse(rawTheme) as Record<string, unknown>; } catch { theme = {}; }
  }
  if (theme.starterCopy && typeof theme.starterCopy === 'string') {
    try { theme.starterCopy = JSON.parse(theme.starterCopy as string); } catch { /* leave as-is */ }
  }
  if (theme.blankCopy === true) {
    for (const key of Object.keys(values)) values[key] = '';
    // Keep essential interface actions legible; brand voice and promotional copy stay blank.
    values['hero.cta.primary'] = 'Shop the collection';
    values['hero.cta.secondary'] = 'Browse collections';
    values['promo.cta.label'] = 'Explore';
    values['whatsapp.float'] = 'WhatsApp';
    values['whatsapp.floatLabel'] = 'Chat with us';
    values['whatsapp.contactQuestion'] = 'Ask a question';
    values['whatsapp.askRecommendation'] = 'Ask for a recommendation';
    values['whatsapp.productQuestion'] = 'Ask about this product';
    values['cart.empty'] = 'Your cart is empty';
    values['site.name'] = clean(store.name) ?? '';
  }
  if (theme.blankCopy === true) values['site.blankCopy'] = 'true';
  const overrides = (theme.starterCopy && typeof theme.starterCopy === 'object'
    ? theme.starterCopy
    : {}) as Record<string, unknown>;
  const applied: string[] = [];
  for (const [key, raw] of Object.entries(overrides)) {
    const isArrayCopy = STARTER_COPY_ARRAYS.some((array) => key === array.key || key.startsWith(`${array.key}.`));
    if (typeof raw === 'string' && key in values && (raw.trim() !== '' || !isArrayCopy)) {
      values[key] = raw.trim();
      applied.push(key);
    }
  }
  // A store may override the whole marquee/trust strip as one ` | `-joined
  // string, or any single slot. The joined value is the base; a slot wins only
  // when the store actually set that slot, so an untouched slot keeps the
  // neutral fallback instead of inheriting a neighbour's wording.
  for (const array of STARTER_COPY_ARRAYS) {
    const joined = applied.includes(array.key) ? values[array.key] : null;
    const base = joined ? joined.split(' | ') : array.fallback;
    const items = array.fallback.map((fallback, index) => {
      const slot = `${array.key}.${index + 1}`;
      if (applied.includes(slot)) return values[slot];
      if (theme.blankCopy === true) return '';
      return (base[index] ?? fallback).trim();
    });
    values[array.key] = items.filter(Boolean).join(' | ');
  }
  const name = clean(store.name);
  if (name) values['site.name'] = name;
  const tagline = clean(store.tagline);
  if (tagline) values['site.tagline'] = tagline;
  return values;
}

function escaped(value: string, quote: '"' | '`'): string {
  const body = value.replace(/\\/g, '\\\\').replace(/\n/g, '\\n');
  if (quote === '"') return body.replace(/"/g, '\\"');
  return body.replace(/`/g, '\\`').replace(/\$\{/g, '\\${');
}

function quoteOf(text: string, index: number): '"' | '`' | "'" {
  const char = text[index - 1];
  return char === '`' ? '`' : char === "'" ? "'" : '"';
}

/** Replace one literal occurrence, leaving clones (if any) untouched. */
function probeRange(text: string, probe: CopyProbe): [number, number] {
  const from = probe.after ? text.indexOf(probe.after) : 0;
  const floor = from < 0 ? 0 : from;
  const stop = probe.until ? text.indexOf(probe.until, floor) : -1;
  return [floor, stop < 0 ? text.length : stop];
}

function replaceProbe(text: string, probe: CopyProbe, value: string): string {
  const [floor, stop] = probeRange(text, probe);
  let at: number;
  if (probe.before) {
    const anchor = floor + text.slice(floor, stop).indexOf(probe.before + probe.literal);
    at = anchor < floor ? -1 : anchor + probe.before.length;
  } else {
    const found = text.indexOf(probe.literal, floor);
    at = found >= floor && found < stop ? found : -1;
  }
  if (at < 0) return text;
  const quote = quoteOf(text, at);
  const next = escaped(value, quote === '`' ? '`' : '"');
  return text.slice(0, at) + next + text.slice(at + probe.literal.length);
}

const FIELD_PATTERN_SOURCE = /([A-Za-z_$][\w$]*):"((?:[^"\\]|\\.)*)"/g.source;

/** Rewrite a `field:"..."` value, but only if that field name occurs once. */
function replaceField(text: string, field: string, value: string): string {
  /* A shared /g regex carries lastIndex between calls, which splices the value
     at the wrong offset and breaks the bundle's syntax. Match on a fresh one. */
  const matches = Array.from(text.matchAll(new RegExp(FIELD_PATTERN_SOURCE, 'g'))).filter(
    (match) => match[1] === field
  );
  if (matches.length !== 1) return text;
  const match = matches[0];
  const start = (match.index ?? 0) + match[1].length + 2;
  return text.slice(0, start) + escaped(value, '"') + text.slice(start + match[2].length);
}

function replaceArray(text: string, spec: CopyArray, values: string[]): string {
  const at = text.indexOf(spec.literal);
  if (at < 0) return text;
  return text.slice(0, at) + JSON.stringify(values) + text.slice(at + spec.literal.length);
}

const TILE_FIELDS = ['name', 'shortName', 'caption', 'description'] as const;

/**
 * Rewrite the six designed category tiles. Only the tile with matching id is
 * touched, so a store's own product categories and the footer nav are left
 * exactly as the template built them.
 */
function replaceCategories(text: string, values: StarterCopyValues): string {
  let out = text;
  const arrayStart = out.indexOf('[{id:"' + STARTER_CATEGORY_IDS[0] + '"');
  if (arrayStart < 0) return out;
  const arrayEnd = out.indexOf(']', arrayStart);
  if (arrayEnd < 0) return out;
  let block = out.slice(arrayStart, arrayEnd + 1);

  for (const id of STARTER_CATEGORY_IDS) {
    const tileAt = block.indexOf(`{id:"${id}"`);
    if (tileAt < 0) continue;
    const nextTile = block.indexOf('},{id:"', tileAt);
    const tileEnd = nextTile < 0 ? block.length : nextTile + 1;
    let tile = block.slice(tileAt, tileEnd);
    for (const field of TILE_FIELDS) {
      const pattern = new RegExp(`(${field}:")((?:[^"\\\\]|\\\\.)*)(")`);
      const value = values[`category.${id}.${field}`];
      if (values['site.blankCopy'] === 'true') {
        tile = tile.replace(pattern, (_m, open, _old, close) => open + escaped(value || '', '"') + close);
      } else if (value) {
        tile = tile.replace(pattern, (_m, open, _old, close) => open + escaped(value, '"') + close);
      }
    }
    if (values['site.blankCopy'] === 'true') {
      tile = tile.replace(/image:"(?:[^"\\\\]|\\\\.)*"/, 'image:""');
    }
    block = block.slice(0, tileAt) + tile + block.slice(tileEnd);
  }
  return out.slice(0, arrayStart) + block + out.slice(arrayEnd + 1);
}

/**
 * The compiled bundle with this store's copy substituted. Order matters: exact
 * literals first, then field values, then the category tiles.
 */
export function applyStarterCopy(
  text: string,
  values: StarterCopyValues,
  cartKey = 'store.cart.v1'
): string {
  let out = text;
  for (const probe of STARTER_COPY_PROBES) {
    const value = values[probe.key];
    if (typeof value !== 'string') continue;
    out = replaceProbe(out, probe, value);
  }
  for (const field of STARTER_COPY_FIELDS) {
    const value = values[field.key];
    if (typeof value !== 'string') continue;
    out = replaceField(out, field.field, value);
  }
  for (const array of STARTER_COPY_ARRAYS) {
    const joined = values[array.key];
    if (typeof joined !== 'string') continue;
    out = replaceArray(out, array, joined.split(' | '));
  }
  out = replaceCategories(out, values);
  if (values['site.blankCopy'] === 'true') {
    [
      'Velora Hair is a premium hair boutique offering hand-selected wigs, bundles, closures and frontals — crafted for women who wear their confidence beautifully.',
      'hello@velorahair.example',
      'Design studio — address to be confirmed',
      'Mon – Sat, 9:00am – 6:00pm (WAT)',
      'Example text — replace with your own policy.',
      'Delivery is arranged per location and confirmed on WhatsApp before dispatch. Nigeria-wide delivery is available; timelines depend on your city.',
      'Example copy for this starter store — replace with your real delivery policy, timelines and fees before launch.',
      'Detangle gently from the ends upward, wash with sulphate-free shampoo in cool water, and condition mid-lengths to ends.',
      'Air dry on a stand where possible. Store on a silk wrap or in the satin bag provided between wears, and avoid heavy product at the hairline.',
      'Heat-style below 180°C. For deep-wave and curly textures, refresh with water and a light cream rather than brushing dry.',
      'Returns, exchanges and privacy terms are editable placeholders in this starter edition.',
      'Before launch, replace this section with your real returns window, hygiene conditions, privacy statement and terms of sale.',
      'Delivery timelines and fees are confirmed personally on WhatsApp before dispatch — contact us at',
    ].forEach((sample) => { out = out.split(sample).join(''); });
  }
  out = replaceBrand(out, values['site.name'] || 'Hair Store', cartKey);
  return out;
}

/**
 * Anything still carrying the template designer's brand name is replaced with
 * the store's own name. This is deliberately last: every phrase above already
 * has a per-store key, and this only catches the expressions built at runtime
 * (the wordmark, aria labels on dynamic messages, the cart storage key).
 */
export function replaceBrand(text: string, name: string, cartKey = 'store.cart.v1'): string {
  const safe = escaped(name, '"');
  let out = text.split('VELORA HAIR').join(escaped(name.toUpperCase(), '"'));
  out = out.split('Velora Hair').join(safe);
  out = out.split('"Velora "').join('""');
  out = out.split('Velora').join(safe);
  // The template's bag lives in localStorage. Two stores on one deployment
  // must not share a bag, so the key is the store's own, not a shared constant.
  out = out.split('velora.cart.v1').join(cartKey);
  return out;
}

/** Audit hook for tests: how many times each template literal occurs. */
export function copyProbeCounts(text: string): Array<{ key: string; count: number }> {
  return STARTER_COPY_PROBES.map((probe) => {
    const [floor, stop] = probeRange(text, probe);
    const window = text.slice(floor, stop);
    if (probe.before) {
      const withAnchor = window.split(probe.before + probe.literal).length - 1;
      return { key: probe.key, count: withAnchor };
    }
    return { key: probe.key, count: window.split(probe.literal).length - 1 };
  });
}


/**
 * A newly-created Starter store must not inherit the demo photography bundled
 * with the design. Keep the image elements/layout in place, but clear every
 * local template photo URL from the served JS/CSS. Uploaded store media is
 * supplied separately through store data/config and is therefore unaffected.
 */
export function clearStarterDemoImages(text: string): string {
  return text.replace(/\/images\/[A-Za-z0-9._/-]+/g, 'data:image/gif;base64,R0lGODlhAQABAAD/ACwAAAAAAQABAAACADs=');
}
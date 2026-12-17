/**
 * Per-store copy for the Starter template.
 *
 * The template is served exactly as it was compiled, so its own words are
 * replaced in memory at serve time. That only stays honest if every literal
 * this module claims to own still occurs exactly once in the bundle: a missed
 * literal means a store silently shows the template designer's copy, and an
 * ambiguous one means the replacement lands somewhere nobody meant.
 *
 * These tests read the real shipped bundle, not a fixture.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  STARTER_CATEGORY_FALLBACKS,
  STARTER_CATEGORY_IDS,
  STARTER_COPY_ARRAYS,
  STARTER_COPY_FIELDS,
  STARTER_COPY_PROBES,
  applyStarterCopy,
  clearStarterDemoImages,
  copyProbeCounts,
  starterCopyDefaults,
  starterCopyFor,
} from '../src/wig/starter-copy';
import type { Store } from '../src/lib/types';

const ASSETS = join(process.cwd(), 'public/wig-starter/assets');

function templateText(): string {
  const entry = readdirSync(ASSETS).find((name) => /^index-.*\.js$/.test(name));
  if (!entry) throw new Error('starter template bundle not found');
  return readFileSync(join(ASSETS, entry), 'utf8');
}

const store = (over: Partial<Store> = {}): Store =>
  ({
    id: 'store-starter-qa',
    name: 'starter-qa-test',
    slug: 'starter-qa-test',
    tagline: null,
    logoUrl: null,
    theme: { template: 'starter' },
    currency: 'NGN',
    whatsappNumber: null,
    status: 'draft',
    tier: 'starter',
    ...over,
  }) as unknown as Store;

describe('the bundle still looks the way the copy map expects', () => {
  const text = templateText();

  it('finds every probe literal exactly once', () => {
    const bad = copyProbeCounts(text).filter((entry) => entry.count !== 1);
    expect(bad).toEqual([]);
  });

  it('finds every field exactly once', () => {
    // A field is a quoted key in an object literal, so it can be introduced by a
    // comma or brace (the contact block nests `line2`/`country` inside `address`)
    // as well as by a colon. Counting only `name:"` missed the nested ones.
    const bad = STARTER_COPY_FIELDS.filter((field) => {
      const pattern = new RegExp(`(?<![\\w$])${field.field}:"`, 'g');
      return (text.match(pattern) ?? []).length !== 1;
    }).map((field) => field.field);
    expect(bad).toEqual([]);
  });

  it('finds every rebuilt array exactly once', () => {
    const bad = STARTER_COPY_ARRAYS.filter(
      (spec) => text.split(spec.literal).length - 1 !== 1,
    ).map((spec) => spec.key);
    expect(bad).toEqual([]);
  });

  it('finds all six category tiles', () => {
    const missing = STARTER_CATEGORY_IDS.filter((id) => !text.includes(`{id:"${id}"`));
    expect(missing).toEqual([]);
  });
});

describe('neutral fallbacks', () => {
  const text = templateText();

  it('leaves no trace of the template designer`s own copy', () => {
    const rendered = applyStarterCopy(text, starterCopyDefaults());
    for (const word of ['Velora', 'VELORA', 'velorahair']) {
      expect(rendered.includes(word)).toBe(false);
    }
  });

  it('does not invent client claims in the defaults', () => {
    const values = starterCopyDefaults();
    const joined = Object.values(values).join(' ');
    for (const claim of ['Nationwide delivery across Nigeria', 'Port Harcourt', 'HD Swiss lace']) {
      expect(joined.includes(claim)).toBe(false);
    }
  });

  it('removes all bundled template photography for a blank new store without touching uploaded URLs', () => {
    const cleared = clearStarterDemoImages([
      'image:{src:"/images/hero-campaign.jpg"}',
      'image:"/images/p-straight-lacefront.jpg"',
      'background-image:url(/images/p-bodywave-lacefront.jpg)',
      'src:"https://cdn.example.test/customer-upload.jpg"',
    ].join(';'));
    expect(cleared).not.toContain('/images/');
    expect(cleared).toContain('https://cdn.example.test/customer-upload.jpg');
  });

  it('keeps fresh client stores blank while retaining essential shop controls', () => {
    const values = starterCopyFor(store({ theme: { template: 'starter', blankCopy: true } }));
    const rendered = applyStarterCopy(text, values);
    expect(values['hero.headline.1']).toBe('');
    expect(values['editorial.heading']).toBe('');
    expect(values['hero.cta.primary']).toBe('Shop the collection');
    expect(rendered).not.toContain('Hair You Love.');
    expect(rendered).not.toContain('Beauty in every detail');
    expect(rendered).not.toContain('premium hair boutique offering hand-selected wigs');
    expect(rendered).not.toContain('Melted hairlines, editorial finish');
    expect(rendered).toContain('image:""');
    expect(rendered).toContain('Shop the collection');
    expect(() => new Function(rendered)).not.toThrow();
  });

  it('honours an explicitly cleared copy field on an existing store', () => {
    const values = starterCopyFor(store({ theme: { template: 'starter', starterCopy: { 'editorial.heading': '' } } }));
    expect(values['editorial.heading']).toBe('');
    expect(applyStarterCopy(text, values)).not.toContain('Beauty in every detail');
  });

  it('removes customer-facing policy and care placeholders for fresh stores', () => {
    const values = starterCopyFor(store({ theme: { template: 'starter', blankCopy: true } }));
    const source = [
      'Example text — replace with your own policy.',
      'Delivery is arranged per location and confirmed on WhatsApp before dispatch. Nigeria-wide delivery is available; timelines depend on your city.',
      'Example copy for this starter store — replace with your real delivery policy, timelines and fees before launch.',
      'Detangle gently from the ends upward, wash with sulphate-free shampoo in cool water, and condition mid-lengths to ends.',
      'Returns, exchanges and privacy terms are editable placeholders in this starter edition.',
      'Before launch, replace this section with your real returns window, hygiene conditions, privacy statement and terms of sale.',
    ].join(' ');
    const rendered = applyStarterCopy(source, values);
    expect(rendered).not.toContain('Example text');
    expect(rendered).not.toContain('Nigeria-wide delivery');
    expect(rendered).not.toContain('Example copy for this starter store');
    expect(rendered).not.toContain('Detangle gently');
    expect(rendered).not.toContain('editable placeholders');
    expect(rendered).not.toContain('Before launch, replace');
  });

  it('keeps every rewordable key present', () => {
    const values = starterCopyDefaults();
    expect(values['hero.headline.1']).toBeTruthy();
    expect(values['footer.email']).toBeTruthy();
    expect(values['announcement']).toBeTruthy();
    expect(values['trust']).toBeTruthy();
    for (const id of STARTER_CATEGORY_IDS) {
      expect(values[`category.${id}.name`]).toBe(STARTER_CATEGORY_FALLBACKS[id].name);
    }
  });
});

describe('a store`s own copy wins', () => {
  const text = templateText();

  it('takes copy from theme.starterCopy', () => {
    const values = starterCopyFor(
      store({
        theme: {
          template: 'starter',
          starterCopy: {
            'hero.headline.1': 'Hair That Fits',
            'hero.cta.primary': 'Start shopping',
            'footer.email': 'shop@example.test',
            'announcement': 'Free returns | New drops weekly | Ask us anything',
            'category.hd-lace-wigs.caption': 'See-through lace',
          },
        },
      }),
    );
    const rendered = applyStarterCopy(text, values);
    expect(rendered).toContain('Hair That Fits');
    expect(rendered).toContain('Start shopping');
    expect(rendered).toContain('shop@example.test');
    // the announcement is an array literal: an override of the joined value has
    // to be split back into the same number of slots, not silently dropped
    expect(rendered).toContain('Free returns');
    expect(rendered).toContain('New drops weekly');
    expect(rendered).toContain('See-through lace');
    expect(rendered).not.toContain('Velora');
  });

  it('takes the tagline from the store row', () => {
    const rendered = applyStarterCopy(text, starterCopyFor(store({ tagline: 'Fine hair, Lagos' })));
    expect(rendered).toContain('Fine hair, Lagos');
  });

  it('ignores blank overrides instead of blanking the page', () => {
    const values = starterCopyFor(
      store({ theme: { template: 'starter', starterCopy: { 'hero.headline.1': '   ' } } }),
    );
    expect(values['hero.headline.1']).toBe('Hair You Love.');
  });

  it('ignores unknown keys', () => {
    const values = starterCopyFor(
      store({ theme: { template: 'starter', starterCopy: { 'nope.nope': 'x' } } }),
    );
    expect('nope.nope' in values).toBe(false);
  });

  it('escapes quotes so a store cannot break the bundle', () => {
    const values = starterCopyFor(
      store({ theme: { template: 'starter', starterCopy: { 'hero.headline.1': 'Say "hi" now' } } }),
    );
    const rendered = applyStarterCopy(text, values);
    // The value sits inside a double-quoted JS string, so a stored `"` has to
    // reach the bundle as an escaped \" — count quotes in that exact token
    // rather than in a fixed byte window around it (the window used to catch a
    // neighbouring delimiter once the brand pass changed adjacent bytes).
    const token = rendered.match(/"(?:[^"\\]|\\[\s\S])*Say \\"hi\\" now(?:[^"\\]|\\[\s\S])*"/);
    expect(token).not.toBeNull();
    const quotes = token![0].match(/"/g)?.length ?? 0;
    // one delimiter quote, two escaped quotes from the value, one closing quote
    expect(quotes).toBe(4);
    expect(token![0].startsWith('"Say ')).toBe(true);
  });
});

describe('the copy pass keeps the bundle executable', () => {
  const text = templateText();

  /* The substitutions splice values into a compiled module, so a bad offset
     shows up as a syntax error in the browser and a blank #root, not as a diff
     in the words. Parsing the result is the only honest check. */
  it('still parses after every swap, with defaults and with a store that fills every key', () => {
    const defaults = starterCopyDefaults();
    const full: Record<string, string> = {};
    for (const key of Object.keys(defaults)) full[key] = `${key} o'clock "quoted" \\ value`;

    for (const values of [defaults, starterCopyFor(store()), full]) {
      const rendered = applyStarterCopy(text, values);
      expect(() => new Function(rendered)).not.toThrow();
    }
  });

  it('writes the store address fields into their own slots', () => {
    const values = starterCopyFor(
      store({ theme: { template: 'starter', starterCopy: { 'footer.address.line2': 'Ikeja, Lagos' } } }),
    );
    const rendered = applyStarterCopy(text, values);
    expect(rendered).toContain('line2:"Ikeja, Lagos"');
    expect(() => new Function(rendered)).not.toThrow();
  });
});

describe('surgical replacement', () => {
  const text = templateText();

  it('leaves the footer nav links alone', () => {
    const rendered = applyStarterCopy(text, starterCopyDefaults());
    expect(rendered).toContain('Lace front wigs');
    expect(rendered).toContain('Glueless wigs');
  });

  it('keeps the category ids the links use', () => {
    const rendered = applyStarterCopy(text, starterCopyDefaults());
    for (const id of STARTER_CATEGORY_IDS) expect(rendered).toContain(`{id:"${id}"`);
  });

  it('keeps the category image paths untouched', () => {
    const rendered = applyStarterCopy(text, starterCopyDefaults());
    expect(rendered).toContain('/images/p-straight-lacefront.jpg');
    expect(rendered).toContain('/images/p-accessory-silkwrap.jpg');
  });
});

/**
 * Measures the category mosaic label contrast against the photo behind it.
 *
 * The failure we are fixing is visual, so it is measured visually: render the
 * real mosaic markup and the real stylesheet with a pure WHITE product photo
 * (and a mid-grey one), screenshot the tile, then compare each label's actual
 * colour to the rendered pixels inside its glyph box. Nothing here reads the
 * image source to guess brightness, because the guarantee has to hold for a
 * photo we have never seen.
 *
 *   npx vite-node scripts/mosaic-contrast.mts
 *
 * Exit code is non-zero when any label falls under 4.5:1 (WCAG AA for normal
 * text). Writes _cmp/mosaic-contrast.json for the report.
 */
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { buildViewModel } from '../src/lib/view-model';
import { categoriesSection } from '../src/render/markup';
import type { Product, Store } from '../src/lib/types';
import type { Resolution } from '../src/lib/resolve';

const OUT = new URL('../_cmp/', import.meta.url).pathname;
mkdirSync(OUT, { recursive: true });

const css = readFileSync(new URL('../src/styles/app.css', import.meta.url), 'utf8');

/** Worst cases first: a pure white photo is as pale as a product shot gets. */
const WHITE = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#ffffff"/></svg>'
);
const GREY = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#d6d6d6"/></svg>'
);
const PASTEL = 'data:image/svg+xml;utf8,' + encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" width="800" height="1000"><rect width="800" height="1000" fill="#f4e7d3"/></svg>'
);

const resolution: Resolution = {
  slug: 'velora-hair-growth',
  host: 'anaxx-storefront-preview.pages.dev',
  source: 'subdomain',
  preview: false,
  tierOverride: null,
  malformed: false,
  reason: null as unknown as Resolution['reason'],
};

const store: Store = {
  id: 'st-1',
  name: 'Velora',
  slug: 'velora-hair-growth',
  tagline: 'Hair growth, done properly',
  logo_url: null,
  theme: null,
  currency: 'NGN',
  whatsapp_number: '2348012345678',
  status: 'live',
  tier: 'growth',
};

function product(i: number, image: string | null, category: string): Product {
  return {
    id: `p-${i}`,
    name: `Piece ${i}`,
    slug: `piece-${i}`,
    category,
    price: 12000 + i * 1000,
    price_was: null,
    description: 'x',
    image_url: image,
    in_stock: true,
    sort_order: i,
  } as Product;
}

function srgb(c: number) {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
}
function lum(r: number, g: number, b: number) {
  return 0.2126 * srgb(r) + 0.7152 * srgb(g) + 0.0722 * srgb(b);
}
function ratio(a: [number, number, number], b: [number, number, number]) {
  const la = lum(...a);
  const lb = lum(...b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}

const results: Array<Record<string, unknown>> = [];

async function main() {
  const browser = await chromium.launch({
    executablePath:
      process.env.PW_CHROME ||
      '/w/hosts/1/u/6ad9caeab7eab17991ca8669/workspace/.pw-browsers/chromium-1148/chrome-linux/chrome',
    args: ['--no-sandbox'],
  });

  const cases: Array<[string, string]> = [
    ['white', WHITE],
    ['pastel', PASTEL],
    ['grey', GREY],
  ];

  for (const width of [390, 1366]) {
    for (const [name, img] of cases) {
      for (const family of ['velora', 'neria']) {
        const items = [
          product(1, img, 'Scalp Oils'),
          product(2, img, 'Serums & Mists'),
          product(3, img, 'Bundles'),
        ];
        const vm = buildViewModel(
          { ...store, slug: family === 'neria' ? 'neria-skin' : 'velora-hair-growth' },
          items,
          { resolution }
        );
        const mosaic = categoriesSection(vm);
        if (!mosaic) throw new Error('mosaic did not render');

        const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 });
        await page.setContent(
          `<!doctype html><html data-family="${family}"><head><meta charset="utf-8"><style>${css}
           html,body{margin:0;background:#fff}*{animation:none!important;transition:none!important}</style></head>
           <body><div class="wrap">${mosaic}</div></body></html>`
        );
        await page.waitForTimeout(120);

        const labels = await page.$$eval('.mos__label', (els) =>
          els.map((el) => {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return {
              text: el.textContent || '',
              color: cs.color,
              x: Math.round(r.x),
              y: Math.round(r.y),
              w: Math.round(r.width),
              h: Math.round(r.height),
            };
          })
        );

        // the scrim is what the glyphs sit on, so hide the type and read the
        // composite underneath it instead of sampling the letters themselves
        // (visibility would inherit into the body's scrim, so blank the type
        // colour only and keep the scrim painting)
        await page.addStyleTag({
          content:
            '.mos__body *{color:transparent!important;text-shadow:none!important;background:none!important;border-color:transparent!important}',
        });
        const buf = await page.screenshot({ fullPage: false });
        // decode the PNG with the browser itself so no image library is needed
        const samples = await page.evaluate(
          async ({ b64, boxes }) => {
            const img = new Image();
            img.src = 'data:image/png;base64,' + b64;
            await img.decode();
            const c = document.createElement('canvas');
            c.width = img.width;
            c.height = img.height;
            const ctx = c.getContext('2d')!;
            ctx.drawImage(img, 0, 0);
            return boxes.map((b: any) => {
              const d = ctx.getImageData(b.x, b.y, Math.max(1, b.w), Math.max(1, b.h)).data;
              let worst = { r: 255, g: 255, b: 255, l: -1 };
              let best = { r: 0, g: 0, b: 0, l: 2 };
              for (let i = 0; i < d.length; i += 4) {
                const r = d[i], g = d[i + 1], bl = d[i + 2];
                const L = 0.2126 * r + 0.7152 * g + 0.0722 * bl;
                if (L > worst.l) worst = { r, g: g, b: bl, l: L };
                if (L < best.l) best = { r, g: g, b: bl, l: L };
              }
              return { brightest: worst, darkest: best };
            });
          },
          { b64: buf.toString('base64'), boxes: labels }
        );

        labels.forEach((lab, i) => {
          const m = lab.color.match(/\d+/g)!.map(Number);
          const text: [number, number, number] = [m[0], m[1], m[2]];
          const s = samples[i];
          // the label sits on the lightest pixel inside its own box: worst case
          const onBright = ratio(text, [s.brightest.r, s.brightest.g, s.brightest.b]);
          const onDark = ratio(text, [s.darkest.r, s.darkest.g, s.darkest.b]);
          results.push({
            width,
            family,
            photo: name,
            label: lab.text,
            textColour: lab.color,
            brightestBehind: `rgb(${s.brightest.r},${s.brightest.g},${s.brightest.b})`,
            contrastOnBrightest: Number(onBright.toFixed(2)),
            contrastOnDarkest: Number(onDark.toFixed(2)),
          });
        });

        await page.close();
      }
    }
  }

  await browser.close();

  const worst = results.reduce((a, b) =>
    (a.contrastOnBrightest as number) <= (b.contrastOnBrightest as number) ? a : b
  );
  writeFileSync(
    OUT + 'mosaic-contrast.json',
    JSON.stringify({ generated: new Date().toISOString(), worst, results }, null, 2)
  );
  const fail = results.filter((r) => (r.contrastOnBrightest as number) < 4.5);
  console.log(
    `mosaic label contrast: ${results.length} measurements, worst ${worst.contrastOnBrightest}:1 (${worst.family} ${worst.photo} ${worst.width}px "${worst.label}")`
  );
  console.log(fail.length ? `FAIL ${fail.length} under 4.5:1` : 'PASS every label >= 4.5:1 on the brightest pixel behind it');
  if (fail.length) process.exitCode = 1;
}

main().catch((e) => {
  console.error(e);
  process.exitCode = 2;
});

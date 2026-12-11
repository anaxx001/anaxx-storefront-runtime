/**
 * Accessibility-change evidence: the same two stores at phone and desktop
 * width, rendered from the deployed preview, every file prefixed a11y-.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = process.env.SHOTS_OUT || '/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/screenshots';
const BASE = 'https://anaxx-storefront-preview.pages.dev';

const targets = [
  ['velora-hair', `${BASE}/s/velora-hair`],
  ['neria-skin', `${BASE}/s/neria-skin`],
];

const widths = [
  ['390', { width: 390, height: 844 }],
  ['1366', { width: 1366, height: 900 }],
];

mkdirSync(OUT, { recursive: true });

const browser = await chromium.launch({ args: ['--no-sandbox', '--disable-dev-shm-usage'] });

for (const [label, url] of targets) {
  for (const [w, viewport] of widths) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1, isMobile: w === '390' });
    const page = await ctx.newPage();
    const res = await page.goto(url, { waitUntil: 'networkidle', timeout: 60_000 });
    await page.waitForTimeout(900);
    const file = `${OUT}/a11y-${label}-${w}.png`;
    await page.screenshot({ path: file, fullPage: true });
    const extra = await page.evaluate(() => {
      const el = document.querySelector('.card__now, .qv__price');
      const chip = document.querySelector('.chip');
      const meta = document.querySelector('.foot__meta');
      const cs = (n, p) => (n ? getComputedStyle(n)[p] : null);
      return {
        price: cs(el, 'color'),
        chipBorder: cs(chip, 'borderTopColor'),
        footMeta: cs(meta, 'color'),
        title: document.title,
      };
    });
    console.log(`${file} ${res?.status()} price=${extra.price} chipBorder=${extra.chipBorder} footMeta=${extra.footMeta} title=${extra.title}`);
    await ctx.close();
  }
}

await browser.close();

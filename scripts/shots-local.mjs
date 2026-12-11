/**
 * Screenshots of the built runtime, served locally by scripts/serve-local.mjs,
 * at the two widths the Phase 1 brief asks for (390 phone, 1366 desktop).
 * Saved separately from the preview captures so the two states are never mixed.
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = process.env.SHOT_OUT || '/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/screenshots';
const BASE = process.env.BASE_URL || 'http://127.0.0.1:8788';
mkdirSync(OUT, { recursive: true });

const STORES = [
  ['velora-hair', 'starter'],
  ['neria-skin', 'growth'],
];

const browser = await chromium.launch();
for (const [slug, tier] of STORES) {
  for (const width of [390, 1366]) {
    const page = await browser.newPage({ viewport: { width, height: width === 390 ? 844 : 900 } });
    const res = await page.goto(`${BASE}/s/${slug}`, { waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    const info = await page.evaluate(() => ({
      title: document.title,
      token: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim(),
      bodyBg: getComputedStyle(document.body).backgroundColor,
      h1Font: getComputedStyle(document.querySelector('h1')).fontFamily.split(',')[0],
      fonts: [...document.fonts].filter((f) => f.status === 'loaded').map((f) => f.family),
      broken: [...document.images].filter((i) => i.complete && i.naturalWidth === 0).length,
      height: document.documentElement.scrollHeight,
    }));
    const file = `${OUT}/fixed-${slug}-${tier}-${width}.png`;
    await page.screenshot({ path: file, fullPage: true });
    console.log(JSON.stringify({ file, status: res.status(), ...info }));
    await page.close();
  }
}
await browser.close();

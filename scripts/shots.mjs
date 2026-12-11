/**
 * Phase 1 evidence: capture the same two stores at phone and desktop width.
 * Rendered from the deployed preview, so what the PNG shows is what the runtime
 * actually served (server HTML + progressive client enhancement).
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = process.env.SHOTS_OUT || '/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/screenshots';
const BASE = 'https://anaxx-storefront-preview.pages.dev';

const targets = [
  ['velora-hair-starter', `${BASE}/s/velora-hair`],
  ['neria-skin-growth', `${BASE}/s/neria-skin`],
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
    const file = `${OUT}/${label}-${w}.png`;
    await page.screenshot({ path: file, fullPage: true });
    const box = await page.evaluate(() => ({ h: document.documentElement.scrollHeight, t: document.title }));
    console.log(`${file} ${res?.status()} docHeight=${box.h} title=${box.t}`);
    await ctx.close();
  }
}

await browser.close();

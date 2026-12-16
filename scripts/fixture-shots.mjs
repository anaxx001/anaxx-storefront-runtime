/**
 * Screenshot the local fixture pages and the reference at the same widths.
 * /tmp/preview fits in neither: shots land in wig-port/shots/<page>-<width>.png
 */
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const OUT = '/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/wig-port/shots';
mkdirSync(OUT, { recursive: true });
const LOCAL = 'http://127.0.0.1:4321';
const REF = 'https://anaxx-wig-growth.pages.dev';

const targets = [
  { name: 'local-home', url: `${LOCAL}/home.html` },
  { name: 'local-bare', url: `${LOCAL}/bare.html` },
  { name: 'local-shop', url: `${LOCAL}/shop.html` },
  { name: 'local-collections', url: `${LOCAL}/collections.html` },
  { name: 'local-contact', url: `${LOCAL}/contact.html` },
  { name: 'starter-home', url: `${LOCAL}/starter.html` },
  { name: 'ref-home', url: `${REF}/` },
];

const browser = await chromium.launch();
const results = [];

for (const width of [390, 1366]) {
  const ctx = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 },
    deviceScaleFactor: 1,
    isMobile: width === 390,
    hasTouch: width === 390,
  });
  for (const t of targets) {
    const page = await ctx.newPage();
    try {
      const resp = await page.goto(t.url, { waitUntil: 'networkidle', timeout: 45000 });
      await page.waitForTimeout(900);
      const file = `${OUT}/${t.name}-${width}.png`;
      await page.screenshot({ path: file, fullPage: true });
      results.push({
        shot: file, status: resp?.status() ?? null, width,
        title: await page.title(),
        height: await page.evaluate(() => document.documentElement.scrollHeight),
      });
    } catch (err) {
      results.push({ shot: `${t.name}-${width}`, width, error: String(err).slice(0, 200) });
    }
    await page.close();
  }
  await ctx.close();
}

await browser.close();
console.log(JSON.stringify(results, null, 2));

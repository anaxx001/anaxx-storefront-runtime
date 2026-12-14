// Generic full-page screenshot: node scripts/_shot.mjs <url> <outPrefix>
// Writes <outPrefix>-390.png and <outPrefix>-1366.png
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';

const url = process.argv[2];
const out = path.resolve(process.argv[3] || 'shots/shot');
await mkdir(path.dirname(out), { recursive: true });

const browser = await chromium.launch();
const report = {};
for (const width of [390, 1366]) {
  const ctx = await browser.newContext({
    viewport: { width, height: width === 390 ? 844 : 900 },
    deviceScaleFactor: 1,
    reducedMotion: 'reduce',
  });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const failed = [];
  page.on('requestfailed', (r) => failed.push(r.url()));
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 45000 });
  } catch (e) {
    errors.push('goto: ' + e.message);
  }
  // settle fonts + any lazy observers
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    window.scrollTo(0, document.body.scrollHeight);
    await new Promise((r) => setTimeout(r, 900));
    window.scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 500));
  });
  const file = `${out}-${width}.png`;
  await page.screenshot({ path: file, fullPage: true });
  const h = await page.evaluate(() => document.body.scrollHeight);
  report[width] = {
    file,
    height: h,
    title: await page.title(),
    errors: [...new Set(errors)].slice(0, 10),
    failedRequests: [...new Set(failed)].slice(0, 10),
  };
  await ctx.close();
}
await browser.close();
console.log(JSON.stringify(report, null, 2));

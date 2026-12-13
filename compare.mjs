import { chromium } from 'playwright';
const BASE = 'https://anaxx-storefront-preview.pages.dev';
const b = await chromium.launch({ args: ['--no-sandbox'] });
for (const [slug, tag] of [['velora-hair-growth', 'growth'], ['neria-skin-starter', 'starter']]) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.goto(`${BASE}/s/${slug}`, { waitUntil: 'load' });
  await p.waitForTimeout(800);
  await p.evaluate(() => document.querySelector('.card, [class*="card"]')?.scrollIntoView({ block: 'start' }));
  await p.waitForTimeout(900);
  await p.screenshot({ path: `shots/pill-compare-${tag}.png` });
  await ctx.close();
}
await b.close();
console.log('done');

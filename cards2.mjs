import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--no-sandbox'] });
for (const [slug, tag] of [['/s/velora-hair-growth','growth'],['/s/neria-skin-starter','starter']]) {
  const ctx = await b.newContext({ viewport:{width:390,height:844}, deviceScaleFactor:3, isMobile:true, hasTouch:true });
  const p = await ctx.newPage();
  await p.goto('https://anaxx-storefront-preview.pages.dev'+slug, { waitUntil:'load' });
  await p.evaluate(() => document.getElementById('collection')?.scrollIntoView({block:'start'}));
  await p.waitForTimeout(900);
  const card = p.locator('.card').first();
  await card.screenshot({ path:`shots/card-${tag}-390.png` });
  await ctx.close();
}
await b.close();
console.log('ok');

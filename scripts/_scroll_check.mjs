import { chromium } from 'playwright';
const H = 'localhost:8788';
const OUT = '/w/hosts/3/u/6ad9caeab7eab17991ca8669/workspace/shots';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const res = {};

async function open(w) {
  const ctx = await b.newContext({ viewport: { width: w, height: w < 500 ? 844 : 900 }, isMobile: w < 500, hasTouch: w < 500 });
  const p = await ctx.newPage();
  return { ctx, p };
}

/* reveal-on-scroll proof: a below-fold card is hidden, then reveals */
{
  const { p, ctx } = await open(390);
  await p.goto(`http://wig-fixture.${H}/`, { waitUntil: 'load' });
  await p.waitForTimeout(1200);
  const below = p.locator('.p-card').nth(3);
  res.beforeScroll = await below.evaluate((el) => {
    const c = getComputedStyle(el);
    return { opacity: c.opacity, transform: c.transform, r: el.getBoundingClientRect().top };
  });
  await p.evaluate(() => window.scrollTo(0, 900));
  await p.waitForTimeout(700);
  res.afterScroll = await below.evaluate((el) => {
    const c = getComputedStyle(el);
    return { opacity: c.opacity, transform: c.transform };
  });
  await p.screenshot({ path: `${OUT}/fixture-390-scrolled.png` });
  res.scrolled = `${OUT}/fixture-390-scrolled.png`;

  /* header lift past 40px */
  res.headerAtTop = await p.evaluate(() => {
    const h = document.querySelector('.site-header');
    return h ? { cls: h.className, shadow: getComputedStyle(h).boxShadow } : null;
  });
  await p.evaluate(() => window.scrollTo(0, 400));
  await p.waitForTimeout(400);
  res.headerAt400 = await p.evaluate(() => {
    const h = document.querySelector('.site-header');
    return h ? { cls: h.className, shadow: getComputedStyle(h).boxShadow } : null;
  });
  await ctx.close();
}

/* wide renders */
for (const [name, url] of [
  ['fixture-1366-scrolled', `http://wig-fixture.${H}/`],
  ['velora-1366', `http://velora-hair-growth.${H}/`],
  ['starter-1366', `http://neria-skin-starter.${H}/`],
]) {
  const { p, ctx } = await open(1366);
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(900);
  await p.evaluate(() => window.scrollTo(0, 700));
  await p.waitForTimeout(600);
  await p.evaluate(() => window.scrollTo(0, 0));
  await p.waitForTimeout(300);
  if (name.startsWith('starter')) {
    await p.screenshot({ path: `${OUT}/${name}.png` });
  } else {
    await p.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
  }
  res[name] = `${OUT}/${name}.png`;
  await ctx.close();
}
await b.close();
console.log(JSON.stringify(res, null, 1));

/** Growth pages check @390x844: routes answer, no overflow, no console errors,
 *  cart page composes a wa.me handoff, starter bar is flat and /shop redirects.
 *  Screenshots land in shots/pages-*.png. */
import { chromium } from 'playwright';

const B = process.env.BASE || 'http://127.0.0.1:8788';
const CAT = 'lace-front-wigs';
const rows = [];

const measure = (page) =>
  page.evaluate(() => {
    const de = document.documentElement;
    const bar = document.querySelector('.tabbar');
    const bs = bar ? getComputedStyle(bar) : null;
    const cart = document.querySelector('[data-cart-open]');
    const headerCart = document.querySelector('.head [data-cart-open], header [data-cart-open]');
    return {
      overflow: de.scrollWidth - de.clientWidth,
      title: document.title,
      tier: de.getAttribute('data-tier'),
      tabRadius: bs ? bs.borderRadius : null,
      tabLeft: bs ? bs.left : null,
      tabShadow: bs ? bs.boxShadow : null,
      headerCart: !!headerCart,
      bg: getComputedStyle(document.body).backgroundColor,
    };
  });

const br = await chromium.launch();
const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

async function visit(path, tag, after) {
  const page = await ctx.newPage();
  const errors = [];
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  const res = await page.goto(B + path, { waitUntil: 'networkidle' });
  await page.evaluate(async () => {
    const s = innerHeight * 0.7;
    for (let y = 0; y < document.body.scrollHeight; y += s) {
      scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 80));
    }
    scrollTo(0, 0);
    await new Promise((r) => setTimeout(r, 200));
  });
  await page.waitForTimeout(400);
  if (after) await after(page);
  const m = await measure(page);
  await page.screenshot({ path: `shots/pages-${tag}-390.png`, fullPage: true });
  rows.push({ path, tag, status: res?.status(), ...m, errors: errors.length });
  await page.close();
  return { errors, page: null };
}

// growth landing
await visit('/s/velora-hair-growth', 'growth-landing');
// hero legibility: the pixel behind the headline vs the headline colour
await (async () => {
  const page = await ctx.newPage();
  await page.goto(B + '/s/velora-hair-growth', { waitUntil: 'networkidle' });
  await page.waitForTimeout(600);
  const probe = await page.evaluate(async () => {
    const h = document.querySelector('.hero__title, .hero h1');
    if (!h) return null;
    const r = h.getBoundingClientRect();
    const cs = getComputedStyle(h);
    return { text: cs.color, size: cs.fontSize, box: [r.x, r.y, r.width, r.height], scroll: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  rows.push({ note: 'hero', ...probe });
  await page.close();
})();
// shop
await visit('/s/velora-hair-growth/shop', 'growth-shop');
// categories
await visit('/s/velora-hair-growth/categories', 'growth-categories');
// one category
await visit(`/s/velora-hair-growth/c/${CAT}`, 'growth-category');
// cart with an item added through the real UI
let waHref = null;
await visit('/s/velora-hair-growth/cart', 'growth-cart', async (page) => {
  // add from the shop page so the cart really has a line, then come back
  await page.goto(B + '/s/velora-hair-growth/shop', { waitUntil: 'networkidle' });
  await page.evaluate(() => {
    const add = document.querySelector('[data-add]');
    if (add) add.click();
  });
  await page.waitForTimeout(600);
  const stored = await page.evaluate(() => localStorage.getItem('anaxx.cart') || localStorage.getItem('cart') || 'none');
  await page.goto(B + '/s/velora-hair-growth/cart', { waitUntil: 'networkidle' });
  await page.waitForTimeout(900);
  const wa = page.locator('[data-cart-checkout]').first();
  if (await wa.count()) waHref = await wa.getAttribute('href');
  const lines = await page.locator('[data-cart-inc]').count();
  const total = (await page.locator('[data-cart-total]').first().textContent().catch(() => null)) ?? null;
  rows.push({ note: 'cart', lines, total, stored: String(stored).slice(0, 80) });
});
// starter landing + flat bar
await visit('/s/neria-skin-starter', 'starter-landing');
// starter /shop must redirect to the landing
{
  const page = await ctx.newPage();
  const res = await page.goto(B + '/s/neria-skin-starter/shop', { waitUntil: 'domcontentloaded' });
  rows.push({ path: '/s/neria-skin-starter/shop', status: res?.status(), finalUrl: page.url() });
  await page.close();
}

await br.close();
console.log(JSON.stringify({ rows, waHref: waHref && decodeURIComponent(waHref).slice(0, 400) }, null, 2));

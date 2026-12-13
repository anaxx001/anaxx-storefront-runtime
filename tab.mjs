import { chromium } from 'playwright';
const url = 'https://anaxx-storefront-preview.pages.dev/s/velora-hair-growth';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const results = [];
for (const [name, w, h] of [['390', 390, 844], ['1366', 1366, 900]]) {
  const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 860, hasTouch: w < 860 });
  const p = await ctx.newPage();
  const errs = [];
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', (e) => errs.push(String(e)));
  await p.goto(url, { waitUntil: 'load' });
  await p.waitForTimeout(700);
  const info = await p.evaluate(() => {
    const bar = document.getElementById('tabbar');
    const cs = bar ? getComputedStyle(bar) : null;
    const tabs = Array.from(document.querySelectorAll('#tabbar .tab__i')).map((el) => ({
      label: (el.textContent || '').trim(),
      h: Math.round(el.getBoundingClientRect().height),
      w: Math.round(el.getBoundingClientRect().width),
      href: el.getAttribute('href'),
    }));
    const box = bar ? bar.getBoundingClientRect() : null;
    return {
      display: cs ? cs.display : null,
      position: cs ? cs.position : null,
      bottom: box ? Math.round(box.bottom) : null,
      viewportH: window.innerHeight,
      tabs,
      bodyPadBottom: getComputedStyle(document.body).paddingBottom,
      overflowX: document.documentElement.scrollWidth > window.innerWidth + 1,
    };
  });
  await p.screenshot({ path: `shots/tab-${name}.png`, fullPage: false });
  // tap the cart tab and see if the cart opens
  if (w < 860) {
    const opening = await p.evaluate(async () => {
      const cart = document.getElementById('cart');
      const before = cart ? cart.hidden : null;
      const btn = document.querySelector('#tabbar [data-cart-open]');
      if (btn) btn.click();
      await new Promise((r) => setTimeout(r, 250));
      return { before, after: cart ? cart.hidden : null };
    });
    info.cartTap = opening;
    // active state after scrolling to categories
    await p.evaluate(() => document.getElementById('categories')?.scrollIntoView());
    await p.waitForTimeout(800);
    info.activeAfterScroll = await p.evaluate(() =>
      Array.from(document.querySelectorAll('#tabbar .tab__i.is-active')).map((e) => (e.textContent || '').trim())
    );
    await p.screenshot({ path: `shots/tab-${name}-scrolled.png` });
  }
  info.consoleErrors = errs;
  results.push({ name, ...info });
  await ctx.close();
}
await b.close();
console.log(JSON.stringify(results, null, 2));

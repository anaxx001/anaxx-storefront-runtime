import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const out = [];
for (const slug of ['velora-hair-growth', 'neria-skin-starter']) {
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const p = await ctx.newPage();
  await p.goto(`https://anaxx-storefront-preview.pages.dev/s/${slug}`, { waitUntil: 'load' });
  await p.waitForTimeout(900);
  const info = await p.evaluate(() => {
    const m = document.querySelector('.card__media');
    const cs = m ? getComputedStyle(m) : null;
    const head = document.querySelector('.head');
    const panel = document.querySelector('.closing__panel');
    return {
      tier: document.documentElement.getAttribute('data-tier'),
      cardAspect: cs ? cs.aspectRatio : null,
      cardMediaH: m ? Math.round(m.getBoundingClientRect().height) : null,
      cardMediaW: m ? Math.round(m.getBoundingClientRect().width) : null,
      headAfter: head ? getComputedStyle(head, '::after').height : null,
      panelBorder: panel ? getComputedStyle(panel).borderTopColor : null,
      hasPill: !!(document.querySelector('.card__now') && getComputedStyle(document.querySelector('.card__now')).borderRadius.includes('999')),
      styleCount: document.querySelectorAll('style').length,
      sheetLinks: Array.from(document.querySelectorAll('link[rel=stylesheet]')).map((l) => l.href),
      perfNav: (() => { try { const n = performance.getEntriesByType('navigation')[0]; return n ? { type: n.type, transferSize: n.transferSize, duration: Math.round(n.duration) } : null; } catch { return null; } })(),
    };
  });
  out.push({ slug, ...info });
  await ctx.close();
}
await b.close();
console.log(JSON.stringify(out, null, 2));

import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--no-sandbox'] });
const out = {};
for (const [slug, tag] of [['/s/velora-hair-growth', 'growth'], ['/s/neria-skin-starter', 'starter']]) {
  for (const [w, h, vw] of [[390, 844, '390'], [1366, 900, '1366']]) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, isMobile: w < 860, hasTouch: w < 860 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    p.on('pageerror', (e) => errs.push(String(e)));
    await p.goto('https://anaxx-storefront-preview.pages.dev' + slug, { waitUntil: 'load' });
    await p.evaluate(() => document.getElementById('collection')?.scrollIntoView({ block: 'start' }));
    await p.waitForTimeout(900);
    const m = await p.evaluate(() => {
      const card = document.querySelector('.card');
      const media = card ? card.querySelector('.card__media, .card__img') : null;
      const pill = card ? card.querySelector('.card__now') : null;
      const mb = media ? media.getBoundingClientRect() : null;
      const ps = pill ? getComputedStyle(pill) : null;
      return {
        ratio: mb ? Math.round((mb.height / mb.width) * 1000) / 1000 : null,
        pill: ps ? { bg: ps.backgroundColor, color: ps.color, radius: ps.borderRadius, pad: ps.padding } : null,
        shadow: card ? getComputedStyle(card).boxShadow : null,
        lux: document.querySelectorAll('[data-lux]').length,
        revealed: document.querySelectorAll("[data-lux='in']").length,
      };
    });
    out[tag + '-' + vw] = { ...m, errs };
    await p.screenshot({ path: `shots/lux-${tag}-${vw}-cards.png` });
    await ctx.close();
  }
}
await b.close();
console.log(JSON.stringify(out, null, 2));


const { chromium } = require('playwright');
const B = 'https://02dae765.anaxx-storefront-preview.pages.dev';
(async () => {
  const br = await chromium.launch();
  for (const [slug, tag] of [['/s/velora-hair-growth','growth'], ['/s/neria-skin-starter','starter']]) {
    for (const [w,h] of [[390,844],[1366,900]]) {
      const ctx = await br.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
      const p = await ctx.newPage();
      await p.goto(B + slug, { waitUntil: 'networkidle' });
      await p.evaluate(async () => { const s = innerHeight*0.7;
        for (let y=0; y<document.body.scrollHeight; y+=s) { scrollTo(0,y); await new Promise(r=>setTimeout(r,120)); }
        scrollTo(0,0); await new Promise(r=>setTimeout(r,400)); });
      await p.waitForTimeout(800);
      await p.screenshot({ path: `shots/lux2-${tag}-${w}.png`, fullPage: true });
      await p.screenshot({ path: `shots/lux2-${tag}-${w}-hero.png` });
      await ctx.close();
    }
  }
  await br.close();
})();

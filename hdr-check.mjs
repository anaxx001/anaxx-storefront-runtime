import { chromium } from 'playwright';
const b = await chromium.launch({ args:['--no-sandbox'] });
for (const [w,h] of [[1366,900],[390,844]]) {
  const ctx = await b.newContext({ viewport:{width:w,height:h}, deviceScaleFactor:2, isMobile:w<860 });
  const p = await ctx.newPage();
  await p.goto('https://anaxx-commerce.pages.dev/', { waitUntil:'load' });
  await p.waitForTimeout(600);
  const out = await p.evaluate(() => {
    const r = (s) => { const e=document.querySelector(s); if(!e) return null; const b=e.getBoundingClientRect(); return {l:Math.round(b.left),r:Math.round(b.right),t:Math.round(b.top),b:Math.round(b.bottom)}; };
    const nav = document.querySelector('.site-nav, .header-nav, nav');
    const navB = nav ? nav.getBoundingClientRect() : null;
    const brand = document.querySelector('.brand');
    const img = document.getElementById('brand-logo');
    return { brand:r('.brand'), brandText:r('.brand-text'), logoImg:r('#brand-logo'), nav: navB?{l:Math.round(navB.left),r:Math.round(navB.right),t:Math.round(navB.top)}:null,
      header: r('.site-header'), scrollW: document.documentElement.scrollWidth, innerW: innerWidth,
      logoCS: getComputedStyle(img).borderRadius };
  });
  console.log(w, JSON.stringify(out));
  await p.screenshot({ path:`shots/mkt-header-${w}.png`, clip:{x:0,y:0,width:w,height:140} });
  await ctx.close();
}
await b.close();

import { chromium } from 'playwright';
const br = await chromium.launch();
const p = await (await br.newContext({viewport:{width:390,height:844},deviceScaleFactor:2})).newPage();
await p.goto('http://127.0.0.1:8788/s/velora-hair-growth',{waitUntil:'networkidle'});
await p.waitForTimeout(700);
console.log(JSON.stringify(await p.evaluate(() => {
  const g = (s) => { const e = document.querySelector(s); if(!e) return null; const r = e.getBoundingClientRect(); return {x:r.x,y:r.y+scrollY,w:r.width,h:r.height,fs:getComputedStyle(e).fontSize,c:getComputedStyle(e).color}; };
  return {hero:g('.hero--bleed'), title:g('.hero__title'), lede:g('.hero__lede')};
})));
await br.close();

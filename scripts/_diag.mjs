import { chromium } from 'playwright';
const br = await chromium.launch();
let p = await (await br.newContext({viewport:{width:768,height:1024}})).newPage();
await p.goto('https://anaxx-commerce.pages.dev/apply/',{waitUntil:'networkidle'});
console.log('apply', JSON.stringify(await p.evaluate(() => {
  const ps=[...document.querySelectorAll('p,li')].map(e=>[parseFloat(getComputedStyle(e).fontSize),(e.textContent||'').trim().length,e.className,e.tagName]);
  return ps.filter(x=>x[1]>60).sort((a,b)=>b[1]-a[1]).slice(0,4);
})));
let q = await (await br.newContext({viewport:{width:1024,height:768}})).newPage();
await q.goto('https://anaxx-storefront-preview.pages.dev/s/velora-hair-growth',{waitUntil:'networkidle'});
console.log('1024 bar', JSON.stringify(await q.evaluate(() => {
  const b=document.querySelector('.tabbar'); if(!b) return 'none';
  const cs=getComputedStyle(b); const r=b.getBoundingClientRect();
  return {display:cs.display, radius:cs.borderRadius, w:r.width, bottom:cs.bottom, tier:document.documentElement.dataset.tier};
})));
await br.close();

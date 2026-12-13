import { chromium } from 'playwright';
const br = await chromium.launch();
const p = await (await br.newContext({viewport:{width:768,height:1024}})).newPage();
for (const [n,u] of [['pack','https://anaxx-commerce.pages.dev/pack/'],['growth','https://anaxx-storefront-preview.pages.dev/s/velora-hair-growth']]) {
  await p.goto(u,{waitUntil:'networkidle'});
  console.log(n, JSON.stringify(await p.evaluate(() => {
    const out=[];
    for (const e of document.querySelectorAll('a,button,input,select,[role=button]')) {
      const r=e.getBoundingClientRect(); if(!r.width||!r.height) continue;
      const m=Math.min(r.width,r.height);
      if (m<44) out.push([Math.round(m), e.tagName.toLowerCase()+'.'+String(e.className).split(' ')[0], (e.textContent||'').trim().slice(0,14)]);
    }
    return out.slice(0,12);
  })));
}
await br.close();

import { chromium } from 'playwright';
const b = await chromium.launch({ executablePath: process.env.PW_CHROME });
for (const [slug,w,h,tag] of [['velora-hair-growth',390,844,'390'],['velora-hair-growth',1366,900,'1366']]) {
  const p = await b.newPage({ viewport:{width:w,height:h}, deviceScaleFactor:1 });
  const errs=[]; p.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  await p.goto(`https://anaxx-storefront-preview.pages.dev/s/${slug}`,{waitUntil:'networkidle'});
  await p.waitForTimeout(1200);
  await p.screenshot({path:`/w/hosts/1/u/6ad9caeab7eab17991ca8669/workspace/qa-${slug}-${tag}.png`, fullPage:true});
  console.log(slug,tag,'errors',errs.length,'height',await p.evaluate(()=>document.body.scrollHeight));
  await p.close();
}
await b.close();

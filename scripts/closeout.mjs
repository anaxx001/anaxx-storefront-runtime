import { chromium } from 'playwright';
const OUT='/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/screenshots';
const BASE='https://anaxx-storefront-preview.pages.dev';
const S='/s/priscofresh-test-2026-12?preview=1';
const b=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
let fails=0;
for(const [w,vp] of [['390',{width:390,height:844}],['1366',{width:1366,height:900}]]){
  const ctx=await b.newContext({viewport:vp,isMobile:w==='390'});
  const pg=await ctx.newPage();
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  const r=await pg.goto(BASE+S,{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(900);
  const oos=pg.locator('.card').filter({hasText:'ACM Deep White Body Lotion'}).first();
  const oosClass=await oos.getAttribute('class');
  const oosAdd=await oos.locator('[data-add]').count();
  console.log(`${w} home=${r.status()} oosCardClass="${oosClass}" oosAddButtons=${oosAdd} errs=${errs.length}`);
  await pg.screenshot({path:`${OUT}/closeout-home-${w}.png`,fullPage:true});

  // detail of the out-of-stock product must refuse purchase
  const r2=await pg.goto(BASE+'/s/priscofresh-test-2026-12/p/bc648724-43ee-4266-a569-75d29017eb91?preview=1',{waitUntil:'networkidle',timeout:90000});
  const body=await pg.content();
  const addOnDetail=await pg.locator('[data-add][data-id="bc648724-43ee-4266-a569-75d29017eb91"]').count();
  console.log(`${w} oosDetail=${r2.status()} addButtonPresent=${addOnDetail} saysUnavailable=${/out of stock|unavailable|sold out/i.test(body)}`);
  await pg.screenshot({path:`${OUT}/closeout-oos-detail-${w}.png`,fullPage:true});

  // a normal priced product still purchasable
  await pg.goto(BASE+'/s/priscofresh-test-2026-12/p/5e66fbb8-6892-4a61-8d96-1a745211a109?preview=1',{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(500);
  const okAdd=await pg.locator('[data-add]').count();
  console.log(`${w} pricedDetail addButtons=${okAdd}`);
  console.log(`${w} totalConsoleErrors=${errs.length}`);
  if(errs.length||oosAdd>0||addOnDetail>0||okAdd===0) fails++;
  await ctx.close();
}
await b.close();
console.log(fails===0?'ALL CHECKS PASS':'FAILURES: '+fails);

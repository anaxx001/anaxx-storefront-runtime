import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const OUT='/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/screenshots';
const BASE='https://anaxx-storefront-preview.pages.dev';
const S='/s/priscofresh-test-2026-12?preview=1';
const P='/s/priscofresh-test-2026-12/p/5e66fbb8-6892-4a61-8d96-1a745211a109?preview=1';
mkdirSync(OUT,{recursive:true});
const b=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
const vis = p => p.locator('.card:visible').count();
for(const [w,vp] of [['390',{width:390,height:844}],['1366',{width:1366,height:900}]]){
  const ctx=await b.newContext({viewport:vp,isMobile:w==='390'});
  const pg=await ctx.newPage();
  const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});
  let r=await pg.goto(BASE+S,{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(900);
  await pg.screenshot({path:`${OUT}/priscofresh-home-${w}.png`,fullPage:true});
  console.log(`home ${w} status=${r.status()} visibleCards=${await vis(pg)} errs=${errs.length}`);

  // search
  const box=pg.locator('.toolbar__search input, input.toolbar__input, .toolbar__search');
  const inp=pg.locator('input[type="search"], .toolbar__search input').first();
  if(await inp.count()){await inp.fill('lotion');await pg.waitForTimeout(500);
    console.log(`search ${w} "lotion" visible=${await vis(pg)}`);}
  else console.log(`search ${w} NO INPUT`);

  // category chip
  await pg.locator('.chip[data-filter="Body Care"]').click();
  await pg.waitForTimeout(500);
  console.log(`chip ${w} BodyCare visible=${await vis(pg)}`);
  await pg.screenshot({path:`${OUT}/priscofresh-category-${w}.png`,fullPage:true});
  await pg.locator('.chip[data-filter="all"]').click().catch(()=>{});
  await pg.waitForTimeout(300);

  // product detail
  r=await pg.goto(BASE+P,{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(700);
  await pg.screenshot({path:`${OUT}/priscofresh-detail-${w}.png`,fullPage:true});
  console.log(`detail ${w} status=${r.status()} title="${(await pg.title()).slice(0,50)}"`);

  // cart: add two priced items from detail then home
  const addBtn=pg.locator('[data-add]').first();
  const hasAdd=await addBtn.count();
  if(hasAdd){await addBtn.click();await pg.waitForTimeout(400);}
  await pg.goto(BASE+S,{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(600);
  const adds=pg.locator('[data-add]');
  const n=await adds.count();
  if(n>1){await adds.nth(1).click();await pg.waitForTimeout(400);}
  await pg.goto(BASE+'/s/priscofresh-test-2026-12/cart?preview=1',{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(700);
  const lines=await pg.locator('.cart__line, .cart-line, [data-cart-line]').count();
  const wa=await pg.locator('a[href*="wa.me"]').first().getAttribute('href').catch(()=>null);
  console.log(`cart ${w} lines=${lines} addBtns=${n} url=${(wa||'none').slice(0,90)}`);
  await pg.screenshot({path:`${OUT}/priscofresh-cart-${w}.png`,fullPage:true});
  console.log(`errs ${w} = ${errs.length}`);
  await ctx.close();
}
await b.close();

import { chromium } from 'playwright';
const OUT='/w/hosts/2/u/6ad9caeab7eab17991ca8669/workspace/screenshots';
const BASE='https://anaxx-storefront-preview.pages.dev';
const S='/s/priscofresh-test-2026-12?preview=1';
const b=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
for(const [w,vp] of [['390',{width:390,height:844}],['1366',{width:1366,height:900}]]){
  const ctx=await b.newContext({viewport:vp,isMobile:w==='390'});
  const pg=await ctx.newPage();
  await pg.goto(BASE+S,{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(700);
  const adds=pg.locator('[data-add]');
  await adds.nth(0).click();await pg.waitForTimeout(300);
  await adds.nth(1).click();await pg.waitForTimeout(300);
  await adds.nth(3).click();await pg.waitForTimeout(400);
  await pg.goto(BASE+'/s/priscofresh-test-2026-12/cart?preview=1',{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(800);
  await pg.screenshot({path:`${OUT}/priscofresh-cart-${w}.png`,fullPage:true});
  console.log(w,'lines',await pg.locator('[data-cart-list] li').count(),'total',await pg.locator('[data-cart-total]').first().innerText());
  await ctx.close();
}
await b.close();

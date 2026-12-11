import { chromium } from 'playwright';
const BASE='https://anaxx-storefront-preview.pages.dev';
const b=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true});
const pg=await ctx.newPage();
pg.on('console',m=>{if(m.type()==='error')console.log('CONSOLE',m.text().slice(0,200))});
pg.on('pageerror',e=>console.log('PAGEERROR',String(e).slice(0,200)));
pg.on('requestfailed',r=>console.log('REQFAIL',r.url().slice(0,120),r.failure()?.errorText));
for(const u of ['/s/velora-hair','/s/neria-skin','/s/priscofresh-test-2026-12?preview=1']){
  console.log('== '+u);
  await pg.goto(BASE+u,{waitUntil:'networkidle',timeout:90000});
  await pg.waitForTimeout(700);
}
await b.close();

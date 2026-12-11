import { chromium } from 'playwright';
const BASE='https://anaxx-storefront-preview.pages.dev';
const b=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage']});
const out=[];
const ctx=await b.newContext({viewport:{width:390,height:844},isMobile:true});
const pg=await ctx.newPage();
const errs=[];pg.on('console',m=>{if(m.type()==='error')errs.push(m.text())});

async function code(u){const r=await pg.goto(u,{waitUntil:'networkidle',timeout:90000});return r.status();}
out.push(['velora-hair',await code(BASE+'/s/velora-hair')]);
out.push(['neria-skin',await code(BASE+'/s/neria-skin')]);
out.push(['neria-skin-starter',await code(BASE+'/s/neria-skin-starter')]);
out.push(['velora-hair-growth',await code(BASE+'/s/velora-hair-growth')]);
out.push(['unknown slug',await code(BASE+'/s/does-not-exist')]);
out.push(['draft no preview',await code(BASE+'/s/priscofresh-test-2026-12')]);

// starter must have no search/filters
await pg.goto(BASE+'/s/velora-hair',{waitUntil:'networkidle'});
await pg.waitForTimeout(400);
out.push(['starter search inputs',await pg.locator('input[type="search"], .toolbar__search input').count()]);
out.push(['starter chips',await pg.locator('.chip').count()]);

// growth has them
await pg.goto(BASE+'/s/neria-skin',{waitUntil:'networkidle'});
await pg.waitForTimeout(400);
out.push(['growth search inputs',await pg.locator('input[type="search"], .toolbar__search input').count()]);
out.push(['growth chips',await pg.locator('.chip').count()]);

// cross-store product id (priscofresh product under velora)
const r=await code(BASE+'/s/velora-hair/p/5e66fbb8-6892-4a61-8d96-1a745211a109');
out.push(['cross-store product',r]);

// cart isolation: add on velora then check priscofresh cart
await pg.goto(BASE+'/s/velora-hair',{waitUntil:'networkidle'});
await pg.waitForTimeout(400);
const va=pg.locator('[data-add]').first();
if(await va.count()) await va.click();
await pg.waitForTimeout(400);
await pg.goto(BASE+'/s/priscofresh-test-2026-12/cart?preview=1',{waitUntil:'networkidle'});
await pg.waitForTimeout(500);
out.push(['priscofresh cart lines after velora add',await pg.locator('[data-cart-list] li').count()]);
out.push(['localStorage keys',(await pg.evaluate(()=>Object.keys(localStorage))).join(',')]);
out.push(['console errors',errs.length]);
await ctx.close();await b.close();
for(const [k,v] of out) console.log(`${k}: ${v}`);

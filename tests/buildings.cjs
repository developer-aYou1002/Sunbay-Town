'use strict';
const assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const [engine,out]=process.argv.slice(2);
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await require('playwright-core')[engine].launch();
 try{
 const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const tap=async(...ids)=>{for(const id of ids)await p.locator('#'+id).tap()};
 const shot=async id=>p.screenshot({path:path.join(out,id+'.png')});
 await p.goto(require('node:url').pathToFileURL(require('./target.cjs').entry('main')).href);
 await tap('newFarm','boy','start');
 const read=()=>p.evaluate(()=>JSON.stringify(Farm.state));
 const before=await read();
 await tap('settings','buildBook');
 const plans=await p.evaluate(()=>TownArt.plans);
 assert.equal(new Set(plans.map(r=>r.id)).size,18);
 for(const r of plans){
   assert.equal(new Set(r.levels.map(l=>l.title)).size,5);
   for(const l of r.levels)assert.equal(Object.keys(l.parts).length,6);
 }
 assert.equal(new Set(plans.flatMap(r=>r.levels.map(l=>l.purpose.split(' · ')[0]))).size,5);
 const rights=()=>p.evaluate(()=>Object.fromEntries(TownArt.plans.map(({id})=>[id,TownArt.rights(Farm.state,id)[0]])));
 assert.equal((await rights()).glass,0);
 await tap('plan-glass','rank-1');assert.match(await p.locator('#note').innerText(),/待解锁/);
 await tap('plan-solar','rank-5');await shot('catalog');
 assert.match(await p.locator('#note').textContent(),/追光|向阳/);
 await tap('clearArt');assert.equal(before,await read());
 await p.reload();await tap('continueFarm');assert.equal(before,await read());
 const tryOn=async(id,l)=>{
   await tap('settings','buildBook','plan-'+id,'rank-'+l);
   if(l===1)await shot(id+'-lineup');
   await tap('tryArt');await p.waitForTimeout(160);
 };
 const visit=async id=>{const q=await p.evaluate(k=>Qingwan.site(k),id);await p.touchscreen.tap(q.x,q.y)};
 for(let l=1;l<=5;l++){
   await tryOn('home',l);await shot('home-'+l);
   await visit('home');await tap('leaveRoom');
   assert.ok(await p.evaluate(()=>{const a=Qingwan.actor(),q=Homestead.entry(Farm.state.layout,'home');return Math.hypot(a.x-q.x,a.y-q.y)<1}));
 }
 assert.equal(before,await read());
 const seed=async s=>{await p.evaluate(x=>localStorage.setItem(Farm.key,JSON.stringify(x)),s);await p.reload();await tap('continueFarm')};
 const mature=require('./baseline.cjs').sample(JSON.parse(before),'mature',Date.now());
 await seed(mature);
 const portraits=async id=>{
   for(let l=1;l<=5;l++){
     await tryOn(id,l);await shot(id+'-'+l);
     const view=await p.evaluate(()=>Qingwan.camera());
     await p.evaluate(k=>Qingwan.focus({...Farm.state.layout.sites[k],y:Farm.state.layout.sites[k].y-55},1.64),id);
     await p.waitForTimeout(120);await shot(id+'-near-'+l);
     await p.evaluate(v=>Qingwan.focus(v,v.z),view);
   }
 };
 await portraits('mill');
 await visit('mill');await tap('make-flour','startGame');
 for(let j=1;j<=12;j++)await tap('quarter-'+j%4);
 await tap('finishGame','close');await shot('mill-working');
 await p.waitForFunction(()=>Farm.state.inventory.flour===1);
 await shot('mill-done');
 assert.equal(JSON.parse(await read()).inventory.wheat,8);
 const offline=require('./baseline.cjs').sample(JSON.parse(before),'transit',Date.now()-30000);
 await seed(offline);await shot('offline-batch');
 assert.equal(JSON.parse(await read()).inventory.flour,2);
 await p.reload();await tap('continueFarm');assert.equal(JSON.parse(await read()).inventory.flour,2);
 await seed(mature);await tap('focus');await portraits('coop');
 await visit('coop');await tap('make-egg','startGame','pauseGame','leaveGame');
 assert.equal(JSON.parse(await read()).inventory.feed,4);
 const cafe=structuredClone(mature);
 cafe.kitchen=await p.evaluate(()=>({...Farm.kitchen(Farm.state),breed:'snow',growth:2,coopLevel:2,breakfast:3,stall:true,milled:3,good:3,perfect:3}));
 Object.assign(cafe.inventory,{flour:5,egg:5});
 await seed(cafe);
 for(let l=1;l<=5;l++){
   await tryOn('stove',l);await tryOn('stall',l);
   for(const [distance,z] of [['mid',1],['near',1.9]]){
     await p.evaluate(z=>Qingwan.focus({x:1510,y:723},z),z);await p.waitForTimeout(130);await shot('kitchen-'+distance+l);
   }
 }
 const meal=JSON.parse(await read());
 await visit('stove');await tap('breakfast','serve-carrot');
 const sale=JSON.parse(await read());
 assert.equal(sale.coins-meal.coins,await p.evaluate(()=>Farm.menu.carrot.price));
 for(const k of ['pancake','carrot'])assert.equal(sale.inventory[k],meal.inventory[k]-1);
 await tap('close');await shot('kitchen-sale');
 await p.reload();await tap('continueFarm');assert.equal(JSON.parse(await read()).coins,sale.coins);
 await tap('warehouse','close');
 cafe.garden={stage:2,rev:2,coupon:false,pots:[null,null,null],gifts:3,stems:[0,0,0],delivered:0,wraps:[0,0]};
 await seed(cafe);
 const stock=JSON.parse(await read()).inventory;
 for(let i=1;i<=5;i++){
   await tryOn('glass',i);await tryOn('warehouse',i);
   await p.evaluate(()=>Qingwan.focus({x:300,y:853},1.26));await p.waitForTimeout(130);await shot('glass-store-'+i);
 }
 const store=await p.evaluate(()=>Qingwan.screen({x:164,y:746}));
 await p.touchscreen.tap(store.x,store.y);
 assert.match(await p.locator('body').innerText(),/小院仓库/);
 await tap('close');
 assert.deepEqual(JSON.parse(await read()).inventory,stock);
 await visit('glass');await tap('pot-0','bloom-1','pot-1','bloom-2','pot-2','close');
 assert.equal(JSON.parse(await read()).garden.pots.filter(Boolean).length,3);
 await shot('irrigation');
 Object.assign(cafe.town,{vendor:true,baker:true,fountain:true,bought:1,sown:1});
 Object.assign(cafe.garden,{rev:6,wraps:[2,1]});
 await seed(cafe);
 const district=['bridge','tailor','flowers','lodging','fountain'];
 for(const l of [1,2,3,4,5,0]){
   if(l===1||l===5||!l){
     for(const [i,id] of ['home','mill','coop','stove','stall','glass','warehouse'].entries())
       await tryOn(id,l||[3,5,1,2,4,5,2][i]);
     for(const [area,y] of [['north',504],['farm',1020]]){
       await p.evaluate(y=>Qingwan.focus({x:852,y},.79),y);
       await p.waitForTimeout(180);await shot(area+'-'+(l||'mixed'));
     }
   }
   for(const [i,id] of district.entries())await tryOn(id,l||[2,5,3,1,4][i]);
   await p.evaluate(()=>Qingwan.focus({x:1320,y:323},1.6));
   await shot('bridge-'+(l||'mixed'));await visit('bridge');await p.locator('#returnYard').waitFor();
   await p.waitForTimeout(450);await shot('market-'+(l||'mixed'));
   if(l===5){
     await visit('owner');await tap('seeRack','fit-breeze','wish','leaveShop');
     await visit('stall');await tap('glassPlan','pinBundle','bundle-1','close');
     assert.equal(JSON.parse(await read()).coins,cafe.coins+28);
     await visit('fountain');await tap('leavePool');
   }
   await tap('returnYard');await p.locator('#settings').waitFor();
 }
 cafe.town.sown=cafe.town.bought=3;
 cafe.street={stage:6,readyAt:0,trays:2,supplied:1,trips:1,shipments:1};
 await seed(cafe);
 const full=await read();
 const projects=await p.evaluate(()=>Farm.projects.map(o=>o.id));
 assert.equal(projects.length,6);
 const earned=await rights();
 for(const id of projects)assert.equal(earned[id],3);
 for(const l of [1,2,3,4,5,0]){
   for(const [i,id] of projects.entries())await tryOn(id,l||[4,1,5,2,3,5][i]);
   await visit('bridge');await tap('street');await p.waitForTimeout(740);
   await shot('avenue-'+(l||'mixed'));
   assert.equal(await p.evaluate(()=>Farm.street(Farm.state).stage),6);
   for(const id of projects){
     await visit(id);await tap('streetBack');
   }
   await tap('returnYard');await p.locator('#settings').waitFor();
 }
 assert.deepEqual(JSON.parse(await read()).street,JSON.parse(full).street);
 await p.reload();await tap('continueFarm');
 assert.equal(await p.evaluate(()=>TownArt.plans.every(o=>TownArt.rank(o.id,0)===0)),true);
 assert.deepEqual(await rights(),earned);
 await seed(JSON.parse(before));
 await visit('home');await tap('lightSettings');
 assert(await p.locator('#device-2').isDisabled());await tap('device-1','indoorDone','leaveRoom');
 await tryOn('home',4);await visit('home');await tap('lightSettings');
 assert(await p.locator('#device-4').isDisabled());
 await tap('device-2','device-8','indoorDone','leaveRoom');
 assert.equal(await p.locator('.atmosphere').count(),0);
 await p.emulateMedia({reducedMotion:'reduce'});
 await tryOn('home',5);await visit('home');await tap('lightSettings','device-4','indoorDone');
 assert.equal(await p.locator('.atmosphere .fan').evaluate(el=>getComputedStyle(el).animationName),'none');
 await shot('quiet-home');await tap('leaveRoom');await p.reload();await tap('continueFarm');
 assert.equal(JSON.parse(await read()).life.lighting,15);
 await visit('home');assert.equal(await p.locator('.atmosphere .curtain').count(),2);
 assert.equal(await p.locator('.atmosphere .fan').count(),0);await tap('leaveRoom');
 await seed(JSON.parse(before));assert.equal(JSON.parse(await read()).life.lighting,undefined);
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();

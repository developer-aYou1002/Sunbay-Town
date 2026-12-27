// WORK-065 已经营的小院从无生产扩展字段的旧档继续。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine,out]=process.argv.slice(2);
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await require('playwright-core')[engine].launch();
 try{
 const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(10000);
 const tap=async(...ids)=>{for(const id of ids)await p.locator('#'+id).tap()};
 const snap=async file=>{await p.waitForTimeout(300);await p.screenshot({path:path.join(out,file+'.png')});console.log(file)};
 const state=()=>p.evaluate(()=>Farm.state);
 const hit=async id=>{
   const q=await p.evaluate(k=>typeof k==='number'?Qingwan.center(k):Qingwan.site(k),id);
   assert.equal(await p.evaluate(q=>document.elementFromPoint(q.x,q.y)?.id,q),'world',String(id));
   await p.touchscreen.tap(q.x,q.y);
 };
 const resume=async()=>{await p.reload();await tap('continueFarm');await p.locator('#tray').waitFor()};
 try{
 await p.addInitScript(()=>{Date.now=()=>1800000080000+(window.advance||0);
 const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...args){if(window.quota)throw Error('quota');return set.apply(this,args)}});
 await p.goto(require('node:url').pathToFileURL(require('./target.cjs').entry('main')).href);
 await tap('newFarm','girl','start');await snap('01-new');
 await p.evaluate(()=>{
   const s=structuredClone(Farm.state);
   Object.assign(s,{coins:200,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
    unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
   s.plots=Array.from({length:13},(_,i)=>i%6===5?null:{crop:['wheat','carrot','tomato'][Math.floor(i/4)%3],plantedAt:Date.now()-90000});
   s.town.bridge=true;s.garden={stage:2,rev:2,coupon:false,pots:Array(3).fill(null),gifts:3,stems:[0,0,0],delivered:0,wraps:[0,0]};
   Object.assign(s.inventory,{wheat:30,feed:4,pancake:7,carrot:9,tomato:9});
   s.kitchen={...Farm.kitchen(s),breed:'snow',growth:2,coopLevel:2,breakfast:3,stall:true,milled:3,good:3,perfect:3};
   s.coins=500;s.garden.pots=[{kind:2,time:Date.now()},null,null,null,null,null];
   s.workshops.mill=[{item:'feed',start:Date.now(),id:1}];s.nextJob=2;
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();
 const focus=async id=>p.evaluate(id=>{const pt=Farm.state.layout.sites[id];Qingwan.focus({x:pt.x,y:pt.y-65},1.85)},id);
 const visit=async id=>{await focus(id);await p.waitForTimeout(220);await hit(id)};
 const initial=await state();assert.equal(initial.kitchen.coopLevel,2);
 await visit('mill');await snap('mill');await tap('facility');await snap('mill-up');
 await p.evaluate(()=>window.quota=true);await tap('upgradeSite');assert.deepEqual(await state(),initial);
 await p.evaluate(()=>window.quota=false);await p.evaluate(()=>{
   document.querySelector('#upgradeSite').click();
   document.querySelector('#upgradeSite').click();
 });
 assert.equal((await state()).coins,476);
 await tap('upgradeSite','swapMix','runMix');await snap('four');
 const queued=await state();assert.equal(queued.inventory.wheat,25);assert.equal(queued.coins,428);
 assert.deepEqual(queued.workshops.mill.map(j=>j.item),['feed','flour','flour','feed']);
 await resume();assert.deepEqual(await state(),queued);
 await visit('mill');await tap('cancel-4');await snap('cancel');
 await tap('close');await visit('coop');await snap('coop-menu');
 await tap('facility','upgradeSite');await snap('coop-max');await p.evaluate(()=>{
   document.querySelector('#collect').click();
   document.querySelector('#collect').click();
 });
 assert.match(await p.locator('.tierNote').innerText(),/仅供图鉴/);const eggs=await state();assert.equal(eggs.inventory.feed,3);assert.equal(eggs.inventory.egg,1);
 await tap('practice','startGame');await snap('practice');await p.locator('#finishGame').waitFor({timeout:35000});await tap('finishGame');assert.deepEqual(await state(),eggs);
 await tap('close');await snap('coop');
 await p.waitForFunction(()=>Qingwan.actor().phase==='scatter');
 assert.equal(await p.evaluate(()=>Qingwan.actor().facing),-1);
 await snap('scatter');await p.waitForFunction(()=>Qingwan.actor().phase==='idle');
 assert.equal((await state()).inventory.feed,3);await snap('flock');
 await visit('stove');await tap('facility','upgradeSite','plusPortion');await snap('prep');await tap('upgradeSite');await snap('season');await tap('cash','returnSite','breakfast','stallTools','upgradeSite','upgradeSite','dish-plate','plusPortion');await snap('plate');
 await tap('cash');const sold=await state();assert.equal(sold.inventory.pancake,2);assert.equal(sold.kitchen.good,0);assert.equal(sold.kitchen.perfect,2);
 await tap('close');await snap('stove');
 const stall=await p.evaluate(()=>{const a=Farm.state.layout.sites.stove;return Qingwan.screen({x:a.x+149,y:a.y+22})});
 await p.touchscreen.tap(stall.x,stall.y);await p.locator('#stallTools').waitFor();await tap('close');
 await p.setViewportSize({width:667,height:375});
 await visit('glass');await tap('batchGarden','wing');await snap('wing');await tap('buyWing','batchGarden','zone2','mixSeed3');await snap('batch');await tap('fillAll');await snap('pots');
 const flowers=await state();assert.deepEqual(flowers.garden.pots[0],initial.garden.pots[0]);assert.equal(flowers.garden.pots.length,9);
 assert.deepEqual(flowers.garden.pots.slice(3,6).map(p=>p.kind),[0,1,2]);
 await tap('close');await snap('glass');await resume();assert.deepEqual(await state(),flowers);
 await p.evaluate(()=>window.advance=150000);await visit('glass');await tap('batchGarden','zone2','pickAll');
 assert.deepEqual((await state()).garden.stems,[1,1,1]);assert((await state()).garden.pots[0]);
 assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){console.log(errors);await snap('failure');throw e}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

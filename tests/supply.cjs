// WORK-062 备料、共享库存与原单导航。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine,out]=process.argv.slice(2);
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await require('playwright-core')[engine].launch();
 try{
 const p=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:2,isMobile:true,hasTouch:true,offline:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));p.setDefaultTimeout(15000);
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
   Object.assign(s.garden,{rev:55,delivered:45,wraps:[2,1],stems:[0,0,0]});
   Object.assign(s.town,{vendor:true,baker:true,fountain:true,bought:3,sown:3});
   s.street={stage:6,trips:1,supplied:1,shipments:2,trays:1,readyAt:0};s.inventory.cosmos=1;s.style={base:0,purchases:["petal","breeze","gala"]};s.garden.stems=[3,0,0];
   s.coins=0;s.inventory.wheat=5;s.inventory.carrot=0;
   s.festival={start:Date.now(),round:1,served:[],closed:false};
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();const base=await state();
 await tap('order','slipLink');await snap('slip');
 const content=()=>p.locator('#content').innerText();
 assert.match(await content(),/街坊 2 · 丰收节 2/);
 assert.match(await content(),/小麦 · 存 5 · 可用 1/);
 const shortList=await p.addStyleTag({content:'.supplyList{max-height:180px}'});
 const offset=await p.locator('.supplyList').evaluate(el=>{el.scrollTop=80;return el.scrollTop});
 assert(offset>0);
 await tap('slipWheat','hint','slipLink');
 assert.equal(await p.locator('.supplyList').evaluate(el=>el.scrollTop),offset);
 await shortList.evaluate(el=>el.remove());
 await tap('slipBack');assert.equal(await p.locator('#need-carrot').count(),1);
 await tap('close','warehouse');await snap('stock');
 await tap('sell-wheat','sellAll');await snap('warning');await tap('cancelSale','close');
 assert.deepEqual(await state(),base);
 await tap('focus');await hit('bridge');await tap('street');await hit('depot');await tap('route-grain');
 await snap('grain');await tap('slipLink');assert.match(await content(),/还缺 3 份/);
 await tap('find-wheat','hint');await snap('return');
 assert.match(await p.locator('#heading').innerText(),/松林镇/);
 await tap('streetBack','route-fresh','slipLink','find-fish','leaveGame');
 assert.match(await p.locator('#heading').innerText(),/月泉镇/);
 await tap('streetBack','route-grain','slipLink','slipStock','slipLink');
 assert.match(await p.locator('#heading').innerText(),/松林镇/);
 assert.deepEqual((await state()).inventory,base.inventory);
 assert.deepEqual((await state()).order,base.order);
 await tap('close','returnYard');await resume();await hit('stove');await tap('slipLink','find-flour','slipLink');
 assert.equal(await p.locator('#heading').innerText(),'灶台');
 await tap('close');await hit('bridge');await hit('stall');await tap('slipLink','slipStock','slipLink');
 assert.match(await p.locator('#heading').innerText(),/花种摊/);
 await tap('glassPlan','slipLink');await snap('flowers');
 await tap('grow-1','slipLink');
 assert.match(await p.locator('#heading').innerText(),/花摊/);
 await tap('close','returnYard');await resume();
 await tap('order','slipLink','slipWheat');await hit(0);await hit(0);
 await tap('hint');assert.equal((await state()).inventory.wheat,6);
 assert.equal((await state()).coins,0);
 assert.equal(await p.locator('#need-carrot').count(),1);
 await tap('slipLink','slipWheat');
 const replacement=await p.evaluate(()=>{
   const f=Farm,choice=f.alternatives()[0],r=f.replace(f.state.order.id,choice.code);
   if(!r.ok)throw Error(r.error);
   return f.state.order;
 });
 await tap('hint');
 assert.match(await p.locator('#toast').innerText(),/原订单已更新/);
 assert.deepEqual((await state()).order,replacement);
 assert.equal(await p.locator('#panel').getAttribute('data-ticket'),String(replacement.id));
 assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){console.log(errors);await snap('failure');throw e}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

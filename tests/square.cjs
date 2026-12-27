// WORK-066 集市成长及穿搭记忆。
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
   Object.assign(s.garden,{rev:6,wraps:[2,1],stems:[0,0,0]});
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();
 const level=id=>p.evaluate(id=>Farm.district(Farm.state,id),id);
 const enter=async()=>{await hit('bridge');await p.locator('#returnYard').waitFor();await p.waitForTimeout(1000)};
 await enter();await snap('market-1');
 const before=await p.evaluate(()=>Qingwan.camera());
 await hit('owner');await tap('seeRack','fit-breeze','wish','leaveShop');
 assert.deepEqual(await p.evaluate(()=>Qingwan.camera()),before);
 assert.equal(await p.evaluate(()=>Farm.outfit(Farm.state)),'farmer');
 assert.equal((await state()).square.wish,'breeze');
 await hit('stall');await tap('glassPlan','pinBundle');await snap('orders');
 await tap('bundle-1');assert.equal(await level('stall'),1);
 await tap('bundle-0','bundle-0','close');
 assert.equal(await level('stall'),2);
 await hit('tailor');await snap('wish');
 await tap('buySuit','buySuit','wear');
 assert.equal((await state()).outfit,'breeze');
 assert.equal(await level('tailor'),1);await snap('market-2');
 await tap('returnYard');
 for(const id of ['daily','sport'])await tap('wardrobe','try-'+id,'wear');
 assert.equal(await level('tailor'),2);
 await p.evaluate(()=>{
   const s=structuredClone(Farm.state);
   Object.assign(s.town,{vendor:true,baker:true,fountain:true,bought:1,sown:1});
   s.flowerFair={round:2,start:Date.now(),given:3,won:2,claimed:true,rev:10};
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await p.setViewportSize({width:667,height:375});await resume();await enter();
 await hit('owner');await tap('windowLook');
 assert.equal((await state()).square.display,'sport');
 await hit('tailor');await tap('fit-breeze','display','leaveShop');
 await hit('owner');await tap('leaveOwner');await hit('lodging');await tap('lounge');await snap('lounge');await tap('host','close');
 await hit('fountain');await snap('pool');
 await p.evaluate(()=>window.quota=true);await tap('replant');assert.equal((await state()).square.color,0);
 await p.evaluate(()=>window.quota=false);await tap('replant');
 await hit('fountain');await tap('photo');await snap('portrait');await tap('photoBack');
 await snap('market-3');const done=await state();
 assert.equal(done.square.color,1);assert.equal(done.square.display,'breeze');assert.equal(done.square.pin,1);
 assert.equal(done.square.back,true);assert.equal(done.square.wish,'');
 await resume();assert.deepEqual(await state(),done);
 await enter();await p.setViewportSize({width:960,height:440});await snap('panorama');
 assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){console.log(errors);await snap('failure');throw e}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

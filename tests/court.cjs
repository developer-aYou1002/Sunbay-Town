// WORK-064。三档住宅、旧档迁入、两套客厅和满扩田实际触点。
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
 await p.addInitScript(()=>{const t=Date.now();Date.now=()=>Math.floor(t/600000)*600000+80000+Math.round(performance.now());
 const set=Storage.prototype.setItem;Storage.prototype.setItem=function(...args){if(window.quota)throw Error('quota');return set.apply(this,args)}});
 await p.goto(require('node:url').pathToFileURL(require('./target.cjs').entry('main')).href);
 await tap('newFarm','girl','start');await snap('01-new');
 assert((await state()).layout.court);
 for(const z of [.81,1,1.65]){
   const [gate,q,cam]=await p.evaluate(z=>{
     const gate=Homestead.entry(Farm.state.layout,'home');
     Qingwan.focus(gate,z);return [gate,Qingwan.screen(gate),Qingwan.camera()];
   },z);
   if(z===.81){
     await p.touchscreen.tap(q.x,q.y);
     await p.waitForFunction(()=>Qingwan.actor().phase==='idle');
   }
   await p.touchscreen.tap(q.x,q.y);
   await p.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
   await tap('leaveRoom');
   const [a,b]=await p.evaluate(()=>[Qingwan.actor(),Qingwan.camera()]);
   assert.deepEqual({x:a.x,y:a.y},gate);assert.deepEqual(b,cam);
 }
 await p.evaluate(()=>Qingwan.focus({x:1230,y:1050},1.7));
 await tap('neighbors','enterHome','leaveRoom');
 const [feet,z]=await p.evaluate(()=>[Qingwan.screen(Qingwan.actor()),Qingwan.camera().z]);
 assert(feet.x>75&&feet.x<769&&feet.y>90&&feet.y<325);assert.equal(z,1.7);
 await resume();
 await hit('home');await tap('zone-1');
 assert.equal(await p.locator('#room').getAttribute('aria-label'),'客厅');
 assert.match(await p.locator('#toast').innerText(),/2 级/);
 await tap('leaveRoom');
 await tap('design');await snap('02-menu');await tap('design-upgrade');await snap('03-short');
 assert(await p.locator('#applyEdit').isDisabled());await tap('cancelEdit');
 await p.evaluate(()=>{
   const s=structuredClone(Farm.state);
   Object.assign(s.inventory,{egg:2,flour:2});Object.assign(s,{coins:200,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
    unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
   s.plots=Array.from({length:13},(_,i)=>i%6===5?null:{crop:['wheat','carrot','tomato'][Math.floor(i/4)%3],plantedAt:Date.now()-90000});
   s.town.bridge=true;s.garden={stage:2,rev:2,coupon:false,pots:Array(3).fill(null),gifts:3,stems:[0,0,0],delivered:0,wraps:[0,0]};
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();await tap('design','design-upgrade');await snap('04-up');
 await p.evaluate(()=>window.quota=true);await tap('applyEdit');assert.equal((await state()).coins,200);
 await p.evaluate(()=>window.quota=false);await tap('applyEdit');assert.equal((await state()).coins,164);
 await p.evaluate(()=>{
   const s=structuredClone(Farm.state);
   s.inventory.flour=0;s.workshops.mill=[{id:s.nextJob++,item:'flour',start:Math.floor(Date.now()/600000)*600000+80000}];
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();
 const origin=await p.evaluate(()=>Qingwan.camera()),snapshot=(await state()).life;
 for(let round=0;round<10;round++){
   await hit('home');
   if(round===0){
     await tap('zone-1');
     await p.evaluate(()=>{const t=Date.now();Date.now=()=>t+30000});
     await p.waitForFunction(()=>!Farm.state.workshops.mill.length);
     await tap('cookHere','leaveGame');await snap('ten-inside');
   }
   await tap('leaveRoom');
   const out=await p.evaluate(()=>[Qingwan.camera(),Qingwan.actor(),document.querySelector('#room').hidden,document.querySelector('#shade').hidden,document.querySelector('.living')===null]);
   assert.deepEqual(out[0],origin);
   assert.deepEqual([out[1].x,out[1].y, ...out.slice(2)],[520,655,true,true,true]);
 }
 assert.deepEqual((await state()).life,snapshot);
 assert.equal((await state()).inventory.flour,1);
 await snap('ten-outside');
 await hit('home');await snap('05-room');
 const prior=(await state()).life;
 const slide=async dest=>{
   const a=await p.locator('#space-1').boundingBox();
   await p.mouse.move(a.x+a.width/2,a.y+a.height/2);
   await p.mouse.down();await p.mouse.move(...dest,{steps:5});await p.mouse.up();
 };
 await slide([30,185]);assert.match(await p.locator('#toast').innerText(),/门口/);
 await slide([420,75]);assert.match(await p.locator('#toast').innerText(),/地板/);
 await slide([600,190]);assert.match(await p.locator('#toast').innerText(),/已有/);
 await tap('piece-0','space-8','rotatePiece','resetPiece','leaveRoom');
 assert.deepEqual((await state()).life,prior);
 await slide([720,260]);await tap('rotatePiece');await snap('05-rotation');
 await tap('saveRoom');assert.equal((await state()).life.turns[0],1);
 await tap('sit');assert.equal(await p.locator('.roomActor').getAttribute('data-anchor'),'space-9');
 await tap('sit');
 await tap('undoPiece');assert.deepEqual((await state()).life.room,prior.room);
 assert.equal((await state()).life.turns,undefined);
 await tap('zone-1','piece-1','space-4','saveRoom','zone-2');
 assert.equal(await p.locator('#room').getAttribute('aria-label'),'厨房');
 assert.equal((await state()).life.room[1],14);await snap('05-kitchen');
 const pantry=(await state()).inventory;
 await tap('cookHere','startGame','pauseGame','leaveGame');
 assert.deepEqual((await state()).inventory,pantry);
 await tap('zone-0');
 await tap('changePlan','piece-0','space-8','saveRoom','changePlan');
 assert.equal((await state()).life.room[0],1);await tap('leaveRoom');await resume();
 await hit('home');await tap('changePlan');assert.equal((await state()).life.room[0],8);await tap('leaveRoom');
 await tap('design','design-well','applyEdit');await hit('well');await snap('06-well');await tap('close');
 await tap('design','design-pavilion','applyEdit');await hit('pavilion');await p.waitForFunction(()=>Qingwan.actor().phase==='idle');await snap('07-photo');assert.equal(await p.evaluate(()=>Qingwan.actor().away),false);await tap('endPhoto');
 await resume();await snap('08-court');
 await p.setViewportSize({width:1440,height:810});
 await p.evaluate(()=>Qingwan.focus({x:836,y:722},.84));await snap('wide');
 await p.setViewportSize({width:844,height:390});await p.evaluate(()=>Qingwan.reset());
 await tap('design','design-home');
 const dest=await p.evaluate(()=>Qingwan.screen({x:520,y:490}));
 await p.touchscreen.tap(dest.x,dest.y);await snap('09-move');await tap('applyEdit');
 assert.deepEqual((await state()).layout.sites.home,{x:520,y:490});
 await tap('design','design-upgrade');await snap('10-preview');await tap('applyEdit');
 assert.equal((await state()).coins,68);
 await tap('design','looks');await snap('11-looks');await tap('terrace1','design','looks','skin1');
 assert.equal((await state()).layout.level,3);await resume();await snap('12-red');
 await tap('design','looks','skin3');await resume();await snap('13-manor');
 await hit('home');await tap('zone-2','rest');await snap('13-bedroom');
 await tap('zone-3','piece-2','space-9','saveRoom');await snap('13-balcony');
 await tap('leaveRoom');await resume();
 assert.equal((await state()).life.room[2],39);
 await hit('home');await tap('changePlan','zone-1');
 assert.deepEqual((await state()).life.room,[1,14,3,-1,-1,-1]);
 await tap('zone-0','piece-1','space-6','saveRoom','changePlan','zone-0','piece-2','space-4','saveRoom','leaveRoom');
 const s=await state();assert.equal(s.layout.terrace,1);assert.equal(s.life.room[0],8);assert.equal(s.coins,68);
 await p.evaluate(()=>{const s=structuredClone(Farm.state);s.layout=Homestead.initial(true);s.plots=Array(24).fill(null);
 s.layout.sites.well={x:840,y:990};
 s.layout.tiles=[{...Homestead.snap('road',{x:600,y:900}),kind:'road'}];if(Homestead.check(s.layout))throw Error(Homestead.check(s.layout));localStorage.setItem(Farm.key,JSON.stringify(s))});
 await resume();const before=await state();await tap('design','moveCourt');await snap('14-relocate');await tap('stayHere','close');
 assert.deepEqual(await state(),before);
 await tap('design','moveCourt','acceptMove');await resume();const after=await state();
 assert.equal(after.layout.level,2);assert.equal(after.coins,before.coins+1);assert.deepEqual(after.life,before.life);
 assert.equal(after.layout.sites.well.x,280);
 for(const [width,height] of [[667,375],[844,390],[1280,720]]){
   await p.setViewportSize({width,height});await tap('focus');
   await snap('fields-'+width);await hit(0);await hit(23);
   await p.evaluate(()=>{const t=Date.now();Date.now=()=>t+12000});
   await hit(0);await hit(23);await tap('focus');await hit('home');await tap('leaveRoom');
 }
 assert.equal((await state()).inventory.wheat,after.inventory.wheat+6);
 assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){console.log(errors);await snap('failure');throw e}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

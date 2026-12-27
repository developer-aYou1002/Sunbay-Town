// WORK-068 两位主角的纪念装、付费装与换端。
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
   Object.assign(s.town,{bought:2,sown:2,vendor:true,baker:true,fountain:true});
   s.street={stage:3,readyAt:0,trays:0,supplied:0,trips:1,shipments:0};
   Object.assign(s.garden,{rev:55,delivered:45});
   s.style={base:0,purchases:['petal','breeze','gala']};
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();
 const owns=()=>p.evaluate(()=>Object.keys(Farm.suits).filter(k=>Farm.closet(Farm.state,k)).length);
 assert.equal(await owns(),10);
 await tap('wardrobe','try-morning','favorite','compare');await snap('morning');
 for(const f of [8,11,16,0]){
   await tap('view-'+f);
   assert.equal(await p.locator('#view-'+f).getAttribute('aria-pressed'),'true');
   assert.ok(await p.evaluate(()=>document.querySelector('#content').scrollWidth<=document.querySelector('#content').clientWidth+2));
   await snap('direction-'+f);
 }
 await tap('backRack','group-liked','try-morning','wear');await resume();
 assert.equal((await state()).outfit,'morning');
 for(const k of ['sage','rain','star']){
   const before=await state();
   await tap('wardrobe','toTailor','fit-'+k,'shopFit','view-7');
   assert.equal(await p.locator('#pair-1').getAttribute('data-pose'),'7');
   await tap('backRack','buySuit','leaveShop','leaveShop');
   assert.deepEqual(await state(),before);
   await tap('wardrobe','toTailor','fit-'+k,'buySuit');
   assert(await p.locator('#fit-'+k).isDisabled());
   assert.match(await p.locator('#content').innerText(),/余额.*＝/);
   if(k==='sage'&&engine==='chromium'){
     const client=await p.context().newCDPSession(p);
     const {x,y,width,height}=await p.locator('#buySuit').boundingBox();
     const a={x:x+width/2,y:y+height/2,id:1},b={...a,x:a.x-100,id:2};
     const send=(type,...touchPoints)=>client.send('Input.dispatchTouchEvent',{type,touchPoints});
     await send('touchStart',a);await send('touchStart',a,b);
     await send('touchMove',a,{...b,x:b.x-35});await send('touchEnd');
     await send('touchStart',a);await send('touchMove',{...a,y:a.y-75});await send('touchEnd');
     await p.waitForTimeout(250);await client.detach();assert.deepEqual(await state(),before);
   }
   await p.evaluate(()=>window.quota=true);await tap('buySuit');assert.deepEqual(await state(),before);
   await p.evaluate(()=>window.quota=false);await tap('buySuit','wear');await resume();
   assert.equal((await state()).outfit,k);
 }
 assert.equal(await owns(),13);
 await p.setViewportSize({width:667,height:375});
 for(const hero of ['girl','boy']){
   await p.evaluate(hero=>localStorage.setItem(Farm.key,JSON.stringify({...Farm.state,hero})),hero);
   await resume();await tap('wardrobe');await snap(hero);
   assert.equal(await p.locator('.outfits button').count(),13);
   assert.deepEqual(await p.evaluate(()=>Array.from(document.querySelectorAll('#heading,#panel button')).filter(el=>{
     const b=el.getBoundingClientRect();return b.width&&(b.top<0||b.bottom>innerHeight+1||b.left<0||b.right>innerWidth+1);
   }).map(el=>el.id)),[]);
   const owned=await state();
   await tap('group-party','try-star','compare','togglePose');
   for(const f of [4,5,6,7]){
     await tap('view-'+f);await snap(hero+'-work-'+f);
   }
   await tap('backRack','keepSuit');assert.deepEqual(await state(),owned);
   assert.equal(await p.evaluate(()=>{
     const cv=document.createElement('canvas');
     let frames=0;
     // file: 下无法回读跨源像素。检查每个绘制源、裁片与输出变换，留活动帧截图。
     const ctx=cv.getContext('2d'),image=ctx.drawImage.bind(ctx);
     ctx.drawImage=(sheet,x,y,w,h,...dst)=>{
       if(!sheet.width||!sheet.height||w<=0||h<=0||x<0||y<0||x+w>sheet.width||y+h>sheet.height)
         throw Error('越界裁片 '+cv.dataset.suit+' '+cv.dataset.pose);
       const m=ctx.getTransform();
       if(!m.a||!m.d||dst.some(n=>!Number.isFinite(n)))throw Error('无效变换');
       image(sheet,x,y,w,h,...dst);frames++;
     };
     for(const suit of Object.keys(Farm.suits))for(let f=0;f<20;f++){
       const plan=TownOutfits.fit(Farm.state.hero,suit,f);
       TownOutfits.pose(cv,Farm.state.hero,suit,f);
       if(plan.hair!==plan.shoes||cv.dataset.suit!==plan.coat)throw Error('错配 '+suit);
     }
     return frames;
   }),260);
   for(const k of ['morning','sage','baking','rain','weekend','star']){
     await tap('wardrobe','try-'+k,'wear');
     assert.equal(await p.locator('#portrait').getAttribute('data-suit'),hero+'-'+k);
     await p.evaluate(k=>{
       const c=document.createElement('canvas').getContext('2d');
       for(let i=0;i<20;i++){c.save();TownOutfits.draw(c,Farm.state.hero,k,i,10,false,false);c.restore()}
     },k);
   }
   await tap('neighbors','enterHome');assert.equal(await p.locator('.roomActor').getAttribute('data-suit'),hero+'-star');await tap('leaveRoom');
   await hit('bridge');await tap('street');await snap(hero+'-station');await tap('returnYard');
   if(hero==='girl'){
     await tap('pets','choose-cat');await p.fill('#petName','小桃');await tap('adoptPet','petDone');
   }else await p.emulateMedia({reducedMotion:'reduce'});
   await resume();
   const wheat=(await state()).inventory.wheat;
   await tap('neighbors','meet-carpenter','talk','story','give');
   const now=await state();
   assert.equal(now.pet.follow,true);assert.equal(now.outfit,'star');
   assert.equal(now.life.friends.carpenter.step,hero==='girl'?1:2);
   if(hero==='girl')assert.equal(now.inventory.wheat,wheat-2);
   assert.match(await p.locator('.speech').innerText(),/交付.*余.*好感/);
   await snap(hero+'-receipt');await tap('close');
   const before=await state();await resume();assert.deepEqual(await state(),before);
 }
 assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){console.log(errors);await snap('failure');throw e}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

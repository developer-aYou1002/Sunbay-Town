// WORK-070 低配画布、触点、升级报价与扣款。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine,out]=process.argv.slice(2);
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await require('playwright-core')[engine].launch();
 try{
 const p=await browser.newPage({viewport:{width:667,height:375},deviceScaleFactor:2,isMobile:true,hasTouch:true,offline:true});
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
 const pixels=()=>p.evaluate(()=>document.querySelector('#world').width);
 const center=()=>p.evaluate(()=>Qingwan.center(0));
 const at=await center();
 assert.equal(await pixels(),1334);
 await tap('settings','lite');await snap('lite');
 assert.equal(await pixels(),667);assert.deepEqual(await center(),at);
 assert.equal(await p.locator('#quiet').getAttribute('aria-pressed'),'false');
 await tap('resume');await hit(0);await resume();
 assert.equal((await state()).plots[0].crop,'wheat');
 assert.equal(await pixels(),667);
 await tap('settings','lite','resume');assert.equal(await pixels(),1334);
 await hit(1);await hit(2);await p.evaluate(()=>window.advance=11000);
 await hit(0);await hit(1);await hit(2);await tap('order','deliver','expand');
 assert.match(await p.locator('#content').innerText(),/建完余 8 币/);
 await tap('buy','expand');
 assert.match(await p.locator('#content').innerText(),/合计差 7 币/);
 await snap('reserve');await tap('close');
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
 const text=()=>p.locator('.upgradeArt').innerText();
 await hit('stove');await tap('facility','upgradeSite');
 assert.match(await text(),/12 份/);assert.match(await text(),/余 128 金币/);
 await snap('stove');
 await tap('upgradeSite','returnSite','breakfast','stallTools','upgradeSite');
 assert.match(await text(),/7 份/);assert.match(await text(),/余 44 金币/);
 await snap('stall');
 await tap('upgradeSite','dish-plate','cash');
 assert.equal((await state()).coins,122);
 await p.evaluate(()=>{
   const s=structuredClone(Farm.state);s.coins=0;
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();await hit('mill');await tap('facility');
 assert.match(await text(),/还差 24 金币/);assert.match(await text(),/直售 12 份/);await snap('short');
 assert.equal(await p.locator('#upgradeSite').count(),0);
 assert.equal((await state()).coins,0);
 assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){console.log(errors);await snap('failure');throw e}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

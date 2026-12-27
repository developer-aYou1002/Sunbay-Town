// WORK-061 花房连种、批量交付及回滚。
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
 await p.evaluate(()=>{
   const s=structuredClone(Farm.state);
   Object.assign(s,{coins:200,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
    unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
   s.plots=Array.from({length:13},(_,i)=>i%6===5?null:{crop:['wheat','carrot','tomato'][Math.floor(i/4)%3],plantedAt:Date.now()-90000});
   s.town.bridge=true;s.garden={stage:2,rev:2,coupon:false,pots:Array(3).fill(null),gifts:3,stems:[0,0,0],delivered:0,wraps:[0,0]};
   Object.assign(s.inventory,{wheat:30,feed:4,pancake:7,carrot:9,tomato:9});
   s.garden={stage:2,rev:12,coupon:false,pots:Array(6).fill({kind:0,time:Date.now()-30000}),gifts:0,stems:[0,0,0],delivered:0,wraps:[0,0]};delete s.style;
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();await hit('glass');
 const initial=await state();
 await tap('quickCut','cancelCut');assert.deepEqual(await state(),initial);
 await tap('quickCut');await snap('preview');await tap('repeatCut','wrapAll-0','sendAll-0');await snap('confirm');
 const wrapped=await state();
 assert.equal(wrapped.coins,194);assert.equal(wrapped.garden.wraps[0],2);
 await tap('cancelSend');assert.deepEqual(await state(),wrapped);
 await tap('sendAll-0');await p.evaluate(()=>window.quota=true);await tap('confirmSend');
 assert.deepEqual(await state(),wrapped);
 await p.evaluate(()=>window.quota=false);await tap('confirmSend');await snap('receipt');
 assert.equal((await state()).coins,222);assert.equal(await p.evaluate(()=>Farm.diamonds(Farm.state)),35);
 assert.equal(await p.evaluate(r=>Farm.gardening(r,'deliver',0,2).ok,wrapped.garden.rev),false);
 await resume();assert.equal((await state()).garden.delivered,2);
 await p.evaluate(()=>{
   const s=structuredClone(Farm.state);s.coins=1;
   s.garden.pots=[0,1,2,0,1,null].map((kind,i)=>kind===null?null:{kind,time:Date.now()-(i===4?0:120000)});
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await resume();await hit('glass');await tap('quickCut');await snap('short');await tap('repeatCut');
 const g=(await state()).garden;assert.deepEqual(g.stems,[2,1,1]);
 assert.deepEqual(g.pots.map(x=>x?.kind??null),[0,null,null,null,1,null]);
 assert.equal((await state()).coins,0);
 assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){console.log(errors);await snap('failure');throw e}
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

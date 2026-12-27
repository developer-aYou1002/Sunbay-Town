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
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();

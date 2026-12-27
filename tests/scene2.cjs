'use strict';
const {chromium,webkit}=require('playwright-core'),assert=require('node:assert/strict'),path=require('node:path'),fs=require('node:fs');
const [engine,out]=process.argv.slice(2);
const url=require('node:url').pathToFileURL(require('./target.cjs').entry('main')).href;
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await ({chromium,webkit})[engine].launch();
 try{
 const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,offline:true});
 p.setDefaultTimeout(7500);
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const tap=async(...ids)=>{for(const id of ids)await p.locator('#'+id).tap()};
 const snap=async id=>{await p.waitForTimeout(180);await p.screenshot({path:path.join(out,id+'.png')})};
 const point=async(x,y)=>{const q=await p.evaluate(v=>Qingwan.screen(v),{x,y});await p.touchscreen.tap(q.x,q.y)};
 const read=()=>p.evaluate(()=>Farm.state);
 const resume=async()=>{await p.reload();await tap('continueFarm')};
 await p.goto(url);await tap('newFarm','boy','start');
 const fresh=await read();
 await tap('design','design-home','survey');
 await point(810,622);assert.ok(await p.locator('#applyEdit').isDisabled());await snap('conflict');
 await tap('undoEdit');assert.ok(await p.locator('#applyEdit').isDisabled());await tap('cancelEdit');
 assert.deepEqual(await read(),fresh);
 await tap('design','design-home','survey');await point(520,490);await snap('survey');
 await tap('applyEdit');await resume();
 assert.deepEqual((await read()).layout.sites.home,{x:520,y:490});
 console.log('085 PASS');
 // A pinch starts on an actionable surface. Neither finger may leak a tap on release.
 if(engine==='chromium'){
   const dev=await p.context().newCDPSession(p);
   const touch=(type,...a)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints:a.map(({x,y},id)=>({x,y,id}))});
   for(const [width,height] of [[667,375],[844,390],[1280,720]]){
     await p.setViewportSize({width,height});
     await p.evaluate(()=>{const s=document.querySelector('#play').style;s.paddingLeft='18px';s.paddingRight='6px';window.dispatchEvent(new Event('resize'));Qingwan.reset()});
     const before=await read();
     for(let k=0;k<10;k++){
       const [a,b]=await p.evaluate(()=>[Qingwan.site('home'),Qingwan.center(0)]);
       const mid={x:(a.x+b.x)/2,y:(a.y+b.y)/2};
       const anchor=await p.evaluate(m=>Qingwan.world(m),mid);
       await touch('touchStart',a);await touch('touchStart',a,b);
       const shift=v=>({x:mid.x+(v.x-mid.x)*1.16,y:mid.y+(v.y-mid.y)*1.16});
       await touch('touchMove',shift(a),shift(b));await touch('touchEnd');
       const hit=await p.evaluate(m=>Qingwan.screen(m),anchor);
       assert.ok(Math.hypot(mid.x-hit.x,mid.y-hit.y)<1.2,JSON.stringify({mid,hit}));
       await touch('touchStart',a);await touch('touchMove',{x:a.x+39,y:a.y-22});await touch('touchEnd');
       await p.evaluate(()=>Qingwan.reset());
     }
     assert.deepEqual(await read(),before);
     assert.equal(await p.locator('#room').isVisible(),false);
     assert.equal(await p.locator('#panel').isVisible(),false);
     await snap('camera-'+width);
     const edges=await p.evaluate(()=>{
       const failures=[];
       for(const z of [.81,2.25])for(const x of [-5000,5000])for(const y of [-5000,5000]){
         Qingwan.focus({x,y},z);
         const a=Qingwan.world({x:0,y:0}),b=Qingwan.world({x:innerWidth,y:innerHeight});
         const halfX=Math.ceil(innerWidth/Math.min(innerWidth/1560,innerHeight/915)/.81)/2+220;
         const halfY=Math.ceil(innerHeight/Math.min(innerWidth/1560,innerHeight/915)/.81)/2+112;
         if(a.x<836-halfX-.1||a.y<470-halfY-.1||b.x>836+halfX+.1||b.y>1360+halfY+.1)failures.push([a,b]);
       }
       Qingwan.reset();return failures;
     });
     assert.deepEqual(edges,[]);
   }
   await p.setViewportSize({width:844,height:390});
   await p.evaluate(()=>{document.querySelector('#play').style.cssText='';window.dispatchEvent(new Event('resize'));Qingwan.reset()});
 }
 console.log('086 PASS');
 const mature=require('./baseline.cjs').sample(fresh,'mature',Date.now());
 await p.evaluate(s=>localStorage.setItem(Farm.key,JSON.stringify(s)),mature);
 await resume();await snap('routes');
 const visit=async id=>{const q=await p.evaluate(k=>Qingwan.site(k),id);await p.touchscreen.tap(q.x,q.y)};
 await visit('mill');await p.locator('#make-flour').waitFor();await tap('close');
 await visit('bridge');await tap('returnYard');await snap('bridge');
 assert.equal((await read()).inventory.wheat,10);console.log('087 PASS');
 // A second command while walking supersedes the door route without cutting through the house.
 await p.evaluate(()=>Qingwan.reset());
 await point(520,655);await point(390,400);
 const at=async(x,y)=>p.waitForFunction(q=>{
   const a=Qingwan.actor();
   // WebKit 将触点截到 CSS 整数像素，需在屏幕上逐轴比较。
   const target=Qingwan.screen(q),foot=Qingwan.screen(a);
   return a.phase==='idle'&&Math.max(Math.abs(foot.x-target.x),Math.abs(foot.y-target.y))<=1.05
 },{x,y},{timeout:18000});
 await at(390,400);
 await snap('behind');
 assert.ok(await p.evaluate(()=>Qingwan.faded().includes('home')&&Qingwan.screen({x:390,y:224}).y>=7));
 await point(520,655);await at(520,655);await snap('door');
 assert.ok(await p.evaluate(()=>!Qingwan.faded().includes('home')));
 await tap('design','design-home');await point(520,490);await tap('applyEdit');
 assert.equal((await read()).layout.sites.home.x,520);
 await p.evaluate(()=>Qingwan.poseAt('home'));await at(480,665);
 console.log('088 PASS');
 for(const n of [3,12,13,24]){
   const s=structuredClone(n===3?fresh:mature);
   s.plots=Array.from({length:n},()=>({crop:'wheat',plantedAt:Date.now()-120000}));
   await p.evaluate(x=>localStorage.setItem(Farm.key,JSON.stringify(x)),s);
   await resume();if(n>4)await tap('focus');
   await snap('field-'+n);
   const cells=await p.evaluate(()=>Farm.state.plots.map((_,i)=>Qingwan.center(i)));
   const count=(await read()).inventory.wheat||0;
   for(const cell of cells)await p.touchscreen.tap(cell.x,cell.y);
   const end=await read();
   assert.equal(end.inventory.wheat,count+n,'harvest '+n);
   assert.ok(end.plots.every(t=>!t));
   const {x,y}=cells[0];await p.touchscreen.tap(x,y);
   const planted=(await read()).plots[0];
   assert.equal(planted.crop,'wheat');
   await p.touchscreen.tap(x,y);assert.deepEqual((await read()).plots[0],planted);
   if(n===12){
     await tap('expand','buy');
     const extended=await read();
     assert.equal(extended.coins,end.coins-40);
     assert.equal(extended.plots.length,13);
     assert.deepEqual(extended.plots[0],planted);
     const last=await p.evaluate(()=>Qingwan.center(12));
     await p.touchscreen.tap(last.x,last.y);
     assert.equal((await read()).plots[12].crop,'wheat');
   }
 }
 console.log('089 PASS');
 await tap('settings','lite','quiet','resume');
 for(const court of [true,false]){
   const s=structuredClone(mature);
   if(!court)s.layout=await p.evaluate(()=>Homestead.initial());
   await p.evaluate(x=>localStorage.setItem(Farm.key,JSON.stringify(x)),s);
   await resume();
   if(court){
     await tap('design','design-home');await point(520,490);await point(810,622);
     assert.ok(await p.locator('#applyEdit').isDisabled());
     await tap('undoEdit');assert.ok(await p.locator('#applyEdit').isEnabled());
     await tap('cancelEdit');assert.deepEqual((await read()).layout,s.layout);
     await tap('design','design-home');await point(520,490);await point(810,622);
     await tap('undoEdit','applyEdit');
   }
   const layout=(await read()).layout;
   if(court)assert.equal(layout.sites.home.x,520);
   if(!court){
     // 旧小院雨夜，木匠与门阶都应该能单独点击。
     await p.evaluate(()=>{window.realNow=Date.now;Date.now=()=>Math.floor(realNow()/600000)*600000+230000});
     await point(293,328);await p.locator('#talk').waitFor();await tap('close');
     await snap('night-porch');
   }
   const door=await p.evaluate(()=>Homestead.entry(Farm.state.layout,'home'));
   await p.evaluate(()=>Qingwan.reset());
   await point(door.x,door.y);await at(door.x,door.y);
   if(!court)await p.evaluate(()=>{Date.now=window.realNow});
   const a=await p.evaluate(()=>Qingwan.center(0));
   await p.touchscreen.tap(a.x,a.y);
   assert.equal((await read()).inventory.wheat,11);
   await visit('mill');await tap('make-flour','startGame');
   for(let i=1;i<=12;i++)await tap('quarter-'+i%4);
   await tap('finishGame','close');
   await p.waitForFunction(()=>!Farm.state.workshops.mill.length,null,{timeout:16000});
   assert.ok((await read()).inventory.flour>0);
   await snap(court?'lite-wide':'lite-old');
   await point(door.x,door.y);await at(door.x,door.y);
   await resume();
   assert.deepEqual((await read()).layout,layout);
   assert.equal((await read()).plots[0],null);
 }
 const batch=require('./baseline.cjs').sample(fresh,'transit',Date.now());
 await p.evaluate(x=>localStorage.setItem(Farm.key,JSON.stringify(x)),batch);
 const t=batch.workshops.mill[0].start;
 await p.reload();await p.evaluate(time=>{Date.now=()=>time},t);await tap('continueFarm');
 for(const delta of [6200,12200]){
   await p.evaluate(time=>{Date.now=()=>time},t+delta);
   await p.waitForFunction(n=>Farm.state.workshops.mill.length===n,delta===6200?1:0);
   await snap('queue-'+delta);
 }
 assert.equal((await read()).inventory.flour,batch.inventory.flour+2);
 console.log('090 PASS');
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();

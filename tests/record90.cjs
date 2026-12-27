// Usage: node tests/record90.cjs output-directory [old|wide]. Keep recordings outside Git.
'use strict';
const path=require('node:path'),fs=require('node:fs'),assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const {sample}=require('./baseline.cjs');
const url=require('node:url').pathToFileURL(require('./target.cjs').entry('main')).href;
const out=path.resolve(process.argv[2]),old=process.argv[3]==='old';
const name=old?'old':'wide',viewport={width:1280,height:720};
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const b=await chromium.launch();
 try{
   const p=await b.newPage({viewport,hasTouch:true,isMobile:true,offline:true,recordVideo:{dir:out,size:viewport}});
   const issues=[];p.on('pageerror',e=>issues.push(e.message));
   const wait=ms=>p.waitForTimeout(ms),tap=async(...ids)=>{for(const id of ids)await p.locator('#'+id).tap()};
   const touch=q=>p.touchscreen.tap(q.x,q.y);
   const shot=id=>p.screenshot({path:path.join(out,name+'-'+id+'.png')});
   const zoom=async(q,dy)=>{await p.mouse.move(q.x,q.y);for(let i=0;i<10;i++){
     await p.mouse.wheel(0,dy/10);await wait(75);
   }await wait(320)};
   await p.goto(url);await tap('newFarm',old?'boy':'girl','start');
   const s=sample(await p.evaluate(()=>Farm.state),'mature',Date.now());
   if(old)s.layout=await p.evaluate(()=>Homestead.initial());
   s.plots.forEach((t,i)=>{t.crop=['wheat','carrot','tomato'][Math.floor(i/5)]});
   await p.evaluate(x=>localStorage.setItem(Farm.key,JSON.stringify(x)),s);
   await p.reload();await tap('continueFarm');await wait(500);
   const door=await p.evaluate(()=>Qingwan.screen(Homestead.entry(Farm.state.layout,'home')));
   const start=Date.now();
   await shot('yard');await wait(800);await touch(door);
   await wait(2650);
   const crop=await p.evaluate(()=>Qingwan.center(3));
   const anchor={x:crop.x+160,y:crop.y-90};
   if(old)await zoom(anchor,-210);
   await touch(await p.evaluate(()=>Qingwan.center(3)));
   await wait(3200);await shot('harvest');
   if(old)await zoom(anchor,210);
   assert.equal(await p.evaluate(()=>Farm.state.inventory.wheat),11);
   const mill=await p.evaluate(()=>Qingwan.site('mill'));
   await touch(mill);await tap('make-flour','startGame');
   for(let i=1;i<=12;i++){await tap('quarter-'+i%4);await wait(100)}
   await tap('finishGame','close');
   const near={x:mill.x+135,y:mill.y-96};
   await zoom(near,old?-270:-345);
   await shot('mill');await p.waitForFunction(()=>!Farm.state.workshops.mill.length);
   await wait(600);await shot('done');await wait(1400);
   await zoom(near,old?270:345);
   await touch(await p.evaluate(()=>Qingwan.screen(Homestead.entry(Farm.state.layout,'home'))));
   await wait(4300);await shot('return');
   assert.deepEqual(await p.evaluate(()=>Farm.state.layout),s.layout);
   assert.ok(await p.evaluate(()=>Farm.state.inventory.flour>0));
   assert.deepEqual(issues,[]);
   const elapsed=(Date.now()-start)/1000,video=p.video();
   await p.close();await video.saveAs(path.join(out,name+'.webm'));
   fs.writeFileSync(path.join(out,name+'.txt'),String(elapsed));
   console.log(name,elapsed);
 }finally{await b.close()}
})();

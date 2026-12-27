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
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})();

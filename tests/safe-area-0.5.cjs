// WORK-038 · node tests/safe-area-0.5.cjs 输出目录 [解压目录下的 index.html]
'use strict';
const target = require('./target.cjs');
const {chromium}=require('playwright-core');
const {pathToFileURL}=require('node:url');
const path=require('node:path'),assert=require('node:assert/strict');
const fs=require('node:fs');
assert.ok(process.argv[2],'请提供结果目录');
const output=path.resolve(process.argv[2]);
const input=path.resolve(process.argv[3]||target.entry(process.env.SUNBAY_VERSION==='main'?'main':'0.5'));
fs.mkdirSync(output,{recursive:true});
(async()=>{
 const b=await chromium.launch();
 const result={engine:b.version(),offline:true,errors:[],cases:[]};
 try{
 for(const [width,height,side,bottom,mode] of [[844,390,47,21,'reduce'],[667,375,32,20,'no-preference'],[1024,768,18,21,'reduce']]){
  const page=await b.newPage({viewport:{width,height},deviceScaleFactor:2,isMobile:true,hasTouch:true,offline:true,reducedMotion:mode});
  page.on('pageerror',e=>result.errors.push(e.message));
  page.on('request',r=>{if(r.url().startsWith('http'))result.errors.push(r.url())});
  await page.addInitScript(()=>{Date.now=()=>Number(sessionStorage.getItem('now'))||1798329600000;});
  await page.goto(pathToFileURL(input).href);
  await page.locator('#newFarm').tap();await page.locator('#girl').waitFor();
  const tap=id=>page.locator('#'+id).tap();
  await tap('girl');await tap('start');await require('./legacy-yard.cjs').resume(page);await page.locator('#tray').waitFor();
  await page.addStyleTag({content:'#play{padding:0 '+side+'px '+bottom+'px}'});
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  const check=await page.evaluate(({width,height,side,bottom})=>{
   const ok=['expand','design','warehouse','settings','order','tray','profile','focus'].every(id=>{
    const a=document.getElementById(id).getBoundingClientRect();
    return a.left>=side && a.right<=width-side && a.top>=0 && a.bottom<=height-bottom;
   });
   const targets=Array.from({length:12},(_,i)=>Qingwan.center(i));
   return {ok,clear:targets.every(({x,y})=>document.elementFromPoint(x,y).id==='world'),targets};
  },{width,height,side,bottom});
  assert.ok(check.ok&&check.clear);
  for(const i of [0,3,8,11]){
   const {x,y}=check.targets[i];await page.touchscreen.tap(x,y);
  }
  const plan=await page.evaluate(()=>Qingwan.site('mill'));
  await page.touchscreen.tap(plan.x,plan.y);
  assert.ok(await page.locator('#fund').isVisible());
  assert.equal(await page.locator('#build').count(),0);
  await tap('close');
  const fits=async()=>{
   const ok=await page.evaluate(({side,bottom})=>Array.from(document.querySelectorAll('#heading,#panel,#panel button')).every(el=>{
    const r=el.getBoundingClientRect();
    return r.x>=side&&r.y>=0&&r.bottom<=innerHeight-bottom&&r.right<=innerWidth-side;
   }),{side,bottom});
   assert.ok(ok,'面板位于安全区内');
  };
  await page.evaluate(()=>sessionStorage.setItem('now',Date.now()+10000));
  for(const i of [0,3,8,11]){
   const {x,y}=check.targets[i];await page.touchscreen.tap(x,y);
  }
  await tap('order');await fits();await tap('deliver');await tap('expand');await tap('buy');
  await tap('order');await fits();await tap('replace');await tap('offer-timber');await fits();
  await page.screenshot({path:path.join(output,'offline-'+width+'-board.png')});
  await tap('confirmOrder');await fits();await tap('need-wheat');
  const state=await page.evaluate(()=>Farm.state);
  assert.equal(state.coins,10);assert.deepEqual(state.workshops,{mill:null,coop:null,stove:null});
  assert.deepEqual(state.order.items,{wheat:6});assert.equal(state.replaced,true);
  await page.screenshot({path:path.join(output,'offline-'+width+'.png')});
  await page.reload();await tap('continueFarm');await page.locator('#tray').waitFor();
  assert.deepEqual(await page.evaluate(()=>Farm.state),state);
  await page.addStyleTag({content:'#play{padding:0 '+side+'px '+bottom+'px}'});
  await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  await tap('design');await fits();await page.screenshot({path:path.join(output,'offline-'+width+'-catalog.png')});
  await tap('design-road');
  const targets=await page.evaluate(()=>[840,896,952].map((x,i)=>Qingwan.screen({x,y:844+28*i})));
  for(const p of targets)await page.touchscreen.tap(p.x,p.y);
  const clipped=await page.evaluate(({side,bottom})=>[...document.querySelectorAll('#editor button,#guidance,#quote')].filter(el=>{
     const r=el.getBoundingClientRect();
     return r.width&&(r.x<side||r.y<0||r.bottom>innerHeight-bottom||r.right>innerWidth-side);
   }).map(el=>el.id),{side,bottom});assert.deepEqual(clipped,[]);
  await page.screenshot({path:path.join(output,'offline-'+width+'-preview.png')});
  await tap('applyEdit');await page.reload();await tap('continueFarm');
  const final=await page.evaluate(()=>Farm.state);
  assert.equal(final.coins,7);assert.equal(final.layout.tiles.length,3);
  assert.deepEqual(final.order,state.order);
  result.cases.push({width,height,side,bottom,mode,pass:true});await page.close();
 }
 assert.deepEqual(result.errors,[]);result.pass=true;
 }finally{await b.close();fs.writeFileSync(path.join(output,'offline.json'),JSON.stringify(result,null,2));console.log(result)}
})()

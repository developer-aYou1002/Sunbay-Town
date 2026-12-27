// Compare a disposable Chromium page with an isolated Android laboratory build.
const fs=require('fs'),path=require('path'),assert=require('node:assert/strict');
const {sample}=require(process.cwd()+'/tests/baseline.cjs');
const {chromium}=require('playwright-core'),{pathToFileURL}=require('url');
const [mode,root,out,seconds='60']=process.argv.slice(2);
const results={mode,cold:[],feedback:[],heap:[],frames:{}};
const port='http://127.0.0.1:9419';
const write=()=>fs.writeFileSync(out,JSON.stringify(results));
(async()=>{
 let b,p;
 const start=Date.now();
 if(mode==='web'){
  for(let i=0;i<5;i++){
   const t=Date.now();
   b=await chromium.launch();p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true});
   await p.goto(pathToFileURL(path.resolve(root,'index.html')).href);
   await p.locator('#newFarm').waitFor();results.cold.push(Date.now()-t);
   if(i<4)await b.close();
  }
 }else{
  const app=(await (await fetch(port+'/json/version')).json())['Android-Package'];
  assert.ok(['com.developerayou1002.sunbaytown.lab','com.developerayou1002.sunbaytown.labold'].includes(app));
  b=await chromium.connectOverCDP(port,{noDefaults:true});p=b.contexts()[0].pages()[0];
  assert.equal(p.url(),'https://appassets.androidplatform.net/game/index.html');
  await p.evaluate(()=>{for(const k of Object.keys(localStorage))if(k.startsWith('qingwan.farm.main'))localStorage.removeItem(k)});
  await p.reload();
 }
 try{
 const pause=n=>p.waitForTimeout(n);
 const tap=async id=>{const a=p.locator('#'+id);await a.waitFor();const r=await a.boundingBox();await p.mouse.click(r.x+r.width/2,r.y+r.height/2)};
 const site=async id=>{const q=await p.evaluate(id=>Qingwan.site(id),id);await p.mouse.click(q.x,q.y)};
 await tap('newFarm');await tap('boy');await tap('start');await p.waitForFunction(()=>window.Farm?.state);
 const file=path.join(path.dirname(out),'fixture.json');
 if(!fs.existsSync(file))fs.writeFileSync(file,JSON.stringify(sample(await p.evaluate(()=>Farm.state),'mature',1600000000000)));
 await p.evaluate(text=>localStorage.setItem(Farm.key,text),fs.readFileSync(file,'utf8'));
 await p.reload();await tap('continueFarm');await p.waitForFunction(()=>window.Farm?.state?.coins===200);
 await pause(1000);
 await p.evaluate(()=>{
   window.cost=[];
   document.addEventListener('pointerdown',e=>{
     if(e.target.closest('#order')){
       const start=performance.now();
       const end=()=>document.querySelector('#shade').hidden?requestAnimationFrame(end):cost.push(performance.now()-start);
       requestAnimationFrame(end);
     }
   },true)
 });
 for(let i=0;i<5;i++){await tap('order');await pause(400);await tap('close');await pause(230)}
 results.feedback=await p.evaluate(()=>cost);write();console.log('start',results.cold,results.feedback);
 const run=async name=>{
   await p.evaluate(()=>{window.framesMs=[];let last;window.sampling=true;requestAnimationFrame(function loop(t){
     if(!window.sampling)return;
     if(last)framesMs.push(t-last);last=t;requestAnimationFrame(loop);
   })});
   const t=Date.now();
   let actions=0;
   while(Date.now()-t<+seconds*1000){
     if(name==='farm'){
       const q=await p.evaluate(i=>Qingwan.center(i),actions%3);
       await p.mouse.click(q.x,q.y);
     }else{
       const r=p.viewportSize()||await p.evaluate(()=>({width:innerWidth,height:innerHeight}));
       await p.mouse.move(r.width*.5,r.height*.48);await p.mouse.down();
       await p.mouse.move(r.width*(actions%2?.34:.66),r.height*.53,{steps:10});await p.mouse.up();
     }
     await pause(480);actions++;
   }
   const frames=await p.evaluate(()=>{sampling=false;return framesMs});
   const sorted=[...frames].sort((a,b)=>a-b);
   results.frames[name]={actions,p95:sorted[Math.ceil(.95*frames.length)-1],frames};
   console.log(name,actions,frames.length,results.frames[name].p95);write();
 };
 await run('farm');
 const mem=async()=>{results.heap.push(await p.evaluate(()=>performance.memory?.usedJSHeapSize));if(mode!=="web"){const ps=require("child_process").execFileSync(process.env.D+"/WORK-079/platform-tools/adb",["-P","5059","shell","dumpsys meminfo "+(root.includes("/old/")?"com.developerayou1002.sunbaytown.labold":"com.developerayou1002.sunbaytown.lab")],{encoding:"utf8",env:{...process.env,HOME:process.env.HOME_EMU,ANDROID_USER_HOME:process.env.HOME_EMU+"/.android"}});(results.pss??=[]).push(Number(ps.match(/TOTAL PSS:\s+(\d+)/)?.[1]));}write()};
 await mem();
 for(let i=0;i<10;i++){
  await site('bridge');await pause(2300);await p.locator('#returnYard').waitFor({timeout:9000});
  if(!i)await run('market');
  await tap('returnYard');await pause(1700);await mem();
 }
 results.ms=Date.now()-start;write();console.log('done',results.heap)
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exit(1)})

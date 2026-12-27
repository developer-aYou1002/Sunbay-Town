// 手机横屏操作复测。脚本用隔离存档切换进度，不改玩家档。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const out=process.argv.at(-1), rounds=Number(process.env.ROUNDS||10);
const strict=process.argv.includes('--check')||process.env.STRICT_YARD;
const entry=pathToFileURL(require('./target.cjs').entry('main')).href;
(async()=>{
 fs.mkdirSync(out,{recursive:true});
 const browser=await require('playwright-core').chromium.launch(),rows=[];
 try{
 for(const [width,height] of [[667,375],[844,390],[1280,720]]){
  const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,offline:true});
  const dev=await page.context().newCDPSession(page),errors=[];
  page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
  const tap=async id=>page.locator('#'+id).tap();
  const touch=(type,...pts)=>dev.send('Input.dispatchTouchEvent',{type,touchPoints:pts.map(({x,y},id)=>({x,y,id}))});
  const state=()=>page.evaluate(()=>Farm.state);
  const snap=name=>page.screenshot({path:path.join(out,name+'.png')});
  let frame=0;
  if(process.env.FILM&&width===844)dev.on('Page.screencastFrame',e=>{
   fs.writeFileSync(path.join(out,'frame-'+String(frame++).padStart(5,'0')+'.jpg'),Buffer.from(e.data,'base64'));
   dev.send('Page.screencastFrameAck',{sessionId:e.sessionId}).catch(()=>{});
  });
  const start=Date.now();await page.goto(entry);await page.locator('#newFarm').waitFor();
  const cold=Date.now()-start;
  await tap('newFarm');await tap('girl');await tap('start');
  // 保留 2.0.1 紧凑地图的同机基线。宽庭院跨镜头测试在 court.cjs。
  await page.evaluate(()=>{const s=structuredClone(Farm.state);s.layout=Homestead.initial();localStorage.setItem(Farm.key,JSON.stringify(s))});
  await page.reload();await tap('continueFarm');
  for(const count of [3,13,24]){
   const key=width+'-'+count;
   if(count>3){
    await page.evaluate(n=>{
     const s=structuredClone(Farm.state);
     Object.assign(s,{coins:80,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
      unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
     s.plots=Array(n).fill(null);s.town.bridge=true;s.layout.level=2;
     s.garden={stage:2,rev:2,coupon:false,pots:Array(3).fill(null),gifts:3,stems:[0,0,0],delivered:0,wraps:[0,0]};
     localStorage.setItem(Farm.key,JSON.stringify(s));
    },count);
    await page.reload();await tap('continueFarm');
   }
   await page.locator('#tray').waitFor();await page.waitForTimeout(240);
   const before=await state();assert.equal(before.plots.length,count);
   await snap(key);
   const sites=await page.evaluate(n=>{
    const q=Qingwan,points={first:q.center(0),last:q.center(n-1),home:q.site('home'),coop:q.site('coop'),glass:q.site('glass')};
    if(n<24&&n>3)points.plus=q.center(n);
    return Object.fromEntries(Object.entries(points).filter(([,p])=>p).map(([k,p])=>{
     const el=document.elementFromPoint(p.x,p.y);
     return [k,{...p,hit:el?.closest('button')?.id||el?.id||'outside'}];
    }));
   },count);
   // 只看中心点会漏掉边缘遮挡。统计同一屏幕内花房周围的按钮覆盖样本。
   const covered=await page.evaluate(()=>{
    const c=Qingwan.site('glass');if(!c)return null;
    let n=0;
    const step=Math.min(innerWidth/1560,innerHeight/915)*20;
    for(let i=-4;i<=4;i++)for(let j=-3;j<=3;j++)
     if(document.elementFromPoint(c.x+i*step,c.y+j*step)?.closest('#hud button'))n++;
    return n;
   });
   const heap=async()=>Math.round((await dev.send('Runtime.getHeapUsage')).usedSize/1048576*10)/10;
   const initial=await heap();
   if(process.env.FILM&&width===844){
    await dev.send('Page.startScreencast',{format:'jpeg',quality:85,everyNthFrame:3});
   }
   await page.evaluate(()=>{window.framesLog=[];function tick(t){framesLog.push(t);window.measure=requestAnimationFrame(tick)}tick(performance.now())});
   for(let i=0;i<rounds;i++){
    const {x,y}=sites.first;
    await touch('touchStart',{x,y});
    await touch('touchStart',{x,y},{x:x+48,y:y+4});
    await touch('touchMove',{x:x-18,y},{x:x+66,y:y+8});
    await touch('touchEnd');await tap('focus');
    const h=sites.home;
    if(h.hit==='world'){
     await touch('touchStart',h);await touch('touchMove',{x:h.x+42,y:h.y+21});await touch('touchEnd');await tap('focus');
    }
   }
   const fps=await page.evaluate(()=>{cancelAnimationFrame(measure);return Math.round(1000*(framesLog.length-1)/(framesLog.at(-1)-framesLog[0]))});
   assert.deepEqual(await state(),before);assert.equal(await page.locator('#room').isVisible(),false);
   for(const p of [sites.first,sites.last])if(p.hit==='world')await page.touchscreen.tap(p.x,p.y);
   if(process.env.FILM&&width===844)await dev.send('Page.stopScreencast');
   const plots=(await state()).plots;
   const planted=plots.filter(Boolean).length;
   const result={key,coldMs:cold,sites,covered,rounds,fps,heapMB:[initial,await heap()],planted,errors};
   rows.push(result);fs.writeFileSync(path.join(out,'report.json'),JSON.stringify(rows,null,2));
   console.log(key,planted,fps,Object.entries(sites).filter(([,p])=>p.hit!=='world').map(([k,p])=>[k,p.hit]));
   assert.deepEqual(errors,[]);
   if(strict){
    assert.equal(planted,2);assert.ok(plots[0]&&plots.at(-1));
    for(const s of Object.values(sites))assert.equal(s.hit,'world');
    if(count>3)assert.equal(covered,0);
    const folded=await page.locator('#foldYard').getAttribute('aria-pressed');
    assert.equal(folded,String(count>3));
    await tap('foldYard');
    assert.notEqual(await page.locator('#foldYard').getAttribute('aria-pressed'),folded);
    await tap('foldYard');
    await page.evaluate(()=>localStorage.removeItem('qingwan.yard.compact'));
    await page.touchscreen.tap(sites.home.x,sites.home.y);await tap('leaveRoom');
    if(sites.plus){await page.touchscreen.tap(sites.plus.x,sites.plus.y);await tap('close')}
    await page.evaluate(()=>{const t=Date.now();Date.now=()=>t+12000});
    for(const p of [sites.first,sites.last])await page.touchscreen.tap(p.x,p.y);
    assert.ok((await state()).plots.every(x=>x===null));
   }
  }
  await page.close();
 }
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

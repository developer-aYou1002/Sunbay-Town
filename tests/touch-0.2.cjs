// WORK-035 · node tests/touch-0.2.cjs [游戏根目录] [可选的截图输出目录]
// 在隔离的 Chromium 中运行。只从本地读取这两个版本，映射到同一来源验证旧档往返。
'use strict';
const target = require('./target.cjs');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const out=process.argv[3];
if(out)fs.mkdirSync(out,{recursive:true});
const current=process.env.SUNBAY_VERSION||'0.2';
assert.ok(['0.2','0.3','0.4','0.5','main'].includes(current));
const profiles=[{width:844,height:390,hero:'girl'},{width:1024,height:768,hero:'boy'}];
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
async function run(browser,{width,height,hero}){
  const ctx=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await ctx.newPage(),cdp=await ctx.newCDPSession(page);
  page.setDefaultTimeout(6500);
  const errors=[],log=[];
  function check(step,detail){
    log.push({step,detail});console.log(hero,step,JSON.stringify(detail??'OK'));
  }
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='http://sunbay.test'||!/^\/(?:main|0\.[12345])\/(assets\/)?[\w.-]+\.(html|css|js|png|webp)$/.test(url.pathname)){
      errors.push('意外请求 '+url.href);return route.abort();
    }
    return route.fulfill({path:target.route(url.pathname,path.join(root,'可玩版本'))});
  });
  const open=async version=>{
    await page.goto('http://sunbay.test/'+version+'/index.html');
    await page.locator('#loading').waitFor({state:'hidden'});
    if(version>='0.3')await page.locator('#continueFarm').tap();
  };
  const state=()=>page.evaluate(()=>Farm.state);
  const actor=()=>page.evaluate(()=>Qingwan.actor());
  const raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const preview=()=>page.evaluate(()=>Qingwan.preview());
  const phase=name=>page.waitForFunction(n=>Qingwan.actor().phase===n,name);
  const snap=async name=>{if(out)await page.screenshot({path:path.join(out,hero+'-'+name+'.png')});};
  // 截屏可能阻塞下一帧。按顺序留存真实画布，两个动作都观察到后再做 PNG 编码。
  async function actionFrames(names){
    await page.evaluate(()=>{window.touchFrames=[];});
    await page.waitForFunction(({names,capture})=>{
      const frames=window.touchFrames,phase=Qingwan.actor().phase;
      if(phase===names[frames.length]){
        const frame={phase};
        if(capture){
          const source=document.getElementById('world');
          frame.canvas=source.cloneNode(false);
          frame.canvas.getContext('2d').drawImage(source,0,0);
        }
        frames.push(frame);
      }
      return frames.length===names.length;
    },{names,capture:!!out});
    const observed=await page.evaluate(()=>window.touchFrames.map(f=>f.phase));
    assert.deepEqual(observed,names);
    if(out)for(const [i,name] of names.entries()){
      const data=await page.evaluate(i=>window.touchFrames[i].canvas.toDataURL().split(',')[1],i);
      fs.writeFileSync(path.join(out,hero+'-'+name+'.png'),Buffer.from(data,'base64'));
    }
    await page.evaluate(()=>{delete window.touchFrames;});
    return observed;
  }
  const tap=id=>page.locator('#'+id).tap();
  const pos=i=>page.evaluate(i=>Qingwan.center(i),i);
  const center=async selector=>{
    const {x,y,width,height}=await page.locator(selector).boundingBox();
    return {x:x+width/2,y:y+height/2};
  };
  const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{
    type,touchPoints:points.map(({x,y},id)=>({x,y,id}))
  });
  const start=(...points)=>touch('touchStart',...points),move=(...points)=>touch('touchMove',...points);
  const end=()=>touch('touchEnd');
  async function stroke(...ids){
    await start(await pos(ids[0]));
    for(const id of ids.slice(1))await move(await pos(id));
    await end();
  }
  async function pinch(first,other){
    const before=await raw(),tray=await page.locator('#tray').boundingBox();
    const a=await pos(first),b=await pos(other),d=distance(a,b);
    await start(a);await move({x:a.x+3,y:a.y});
    await start({...a,x:a.x+3},b);
    assert.equal(await preview(),null);
    await move({x:a.x-30,y:a.y-6},{x:b.x+30,y:b.y+6});
    await end();
    const after=distance(await pos(first),await pos(other));
    assert.ok(after>d*1.25,'缩放未生效');
    assert.deepEqual(await raw(),before);
    assert.deepEqual(await page.locator('#tray').boundingBox(),tray);
    await tap('focus');
    return [d,after].map(Math.round);
  }
  try{
    await open('0.1');await tap(hero);await tap('start');
    await stroke(0,1,2,3);
    const legacy=await state(),original=await raw();
    assert.equal(legacy.plots.filter(Boolean).length,4);
    await open(current);
    if(current>='0.3'){
      const migrated=await state();
      for(const k of Object.keys(legacy)){
        if(k==='version')assert.equal(migrated.version,current==='main'?9:target.yard(current)?4:current==='0.4'?3:2);
        else if(k==='inventory')assert.deepEqual(migrated[k],{...legacy[k],feed:0,flour:0,egg:0,pancake:0,...(current==='main'?{cosmos:0,fish:0}:{})});
        else assert.deepEqual(migrated[k],legacy[k]);
      }
      assert.equal(await page.evaluate(()=>localStorage.getItem(Farm.legacyKey)),original);
      assert.equal(await raw(),null);
    }else{
      assert.deepEqual(await state(),legacy);assert.equal(await raw(),original);
    }
    const untouched=await raw();
    check('读取同源 0.1 角色、订单与种植时间，未改写存档');
    const a=await pos(5),b=await pos(6);
    await start(a);await move(b);assert.equal((await preview()).length,2);
    await touch('touchCancel');assert.equal(await preview(),null);
    await start(a);await move(b);await start(b,await center('#warehouse'));
    await end();assert.equal(await preview(),null);
    assert.equal(await page.locator('#shade').isVisible(),false);
    assert.equal(await raw(),untouched);
    check('系统取消与第二指落在仓库均不误操作');
    check('从空田起手缩放，控件不随动，未误种',await pinch(5,6));

    // 在放大后从田外拖入田中。不能走路、开垦或种植。
    const initialActor=await actor();
    await page.mouse.move(width/2,height/2);await page.mouse.wheel(0,-390);
    await page.waitForFunction(d=>Math.abs(Qingwan.center(5).x-Qingwan.center(6).x)>d,Math.abs(a.x-b.x)*1.25);
    const from=await pos(8),before=await pos(0);
    const p={x:from.x-Math.abs((await pos(9)).x-from.x)*1.28,y:from.y};
    await start(p);await move(from);await end();
    assert.ok(distance(before,await pos(0))>20,'空地拖动应平移');
    assert.equal(await raw(),untouched);assert.deepEqual(await actor(),initialActor);
    await tap('focus');check('滚轮缩放与单指平移');

    // 目标在田地另一侧。对每段轨迹采样，独立按菱形方程验证脚底未穿田。
    const map=(x,y)=>({x:width/2+(x-836)*Math.min(width/1560,height/915),
      y:height/2+(y-470)*Math.min(width/1560,height/915)});
    const far=map(1280,675);
    await page.touchscreen.tap(far.x,far.y);
    const walking=await actor();
    assert.equal(walking.phase,'walk');assert.ok(walking.route.length>=2);
    let prev=initialActor;
    const tiles=await page.evaluate(()=>Array.from({length:12},(_,i)=>Qingwan.center(i)));
    for(const next of walking.route){
      for(let j=0;j<=100;j++){
        const x=prev.x+(next.x-prev.x)*j/100,y=prev.y+(next.y-prev.y)*j/100;
        const foot=map(x,y);
        assert.ok(tiles.every(p=>Math.abs(p.x-foot.x)/2+Math.abs(p.y-foot.y)>63*Math.min(width/1560,height/915)));
      }
      prev=next;
    }
    await snap('detour');await phase('idle');
    assert.ok(distance(await actor(),{x:1280,y:675})<3);
    const landed=await actor();
    for(const [x,y] of [[460,265],[145,508],[327,729],[1460,375],[1130,332]]){
      const p=map(x,y);await page.touchscreen.tap(p.x,p.y);
      if(current==='main'&&x===145){
        await phase('idle');assert.ok(distance(await actor(),{x,y})<3);
        await page.touchscreen.tap(far.x,far.y);await phase('idle');
        assert.ok(distance(await actor(),landed)<3);Object.assign(landed,await actor());continue;
      }
      assert.deepEqual(await actor(),landed);
      if(current==='main' && x===460){
        assert.equal(await page.locator('#room').isVisible(),true);
        await tap('leaveRoom');
        assert.equal(await page.locator('#room').isVisible(),false);
        const door=await page.evaluate(()=>Homestead.entry(Farm.state.layout,'home'));
        assert.ok(distance(await actor(),door)<1);
        assert.equal((await actor()).phase,'idle');
        await page.touchscreen.tap(far.x,far.y);await phase('idle');
        assert.ok(distance(await actor(),landed)<3);Object.assign(landed,await actor());
      }
      if(current>='0.3' && x===327){
        assert.equal(await page.locator('#heading').textContent(),'鸡舍');
        await tap('close');
      }
    }
    check('绕行农田到达草地，验证花房地块通行状态，拒绝走进住宅、鸡舍、河水和信箱',walking.route.length);

    await tap('seed-carrot');
    await stroke(4,7,4,7);
    const paid=await state();
    assert.equal(paid.coins,12);
    assert.deepEqual(paid.plots.slice(4,8).map(t=>t?.crop),Array(4).fill('carrot'));
    assert.equal(new Set(paid.plots.slice(4,8).map(t=>t.plantedAt)).size,1);
    assert.equal((await actor()).phase,'walk');
    await tap('seed-wheat');await stroke(8,11,8);
    const all=await state();assert.equal(all.plots.filter(Boolean).length,12);
    assert.equal(all.coins,12);assert.equal((await actor()).task,'plant');
    check('快速往返只扣四格费用，行走中下一笔四格即时落地');
    check('按帧核对播种与自动浇水',await actionFrames(['sow','water']));
    await stroke(4);assert.equal((await actor()).task,'water');assert.deepEqual(await state(),all);
    await phase('water');check('播后自动浇水，点苗浇水不改变生长时间');
    await page.waitForFunction(()=>Farm.remaining(Farm.state.plots[3])===0,null,{timeout:12000});
    check('从成熟作物起手缩放无误收',await pinch(0,1));
    await stroke(0,3,0,3);
    assert.equal((await state()).inventory.wheat,4);
    assert.equal(await page.locator('#warehouse b').textContent(),'4');
    assert.match(await page.locator('#toast').textContent(),/小麦 \+4.*已入库/);
    check('按帧核对采收与提篮',await actionFrames(['gather','basket']));
    await snap('store');
    check('滑收往返仅入库四份，仓库角标、提示和提篮动作一致');
    await tap('order');await tap('deliver');await tap('expand');await tap('buy');
    const expanded=await state();
    assert.deepEqual([expanded.plots.length,expanded.xp,expanded.coins],[13,10,2]);
    await open('0.1');assert.deepEqual(await state(),current>='0.3'?legacy:expanded);
    await open(current);assert.deepEqual(await state(),expanded);
    check('首单扩田后往返重载，复核各版存档');

    // 仅在隔离上下文中预置合法边界存档，逐格真实点按。
    for(const n of [12,24]){
      await page.evaluate(({n,s})=>{
        s.plots=Array(n).fill(null);
        if(n===12){s.unlocks.orders=false;s.order=null;}
        localStorage.setItem(Farm.key,JSON.stringify(s));
      },{n,s:expanded});
      await open(current);
      assert.equal((await state()).plots.length,n);
      for(let i=0;i<n;i++){
        const {x,y}=await pos(i);
        assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,{x,y}),'world');
        await page.touchscreen.tap(x,y);
        const s=await state();
        assert.equal(s.plots.filter(Boolean).length,i+1);assert.equal(s.plots[i]?.crop,'wheat');
      }
      await snap('plots-'+n);
      check(n+' 格逐格点按含全部边缘',{width,height});
    }
    assert.deepEqual(errors,[]);
    return {hero,width,height,pass:true,log};
  }catch(e){await snap('failure');console.error(hero,errors);throw e;}
  finally{await ctx.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    const report={browser:browser.version(),runs:[]};
    for(const profile of profiles)report.runs.push(await run(browser,profile));
    if(out)fs.writeFileSync(path.join(out,'touch.json'),JSON.stringify(report,null,2)+'\n');
    console.log(current,'touch PASS');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

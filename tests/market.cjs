// WORK-039 · node tests/market.cjs chromium|webkit full|core 结果目录
// full 从空仓实玩，core 用隔离的 v4 主线档验证迁移、搬迁、异常恢复和两岸交互。
'use strict';
const {watchDrops,craft}=require('./play-orders.cjs');
const {entry}=require('./target.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const [engine='chromium',mode='full',out]=process.argv.slice(2);
assert.ok(['chromium','webkit'].includes(engine)&&['core','full'].includes(mode));
const full=mode==='full';
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
  const b=await require('playwright-core')[engine].launch();
  const viewport=full?(engine==='chromium'?{width:844,height:390}:{width:667,height:375}):{width:1024,height:768};
  const context=await b.newContext({viewport,isMobile:true,hasTouch:true,offline:true,deviceScaleFactor:1.5});
  await watchDrops(context);
  const page=await context.newPage(),report={engine,version:b.version(),mode,viewport,offline:true,errors:[],steps:[],pass:false};
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push(r.url());});
  await page.addInitScript(()=>{
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(window.block&&this===localStorage)throw new Error('QuotaExceededError');
      return write.call(this,k,v);
    };
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    window.cartFrames=[];
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      if(this.canvas.id==='world' && img.src?.endsWith('fair.png') && args[1]===15){
        window.cartFrames.push({pose:args[0],x:Math.round(args[4]+args[6]/2),y:Math.round(args[5]+args[7])});
      }
      return draw.call(this,img,...args);
    };
  });
  const check=step=>{report.steps.push(step);console.log(step);};
  const tap=id=>page.locator('#'+id).tap();
  const snap=async name=>{
    if(out)await page.screenshot({path:path.join(out,name+'.png')});
  };
  const state=()=>page.evaluate(()=>Farm.state);
  const raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const map=async id=>{
    if(full&&id==='coop'&&await page.evaluate(()=>Qingwan.camera().y<990))await tap('focus');
    if(full&&['bridge','stove'].includes(id)&&await page.evaluate(()=>Qingwan.camera().y>=990))await tap('focus');
    const p=await page.evaluate(i=>typeof i==='string'?Qingwan.site(i):Qingwan.center(i),id);
    assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y)?.id,p),'world',id+' 被遮挡');
    await page.touchscreen.tap(p.x,p.y);
  };
  const fits=async()=>{
    const clipped=await page.evaluate(()=>[...document.querySelectorAll('#panel,#heading,#panel button,#tray button,#returnYard,#skipCart,#replayCart')].filter(e=>{
      const r=e.getBoundingClientRect();
      return r.width&&(r.left<0||r.top<0||r.bottom>innerHeight+1||r.right>innerWidth+1||(e.id!=='panel'&&e.scrollWidth>e.clientWidth+2));
    }).map(e=>e.id));
    assert.deepEqual(clipped,[]);
  };
  const reload=async()=>{
    const old=await state();
    await page.reload();await page.locator('#titleMenu').waitFor();assert.equal(await state(),null);
    await tap('continueFarm');await page.locator('#tray').waitFor();assert.deepEqual(await state(),old);
  };
  const blocked=async id=>{
    const before=await raw();
    await page.evaluate(()=>window.block=true);
    await tap(id);
    assert.match(await page.locator('#toast').textContent(),/保存失败/);
    assert.equal(await raw(),before);assert.deepEqual(await state(),JSON.parse(before));
    await page.evaluate(()=>window.block=false);
  };
  const cancel=async id=>{
    const before=await raw();await tap(id);assert.equal(await raw(),before);
  };
  const once=async id=>{
    const before=await raw();
    const ok=await page.evaluate(id=>({
      repair:()=>Farm.repair(),seeds:()=>Farm.buySeeds(0,3),vendor:()=>Farm.invite('vendor'),
      baker:()=>Farm.invite('baker'),pool:()=>Farm.restoreFountain()
    })[id]().ok,id);
    assert.equal(ok,false);assert.equal(await raw(),before);
  };
  const grow=async n=>{
    await tap('seed-wheat');for(let i=0;i<n;i++)await map(i);
    await page.waitForFunction(n=>Farm.state.plots.slice(0,n).every(t=>t&&!Farm.remaining(t)),n,{timeout:16000});
    for(let i=0;i<n;i++)await map(i);
  };
  const build=async id=>{await map(id);await tap('build');await tap('close');};
  try{
    await page.goto(pathToFileURL(entry('main')).href);
    await tap('newFarm');await tap(engine==='chromium'?'girl':'boy');await tap('start');if(!full)await require('./legacy-yard.cjs').resume(page);
    assert.ok(await page.locator('#seed-cosmos').isHidden());
    const start=await raw();await map('bridge');await fits();
    assert.equal(await page.locator('#repair').count(),0);await snap('01-locked');
    await tap('later');assert.equal(await raw(),start);
    await map('bridge');await tap('prepareMeal');assert.match(await page.locator('#heading').innerText(),/木匠/);
    await cancel('close');check('开局旧桥不能交付，取消不扣款，可直接查看首单');
    if(full){
      await grow(3);await tap('order');await tap('deliver');await tap('expand');await tap('buy');
      await grow(4);
      await grow(4);await build('mill');await map('mill');
      for(const item of ['feed','feed','flour'])await craft(page,item);
      await tap('close');
      await page.waitForFunction(()=>Farm.state.inventory.feed===2&&Farm.state.inventory.flour===1,null,{timeout:20000});
      await build('coop');await map('coop');report.catch=await craft(page,'egg',snap);
      await tap('close');await build('stove');
      assert.equal((await state()).coins,8);
      await map('bridge');await tap('prepareMeal');await craft(page,'pancake',snap);await tap('close');
      await map('bridge');assert.match(await page.locator('#content').textContent(),/焖香中/);
      await snap('01a-cooking');await page.locator('#repair').waitFor();await tap('later');
      check('实收 11 份小麦，交首单、扩田、建齐三座工坊。筛麦两次、转磨、接蛋满 30 秒、控火烙饼，余 8 金币');
    }else{
      await page.evaluate(()=>{
        const s=structuredClone(Farm.state);
        delete s.town;delete s.life;delete s.inventory.fish;delete s.inventory.cosmos;
        Object.assign(s,{version:4,coins:0,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
          unlocks:{orders:true,expansion:true},order:{id:3,client:'面点师',items:{pancake:1},coins:30,xp:10},exchanges:1,replaced:true});
        s.plots.push(null);s.layout.level=2;
        s.layout.sites.mill={x:1360,y:960};s.layout.sites.stove={x:740,y:960};
        s.inventory.pancake=1;s.inventory.flour=1;
        localStorage.setItem(Farm.key,JSON.stringify(s));
      });
      await page.reload();await tap('continueFarm');await page.locator('#tray').waitFor();
      assert.equal((await state()).layout.level,2);assert.equal((await state()).version,9);
      check('隔离 v4 档保留现代住宅、移位灶台、水磨坊和换来的鸡蛋饼单');
    }
    const before=await state();
    await map('bridge');await fits();await snap('02-lunch');
    if(!full)assert.match(await page.locator('#content').textContent(),/备货/);
    await cancel('later');await map('bridge');
    // 迁移后首次写入前，磁盘仍保留原版结构。
    const prev=await raw();await page.evaluate(()=>window.block=true);await tap('repair');
    assert.match(await page.locator('#toast').textContent(),/保存失败/);
    assert.equal(await raw(),prev);assert.deepEqual(await state(),before);await page.evaluate(()=>window.block=false);
    await tap('repair');await page.locator('#skipCart').waitFor();
    const paid=await state();
    assert.deepEqual([paid.town.bridge,paid.coins,paid.inventory.pancake],[true,full?38:30,0]);
    assert.deepEqual(paid.order,before.order);assert.deepEqual(paid.book,before.book);
    await once('repair');
    if(!full){
      await reload();await once('repair');await map('bridge');await tap('replayCart');
      check('过场中刷新仍通桥，重看不发奖');
    }
    await page.waitForFunction(()=>cartFrames.some(f=>f.x>=1370));await snap('03-cart');
    await page.locator('#returnYard').waitFor();
    report.cart=await page.evaluate(()=>[cartFrames[0],cartFrames.find(f=>f.x>=1370),cartFrames.at(-1)]);
    assert.ok(report.cart[0].x<1180&&report.cart[2].x>1450&&report.cart[2].y<212);
    assert.equal(await page.evaluate(()=>new Set(cartFrames.map(f=>f.pose)).size),2);
    await page.waitForTimeout(800);await fits();await snap('04-market');
    assert.deepEqual(await state(),paid);check('修桥失败回滚，重试仅扣 1 饼并发 30 金币。采样双步态从近岸到对岸，街坊单与账本不变');
    if(full&&process.env.FLOWER_ROUTE){
      await map('stall');await tap('glassPlan');await map('glass');await tap('buildGlass');await map('glass');
      for(const id of ['pot-0','pot-1','pot-2'])await tap(id);
      await snap('14-garden');await tap('leaveGlass');await reload();await map('glass');
      await page.waitForSelector('#pot-2.ripe',{timeout:20000});await snap('15-bloom');
      for(const id of ['pot-0','pot-1','pot-2','tieFlowers','bundle-0','sendFlowers','bundle-0'])await tap(id);
      const paid=await state();assert.equal(paid.coins,22);assert.equal(paid.garden.delivered,1);
      await snap('16-paid');await reload();assert.deepEqual(report.errors,[]);
      check('新档首单至首束花，三盆波斯菊离线成熟，交付后 22 金币');report.pass=true;return;
    }
    await map('fountain');assert.equal(await page.locator('#restore').count(),0);await cancel('leavePool');
    await map('lodging');assert.equal(await page.locator('#invite').count(),0);await cancel('leaveHouse');
    await map('stall');await fits();await snap('05-shop');await cancel('close');
    await map('stall');await blocked('pack3');await tap('pack3');await once('seeds');
    assert.equal((await state()).coins,full?26:18);
    await tap('takeHome');await fits();await snap('06-seeds');
    assert.equal(await page.locator('#seed-cosmos').getAttribute('aria-pressed'),'true');
    await reload();await tap('seed-cosmos');
    // 复查 0.5 主线的触控优化。三包划四格，取消、反向和松手都不能重复记账。
    const drag=!full && engine==='chromium' ? await context.newCDPSession(page) : null;
    const swipe=async (ids,cancelled=false)=>{
      const points=await page.evaluate(ids=>ids.map(i=>Qingwan.center(i)),ids);
      const send=(type,touchPoints)=>drag.send('Input.dispatchTouchEvent',{type,touchPoints});
      const before=await raw();
      await send('touchStart',[points[0]]);
      for(const p of points.slice(1))await send('touchMove',[p]);
      await page.waitForFunction(n=>Qingwan.preview()?.length===n,Math.max(...ids)-Math.min(...ids)+1);
      assert.equal(await raw(),before);
      await send(cancelled?'touchCancel':'touchEnd',[]);
      if(cancelled)assert.equal(await raw(),before);
    };
    if(drag){
      await swipe([0,3,0],true);
      await swipe([0,3,0]);
      check('手指拖过四格后系统取消不消耗花种，往返滑种仅按三包库存落种');
    }else for(const i of [0,1,2,3])await map(i);
    const planted=await state();
    assert.equal(planted.town.sown,3);assert.equal(planted.plots[3],null);assert.equal(planted.coins,full?26:18);
    await snap('07-sown');await reload();
    await tap('seed-cosmos');await page.locator('#pack1').waitFor();
    await cancel('close');await tap('returnYard');
    if(full){
      await map('mill');await craft(page,'flour');await tap('close');
      await page.waitForFunction(()=>Farm.state.inventory.flour===1);
    }
    await page.waitForFunction(()=>!Farm.remaining(Farm.state.plots[2]),null,{timeout:18000});
    await snap('08-bloom');
    if(drag){
      await swipe([2,0,2],true);
      await swipe([2,0,2]);
      assert.match(await page.locator('#toast').textContent(),/波斯菊 \+3/);
      check('三格成熟后滑收取消无损，往返滑收仅入库三束，画面按作物合计');
    }else for(const i of [0,1,2])await map(i);
    assert.equal((await state()).inventory.cosmos,3);
    await tap('warehouse');await fits();await snap('09-stock');await tap('sell-cosmos');await tap('sellOne');await tap('close');
    check('花种取消和写失败无损，买 3 包扣 12，刷新后田间只种 3 格，15 秒收花，出售 1 束得 8 金币');
    await map('bridge');await map('lodging');await fits();await snap('10-invite');await cancel('leaveHouse');
    await map('lodging');await blocked('invite');await tap('invite');await once('vendor');
    await map('fountain');await cancel('leavePool');await map('fountain');await blocked('restore');await tap('restore');await once('pool');
    await map('lodging');await blocked('invite');await tap('invite');await once('baker');
    await page.waitForTimeout(2350);await snap('11-plaza');await map('stall');await tap('pack1');await tap('close');
    await map('return');await reload();await once('repair');await once('baker');
    const end=await state();
    assert.deepEqual(end.town,{bridge:true,bought:4,sown:3,vendor:true,baker:true,fountain:true});
    assert.deepEqual([end.coins,end.inventory.cosmos,end.inventory.flour,end.inventory.pancake],[full?20:12,1,0,1]);
    assert.deepEqual(end.order,before.order);assert.deepEqual(end.layout,before.layout);
    await map('bridge');await map('stall');await fits();await snap('12-reopen');
    await tap('close');await tap('returnYard');await snap('13-home');
    report.town=end.town;report.coins=end.coins;
    check('摊主和面点师入住，修复喷泉，花种降至 2 金币，重载保留余额和一张乔迁饼，仍可逛集市');
    assert.deepEqual(report.errors,[]);report.pass=true;
  }catch(e){
    await snap('failure').catch(()=>{});report.errors.push(e.message);throw e;
  }finally{
    if(out)fs.writeFileSync(path.join(out,'market.json'),JSON.stringify(report,null,2)+'\n');
    await b.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

// WORK-037 · 三条同起点的断网实时时钟路线。独立新档，经营只通过触屏操作。
// node tests/orders-0.4.cjs chromium|webkit [结果目录] [可选的离线包入口]
'use strict';
const target = require('./target.cjs');
const {watchDrops,craft}=require('./play-orders.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {pathToFileURL}=require('node:url');
const {setTimeout:sleep}=require('node:timers/promises');
const [engine='chromium',out,file]=process.argv.slice(2);
assert.ok(['chromium','webkit'].includes(engine));
const type=require('playwright-core')[engine];
const url=pathToFileURL(path.resolve(file||target.entry(target.yard(process.env.SUNBAY_VERSION)?process.env.SUNBAY_VERSION:'0.4'))).href;
if(out)fs.mkdirSync(out,{recursive:true});
const viewport=engine==='chromium'?{width:844,height:390}:{width:852,height:393};
const hero=engine==='chromium'?'girl':'boy';

async function run(browser,route){
  const ctx=await browser.newContext({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true,offline:true});
  const report={route,hero,events:[],errors:[],pass:false};
  await watchDrops(ctx);
  ctx.setDefaultTimeout(6500);
  ctx.on('request',req=>{if(!req.url().startsWith('file:'))report.errors.push(req.url());});
  let page;
  const begin=Date.now();
  const open=async()=>{
    page=await ctx.newPage();
    page.on('pageerror',e=>report.errors.push(e.message));
    await page.goto(url);
    await page.locator('#loading').waitFor({state:'hidden'});
  };
  const tap=id=>page.locator('#'+id).tap();
  const state=()=>page.evaluate(()=>Farm.state);
  const raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const record=async step=>{
    const {coins,xp,inventory,order}=await state();
    report.events.push({step,ms:Date.now()-begin,coins,xp,inventory,order});
    console.log(route,step,coins,xp);
  };
  const captured=new Set();
  const snap=async name=>{
    if(out&&route==='kitchen'&&!captured.has(name)){
      await page.screenshot({path:path.join(out,name+'.png')});captured.add(name);
    }
  };
  const fits=async()=>{
    const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('#panel,#content,#heading,#panel button')).filter(el=>{
      const a=el.getBoundingClientRect();
      return a.top<0||a.left<0||a.right>innerWidth||a.bottom>innerHeight||(el.id!=='panel'&&el.scrollWidth>el.clientWidth+2);
    }).map(el=>el.id));
    assert.deepEqual(clipped,[]);
  };
  const map=async i=>{
    const pos=await page.evaluate(t=>typeof t==='string'?Qingwan.site(t):Qingwan.center(t),i);
    assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y).id,pos),'world');
    await page.touchscreen.tap(pos.x,pos.y);
  };
  const reload=async()=>{
    const before=await raw();
    await page.reload();await tap('continueFarm');await page.locator('#tray').waitFor();
    assert.equal(await raw(),before);
    assert.deepEqual(await state(),JSON.parse(before));
  };
  try{
    await open();await tap('newFarm');await tap(hero);await tap('start');await require('./legacy-yard.cjs').resume(page);await tap('order');await fits();
    assert.equal(await page.locator('#replace').count(),0);
    await snap('01-first');await tap('need-wheat');
    const crop=async(n,kind='wheat')=>{
      await tap('seed-'+kind);
      for(let i=0;i<n;i++)await map(i);
      const planted=await state();
      assert.equal(planted.plots.filter(Boolean).length,n);
      await sleep(Math.max(0,planted.plots[n-1].plantedAt+10200-Date.now()));
      for(let i=0;i<n;i++)await map(i);
    };
    const sell=async(all=true)=>{
      await tap('warehouse');await tap('sell-wheat');await tap(all?'sellAll':'sellOne');
      if(await page.locator('#confirmSale').count())await tap('confirmSale');
      await tap('close');
    };
    const build=async id=>{
      await map(id);await tap('build');await tap('close');
      assert.deepEqual((await state()).workshops[id],[]);
    };
    const swap=async()=>{
      await tap('order');await tap('replace');await fits();
      assert.ok(await page.locator('#confirmOrder').isDisabled());
      await tap('offer-pancake');await snap('08-board');await tap('confirmOrder');
    };
    const cook=async()=>{
      await tap('need-pancake');await fits();
      assert.equal(await page.locator('#tab-stove').getAttribute('aria-pressed'),'true');
      await craft(page,'pancake',snap);
      await tap('returnOrder');
      assert.match(await page.locator('.requirement').textContent(),/在做 1/);
      assert.equal(await page.locator('#deliver').count(),0);
      await page.locator('#deliver').waitFor({timeout:9000});
      await fits();await snap('10-ready');await tap('deliver');await snap('10a-thanks');
    };
    await crop(12);
    await tap('order');await tap('deliver');await tap('expand');await tap('buy');
    const before=await state();
    assert.deepEqual([before.plots.length,before.coins,before.xp,before.inventory.wheat],[13,10,10,8]);
    await record('交首单后扩出第 13 格，剩 8 份小麦');
    const decision=Date.now();
    await tap('order');await fits();await snap('02-shortage');
    assert.match(await page.locator('#content').textContent(),/还差 2 份/);
    await tap('need-carrot');
    assert.equal(await page.locator('#seed-carrot').getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('#hint').textContent(),/再种 2 格胡萝卜/);
    await tap('order');await tap('replace');await fits();
    assert.deepEqual(await page.locator('.offer').evaluateAll(es=>es.map(e=>e.id)),['offer-timber','offer-muffin','offer-basket',...(process.env.SUNBAY_VERSION==='main'?['offer-fish']:[])]);
    assert.match(await page.locator('#offer-timber').textContent(),/可立即交付/);
    assert.match(await page.locator('#offer-muffin').textContent(),/约 30 秒/);
    assert.match(await page.locator('#offer-basket').textContent(),/约 60 秒/);
    await tap('offer-timber');await snap('02a-compare');await tap('keepOrder');await tap('close');
    assert.deepEqual(await state(),before);
    await tap('seed-wheat');
    for(let i=0;i<9;i++)await map(i);
    const planted=await state();
    await sleep(Math.max(0,planted.plots[8].plantedAt+10300-Date.now()));
    for(let i=0;i<3;i++)await map(i);
    if(route==='wheat'){
      for(let i=3;i<9;i++)await map(i);
      for(const [i,code] of ['timber','rolls','timber'].entries()){
        if(i===2)await crop(4);
        await tap('order');
        if((await state()).order.items.wheat!==[6,4,6][i]){
          await tap('replace');await fits();
          assert.equal(await page.locator('.offer').first().getAttribute('id'),'offer-'+code);
          await tap('offer-'+code);await tap('confirmOrder');
          await page.locator('#deliver:enabled').waitFor();
        }
        const posted=(await state()).order;
        assert.deepEqual(posted.items,{wheat:[6,4,6][i]});
        await tap('deliver');
        assert.match(await page.locator('#toast').textContent(),new RegExp(posted.client));
        assert.equal((await state()).coins,[26,37,53][i]);
        await record('基础单 '+code+' 实交 '+posted.items.wheat+' 份');
      }
      assert.equal((await state()).inventory.wheat,5);
      await sell();await record('剩下 5 麦出售');
      const end=await state();
      assert.deepEqual([end.coins,end.xp,end.completed],[63,19,4]);
      assert.deepEqual(Object.values(end.inventory),Array(process.env.SUNBAY_VERSION==='main'?9:7).fill(0));
      report.result={wheatAfterFirstOrder:21,initialCoins:10,construction:0,coins:63,net:53,xp:9,
        elapsedAfterExpansionMs:Date.now()-decision};
      await reload();await record('重载核对');assert.deepEqual(report.errors,[]);report.pass=true;
      return report;
    }
    await tap('warehouse');await tap('sell-wheat');await fits();await snap('02b-sale');
    const notSold=await raw();
    assert.match(await page.locator('#sellExtra').textContent(),/多余 9 份/);
    await tap('sellAll');await fits();await snap('02c-warn');
    assert.match(await page.locator('#content').textContent(),/还差 2 份小麦/);
    await tap('cancelSale');assert.equal(await raw(),notSold);
    await tap('inspectOffer');assert.ok(await page.locator('#need-carrot').isVisible());
    assert.equal(await raw(),notSold);await tap('close');
    await sell(); // 8 + 3 = 11 份换 22 金币
    for(let i=3;i<9;i++)await map(i);
    const capital=await state();
    assert.deepEqual([capital.coins,capital.inventory.wheat],[32,6]);
    await record('累计收 21 份麦，交 4 卖 11，两档同为 32 金币及 6 份麦');
    if(route==='direct'){
      await sell();
      assert.equal((await state()).coins,44);
      await record('卖出最后 6 份，首轮余额 44');
    }else{
      await build('mill');await map('mill');
      await craft(page,'feed');await craft(page,'feed');await craft(page,'flour');
      // 慢设备在转磨期间可能已经装完第一袋，已入库与排队中的总量都要核对。
      const milled=await state(),jobs=milled.workshops.mill;
      assert.deepEqual([milled.inventory.flour,milled.inventory.wheat,milled.coins],[0,0,22]);
      assert.deepEqual([...Array(milled.inventory.feed).fill('feed'),...jobs.map(j=>j.item)],['feed','feed','flour']);
      await snap('03-mill');
      await page.close();
      const left=Date.now();
      await sleep(Math.max(0,jobs.at(-1).start+6300-Date.now()));
      report.closedMs=Date.now()-left;
      await open();await tap('continueFarm');
      const ready=await state();
      assert.deepEqual([ready.inventory.feed,ready.inventory.flour,ready.inventory.wheat,ready.coins],[2,1,0,22]);
      assert.deepEqual(ready.workshops.mill,[]);assert.deepEqual(ready.order,before.order);
      await reload();await record('筛两次麦、转磨三圈，关页完成三项排队，重载无重复');
      await build('coop');await tap('order');await tap('replace');
      assert.equal(await page.locator('#offer-pancake').count(),0);
      await tap('close');await map('coop');
      report.catch=await craft(page,'egg',snap);
      await tap('close');await build('stove');
      const built=await state();
      assert.equal(built.coins,0);assert.deepEqual(built.order,before.order);
      await snap('04-built');await swap();
      const swapped=await state();
      assert.deepEqual(swapped.order,{id:3,client:'面点师',items:{pancake:1},coins:30,xp:10});
      assert.deepEqual(swapped,{...built,order:swapped.order,exchanges:1,replaced:true});
      assert.match(await page.locator('#content').textContent(),/直接出售 15 金币.*交单多赚 15 金币/);
      await snap('05-request');await reload();
      await tap('order');assert.equal(await page.locator('#replace').count(),0);
      await cook();
      const delivered=await state();
      assert.deepEqual([delivered.coins,delivered.xp,delivered.completed,delivered.replaced,delivered.inventory.egg],[30,20,2,false,2]);
      assert.deepEqual(delivered.order.items,{egg:2,carrot:1});
      await record('接蛋满 30 秒获 3 枚，建造三处耗尽 32 金币，零金币烙饼交单后余 30');
      const replay=await page.evaluate(()=>[Farm.deliver(2).ok,Farm.deliver(3).ok,Farm.replace(2,'timber').ok]);
      assert.deepEqual(replay,[false,false,false]);assert.deepEqual(await state(),delivered);
      await tap('order');await fits();await snap('11-market');
      assert.equal(await page.locator('#need-egg').count(),0);
      assert.match(await page.locator('.packed').textContent(),/齐了/);
      await tap('need-carrot');
      assert.equal(await page.locator('#seed-carrot').getAttribute('aria-pressed'),'true');
    }
    const first=await state();
    report.firstReceiptMs=report.events.at(-1).ms-(decision-begin);
    // 两条路线再各收四份麦，利用首局获得的两枚余蛋，不再增加建筑投入。
    await crop(4);
    if(route==='direct'){
      await sell();await record('累计 25 份小麦，除首单全部直售');
    }else{
      await swap();await tap('need-pancake');await tap('source-pancake');
      assert.equal(await page.locator('#tab-mill').getAttribute('aria-pressed'),'true');
      await craft(page,'flour');await craft(page,'flour');await tap('returnOrder');
      await page.waitForFunction(()=>Farm.state.inventory.flour===2,null,{timeout:15000});
      await cook();await record('第二份饼交货');
      await swap();await cook();await record('第三份饼交货');
    }
    const end=await state();
    assert.deepEqual(Object.values(end.inventory),Array(process.env.SUNBAY_VERSION==='main'?9:7).fill(0));
    assert.ok(Object.values(end.workshops).every(q=>!q?.length));
    assert.deepEqual([end.coins,end.xp,end.completed],route==='direct'?[52,10,1]:[90,40,4]);
    report.result={wheatAfterFirstOrder:21,initialCoins:before.coins,construction:route==='direct'?0:32,
      firstBalance:first.coins,coins:end.coins,net:end.coins-before.coins,xp:end.xp-before.xp,
      elapsedAfterExpansionMs:report.events.at(-1).ms-(decision-begin)};
    await reload();await record('重载核对');
    assert.deepEqual(report.errors,[]);report.pass=true;
  }catch(e){
    report.errors.push(e.message);if(page&&!page.isClosed())await snap('failed').catch(()=>{});
    console.error(e);
  }finally{await ctx.close();}
  return report;
}
(async()=>{
  const browser=await type.launch();
  try{
    const runs=await Promise.all(['direct','kitchen','wheat'].map(route=>run(browser,route)));
    const pass=runs.every(r=>r.pass);
    const report={engine,version:browser.version(),viewport,offline:true,clock:'real',runs,pass};
    if(out)fs.writeFileSync(path.join(out,'orders.json'),JSON.stringify(report,null,2)+'\n');
    console.log(runs.map(r=>r.result));assert.ok(pass);
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

// WORK-036 · 真实计时。整段路线上只用触屏点按，读取存档仅用于断言。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { setTimeout: sleep } = require('node:timers/promises');
const engine = process.argv[2] || 'chromium';
assert.ok(['chromium','webkit'].includes(engine));
const out = process.argv[3];
const url = pathToFileURL(path.resolve(process.argv[4] || path.join(__dirname,'../可玩版本/0.3/index.html'))).href;
const browserType = require('playwright-core')[engine];
const hero = engine === 'chromium' ? 'girl' : 'boy';
const viewport = hero === 'girl' ? {width:844,height:390} : {width:852,height:393};
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser = await browserType.launch();
  const ctx = await browser.newContext({viewport,deviceScaleFactor:2,isMobile:true,hasTouch:true,offline:true});
  const report = {engine,version:browser.version(),hero,viewport,clock:'real',events:[],errors:[],pass:false};
  const t0 = Date.now();
  const record = (step,extra={}) => {
    const ms = Date.now()-t0;
    report.events.push({step,ms,...extra});
    console.log(ms,step);
  };
  let page;
  ctx.setDefaultTimeout(6000);
  ctx.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push(r.url());});
  const open = async()=>{
    page=await ctx.newPage();
    page.on('pageerror',e=>report.errors.push(e.message));
    await page.goto(url);await page.locator('#loading').waitFor({state:'hidden'});
  };
  const shot = async name=>{
    if(out)await page.screenshot({path:path.join(out,name+'.png')});
  };
  const state = ()=>page.evaluate(()=>Farm.state);
  const raw = ()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const tap = id=>page.locator('#'+id).tap();
  const map = async target=>{
    const p=await page.evaluate(i=>typeof i==='string'?Qingwan.site(i):Qingwan.center(i),target);
    assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y).id,p),'world');
    await page.touchscreen.tap(p.x,p.y);
    if(typeof target==='string'){
      await page.locator('#tab-'+target+'[aria-pressed=true]').waitFor();
      const fits=await page.evaluate(()=>['#heading','#close','#panel',...Array.from(document.querySelectorAll('#content button'),b=>'#'+b.id)]
        .every(sel=>{const a=document.querySelector(sel).getBoundingClientRect();return a.top>=0&&a.bottom<=innerHeight&&a.left>=0&&a.right<=innerWidth;}));
      assert.ok(fits,'工坊和按钮必须完整可见');
    }
  };
  const reload = async()=>{
    const before=await raw();
    await page.reload();await page.locator('#tray').waitFor();
    assert.equal(await raw(),before);
    assert.deepEqual(await state(),JSON.parse(before));
  };
  try{
    await open();await tap(hero);await tap('start');await tap('seed-wheat');
    await shot('01-yard');
    for(let i=0;i<7;i++)await map(i);
    let s=await state();
    assert.equal(s.coins,20);assert.equal(s.plots.filter(Boolean).length,7);
    record('新档免费种 7 格小麦');
    await sleep(Math.max(0,s.plots[6].plantedAt+10300-Date.now()));
    await shot('02-wheat');
    for(let i=0;i<7;i++)await map(i);
    assert.equal((await state()).inventory.wheat,7);
    await tap('order');await tap('deliver');await tap('expand');await tap('buy');
    s=await state();
    assert.deepEqual([s.plots.length,s.coins,s.inventory.wheat],[13,10,3]);
    record('收获、交首单、扩田，剩小麦 3 份、金币 10');
    for(const [id,cost] of [['mill',4],['coop',3],['stove',3]]){
      await map(id);
      if(id==='mill')await shot('03-build');
      await tap('build');
      const next=await state();
      assert.equal(next.coins,s.coins-cost);assert.deepEqual(next.workshops[id],[]);
      s=next;await tap('close');
    }
    assert.equal(s.coins,0);
    record('逐座点地图建造，余额为零');
    await page.waitForTimeout(180);await shot('04-built');
    const empty=await raw();
    await map('stove');await tap('source-pancake');
    assert.equal(await page.locator('#tab-mill').getAttribute('aria-pressed'),'true');
    assert.equal(await raw(),empty);
    await tap('make-feed');await tap('make-flour');
    await shot('05-queue');
    s=await state();
    assert.deepEqual(s.workshops.mill.map(j=>j.item),['feed','flour']);
    assert.equal(s.inventory.wheat,0);
    await tap('cancel-2');
    assert.equal((await state()).inventory.wheat,2);
    await tap('make-flour');
    s=await state();
    assert.equal(s.inventory.wheat,0);
    assert.equal(s.workshops.mill[1].start,s.workshops.mill[0].start+4000);
    record('缺料引导去磨坊，拌饲料、排队磨粉、退回 2 麦、重新排队');
    const wake=s.workshops.mill[1].start+6400;
    await page.close();
    const closed=Date.now();
    await sleep(Math.max(0,wake-Date.now()));
    const offlineMs=Date.now()-closed;
    await open();
    s=await state();assert.deepEqual(s.workshops.mill,[]);
    assert.deepEqual([s.inventory.wheat,s.inventory.feed,s.inventory.flour,s.coins],[0,1,1,0]);
    await shot('06-offline');
    await reload();await reload();
    record('关闭页面后连续两项完成，重载两次未重复入库',{offlineMs});
    await map('coop');await tap('make-egg');
    assert.equal((await state()).inventory.feed,0);await shot('07-egg');await tap('close');
    await page.waitForFunction(()=>Farm.state.inventory.egg===1,null,{timeout:11000});
    record('饲料喂鸡，鸡蛋入库');
    await map('stove');await shot('08-recipe');await tap('make-pancake');
    s=await state();assert.deepEqual([s.inventory.egg,s.inventory.flour,s.coins],[0,0,0]);
    await tap('close');await page.waitForTimeout(300);await shot('09-baking');
    await page.waitForFunction(()=>Farm.state.inventory.pancake===1,null,{timeout:9000});
    s=await state();
    assert.deepEqual(Object.values(s.inventory),[0,0,0,0,0,0,1]);
    assert.ok(s.baked);assert.equal(s.coins,0);
    assert.equal(await page.locator('#warehouse b').textContent(),'1');
    await reload();await tap('warehouse');await shot('10-pancake');
    assert.match(await page.locator('#content').textContent(),/鸡蛋饼 × 1/);
    report.firstCakeMs=Date.now()-t0;
    record('零金币烙成一份鸡蛋饼，刷新后库存不变',{inventory:s.inventory});
    await tap('sell-pancake');await tap('sellOne');
    s=await state();assert.equal(s.coins,15);assert.equal(s.inventory.pancake,0);
    await reload();record('仓库售饼，重载后仍有 15 金币');
    assert.deepEqual(report.errors,[]);
    report.pass=true;
  }catch(e){
    report.errors.push(e.message);
    if(page&&!page.isClosed())await shot('failure').catch(()=>{});
    throw e;
  }finally{
    if(out)fs.writeFileSync(path.join(out,'kitchen.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

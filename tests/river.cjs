// WORK-041 · 调整经营时钟检查旧队列，收线使用真实时间和界面信号。
'use strict';
const {entry}=require('./target.cjs');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine='chromium',out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const viewport=engine==='chromium'?{width:667,height:375}:{width:1024,height:768};
  const page=await browser.newPage({viewport,offline:true,isMobile:true,hasTouch:true,deviceScaleFactor:1.5});
  page.setDefaultTimeout(8000);
  const report={engine,version:browser.version(),viewport,steps:[],errors:[],pass:false};
  const step=msg=>{console.log(msg);report.steps.push(msg);};
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push(r.url());});
  const tap=async(...names)=>{for(const id of names)await page.locator('#'+id).tap();};
  const map=async id=>{
    const p=await page.evaluate(k=>typeof k==='number'?Qingwan.center(k):Qingwan.site(k),id);
    assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id,p),'world');
    await page.touchscreen.tap(p.x,p.y);
  };
  const shot=async name=>{
    await page.screenshot({path:path.join(out,name+'.png')});
    const bad=await page.evaluate(()=>[...document.querySelectorAll('#panel,#heading,#panel button')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width && (r.left<0||r.top<0||r.right>innerWidth||r.bottom>innerHeight||(el.id!=='panel'&&el.scrollWidth>el.clientWidth+2));
    }).map(el=>el.id));
    assert.deepEqual(bad,[],name);
  };
  const state=()=>page.evaluate(()=>Farm.state);
  const raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const block=value=>page.evaluate(v=>window.deny=v,value);
  const resume=async(deny=false)=>{
    await page.reload();await page.locator('#titleMenu').waitFor();assert.equal(await state(),null);
    await block(deny);await tap('continueFarm');await page.locator('#hud').waitFor();
  };
  const advance=async n=>{
    await page.evaluate(n=>sessionStorage.now=String(Date.now()+n),n);
    await page.waitForTimeout(150);
  };
  const pull=async(name)=>{
    await page.locator('#reel.primary').waitFor();
    if(name)await shot(name);
    await tap('reel');
  };
  try{
    await page.addInitScript(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(...args){
        if(window.deny && this===localStorage)throw Error('quota');
        return write.apply(this,args);
      };
      Date.now=()=>Number(sessionStorage.now)||1800000000000;
    });
    await page.goto(pathToFileURL(entry('main')).href);
    await tap('newFarm','girl','start');await shot('yard');
    const empty=await raw();
    await map('fish');await tap('startGame','reel');await tap('retryGame','pauseGame','leaveGame');
    await map('fish');await tap('startGame');await pull();await resume();
    assert.equal(await raw(),empty);
    step('地图进河钓，抢收失败、重试退出和第一拉后刷新，空仓未变');
    for(let i=0;i<3;i++)await map(i);
    await advance(10000);for(let i=0;i<3;i++)await map(i);
    await tap('order','deliver','expand','buy');
    const yard=await state();
    await tap('order','replace','offer-fish');await shot('offers');
    await tap('keepOrder','replace','offer-fish','confirmOrder');await shot('short');
    assert.equal((await state()).order.coins,11);
    await tap('need-fish','startGame');await page.locator('#retryGame').waitFor();
    await shot('missed');await tap('retryGame');await pull('bite');await tap('reel');
    assert.match(await page.locator('#score').innerText(),/1 \/ 2/);
    await tap('pauseGame');await page.waitForTimeout(4000);await tap('continueGame');
    const next=await raw();await block(true);await pull();
    await page.locator('#retrySave').waitFor();await shot('save');
    assert.equal(await raw(),next);await tap('retrySave');assert.equal(await raw(),next);
    await block(false);await tap('retrySave');await shot('first');
    assert.equal((await state()).inventory.fish,1);await resume();
    await tap('warehouse','sell-fish','sellOne');await shot('reserved');await tap('cancelSale','close');
    assert.equal((await state()).inventory.fish,1);
    step('漏收、连点、暂停，写失败两次后重试只得 1 条，刷新保留，备货误售可撤回');
    await map('fish');await tap('startGame');await pull();await pull();
    await tap('fishOrder');await shot('ready');const ready=await raw();
    await block(true);await tap('deliver');assert.equal(await raw(),ready);await block(false);
    await tap('deliver');assert.match(await page.locator('#toast').innerText(),/交付 2 件.*余 51/);await shot('receipt');await resume();
    const s=await state();
    assert.deepEqual([s.inventory.fish,s.coins,s.xp,s.life.friends.vendor.points,s.life.friends.vendor.step],[0,51,13,1,0]);
    assert.equal(await page.evaluate(()=>Farm.deliver(3).ok),false);
    step('从河边再钓 1 条回单，存储失败后交付一次。鱼清零，余额 51，经验 13，摊主好感 1');

    // 隔离的上一版在制品，保留真实地图和手上订单。只在控火专项固定输入时刻。
    await page.evaluate(old=>{
      old.layout=Homestead.initial();old.version=6;old.plots=Array(13).fill(null);delete old.inventory.fish;
      old.workshops={mill:[],coop:[],stove:[{item:'pancake',start:Date.now(),id:1,grade:2}]};
      old.nextJob=2;Object.assign(old.inventory,{flour:1,egg:1});
      localStorage.setItem(Farm.key,JSON.stringify(old));
    },yard);
    const v6=await raw();await resume();assert.equal(await raw(),v6);
    assert.equal((await state()).version,9);await map('stove');
    await page.evaluate(()=>{window.ms=0;performance.now=()=>window.ms;});
    await tap('make-pancake','startGame','pauseGame','leaveGame');
    assert.equal(await raw(),v6);await tap('make-pancake','startGame');
    for(const n of [570,1795,3013]){
      await page.evaluate(n=>window.ms=n,n);
      if(n===3013)await block(true);
      await tap('hitHeat');
      if(n===570)await tap('hitHeat');
    }
    await page.locator('#retrySave').waitFor();assert.equal(await raw(),v6);
    await block(false);await tap('retrySave');await shot('perfect');await tap('finishGame');
    const queued=await state();await shot('queue');
    assert.deepEqual([queued.inventory.egg,queued.inventory.flour,queued.workshops.stove.length],[0,0,2]);
    assert.equal(queued.workshops.stove[0].double,undefined);assert.equal(queued.workshops.stove[1].double,true);
    await resume();await advance(6000);await page.waitForFunction(()=>Farm.state.inventory.pancake===1);
    const partial=await raw();await block(true);await advance(6000);
    await page.waitForFunction(()=>document.querySelector('#toast').textContent.includes('保存失败'));
    assert.equal(await raw(),partial);await resume(true);assert.equal(await raw(),partial);
    await block(false);await tap('retry');await resume();
    const done=await state();
    assert.deepEqual([done.inventory.pancake,done.kitchen.perfect,done.workshops.stove.length],[3,3,0]);
    assert.deepEqual(done.order,yard.order);assert.deepEqual(done.life,yard.life);
    await tap('warehouse','sell-pancake');await shot('three');
    assert.match(await page.locator('#sellAll').innerText(),/72/);
    step('v6 在制完美饼 1 张，新锅 2 张。暂停退出、连点、排队与入库写失败、两次重进后共 3 张，直售 72');
    assert.deepEqual(report.errors,[]);report.pass=true;
  }catch(e){
    report.errors.push(e.message);await page.screenshot({path:path.join(out,'failure.png')});throw e;
  }finally{
    fs.writeFileSync(path.join(out,'river.json'),JSON.stringify(report,null,2)+'\n');await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

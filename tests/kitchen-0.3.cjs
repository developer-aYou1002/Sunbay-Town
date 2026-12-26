// WORK-036 修订 · 真实计时、触控输入。通过实际画到画布的落物位置操纵篮子。
'use strict';
const target = require('./target.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const {pathToFileURL}=require('node:url');
const {setTimeout:sleep}=require('node:timers/promises');
const engine=process.argv[2]||'chromium',out=process.argv[3];
assert.ok(['chromium','webkit'].includes(engine));
const version=process.env.SUNBAY_VERSION||'0.3';
assert.ok(['0.3','0.4','0.5','main'].includes(version));
const url=pathToFileURL(fs.realpathSync(process.argv[4]||target.entry(version))).href;
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const hero=engine==='chromium'?'girl':'boy';
  const viewport=hero==='girl'?{width:844,height:390}:{width:852,height:393};
  const ctx=await browser.newContext({viewport,hasTouch:true,isMobile:true,deviceScaleFactor:2,offline:true});
  const report={engine,version:browser.version(),hero,viewport,clock:'real',events:[],errors:[],pass:false};
  ctx.setDefaultTimeout(8500);
  ctx.on('request',r=>{if(/^https?:/.test(r.url()))report.errors.push(r.url());});
  await ctx.addInitScript(()=>{
    window.drops=[];
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      if(this.canvas.id==='catch'){
        const m=this.getTransform(),src=img.src.split('/').pop();
        if(src==='henhouse.png')window.drops=[];
        else if(src==='workshops.png'||args[0]===741)
          window.drops.push({x:m.e/2,y:m.f/2,bomb:src==='tools.png'});
      }
      return draw.call(this,img,...args);
    };
  });
  const t0=Date.now();
  let page;
  const record=(step,values={})=>{
    const ms=Date.now()-t0;
    report.events.push({step,ms,...values});console.log(ms,step);
  };
  async function open(){
    page=await ctx.newPage();
    page.on('pageerror',e=>report.errors.push(e.message));
    await page.goto(url);await page.locator('#loading').waitFor({state:'hidden'});
  }
  const state=()=>page.evaluate(()=>Farm.state);
  const tap=id=>page.locator('#'+id).tap();
  async function snap(name){
    if(out)await page.screenshot({path:path.join(out,name+'.png')});
  }
  async function map(i){
    const {x,y}=await page.evaluate(i=>typeof i==='number'?Qingwan.center(i):Qingwan.site(i),i);
    assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y).id,{x,y}),'world');
    await page.touchscreen.tap(x,y);
    if(typeof i==='string')await page.locator('#tab-'+i+'[aria-pressed=true]').waitFor();
  }
  async function wheat(n){
    for(let i=0;i<n;i++)await map(i);
    const s=await state();
    assert.equal(s.plots.filter(Boolean).length,n);
    await sleep(Math.max(0,s.plots[n-1].plantedAt+10100-Date.now()));
    for(let i=0;i<n;i++)await map(i);
    assert.equal((await state()).inventory.wheat,s.inventory.wheat+n);
  }
  async function play(k){
    // 0.4 的两条制饼路线共用按指针位置点击、按关卡进度判断成功的操作。
    if(version>='0.4' && k==='pancake'){
      await require('./play-orders.cjs').craft(page,k,()=>snap('09-cooking'));
      return;
    }
    await tap('make-'+k);await tap('startGame');
    await page.locator('#pauseGame').waitFor();
    if(k==='feed'){
      await snap('03-sieve');
      for(let i=0;i<5;i++)await page.locator('.kernel:not(:disabled)[aria-label="金色麦穗"]').first().tap();
    }else if(k==='flour'){
      await snap('04-mill');
      for(let i=1;i<=12;i++)await page.locator('#quarter-'+(i%4)+'.next-turn').tap();
    }else if(k==='egg'){
      const start=Date.now();
      const box=await page.locator('#catch').boundingBox();
      let snapped=false,hitBomb=false,chosen=0;
      while(await page.locator('#catch').count()){
        assert.ok(Date.now()-start<34000,'鸡舍未按时结束');
        const d=await page.evaluate(()=>window.drops.find(d=>d.y>242&&d.y<335));
        if(d){
          const x=d.bomb&&hitBomb?(d.x<500?874:126):d.x;
          await page.touchscreen.tap(box.x+box.width*x/1000,box.y+box.height*.88);
          if(d.bomb)chosen=Date.now();
        }
        const score=await page.locator('#score').textContent({timeout:180}).catch(()=>'');
        if(/炸弹 [1-9]/.test(score))hitBomb=true;
        if(!snapped && chosen){await snap('06-eggs');snapped=true;}
        await sleep(52);
      }
      report.eggMs=Date.now()-start;
      assert.ok(report.eggMs>=29700);
      assert.ok(hitBomb,'需要实测炸弹命中');
      await snap('07-egg-prize');
    }else{
      for(let i=0;i<3;i++){
        if(i===1)await snap('09-cooking');
        await page.waitForFunction(()=>{
          const tip=document.querySelector('#heat b').getBoundingClientRect();
          const zone=document.querySelector('#heat i').getBoundingClientRect();
          return Math.abs(tip.x+tip.width/2-zone.x-zone.width/2)<zone.width*.19;
        });
        await tap('hitHeat');await sleep(520);
      }
    }
    await page.locator('#finishGame').waitFor();await tap('finishGame');
  }
  try{
    await open();await tap('newFarm');await tap(hero);await tap('start');await tap('seed-wheat');
    await snap('01-yard');
    await map('mill');await snap('02-requirements');
    assert.equal(await page.locator('#build').count(),0);await tap('close');
    assert.deepEqual((await state()).workshops,{mill:null,coop:null,stove:null});
    await wheat(12);await tap('order');await tap('deliver');await tap('expand');await tap('buy');
    await wheat(9);
    assert.equal((await state()).inventory.wheat,17);
    await tap('warehouse');
    if(version==='main'){
      await tap('sell-wheat');await tap('sellCook');
    }else for(let i=0;i<11;i++){await tap('sell-wheat');await tap('sellOne');}
    await tap('close');
    assert.equal((await state()).coins,32);
    record('新档两轮种收 21 麦，交 4、卖 11、扩田，余 32 金币和 6 麦');
    await map('mill');await tap('build');await play('feed');await play('feed');await play('flour');
    const pending=await state();assert.equal(pending.inventory.wheat,0);
    await snap('05-queue');
    const wake=pending.workshops.mill.at(-1).start+6300;
    await page.close();const closed=Date.now();await sleep(Math.max(0,wake-Date.now()));report.offlineMs=Date.now()-closed;
    await open();await tap('continueFarm');let s=await state();
    assert.deepEqual([s.inventory.feed,s.inventory.flour,s.coins],[2,1,22]);
    await page.reload();await tap('continueFarm');await page.locator('#tray').waitFor();assert.deepEqual(await state(),s);
    record('筛麦两次，转磨三圈，关闭页面后装袋和过筛完成，刷新无重复');
    await map('coop');await tap('build');
    assert.equal((await state()).inventory.feed,1);
    await play('egg');s=await state();
    assert.ok(s.inventory.egg>=1&&s.inventory.egg<=3);assert.equal(s.inventory.feed,0);
    record('喂鸡接蛋满 30 秒，命中炸弹后继续接蛋',{eggs:s.inventory.egg});
    await tap('close');await map('stove');await snap('08-stove');
    await tap('build');
    assert.deepEqual((await state()).inventory,s.inventory);assert.equal((await state()).coins,0);
    await play('pancake');await tap('close');
    await snap('10-built');await page.waitForFunction(()=>Farm.state.inventory.pancake===1);
    await page.reload();await tap('continueFarm');await page.locator('#tray').waitFor();await tap('warehouse');await snap('11-pancake');
    const end=await state();
    assert.equal(end.inventory.pancake,1);assert.equal(end.inventory.flour,0);assert.equal(end.inventory.egg,s.inventory.egg-1);
    assert.equal(end.coins,0);assert.ok(end.baked);
    report.firstCakeMs=Date.now()-t0;
    record('建灶保留食材，三次控火后鸡蛋饼入库，刷新一致',{inventory:end.inventory});
    await tap('sell-pancake');await tap('sellOne');
    assert.equal((await state()).coins,version!=='main'?15:end.kitchen.perfect?24:end.kitchen.good?19:15);
    assert.deepEqual(report.errors,[]);report.pass=true;
  }catch(e){
    report.errors.push(e.message);
    if(page&&!page.isClosed())await snap('failure').catch(()=>{});
    throw e;
  }finally{
    if(out)fs.writeFileSync(path.join(out,'kitchen.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

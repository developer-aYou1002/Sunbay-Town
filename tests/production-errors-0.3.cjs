// WORK-036 · 在隔离的 Chromium 中检查存档升级、交易边界和失败回滚。
// 通过本地路由呈现同源的两个版本。固定 Date.now 以在同一事件内精确重现到期竞态。
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../可玩版本');
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await chromium.launch();
  const ctx=await browser.newContext({viewport:{width:1440,height:810},hasTouch:true});
  const page=await ctx.newPage(), cdp=await ctx.newCDPSession(page);
  const report={engine:'Chromium '+browser.version(),clock:'controlled',steps:[],errors:[],pass:false};
  const check=step=>{report.steps.push(step);console.log(step);};
  page.setDefaultTimeout(6000);
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='http://sunbay.test'||!/^\/0\.[23]\/(assets\/)?[\w.-]+\.(html|js|png|css)$/.test(u.pathname)){
      report.errors.push(u.href);return route.abort();
    }
    return route.fulfill({path:path.join(root,u.pathname)});
  });
  await page.addInitScript(()=>{
    Date.now=()=>Number(sessionStorage.getItem('now'))||Date.UTC(2026,11,27);
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage && sessionStorage.getItem('block'))throw new DOMException('QuotaExceededError');
      return write.call(this,k,v);
    };
  });
  const open=async(v='0.3')=>{
    await page.goto('http://sunbay.test/'+v+'/index.html');
    await page.locator('#loading').waitFor({state:'hidden'});
  };
  const shot=async name=>{if(out)await page.screenshot({path:path.join(out,name+'.png')});};
  const click=id=>page.locator('#'+id).click();
  const press=async({x,y})=>page.mouse.click(x,y);
  const tile=i=>page.evaluate(i=>Qingwan.center(i),i);
  const site=id=>page.evaluate(id=>Qingwan.site(id),id);
  const state=()=>page.evaluate(()=>Farm.state);
  const raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const block=flag=>page.evaluate(b=>b?sessionStorage.setItem('block','1'):sessionStorage.removeItem('block'),flag);
  const advance=ms=>page.evaluate(ms=>sessionStorage.setItem('now',Date.now()+ms),ms);
  const compare=async before=>{
    assert.deepEqual(await state(),before);assert.deepEqual(JSON.parse(await raw()),before);
  };
  async function failedWrite(id){
    const before=await state(),text=await raw();
    await block(true);await click(id);
    assert.match(await page.locator('#toast').innerText(),/保存失败/);
    assert.deepEqual(await state(),before);assert.equal(await raw(),text);
    await shot('rollback-'+id);await block(false);
  }
  try{
    await open('0.2');await click('boy');await click('start');
    for(let i=0;i<12;i++)await press(await tile(i));
    await advance(10000);
    for(let i=0;i<12;i++)await press(await tile(i));
    await click('order');await click('deliver');await click('expand');await click('buy');
    await press(await tile(12));
    const previous=await state(),original=await raw();
    assert.deepEqual([previous.inventory.wheat,previous.coins,previous.plots.length],[8,10,13]);
    await open();
    const migrated=await state();
    for(const [k,v] of Object.entries(previous)){
      if(k==='version')assert.equal(migrated.version,2);
      else if(k==='inventory')assert.deepEqual(migrated[k],{...v,feed:0,flour:0,egg:0,pancake:0});
      else assert.deepEqual(migrated[k],v);
    }
    assert.equal(await raw(),null);
    check('0.2 实际交单扩田后，角色、库存、种植时间、金币、等级、订单和解锁均继承，未写旧档');
    const mill=await site('mill'),other=await site('coop');
    const touch=(type,...points)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints:points.map(({x,y},id)=>({x,y,id}))});
    await touch('touchStart',mill);await touch('touchStart',mill,other);
    await touch('touchMove',{x:mill.x+60,y:mill.y-28},{x:other.x-60,y:other.y+25});
    await touch('touchEnd');
    assert.ok(await page.locator('#shade').isHidden());assert.equal(await raw(),null);
    const pos=await site('mill');
    await page.mouse.move(pos.x,pos.y);await page.mouse.down();await page.mouse.move(pos.x-100,pos.y+20,{steps:5});await page.mouse.up();
    assert.ok(await page.locator('#shade').isHidden());assert.equal(await raw(),null);
    assert.ok(Math.abs(pos.x-(await site('mill')).x)>40);
    await press(await site('mill'));
    await failedWrite('build');
    await click('build');await click('close');await click('focus');
    assert.equal((await state()).coins,6);
    check('双指缩放、从建筑拖动均不建造，平移后可点，首次建造写失败保留旧档和金币');
    for(const id of ['coop','stove']){await press(await site(id));await click('build');await click('close');}
    const built=await state();assert.equal(built.coins,0);
    await open('0.2');assert.equal(await raw(),original);
    await open();await compare(built);
    check('确认旧版原文不变，0.3 建造独立保存');
    await press(await site('mill'));await failedWrite('make-feed');await click('make-feed');
    await click('make-flour');await click('make-feed');
    await failedWrite('cancel-2');
    await click('cancel-2');
    let s=await state();
    assert.equal(s.inventory.wheat,6);
    assert.equal(s.workshops.mill[1].start,s.workshops.mill[0].start+4000);
    check('排队和取消写入失败整笔回滚，重试只退原有 2 份小麦，末项按时前移');
    // 在画面来不及更新时点旧按钮。事务必须先结算旧队首，拒绝取消新队首。
    await page.evaluate(()=>{
      sessionStorage.setItem('now',Date.now()+4000);
      document.getElementById('cancel-3').click();
    });
    s=await state();assert.equal(s.inventory.feed,1);assert.equal(s.inventory.wheat,6);
    assert.equal(s.workshops.mill[0].id,3);
    assert.match(await page.locator('#toast').innerText(),/开工/);await shot('already-started');
    assert.equal(await page.locator('.refund').count(),0);
    check('到期的同一毫秒点击旧退料按钮，先入库、拒退刚开工的一项');
    await click('make-flour');await click('make-flour');
    await click('tab-coop');await click('make-egg');await click('close');
    await block(true);
    const pending=await state();
    await advance(16000);await open();
    await page.locator('#retry').waitFor();await compare(pending);
    assert.match(await page.locator('#content').innerText(),/保存失败/);await shot('offline-write-failed');
    await block(false);await click('retry');
    s=await state();
    assert.deepEqual([s.inventory.feed,s.inventory.flour,s.inventory.egg],[1,2,1]);
    await open();await compare(s);await open();await compare(s);
    check('离线跨两条队列结算遇写入失败，保留队列和存货，重读后仅入库一次');
    await press(await site('coop'));await click('make-egg');await click('tab-stove');
    await click('make-pancake');
    const partial=await state();
    assert.equal(partial.inventory.flour,1);assert.equal(partial.inventory.egg,0);
    await click('source-pancake');await compare(partial);
    const rejection=await page.evaluate(()=>Farm.enqueue('pancake'));
    assert.equal(rejection.ok,false);assert.match(rejection.error,/鸡蛋/);
    await compare(partial);await shot('missing-egg');
    check('有面粉但缺鸡蛋，界面引导去鸡舍，直接提交也不扣余料或金币');
    await advance(8000);await open();
    await press(await site('stove'));
    assert.equal((await state()).inventory.pancake,1);
    await click('make-pancake');await click('close');
    const second=await state();
    await block(true);
    const blocked=await page.evaluate(()=>{
      sessionStorage.setItem('now',Date.now()+6000);
      return Farm.sell('pancake',2);
    });
    assert.equal(blocked.ok,false);await compare(second);
    await block(false);await open();
    await click('warehouse');await click('sell-pancake');await click('sellAll');
    s=await state();assert.equal(s.inventory.pancake,0);assert.equal(s.coins,30);
    await open();await compare(s);
    check('完成烙饼与出售同笔写失败，两部分一起回滚，恢复后只卖出两份');
    await press(await site('mill'));
    await click('make-feed');await click('make-feed');
    await advance(8000);await open();
    await press(await site('coop'));await click('make-egg');await click('make-egg');
    for(let i=0;i<2;i++){
      await click('close');
      for(let j=0;j<2;j++)await press(await tile(i*2+j));
      await advance(10000);
      for(let j=0;j<2;j++)await press(await tile(i*2+j));
      await press(await site('mill'));await click('make-flour');
    }
    await advance(6000);await open();await press(await site('stove'));await click('make-pancake');
    const one=await state();
    await click('make-pancake');const queued=(await state()).workshops.stove[1].id;
    await click('cancel-'+queued);
    s=await state();
    assert.deepEqual(s.inventory,one.inventory);assert.equal(s.coins,one.coins);
    assert.deepEqual(s.workshops,one.workshops);await shot('return-egg-flour');
    assert.equal((await page.evaluate(id=>Farm.cancelJob(id),queued)).ok,false);await compare(s);
    check('实点取消第二张鸡蛋饼，退回面粉和鸡蛋，重复取消无多余原料');
    await page.evaluate(()=>localStorage.setItem(Farm.key,'{'));
    await open();await click('retry');await click('discard');await click('keep');
    assert.equal(await raw(),'{');
    await click('discard');await click('erase');await open();
    assert.equal(await state(),null);assert.ok(await page.locator('#start').isVisible());
    await click('girl');await click('start');await click('seed-tomato');
    for(let i=0;i<5;i++)await press(await tile(i));
    const broke=await state();assert.equal(broke.coins,0);
    await press(await site('mill'));await click('fund');await compare(broke);await click('close');
    await click('seed-wheat');await press(await tile(5));await press(await tile(6));await advance(10000);
    await press(await tile(5));await press(await tile(6));
    await click('warehouse');await click('sell-wheat');await click('sellAll');
    assert.equal((await state()).coins,4);await click('cookbook');await click('build');
    assert.deepEqual((await state()).workshops.mill,[]);assert.equal((await state()).coins,0);
    check('零金币时建造引导去仓库，免费种麦、出售两份、建成水磨坊');
    await open('0.2');assert.equal(await raw(),original);
    check('坏档禁止静默覆盖，取消清除后保留原文，确认清档不复活旧进度且旧版仍能读取');
    assert.deepEqual(report.errors,[]);report.pass=true;
  }catch(e){
    report.errors.push(e.message);await shot('failure');throw e;
  }finally{
    if(out)fs.writeFileSync(path.join(out,'errors.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

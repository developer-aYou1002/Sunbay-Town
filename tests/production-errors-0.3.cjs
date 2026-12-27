// WORK-036 · 在隔离的 Chromium 中检查存档升级、交易边界和失败回滚。
// 通过本地路由呈现同源的两个版本。固定 Date.now 以在同一事件内精确重现到期竞态。
'use strict';
const target = require('./target.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../可玩版本');
const out=process.argv[2];
const version=process.env.SUNBAY_VERSION||'0.3';
assert.ok(['0.3','0.4','0.5','main'].includes(version));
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
    if(u.origin!=='http://sunbay.test'||!/^\/(?:main|0\.[2345])\/(assets\/)?[\w.-]+\.(html|js|png|webp|css)$/.test(u.pathname)){
      report.errors.push(u.href);return route.abort();
    }
    return route.fulfill({path:target.route(u.pathname,root)});
  });
  await page.addInitScript(()=>{
    Date.now=()=>Number(sessionStorage.getItem('now'))||Date.UTC(2026,11,27);
    performance.now=()=>Date.now()-Date.UTC(2026,11,27);
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,v){
      if(this===localStorage && sessionStorage.getItem('block'))throw new DOMException('QuotaExceededError');
      return write.call(this,k,v);
    };
  });
  const open=async(v=version)=>{
    await page.goto('http://sunbay.test/'+v+'/index.html');
    await page.locator('#loading').waitFor({state:'hidden'});
    if(v>='0.3')await page.locator('#continueFarm').click();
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
      if(k==='version')assert.equal(migrated.version,version==='main'?9:target.yard(version)?4:version==='0.4'?3:2);
      else if(k==='inventory')assert.deepEqual(migrated[k],{...v,feed:0,flour:0,egg:0,pancake:0,...(version==='main'?{cosmos:0,fish:0}:{})});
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
    const built=await state();
    assert.equal(built.coins,0);assert.equal(built.inventory.wheat,6);
    await open('0.2');assert.equal(await raw(),original);await open();await compare(built);
    check('缩放、木牌平移不误建，建造写失败回滚；旧档原文保留，磨坊重载仍在');
    const play=async k=>{await click('make-'+k);await click('startGame');};
    const grain=async()=>{for(let i=0;i<5;i++)await page.locator('.kernel:not(:disabled)[aria-label="金色麦穗"]').first().click();};
    await press(await site('mill'));await play('feed');
    for(let i=0;i<2;i++)await page.locator('.kernel:not(:disabled)[aria-label="青苗"]').first().click();
    await page.locator('#retryGame').waitFor();await compare(built);
    await click('retryGame');await block(true);await grain();
    await page.locator('#retrySave').waitFor();await compare(built);await shot('retry-save');
    await block(false);await click('retrySave');await click('finishGame');
    assert.equal((await state()).inventory.wheat,5);
    check('筛麦点错两次不扣料，过关写失败保留结果，重试只扣一次');
    await play('flour');
    const wheel=await page.locator('#board').boundingBox();
    const turn=a=>page.mouse.move(wheel.x+wheel.width*(.5+.32*Math.cos(a)),wheel.y+wheel.height*(.5+.32*Math.sin(a)));
    await turn(0);await page.mouse.down();
    for(let i=1;i<=76;i++)await turn(i*Math.PI/12);
    await page.mouse.up();await click('finishGame');
    await play('feed');await grain();await click('finishGame');
    await failedWrite('cancel-2');await click('cancel-2');
    let s=await state();assert.equal(s.inventory.wheat,4);
    assert.equal(s.workshops.mill[1].start,s.workshops.mill[0].start+4000);
    check('鼠标绕磨盘三圈通过，取消面粉写失败整笔回滚，重试退 2 麦并提前后项');
    await page.evaluate(()=>{
      sessionStorage.setItem('now',Date.now()+4000);
      document.getElementById('cancel-3').click();
    });
    s=await state();assert.equal(s.inventory.feed,1);assert.equal(s.inventory.wheat,4);
    assert.equal(s.workshops.mill[0].id,3);
    assert.match(await page.locator('#toast').innerText(),/开工/);
    assert.equal(await page.locator('.refund').count(),0);
    check('到期同一毫秒点旧退料按钮，首项入库并拒绝取消刚开工项');
    await block(true);await advance(5000);await open();
    await page.locator('#retry').waitFor();await compare(s);await shot('offline-write-failed');
    await block(false);await click('retry');await open();
    s=await state();assert.equal(s.inventory.feed,2);await compare(s);
    check('到期写入失败，重试不重复入库');
    await press(await site('coop'));await click('fund');await compare(s);
    if(version==='main'){
      assert.equal(await page.locator('#shade').isHidden(),true);
      assert.equal(await page.locator('#seed-wheat').getAttribute('aria-pressed'),'true');
    }else await click('close');
    check('缺钱不可建造，不消耗饲料，缺麦时主线返回麦田');
    // 模拟修订前仍有一项自动产蛋任务的已建小院。
    s.workshops.coop=[{id:s.nextJob++,item:'egg',start:1000}];s.workshops.stove=[];
    s.inventory.flour=2;
    await page.evaluate(s=>localStorage.setItem(Farm.key,JSON.stringify(s)),s);
    await open();await open();s=await state();
    assert.equal(s.inventory.feed,3);assert.equal(s.inventory.egg,0);
    await press(await site('stove'));await shot('missing-egg');await click('source-pancake');await compare(s);
    assert.equal(await page.evaluate(()=>Farm.beginGame('pancake').ok),false);await compare(s);
    check('旧产蛋任务退饲料且不发蛋，缺鸡蛋禁止烙饼并保留面粉');
    await play('egg');await click('pauseGame');await advance(60000);await click('continueGame');
    assert.match(await page.locator('#meter').textContent(),/30/);
    await advance(30000);await page.locator('#retryGame').waitFor();await shot('no-eggs');await compare(s);
    await click('retryGame');await advance(20000);await click('pauseGame');await click('leaveGame');await compare(s);
    await play('egg');await advance(15000);await open();await compare(s);
    check('暂停 60 秒不计时，空接 30 秒、主动退出和刷新均未扣料或发蛋');
    s.inventory.egg=2;await page.evaluate(s=>localStorage.setItem(Farm.key,JSON.stringify(s)),s);
    await open();await press(await site('stove'));await play('pancake');
    for(let i=0;i<3;i++){await click('hitHeat');await advance(3000);}
    await page.locator('#retryGame').waitFor();await compare(s);await click('retryGame');
    const heat=async()=>{
      // 分别在三个速度下，等指针到达绿区中心。
      for(const dt of [570,1225,1218]){await advance(dt);await click('hitHeat');}
      await click('finishGame');
    };
    await heat();const one=await state();
    await play('pancake');await heat();const id=(await state()).workshops.stove[1].id;
    await click('cancel-'+id);
    s=await state();assert.deepEqual(s.inventory,one.inventory);assert.deepEqual(s.workshops,one.workshops);
    assert.equal((await page.evaluate(id=>Farm.cancelJob(id),id)).ok,false);await compare(s);
    check('控火失手三次完整保留食材，再次成功，取消第二张饼退回面粉与鸡蛋');
    await page.evaluate(()=>localStorage.setItem(Farm.key,'{'));
    await open();await click('retry');await click('discard');await click('keep');
    assert.equal(await raw(),'{');
    await click('discard');await click('erase');await open();assert.equal(await state(),null);
    await open('0.2');assert.equal(await raw(),original);
    check('坏档不覆盖，清档后不复活旧档且 0.2 仍能读取');
    assert.deepEqual(report.errors,[]);report.pass=true;
  }catch(e){
    report.errors.push(e.message);await shot('failure');throw e;
  }finally{
    if(out)fs.writeFileSync(path.join(out,'errors.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

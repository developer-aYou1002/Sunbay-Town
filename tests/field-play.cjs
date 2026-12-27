// WORK-034 至 WORK-038 补玩回归。经真实界面操作，单独控制经营时钟以复现临界松手。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const target=require('./target.cjs');
const [engine='chromium',out]=process.argv.slice(2);
const run={engine,pass:false,steps:[],errors:[]};
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
  const b=await require('playwright-core')[engine].launch();
  const page=await b.newPage({offline:true,isMobile:true,hasTouch:true,viewport:{width:844,height:390}});
  run.version=b.version();
  page.on('pageerror',e=>run.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))run.errors.push(r.url());});
  page.setDefaultTimeout(8000);
  await page.addInitScript(()=>{
    window.gameTime=Date.now();
    Date.now=()=>gameTime;
    const text=CanvasRenderingContext2D.prototype.fillText;
    window.numbers=[];
    CanvasRenderingContext2D.prototype.fillText=function(s,...args){
      if(this.canvas.id==='world' && /^\+\d+$/.test(s))numbers.push(s);
      return text.call(this,s,...args);
    };
  });
  const advance=ms=>page.evaluate(ms=>window.gameTime+=ms,ms);
  const check=msg=>{run.steps.push(msg);console.log(msg);};
  const save=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const camera=()=>page.evaluate(()=>Qingwan.camera());
  const tap=async(...ids)=>{for(const id of ids)await page.locator('#'+id).tap();};
  const at=point=>page.evaluate(t=>typeof t==='number'?Qingwan.center(t):typeof t==='string'?Qingwan.site(t):Qingwan.screen(t),point);
  const press=async point=>{const p=await at(point);await page.touchscreen.tap(p.x,p.y);};
  const drag=async(points,release=true)=>{
    for(const [i,point] of points.entries()){
      const p=await at(point);
      await page.mouse.move(p.x,p.y,{steps:i?3:1});
      if(!i)await page.mouse.down();
    }
    if(release)await page.mouse.up();
  };
  const shot=async name=>{if(out)await page.screenshot({path:path.join(out,name+'.png')});};
  try{
    await page.goto(pathToFileURL(target.entry('main')).href);
    await tap('newFarm','girl','start');await require('./legacy-yard.cjs').resume(page);
    await drag([0,3,7,4,8,11]);
    assert.equal(JSON.parse(await save()).plots.filter(Boolean).length,12);
    await page.waitForFunction(()=>document.querySelector('#hint').textContent.includes('10 秒'));
    await advance(9000);
    await page.waitForFunction(()=>document.querySelector('#hint').textContent.includes('1 秒'));
    const before=await save();
    await drag([0,3]);
    assert.match(await page.locator('#toast').textContent(),/还没成熟/);
    assert.equal(await save(),before);
    await tap('order');
    assert.match(await page.locator('.requirement').textContent(),/田里 12 · 收获即可/);
    await tap('close');
    check('满田倒计时、提前滑收不浇水不扣货、订单提示田里已种够');
    await drag([0,3,7,4,8,11],false);
    await advance(1000);
    await page.waitForFunction(()=>Qingwan.preview()?.length===12);
    assert.equal(await save(),before);
    await page.mouse.up();
    await page.waitForFunction(()=>numbers.includes('+12'));
    assert.ok(!await page.evaluate(()=>numbers.includes('+1')));
    assert.equal(JSON.parse(await save()).inventory.wheat,12);
    await shot('harvest');
    check('提前一秒开始滑动，按住至成熟，松手一次入库 12 份，只绘制一组数量');
    await tap('order','deliver','expand','buy','order','replace','offer-basket');
    assert.match(await page.locator('#swapNote').textContent(),/金币 \+21，经验 不变/);
    await tap('offer-timber');
    assert.match(await page.locator('#swapNote').textContent(),/金币 −8，经验 −2/);
    await tap('keepOrder','need-carrot');await press(0);await tap('order');
    assert.match(await page.locator('#content').textContent(),/田里 1 · 再种 1 格/);
    check('核对两张换单的正负差额，胡萝卜只提示尚未种的数量');
    await tap('close','warehouse','sell-wheat','sellExtra','confirmSale','close','seed-wheat');
    await drag([1,2]);await advance(10000);await drag([1,2]);
    await press('mill');await tap('build');
    for(let i=0;i<2;i++){
      await tap('make-feed','startGame');
      for(const wheat of await page.locator('[aria-label="金色麦穗"]').all())await wheat.tap();
      await tap('finishGame');
    }
    const queued=page.locator('[data-queued]');
    assert.equal(await queued.textContent(),'8秒入库');
    await advance(2000);
    await page.waitForFunction(()=>document.querySelector('[data-queued]')?.textContent==='6秒入库');
    await shot('mill');
    await page.locator('.refund').click();
    assert.equal(await queued.count(),0);
    await advance(2000);
    await page.waitForFunction(()=>Farm.state.inventory.feed===1);
    assert.equal(JSON.parse(await save()).inventory.wheat,1);
    check('连续筛麦两次，排队项按实际入库时间倒计时，退料后只结算首项');
    await tap('close','design','design-road');
    const cell=n=>({x:840+56*n,y:844+28*n});
    await press(cell(0));
    const prior=await save();
    const quote=()=>page.locator('#quote').textContent();
    if(engine==='chromium'){
      const client=await page.context().newCDPSession(page);
      const touch=async(type,points)=>client.send('Input.dispatchTouchEvent',{type,touchPoints:points});
      const p=await at(cell(0)),q=await at(cell(3));
      await touch('touchStart',[p]);await touch('touchMove',[q]);
      await page.waitForFunction(()=>document.querySelector('#quote').textContent.startsWith('4 格'));
      await touch('touchStart',[q,p]);await touch('touchEnd',[]);
      assert.match(await quote(),/^1 格/);
      await touch('touchStart',[p]);await touch('touchMove',[q]);await touch('touchCancel',[]);
      assert.match(await quote(),/^1 格/);
      check('连铺时第二指或系统取消只撤回本次拖动，原选区仍在');
    }
    await drag([cell(0),cell(3)],false);
    assert.match(await quote(),/^4 格/);
    const short=await at(cell(1));await page.mouse.move(short.x,short.y);
    assert.match(await quote(),/^2 格/);await page.mouse.up();
    assert.equal(await save(),prior);
    await drag([cell(1),cell(3)]);await tap('undoEdit');
    assert.match(await quote(),/^3 格 · 花 3 · 余 /);
    await shot('road');
    await tap('applyEdit');
    const paid=await save(),view=await camera();
    assert.equal(JSON.parse(paid).coins,JSON.parse(prior).coins-3);
    assert.equal(JSON.parse(paid).layout.tiles.length,3);
    await tap('design','design-pink','visit','cancelEdit');
    assert.deepEqual(await camera(),view);assert.equal(await save(),paid);
    await page.reload();await tap('continueFarm');
    assert.equal(await save(),paid);
    check('连铺可回拖，可撤一格，确认扣三格，取消恢复镜头，重载保留布局');
    assert.deepEqual(run.errors,[]);run.pass=true;
  }catch(e){await shot('failure');throw e;}
  finally{
    if(out)fs.writeFileSync(path.join(out,'play.json'),JSON.stringify(run,null,2)+'\n');
    await b.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

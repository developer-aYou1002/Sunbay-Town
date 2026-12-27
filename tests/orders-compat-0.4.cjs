// WORK-037 · 0.3 → 0.4 或 0.4 → 0.5 同源切换，触控操作。只控制时钟和模拟保存失败，不造库存。
'use strict';
const target = require('./target.cjs');
const {watchDrops,craft}=require('./play-orders.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const root=path.resolve(__dirname,'../可玩版本');
const latest=target.yard(process.env.SUNBAY_VERSION);
const previous=latest?'0.4':'0.3',current=latest?process.env.SUNBAY_VERSION:'0.4';
const out=process.argv[2];
if(out)fs.mkdirSync(out,{recursive:true});

(async()=>{
  const browser=await chromium.launch();
  const viewport={width:667,height:375};
  const page=await browser.newPage({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  await watchDrops(page.context());
  const report={engine:'Chromium '+browser.version(),viewport,clock:'controlled',steps:[],errors:[],pass:false};
  page.setDefaultTimeout(5500);page.setDefaultNavigationTimeout(20000);
  page.on('pageerror',e=>report.errors.push(e.message));
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='http://sunbay.test'||!/^\/(?:main|0\.[345])\/(assets\/)?[\w.-]+\.(html|js|png|webp|css)$/.test(u.pathname)){
      report.errors.push(u.href);return route.abort();
    }
    return route.fulfill({path:target.route(u.pathname,root)});
  });
  await page.addInitScript(()=>{
    Date.now=()=>Number(sessionStorage.getItem('time'))||Date.UTC(2026,11,27);
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){
      if(this===localStorage&&sessionStorage.getItem('block'))throw new DOMException('QuotaExceededError');
      return write.call(this,key,value);
    };
  });
  const open=async(v=current,fresh=false)=>{
    await page.goto('http://sunbay.test/'+v+'/index.html');
    await page.locator('#loading').waitFor({state:'hidden'});
    await page.locator(fresh?'#newFarm':'#continueFarm').tap();
    await page.addStyleTag({content:'#play{padding:0 32px 20px}'});
    await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
  };
  const state=()=>page.evaluate(()=>Farm.state);
  const raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const tap=id=>page.locator('#'+id).tap();
  const advance=ms=>page.evaluate(ms=>sessionStorage.setItem('time',Date.now()+ms),ms);
  const block=b=>page.evaluate(b=>b?sessionStorage.setItem('block','1'):sessionStorage.removeItem('block'),b);
  const check=step=>{console.log(step);report.steps.push(step);};
  const shot=async name=>{if(out)await page.screenshot({path:path.join(out,name+'.png')});};
  const fits=async()=>{
    const clipped=await page.evaluate(()=>Array.from(document.querySelectorAll('#panel,#heading,#panel button')).filter(el=>{
      const a=el.getBoundingClientRect();
      return a.left<32||a.right>innerWidth-32||a.top<0||a.bottom>innerHeight-20;
    }).map(el=>el.id));
    assert.deepEqual(clipped,[]);
  };
  const map=async id=>{
    const p=await page.evaluate(i=>typeof i==='string'?Qingwan.site(i):Qingwan.center(i),id);
    assert.equal(await page.evaluate(({x,y})=>document.elementFromPoint(x,y).id,p),'world');
    await page.touchscreen.tap(p.x,p.y);
  };
  const failWrite=async id=>{
    const before=await state(),disk=await raw();
    await block(true);await tap(id);
    assert.match(await page.locator('#toast').innerText(),/保存失败/);
    assert.deepEqual(await state(),before);assert.equal(await raw(),disk);
    await shot('blocked-'+id);await block(false);
  };
  try{
    await open(previous,true);await tap('girl');await tap('start');
    for(let i=0;i<12;i++)await map(i);
    await advance(10000);
    for(let i=0;i<12;i++)await map(i);
    await tap('order');await tap('deliver');await tap('expand');await tap('buy');
    for(let i=8;i<13;i++)await map(i);
    await map('mill');await tap('build');
    await craft(page,'flour');await craft(page,'flour');await craft(page,'feed');
    const prev=await state(),source=await raw();
    assert.deepEqual([prev.coins,prev.inventory.wheat,prev.workshops.mill.length],[0,1,3]);
    await open();
    if(latest){
      const {layout,...rest}=await state();
      assert.equal(layout.level,2);assert.equal(layout.land,0);
      assert.deepEqual(rest,target.withTown({...prev,version:4}));
    }else assert.deepEqual(await state(),{...prev,version:3,replaced:false,exchanges:0,book:{basic:0,combo:0,craft:0,meal:0,recent:[],honored:false}});
    assert.equal(await raw(),null);
    await advance(6100);await open();
    const once=await state();
    assert.deepEqual(once.order,prev.order);
    assert.deepEqual([once.inventory.flour,once.workshops.mill.length],[1,2]);
    await open();assert.deepEqual(await state(),once);
    check(previous+' 旧档含种植时间、3 份队列和蔬菜单。'+current+' 原样继承，第一份面粉按时仅入库一次');
    await tap('order');await tap('replace');await fits();
    assert.equal(await page.locator('#offer-pancake,#offer-eggs').count(),0);
    await tap('offer-flour');await failWrite('confirmOrder');await tap('confirmOrder');
    const swap=await state();
    assert.deepEqual(swap.order.items,{flour:2});assert.equal(swap.replaced,true);
    await fits();await shot('01-flour');
    await tap('need-flour');await fits();
    assert.equal(await page.locator('#tab-mill').getAttribute('aria-pressed'),'true');
    assert.match(await page.locator('.targeted').textContent(),/面粉/);
    await tap('returnOrder');await advance(6000);
    await page.locator('#deliver').waitFor();
    const ready=await state();
    assert.equal(ready.inventory.flour,2);assert.equal(ready.workshops.mill.length,1);
    await failWrite('deliver');await tap('deliver');
    const sold=await state();
    assert.deepEqual([sold.coins,sold.xp,sold.inventory.flour,sold.completed,sold.replaced],[22,18,0,2,false]);
    assert.deepEqual(sold.order.items,{tomato:2});
    const old=await page.evaluate(()=>[Farm.replace(2,'timber').ok,Farm.deliver(2).ok,Farm.deliver(3).ok]);
    assert.deepEqual(old,[false,false,false]);assert.deepEqual(await state(),sold);
    check('只建磨坊时可换面粉单，换单与交单遭写入失败均整体回滚。面粉到齐后结算 22 金币，过期请求无效');
    await advance(4000);await open();
    for(let i=8;i<13;i++)await map(i);
    await tap('warehouse');await tap('sell-wheat');await tap('sellOne');await tap('close');
    await tap('order');await tap('need-tomato');
    assert.equal(await page.locator('#seed-tomato').getAttribute('aria-pressed'),'true');
    await map(0);await map(1);await map('coop');await tap('build');await tap('close');
    await tap('order');await fits();await shot('02-tomato');
    assert.match(await page.locator('.requirement').textContent(),/田里 2/);
    await tap('replace');await fits();
    assert.equal(await page.locator('#offer-pancake').count(),0);
    assert.equal(await page.locator('#offer-eggs').count(),1);
    await tap('keepOrder');await tap('close');await advance(60000);
    await map(0);await map(1);await tap('order');await tap('deliver');
    const market=await state();
    assert.deepEqual([market.coins,market.xp,market.completed],[36,21,3]);
    assert.deepEqual(market.order.items,{flour:1,egg:1});
    check('番茄委托自动选种，在田数量不抵库存。补建鸡舍不改手上订单，摊主收两颗番茄支付 32 金币');
    await tap('order');await fits();await shot('03-carpenter');
    await tap('need-egg');await tap('source-egg');
    await craft(page,'feed');await tap('returnOrder');await advance(4000);
    await tap('need-flour');await craft(page,'flour');await tap('returnOrder');await advance(6000);
    await page.waitForFunction(()=>Farm.state.inventory.flour===1);
    assert.equal(await page.locator('#deliver').count(),0);
    const partial=await state();
    assert.equal((await page.evaluate(()=>Farm.deliver(Farm.state.order.id))).ok,false);
    assert.deepEqual(await state(),partial);await shot('04-partial');
    await tap('need-egg');await tap('make-egg');await tap('startGame');await tap('pauseGame');await tap('leaveGame');
    assert.deepEqual(await state(),partial);
    report.catch=await craft(page,'egg',shot);await tap('returnOrder');
    assert.equal((await state()).inventory.egg,3);
    check('从订单进入接蛋，暂停后退出未扣料也未得蛋。触屏重玩满 30 秒，获三枚鸡蛋');
    await tap('deliver');await open();
    const end=await state();
    assert.deepEqual([end.coins,end.xp,end.completed,end.inventory.flour,end.inventory.egg],[56,29,4,0,2]);
    assert.equal(end.order.client,'摊主');
    await tap('order');await tap('replace');await fits();await tap('offer-timber');await shot('05-options');
    // 在重开旧版之前比较原文。旧版自己重开后也会正常结算旧队列。
    assert.equal(await page.evaluate(()=>localStorage.getItem(Farm.previousKey)),source);
    await open(previous);
    assert.deepEqual(await state(),{...prev,workshops:{...prev.workshops,mill:[]},
      inventory:{...prev.inventory,flour:2,feed:1}});
    await open();assert.deepEqual(await state(),end);
    check('木匠两种材料分别直达鸡舍和磨坊，缺蛋时保留面粉。两项到齐只发 20 金币，'+previous+' 原文未改，'+current+' 独立续存');
    // 只在本脚本的隔离浏览器中清除新版，复测种子钱花光、仓库全空的开局。
    await tap('settings');await tap('again');await tap('erase');await tap('start');await require('./legacy-yard.cjs').resume(page);
    await tap('seed-tomato');for(let i=0;i<5;i++)await map(i);
    const empty=await state();assert.equal(empty.coins,0);
    assert.deepEqual(Object.values(empty.inventory),Array(current==='main'?9:7).fill(0));
    await tap('seed-carrot');await map(5);assert.deepEqual(await state(),empty);
    await tap('order');await tap('need-wheat');await map(5);await map(6);await advance(10000);
    await map(5);await map(6);await tap('warehouse');await tap('sell-wheat');await tap('sellAll');
    await tap('confirmSale');await tap('close');assert.equal((await state()).coins,4);
    await tap('seed-carrot');await map(5);await open();
    assert.equal((await state()).coins,2);assert.equal((await state()).plots[5].crop,'carrot');
    await shot('08-recovered');
    check('零金币、空仓库时付费播种被拒。免费种两格麦，卖出得 4 金币，再种胡萝卜余 2，刷新一致');
    // 首单的备货同样受保护。场上还有 1 格胡萝卜与 5 格番茄。
    await tap('seed-wheat');
    for(let i=6;i<12;i++)await map(i);
    await advance(10000);
    for(let i=6;i<12;i++)await map(i);
    await tap('warehouse');await fits();await shot('09-stock');
    assert.match(await page.locator('.reserved').textContent(),/订单 × 4/);
    await tap('sell-wheat');await fits();await shot('10-extra');
    assert.match(await page.locator('#sellExtra').textContent(),/多余 2 份/);
    await failWrite('sellExtra');await tap('sellExtra');
    assert.deepEqual([(await state()).coins,(await state()).inventory.wheat],[6,4]);
    await tap('sell-wheat');assert.equal(await page.locator('#sellExtra').count(),0);
    const protectedSale=await raw();
    await tap('sellOne');await fits();await shot('11-protect');
    assert.match(await page.locator('#content').textContent(),/还差 1 份小麦/);
    await tap('cancelSale');assert.equal(await raw(),protectedSale);
    await tap('sellAll');await failWrite('confirmSale');await tap('cancelSale');
    await open();assert.equal(await raw(),protectedSale);
    await tap('order');await tap('deliver');
    assert.equal((await state()).coins,36);
    assert.match(await page.locator('#toast').textContent(),/木匠.*热馒头/);
    await shot('12-thanks');
    check('首单有 6 麦留 4 卖 2，写入失败不扣货，误售一份与全部均可取消，重载后首单仍可交');
    assert.deepEqual(report.errors,[]);report.pass=true;
  }catch(e){await shot('failure');report.errors.push(e.message);throw e;}
  finally{
    if(out)fs.writeFileSync(path.join(out,'compat.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

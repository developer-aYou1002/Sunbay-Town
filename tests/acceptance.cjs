/**
 * 首单与扩田回归。运行 node tests/acceptance.cjs [0.1、0.2、0.3、0.4、0.5 或 main] [截图和结果目录]
 * 使用 Playwright 自带的无头 Chromium。无需 HTTP 服务器、已登录账号或已有存档。
 * 读游戏状态仅用于断言，除故意重放交单请求外，所有操作均通过屏幕控件和指针完成。
 */
'use strict';
const target = require('./target.cjs');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { performance } = require('node:perf_hooks');
const { setTimeout: sleep } = require('node:timers/promises');

const pw = require('playwright');
const root = path.resolve(__dirname, '..');
const version = process.argv[2] || '0.1';
assert.ok(['0.1','0.2','0.3','0.4','0.5','main'].includes(version));
const output = process.argv[3] || __dirname;
fs.mkdirSync(output, {recursive:true});
const entry = path.relative(root, target.entry(version));
const url = pathToFileURL(path.join(root, entry)).href;
const profiles = [
  {hero: 'boy', width: 1440, height: 810, touch: false, dpr: 1},
  {hero: 'girl', width: 844, height: 390, touch: true, dpr: 2},
];
const initial=version==="main"?3:12;
const slots = initial===3?[0,1,2]: [0, 1, 2, 3];
const empty = {...(version==='main'?{cosmos:0,fish:0}:{}),wheat: 0, carrot: 0, tomato: 0, ...(version>='0.3' ? {feed: 0, flour: 0, egg: 0, pancake: 0} : {})};
function clipError(error) { return String(error.stack || error).replaceAll(root, '.'); }
function compact(s) {
  return {
    hero: s.hero, plots: s.plots.length, coins: s.coins, level: s.level,
    xp: s.xp, completed: s.completed, inventory: s.inventory,
    growing: s.plots.flatMap((tile,i)=>tile ? [{i,crop:tile.crop,plantedAt:tile.plantedAt}] : []),
  };
}

async function run(browser, config) {
  const { hero, width, height, touch, dpr } = config;
  const report = { ...config, pass: false, events: [], screenshots: [], jsErrors: [], externalRequests: [] };
  const t0 = performance.now();
  const elapsed = () => Math.round(performance.now() - t0);
  const record = (action, value = {}) => {
    report.events.push({ms: elapsed(), action, ...value});
    console.log('[' + hero + ' ' + elapsed() + ' ms] ' + action);
  };
  const context = await browser.newContext({
    viewport:{width,height}, deviceScaleFactor:dpr, isMobile:touch, hasTouch:touch,
    offline:true, locale:'zh-CN', timezoneId:'Asia/Shanghai',
  });
  context.setDefaultTimeout(6000);
  context.on('request', r => {
    if (/^https?:/.test(r.url())) report.externalRequests.push(r.url());
  });
  let page, cdp;
  async function open() {
    page = await context.newPage();
    page.on('pageerror', e=>report.jsErrors.push(clipError(e)));
    page.on('console', msg=>{
      if(msg.type()==='error') report.jsErrors.push(msg.text());
    });
    if(touch) cdp = await context.newCDPSession(page);
    await page.goto(url);
    assert.deepEqual(await page.evaluate(()=>[innerWidth, innerHeight, navigator.onLine]), [width,height,false]);
  }
  const inspect = () => page.evaluate(()=>window.Farm.state);
  const press = selector => touch ? page.locator(selector).tap() : page.locator(selector).click();
  const waitForGame = () => page.waitForFunction(()=>window.Farm?.state && window.Qingwan?.center && document.querySelector('#world')?.clientWidth > 0);
  const screenshot = async (name) => {
    // 两帧留给 Canvas、文字及 DOM 重绘，保留游戏原有动画和真实计时。
    await page.evaluate(() => document.fonts.ready.then(() => new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done())))));
    const file = hero + '-' + name + '.png';
    await page.screenshot({path:path.join(output,file)});
    report.screenshots.push(file);
  };
  const positions = n => page.evaluate(count=>Array.from({length:count},(_,i)=>{
    const {x,y} = window.Qingwan.center(i);
    return {x,y,clear:document.elementFromPoint(x,y)===document.querySelector('#world')};
  }), n);
  async function gesture(indices) {
    const pos = await positions(Math.max(...indices)+1);
    const points = indices.map(i=>pos[i]);
    for(const p of points) assert.ok(p.clear, '有界面挡住了目标地块 ' + JSON.stringify(p));
    const {x,y} = points[0];
    const dispatch = (type, point) => cdp.send('Input.dispatchTouchEvent',{
      type, touchPoints:point ? [{id:0,x:point.x,y:point.y}] : [],
    });
    if(touch) await dispatch('touchStart',{x,y});
    else { await page.mouse.move(x,y); await page.mouse.down(); }
    for(let i=1;i<points.length;i++){
      const a = points[i-1], b = points[i];
      if(touch){
        for(let j=1;j<=5;j++) await dispatch('touchMove',{
          x:a.x+(b.x-a.x)*j/5, y:a.y+(b.y-a.y)*j/5,
        });
      } else await page.mouse.move(b.x,b.y,{steps:5});
    }
    if(touch) await dispatch('touchEnd');
    else await page.mouse.up();
  }
  try {
    await open();
    if(version >= '0.3') await press('#newFarm');
    await page.locator('#boy').waitFor();
    await page.locator('#girl').waitFor();
    await screenshot('01-select');
    const intro = elapsed();
    await press('#' + hero);
    await press('#start');
    await waitForGame();
    await page.locator('#seed-wheat').waitFor();
    let state = await inspect();
    assert.deepEqual(compact(state),{hero,coins:20,plots:initial,level:1,xp:0,completed:0,inventory:empty,growing:[]});
    const order = await page.evaluate(()=>Farm.order(Farm.state));
    assert.equal(order.id,1);
    assert.equal(order.client,'木匠');
    assert.deepEqual(order.items,{wheat:slots.length});
    assert.equal(order.coins,30);
    assert.equal(order.xp,10);
    await sleep(450);
    const pos = await positions(initial);
    assert.equal(new Set(pos.map(p=>[p.x,p.y].join(','))).size,initial);
    assert.ok(pos.every(p=>p.clear), '有初始农田中心被挡住 ' + JSON.stringify(pos));
    record('选角、初始资源、木匠首单和初始田格中心可点', {state:compact(state),order,pos});
    await screenshot('02-home');
    await press('#seed-wheat');
    await gesture(slots);
    await page.waitForFunction(()=>Farm.state.plots.filter(Boolean).length > 0);
    state = await inspect();
    const planted = compact(state).growing;
    assert.deepEqual(planted.map(p=>p.i),slots);
    assert.ok(planted.every(p=>p.crop==='wheat'));
    assert.equal(state.coins,20);
    assert.deepEqual(state.inventory,empty);
    const plantedAt = Math.max(...planted.map(p=>p.plantedAt));
    assert.ok(Math.abs(Date.now()-plantedAt)<3000, '播种时间接近真实时钟');
    record('拖动播种，免费小麦', {state:compact(state)});
    await screenshot('03-growing');
    await sleep(Math.max(0,plantedAt+10100-Date.now()));
    await page.waitForFunction(()=>Farm.state.plots.filter(Boolean).every(p=>Farm.remaining(p)===0));
    record('小麦自然成熟', {waitMs:Date.now()-plantedAt});
    await sleep(320);
    await screenshot('04-ripe');
    await gesture([...slots].reverse());
    await page.waitForFunction(()=>Farm.state.inventory.wheat>0);
    state = await inspect();
    assert.equal(state.inventory.wheat,slots.length);
    assert.equal(state.plots.filter(Boolean).length,0);
    record('逆向滑收，每格 1 份', {state:compact(state)});
    await press('#order');
    await page.locator('#deliver').waitFor();
    await sleep(280);
    await screenshot('05-deliver');
    await press('#deliver');
    await page.waitForFunction(()=>Farm.state.completed===1);
    state = await inspect();
    assert.deepEqual(compact(state),{hero,coins:50,plots:initial,level:2,xp:10,completed:1,inventory:empty,growing:[]});
    const replay = await page.evaluate(()=>Farm.deliver(1));
    assert.equal(replay.ok,false);
    assert.deepEqual(await inspect(),state);
    record('首单 +30 金币、+10 经验，重复提交同一单号无变化', {state:compact(state),replayError:replay.error});
    await press('#expand');
    await page.locator('#buy').waitFor();
    await sleep(280);
    await screenshot('06-expand');
    await press('#buy');
    await page.waitForFunction(n=>Farm.state.plots.length===n,initial+1);
    report.firstRunMs = elapsed()-intro;
    const expanded = await inspect();
    assert.deepEqual(compact(expanded),{hero,coins:initial===3?40:10,plots:initial+1,level:2,xp:10,completed:1,inventory:empty,growing:[]});
    const next = await page.evaluate(()=>Farm.order(Farm.state));
    assert.equal(next.id,2);
    assert.equal(await page.evaluate(()=>Farm.expandCost(Farm.state)),initial===3?15:50);
    record('支付金币扩建并解锁新订单', {state:compact(expanded),next,firstRunMs:report.firstRunMs});
    await sleep(550);
    await screenshot('07-expanded');
    await page.reload();
    if(version >= '0.3') await press('#continueFarm');
    await waitForGame();
    assert.deepEqual(await inspect(),expanded);
    await sleep(400);
    assert.ok((await positions(initial+1)).every(p=>p.clear),'重载后全部田格中心路径可达');
    record('重载后角色、地块、资源、订单等状态逐项一致');
    await screenshot('08-reload');
    await press('#seed-wheat');
    await gesture([initial]);
    await page.waitForFunction(initial=>Farm.state.plots[initial]?.crop==='wheat',initial);
    const before = await inspect();
    const closeAt = Date.now();
    await page.close();
    const wakeAfter = before.plots[initial].plantedAt + 10300;
    await sleep(Math.max(0,wakeAfter-Date.now()));
    const closedMs = Date.now()-closeAt;
    await open();
    if(version >= '0.3') await press('#continueFarm');
    await waitForGame();
    assert.deepEqual(await inspect(),before);
    assert.equal(await page.evaluate(initial=>Farm.remaining(Farm.state.plots[initial]),initial),0);
    await sleep(340);
    await screenshot('09-offline');
    await gesture([initial]);
    await page.waitForFunction(()=>Farm.state.inventory.wheat===1);
    state = await inspect();
    assert.equal(state.plots[initial],null);
    assert.equal(state.coins,initial===3?40:10);
    record('新田播种，关闭标签页，离线成熟后重开并收获', {closedMs,state:compact(state)});
    assert.deepEqual(report.jsErrors,[]);
    assert.deepEqual(report.externalRequests,[]);
    report.pass = true;
  } catch (error) {
    report.failure = clipError(error);
    console.error(hero, report.failure);
    if (page && !page.isClosed()) {
      await screenshot('failed').catch(()=>{});
      report.failureState = await inspect().catch(()=>null);
    }
  } finally {
    report.durationMs = elapsed();
    await context.close();
  }
  return report;
}
(async()=>{
  if(!fs.existsSync(path.join(root,entry))) throw new Error('游戏入口尚未生成');
  const browser = await pw.chromium.launch({headless:true});
  try {
    const summary = {startedAtUTC:new Date().toISOString(), entry, browser:'Chromium '+browser.version(),
      protocol:'file://', network:'offline', clock:'real', emulation:'Playwright + CDP touch',
      runs:await Promise.all(profiles.map(c=>run(browser,c)))};
    summary.pass = summary.runs.every(r=>r.pass);
    const file = summary.pass ? 'results.json' : 'failed.json';
    fs.writeFileSync(path.join(output,file),JSON.stringify(summary,null,2)+'\n');
    console.log(summary.pass?'PASS':'FAIL', file,summary.runs.map(r=>[r.hero,r.firstRunMs,r.pass]));
    if(!summary.pass) process.exitCode = 1;
  } finally {
    await browser.close();
  }
})().catch(e=>{console.error(clipError(e));process.exitCode=1;});

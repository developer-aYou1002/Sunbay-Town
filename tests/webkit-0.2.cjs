// node tests/webkit-0.2.cjs [截图和结果目录]
const target = require('./target.cjs');
const path = require('node:path');
const output = process.argv[2] || __dirname;
const {webkit} = require('playwright-core');
const {pathToFileURL} = require('node:url');
const assert = require('node:assert/strict');
const version=process.env.SUNBAY_VERSION||'0.2';
assert.ok(['0.2','0.3','0.4','0.5','main'].includes(version));
const fs = require('node:fs/promises');
const {setTimeout:sleep} = require('node:timers/promises');

(async()=>{
  await fs.mkdir(output,{recursive:true});
  const browser = await webkit.launch();
  const page = await browser.newPage({viewport:{width:852,height:393},isMobile:true,hasTouch:true,deviceScaleFactor:2});
  page.setDefaultTimeout(6000);
  const report = {pass:false,engine:'WebKit '+browser.version(),viewport:page.viewportSize(),input:'Playwright touch',url:'file:',atUTC:new Date().toISOString(),errors:[]};
  page.on('pageerror',err=>report.errors.push(err.message));
  const read = ()=>page.evaluate(()=>Farm.state);
  const button = id=>page.locator('#'+id).tap();
  async function field(i){
    const {x,y}=await page.evaluate(i=>Qingwan.center(i),i);
    await page.touchscreen.tap(x,y);
  }
  async function reload(prev){
    await page.reload();
    if(version>='0.3')await button('continueFarm');
    await page.locator('#seed-wheat').waitFor();
    assert.deepEqual(await read(),prev);
  }
  try {
    await page.goto(pathToFileURL(target.entry(version)).href);
    if(version>='0.3')await button('newFarm');
    await page.locator('#girl').waitFor();
    const start=Date.now();
    await button('girl'); await button('start'); await button('seed-wheat');
    const fresh=version==="main", cells=fresh?[0,1,2]:[0,3,8,11];
    const s=await read();
    assert.deepEqual([s.hero,s.coins,s.plots.length],['girl',20,fresh?3:12]);
    for(const i of cells) await field(i);
    const planted=await read();
    assert.equal(planted.plots.filter(Boolean).length,cells.length);
    await reload(planted);
    report.growingReloadPassed=true;
    await sleep(Math.max(0,planted.plots[cells.at(-1)].plantedAt+10400-Date.now()));
    report.waitFromLastSeedMs=Date.now()-planted.plots[cells.at(-1)].plantedAt;
    await page.screenshot({path:output+'/ripe.png'});
    for(const i of cells) await field(i);
    report.harvest=(await read()).inventory;
    assert.equal(report.harvest.wheat,cells.length);
    await button('order'); await button('deliver');
    const a=await read();
    assert.deepEqual([a.coins,a.level,a.xp,a.completed],[50,2,10,1]);
    await button('expand'); await button('buy');
    report.firstRunMs=Date.now()-start;
    const b=await read();
    assert.deepEqual([b.coins,b.plots.length,b.order.id],fresh?[40,4,2]:[10,13,2]);
    await reload(b);
    report.expandedReloadPassed=true;
    report.finalState=await read();
    await sleep(500);
    await page.screenshot({path:output+'/reloaded.png'});
    assert.deepEqual(report.errors,[]);
    report.pass=true;
  } catch(err) {
    report.error=err.message;
    await page.screenshot({path:output+'/failure.png'});
    process.exitCode=1;
  } finally {
    await browser.close();
    await fs.writeFile(output+'/webkit-'+version+'.json',JSON.stringify(report,null,2)+'\n');
    console.log(report);
  }
})().catch(err=>{console.error(err);process.exitCode=1});

// WORK-045 · node tests/endurance.cjs chromium|webkit 结果目录 [轮数]
// 从通车测试进度出发，使用浏览器断网触控。全程按真实时钟种收，默认约十分钟。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const {entry}=require('./target.cjs');
const [engine,out,n='60']=process.argv.slice(2);
const rounds=Number(n);
assert.ok(out&&['chromium','webkit'].includes(engine)&&Number.isSafeInteger(rounds)&&rounds>0);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true});
  page.setDefaultTimeout(10000);
  const report={engine,version:browser.version(),clock:'real',offline:true,errors:[],rounds:[],pass:false};
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push(r.url());});
  const tap=async(...ids)=>{for(const id of ids)await page.locator('#'+id).tap();};
  const map=async k=>{
    const q=await page.evaluate(k=>typeof k==='number'?Qingwan.center(k):Qingwan.site(k),k);
    await page.touchscreen.tap(q.x,q.y);
  };
  const state=()=>page.evaluate(()=>Farm.state);
  const disk=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Farm.key)));
  const write=()=>fs.writeFileSync(path.join(out,'endurance.json'),JSON.stringify(report,null,2)+'\n');
  const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
  try{
    await page.goto(pathToFileURL(entry('main')).href);await tap('newFarm','girl','start');
    // 只在开局构造一份带原订单与定制布局的独立测试输入，运行报告不含玩家存档。
    const start=await state();
    Object.assign(start,{coins:19,completed:1,xp:10,level:2,baked:true,outfit:'sport',
      workshops:{mill:[],stove:[],coop:[]},unlocks:{orders:true,expansion:true},
      order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5},
      town:{bridge:true,vendor:true,baker:true,fountain:true,sown:2,bought:2},
      street:{stage:6,readyAt:0,trays:2,supplied:1,trips:1,shipments:2}});
    start.plots.push(null);start.inventory.wheat=12;start.layout.level=2;
    start.life.friends.carpenter.points=1;start.book.recent=['first'];
    await page.evaluate(s=>localStorage.setItem(Farm.key,JSON.stringify(s)),start);
    await page.reload();await tap('continueFarm');await page.locator('#tray').waitFor();
    assert.deepEqual(await state(),start);await shot('start');
    const begin=Date.now();
    for(let i=1;i<=rounds;i++){
      await map(0);await map('bridge');await tap('street');await map('nursery');await tap('streetGo');
      if(i%10===0){
        await shot('street-'+i);
        const before=await state();
        await page.reload();await page.locator('#titleMenu').waitFor();
        assert.equal(await state(),null);assert.deepEqual(await disk(),before);
        await tap('continueFarm');assert.deepEqual(await state(),before);
        await map('bridge');await tap('street');
      }
      await map('nursery');await page.locator('#streetGo:enabled').waitFor({timeout:15000});
      await tap('streetGo');await map('depot');await tap('route-grain','streetGo','street','returnYard');
      const progress=await state();
      await page.waitForTimeout(Math.max(0,progress.plots[0].plantedAt+10100-Date.now()));
      await map(0);
      const expected=structuredClone(start);
      expected.inventory.wheat+=i;expected.coins+=22*i;
      expected.street.shipments+=i;expected.street.trays+=i;
      assert.deepEqual(await state(),expected);assert.deepEqual(await disk(),expected);
      report.rounds.push({i,elapsed:Date.now()-begin,coins:expected.coins,wheat:expected.inventory.wheat,
        trays:expected.street.trays,period:await page.locator('#weather').innerText()});
      write();
    }
    const last=await state();
    await tap('settings','goTitle','continueFarm');await shot('end');
    assert.deepEqual(await state(),last);assert.deepEqual(report.errors,[]);report.pass=true;
  }finally{
    if(!report.pass)await shot('error').catch(()=>{});
    write();await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

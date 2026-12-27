// WORK-042 · 隔离的 v7 自定义庭院进度。通过触控和地图走完站前街，真实时间离线收麦。
'use strict';
const {entry}=require('./target.cjs');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine='chromium',out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const viewport=engine==='chromium'?{width:667,height:375}:{width:1024,height:768};
  const p=await browser.newPage({viewport,offline:true,isMobile:true,hasTouch:true,deviceScaleFactor:1.5});
  p.setDefaultTimeout(10000);
  const report={engine,version:browser.version(),viewport,steps:[],errors:[],pass:false};
  const step=msg=>{console.log(msg);report.steps.push(msg);};
  p.on('pageerror',e=>report.errors.push(e.message));
  p.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push(r.url());});
  const state=()=>p.evaluate(()=>Farm.state);
  const raw=()=>p.evaluate(()=>localStorage.getItem(Farm.key));
  const tap=async(...ids)=>{for(const id of ids)await p.locator('#'+id).tap();};
  async function map(id){
    const pt=await p.evaluate(k=>Qingwan.site(k),id);
    assert.equal(await p.evaluate(q=>document.elementFromPoint(q.x,q.y)?.id,pt),'world',id);
    await p.touchscreen.tap(pt.x,pt.y);
  }
  async function shot(name){
    await p.screenshot({path:path.join(out,name+'.png')});
    const bad=await p.evaluate(()=>[...document.querySelectorAll('#panel,#heading,#panel button,#hud button')].filter(e=>{
      const r=e.getBoundingClientRect();
      return r.width&&(r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||e.scrollWidth>e.clientWidth+2&&e.tagName==='BUTTON');
    }).map(e=>e.id));
    assert.deepEqual(bad,[],name);
  }
  async function reload(){
    await p.reload();await p.locator('#titleMenu').waitFor();assert.equal(await state(),null);
    await tap('continueFarm');await p.locator('#hud').waitFor();
    await map('bridge');await tap('street');
  }
  async function confirm(id,fail=false){
    const before=await raw(),old=await state(),stamp=await p.evaluate(()=>Farm.receipt(Farm.state));
    if(fail){
      await p.evaluate(()=>window.deny=true);await tap('streetGo');
      assert.match(await p.locator('#toast').innerText(),/保存失败/);
      assert.equal(await raw(),before);assert.deepEqual(await state(),old);
      await p.evaluate(()=>window.deny=false);
    }
    const q=await p.locator('#streetGo').boundingBox();
    await tap('streetGo');await p.touchscreen.tap(q.x+q.width/2,q.y+q.height/2);
    const after=await raw();
    assert.notEqual(after,before,id);
    // 同一张凭单重放只能失败。第二次真实点按若打开地图详情，关闭它再继续。
    assert.equal(await p.evaluate(([k,r])=>Farm.operate(k,r).ok,[id,stamp]),false);
    assert.equal(await raw(),after);
    if(await p.locator('#close').isVisible())await tap('close');
  }
  try{
    await p.addInitScript(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(...args){
        if(window.deny&&this===localStorage)throw Error('quota');
        return write.apply(this,args);
      };
    });
    await p.goto(pathToFileURL(entry('main')).href);await tap('newFarm','start');
    await p.evaluate(()=>{
      const s=JSON.parse(JSON.stringify(Farm.state));
      Object.assign(s,{version:7,coins:80,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],stove:[],coop:[]},
        unlocks:{orders:true,expansion:true},order:{id:3,client:'面点师',items:{pancake:1},coins:30,xp:10},exchanges:1,replaced:true});
      s.layout=Homestead.initial(true);s.plots=Array(13).fill(null);s.layout.sites.stove={x:740,y:960};s.layout.sites.mill={x:1360,y:960};
      s.town={bridge:true,vendor:true,baker:true,fountain:true,sown:3,bought:3};
      s.plots[0]={crop:'cosmos',plantedAt:Date.now()};
      Object.assign(s.inventory,{fish:2,pancake:1,wheat:6,cosmos:1});
      localStorage.setItem(Farm.key,JSON.stringify(s));
    });
    const original=await raw();await reload();const start=await state();
    assert.equal(start.version,9);assert.equal(await raw(),original);
    await map('solar');await tap('streetBack','streetBook');await shot('plans');
    await tap('plan-nursery','streetBack');assert.equal(await raw(),original);
    await map('nursery');await confirm('nursery',true);await map('nursery');await confirm('sow');
    await map('nursery');assert.ok(await p.locator('#streetGo').isDisabled());await tap('streetBack');
    for(const id of ['cafe','coach']){await map(id);await confirm(id);}
    await map('coach');await confirm('welcome',true);
    await map('coach');assert.equal(await p.locator('#streetGo').innerText(),'回院收花');await shot('flowers');
    await tap('streetBack');await map('depot');await confirm('depot');
    step('v7 现代庭院、搬迁工坊、在手饼单，取消和施工写失败不变。温室育苗、客运迎客、货栈开门');
    await map('depot');await tap('route-snack');await shot('reserve');
    assert.match(await p.locator('#content').innerText(),/备货/);
    const before=await raw();await tap('streetBack','route-grain');assert.equal(await raw(),before);
    await confirm('grain',true);await map('tram');await confirm('tram',true);
    await p.waitForTimeout(4600);await shot('rail');
    await map('depot');await shot('freight');await tap('route-fresh');await confirm('fresh');
    assert.equal((await state()).inventory.fish,0);
    await map('solar');await confirm('solar');const saved=await state();
    assert.equal(saved.coins,80-54+14+16+24);assert.equal(saved.street.shipments,2);
    step('保留备货、公路小麦 +16、开通轻轨、鲫鱼 +24、建成电站。逐笔连点和重放无重复货款');
    await reload();assert.deepEqual(await state(),saved);
    await map('nursery');await p.locator('#streetGo:enabled').waitFor({timeout:14000});await confirm('reap',true);
    await map('nursery');await confirm('sow');await reload();
    await map('nursery');await shot('powered');await p.locator('#streetGo:enabled').waitFor();
    await confirm('reap');await map('depot');await tap('route-grain');await confirm('grain');
    await tap('streetBook');await shot('full');await tap('streetBack','returnYard');
    await reload();const end=await state();assert.equal(end.street.trays,2);
    assert.equal(end.coins,saved.coins+22);assert.equal(end.inventory.wheat,6);
    for(const k of ['life','order','book','workshops','layout','town','xp','replaced'])assert.deepEqual(end[k],start[k]);
    assert.equal(await p.evaluate(()=>Farm.prosperity(Farm.state)),13);
    step('跨重载实收两盘，首盘保留旧时间，第二盘六秒。再发小麦 +22，原有布局与旧报价未变');
    report.end={street:end.street,coins:end.coins,wheat:end.inventory.wheat};
    assert.deepEqual(report.errors,[]);report.pass=true;
  }finally{
    if(!report.pass)await p.screenshot({path:path.join(out,'error.png')}).catch(()=>{});
    fs.writeFileSync(path.join(out,'street.json'),JSON.stringify(report,null,2)+'\n');await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

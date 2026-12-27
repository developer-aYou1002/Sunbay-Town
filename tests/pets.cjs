// 修桥前准备好工坊和午餐，其余交易均通过离线触摸界面完成。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const [engine='chromium',out]=process.argv.slice(2);
(async()=>{
 const browser=await require('playwright-core')[engine].launch();
 const page=await browser.newPage({viewport:{width:667,height:375},hasTouch:true,isMobile:true,offline:true});
 fs.mkdirSync(out,{recursive:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(6000);
 const tap=async(...ids)=>{for(const id of ids)await page.locator('#'+id).tap()};
 const map=async id=>{const p=await page.evaluate(id=>Qingwan.site(id),id);await page.touchscreen.tap(p.x,p.y)};
 const state=()=>page.evaluate(()=>Farm.state);
 const snap=async name=>{await page.waitForTimeout(300);await page.screenshot({path:path.join(out,name+'.png')})};
 const resume=async()=>{await page.reload();await tap('continueFarm');await page.locator('#tray').waitFor()};
 try{
  await page.goto(pathToFileURL(require('./target.cjs').entry('main')).href);
  await tap('newFarm','girl','start');await snap('new');
  const flock=await page.evaluate(()=>{
    const actions=new Set();
    for(let l=1;l<=5;l++)for(let t=0;t<30000;t+=53){
      const group=DistrictArt.flock(l,t);
      if(group.length!==Math.min(5,l+1))return 'count';
      for(const {i,x,y,action} of group){
        if(Math.abs(x)>31||y<-31||y>-13||i&&x-group[i-1].x<8)return 'space';
        actions.add(action);
      }
      const far=DistrictArt.flock(l,t,{far:true});
      if(far.some((b,i)=>Math.hypot(b.x-group[i].x,b.y-group[i].y)>1))return 'distance';
    }
    if(DistrictArt.flock(5,123,{night:true}).some(b=>b.action!=='roost'))return 'night';
    if(DistrictArt.flock(5,123,{job:true,night:true}).some(b=>b.action!=='forage'))return 'feed';
    const quiet=t=>JSON.stringify(DistrictArt.flock(5,t,{reduced:true}));
    return quiet(1)===quiet(8201)?[...actions].sort():'quiet';
  });
  assert.deepEqual(flock,['drink','forage']);
  assert.equal(await page.evaluate(()=>Qingwan.site('glass')),null);
  await tap('design','design-glass','laterGlass');
  await page.evaluate(()=>{
    const s=structuredClone(Farm.state);s.plots.push(null);
    Object.assign(s,{coins:8,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
      unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
    s.inventory.wheat=3;s.inventory.pancake=1;localStorage.setItem(Farm.key,JSON.stringify(s));
  });
  await resume();await map('bridge');await tap('repair','skipCart');
  await tap('returnYard','pets','petLater');assert.equal((await state()).pet,undefined);
  await tap('pets','choose-dog');await page.fill('#petName','奶糖');await snap('choose');
  await tap('adoptPet','petFollow','petDone');await resume();await snap('bed');
  assert.equal((await state()).pet.follow,false);assert.equal((await state()).pet.name,'奶糖');
  await tap('pets');assert.equal(await page.locator('#recallPet').count(),0);
  await tap('petFollow','petDone');
  const following=await state();await tap('pets','recallPet');
  assert.deepEqual(await state(),following);assert.equal(following.pet.follow,true);
  await tap('pets','pat','pat','feed','feed');
  assert.equal((await state()).pet.love,3);assert.equal((await state()).inventory.wheat,2);
  for(let i=0;i<2;i++){
    await page.evaluate(()=>{const t=Date.now();Date.now=()=>t+31000});
    await tap('feed','pat');
  }
  await tap('myPet');await snap('wave');await page.waitForTimeout(1500);await snap('love');await tap('petDone');await snap('follow');
  await map('bridge');await page.locator('#returnYard').waitFor();await page.waitForTimeout(1200);
  await snap('walk');await tap('street');await page.waitForTimeout(650);await snap('station');await resume();assert.equal((await state()).pet.love,9);
  if(process.env.PET_TRANSFER){
    await tap('settings','saves');const download=page.waitForEvent('download');await tap('export-current');
    await (await download).saveAs(process.env.PET_TRANSFER);
  }
  assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){await snap('failure');console.error(errors,await page.locator('#content').innerText());throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

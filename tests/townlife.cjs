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
  assert.equal(await page.evaluate(()=>Qingwan.site('glass')),null);
  await tap('design','design-glass','laterGlass');
  await page.evaluate(()=>{
    const s=structuredClone(Farm.state);s.plots.push(null);
    Object.assign(s,{coins:8,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
      unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
    s.inventory.pancake=1;localStorage.setItem(Farm.key,JSON.stringify(s));
  });
  await resume();await map('bridge');await tap('repair','skipCart');await map('stall');await snap('shop');
  await tap('glassPlan');await snap('site');await map('glass');await snap('quote');await tap('laterGlass');
  assert.equal((await state()).coins,38);
  await map('glass');await tap('buildGlass');await map('glass');
  await tap('pot-0','pot-1','pot-2','leaveGlass');
  await page.evaluate(()=>{const now=Date.now();Date.now=()=>now+16000});
  await map('glass');await tap('pot-0','pot-1','pot-2','tieFlowers','bundle-0','sendFlowers','bundle-0','flowersBack','close');
  await snap('square');await map('tailor');await snap('shopfront');
  await tap('fit-breeze','buySuit','leaveShop','leaveShop');
  assert.equal(await page.evaluate(()=>Farm.outfit(Farm.state)),'farmer');
  await map('tailor');await tap('buySuit','buySuit');await snap('closet');await tap('wear');
  await snap('market');await resume();assert.equal((await state()).outfit,'petal');
  assert.equal(await page.evaluate(()=>Farm.diamonds(Farm.state)),0);
  await tap('wardrobe','toTailor','fit-breeze');
  assert.match(await page.locator('#content').innerText(),/再交 6 束花/);
  await snap('estimate');await tap('buySuit');await snap('no-funds');
  await tap('flowersBack','close','returnYard');
  await page.evaluate(()=>{
    const s=structuredClone(Farm.state);delete s.outfit;s.garden.stems=[1,1,1];
    localStorage.setItem(Farm.key,JSON.stringify(s));
  });
  await resume();await tap('festival');await snap('gate');await tap('flowerFair','nextFair','give-0','give-1');await snap('fair');
  await tap('give-2','nextFair','close');await resume();await snap('prize');
  assert.equal((await state()).flowerFair.won,1);
  await tap('festival','flowerFair','nextFair');assert.equal((await state()).flowerFair.round,2);
  await tap('close','pets');await page.fill('#petName','小橘');await tap('adoptPet','petDone');
  await tap('wardrobe','try-petal','wear');await resume();
  const saved=await state();assert.equal(saved.pet.kind,'cat');assert.equal(saved.outfit,'petal');
  await snap('together');
  if(process.env.FAIR_TRANSFER){
    await tap('settings','saves');const download=page.waitForEvent('download');await tap('export-current');
    await (await download).saveAs(process.env.FAIR_TRANSFER);
  }
  assert.deepEqual(errors,[]);console.log('PASS',engine);
 }catch(e){await snap('failure');console.error(errors,await page.locator('#content').innerText());throw e}
 finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

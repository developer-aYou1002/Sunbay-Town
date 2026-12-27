// 以触控验证首饼、批量、鸡舍和早餐摊。精确控制两次输入间的时间。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const [engine='chromium',out]=process.argv.slice(2);
const entry=pathToFileURL(require('./target.cjs').entry('main')).href;
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const ctx=await browser.newContext({hasTouch:true,isMobile:true,viewport:{width:667,height:375},offline:true});
  const page=await ctx.newPage(),errors=[],steps=[];
  page.setDefaultTimeout(5000);
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    let ms=0;
    window.advance=t=>{ms+=t;};
    Date.now=()=>1800000000000+ms;
    performance.now=()=>ms;
    Math.random=()=>.52; // 固定第一枚蛋从中路落下
    const write=Storage.prototype.setItem;
    Storage.prototype.setItem=function(...a){
      if(window.deny)throw new Error('quota');
      return write.apply(this,a);
    };
  });
  const tap=id=>page.locator('#'+id).tap();
  const wait=async n=>{await page.evaluate(t=>advance(t),n);await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))));};
  const state=()=>page.evaluate(()=>Farm.state);
  const check=async label=>{
    const fits=await page.evaluate(()=>{
      if(document.getElementById('shade').hidden)return true;
      const r=document.getElementById('panel').getBoundingClientRect();
      return r.top>=0 && r.bottom<=innerHeight && r.left>=0 && r.right<=innerWidth;
    });
    await page.screenshot({path:path.join(out,label+'.png')});
    assert.ok(fits,label+' 越过屏幕边缘');
    steps.push(label);console.log(label);
  };
  const map=async id=>{
    const p=await page.evaluate(i=>typeof i==='number'?Qingwan.center(i):Qingwan.site(i),id);
    await page.touchscreen.tap(p.x,p.y);
  };
  const grow=async n=>{for(let i=0;i<n;i++)await map(i);await wait(10500);for(let i=0;i<n;i++)await map(i);};
  const pick=async()=>{for(let i=0;i<5;i++)await page.locator('.kernel[aria-label="金色麦穗"]:enabled').first().tap();};
  const refresh=async s=>{
    if(s)await page.evaluate(s=>localStorage.setItem(Farm.key,JSON.stringify(s)),s);
    await page.reload();await page.locator('#titleMenu').waitFor();assert.equal(await state(),null);
    await tap('continueFarm');await page.locator('#tray').waitFor();
  };
  const fail=async id=>{
    const s=await state();
    await page.evaluate(()=>window.deny=true);await tap(id);
    await page.evaluate(()=>window.deny=false);
    assert.deepEqual(await state(),s);assert.match(await page.locator('#toast').innerText(),/保存失败/);
  };
  try{
    await page.goto(entry);await tap('newFarm');await tap('girl');await tap('start');await require('./legacy-yard.cjs').resume(page);
    await grow(4);await tap('order');await tap('deliver');await tap('expand');await tap('buy');
    await grow(2);await map('mill');await tap('build');await page.waitForTimeout(370);await check('01-build');await tap('close');
    await grow(1);await map('mill');await tap('make-feed');await tap('startGame');await pick();
    await tap('finishGame');await tap('close');await wait(4500);
    await page.waitForFunction(()=>Farm.state.inventory.feed===1);
    await check('02-no-wheat');
    assert.match(await page.locator('#hint').innerText(),/6 格免费麦/);
    await map('coop');assert.match(await page.locator('#fund').innerText(),/种/);await tap('fund');
    await grow(12);await tap('warehouse');await tap('sell-wheat');await check('03-amount');
    await tap('half');assert.equal(await page.locator('#quantity').inputValue(),'6');
    await tap('minus');await tap('plus');await fail('sellQty');await tap('sellQty');await tap('close');
    assert.equal((await state()).coins,12);await map('coop');await tap('build');
    await tap('tab-mill');await tap('make-feed');await tap('startGame');await pick();await tap('finishGame');
    await tap('make-flour');await tap('startGame');
    for(let i=1;i<=12;i++){await tap('quarter-'+i%4);if(i===8)await check('04-mill');}
    await tap('finishGame');await wait(11000);await page.waitForFunction(()=>Farm.state.kitchen.milled===3);
    await tap('batch-feed');await tap('switchQty');assert.match(await page.locator('#content').innerText(),/2 份/);
    await tap('switchQty');await tap('startGame');await check('05-timed');await wait(12100);
    await tap('retryGame');await pick();await tap('finishGame');await check('06-queue');
    const jobs=(await state()).workshops.mill;assert.equal(jobs.length,3);
    await tap('cancel-'+jobs[1].id);assert.equal((await state()).inventory.wheat,1);
    await tap('tab-coop');await tap('make-egg');await tap('startGame');
    const r=await page.locator('#catch').boundingBox();
    await page.touchscreen.tap(r.x+r.width/2,r.y+r.height*.87);await wait(1790);await check('07-middle');
    await wait(160);assert.match(await page.locator('#score').innerText(),/得分 1/);
    await wait(310);await check('08-warning');
    const catchRun=async elapsed=>{
      // 固定随机数下每次顺移三栏，以实际触摸依次接住鸡蛋、避开炸弹。
      let at=400;
      for(let i=1;at<28300;i++){
        at+=940-6*i;
        const t=at+1500-i*11-230;
        if(at>=28300)break;
        await wait(t-elapsed);elapsed=t;
        const lane=(2+i*3)%5,bomb=i%4===2||(i>18&&i%7===0&&i%4===0);
        const x=[126,314,500,686,874][bomb?(lane+1)%5:lane];
        await page.touchscreen.tap(r.x+r.width*x/1000,r.y+r.height*.87);
        if(i===13&&!steps.includes('08-gold'))await check('08-gold');
      }
      await wait(30100-elapsed);
    };
    await catchRun(2260);await tap('finishGame');await tap('close');
    assert.ok((await state()).inventory.egg>=1);
    await grow(6);await tap('warehouse');await tap('sell-wheat');await tap('sellAll');
    if(await page.locator('#confirmSale').count())await tap('confirmSale');
    await tap('close');await map('stove');await tap('build');await tap('make-pancake');await tap('startGame');
    for(const t of [570,1225,1218]){await wait(t);await tap('hitHeat');}
    await check('09-perfect');await tap('finishGame');await tap('close');await wait(6100);
    await page.waitForFunction(()=>Farm.state.baked);await page.waitForTimeout(380);await check('10-first');
    assert.equal((await state()).kitchen.perfect,2);
    await refresh();await tap('warehouse');await tap('cookbook');await check('10-recipe');
    assert.match(await page.locator('#content').innerText(),/首份招牌/);await tap('book-stove');
    await tap('close');await tap('warehouse');await tap('sell-pancake');await check('11-price');
    assert.match(await page.locator('#sellOne').innerText(),/24/);await tap('close');
    await map('stove');await tap('breakfast');await check('12-meal');
    await fail('repair');await tap('repair');await tap('skipCart');await tap('returnYard');
    assert.equal((await state()).kitchen.perfect,1);
    await map('coop');await tap('poultry');await check('13-hens');await tap('adopt-amber');
    await tap('backCoop');await tap('close');
    // 后期备货单独注入，喂养、升级、开摊及恢复仍逐步操作。
    const s=await state();s.inventory.pancake=5;s.inventory.tomato=1;s.inventory.carrot=1;
    await refresh(s);await map('coop');
    for(let i=0;i<2;i++){
      await tap('make-egg');await tap('startGame');
      await page.touchscreen.tap(r.x+r.width/2,r.y+r.height*.87);await catchRun(0);await tap('finishGame');
    }
    await tap('poultry');await fail('raiseHouse');await tap('raiseHouse');await check('14-coop');
    await tap('close');await map('stove');await tap('breakfast');
    await fail('sendCake');for(let i=0;i<3;i++)await tap('sendCake');
    await fail('makeStall');await tap('makeStall');await check('15-stall');
    await tap('serve-tomato');
    const held=await state();await tap('serve-carrot');await check('15-reserve');await tap('keepMeal');
    assert.deepEqual(await state(),held);await tap('serve-carrot');await fail('serveAnyway');await tap('serveAnyway');await tap('close');
    const end=await state();assert.equal(end.kitchen.sold,2);assert.equal(end.inventory.pancake,0);
    await refresh();assert.deepEqual(await state(),end);await check('16-resume');
    assert.deepEqual(errors,[]);
    fs.writeFileSync(path.join(out,'kitchen.json'),JSON.stringify({engine,version:browser.version(),steps,errors,pass:true},null,2));
  }catch(e){await page.screenshot({path:path.join(out,'failure.png')});console.error(errors);throw e;}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

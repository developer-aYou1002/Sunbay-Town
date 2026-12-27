// 启动页实测。两个版本共用隔离的浏览器来源，断言进入首页时没有读取、迁移或结算。
'use strict';
const target = require('./target.cjs');
const assert = require('node:assert/strict');
const path=require('node:path'),fs=require('node:fs');
const [engine='chromium',out,dir]=process.argv.slice(2);
const root=path.resolve(dir || path.join(__dirname,'../可玩版本'));
assert.ok(['chromium','webkit'].includes(engine));
if(out)fs.mkdirSync(out,{recursive:true});

async function testVersion(browser,version){
  const viewport=engine==='webkit'?{width:667,height:375}:{width:844,height:390};
  const context=await browser.newContext({viewport,isMobile:true,hasTouch:true,deviceScaleFactor:2});
  const page=await context.newPage();
  const errors=[],steps=[];
  const check=step=>{steps.push(step);console.log(version,step);};
  page.on('pageerror',e=>errors.push(e.message));
  page.setDefaultTimeout(14000);
  await page.route('**/*',route=>{
    const u=new URL(route.request().url());
    if(u.origin!=='http://sunbay.test'||!/^\/(?:main|0\.[345])\/(assets\/)?[\w.-]+\.(html|png|webp|js|css)$/.test(u.pathname)){
      errors.push(u.href);return route.abort();
    }
    return route.fulfill({path:target.route(u.pathname,root)});
  });
  await page.addInitScript(()=>{
    window.slotOps=[];
    for(const method of ['getItem','setItem','removeItem','clear']){
      const original=Storage.prototype[method];
      Storage.prototype[method]=function(...args){
        if(this===localStorage){
          slotOps.push([method,args[0]]);
          if(window.denyRead || (method!=='getItem' && window.denyWrite))throw new DOMException('blocked');
        }
        return original.apply(this,args);
      };
    }
  });
  const tap=id=>page.locator('#'+id).tap();
  const save=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const state=()=>page.evaluate(()=>Farm.state);
  const shot=async name=>{
    if(out)await page.screenshot({path:path.join(out,version+'-'+name+'.png')});
  };
  const home=async()=>{
    await tap('settings');await tap('goTitle');await page.locator('#titleMenu').waitFor();
    assert.equal(await state(),null);
  };
  async function open(){
    await page.goto('http://sunbay.test/'+version+'/index.html');
    await page.locator('#titleMenu').waitFor();
    if(engine==='webkit'){
      await page.addStyleTag({content:'#play{padding:0 32px 20px}'});
      await page.evaluate(()=>window.dispatchEvent(new Event('resize')));
    }
    assert.equal(await state(),null);
    assert.deepEqual(await page.evaluate(()=>slotOps),[]);
    assert.ok(await page.locator('#welcome').isHidden() && await page.locator('#hud').isHidden());
    assert.ok(await page.evaluate(side=>['newFarm','continueFarm'].every(id=>{
      const el=document.getElementById(id),b=el.getBoundingClientRect();
      return b.left>=side&&b.right<=innerWidth-side&&b.top>=0&&b.bottom<=innerHeight-(side?20:0)
        &&document.elementFromPoint(b.x+b.width/2,b.y+b.height/2)===el;
    }),engine==='webkit'?32:0));
  }
  try{
    await open();await shot('01-title');
    await tap('continueFarm');assert.equal(await save(),null);
    assert.match(await page.locator('#titleNote').textContent(),/暂无存档/);
    await shot('02-empty');await tap('newFarm');await tap('girl');await shot('03-choose');
    await tap('backTitle');assert.equal(await save(),null);
    await tap('newFarm');await tap('girl');await tap('start');
    const fresh=await state();
    assert.deepEqual([fresh.coins,fresh.plots.length,fresh.hero],[20,3,'girl']);
    assert.deepEqual(fresh.workshops,{mill:null,coop:null,stove:null});
    check('首页零读写，无档继续有提示，选角可退回，新档没有工坊');
    // 用本版合法队列重现已建工坊且正在离线加工，测量等待选择期间是否发生入库。
    await home();
    const before=await page.evaluate(s=>{
      s.workshops={mill:[{id:1,item:'feed',start:Date.now()-10000}],coop:[],stove:null};s.nextJob=2;
      const text=JSON.stringify(s);localStorage.setItem(Farm.key,text);return text;
    },fresh);
    await open();await page.waitForTimeout(480);
    assert.deepEqual(await page.evaluate(()=>slotOps),[]);
    await tap('newFarm');await tap('boy');await tap('start');await shot('04-confirm');
    await tap('cancelStart');await tap('backTitle');assert.equal(await save(),before);
    assert.equal(await state(),null);
    await tap('continueFarm');const resumed=await state();
    assert.equal(resumed.inventory.feed,1);
    assert.deepEqual(resumed.workshops,{mill:[],coop:[],stove:null});
    await shot('05-resume');await open();await tap('continueFarm');assert.deepEqual(await state(),resumed);
    check('取消重开不改原文，只有点继续后才恢复工坊和结算，重复继续没有重复入库');
    const raw=await save();
    await home();await tap('newFarm');await tap('start');
    await page.evaluate(()=>{window.denyWrite=true;});
    await tap('confirmStart');assert.equal(await save(),raw);assert.equal(await state(),null);
    assert.match(await page.locator('#toast').innerText(),/保存失败/);
    await page.evaluate(()=>{window.denyWrite=false;});
    const changed=await page.evaluate(s=>{
      s.coins++;const t=JSON.stringify(s);localStorage.setItem(Farm.key,t);return t;
    },resumed);
    await tap('confirmStart');assert.equal(await save(),changed);
    assert.match(await page.locator('#toast').innerText(),/其他页面/);
    await tap('cancelStart');await tap('backTitle');
    await tap('newFarm');await tap('boy');await tap('start');await tap('confirmStart');
    const restarted=await state();
    assert.deepEqual(restarted,{...fresh,hero:'boy'});
    await shot('06-restart');
    check('保存失败和其他页面更新均不覆盖，重新确认后从 3 格空田开始');
    await home();await page.evaluate(()=>localStorage.setItem(Farm.key,'{'));
    await open();await tap('continueFarm');await page.locator('#retry').waitFor();
    await tap('goTitle');assert.equal(await save(),'{');
    await tap('newFarm');await tap('start');await tap('close');await tap('backTitle');
    assert.equal(await save(),'{');
    await page.evaluate(()=>{window.denyRead=true;});
    await tap('continueFarm');await tap('goTitle');await tap('newFarm');
    assert.match(await page.locator('#toast').innerText(),/无法读取/);
    await page.evaluate(()=>{window.denyRead=false;});assert.equal(await save(),'{');
    check('坏档和存储不可用均可返回首页，未误删原文');
    if(version>='0.4'){
      const previous=target.yard(version)?'0.4':'0.3';
      const source=await page.evaluate(()=>{
        localStorage.removeItem(Farm.key);
        const p=Farm.previousKey;
        return localStorage.getItem(p);
      });
      assert.equal(source,null);
      await page.goto('http://sunbay.test/'+previous+'/index.html');await tap('newFarm');await tap('girl');await tap('start');
      const old=await page.evaluate(()=>{
        const s=structuredClone(Farm.state);s.workshops.mill=[];s.workshops.coop=[];
        const raw=JSON.stringify(s);localStorage.setItem(Farm.key,raw);return raw;
      });
      await open();await tap('newFarm');await tap('backTitle');assert.equal(await save(),null);
      await tap('continueFarm');assert.deepEqual((await state()).workshops,{mill:[],coop:[],stove:null});
      await home();await tap('newFarm');await tap('boy');await tap('start');
      assert.deepEqual(await state(),{...fresh,hero:'boy'});
      assert.equal(await page.evaluate(()=>localStorage.getItem(Farm.previousKey)),old);
      await open();await tap('continueFarm');assert.equal((await state()).workshops.mill,null);
      check('同源只有 '+previous+' 旧档时可选继续或全新开始，'+previous+' 原档保持不变');
    }
    if(version==='main'){
      // 0.5 与首次整合使用相同的数据结构。实际摆放后检查新旧存储位置互不覆盖。
      await page.evaluate(()=>localStorage.removeItem(Farm.key));
      await page.goto('http://sunbay.test/0.5/index.html');
      await tap('newFarm');await tap('girl');await tap('start');
      const placeWell=async(x,y)=>{
        await tap('design');await tap('design-well');
        const point=await page.evaluate(p=>Qingwan.screen(p),{x,y});
        await page.touchscreen.tap(point.x,point.y);
        await tap('applyEdit');await page.locator('#design').waitFor();
        assert.deepEqual((await state()).layout.sites.well,{x,y});
      };
      await placeWell(840,990);
      const old=await save();
      const key=await page.evaluate(()=>Farm.key);
      await open();await tap('continueFarm');
      assert.equal(await page.evaluate(()=>Farm.key),'qingwan.farm.main');
      assert.deepEqual(await state(),target.withTown(JSON.parse(old)));assert.equal(await save(),null);
      await placeWell(1120,940);
      const current=await save();
      assert.equal(await page.evaluate(k=>localStorage.getItem(k),key),old);
      await open();await tap('continueFarm');assert.deepEqual(await state(),JSON.parse(current));
      await shot('07-import-yard');
      await page.goto('http://sunbay.test/0.5/index.html');await tap('continueFarm');
      assert.deepEqual(await state(),JSON.parse(old));
      check('0.5 买井并继承布局，主线搬井后重载独立保存，旧入口保留原位');
    }
    assert.deepEqual(errors,[]);
    return {version,viewport,steps,pass:true};
  }catch(e){await shot('failure');throw e;}
  finally{await context.close();}
}
(async()=>{
  const b=await require('playwright-core')[engine].launch();
  const result={engine,version:b.version(),runs:[],pass:false};
  try{
    for(const v of (target.yard(process.env.SUNBAY_VERSION)?[process.env.SUNBAY_VERSION]:['0.3','0.4']))result.runs.push(await testVersion(b,v));
    result.pass=true;
  }finally{
    await b.close();
    if(out)fs.writeFileSync(path.join(out,'title.json'),JSON.stringify(result,null,2)+'\n');
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

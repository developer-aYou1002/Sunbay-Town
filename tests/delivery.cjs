// WORK-045 · 断网、模拟横屏安全边距、触点分离和跨场景回读。
// 首单使用空白存储。通车后的边界复测用隔离进度和可控日期，不计入实时时长。
'use strict';
const {entry}=require('./target.cjs');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine='chromium',out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const report={engine,version:browser.version(),offline:true,simulatedInsets:true,errors:[],cases:[],pass:false};
  const page=await browser.newPage({isMobile:true,hasTouch:true,offline:true,viewport:{width:844,height:390}});
  page.setDefaultTimeout(8000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push(r.url());});
  const state=()=>page.evaluate(()=>Farm.state);
  const disk=()=>page.evaluate(()=>JSON.parse(localStorage.getItem(Farm.key)));
  const tap=async(...ids)=>{for(const id of ids)await page.locator('#'+id).tap();};
  const map=async id=>{
    const q=await page.evaluate(k=>typeof k==='number'?Qingwan.center(k):Qingwan.site(k),id);
    assert.equal(await page.evaluate(q=>document.elementFromPoint(q.x,q.y)?.id,q),'world',String(id));
    await page.touchscreen.tap(q.x,q.y);
  };
  const advance=ms=>page.evaluate(t=>{window.now+=t;},ms);
  const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
  const reload=async()=>{
    const before=await disk();
    await page.reload();await page.locator('#titleMenu').waitFor();
    assert.equal(await state(),null);assert.deepEqual(await disk(),before);
    await tap('continueFarm');await page.locator('#tray').waitFor();
    assert.deepEqual(await state(),before);
  };
  async function fit(bounds,name){
    const bad=await page.evaluate(([w,h,l,r,b,t,name])=>{
      const targets=document.querySelector('#shade').hidden?
        '#hud button,#money,#tray,#room button,#titleMenu button':'#heading,#panel,#panel button';
      const bad=[],buttons=[];
      for(const e of document.querySelectorAll(targets)){
        const a=e.getBoundingClientRect();
        if(!a.width)continue;
        if(a.left<l-1||a.top<t-1||a.right>w-r+1||a.bottom>h-b+1)bad.push('边距 '+e.id);
        if(e.tagName!=='BUTTON')continue;
        // 头像与经验条构成 L 形按钮，衣橱在经验条下方的透明角。分别检查可见区域与实际命中。
        if(!e.disabled&&document.elementFromPoint(a.x+a.width/2,a.y+a.height/2)?.closest('button')!==e)
          bad.push('中心被遮 '+e.id);
        if(name==='小院'&&(a.width<43.99||a.height<43.99))bad.push('热区 '+e.id);
        if(e.id==='profile'){
          for(const part of e.children)buttons.push([e.id,part.getBoundingClientRect()]);
          continue;
        }
        for(const [id,p] of buttons){
          if(Math.min(a.right,p.right)>Math.max(a.left,p.left)+1&&
             Math.min(a.bottom,p.bottom)>Math.max(a.top,p.top)+1)bad.push('重叠 '+e.id+' '+id);
        }
        buttons.push([e.id,a]);
      }
      return bad;
    },[...bounds,name]);
    assert.deepEqual(bad,[],name);
  }
  try{
    await page.addInitScript(()=>{
      window.now=1800000000000;Date.now=()=>window.now;
      const text=CanvasRenderingContext2D.prototype.fillText;
      window.signs={};
      CanvasRenderingContext2D.prototype.fillText=function(label,x,y,...args){
        const id=({鸡舍:'coop',灶台:'stove',水磨坊:'mill'})[label];
        if(id&&this.canvas.id==='world'){
          const q=this.getTransform().transformPoint({x,y});
          window.signs[id]={x:q.x*innerWidth/this.canvas.width,y:q.y*innerHeight/this.canvas.height};
        }
        return text.call(this,label,x,y,...args);
      };
    });
    await page.goto(pathToFileURL(entry('main')).href);
    await page.locator('#titleMenu').waitFor();
    assert.equal(await page.evaluate(()=>localStorage.length),0);
    await tap('titleSaves');await shot('title-saves');
    // inert 会让被遮挡的按钮也能点中。临时恢复标题的命中检测，按层叠顺序检查标志与对话框。
    const onTop=await page.evaluate(()=>{
      const menu=document.getElementById('titleMenu'),panel=document.getElementById('panel');
      const logo=menu.querySelector('.title-logo').getBoundingClientRect(),r=panel.getBoundingClientRect();
      const y=(r.top+logo.bottom)/2;
      if(y<=r.top||y>=logo.bottom||!menu.inert)return false;
      menu.inert=false;
      try{return panel.contains(document.elementFromPoint(innerWidth/2,y));}
      finally{menu.inert=true;}
    });
    assert.ok(onTop,'首页插画不能盖住存档簿');
    await tap('backSave','newFarm','girl','start');await require('./legacy-yard.cjs').resume(page);
    for(const n of [12,13]){
      for(let i=0;i<n;i++)await map(i);
      assert.match(await page.locator('#hint').innerText(),/10 秒/);
      await advance(10000);
      for(let i=0;i<n;i++)await map(i);
      if(n===12)await tap('order','deliver','expand','buy');
    }
    assert.match(await page.locator('#hint').innerText(),/卖 11 份麦，留 6 份/);
    await tap('hint','nextTask','sell-wheat');
    assert.equal(await page.locator('#quantity').inputValue(),'11');
    await tap('sellQty','close');
    const s=await state();assert.equal(s.coins,32);assert.equal(s.inventory.wheat,10);
    // 复用新档订单、角色与布局，只补足后期设施。此后逐项对照完整存档。
    s.workshops={mill:[],coop:[],stove:[]};s.baked=true;
    s.town={bridge:true,bought:2,sown:2,vendor:true,baker:true,fountain:true};
    s.street={stage:6,trays:1,readyAt:0,trips:1,supplied:1,shipments:1};
    await page.evaluate(s=>localStorage.setItem(Farm.key,JSON.stringify(s)),s);await reload();
    for(const bounds of [[667,375,47,47,21,0],[844,390,47,47,21,0],[740,360,0,48,16,6],[1024,768,18,18,21,0]]){
      const [width,height,l,r,b,t]=bounds;
      await page.setViewportSize({width,height});
      await page.evaluate(padding=>{
        document.getElementById('play').style.padding=padding;
        window.dispatchEvent(new Event('resize'));
      },t+'px '+r+'px '+b+'px '+l+'px');
      await shot('yard-'+width);await fit(bounds,'小院');
      const seed=await page.locator('#seed-cosmos').boundingBox();
      await page.touchscreen.tap(seed.x+seed.width-3,seed.y+seed.height/2);
      await page.locator('#pack2').waitFor();await fit(bounds,'花摊');await tap('close');
      await fit(bounds,'集市');await tap('street');await fit(bounds,'站前街');await shot('street-'+width);
      await tap('hint');assert.match(await page.locator('.task').innerText(),/温室通电/);
      await fit(bounds,'手册');await tap('close','returnYard','design');
      await fit(bounds,'布置');await tap('close');
      await page.evaluate(()=>window.signs={});await tap('foldYard');
      await page.waitForFunction(()=>signs.coop&&signs.stove&&signs.mill);await fit(bounds,'展开侧栏');
      for(const id of ['coop','stove','mill']){
        // 点实际绘制的名牌，避免与房屋中心点混淆。
        const q=await page.evaluate(id=>window.signs[id],id);
        assert.ok(q&&q.x>l&&q.x<width-r&&q.y>t&&q.y<height-b);
        await page.touchscreen.tap(q.x,q.y);await page.locator('#tab-'+id).waitFor();
        const item=({coop:'egg',stove:'pancake',mill:'feed'})[id];
        assert.ok(await page.locator('#make-'+item+',#source-'+item).count());
        await tap('close');
      }
      await tap('foldYard');
      await map('home');await fit(bounds,'客厅');await tap('leaveRoom');
      await tap('settings','saves');await fit(bounds,'存档簿');await tap('backSave','resume');
      await page.setViewportSize({width:height,height:width});await page.locator('#rotate').waitFor();
      await page.setViewportSize({width,height});await page.locator('#rotate').waitFor({state:'hidden'});
      assert.deepEqual(await state(),s);assert.deepEqual(await disk(),s);
      report.cases.push({width,height,l,r,b,t,pass:true});
    }
    await reload();assert.deepEqual(await state(),s);assert.deepEqual(report.errors,[]);report.pass=true;
  }finally{
    if(!report.pass)await shot('error').catch(()=>{});
    fs.writeFileSync(path.join(out,'delivery.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

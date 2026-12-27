// WORK-038 · node tests/yard-0.5.cjs chromium|webkit [输出目录] [离线包的 index.html]
// 第一阶段用新档 20 金币。第二阶段预置 160 金币和三座工坊，独立检查搬迁和遮挡。
'use strict';
const target = require('./target.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const [engine='chromium',out,file]=process.argv.slice(2);
const url=pathToFileURL(path.resolve(file||target.entry(process.env.SUNBAY_VERSION==='main'?'main':'0.5'))).href;
if(out)fs.mkdirSync(out,{recursive:true});
assert.ok(['chromium','webkit'].includes(engine));
(async()=>{
  const b=await require('playwright-core')[engine].launch();
  const viewport=engine==='chromium'?{width:844,height:390}:{width:1024,height:768};
  const result={engine,version:b.version(),viewport,offline:true,steps:[],errors:[],pass:false};
  const page=await b.newPage({viewport,isMobile:true,hasTouch:true,offline:true,deviceScaleFactor:1.5});
  page.setDefaultTimeout(11000);
  page.on('pageerror',e=>result.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))result.errors.push(r.url());});
  await page.addInitScript(()=>{
    const save=Storage.prototype.setItem;
    Storage.prototype.setItem=function(k,s){
      if(this===localStorage&&window.failWrite)throw Error('QuotaExceededError');
      return save.call(this,k,s);
    };
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      if(this.canvas.id==='world'&&((img.src?.endsWith('yard.png')&&args[0]===727)||(img.src?.endsWith('court.png')&&args[0]===1040)))window.roofAlpha=this.globalAlpha;
      return draw.call(this,img,...args);
    };
  });
  const check=text=>{result.steps.push(text);console.log(text);};
  const shot=async n=>{if(out){await page.waitForTimeout(180);await page.screenshot({path:path.join(out,n+'.png')});}};
  const tap=id=>page.locator('#'+id).tap();
  const state=()=>page.evaluate(()=>Farm.state),raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const pick=async id=>{await tap('design');await tap('design-'+id);};
  const reload=async()=>{
    const before=await state();
    await page.reload();await page.locator('#titleMenu').waitFor();assert.equal(await state(),null);
    await tap('continueFarm');await page.locator('#tray').waitFor();assert.deepEqual(await state(),before);
  };
  const point=(x,y)=>page.evaluate(p=>Qingwan.screen(p),{x,y});
  const press=async p=>{
    assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id,p),'world',JSON.stringify(p));
    await page.touchscreen.tap(p.x,p.y);
  };
  const at=async(x,y)=>press(await point(x,y));
  const disabled=async re=>{
    assert.ok(await page.locator('#applyEdit').isDisabled());
    assert.match(await page.locator('#advice').textContent(),re);
  };
  const apply=async()=>{
    assert.ok(await page.locator('#applyEdit').isEnabled(),await page.locator('#advice').textContent());
    await tap('applyEdit');await page.locator('#design').waitFor();
  };
  const place=async(id,x,y)=>{
    await pick(id);await at(x,y);await apply();
    assert.deepEqual((await state()).layout.sites[id],{x,y});
  };
  try{
    await page.goto(url);await tap('newFarm');await tap(engine==='chromium'?'girl':'boy');await tap('start');await require('./legacy-yard.cjs').resume(page);
    const initial=await raw();await shot('01-start');
    await tap('design');await shot('02-catalog');await tap('design-mill');
    assert.ok(await page.locator('#fund').isVisible());assert.equal(await page.locator('#build').count(),0);await tap('close');
    await pick('well');await at(300,740);await disabled(/重叠/);await shot('03-overlap');
    await at(110,900);await disabled(/边界/);await at(840,1100);await disabled(/扩地/);
    await tap('visit');await at(1260,300);await disabled(/桥位/);await shot('04-bridge');
    await at(840,500);await disabled(/农田/);await tap('cancelEdit');assert.equal(await raw(),initial);
    await pick('upgrade');await disabled(/还差/);await tap('cancelEdit');
    await pick('expand');await tap('cancelEdit');
    await pick('pavilion');await at(840,900);await tap('cancelEdit');assert.equal(await raw(),initial);
    check('新档逐项检查木牌门槛、重叠、越界、扩地前界限、桥位、田界、余额和取消，原文不变');
    await pick('well');await at(840,990);
    await page.evaluate(()=>window.failWrite=true);await tap('applyEdit');assert.equal(await raw(),initial);
    assert.match(await page.locator('#toast').textContent(),/保存失败/);
    await page.evaluate(()=>window.failWrite=false);await apply();assert.equal((await state()).coins,12);
    await reload();const saved=await raw();
    await pick('pink');await at(728,1012);await disabled(/无法到达/);await shot('05-no-path');
    await tap('undoEdit');await at(392,788);await disabled(/门口/);await tap('cancelEdit');assert.equal(await raw(),saved);
    await pick('road');await at(728,1012);await apply();assert.equal((await state()).coins,11);
    await pick('erase');await at(728,1012);await apply();assert.equal((await state()).coins,12);
    check('模拟写入失败整笔回滚，重试只扣 8 金币。井口空闲但被花封路时拒绝，石板路可走可退');
    await pick('well');
    const a=await point(840,990),z=await point(1300,880);
    await page.mouse.move(a.x,a.y);await page.mouse.down();
    await page.mouse.move(z.x,z.y,{steps:9});await page.mouse.up();await apply();
    const moved=await state();assert.equal(moved.coins,12);assert.deepEqual(moved.layout.sites.well,{x:1300,y:880});
    await reload();check('鼠标拖动搬井免费，刷新后坐标、余额和全部存档一致');
    await page.evaluate(()=>{
      const s=structuredClone(Farm.state);s.coins=160;s.workshops={mill:[],coop:[],stove:[]};
      s.inventory.wheat=8;s.inventory.feed=2;s.inventory.flour=1;s.inventory.egg=1;
      localStorage.setItem(Farm.key,JSON.stringify(s));
    });
    await page.reload();await tap('continueFarm');await place('pavilion',840,900);
    await at(840,805);
    await page.waitForFunction(()=>Math.abs(Qingwan.actor().y-805)<4&&Qingwan.actor().phase==='idle'&&roofAlpha<.5);
    result.fade=await page.evaluate(()=>({alpha:roofAlpha,actor:Qingwan.actor(),faded:Qingwan.faded()}));
    await page.locator('#toast').waitFor({state:'hidden'});await shot('06-fade');
    await at(840,1000);
    const route=await page.evaluate(()=>Qingwan.actor());
    assert.ok(route.route.length>=2);
    let prev=route;
    for(const next of route.route){
      for(let i=0;i<=60;i++){
        const x=prev.x+(next.x-prev.x)*i/60,y=prev.y+(next.y-prev.y)*i/60;
        assert.ok(Math.abs(x-840)/2+Math.abs(y-900)>=69.9);
      }
      prev=next;
    }
    await page.waitForFunction(()=>Math.abs(Qingwan.actor().y-1000)<4&&Qingwan.actor().phase==='idle'&&roofAlpha===1);
    result.detour=route.route;check('实测人物走到春风亭后，图集绘制透明度降至 0.32。绕行至正面后恢复，逐段采样无穿越');
    await place('pavilion',640,930);
    await pick('road');for(const [x,y] of [[840,844],[896,872],[952,900],[1008,928],[1064,956]])await at(x,y);
    await shot('07-path');await apply();
    await pick('pink');await at(840,900);await at(896,928);await apply();
    await pick('daisy');await at(1008,872);await apply();
    assert.equal((await state()).layout.tiles.length,8);assert.equal((await state()).coins,131);
    await pick('upgrade');await apply();assert.equal((await state()).layout.level,2);await tap('focus');await shot('08-home');
    await pick('expand');await shot('09-expand');await apply();
    assert.equal((await state()).layout.land,1);await pick('expand');await apply();
    assert.equal((await state()).layout.land,2);assert.equal((await state()).coins,45);await reload();
    check('移动春风亭，铺 5 格路、摆 2 簇绣球和 1 簇雏菊，升级住宅并扩地两次。160 金币余 45');
    const homes=async(id,x,y)=>{
      await pick(id);await tap('visit');await at(x,y);await apply();
      const after=await state();assert.deepEqual(after.layout.sites[id],{x,y});
      assert.equal(after.layout.level,2);assert.equal(after.coins,45);
    };
    const origin=(await state()).layout.sites;
    await homes('home',480,1300);await pick('glass');await tap('laterGlass');await reload();
    await pick('home');await shot('09a-south');await tap('cancelEdit');
    for(const id of ['home'])await homes(id,origin[id].x,origin[id].y);
    await reload();check('住宅搬到新地再移回，未解锁花房只看说明，来回均不扣款。重载保留住宅等级及门前位置');
    for(const [id,x,y,action] of [['mill',480,1300,'feed'],['coop',820,1340,'egg'],['stove',1180,1300,'pancake']]){
      await pick(id);await tap('visit');await at(x,y);await apply();
      const after=await state();assert.deepEqual(after.layout.sites[id],{x,y});assert.equal(after.coins,45);
      await press(await page.evaluate(id=>Qingwan.site(id),id));
      await tap('make-'+action);await page.locator('#startGame').waitFor();await shot('10-'+id);
      await tap('leaveGame');
      if(await page.locator('#shade').isVisible())await tap('close');
    }
    await page.waitForTimeout(1900);await shot('11-yard');
    const final=await state();await reload();
    assert.deepEqual(final.workshops,{mill:[],coop:[],stove:[]});assert.equal(final.inventory.feed,2);
    assert.equal(final.coins,45);result.layout=final.layout;
    check('三座工坊移到新地，点实际建筑进入筛麦、接蛋及烙饼准备页，退出原料不变。再进游戏状态相同');
    assert.deepEqual(result.errors,[]);result.pass=true;
  }catch(e){
    await shot('failure');console.error(await page.locator('#advice').textContent());throw e;
  }finally{
    await b.close();if(out)fs.writeFileSync(path.join(out,'yard.json'),JSON.stringify(result,null,2)+'\n');
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

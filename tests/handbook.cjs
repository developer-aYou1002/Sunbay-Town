// WORK-044 · 离线文件、两份独立浏览器存储、跨标签、真实 Web Audio 输出及旧档。
'use strict';
const {entry}=require('./target.cjs');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine='chromium',out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const report={engine,version:browser.version(),steps:[],errors:[],pass:false};
  const url=pathToFileURL(entry('main')).href;
  const viewport={width:667,height:375};
  let page;
  const check=msg=>report.steps.push(msg);
  const tap=async(...ids)=>{for(const id of ids)await page.locator('#'+id).tap();};
  const shot=async name=>{
    await page.screenshot({path:path.join(out,name+'.png')});
    const bad=await page.evaluate(()=>[...document.querySelectorAll('#panel,#panel button,#heading')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width&&(r.left<0||r.top<0||r.bottom>innerHeight+1||r.right>innerWidth+1);
    }).map(el=>el.id));
    assert.deepEqual(bad,[],name);
  };
  const state=()=>page.evaluate(()=>Farm.state);
  const disk=()=>page.evaluate(()=>({...localStorage}));
  const upload=text=>page.locator('#saveFile').setInputFiles({name:'farm.json',mimeType:'application/json',buffer:Buffer.from(text)});
  const open=async()=>{
    const ctx=await browser.newContext({viewport,offline:true,hasTouch:true,isMobile:true});
    const p=await ctx.newPage();
    p.setDefaultTimeout(7500);
    p.on('pageerror',e=>report.errors.push(e.message));
    p.on('request',r=>{if(!/^(file|blob):/.test(r.url()))report.errors.push(r.url());});
    await p.addInitScript(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(k===window.denied)throw Error('quota');
        return write.call(this,k,v);
      };
      // 在最终增益与扬声器之间串接分析器，不替换 AudioContext、振荡器或时钟。
      const connect=AudioNode.prototype.connect;
      AudioNode.prototype.connect=function(target,...args){
        if(target===this.context.destination&&this instanceof GainNode){
          const meter=this.context.createAnalyser();
          meter.fftSize=2048;
          connect.call(this,meter);connect.call(meter,target);
          window.peak=0;
          const data=new Float32Array(meter.fftSize);
          setInterval(()=>{
            meter.getFloatTimeDomainData(data);
            for(const n of data)window.peak=Math.max(window.peak,Math.abs(n));
          },12);
          return target;
        }
        return connect.call(this,target,...args);
      };
    });
    await p.goto(url);await p.locator('#titleMenu').waitFor();
    return p;
  };
  try{
    page=await open();await tap('newFarm','girl','start','hint');
    await tap('skipIntro');await page.reload();await tap('continueFarm');
    assert.ok(await page.locator('#hint').isHidden());
    await tap('settings','guideBook');await page.keyboard.press('Escape');
    assert.ok(await page.locator('#hint').isHidden());
    await tap('settings','guideBook','skipIntro','hint');
    await shot('guide');await tap('nextTask','settings','quiet','tips','sound');
    await shot('settings');
    await page.waitForTimeout(300);await page.evaluate(()=>window.peak=0);
    await tap('resume');
    const field=async i=>{
      const pos=await page.evaluate(i=>Qingwan.center(i),i);
      await page.touchscreen.tap(pos.x,pos.y);
    };
    await field(0);await page.waitForTimeout(230);
    assert.equal(await page.evaluate(()=>window.peak),0);
    await page.reload();await tap('continueFarm','settings');
    assert.ok(await page.locator('#hint').isHidden());
    assert.equal(await page.locator('#quiet').getAttribute('aria-pressed'),'true');
    assert.equal(await page.locator('#sound').getAttribute('aria-pressed'),'false');
    assert.ok(await page.evaluate(()=>document.documentElement.classList.contains('quiet')));
    await tap('tips','sound','quiet','resume');await page.waitForTimeout(330);
    await page.evaluate(()=>window.peak=0);await field(1);await page.waitForTimeout(300);
    report.plantPeak=await page.evaluate(()=>window.peak);
    assert.ok(report.plantPeak>0&&report.plantPeak<1);
    await page.emulateMedia({reducedMotion:'reduce'});
    await tap('settings');assert.ok(await page.locator('#quiet').isDisabled());
    await page.emulateMedia({reducedMotion:'no-preference'});
    await tap('resume','wardrobe','try-knit','wear','settings','saves','pin','acceptFile');
    check('设置与静音跨重载，系统减弱动效优先，播种实测输出非零，静音为零');
    await shot('manual');
    const prev=await state();
    const download=page.waitForEvent('download');
    await tap('export-current');
    const file=await download;
    assert.ok(file.suggestedFilename().endsWith('.json'));
    const text=fs.readFileSync(await file.path(),'utf8');
    assert.deepEqual(JSON.parse(text),prev);
    await page.close();
    page=await open();
    assert.deepEqual(await disk(),{});await tap('titleSaves');await shot('empty');
    await upload('{broken');await page.locator('#toast').waitFor();assert.deepEqual(await disk(),{});
    await upload(text);await shot('preview');assert.equal(await state(),null);
    await tap('cancelFile');assert.deepEqual(await disk(),{});
    await upload(text);await tap('acceptFile');
    assert.deepEqual(await state(),prev);await shot('imported');
    check('真实下载在独立空白环境可导入，坏文件与取消零改动，完整字段相同');
    await tap('settings','saves','pin','acceptFile','close','wardrobe','try-sport','wear');
    const current=await state();
    await tap('settings','saves','restore-manual');
    const original=await disk();
    await page.evaluate(()=>window.denied=Farm.key);
    await tap('acceptFile');assert.deepEqual(await disk(),original);
    assert.deepEqual(await state(),current);await shot('rollback');
    await page.evaluate(()=>window.denied=null);
    await tap('acceptFile');assert.deepEqual(await state(),prev);
    await tap('settings','saves');await shot('backup');
    const pack=await page.evaluate(()=>Farm.ledger().bundle().text);
    await upload(pack);await tap('slot-2');await shot('choose-auto');await tap('cancelFile');
    assert.deepEqual(await state(),prev);
    await tap('restore-auto','acceptFile');assert.deepEqual(await state(),current);
    check('主档写满恢复两份备份，重试手动恢复，再从自动备份找回运动装');
    await tap('settings','saves');await upload(text);await page.locator('#acceptFile').waitFor();
    const other=await page.context().newPage();
    other.setDefaultTimeout(6500);await other.goto(url);
    await other.locator('#continueFarm').tap();
    await other.locator('#wardrobe').tap();await other.locator('#try-daily').tap();await other.locator('#wear').tap();
    const newer=await disk();assert.notDeepEqual(newer,original);
    await other.close();await tap('acceptFile');
    assert.match(await page.locator('#toast').innerText(),/其他页面/);assert.deepEqual(await disk(),newer);
    await shot('conflict');
    await page.evaluate(()=>localStorage.setItem(Farm.key,'{'));
    await page.reload();await tap('continueFarm','goTitle','titleSaves');await shot('broken');
    await tap('restore-manual','acceptFile');assert.deepEqual(await state(),prev);
    await tap('settings','saves');await shot('four-rows');
    assert.equal((await disk())['qingwan.farm.main.damaged'],'{');
    check('真实第二标签改档拒绝覆盖，损坏主档可恢复且原文单列');
    assert.deepEqual(report.errors,[]);report.pass=true;
  }finally{
    if(!report.pass)await page?.screenshot({path:path.join(out,'error.png')}).catch(()=>{});
    fs.writeFileSync(path.join(out,'handbook.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

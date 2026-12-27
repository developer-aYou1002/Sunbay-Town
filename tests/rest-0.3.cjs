// WORK-036 · 在 Chromium 用触控走动、耕作、扩田和建造，检查实际站位和表情。
'use strict';
const target = require('./target.cjs');
const {chromium}=require('playwright');
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const version=process.env.SUNBAY_VERSION||'0.3';
assert.ok(['0.3','0.4','0.5','main'].includes(version));
const dir=target.dir(version,path.resolve(process.argv[2]||path.join(__dirname,'..'),'可玩版本'));
const out=process.argv[3];
if(out)fs.mkdirSync(out,{recursive:true});
async function check(browser,hero){
  const page=await browser.newPage({viewport:{width:1560,height:915},hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('http://sunbay.test/**',r=>{
    const file=new URL(r.request().url()).pathname.slice(1);
    if(!/^(assets\/)?[\w-]+\.(html|css|js|png|webp)$/.test(file))return r.abort();
    return r.fulfill({path:path.join(dir,file)});
  });
  await page.addInitScript(()=>{
    // 在晴天清晨用固定光照比对脸部像素，夜色和天气另作专项验证。
    const epoch=1800000000000;
    let now=0,queue=[];
    performance.now=()=>now;Date.now=()=>epoch+now;
    window.requestAnimationFrame=fn=>queue.push(fn);
    window.step=ms=>{
      now+=ms;
      const callbacks=queue;queue=[];
      callbacks.forEach(fn=>fn(now));
      return Qingwan.actor();
    };
    // 记录实际嘴部和眼睛中心。比较同一画布上深色唇线、瞳孔所占的像素。
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      draw.call(this,img,...args);
      if(this.canvas.id!=='world'||!img.src?.endsWith('-actions.png')||args[1]!==0)return;
      const girl=img.src.endsWith('girl-actions.png'),m=this.getTransform(),i=args[0]/384;
      const x=(girl?[235,216,203,203]:[234,207,207,185])[i];
      window.facePixels=()=>{
        const count=(x,y,w,h)=>{
          const p=m.transformPoint({x:args[4]+x,y:args[5]+y});
          const rgba=this.getImageData(Math.round(p.x-w/2),Math.round(p.y-h/2),w,h).data;
          let n=0;
          for(let j=0;j<rgba.length;j+=4)if(rgba[j+1]<115)n++;
          return n;
        };
        return {mouth:count(x,164,10,6),eye:count(218,138,11,9)};
      };
    };
  });
  try{
    await page.goto('http://sunbay.test/index.html');
    const ready=()=>page.waitForFunction(()=>document.getElementById('loading').hidden,null,{polling:25,timeout:7500});
    await ready();
    // 预置建造所需小麦，不改变田格、角色站位或交易。
    await page.evaluate(h=>{
      document.getElementById('newFarm')?.click();
      document.getElementById(h).click();document.getElementById('start').click();
      const s=JSON.parse(localStorage.getItem(Farm.key));if(s.plots.length===3){if(s.layout?.court)s.layout=Homestead.initial();s.plots=Array(12).fill(null);s.order.items.wheat=4;}
      s.inventory.wheat=5;localStorage.setItem(Farm.key,JSON.stringify(s));
    },hero);
    await page.reload();await ready();
    await page.evaluate(()=>document.getElementById('continueFarm')?.click());
    const state=()=>page.evaluate(()=>Qingwan.actor());
    const pixels=()=>page.evaluate(()=>facePixels());
    const step=ms=>page.evaluate(n=>window.step(n),ms);
    const until=phase=>page.evaluate(phase=>{
      for(let i=0;i<160;i++){const a=step(50);if(a.phase===phase)return a;}
      throw Error('没有进入 '+phase);
    },phase);
    const tap=async id=>{
      const p=await page.evaluate(i=>typeof i==='number'?Qingwan.center(i):Qingwan.site(i),id);
      await page.touchscreen.tap(p.x,p.y);
    };
    const photo=async key=>{if(out)await page.screenshot({path:path.join(out,hero+'-'+key+'.png')});};
    const xy=a=>[a.x,a.y];
    const home=xy(await state());
    await page.touchscreen.tap(1224,662);await until('walk');
    const stride=await pixels();
    await photo('walk');const stopped=await until('idle');
    await step(400);const smile=await pixels();await photo('smile');
    await step(1340);const blink=await pixels();await photo('blink');
    assert.ok(smile.mouth>stride.mouth && smile.eye>blink.eye,JSON.stringify({stride,smile,blink}));
    assert.deepEqual(xy(await state()),xy(stopped));
    const stays=[];
    for(const phase of ['sow','water','basket']){
      await tap(8);
      const action=await until(phase);
      const idle=await until('idle');
      assert.deepEqual(xy(idle),xy(action));
      assert.notDeepEqual(xy(idle),home);
      await step(200);
      if(phase==='basket'){
        const happy=await pixels();
        assert.ok(happy.eye<smile.eye && happy.mouth>stride.mouth,JSON.stringify(happy));
        await photo('happy');
      }
      // 连续检查，防止中途走回去又折返。系统时间跨过小麦成熟点。
      const waitMs=phase==='sow'?2400:9000;
      const stable=await page.evaluate(ms=>{
        const a=Qingwan.actor();
        for(let t=0;t<ms;t+=100){
          const b=step(100);
          if(b.x!==a.x||b.y!==a.y||b.task||b.phase!=='idle'||b.route.length)return false;
        }
        return true;
      },waitMs);
      assert.ok(stable,phase+' 收工后不应再移动');
      stays.push({phase,waitMs,x:idle.x,y:idle.y});
    }
    assert.equal(await page.evaluate(()=>Farm.state.inventory.wheat),6);
    const press=id=>page.evaluate(id=>document.getElementById(id).click(),id);
    for(const id of ['order','deliver','expand','buy'])await press(id);
    const expanded=await step(100);
    assert.equal(await page.evaluate(()=>Farm.state.plots.length),13);
    assert.notDeepEqual(xy(expanded),home);
    await tap('mill');await press('build');await press('close');
    assert.deepEqual(await page.evaluate(()=>Farm.state.workshops.mill),[]);
    assert.deepEqual(xy(await step(100)),xy(expanded));
    await tap(3);assert.deepEqual(xy(await state()),xy(expanded));
    await until('sow');
    assert.deepEqual(errors,[]);
    return {hero,pass:true,stride,smile,blink,stays,expanded:xy(expanded)};
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    const result={version:browser.version(),runs:[]};
    for(const hero of ['boy','girl'])result.runs.push(await check(browser,hero));
    console.log(JSON.stringify(result,null,2));
    if(out)fs.writeFileSync(path.join(out,'rest.json'),JSON.stringify(result,null,2)+'\n');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

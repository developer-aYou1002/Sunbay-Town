// WORK-035 · 用真实图集及 Canvas 变换测量步态。固定浏览器帧间隔以重现连续改道。
'use strict';
const target = require('./target.cjs');
const {chromium}=require('playwright');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const current=process.env.SUNBAY_VERSION||'0.2';
assert.ok(['0.2','0.3','0.4','0.5','main'].includes(current));
const root=target.dir(current,path.resolve(process.argv[2]||path.join(__dirname,'..'),'可玩版本'));
async function run(browser,hero){
  const page=await browser.newPage({viewport:{width:1560,height:915},hasTouch:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // 仅提供这个版本的本地文件。使用同源地址，方便采样透明图集。
  await page.route('http://sunbay.test/**',r=>{
    const file=decodeURIComponent(new URL(r.request().url()).pathname).slice(1);
    if(!/^(assets\/[\w-]+\.(?:png|webp)|[\w-]+\.(html|css|js))$/.test(file))return r.abort();
    return r.fulfill({path:path.join(root,file)});
  });
  await page.addInitScript(()=>{
    let t=0,queue=[];
    const epoch=Date.now();
    performance.now=()=>t;
    Date.now=()=>epoch+Math.round(t);
    window.requestAnimationFrame=f=>queue.push(f);
    window.advance=n=>{
      for(let i=0;i<n;i++){
        t+=1000/60;
        const callbacks=queue;queue=[];
        callbacks.forEach(fn=>fn(t));
      }
    };
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    const samples=new Map(),scratch=document.createElement('canvas');
    scratch.width=384;scratch.height=512;
    const ctx=scratch.getContext('2d',{willReadFrequently:true});
    window.poses=[];
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      draw.call(this,img,...args);
      const file=img.src?.split('/').pop();
      if(this.canvas.id!=='world'||!/(actions|field|turns|back)\.png$/.test(file))return;
      const a=Qingwan.actor(),m=this.getTransform(),[sx,sy,,,dx,dy]=args;
      const f={phase:a.phase,heading:a.heading,flip:Math.sign(m.a),file,col:sx/384};
      if(a.phase==='walk'&&file.endsWith('-actions.png')){
        const key=file+sx;
        if(!samples.has(key)){
          ctx.clearRect(0,0,384,512);
          draw.call(ctx,img,sx,sy,384,512,0,0,384,512);
          // 头顶开始的 145 行，按不透明像素求横向中心，排除鞋和挥动的手。
          const data=ctx.getImageData(0,0,384,512).data;
          let top=512,count=0,sum=0;
          for(let y=0;y<Math.min(512,top+145);y++)for(let x=0;x<384;x++){
            if(data[(y*384+x)*4+3]<128)continue;
            top=Math.min(top,y);sum+=x;count++;
          }
          samples.set(key,{x:sum/count,top});
        }
        const head=samples.get(key);
        f.x=(head.x+dx)*Math.abs(m.a);
        // 初始中景为 1:1，画布上沿的世界坐标为 12.5。
        f.y=m.f-(a.y-12.5)+(head.top+dy)*m.d;
      }
      poses.push(f);
    };
  });
  try{
    await page.goto('http://sunbay.test/index.html');
    const ready=()=>page.waitForFunction(()=>document.getElementById('loading').hidden,null,{polling:20,timeout:6000});
    await ready();
    await page.evaluate(hero=>{
      document.getElementById('newFarm')?.click();
      document.getElementById(hero).click();document.getElementById('start').click();
      const s=JSON.parse(localStorage.getItem(Farm.key));if(s.plots.length===3){if(s.layout?.court)s.layout=Homestead.initial();s.plots=Array(12).fill(null);s.order.items.wheat=4;}
      for(const i of [4,8])s.plots[i]={crop:'wheat',plantedAt:Date.now()-11000};
      localStorage.setItem(Farm.key,JSON.stringify(s));
    },hero);
    await page.reload();await ready();
    if(current>='0.3')await page.evaluate(()=>document.getElementById('continueFarm').click());
    const frames=n=>page.evaluate(n=>advance(n),n);
    const tap=async i=>{
      const p=await page.evaluate(i=>Qingwan.center(i),i);
      await page.touchscreen.tap(p.x,p.y);
    };
    await page.touchscreen.tap(1224,662);await frames(170);
    await tap(4);await frames(370);
    await tap(8);
    await page.evaluate(()=>{
      for(let i=0;i<240 && Qingwan.actor().phase!=='gather';i++)advance(1);
      if(Qingwan.actor().phase!=='gather')throw Error('未进入第二次蹲下收获');
      window.split=poses.length;
    });
    await tap(3);
    assert.deepEqual(await page.evaluate(()=>[Farm.state.inventory.wheat,Farm.state.plots[3]?.crop]),[2,'wheat']);
    await frames(50);
    const [poses,split]=await page.evaluate(()=>[window.poses,window.split]);
    const phases=seq=>seq.map(f=>f.phase).filter((v,i,a)=>v!==a[i-1]).join(' ');
    assert.match(phases(poses.slice(0,split)),/lean bend gather bend lean basket/);
    assert.match(phases(poses.slice(split)),/^bend lean walk/);
    for(const f of poses.slice(split,split+9))assert.equal(f.flip,poses[split-1].flip);
    const steps=poses.filter(f=>f.x!==undefined);
    assert.ok(steps.length>60 && new Set(steps.map(f=>f.col)).size===3);
    assert.ok(!poses.some(f=>f.file.endsWith('-field.png')));
    for(const angle of [0,3,4,5])assert.ok(poses.some(f=>Math.abs(f.heading)===angle && f.file.endsWith('-turns.png')));
    for(let i=1;i<poses.length;i++){
      const d=Math.abs(poses[i].heading-poses[i-1].heading);
      assert.ok(Math.min(d,14-d)<=1,'转身跳过方位 '+JSON.stringify(poses.slice(i-1,i+1)));
    }
    const range=k=>{const data=steps.map(f=>f[k]);return Math.max(...data)-Math.min(...data)};
    const dx=range('x'),dy=range('y');
    assert.ok(dx<=2 && dy<=3,JSON.stringify({hero,dx,dy}));
    assert.deepEqual(errors,[]);
    return {hero,frames:poses.length,walkFrames:steps.length,headRangeX:+dx.toFixed(2),headRangeY:+dy.toFixed(2),pass:true};
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    const report={version:browser.version(),runs:await Promise.all(['boy','girl'].map(h=>run(browser,h)))};
    console.log(report);
    if(process.argv[3]){
      fs.mkdirSync(process.argv[3],{recursive:true});
      fs.writeFileSync(path.join(process.argv[3],'motion.json'),JSON.stringify(report,null,2)+'\n');
    }
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

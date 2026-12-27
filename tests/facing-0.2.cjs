// WORK-035 · 通过鼠标在田地两侧来回作业。校验实际画到画布的朝向，留图供肉眼核对。
'use strict';
const target = require('./target.cjs');
const assert=require('node:assert/strict');
const path=require('node:path');
const fs=require('node:fs');
const {chromium}=require('playwright');
const root=path.resolve(process.argv[2]||path.join(__dirname,'..'));
const out=process.argv[3];
const version=process.env.SUNBAY_VERSION||'0.2';
assert.ok(['0.2','0.3','0.4','0.5','main'].includes(version));
if(out)fs.mkdirSync(out,{recursive:true});
async function run(browser,hero){
  const page=await browser.newPage({viewport:{width:1560,height:915},offline:true});
  page.setDefaultTimeout(7800);
  // 首载包含全镇图集，单独等待资源，不放宽动作和转身时限。
  page.setDefaultNavigationTimeout(30000);
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>{
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    window.framesSeen=[];
    window.photos={};
    // 绘制时记录动作，帧末取画布。截图编码慢时，下一段动作也能独立留证。
    function snapshot(canvas){
      return new Promise((resolve,reject)=>queueMicrotask(()=>{
        try{resolve(canvas.toDataURL('image/png').split(',')[1]);}catch(e){reject(e);}
      }));
    }
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      const name=img.src?.split('/').pop();
      if(this.canvas.id==='world' && /^(back|(boy|girl)-(field|actions))\.png$/.test(name)){
        const m=this.getTransform();
        window.framesSeen.push({name,frame:args.length===8?args[0]/384:3,
          row:args.length===8?args[1]/512:0,flip:Math.sign(m.a),...window.Qingwan.actor()});
        const {phase}=framesSeen.at(-1);
        if(window.pending?.[0]===phase){
          pending.shift();
          poses.push(framesSeen.at(-1));
          if(window.capture)photos[phase]=snapshot(this.canvas);
        }
      }
      return draw.call(this,img,...args);
    };
  });
  try{
    // 同源本地拦截允许读取 Canvas，浏览器保持断网。
    const dir=target.dir(version,path.join(root,'可玩版本'));
    await page.route('http://sunbay.test/**',route=>{
      const file=new URL(route.request().url()).pathname.slice(1);
      if(!/^(assets\/)?[\w.-]+\.(html|css|js|png|webp)$/.test(file))return route.abort();
      return route.fulfill({path:path.join(dir,file)});
    });
    await page.goto('http://sunbay.test/index.html');
    if(version>='0.3')await page.click('#newFarm');
    await page.click('#'+hero);await page.click('#start');await require('./legacy-yard.cjs').resume(page);
    await page.locator('#tray').waitFor();
    const center=i=>page.evaluate(i=>Qingwan.center(i),i);
    const wait=phase=>page.waitForFunction(n=>Qingwan.actor().phase===n,phase);
    const photo=async name=>{
      if(!out)return;
      await page.screenshot({path:path.join(out,hero+'-'+name+'.png')});
    };
    // 12 格布局的左、右边缘。通过点击控制角色，使用自然时间成熟。
    const visit=async (i,sign,harvest)=>{
      const {x,y}=await center(i);
      const side=sign>0?'right':'left';
      const phases=harvest?['gather','basket']:['sow','water'];
      await page.evaluate(({phases,capture})=>{
        window.photos={};window.pending=phases;window.poses=[];window.capture=capture;
      },{phases,capture:!!out});
      await page.mouse.click(x,y);
      await page.mouse.move(50,880);
      await page.waitForFunction(()=>!window.pending.length,null,{timeout:12000});
      const poses=await page.evaluate(()=>window.poses);
      assert.deepEqual(poses.map(p=>p.phase),phases);
      for(const pos of poses){
        assert.equal(pos.facing,sign,hero+' '+pos.phase+' '+side);
        assert.equal(pos.away,false);
        assert.equal(Math.sign(x-(pos.x-56)),sign);
        assert.ok(pos.y-12.5<y);
        if(out){
          const data=await page.evaluate(phase=>photos[phase],pos.phase);
          fs.writeFileSync(path.join(out,hero+'-'+side+'-'+pos.phase+'.png'),Buffer.from(data,'base64'));
        }
      }
    };
    await visit(8,1,false);
    await visit(3,-1,false);
    await page.waitForFunction(()=>Farm.state.plots[3] && !Farm.remaining(Farm.state.plots[3]),null,{timeout:12000});
    await visit(3,-1,true);
    await visit(8,1,true);
    assert.equal(await page.evaluate(()=>Farm.state.inventory.wheat),2);
    await page.mouse.click(704,252);
    await page.waitForFunction(()=>Qingwan.actor().away && Qingwan.actor().phase==='walk');
    await photo('away');
    await wait('idle');
    const seen=await page.evaluate(()=>window.framesSeen);
    const walks=new Set();
    for(const f of seen){
      const rear=f.name==='back.png',oldStep=f.name.endsWith('-field.png');
      assert.equal(rear,f.away);
      assert.equal(oldStep?-f.flip:f.flip,f.facing);
      if(rear)assert.equal(f.row,hero==='boy'?0:1);
      if(f.phase==='walk' && f.route.length){
        const dx=f.route[0].x-f.x,dy=f.route[0].y-f.y;
        if(Math.abs(dx)>.1*Math.hypot(dx,dy))assert.equal(f.facing,Math.sign(dx));
        assert.equal(rear,dy<-.24*Math.abs(dx),JSON.stringify(f));
        walks.add([f.facing,rear].join('/'));
      }
    }
    assert.equal(walks.size,4,'须覆盖左右各两种斜向步态');
    assert.deepEqual(errors,[]);
    return {hero,frames:seen.length,directions:[...walks],pass:true};
  }finally{await page.close();}
}
(async()=>{
  const browser=await chromium.launch();
  try{
    const report={version:browser.version(),runs:await Promise.all(['boy','girl'].map(h=>run(browser,h)))};
    console.log(report);
    if(out)fs.writeFileSync(path.join(out,'facing.json'),JSON.stringify(report,null,2)+'\n');
  }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

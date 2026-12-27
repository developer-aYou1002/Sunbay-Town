// WORK-043 · 标题、换装、三处地图、客厅、种收、丰收节。触控驱动，记录实际绘制的帧。
'use strict';
const {entry}=require('./target.cjs');
const {pathToFileURL}=require('node:url');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine='chromium',out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const viewport=engine==='chromium'?{width:667,height:375}:{width:1024,height:768};
  const report={engine,version:browser.version(),viewport,suits:[],errors:[],pass:false};
  const page=await browser.newPage({viewport,offline:true,isMobile:true,hasTouch:true});
  page.setDefaultTimeout(14000);
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push(r.url());});
  const state=()=>page.evaluate(()=>Farm.state);
  const raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const tap=async(...names)=>{for(const id of names)await page.locator('#'+id).tap();};
  const map=async id=>{
    const p=await page.evaluate(k=>typeof k==='number'?Qingwan.center(k):Qingwan.site(k),id);
    assert.equal(await page.evaluate(p=>document.elementFromPoint(p.x,p.y)?.id,p),'world');
    await page.touchscreen.tap(p.x,p.y);
  };
  const shot=async name=>{
    await page.screenshot({path:path.join(out,name+'.png')});
    const bad=await page.evaluate(()=>[...document.querySelectorAll('#panel,#heading,#panel button,#hud button')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width && (r.left<0||r.top<0||r.right>innerWidth+1||r.bottom>innerHeight+1||(el.tagName==='BUTTON'&&!el.querySelector('.worn,.pin')&&!el.matches('.square')&&el.scrollWidth>el.clientWidth+2));
    }).map(el=>el.id));
    assert.deepEqual(bad,[],name);
  };
  async function resume(){
    await page.reload();await page.locator('#titleMenu').waitFor();assert.equal(await state(),null);
    await tap('continueFarm');await page.locator('#hud').waitFor();
  }
  async function retry(id){
    const before=await raw();
    await page.evaluate(()=>window.deny=true);await tap(id);
    assert.match(await page.locator('#toast').innerText(),/保存失败/);
    assert.equal(await raw(),before);
    await page.evaluate(()=>window.deny=false);await tap(id);
    assert.notEqual(await raw(),before);
  }
  const advance=ms=>page.evaluate(ms=>sessionStorage.now=String(Date.now()+ms),ms);
  try{
    // 经营时间单独控制，动作仍走实际动画。只观察绘图调用，不替换游戏动作。
    await page.addInitScript(()=>{
      Date.now=()=>Number(sessionStorage.now||1800000000000);
      const write=Storage.prototype.setItem,draw=CanvasRenderingContext2D.prototype.drawImage;
      Storage.prototype.setItem=function(...args){
        if(window.deny&&this===localStorage)throw Error('quota');
        return write.apply(this,args);
      };
      window.seen=[];
      CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
        const id=img.dataset?.sheet||img.src?.split('/').pop().replace('.png','');
        if(this.canvas.id==='world'&&/^(back|(boy|girl)-(actions|turns|daily|sport|knit|petal|breeze|gala))$/.test(id)){
          const {phase,heading,aim,away}=Qingwan.actor();
          const place=Qingwan.abroad()?'street':Qingwan.inside()?'market':'yard';
          seen.push({id,phase,place,away,turn:heading!==aim,x:args[0],y:args[1],side:Math.sign(this.getTransform().a)});
        }
        return draw.call(this,img,...args);
      };
    });
    await page.goto(pathToFileURL(entry('main')).href);
    for(const hero of ['girl','boy']){
      if(hero==='boy')await tap('settings','goTitle');
      await tap('newFarm',hero,'start');
      if(hero==='boy')await tap('confirmStart');
      assert.equal((await state()).hero,hero);
      assert.ok(await page.locator('#festival').isHidden());
      // 隔离的 v8 后期存档，站前街通车，保留普通花卷单。
      await page.evaluate(()=>{
        const s=JSON.parse(JSON.stringify(Farm.state));
        Object.assign(s,{version:8,coins:60,completed:1,xp:10,level:2,baked:true,
          workshops:{mill:[],stove:[],coop:[]},unlocks:{orders:true,expansion:true},
          order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
        s.layout=Homestead.initial();s.plots=Array(13).fill(null);s.town={bridge:true,vendor:true,baker:true,fountain:true,sown:2,bought:2};
        Object.assign(s.inventory,{wheat:2,carrot:2,flour:1});
        s.street={stage:6,readyAt:0,trays:1,supplied:1,trips:1,shipments:1};
        localStorage.setItem(Farm.key,JSON.stringify(s));
      });
      const old=await raw();await resume();const start=await state();
      assert.equal(start.version,9);assert.equal(await raw(),old);
      await tap('wardrobe','try-knit');await shot(hero+'-rack');await tap('keepSuit');
      assert.equal(await raw(),old);
      // 带齐三个系列的服装存档，核对两位主角的所有动作和场景。
      await page.evaluate(()=>{
        const s=JSON.parse(JSON.stringify(Farm.state));
        s.garden={stage:2,coupon:false,rev:150,delivered:16,wraps:[0,0],gifts:0,stems:[0,0,0],pots:[null,null,null]};
        s.style={base:0,purchases:['petal','breeze','gala']};
        localStorage.setItem(Farm.key,JSON.stringify(s));
      });
      await resume();await tap('wardrobe');await shot(hero+'-all');await tap('toTailor');
      await shot(hero+'-store');await tap('leaveShop');
      for(const suit of ['daily','sport','knit','petal','breeze','gala','farmer']){
        const name=hero+'-'+suit;
        console.log(name);
        await tap('wardrobe','try-'+suit);
        if(suit==='daily')await retry('wear');else await tap('wear');
        if(suit==='knit')await resume();
        assert.equal((await state()).outfit,suit);
        assert.equal(await page.locator('#portrait').getAttribute('data-suit'),name);
        await tap('neighbors','enterHome');
        assert.equal(await page.locator('.roomActor').getAttribute('data-suit'),name);
        await shot(name+'-room');await tap('leaveRoom');
        await page.evaluate(()=>window.seen=[]);
        // 先走向田埂下方再折返。连续换装时角色可能就在上次收获点，不能靠过桥前的瞬间取样。
        const lawn=await page.evaluate(()=>{
          const a=Qingwan.center(8),r=Qingwan.center(4).x-a.x;
          return {x:a.x-r*.4,y:a.y+r*1.5};
        });
        await page.touchscreen.tap(lawn.x,lawn.y);
        await page.waitForFunction(()=>seen.some(f=>f.phase==='walk'&&!f.away)&&Qingwan.actor().phase==='idle');
        await map(8);
        const wait=phase=>page.waitForFunction(phase=>seen.some(p=>p.phase===phase),phase);
        await wait('sow');await wait('water');await shot(name+'-field');
        await advance(11000);await map(8);await wait('gather');await wait('basket');await shot(name+'-basket');
        await map('bridge');await page.waitForFunction(()=>seen.some(p=>p.place==='market'&&p.phase==='walk'));
        await shot(name+'-market');await tap('street');
        await page.waitForFunction(()=>seen.some(p=>p.place==='street'&&p.phase==='walk'));
        await shot(name+'-street');await tap('returnYard');
        const frames=await page.evaluate(()=>seen);
        for(const f of frames)assert.ok(suit==='farmer'?['back',hero+'-actions',hero+'-turns'].includes(f.id):f.id===name,JSON.stringify(f));
        assert.ok(frames.some(f=>f.turn),name+' 转身');
        assert.ok(frames.some(f=>f.phase==='walk'&&f.away),name+' 斜后');
        assert.ok(frames.some(f=>f.phase==='walk'&&!f.away),name+' 斜前');
        const phases=['sow','water','gather','basket'];
        const poses=phases.map(k=>frames.find(f=>f.phase===k));
        assert.equal(new Set(poses.map(f=>[f.x,f.y].join('/'))).size,4);
        report.suits.push({name,frames:frames.length,poses,turn:frames.find(f=>f.turn),
          rear:frames.find(f=>f.away&&f.phase==='walk'),front:frames.find(f=>!f.away&&f.phase==='walk')});
      }
      const saved=await raw();await tap('festival','laterFeast');assert.equal(await raw(),saved);
      await tap('festival');await retry('startFeast');await shot(hero+'-open');
      await tap('feast-vendor');await shot(hero+'-risk');
      assert.match(await page.locator('#content').innerText(),/备货/);
      await tap('backFeast','feast-carpenter');await retry('sendFeast');
      await resume();await tap('festival','feast-carpenter');
      assert.equal(await page.locator('#sendFeast').count(),0);
      await tap('backFeast','feast-baker','sendFeast','feast-vendor');await retry('sendFeast');
      await shot(hero+'-done');const done=await state();
      assert.equal(done.coins,101);assert.deepEqual(done.order,start.order);assert.deepEqual(done.street,start.street);
      assert.equal(done.completed,start.completed);
      for(const id of ['carpenter','vendor','baker'])assert.equal(done.life.friends[id].points,1);
      await resume();assert.deepEqual(await state(),done);
      await tap('festival','startFeast','feast-baker','sendFeast');
      assert.match(await page.locator('.tracker').innerText(),/丰收节.*0 \/ 1/);
      await tap('returnOrder','endFeast','stayFeast','endFeast','finishFeast');
      await tap('startFeast','feast-vendor');await advance(300000);
      await page.locator('#startFeast').waitFor();await shot(hero+'-expired');
      await tap('startFeast','laterFeast');await advance(305000);await resume();
      const missed=await state();assert.equal(missed.festival.closed,true);
      assert.deepEqual({...missed,festival:null},{...done,festival:null});
      await tap('festival','startFeast','laterFeast');await map('bridge');await tap('street');await map('depot');
      await tap('route-grain','streetGo');
      assert.equal((await state()).coins,123);assert.equal((await state()).street.shipments,2);
      await tap('returnYard','order');await shot(hero+'-order');await tap('close');
    }
    const coins=(await state()).coins;
    await tap('profile','myDiary','dailyGift');await shot('diary');
    assert.equal((await state()).coins,coins+1);
    assert(await page.locator('#dailyGift').isDisabled());
    await advance(86400000);
    await page.waitForFunction(()=>!document.querySelector('#dailyGift').disabled);
    await tap('dailyGift','taskBack','wander');await resume();
    assert.equal((await state()).coins,coins+2);
    assert.deepEqual(report.errors,[]);report.pass=true;
  }finally{
    if(!report.pass)await page.screenshot({path:path.join(out,'error.png')}).catch(()=>{});
    fs.writeFileSync(path.join(out,'festival.json'),JSON.stringify(report,null,2)+'\n');
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

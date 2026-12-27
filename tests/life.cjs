// WORK-040 · 断网横屏，两岸、居民事件和客厅。用隔离 v5 档与可控时钟覆盖边界。
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url'),{entry}=require('./target.cjs');
const [engine='chromium',out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const b=await require('playwright-core')[engine].launch();
  const viewport=engine==='chromium'?{width:667,height:375}:{width:844,height:390};
  const page=await b.newPage({viewport,offline:true,hasTouch:true,isMobile:true,deviceScaleFactor:1.5});
  page.setDefaultTimeout(6000);
  const report={engine,version:b.version(),viewport,steps:[],errors:[],pass:false};
  const step=text=>{report.steps.push(text);console.log(text);};
  page.on('pageerror',e=>report.errors.push(e.message));
  page.on('request',r=>{if(!r.url().startsWith('file:'))report.errors.push(r.url());});
  const tap=async(...ids)=>{for(const id of ids)await page.locator('#'+id).tap();};
  const raw=()=>page.evaluate(()=>localStorage.getItem(Farm.key));
  const state=()=>page.evaluate(()=>Farm.state);
  const shot=async name=>{await page.screenshot({path:path.join(out,name+'.png')});};
  const same=async(...ids)=>{const before=await raw();await tap(...ids);assert.equal(await raw(),before);};
  const deny=async id=>{
    const old=await state();
    await page.evaluate(()=>window.deny=true);await same(id);
    assert.match(await page.locator('#toast').textContent(),/保存失败/);
    assert.deepEqual(await state(),old);await page.evaluate(()=>window.deny=false);
  };
  const reload=async()=>{
    const before=await state();await page.reload();await page.locator('#titleMenu').waitFor();
    assert.equal(await state(),null);
    await tap('continueFarm');await page.locator('#neighbors').waitFor();
    assert.deepEqual(await state(),before);
  };
  const hit=async id=>{
    const p=await page.evaluate(k=>typeof k==='string'?Qingwan.site(k):Qingwan.center(k),id);
    await page.touchscreen.tap(p.x,p.y);
  };
  const fit=async()=>{
    const bad=await page.evaluate(()=>[...document.querySelectorAll('#heading,#panel,button')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width && (r.x<0 || r.y<0 || r.bottom>innerHeight || r.right>innerWidth);
    }).map(el=>el.id));
    assert.deepEqual(bad,[]);
  };
  const advance=async ms=>{await page.evaluate(n=>window.now+=n,ms);await page.waitForTimeout(180);};
  try{
    await page.addInitScript(()=>{
      const write=Storage.prototype.setItem;
      Storage.prototype.setItem=function(k,v){
        if(window.deny)throw Error('quota');
        write.call(this,k,v);
      };
      window.now=1800000000000;Date.now=()=>window.now;
    });
    await page.goto(pathToFileURL(entry('main')).href);
    await tap('newFarm','girl','start','neighbors');await fit();await shot('01-start');
    await same('meet-carpenter','close');
    await page.evaluate(()=>{
      const s=structuredClone(Farm.state);
      delete s.life;delete s.inventory.fish;
      s.version=5;s.completed=1;s.xp=10;s.level=2;s.plots=Array(13).fill(null);s.baked=true;
      s.layout=Homestead.initial(true);s.layout.sites.mill={x:1360,y:960};
      s.unlocks={orders:true,expansion:true};
      s.order={client:'面点师',id:2,coins:24,xp:5,items:{wheat:2,carrot:2}};
      s.workshops={mill:[{id:1,item:'flour',start:window.now}],coop:[],stove:[]};s.nextJob=2;
      s.town={bridge:true,vendor:true,fountain:true,baker:true,bought:4,sown:4};
      Object.assign(s.inventory,{wheat:7,carrot:4,cosmos:2});
      localStorage.setItem(Farm.key,JSON.stringify(s));
    });
    const original=await raw();
    await page.reload();await tap('continueFarm');
    assert.equal((await state()).version,9);assert.equal(await raw(),original);
    await same('neighbors','meet-carpenter','story','hold','close');
    await same('order','replace','offer-timber','close');
    await hit('home');await tap('piece-1');await same('space-3','space-7','leaveRoom');
    await tap('piece-1','space-7');await deny('saveRoom');await tap('saveRoom','leaveRoom');
    await reload();assert.equal((await state()).life.room[1],7);
    step('v5 入户、取消换单与试摆无写入。房间写失败后可原地重试、重进。');
    await hit(0);
    await advance(10000);await hit(0);
    assert.equal((await state()).inventory.wheat,8);assert.equal((await state()).inventory.flour,1);
    await reload();
    for(const [index,id] of ['carpenter','vendor','baker'].entries()){
      const meet='meet-'+id;
      await tap('neighbors',meet);await fit();await deny('talk');await tap('talk');
      await same('talk','gift');
      if(id==='baker'){
        assert.equal(await page.locator('#hold').innerText(),'留给订单');
        await shot('reserve');
      }
      await same('hold');await tap('gift');await deny('give');await tap('give');
      await same('story','hold');await tap('story');await deny('give');await tap('give');
      await shot(id+'-step');await reload();
      assert.equal((await state()).life.friends[id].step,1);
      await tap('neighbors',meet,'story','give');
      assert.equal((await state()).life.friends[id].points,5);
      await same('story','later','story');await shot(id+'-decision');await fit();
      await deny('two');await tap('two');await shot(id+'-reward');
      await tap('decorate','space-'+[8,9,0][index]);
      await fit();await tap('saveRoom');await shot(id+'-room');await tap('leaveRoom');
      await reload();await same('neighbors',meet,'story','later','close');
      assert.equal((await state()).life.friends[id].choice,2);
      step(id+' 闲聊、赠礼、委托两段、故事分支、家具入屋与重载，取消及失败无重复。');
    }
    assert.deepEqual((await state()).life.room,[1,7,3,8,9,0]);
    await tap('neighbors','enterHome','piece-5','storePiece','saveRoom');await reload();
    assert.equal((await state()).life.room[5],-1);
    await hit('home');await tap('piece-5','space-0','saveRoom','leaveRoom');
    await hit('bridge');
    const walk=await page.evaluate(()=>{
      const time=Farm.sky().next-5200;
      const walkers=SunbayDay.locals(Farm.state,true,time,false);
      const stopped=SunbayDay.locals(Farm.state,true,time,true);
      return [walkers.map(a=>a.id),walkers.every(a=>a.mode==='walk'),stopped.every(a=>a.mode!=='walk')];
    });
    assert.deepEqual(walk,[['vendor','baker'],true,true]);
    for(let i=0;i<4;i++){
      if(i)await advance(75000);
      if(i===1 || i===3){
        const [x,y]=i===1?[681,584]:[1452,462];
        const target=await page.evaluate(([x,y])=>Qingwan.screen({x,y:y-70}),[x,y]);
        await page.touchscreen.tap(target.x,target.y);
        assert.equal(await page.locator('#heading').innerText(),i===1?'摊主的日常':'面点师的日常');
        await same('close');
        await page.waitForFunction(()=>Qingwan.actor().phase==='idle');
        const foot=await page.evaluate(()=>Qingwan.actor());
        assert.ok(Math.abs(foot.x-x)>90 && foot.y>y+90,'面谈后应站在街坊身侧');
      }
      await shot('market-'+i);
      await tap('neighbors');await fit();await shot('day-'+i);
      const text=await page.locator('#content').innerText();
      assert.ok(text.includes(['清晨','午后','黄昏','夜晚'][i]));
      await tap('close');
    }
    await tap('returnYard');await hit(1);await advance(10000);await hit(1);
    assert.equal((await state()).inventory.wheat,4);
    await shot('rain');
    await tap('neighbors','meet-vendor');
    assert.equal(await page.locator('#gift').isDisabled(),true);
    await advance(65000);
    await page.waitForFunction(()=>!document.getElementById('gift').disabled);
    await tap('talk');await same('talk','gift','hold','close');
    assert.equal((await state()).life.friends.vendor.points,6);
    step('点按地图上的街坊后停在身侧。对话框跨日时重开赠礼，取消未扣，重复闲聊只有首句计分。');
    await reload();
    assert.deepEqual((await state()).life.room,[1,7,3,8,9,0]);
    step('四时段街坊作息、雨中种收、收回与复摆。重进保持所有权和位置。');
    assert.deepEqual(report.errors,[]);report.pass=true;
  }finally{
    if(!report.pass)await shot('failure');
    fs.writeFileSync(path.join(out,'life.json'),JSON.stringify(report,null,2)+'\n');
    await b.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

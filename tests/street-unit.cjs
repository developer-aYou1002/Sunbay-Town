// WORK-042 · v7 进度只读迁移，站前街操作和队列结算共用一次写入。
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {dir}=require('./target.cjs');
const source=['paths','layout','craft','farm'].map(n=>fs.readFileSync(path.join(dir('main'),n+'.js'),'utf8')).join('\n');
const plain=v=>JSON.parse(JSON.stringify(v));
function ok(r){assert.equal(r.ok,true,r.error);return r.state;}
function fixture(){
  const env={now:1800000000000,raw:null,deny:false};
  function open(){
    const window={localStorage:{
      getItem:k=>k==='qingwan.farm.main'?env.raw:env[k]??null,
      setItem(k,v){if(env.deny)throw Error('quota');if(k==='qingwan.farm.main')env.raw=v;else env[k]=v;},
      removeItem(k){if(k==='qingwan.farm.main')env.raw=null;else delete env[k];}
    }};
    vm.runInNewContext(source,{window,performance,Date:class extends Date{static now(){return env.now;}}});
    return window.Farm;
  }
  const f=open();
  f.load();ok(f.start('boy'));require('./legacy-yard.cjs').legacy(f);ok(f.plant([0,1,2,3],'wheat'));env.now+=10000;
  ok(f.harvest([0,1,2,3]));ok(f.deliver(1));ok(f.expand(12));
  const old=plain(f.state);
  old.version=7;old.coins=110;old.baked=true;old.nextJob=2;
  old.workshops={mill:[],coop:[],stove:[{id:1,item:'pancake',start:env.now,grade:2,double:true}]};
  Object.assign(old.inventory,{cosmos:3,wheat:10,fish:2,flour:1});
  old.town={bridge:true,bought:3,sown:3,vendor:false,fountain:false,baker:false};
  env.raw=JSON.stringify(old);ok(f.load());
  const doIt=(id,stamp=f.receipt(f.state))=>f.operate(id,stamp);
  const run=id=>ok(doIt(id));
  return {f,env,old,open,doIt,run};
}
test('v7 在制双份、原订单和住宅无损继承，施工和离线结算一起回滚，跨页旧档不覆盖',()=>{
  const {f,env,old,open,doIt}=fixture();
  assert.deepEqual(plain(f.state),{...old,version:9});assert.equal(env.raw,JSON.stringify(old));
  const stale=open();ok(stale.load());env.now+=6100;env.deny=true;
  assert.match(doIt('nursery').error,/保存失败/);assert.equal(env.raw,JSON.stringify(old));
  env.deny=false;const s=ok(doIt('nursery'));
  assert.equal(s.inventory.pancake,2);assert.equal(s.kitchen.perfect,2);assert.equal(s.coins,104);
  assert.match(stale.operate('nursery',0).error,/其他页面/);
  assert.deepEqual(plain(ok(open().load())),plain(s));
});
function unlock(f,run){
  run('nursery');ok(f.invite('vendor'));run('cafe');ok(f.restoreFountain());run('coach');
  ok(f.invite('baker'));run('welcome');run('depot');
}
test('按繁荣度逐项推进，旧住宅不强拆，缺钱、缺货和越级申请不扣款',()=>{
  const {f,old,env,doIt,run}=fixture();
  const check=(n,...ids)=>{
    assert.equal(f.prosperity(f.state),n);
    const raw=env.raw;
    for(const id of ids)assert.equal(doIt(id).ok,false,id);
    assert.equal(raw,env.raw);
  };
  check(2,'cafe','tram','solar','sow','reap','supply','welcome','grain','__proto__');
  run('nursery');check(3,'nursery','cafe');ok(f.invite('vendor'));
  check(4,'supply');run('cafe');check(5,'coach');ok(f.restoreFountain());run('coach');
  check(7,'depot');run('welcome');check(8,'depot');ok(f.invite('baker'));
  check(9,'grain');run('depot');check(10,'tram');run('fresh');check(11,'fresh');
  run('tram');run('solar');check(13,'solar','tram');assert.deepEqual(plain(f.state.layout),old.layout);
  old.coins=5;env.raw=JSON.stringify(old);ok(f.load());check(2,'nursery');
  old.town.bridge=false;old.town.sown=old.town.bought=old.inventory.cosmos=0;
  env.raw=JSON.stringify(old);ok(f.load());check(0,'nursery','grain');
});
test('重进、跨页面、写失败和同凭单重复操作只收支一次，另开新单可重复经营',()=>{
  const {f,env,open,doIt,run}=fixture();
  unlock(f,run);env.now+=7000;ok(f.settle());
  const before=plain(f.state),other=open();ok(other.load());
  const once=(id,delta)=>{
    const stamp=f.receipt(f.state),old=env.raw,coins=f.state.coins;
    env.deny=true;assert.match(doIt(id,stamp).error,/保存失败/);env.deny=false;
    assert.equal(env.raw,old);assert.equal(f.state.coins,coins);
    run(id);const raw=env.raw;assert.equal(f.state.coins,coins+delta);
    assert.equal(doIt(id,stamp).ok,false);ok(f.load());assert.equal(doIt(id,stamp).ok,false);
    assert.equal(env.raw,raw);
  };
  once('grain',16);assert.match(other.operate('snack',other.receipt(other.state)).error,/其他页面/);
  once('tram',-16);once('grain',22);once('fresh',24);
  once('snack',38);assert.equal(f.kitchen(f.state).perfect,2);
  once('snack',38);assert.equal(f.kitchen(f.state).perfect,1);
  once('welcome',14);once('supply',9);once('solar',-10);
  assert.equal(f.state.street.shipments,5);assert.equal(f.state.inventory.wheat,0);
  for(const k of ['order','layout','life','completed','xp','book','workshops'])assert.deepEqual(plain(f.state[k]),before[k]);
});
test('温室离线成熟需手动收取，供电不改在种时间，下一盘六秒，回拨、重复和失败不多收',()=>{
  const {f,env,run,doIt}=fixture();unlock(f,run);run('grain');run('tram');run('sow');
  const end=f.state.street.readyAt,wheat=f.state.inventory.wheat;assert.equal(end-env.now,8000);
  run('solar');assert.equal(f.state.street.readyAt,end);assert.equal(doIt('sow').ok,false);
  env.now=end-1;ok(f.load());assert.equal(doIt('reap').ok,false);
  env.now+=86400000;ok(f.load());assert.equal(f.state.inventory.wheat,wheat);
  env.deny=true;assert.match(doIt('reap').error,/保存失败/);env.deny=false;
  run('reap');assert.equal(doIt('reap').ok,false);assert.equal(f.state.inventory.wheat,wheat+4);
  run('sow');assert.equal(f.state.street.readyAt-env.now,6000);env.now-=5000;
  assert.equal(doIt('reap').ok,false);env.now+=11000;run('reap');
  assert.equal(f.state.inventory.wheat,wheat+8);assert.equal(f.state.street.trays,2);
});
test('无效车站数据不降级，保留旧清档标记和损坏档原文',()=>{
  const {f,env,run}=fixture();unlock(f,run);run('grain');run('tram');
  const s=plain(f.state);
  for(const patch of [{stage:7},{stage:0},{stage:2},{trips:0},{shipments:0},{readyAt:-1},
    {readyAt:1e20},{trays:.5},{trips:55},{supplied:'0'},{coins:999}]){
    const raw=env.raw=JSON.stringify({...s,street:{...s.street,...patch}});
    assert.equal(f.load().status,'broken');assert.equal(env.raw,raw);
  }
  env.raw=JSON.stringify({version:7,cleared:true});assert.equal(f.load().status,'new');
  assert.equal(f.prepareStart().overwrite,false);
});

test('首盘八秒，未供电的后续麦苗十二秒。收麦失败不能跳过首盘',()=>{
  const {f,env,run,doIt}=fixture();run('nursery');run('sow');
  assert.equal(f.state.street.readyAt-env.now,8000);
  env.now+=7999;assert.equal(doIt('reap').ok,false);
  env.now++;run('reap');run('sow');
  assert.equal(f.state.street.readyAt-env.now,12000);
});
test('WORK-067 候补保留旧时刻，切换供电不重排，常用线路和合并供货不重放',()=>{
  const {f,env,run,doIt,open}=fixture();
  unlock(f,run);run('fresh');run('tram');run('sow');
  const first=f.state.street.readyAt;
  run('queueTray');run('solar');
  assert.equal(f.state.street.readyAt,first);
  assert.equal(f.state.avenue.next,first+12000);
  assert.equal(doIt('queueTray').ok,false);
  run('grid-stove');const end=f.finish(f.state.workshops.stove[0]);
  run('grid-mill');assert.equal(f.finish(f.state.workshops.stove[0]),end);
  env.now=first;run('reap');assert.equal(f.state.street.readyAt,first+12000);
  env.now+=12000;run('again');assert.equal(f.state.street.readyAt,env.now+6000);
  run('pin-snack');assert.equal(ok(open().load()).avenue.route,'snack');
  const before=f.state,stamp=f.receipt(before);
  run('batchSupply');assert.equal(f.state.coins,before.coins+45);
  assert.equal(doIt('batchSupply',stamp).ok,false);
  assert.equal(f.prosperity(f.state),13);
});

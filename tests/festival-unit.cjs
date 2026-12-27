// WORK-043 · 旧主线进度、换装、节庆凭单和离线边界。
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
  const f=open();f.load();ok(f.start('girl'));require('./legacy-yard.cjs').legacy(f);
  assert.equal(f.gather('start',0).ok,false);
  const ids=Array.from({length:12},(_,i)=>i);
  ok(f.plant(ids,'wheat'));env.now+=10000;ok(f.harvest(ids));ok(f.deliver(1));ok(f.expand(12));ok(f.build('mill'));
  const old=plain(f.state);
  old.version=8;old.coins=80;old.baked=true;old.nextJob=2;
  old.workshops={mill:[{id:1,item:'flour',start:env.now}],coop:[],stove:[]};
  Object.assign(old.inventory,{wheat:10,carrot:4,fish:2,flour:1});
  old.town={bridge:true,bought:2,sown:2,vendor:true,fountain:true,baker:true};
  old.street={stage:6,readyAt:env.now+6000,trays:2,supplied:1,trips:1,shipments:2};
  env.raw=JSON.stringify(old);ok(f.load());
  return {f,env,old,open};
}
test('v8 同源迁移，换装失败、重进和恢复不动订单、生产与站前街',()=>{
  const {f,env,old,open}=fixture();
  assert.deepEqual(plain(f.state),{...old,version:9});
  assert.equal(f.outfit(f.state),'farmer');
  for(const k of ['__proto__','missing',null,{},['sport']])assert.equal(f.wear(k).ok,false);
  env.deny=true;assert.equal(f.wear('daily').ok,false);
  assert.equal(env.raw,JSON.stringify(old));env.deny=false;
  const looks=[];
  for(const k of ['daily','sport','knit','farmer']){
    const s=ok(f.wear(k));
    if(k!=='farmer')looks.push(k);
    assert.deepEqual(plain(s),{...old,version:9,outfit:k,
      square:{back:false,pin:0,last:0,wish:'',display:'',looks,color:0}});
    assert.equal(f.outfit(ok(open().load())),k);
  }
});
test('每单失写重试、重复交货、跨页与重载均只记一次，末单含全席奖，普通单独立',()=>{
  const {f,env,open,old}=fixture(),other=open();ok(other.load());
  const act=(id,round,delta)=>{
    const before=env.raw,coins=f.state.coins;
    env.deny=true;assert.match(f.gather(id,round).error,/保存失败/);env.deny=false;
    assert.equal(env.raw,before);assert.equal(f.state.coins,coins);
    ok(f.gather(id,round));const after=env.raw;
    assert.equal(f.state.coins,coins+delta);
    assert.equal(f.gather(id,round).ok,false);ok(f.load());
    assert.equal(f.gather(id,round).ok,false);assert.equal(env.raw,after);
  };
  act('start',0,0);assert.match(other.gather('start',0).error,/其他页面/);
  act('carpenter',1,7);act('vendor',1,10);env.now+=6000;
  act('baker',1,24);
  assert.equal(f.state.inventory.flour,1);
  assert.equal(f.festivalPhase(f.state),'done');
  for(const key of ['book','order','xp','replaced','street','layout','completed'])
    assert.deepEqual(plain(f.state[key]),old[key]);
  for(const id of Object.keys(f.residents))assert.equal(f.state.life.friends[id].points,old.life.friends[id].points+1);
  act('start',1,0);assert.equal(f.gather('baker',1).ok,false);
  act('baker',2,12);act('vendor',2,10);act('carpenter',2,19);
  ok(f.deliver(old.order.id));ok(f.operate('reap',f.receipt(f.state)));
  assert.equal(f.state.coins,old.coins+82+old.order.coins);
});
test('过期前一毫秒仍可参与，到点和回拨均封存。失写不扣货，重开不补发',()=>{
  const {f,env,old}=fixture();ok(f.gather('start',0));
  env.now+=f.festivalTime-1;ok(f.gather('carpenter',1));
  env.now++;const raw=env.raw;
  env.deny=true;assert.equal(f.load().ok,false);assert.equal(env.raw,raw);
  env.deny=false;ok(f.load());
  assert.equal(f.gather('vendor',1).ok,false);env.now-=5;
  assert.equal(f.festivalPhase(ok(f.load())),'missed');
  ok(f.gather('start',1));env.now--;ok(f.settle());env.now+=100;
  assert.equal(f.festivalPhase(f.state),'missed');
  ok(f.gather('start',2));ok(f.gather('end',3));
  assert.equal(f.state.coins,old.coins+7);assert.equal(f.state.inventory.carrot,4);
  assert.deepEqual(plain(f.state.order),old.order);
});
test('材料不足、未知街坊、错场、重复开场均拒绝，未交单的场次自然错过',()=>{
  const {f,env,old}=fixture();old.inventory.carrot=0;env.raw=JSON.stringify(old);ok(f.load());
  ok(f.gather('start',0));const raw=env.raw;
  for(const args of [['vendor',1],['carpenter',0],['start',1],['end',2],['__proto__',1]])
    assert.equal(f.gather(...args).ok,false);
  assert.equal(env.raw,raw);
  env.now+=86400000;ok(f.load());
  assert.equal(f.state.coins,old.coins);assert.equal(f.festivalPhase(f.state),'missed');
  assert.equal(f.state.inventory.flour,2);
  ok(f.operate('grain',f.receipt(f.state)));assert.equal(f.state.coins,old.coins+22);
});
test('坏服装、伪造或重复的节庆凭单不覆盖原文，保留 v8 清档标记',()=>{
  const {f,env}=fixture();ok(f.gather('start',0));ok(f.gather('carpenter',1));
  const s=plain(f.state);
  for(const patch of [{outfit:'alien'},{version:8},...[
    {served:['vendor']},{served:['carpenter','carpenter']},{served:['ghost']},{start:-1},{round:0},{closed:0}
  ].map(a=>({festival:{...s.festival,...a}}))]){
    const raw=env.raw=JSON.stringify({...s,...patch});assert.equal(f.load().status,'broken');assert.equal(env.raw,raw);
  }
  env.raw=JSON.stringify({version:8,cleared:true});assert.equal(f.load().status,'new');
});

test('WORK-066 老居民直接入住，三款免费穿搭解锁展示，非法选择与写失败不改档',()=>{
  const {f,env,open}=fixture();
  assert.equal(f.district(f.state,'lodging'),2);
  assert.equal(f.district(f.state,'tailor'),0);
  const before=env.raw;
  for(const [key,value] of [['color',1],['display','daily'],['wish','__proto__'],['pin',3],['looks',['sport']],['back',false]]){
    assert.equal(f.setSquare(key,value).ok,false);
    assert.equal(env.raw,before);
  }
  for(const [id,tier] of [['sport',1],['farmer',1],['sport',1],['knit',1],['daily',2]]){
    assert.equal(f.district(ok(f.wear(id)),'tailor'),tier);
  }
  const dressed=env.raw;
  env.deny=true;
  assert.equal(f.setSquare('display','daily').ok,false);
  env.deny=false;
  assert.equal(f.setSquare('display','gala').ok,false);
  assert.equal(env.raw,dressed);
  ok(f.setSquare('display','daily'));
  const saved=ok(open().load());
  assert.equal(saved.square.display,'daily');
  assert.equal(saved.coins,80);
  assert.equal(f.diamonds(saved),0);
});

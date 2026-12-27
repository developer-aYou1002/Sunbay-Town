// WORK-040 · 复用游戏的存储和结算代码，隔离时间、历史档和失败写入。
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {dir}=require('./target.cjs');
const src=['paths','layout','craft','farm'].map(n=>fs.readFileSync(path.join(dir('main'),n+'.js'),'utf8')).join('\n');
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
    vm.runInNewContext(src,{window,Date:class extends Date{static now(){return env.now;}},performance});
    return window.Farm;
  }
  const f=open();f.load();ok(f.start('girl'));require('./legacy-yard.cjs').legacy(f);
  ok(f.plant([0,1,2,3],'wheat'));env.now+=10000;
  ok(f.harvest([0,1,2,3]));ok(f.deliver(1));ok(f.expand(12));
  const old=plain(f.state);
  delete old.life;delete old.inventory.fish;old.version=5;old.baked=true;old.layout.level=2;
  old.town={bridge:true,vendor:true,fountain:true,baker:true,bought:5,sown:4};
  old.workshops={mill:[{id:1,item:'flour',start:env.now}],coop:[],stove:[]};old.nextJob=2;
  Object.assign(old.inventory,{wheat:18,carrot:5,cosmos:3,flour:2,pancake:1});
  old.kitchen={...f.kitchen(old),perfect:1,milled:2,breed:'amber',growth:2,coopLevel:2,breakfast:3,stall:true,sold:1};
  env.raw=JSON.stringify(old);ok(f.load());
  const deny=fn=>{
    const prev=env.raw,s=f.state;
    env.deny=true;assert.match(fn().error,/保存失败/);env.deny=false;
    assert.equal(f.state,s);assert.equal(env.raw,prev);
  };
  const no=fn=>{
    const s=f.state,prev=env.raw;assert.equal(fn().ok,false);
    assert.equal(s,f.state);assert.equal(env.raw,prev);
  };
  return {f,env,open,old,deny,no};
}
test('v5 原位置迁移保留已升级住宅、早餐摊、琥珀鸡、完美饼、集市、订单和队列。首次成功写入才升级',()=>{
  const {f,env,old,open,deny}=fixture();
  const {version,life,...other}=plain(f.state);
  assert.equal(version,9);assert.equal(other.inventory.fish,0);delete other.inventory.fish;assert.deepEqual({...other,version:5},old);assert.equal(env.raw,JSON.stringify(old));
  assert.equal(life.friends.carpenter.points,0);
  env.now+=6000;
  const move=()=>f.furnish(0,0,0);
  deny(move);assert.equal(f.state.inventory.flour,2);
  ok(move());assert.equal(f.state.inventory.flour,3);assert.equal(f.state.kitchen.milled,3);
  assert.deepEqual(plain(ok(open().load())),plain(f.state));
  env.raw=JSON.stringify({version:5,cleared:true});assert.equal(f.load().status,'new');
  assert.equal(f.prepareStart().overwrite,false);
});
test('三人逐笔失败重试、原请求重放、跨页、重进、第二天和时钟回拨都不重复发放',()=>{
  const {f,env,no,deny,open}=fixture();
  for(const [i,id] of Object.keys(f.residents).entries()){
    const friend=()=>f.state.life.friends[id],day=f.sky().day;
    const visit=(a,v,r=f.state.life.revision)=>()=>f.visit(id,a,r,v);
    no(visit('event',1));no(visit('task',1));
    for(const [action,value] of [['talk',day],['gift',day],['task',0],['task',1],['event',2]]){
      const stale=open();ok(stale.load());
      const run=visit(action,value);deny(run);
      const after=ok(run());no(run);no(visit(action,value));
      assert.equal(stale.visit(id,action,stale.state.life.revision,value).ok,false);
      assert.deepEqual(plain(ok(f.load())),plain(after));no(run);
    }
    assert.deepEqual(plain(friend()),{points:5,step:2,choice:2,gift:day,talk:day});
    no(visit('event',1));
    const rev=f.state.life.revision,place=()=>f.furnish(rev,i+3,i+7);
    deny(place);ok(place());no(place);ok(f.load());
    assert.equal(f.state.life.room[i+3],i+7);
  }
  assert.deepEqual(plain(f.state.life.room),[1,6,3,7,8,9]);
  assert.deepEqual([f.state.inventory.wheat,f.state.inventory.cosmos,f.state.inventory.carrot,f.state.inventory.flour],[13,1,2,1]);
  const last=f.sky().day;
  env.now+=300000;ok(f.visit('vendor','talk',f.state.life.revision,last+1));
  env.now-=300000;no(()=>f.visit('vendor','talk',f.state.life.revision,last));
  assert.equal(f.state.life.friends.vendor.points,6);
});
test('预览、确认换单、重复交货不加好感。交付仅一次，且不会推进个人委托',()=>{
  const {f,no,deny}=fixture(),before=f.state.life;
  f.alternatives();f.alternatives();
  ok(f.replace(2,'timber'));assert.equal(f.state.life,before);
  const deliver=()=>f.deliver(3);deny(deliver);ok(deliver());no(deliver);
  ok(f.load());no(deliver);
  const a=f.state.life.friends;assert.equal(a.carpenter.points,1);assert.equal(a.carpenter.step,0);
  assert.equal(a.baker.points+a.vendor.points,0);
});
test('家具不能越界、占位、复制、越权。损坏的个人与房间状态不覆盖原文',()=>{
  const {f,no,env}=fixture();
  for(const [i,n] of [[0,6],[1,1],[0,20],[0,40],[1,-2],[1,2.2],[3,2],[10,2]])no(()=>f.furnish(0,i,n));
  ok(f.furnish(0,0,-1));ok(f.furnish(1,0,9));ok(f.load());
  const s=plain(f.state);
  for(const patch of [
    l=>l.room[2]=9,l=>l.room[3]=2,l=>l.room.pop(),l=>l.revision=-1,
    l=>l.friends.vendor.choice=1,l=>l.friends.vendor.step=3,l=>l.friends.baker.points=-1,
    l=>l.friends.baker.gift=1.1,l=>delete l.friends.carpenter
  ]){
    const data=plain(s);patch(data.life);const raw=env.raw=JSON.stringify(data);
    assert.equal(f.load().status,'broken');assert.equal(env.raw,raw);
  }
});
test('未入住不可越级。晴天、微风、小雨和四个时段按同一时间戳种收与入库',()=>{
  const phases=new Set(),weather=new Set();
  for(let n=0;n<8;n++){
    const {f,env,no,old}=fixture();
    env.now=1800000000000+n*75000;phases.add(f.sky().phase);weather.add(f.sky().weather);
    old.town.baker=false;old.workshops.mill[0].start=env.now;
    env.raw=JSON.stringify(old);ok(f.load());
    no(()=>f.visit('baker','talk',0,f.sky().day));
    no(()=>f.visit('__proto__','talk',0,f.sky().day));
    ok(f.plant([0],'wheat'));env.now+=10000;ok(f.harvest([0]));
    assert.equal(f.state.inventory.wheat,19);assert.equal(f.state.inventory.flour,3);
  }
  assert.equal(phases.size,4);assert.equal(weather.size,3);
});
test('二级住宅开放厨房第一个格位，拒绝未扩建的卧室和阳台',()=>{
  const {f,no}=fixture();
  ok(f.furnish(0,0,10));ok(f.load());
  assert.equal(f.state.life.room[0],10);
  for(const n of [10,20,30,40])no(()=>f.furnish(1,1,n));
});
test('方向分方案保存，越界旋转与过时编辑不提交',()=>{
  const {f,no,deny}=fixture();
  no(()=>f.furnish(0,0,1,3));deny(()=>f.furnish(0,0,1,1));
  ok(f.furnish(0,0,1,1));no(()=>f.furnish(0,0,2,2));
  ok(f.swapRooms(1));ok(f.furnish(2,0,12,2));ok(f.load());
  assert.equal(f.state.life.turns[0],1);assert.equal(f.state.life.turns[6],2);
  ok(f.swapRooms(3));assert.equal(f.state.life.room[0],1);
});

test('每日礼拒绝重领、跨日旧请求与时钟回拨，失败可重试',()=>{
  const {f,env,no,deny}=fixture(),day=f.today(),coins=f.state.coins;
  deny(()=>f.collectDaily(day));ok(f.collectDaily(day));ok(f.load());no(()=>f.collectDaily(day));
  env.now+=86400000;ok(f.settle());no(()=>f.collectDaily(day));ok(f.collectDaily(f.today()));
  env.now-=86400000;no(()=>f.collectDaily(day));assert.equal(f.state.coins,coins+2);
});

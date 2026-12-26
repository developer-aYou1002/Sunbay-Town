// WORK-036 · 档案兼容、批量结算、混合品质与早餐交付边界。
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {dir}=require('./target.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
const ok=r=>{assert.ok(r.ok,r.error);return r.state;};
const no=r=>assert.equal(r.ok,false);
function setup(){
  let time=1800000000000,raw=null,fail=false;
  const window={localStorage:{
    getItem:key=>key==='qingwan.farm.main'?raw:null,
    setItem:(key,x)=>{if(fail)throw Error('quota');raw=x;}
  }};
  const math=Object.create(Math);math.random=()=>.52;
  vm.runInNewContext(['paths','layout','craft','farm'].map(file=>fs.readFileSync(path.join(dir('main'),file+'.js'),'utf8')).join('\n'),
    {window,Date:class extends Date{static now(){return time;}},Math:math,performance:{now:()=>time}});
  const f=window.Farm, tick=n=>time+=n;
  f.load();ok(f.start('boy'));ok(f.plant([0,1,2,3],'wheat'));tick(10001);
  ok(f.harvest([0,1,2,3]));ok(f.deliver(1));ok(f.expand(12));
  const load=s=>{raw=JSON.stringify(s);return f.load();};
  const s=clone(f.state);s.coins=100;s.workshops={mill:[],coop:[],stove:[]};
  Object.assign(s.inventory,{wheat:12,feed:4,flour:4,egg:4});
  ok(load(s));
  return {f,tick,load,read:()=>raw,block:v=>fail=v,round:window.SunbayRound};
}
function cook(env,grade){
  const {f,tick}=env,g=f.beginGame('pancake').game;
  if(grade===0)g.input('heat');
  for(const t of grade===1?[750,1045,1218]:[570,1225,1218]){tick(t);g.input('heat');}
  assert.equal(g.read().grade,grade);
  ok(g.claim());no(g.claim());
}
test('按实际火候分级，队列离线入库一次，报价、卖出顺序与余额一致',()=>{
  const env=setup(),{f,tick,block,read}=env;
  [2,0,1].forEach(n=>cook(env,n));
  tick(19000);const before=read();
  block(true);no(f.sell('pancake',2));assert.equal(read(),before);block(false);
  ok(f.load());ok(f.load());
  assert.deepEqual(clone(f.cakeLots(f.state,3)),[1,1,1]);assert.equal(f.quote(f.state,'pancake',3),58);
  ok(f.sell('pancake',2));assert.equal(f.state.coins,134);
  assert.equal(f.state.kitchen.perfect,1);assert.equal(f.state.kitchen.good,0);
  ok(f.repair());no(f.repair());assert.equal(f.state.kitchen.perfect,0);no(f.sell('pancake',1));
});
test('旧档不分级，队列原价履约，损坏的等级与产量不覆盖',()=>{
  const {f,load,read}=setup(),s=clone(f.state);
  s.inventory.pancake=2;s.baked=true;
  ok(load(s));assert.equal(f.quote(f.state,'pancake',2),30);
  s.kitchen={...f.kitchen(s),good:2,perfect:1};
  assert.equal(load(s).status,'broken');assert.equal(read(),JSON.stringify(s));
  delete s.kitchen;s.nextJob=2;s.workshops.stove=[{id:1,start:1,item:'pancake',grade:5}];
  assert.equal(load(s).status,'broken');
  delete s.workshops.stove[0].grade;ok(load(s));assert.equal(f.quote(f.state,'pancake',3),45);
});
test('批量需磨坊入库三份，退出不扣料，排队每份独立，退料和写失败不会多发',()=>{
  const {f,tick,block,read,load}=setup();
  no(f.beginGame('flour',2));no(f.beginGame('egg',2));
  const s=clone(f.state);s.kitchen={...f.kitchen(s),milled:3};ok(load(s));
  for(const n of [0,4,1.5,'2'])no(f.beginGame('feed',n));
  const timed=f.beginGame('feed',3).game;tick(12000);no(timed.claim());timed.abort();
  assert.equal(f.state.inventory.wheat,12);
  const g=f.beginGame('flour',3).game;for(let i=1;i<=12;i++)g.input('quarter',i%4);
  block(true);no(g.claim());block(false);ok(g.claim());
  const before=read();assert.equal(f.state.inventory.wheat,6);
  block(true);no(f.cancelJob(2));assert.equal(read(),before);
  block(false);ok(f.cancelJob(2));no(f.cancelJob(2));
  assert.equal(f.state.inventory.wheat,8);tick(12000);ok(f.settle());ok(f.load());
  assert.equal(f.state.inventory.flour,6);assert.equal(f.state.workshops.mill.length,0);
});
test('中心按住可接首蛋，零输入不发蛋，金蛋、护盾、连击与成长期分开计算',()=>{
  const {tick,round}=setup(),idle=round('egg'),normal=round('egg'),snow=round('egg',{breed:'snow',growth:2}),
    amber=round('egg',{breed:'amber',growth:2,coopLevel:2});
  for(const g of [normal,snow,amber])g.input('move',500);
  tick(1900);assert.equal(normal.read().score,1);assert.equal(amber.read().score,3);
  for(const g of [normal,snow,amber])g.input('move',126);
  tick(940);assert.equal(normal.read().combo,2);
  for(const g of [normal,snow,amber])g.input('move',686);
  tick(930);assert.equal(normal.read().score,0);assert.equal(snow.read().score,2);assert.equal(snow.read().shield,false);
  tick(30000);assert.equal(idle.read().reward,0);
});
test('早餐延用修桥任务，订单不变，重复交付、提前升级、开摊和过期收据全部拒绝',()=>{
  const {f,load,block,read}=setup(),s=clone(f.state);
  s.baked=true;s.inventory.pancake=5;s.inventory.tomato=1;ok(load(s));
  const order=clone(f.state.order);
  no(f.kitchenTask('breakfast',0));ok(f.repair());no(f.kitchenTask('stall'));
  ok(f.kitchenTask('snow'));no(f.kitchenTask('amber'));no(f.kitchenTask('upgrade'));
  for(let i=0;i<3;i++){ok(f.kitchenTask('breakfast',i));no(f.kitchenTask('breakfast',i));}
  const adult=clone(f.state);adult.kitchen.growth=2;adult.kitchen.love=6;ok(load(adult));
  assert.equal(f.upgradePrice(f.state),20);ok(f.kitchenTask('upgrade'));no(f.kitchenTask('upgrade'));
  ok(f.kitchenTask('stall'));no(f.kitchenTask('stall'));
  const raw=read();block(true);no(f.kitchenTask('tomato',0));assert.equal(read(),raw);block(false);
  ok(f.kitchenTask('tomato',0));no(f.kitchenTask('tomato',0));ok(f.load());
  assert.equal(f.state.inventory.pancake,0);assert.equal(f.state.kitchen.sold,1);
  assert.deepEqual(clone(f.state.order),order);
});

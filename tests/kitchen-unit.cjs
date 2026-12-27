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
  f.load();ok(f.start('boy'));require('./legacy-yard.cjs').legacy(f);ok(f.plant([0,1,2,3],'wheat'));tick(10001);
  ok(f.harvest([0,1,2,3]));ok(f.deliver(1));ok(f.expand(12));
  const load=s=>{raw=JSON.stringify(s);return f.load();};
  const s=clone(f.state);s.coins=100;s.workshops={mill:[],coop:[],stove:[]};
  Object.assign(s.inventory,{wheat:12,feed:4,flour:4,egg:4});
  ok(load(s));
  return {f,tick,load,read:()=>raw,block:v=>fail=v,round:window.SunbayRound,external:s=>raw=JSON.stringify(s)};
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
  assert.deepEqual(clone(f.cakeLots(f.state,4)),[1,1,2]);assert.equal(f.quote(f.state,'pancake',3),58);
  ok(f.sell('pancake',2));assert.equal(f.state.coins,134);
  assert.equal(f.state.kitchen.perfect,2);assert.equal(f.state.kitchen.good,0);
  ok(f.repair());no(f.repair());assert.equal(f.state.kitchen.perfect,1);ok(f.sell('pancake',1));assert.equal(f.state.kitchen.perfect,0);no(f.sell('pancake',1));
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

// WORK-041 · 旧完美饼与新双份同锅排队，两种写入失败都能原样重试。
test('v6 完美饼先出一张，v7 完美饼再出两张。写失败、刷新、重复点击不叠加',()=>{
  const {f,tick,load,read,block}=setup(),old=clone(f.state);
  delete old.inventory.fish;
  old.version=6;old.nextJob=2;
  old.workshops.stove=[{id:1,item:'pancake',grade:2,start:1800000010001}];
  ok(load(old));assert.equal(f.state.version,9);assert.equal(read(),JSON.stringify(old));
  const g=f.beginGame('pancake').game;
  for(const t of [570,1225,1218]){tick(t);g.input('heat');g.input('heat');}
  assert.equal(g.read().grade,2);
  block(true);no(g.claim());assert.equal(read(),JSON.stringify(old));block(false);
  ok(g.claim());no(g.claim());
  const next=f.state,raw=read();
  assert.deepEqual([next.inventory.egg,next.inventory.flour,next.workshops.stove.length],[3,3,2]);
  assert.equal(next.workshops.stove[1].double,true);
  tick(2987);block(true);no(f.settle());assert.equal(read(),raw);block(false);
  ok(f.load());no(g.claim());ok(f.load());
  assert.deepEqual([f.state.inventory.pancake,f.state.kitchen.perfect],[1,1]);
  tick(5999);ok(f.settle());assert.equal(f.state.inventory.pancake,1);
  tick(1);const before=read();block(true);no(f.load());assert.equal(read(),before);block(false);
  assert.deepEqual(clone(f.load().produced),['pancake','pancake']);
  ok(f.settle());ok(f.load());
  assert.deepEqual([f.state.inventory.pancake,f.state.kitchen.perfect,f.state.workshops.stove.length],[3,3,0]);
  ok(f.repair());ok(f.kitchenTask('breakfast',0));ok(f.sell('pancake',1));no(f.sell('pancake',1));
  assert.equal(f.state.kitchen.perfect,0);
});
test('只有新完美饼能加产。旧档、错误品质和虚报数量拒绝覆盖，取消只退一份',()=>{
  const env=setup(),{f,load,read}=env;
  cook(env,2);cook(env,2);
  const s=clone(f.state);
  for(const patch of [{grade:1},{grade:0},{double:false},{double:2},{count:3}]){
    const bad=clone(s);Object.assign(bad.workshops.stove[0],patch);
    assert.equal(load(bad).status,'broken');assert.equal(read(),JSON.stringify(bad));
  }
  const bad=clone(s);delete bad.inventory.fish;bad.version=6;
  assert.equal(load(bad).status,'broken');
  ok(load(s));ok(f.cancelJob(2));no(f.cancelJob(2));
  assert.deepEqual([f.state.inventory.egg,f.state.inventory.flour],[3,3]);
  env.tick(12000);ok(f.load());assert.equal(f.state.kitchen.perfect,2);
});
test('河钓过早、过迟、暂停、退出与刷新。两次独立收线才发一条鱼',()=>{
  const {f,tick,block,read}=setup(),before=read(),begin=()=>f.beginGame('fish').game;
  no(f.beginGame('fish',2));
  let g=begin();g.input('reel');no(g.claim());
  g=begin();tick(3670);assert.equal(g.read().effect.late,true);no(g.claim());
  g=begin();tick(2220);g.input('reel');g.input('reel');assert.equal(g.read().step,1);no(g.claim());
  g.abort();tick(1970);g.input('reel');no(g.claim());
  g=begin();tick(2220);g.input('reel');ok(f.load());tick(1970);g.input('reel');no(g.claim());
  assert.equal(read(),before);
  g=begin();g.pause(true);tick(30000);g.input('reel');g.pause(false);
  assert.equal(g.read().elapsed,0);tick(3669);g.input('reel');no(g.claim());
  tick(1970);g.input('reel');block(true);no(g.claim());assert.equal(read(),before);block(false);
  ok(g.claim());no(g.claim());ok(f.load());no(g.claim());
  assert.deepEqual([f.state.inventory.fish,f.state.coins],[1,100]);
});
test('鱼单与备货、账本、交货好感分开，换单交单各重放一次，跨页不可覆盖',()=>{
  const {f,block,tick,load,read,external}=setup(),before=f.state.life;
  const play=()=>{
    const g=f.beginGame('fish').game;
    for(const t of [2220,1970]){tick(t);g.input('reel');}
    return g;
  };
  assert.equal(f.estimate(f.alternatives().find(o=>o.code==='fish')).seconds,12);
  ok(f.replace(2,'fish'));no(f.replace(2,'fish'));no(f.deliver(3));
  assert.equal(before,f.state.life);
  ok(play().claim());no(f.deliver(3));assert.equal(f.estimate(f.state.order).seconds,6);
  ok(play().claim());assert.equal(f.estimate(f.state.order).seconds,0);
  const raw=read();block(true);no(f.deliver(3));assert.equal(read(),raw);block(false);
  ok(f.deliver(3));no(f.deliver(3));ok(f.load());no(f.deliver(3));
  const s=f.state;
  assert.deepEqual([s.inventory.fish,s.coins,s.xp,s.book.basic,s.life.friends.vendor.points],[0,111,13,1,1]);
  assert.equal(s.life.friends.vendor.step,0);assert.equal(s.book.recent[0],'fish');
  const g=play();ok(f.sell('wheat',1));ok(g.claim());ok(f.sell('fish',1));no(f.sell('fish',1));
  const stale=play(),other=clone(f.state);other.coins+=4;
  external(other);assert.match(stale.claim().error,/其他页面/);assert.equal(read(),JSON.stringify(other));
  ok(f.load());no(stale.claim());assert.equal(f.state.inventory.fish,0);
  const bad=clone(s);bad.inventory.fish=-1;assert.equal(load(bad).status,'broken');
});

// WORK-065。使用既有档案结构建造，写失败、过期指令、排队和品质逐一核对。
test('四格磨坊的配方只扣一次，满队、旧指令和越级无效，重载后逐份入库',()=>{
  const {f,load,read,block,tick}=setup(),s=clone(f.state);
  s.kitchen={...f.kitchen(s),milled:3};s.workshops.mill=[{id:1,item:'feed',start:1800000010001}];s.nextJob=2;
  ok(load(s));
  no(f.produce(0,'mill','upgrade',2));
  no(f.produce(0,'coop','upgrade',1));
  ok(f.produce(0,'mill','upgrade',1));no(f.produce(0,'mill','upgrade',1));
  ok(f.produce(1,'mill','upgrade',2));ok(f.produce(2,'mill','mix',2));
  assert.equal(f.batchLimit(f.state,'feed'),3);
  const raw=read();block(true);no(f.produce(3,'mill','queue',2));block(false);assert.equal(raw,read());
  ok(f.produce(3,'mill','queue',2));no(f.produce(4,'mill','queue',2));
  assert.equal(f.state.inventory.wheat,7);assert.equal(f.state.workshops.mill.length,4);
  ok(f.load());tick(21000);ok(f.settle());ok(f.settle());
  assert.equal(f.state.workshops.mill.length,0);assert.equal(f.state.inventory.feed,6);assert.equal(f.state.inventory.flour,6);
});
test('旧二级鸡舍、六盆花架不重付。九盆按区扣赠种并只采一次，资金不足整批撤回',()=>{
  const {f,load,read,tick}=setup(),s=clone(f.state);
  s.baked=s.town.bridge=true;s.coins=50;
  s.kitchen={...f.kitchen(s),breed:'snow',growth:2,coopLevel:2};
  s.garden={stage:2,rev:8,coupon:false,pots:Array(6).fill(null),gifts:3,stems:[0,0,0],wraps:[1,0],delivered:0};
  ok(load(s));assert.equal(f.tiersOf(f.state,'coop'),2);assert.equal(f.tiersOf(f.state,'glass'),2);
  no(f.produce(0,'coop','collect',1));no(f.tendRack(8,'fill',2,3));
  ok(f.tendRack(8,'wing',0));no(f.tendRack(8,'wing',0));const raw=read();
  no(f.tendRack(9,'fill',0,3));assert.equal(read(),raw);
  ok(f.tendRack(9,'fill',3,3));ok(f.load());assert.equal(f.state.garden.gifts,0);
  tick(91000);ok(f.tendRack(10,'pick',3));no(f.tendRack(11,'pick',3));
  assert.deepEqual(clone(f.state.garden.stems),[1,1,1]);assert.equal(f.state.kitchen.breed,'snow');
});
test('拼盘不足不扣菜，重复收据不重复入账，普通、优秀、完美依次消耗',()=>{
  const {f,load,read}=setup(),s=clone(f.state);
  s.baked=s.town.bridge=true;
  s.kitchen={...f.kitchen(s),breed:'amber',growth:2,coopLevel:2,stall:true,breakfast:3,good:2,perfect:2};
  Object.assign(s.inventory,{pancake:5,carrot:3,tomato:2});
  ok(load(s));ok(f.produce(0,'stall','upgrade',1));no(f.produce(1,'stall','plate',1));
  ok(f.produce(1,'stall','upgrade',2));const raw=read();
  no(f.produce(2,'stall','plate',3));assert.equal(read(),raw);
  ok(f.produce(2,'stall','plate',2));no(f.produce(2,'stall','plate',2));ok(f.load());
  assert.equal(f.state.inventory.pancake,1);assert.equal(f.state.kitchen.perfect,1);
  assert.equal(f.state.inventory.tomato,0);assert.equal(f.state.coins,172);
});

// node --test tests/order-unit-0.4.cjs
'use strict';
const target = require('./target.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
function scripts(version){
  const dir=target.dir(version);
  return (target.yard(version)?['craft.js','paths.js','layout.js','farm.js']:['craft.js','farm.js']).map(file=>readFileSync(resolve(dir,file),'utf8')).join('\n');
}
const current=process.env.SUNBAY_VERSION || '0.4', latest=target.yard(current);
const game=scripts(latest?current:'0.4'), key=current==='main'?'qingwan.farm.main':latest?'qingwan.farm.v4':'qingwan.farm.v3';
function setup() {
  let time = Date.UTC(2026, 11, 27);
  const store = new Map();
  const env = {
    store, tick: ms => { time += ms; }, writes: 0,
    open(script = game) {
      const window = {
        localStorage: {
          getItem(k) {
            if (env.denyRead) throw Error('SecurityError');
            return store.get(k) ?? null;
          },
          setItem(k, value) {
            if (env.denyWrite) throw Error('QuotaExceededError');
            env.writes++;
            store.set(k, value);
          },
          removeItem(k) {
            if (env.denyWrite) throw Error('SecurityError');
            store.delete(k);
          }
        }
      };
      vm.runInNewContext(script, { window, performance:{now:()=>time}, Date: class extends Date { static now() { return time; } } });
      return window.Farm;
    }
  };
  return env;
}
const success = result => { assert.ok(result.ok, result.error); return result.state; };
const rejected = result => { assert.equal(result.ok, false); assert.ok(result.error); };
const ids = n => Array.from({ length: n }, (_, i) => i);
const finishFirst = (env, farm) => {
  success(farm.plant(ids(4), 'wheat'));
  env.tick(10000);
  success(farm.harvest(ids(4)));
  success(farm.deliver(1));
  success(farm.expand(12));
};
const game03=scripts('0.3');
const newFarm=(env,script=game)=>{
  const f=env.open(script);f.load();success(f.start('girl'));require('./legacy-yard.cjs').legacy(f);return f;
};
const wheat=(env,f,n)=>{
  success(f.plant(ids(n),'wheat'));env.tick(10000);success(f.harvest(ids(n)));
};
// 模拟早期存档里的不同建造顺序（当时允许先建灶台），仅用于验证已解锁范围。
function built(env,f,list=['mill','coop','stove']){
  const s=plain(f.state);
  for(const id of list)s.workshops[id]=[];
  env.store.set(f.key,JSON.stringify(s));
  success(f.load());
}
function play(env,f,item){
  const g=f.beginGame(item).game;
  assert.ok(g,item);
  if(item==='flour')for(let i=1;i<=12;i++)g.input('quarter',i%4);
  if(item==='feed')g.read().grain.forEach((k,i)=>{if(k==='wheat')g.input('pick',i);});
  if(item==='egg'){
    for(let t=0;t<30000;t+=100){
      const d=g.read().falling.find(d=>d.y>250&&d.y<340);
      if(d)g.input('move',d.bomb?(d.x<500?874:126):d.x);
      env.tick(100);
    }
  }
  if(item==='pancake'){
    for(let i=0;i<600&&!g.read().done;i++){
      const r=g.read();
      if(Math.abs(r.pointer-r.target)<.06)g.input('heat');
      env.tick(20);
    }
  }
  assert.ok(g.read().done);success(g.claim());rejected(g.claim());
}
const plain=o=>JSON.parse(JSON.stringify(o));
test('八种建筑组合，现单与所有备选都要求完整上游链，三类选项不重样，四档价与经验逐笔核对',()=>{
  const needs={flour:1,egg:3,pancake:7,wheat:0,carrot:0,tomato:0,fish:0};
  for(let mask=0;mask<8;mask++){
    const env=setup(), f=newFarm(env);
    built(env,f,['mill','coop','stove'].filter((k,i)=>mask&(1<<i)));
    finishFirst(env,f);
    const allowed=mask===7?'pancake':mask&1?'flour':'wheat';
    assert.ok(f.state.order.items[allowed]);
    const start=plain(f.state);
    // 仅为遍历每个解锁阶段的完整轮次预置库存，不改变建筑、订单与奖励规则。
    Object.keys(start.inventory).filter(k=>k!=='cosmos').forEach(k=>{start.inventory[k]=32;});
    env.store.set(key,JSON.stringify(start));success(f.load());
    const clients=new Set();
    for(let i=0;i<8;i++){
      const order=f.state.order;
      clients.add(order.client);
      assert.equal(order.id,i+2);
      const offers=plain(f.alternatives());
      assert.deepEqual(offers.map(o=>o.label),['轻松完成','日常经营','高额委托',...(current==='main'?['河畔鲜货']:[])]);
      assert.equal(new Set([order,...offers].map(o=>f.title(o))).size,offers.length+1);
      for(const o of [order,...offers]){
        assert.ok(Object.keys(o.items).every(k=>(mask&needs[k])===needs[k]),JSON.stringify(o));
        const total=Object.entries(o.items).reduce((value,[k,n])=>value+n*f.goods[k].price,0);
        const kinds=Object.keys(o.items);
        const [factor,xp]=o.items.pancake?[200,10]:kinds.some(k=>needs[k])?[180,8]:kinds.length>1?[150,5]:[130,3];
        assert.equal(o.coins,Math.ceil(total*factor/100));
        assert.equal(o.xp,xp);assert.ok(f.message(o));assert.ok(f.thanks(o));
      }
      success(f.deliver(order.id));success(f.load());
    }
    assert.equal(clients.size,3);
  }
});
test('提前接了摊主的鸡蛋单，下一轮改要鲜菜。耗尽金币后仍能靠免费麦恢复',()=>{
  const env=setup(),f=newFarm(env);finishFirst(env,f);built(env,f,['mill','coop']);
  success(f.plant([6,7,8,9,10],'carrot'));assert.equal(f.state.coins,0);
  success(f.replace(2,'eggs'));
  wheat(env,f,3);success(f.sell('wheat',1));success(f.plant([0],'carrot'));
  play(env,f,'feed');env.tick(4000);
  play(env,f,'egg');
  success(f.harvest([0]));
  const next=success(f.deliver(3));
  assert.equal(next.coins,29);assert.deepEqual(plain(next.order.items),{tomato:2});
  success(f.load());
});
test('首单与扩田间隙不可换单，伪造报酬、未解锁选项与无效单号均无效',()=>{
  const env=setup(),f=newFarm(env);
  assert.equal(f.alternatives().length,0);rejected(f.replace(1,'timber'));
  wheat(env,f,4);success(f.deliver(1));
  assert.equal(f.alternatives().length,0);rejected(f.replace(2,'basket'));
  success(f.expand(12));built(env,f,['coop','stove']);
  const before=f.state;
  for(const code of ['first','lunch','flour','eggs','pancake','buns','__proto__',{},['timber'],{code:'timber',coins:1000}])
    rejected(f.replace(2,code));
  rejected(f.replace(1,'basket'));rejected(f.replace('2','basket'));
  assert.equal(f.state,before);
});
test('免费换单只改订单和次数，扩田和重载不刷新，旧单拒付，交货后恢复一次',()=>{
  const env=setup(),f=newFarm(env);
  finishFirst(env,f);
  for(let i=0;i<2;i++){wheat(env,f,13);success(f.sell('wheat',13));}
  wheat(env,f,6);
  const before=f.state;
  const next=success(f.replace(2,'timber'));
  assert.deepEqual(plain(next.order),{id:3,client:'木匠',items:{wheat:6},coins:16,xp:3});
  assert.deepEqual(plain(next),{...plain(before),order:plain(next.order),replaced:true,exchanges:1});
  success(f.expand(13));success(f.load());
  const expanded=f.state;
  assert.equal(expanded.replaced,true);assert.deepEqual(expanded.order,next.order);
  assert.equal(f.alternatives().length,0);
  rejected(f.replace(3,'basket'));rejected(f.replace(2,'timber'));rejected(f.deliver(2));
  assert.equal(f.state,expanded);
  const after=success(f.deliver(3));
  assert.equal(after.coins,expanded.coins+16);assert.equal(after.xp,13);
  assert.equal(after.inventory.wheat,0);
  rejected(f.deliver(3));assert.equal(f.state,after);
  assert.ok(f.alternatives().length);assert.equal(after.order.id,4);
  success(f.replace(4,'rolls'));rejected(f.deliver(5));
});
test('两种货只备齐其一不扣货，换单和交单写入失败回滚，另页旧单不能覆盖新单',()=>{
  const env=setup(),f=newFarm(env);finishFirst(env,f);wheat(env,f,6);
  const before=f.state, stale=env.open();success(stale.load());
  rejected(f.deliver(2));assert.equal(f.state,before);
  env.denyWrite=true;rejected(f.replace(2,'timber'));assert.equal(f.state,before);
  env.denyWrite=false;const changed=success(f.replace(2,'timber'));
  rejected(stale.replace(2,'basket'));
  assert.deepEqual(JSON.parse(env.store.get(key)),plain(changed));
  env.denyWrite=true;rejected(f.deliver(3));assert.equal(f.state,changed);
  env.denyWrite=false;success(stale.load());success(stale.deliver(3));rejected(f.deliver(3));
  assert.equal(success(f.load()).coins,26);assert.equal(f.state.xp,13);
});
test('零金币烙饼，完成前不能交付，到期同毫秒先入库再交单，失败两步一起回滚',()=>{
  const env=setup(),f=newFarm(env);finishFirst(env,f);built(env,f);
  success(f.plant([6,7,8,9,10],'carrot'));
  assert.equal(f.state.coins,0);assert.equal(f.state.order.coins,24);
  success(f.replace(2,'pancake'));wheat(env,f,3);
  rejected(f.deliver(3));assert.equal(f.enqueue,undefined);
  play(env,f,'feed');play(env,f,'flour');env.tick(4000);
  play(env,f,'egg');play(env,f,'pancake');
  const baking=f.state,writes=env.writes;
  env.tick(5999);rejected(f.deliver(3));env.tick(1);env.denyWrite=true;
  rejected(f.deliver(3));assert.equal(f.state,baking);
  env.denyWrite=false;const sold=success(f.deliver(3));
  assert.equal(env.writes,writes+1);assert.equal(sold.inventory.pancake,current==='main'?1:0);
  assert.equal(sold.coins,30);assert.equal(sold.xp,20);
  success(f.load());rejected(f.deliver(3));assert.deepEqual(f.state,sold);
});
test('旧档已建全套并有排队任务，保留旧委托，离线产出仅入新版，清除新版不复活',()=>{
  const env=setup(),prev=newFarm(env,game03);finishFirst(env,prev);built(env,prev);
  wheat(env,prev,3);play(env,prev,'feed');play(env,prev,'flour');
  const old=env.store.get(prev.key);env.store.set(prev.legacyKey,'{');
  const f=env.open();success(f.load());
  assert.deepEqual(plain(f.state),target.withTown({...plain(prev.state),version:latest?4:3,replaced:false,exchanges:0,...(latest?{layout:plain(f.state.layout)}:{}),book:{basic:0,combo:0,craft:0,meal:0,recent:[],honored:false}}));
  assert.equal(env.store.get(key),undefined);
  env.tick(10000);success(f.load());success(f.load());
  assert.equal(f.state.inventory.feed,1);assert.equal(f.state.inventory.flour,1);
  assert.deepEqual(plain(f.state.order),plain(prev.state.order));assert.equal(env.store.get(prev.key),old);
  success(f.replace(2,'pancake'));success(f.reset());
  assert.equal(f.load().status,'new');assert.equal(env.store.get(prev.key),old);
});
test('早期自动产蛋任务一律退回饲料，在 0.4 未玩鸡舍小游戏就没有蛋可交',()=>{
  const env=setup(),prev=newFarm(env,game03);finishFirst(env,prev);
  const old=plain(prev.state);
  old.workshops={mill:[],coop:[{id:1,item:'egg',start:1000},{id:2,item:'egg',start:9000}],stove:null};
  old.nextJob=3;
  const saved=JSON.stringify(old);env.store.set(prev.key,saved);
  const f=env.open();success(f.load());success(f.load());
  assert.equal(f.state.inventory.feed,2);assert.equal(f.state.inventory.egg,0);
  assert.equal(env.store.get(prev.key),saved);
  success(f.replace(2,'eggs'));rejected(f.deliver(3));
  const g=f.beginGame('egg').game;rejected(g.claim());g.abort();
  assert.equal(f.state.inventory.feed,2);assert.equal(f.state.inventory.egg,0);
  assert.equal(f.state.coins,10);assert.equal(f.state.xp,10);
});
test('迁移前出现新版进度或坏档时禁止覆盖，0.3 的清档标记优先于更早的存档',()=>{
  const env=setup(),prev=newFarm(env,game03),f=env.open();success(f.load());
  success(prev.plant([0],'wheat'));rejected(f.plant([1],'wheat'));
  assert.equal(env.store.get(key),undefined);assert.ok(success(f.load()).plots[0]);
  const old=env.store.get(prev.key);
  env.store.set(prev.key,'{');assert.equal(f.load().status,'broken');rejected(f.start('girl'));
  env.store.set(prev.key,old);env.store.set(prev.legacyKey,'{');
  success(prev.reset());assert.equal(f.load().status,'new');success(f.start('boy'));
  assert.equal(f.state.hero,'boy');assert.equal(env.store.get(prev.legacyKey),'{');
});
test('拒绝篡改换单次数、单价、单号、商品数量和跳过上游建筑的订单，保留坏档',()=>{
  const env=setup(),f=newFarm(env);finishFirst(env,f);built(env,f);
  const s=success(f.replace(2,'pancake'));
  for(const change of [{exchanges:0},{exchanges:2},{replaced:false},{replaced:1},
     {order:{...s.order,coins:99}},{order:{...s.order,id:2}},{order:{...s.order,items:{pancake:0}}},
     {workshops:{...s.workshops,mill:null}},{workshops:{...s.workshops,coop:null}},
     {order:{...s.order,client:'摊主'}},{order:{...s.order,items:{pancake:1,wheat:0}}}]){
    const raw=JSON.stringify({...s,...change});env.store.set(key,raw);
    assert.equal(f.load().status,'broken',raw);rejected(f.deliver(3));assert.equal(env.store.get(key),raw);
  }
});

test('原版 0.4 已换单的委托按原报酬完成，保留累计经验、换单限制和单号',()=>{
  const env=setup(),f=newFarm(env);finishFirst(env,f);
  const old=plain(f.state);
  delete old.book;
  const source='qingwan.farm.v3';
  if(latest){old.version=3;delete old.layout;delete old.inventory.cosmos;delete old.inventory.fish;delete old.town;delete old.life;env.store.delete(key);}
  Object.assign(old,{completed:8,xp:45,level:3,replaced:true,exchanges:2,
    order:{client:'木匠',items:{wheat:6},coins:18,xp:5,id:11}});
  old.inventory.wheat=6;
  env.store.set(source,JSON.stringify(old));
  const next=env.open();success(next.load());assert.equal(next.alternatives().length,0);
  assert.deepEqual(plain(next.state.order),old.order);
  env.denyWrite=true;rejected(next.deliver(11));assert.equal(env.store.get(source),JSON.stringify(old));
  env.denyWrite=false;success(next.deliver(11));success(next.load());
  assert.equal(next.state.xp,50);assert.equal(next.state.coins,28);
  assert.equal(next.state.book.honored,false);rejected(next.deliver(11));
  assert.equal(next.state.order.id,12);assert.equal(next.state.inventory.wheat,0);
  assert.equal(next.alternatives().find(o=>o.code==='rolls').xp,3);
});
test('原版 0.4 未换单旧价可保留或主动更换，拒绝伪造报酬与损坏账本',()=>{
  const env=setup(),f=newFarm(env);finishFirst(env,f);
  const old=plain(f.state);delete old.book;
  const source='qingwan.farm.v3';
  if(latest){old.version=3;delete old.layout;delete old.inventory.cosmos;delete old.inventory.fish;delete old.town;delete old.life;env.store.delete(key);}
  Object.assign(old,{completed:2,xp:15,order:{client:'摊主',items:{tomato:2},coins:36,xp:5,id:3}});
  env.store.set(source,JSON.stringify(old));success(f.load());assert.equal(f.state.order.coins,36);
  wheat(env,f,6);success(f.load());assert.equal(f.state.book.honored,true);
  success(f.replace(3,'timber'));assert.equal(f.state.book.honored,false);
  success(f.deliver(4));assert.equal(f.state.xp,18);assert.equal(f.state.coins,26);
  for(const bad of [{...old,order:{...old.order,coins:999}}, {...f.state,xp:20},
    {...f.state,book:{...f.state.book,recent:['first','rolls','tomato']}}]){
    env.store.set(key,JSON.stringify(bad));assert.equal(env.open().load().status,'broken');
  }
});
test('备货估时以实际缺口为准，田格并行，排队按时间递减，鸡蛋不自动生产',()=>{
  const env=setup(),f=newFarm(env);finishFirst(env,f);
  const offer=code=>f.alternatives().find(o=>o.code===code);
  assert.equal(f.estimate(offer('basket')).seconds,60);
  success(f.plant([0,1,2],'carrot'));success(f.plant([3],'tomato'));env.tick(12000);
  assert.equal(f.estimate(offer('basket')).seconds,48);
  assert.equal(f.estimate(offer('basket')).short,0);
  env.tick(48000);assert.equal(f.estimate(offer('basket')).status,'可以收获');
  success(f.harvest(ids(4)));assert.equal(f.estimate(offer('basket')).status,'可立即交付');
  const e=setup(),g=newFarm(e);finishFirst(e,g);built(e,g);wheat(e,g,6);
  const pie={items:{pancake:1}},flour={items:{flour:2}};
  assert.ok(g.estimate(pie).seconds>=40);
  play(e,g,'flour');play(e,g,'flour');
  assert.equal(g.estimate(flour).seconds,12);e.tick(5000);
  assert.equal(g.estimate(flour).seconds,7);e.tick(7000);success(g.settle());
  assert.equal(g.estimate(flour).seconds,0);assert.equal(g.state.inventory.egg,0);
});
test('100 单免费麦路线，近期委托降权，重复预览不变，重载后逐一拒绝旧单',()=>{
  const env=setup(),f=newFarm(env),seen=new Set(),history=[];
  finishFirst(env,f);
  let coins=10;
  for(let i=0;i<100;i++){
    const prior=f.state.order;
    if(!prior.items.wheat || Object.keys(prior.items).length>1){
      const options=plain(f.alternatives());success(f.load());assert.deepEqual(plain(f.alternatives()),options);
      const target=options[0];assert.ok(['timber','rolls'].includes(target.code));
      if(i===1)assert.equal(target.code,'rolls');
      const next=success(f.replace(prior.id,target.code));
      assert.equal(next.coins,coins);assert.equal(next.xp,10+i*3);
      rejected(f.deliver(prior.id));rejected(f.replace(next.order.id,'basket'));
      success(f.load());assert.deepEqual(plain(f.state.order),plain(next.order));
    }
    const current=f.state.order;
    assert.ok([4,6].includes(current.items.wheat));
    assert.ok(!seen.has(current.id));seen.add(current.id);
    rejected(f.deliver(current.id));
    wheat(env,f,current.items.wheat);coins+=current.items.wheat===6?16:11;
    success(f.deliver(current.id));success(f.load());history.unshift(current.items.wheat===6?'timber':'rolls');
    if(i)assert.deepEqual(plain(f.state.book.recent),history.slice(0,2));
    for(const id of seen){rejected(f.deliver(id));rejected(f.replace(id,'timber'));}
    assert.equal(f.state.coins,coins);assert.equal(f.state.xp,10+3*(i+1));
    assert.equal(f.state.inventory.wheat,0);assert.equal(f.state.completed,i+2);
  }
});

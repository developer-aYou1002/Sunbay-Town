// node --test tests/order-unit-0.4.cjs
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
function scripts(version){
  const dir=resolve(__dirname,'../可玩版本',version);
  return ['craft.js','farm.js'].map(file=>readFileSync(resolve(dir,file),'utf8')).join('\n');
}
const game=scripts('0.4'), key='qingwan.farm.v3';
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
  const f=env.open(script);f.load();success(f.start('girl'));return f;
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
test('八种建筑组合，现单与所有备选都要求完整上游链，按直售价 1.5 倍向上取整',()=>{
  const needs={flour:1,egg:3,pancake:7,wheat:0,carrot:0,tomato:0};
  for(let mask=0;mask<8;mask++){
    const env=setup(), f=newFarm(env);
    built(env,f,['mill','coop','stove'].filter((k,i)=>mask&(1<<i)));
    finishFirst(env,f);
    const allowed=mask===7?'pancake':mask&1?'flour':'wheat';
    assert.ok(f.state.order.items[allowed]);
    const start=plain(f.state);
    // 仅为遍历每个解锁阶段的完整轮次预置库存，不改变建筑、订单与奖励规则。
    Object.keys(start.inventory).forEach(k=>{start.inventory[k]=32;});
    env.store.set(key,JSON.stringify(start));success(f.load());
    const clients=new Set();
    for(let i=0;i<8;i++){
      const order=f.state.order;
      clients.add(order.client);
      assert.equal(order.id,i+2);
      for(const o of [order,...f.alternatives()]){
        assert.ok(Object.keys(o.items).every(k=>(mask&needs[k])===needs[k]),JSON.stringify(o));
        const total=Object.entries(o.items).reduce((value,[k,n])=>value+n*f.goods[k].price,0);
        assert.equal(o.coins,Math.ceil(total*1.5));
        assert.equal(o.xp,5);assert.ok(f.message(o));
      }
      success(f.deliver(order.id));success(f.load());
    }
    assert.equal(clients.size,3);
  }
});
test('提前接了摊主的鸡蛋单，下一轮改要鲜菜。耗尽金币后仍能靠免费麦恢复',()=>{
  const env=setup(),f=newFarm(env);finishFirst(env,f);built(env,f);
  success(f.plant([6,7,8,9,10],'carrot'));assert.equal(f.state.coins,0);
  success(f.replace(2,'eggs'));
  wheat(env,f,3);success(f.sell('wheat',1));success(f.plant([0],'carrot'));
  play(env,f,'feed');env.tick(4000);
  play(env,f,'egg');
  success(f.harvest([0]));
  const next=success(f.deliver(3));
  assert.equal(next.coins,24);assert.deepEqual(plain(next.order.items),{tomato:2});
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
  assert.deepEqual(plain(next.order),{id:3,client:'木匠',items:{wheat:6},coins:18,xp:5});
  assert.deepEqual(plain(next),{...plain(before),order:plain(next.order),replaced:true,exchanges:1});
  success(f.expand(13));success(f.load());
  const expanded=f.state;
  assert.equal(expanded.replaced,true);assert.deepEqual(expanded.order,next.order);
  assert.equal(f.alternatives().length,0);
  rejected(f.replace(3,'basket'));rejected(f.replace(2,'timber'));rejected(f.deliver(2));
  assert.equal(f.state,expanded);
  const after=success(f.deliver(3));
  assert.equal(after.coins,expanded.coins+18);assert.equal(after.xp,15);
  assert.equal(after.inventory.wheat,0);
  rejected(f.deliver(3));assert.equal(f.state,after);
  assert.ok(f.alternatives().length);assert.equal(after.order.id,4);
  success(f.replace(4,'timber'));rejected(f.deliver(5));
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
  assert.equal(success(f.load()).coins,28);assert.equal(f.state.xp,15);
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
  assert.equal(env.writes,writes+1);assert.equal(sold.inventory.pancake,0);
  assert.equal(sold.coins,23);assert.equal(sold.xp,15);
  success(f.load());rejected(f.deliver(3));assert.deepEqual(f.state,sold);
});
test('旧档已建全套并有排队任务，保留旧委托，离线产出仅入新版，清除新版不复活',()=>{
  const env=setup(),prev=newFarm(env,game03);finishFirst(env,prev);built(env,prev);
  wheat(env,prev,3);play(env,prev,'feed');play(env,prev,'flour');
  const old=env.store.get(prev.key);env.store.set(prev.legacyKey,'{');
  const f=env.open();success(f.load());
  assert.deepEqual(plain(f.state),{...plain(prev.state),version:3,replaced:false,exchanges:0});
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

test('连续交 100 张木匠干粮单，每单实际消耗 6 份小麦，重载后遍历旧编号不得再领奖或换单',()=>{
  const env=setup(),f=newFarm(env),seen=new Set();
  finishFirst(env,f);
  for(let i=0;i<100;i++){
    const prior=f.state.order;
    if(!prior.items.wheat || Object.keys(prior.items).length>1){
      const next=success(f.replace(prior.id,'timber'));
      assert.equal(next.coins,10+18*i);assert.equal(next.xp,10+i*5);
      rejected(f.deliver(prior.id));rejected(f.replace(next.order.id,'basket'));
      success(f.load());assert.deepEqual(plain(f.state.order),plain(next.order));
    }
    const current=f.state.order;
    assert.deepEqual(plain(current.items),{wheat:6});
    assert.ok(!seen.has(current.id));seen.add(current.id);
    rejected(f.deliver(current.id));
    wheat(env,f,6);
    success(f.deliver(current.id));success(f.load());
    for(const id of seen){rejected(f.deliver(id));rejected(f.replace(id,'timber'));}
    assert.equal(f.state.coins,10+18*(i+1));
    assert.equal(f.state.xp,10+5*(i+1));
    assert.equal(f.state.inventory.wheat,0);
    assert.equal(f.state.completed,i+2);
  }
});

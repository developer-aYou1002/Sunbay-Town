// node --test tests/farm-unit.cjs
'use strict';
const target = require('./target.cjs');
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const version = process.env.SUNBAY_VERSION || '0.1';
assert.ok(['0.1','0.2','0.3','0.4','0.5','main'].includes(version));
const game = (target.yard(version)?['craft.js','paths.js','layout.js','farm.js']:version>='0.3'?['craft.js','farm.js']:['farm.js'])
  .map(file=>readFileSync(resolve(target.dir(version),file),'utf8')).join('\n');
const key = version === 'main' ? 'qingwan.farm.main' : version === '0.5' ? 'qingwan.farm.v4' : version === '0.4' ? 'qingwan.farm.v3' : version === '0.3' ? 'qingwan.farm.v2' : 'qingwan.farm.v1';
function setup() {
  let time = Date.UTC(2026, 11, 27);
  const store = new Map();
  const env = {
    store, tick: ms => { time += ms; }, writes: 0,
    open() {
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
      vm.runInNewContext(game, { window, performance:{now:()=>time}, Date: class extends Date { static now() { return time; } } });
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
for (const hero of ['boy', 'girl']) {
  test(hero + ' · 首单、真实时间戳结算、扩田与重复提交', () => {
    const env = setup();
    let farm = env.open();
    assert.equal(farm.load().status, 'new');
    rejected(farm.start('other'));
    success(farm.start(hero));const s=success(require('./legacy-yard.cjs').legacy(farm));
    assert.equal(s.hero, hero);
    assert.equal(s.coins, 20);
    assert.equal(s.xp, 0);
    assert.equal(s.level, 1);
    assert.equal(s.plots.length, 12);
    assert.ok(s.plots.every(p => p === null));
    assert.deepEqual(Object.values(s.inventory), Array(version === 'main' ? 9 : version >= '0.3' ? 7 : 3).fill(0));
    assert.equal(farm.order(s).items.wheat, 4);
    assert.equal(farm.order(s).client, '木匠');
    rejected(farm.expand(12));
    rejected(farm.deliver(1));
    const priorWrites=env.writes;const swipe = [0, 1, 2, 3, 3, 2, 1, 0, 12, -1];
    const result = farm.plant(swipe, 'wheat');
    assert.deepEqual(Array.from(result.ids), ids(4));
    assert.equal(env.writes, priorWrites+1);
    assert.equal(farm.remaining(farm.state.plots[2]), 10000);
    env.tick(9999);
    assert.equal(farm.remaining(farm.state.plots[3]), 1);
    rejected(farm.harvest(swipe));
    env.tick(1);
    farm = env.open();
    assert.equal(farm.load().status, 'ok');
    assert.equal(farm.remaining(farm.state.plots[1]), 0);
    assert.equal(success(farm.harvest(swipe)).inventory.wheat, 4);
    rejected(farm.harvest(swipe));
    const delivered = success(farm.deliver(1));
    assert.equal(delivered.coins, 50);
    assert.equal(delivered.level, 2);
    assert.equal(delivered.xp, 10);
    assert.equal(delivered.inventory.wheat, 0);
    assert.equal(farm.order(delivered), null);
    assert.equal(farm.expandCost(delivered), 40);
    rejected(farm.deliver(1));
    farm = env.open();
    assert.equal(farm.load().status, 'ok');
    rejected(farm.deliver(1));
    const expanded = success(farm.expand(12));
    assert.equal(expanded.coins, 10);
    assert.equal(expanded.plots.length, 13);
    assert.equal(expanded.order.id, 2);
    assert.equal(farm.expandCost(expanded), 50);
    rejected(farm.expand(12));
    rejected(farm.expand(13));
    rejected(farm.deliver(1));
    assert.equal(env.writes, priorWrites+4);
    assert.equal(success(farm.plant([12], 'carrot')).coins, 8);
    env.tick(30000);
    farm = env.open();
    const loaded = farm.load().state;
    assert.equal(loaded.hero, hero);
    assert.equal(loaded.coins, 8);
    assert.equal(loaded.plots.length, 13);
    assert.equal(loaded.plots[12].crop, 'carrot');
    assert.equal(success(farm.harvest([12])).inventory.carrot, 1);
  });
}
test('三作物、余额不足、零金币自救、收售、非法输入', () => {
  const env = setup();
  const f = env.open();
  f.load();
  success(f.start('boy'));success(require('./legacy-yard.cjs').legacy(f));
  for (const crop of [null, 'apple', 'toString', '__proto__', ['carrot']]) rejected(f.plant([0], crop));
  rejected(f.plant(['0', -1, 1.5, 12, 999, NaN], 'wheat'));
  const planting = f.plant(ids(8), 'tomato');
  assert.deepEqual(Array.from(planting.ids), ids(5));
  assert.equal(f.state.coins, 0);
  rejected(f.plant([6], 'carrot'));
  success(f.plant([6], 'wheat'));
  env.tick(10000);
  const mature = success(f.harvest(ids(7)));
  assert.equal(mature.inventory.wheat, 1);
  assert.equal(mature.inventory.tomato, 0);
  for (const qty of [0, -1, 2, 0.25, '1', true, Infinity, NaN, null]) rejected(f.sell('wheat', qty));
  assert.equal(success(f.sell('wheat', 1)).coins, 2);
  success(f.plant([6], 'carrot'));
  env.tick(29999);
  rejected(f.harvest(ids(7)));
  env.tick(1);
  assert.equal(success(f.harvest(ids(7))).inventory.carrot, 1);
  assert.equal(success(f.sell('carrot', 1)).coins, 6);
  env.tick(19999);
  rejected(f.harvest(ids(7)));
  env.tick(1);
  assert.equal(success(f.harvest(ids(7))).inventory.tomato, 5);
  assert.equal(success(f.sell('tomato', 5)).coins, 66);
});
test('循环订单收益、累计经验升级、旧单拒付', () => {
  const env = setup();
  const f = env.open();
  f.load();
  success(f.start('girl'));success(require('./legacy-yard.cjs').legacy(f));
  finishFirst(env, f);
  let total = 10;
  for (let i = 0; i < 12; i++) {
    const { id, items, coins, xp } = f.order(f.state);
    assert.equal(id, i + 2);
    assert.equal(coins, (version>='0.4' ? [24,32,16,45] : [24,36,18,45])[i % 4]);
    assert.equal(xp, version>='0.4' ? [5,3,3,5][i % 4] : 5);
    total+=xp;
    for (const [crop, n] of Object.entries(items)) {
      success(f.plant(ids(n), crop));
      env.tick(f.crops[crop].seconds * 1000);
      success(f.harvest(ids(n)));
    }
    const before = f.state;
    rejected(f.deliver(id - 1));
    assert.equal(f.state, before);
    const after = success(f.deliver(id));
    assert.equal(after.coins, before.coins + coins);
    assert.equal(after.level, 2 + Math.floor((total - 10) / 30));
    assert.equal(after.xp, total);
    rejected(f.deliver(id));
    assert.equal(f.load().status, 'ok');
  }
});
test('全程免费种麦扩至 24 格，单价递增且拒绝重复购买', () => {
  const env = setup();
  const f = env.open();
  f.load();
  success(f.start('boy'));success(require('./legacy-yard.cjs').legacy(f));
  finishFirst(env, f);
  for (let n = 13; n < 24; n++) {
    const cost = 40 + (n - 12) * 10;
    assert.equal(f.expandCost(f.state), cost);
    while (f.state.coins < cost) {
      success(f.plant(ids(n), 'wheat'));
      env.tick(10000);
      success(f.harvest(ids(n)));
      success(f.sell('wheat', n));
    }
    const before = f.state.coins;
    assert.equal(success(f.expand(n)).coins, before - cost);
    assert.equal(f.state.plots.length, n + 1);
    rejected(f.expand(n));
  }
  assert.equal(f.expandCost(f.state), null);
  rejected(f.expand(24));
  assert.equal(f.load().status, 'ok');
});
test('写入失败无扣款、清档失败保留、只删本作存档', () => {
  const env = setup();
  env.store.set('other', 'keep');
  const f = env.open();
  env.denyRead = true;
  assert.equal(f.load().status, 'unavailable');
  rejected(f.start('girl'));
  rejected(f.reset());
  env.denyRead = false;
  f.load();
  env.denyWrite = true;
  rejected(f.start('girl'));
  assert.equal(f.state, null);
  env.denyWrite = false;
  const initial = success(f.start('girl'));
  const raw = env.store.get(key);
  env.denyWrite = true;
  rejected(f.plant(ids(3), 'carrot'));
  rejected(f.reset());
  assert.equal(f.state, initial);
  assert.equal(env.store.get(key), raw);
  env.denyWrite = false;
  success(f.reset());
  assert.equal(f.state, null);
  assert.equal(f.load().status, 'new');
  assert.equal(env.store.get('other'), 'keep');
});
test('损坏、缺字段、错版本、订单不符均保留原档，确认后才能重开', () => {
  const env = setup();
  const f = env.open();
  f.load();
  const s = success(f.start('girl'));
  const invalid = [
    { version: 99 }, { xp: 99 }, { completed: 1 }, { level: 3 }, { coins: -1 },
    { hero: '<div>' }, { order: null }, { order: { ...s.order, coins: 1000 } },
    { unlocks: {} }, { inventory: [] }, { inventory: { ...s.inventory, carrot: -3 } },
    { plots: Array(13).fill(null) }, { plots: [null] },
    { plots: Array(12).fill({ crop: 'tomato', plantedAt: 'now' }) },
    { completed: 2, xp: 15, level: 2, order: null, unlocks: { expansion: true, orders: false } }
  ];
  for (const raw of ['null', '{}', '', '{', 'wrong', ...invalid.map(o => JSON.stringify({ ...s, ...o }))]) {
    env.store.set(key, raw);
    assert.equal(f.load().status, 'broken', raw);
    rejected(f.start('boy'));
    rejected(f.plant([0], 'wheat'));
    assert.equal(env.store.get(key), raw);
  }
  success(f.reset());
  success(f.start('boy'));success(require('./legacy-yard.cjs').legacy(f));
});
test('另一标签页修改或损坏存档后拒绝旧快照写入', () => {
  const env = setup();
  const a = env.open();
  const b = env.open();
  a.load();
  b.load();
  success(a.start('girl'));
  rejected(b.start('boy'));
  b.load();
  success(a.plant([0], 'carrot'));
  rejected(b.plant([1], 'tomato'));
  assert.equal(b.load().state.coins, 18);
  env.store.set(key, '{');
  rejected(a.plant([1], 'carrot'));
  rejected(b.reset());
  assert.equal(env.store.get(key), '{');
});

if (version >= '0.3') {
  function fresh(){
    const env=setup(),f=env.open();f.load();success(f.start('girl'));
    return {env,f};
  }
  // 用早期合法存档单独测试每个环节，真实新档建造路线另由浏览器跑通。
  function kitchen(){
    const {env,f}=fresh();
    const s=JSON.parse(env.store.get(key));
    s.workshops={mill:[],coop:[],stove:[]};
    Object.assign(s.inventory,{wheat:8,feed:2,flour:2,egg:2});
    env.store.set(key,JSON.stringify(s));success(f.load());
    return {env,f};
  }
  const start=(f,item)=>{
    const result=f.beginGame(item);success(result);return result.game;
  };
  const pick=g=>g.read().grain.forEach((k,i)=>{if(k==='wheat')g.input('pick',i);});
  const turn=g=>{for(let i=1;i<=12;i++)g.input('quarter',i%4);};
  function cook(g,env){
    for(let i=0;i<500&&!g.read().done;i++){
      const r=g.read();
      if(Math.abs(r.pointer-r.target)<.07)g.input('heat');
      env.tick(20);
    }
  }
  function catchEggs(g,env,n=30000){
    for(let t=0;t<n;t+=50){
      const d=g.read().falling.find(d=>d.y>240&&d.y<340);
      if(d)g.input('move',d.bomb?(d.x<500?874:126):d.x);
      env.tick(50);
    }
  }
  function play(f,item){
    const g=start(f,item);
    if(item==='feed')pick(g);else turn(g);
    return success(g.claim());
  }
  test('开局空地、扩田与材料门槛、建造去重、缺金币和缺料保护',()=>{
    const {env,f}=fresh();
    for(const id of ['mill','coop','stove','__proto__'])rejected(f.build(id));
    assert.equal(f.state.coins,20);rejected(f.beginGame('feed'));
    success(require('./legacy-yard.cjs').legacy(f));finishFirst(env,f);rejected(f.build('mill'));
    success(f.plant(ids(5),'wheat'));env.tick(10000);success(f.harvest(ids(5)));
    env.denyWrite=true;rejected(f.build('mill'));env.denyWrite=false;
    assert.equal(f.state.inventory.wheat,5);
    success(f.build('mill'));rejected(f.build('mill'));
    assert.deepEqual([f.state.inventory.wheat,f.state.coins],[3,0]);
    play(f,'feed');env.tick(4000);rejected(f.build('coop'));
    assert.equal(f.state.inventory.feed,1);
    rejected(f.beginGame('egg'));rejected(f.beginGame('__proto__'));
  });
  test('筛错两次、退出、未过关与过期票据都无奖励，写入失败可以重试',()=>{
    const {env,f}=kitchen(),s=f.state;
    const bad=start(f,'feed');
    bad.read().grain.forEach((k,i)=>{if(k==='shoot')bad.input('pick',i);});
    assert.equal(bad.read().reward,0);rejected(bad.claim());
    const a=start(f,'feed');rejected(a.claim());pick(a);a.abort();rejected(a.claim());
    const old=start(f,'feed');pick(old);const b=start(f,'feed');rejected(old.claim());
    pick(b);env.denyWrite=true;rejected(b.claim());assert.equal(f.state,s);
    env.denyWrite=false;success(b.claim());rejected(b.claim());
    assert.equal(f.state.inventory.wheat,7);assert.equal(f.enqueue,undefined);
  });
  test('转磨反转和来回抖动不累计，三圈成功，取消中间项和到点拒退',()=>{
    const {env,f}=kitchen();
    play(f,'feed');
    const g=start(f,'flour');
    for(let i=0;i<30;i++){g.input('turn',0);g.input('turn',.5);}
    rejected(g.claim());g.input('release');
    for(let i=0;i<=60;i++)g.input('turn',i*Math.PI/10);
    success(g.claim());play(f,'feed');
    rejected(f.beginGame('flour'));
    env.tick(3999);success(f.cancelJob(2));
    const [a,b]=f.state.workshops.mill;
    assert.equal(b.start,a.start+4000);assert.equal(f.state.inventory.wheat,6);
    env.tick(1);rejected(f.cancelJob(b.id));
    assert.equal(f.state.inventory.feed,3);assert.equal(f.state.workshops.mill[0].id,3);
  });
  test('鸡舍不离线发蛋，暂停停止计时，30 秒有效时间后只领取一次',()=>{
    const {env,f}=kitchen();
    const empty=start(f,'egg');env.tick(30000);rejected(empty.claim());
    assert.equal(f.state.inventory.feed,2);assert.equal(f.state.inventory.egg,2);
    const g=start(f,'egg');
    g.pause(true);env.tick(120000);g.pause(false);
    assert.equal(g.read().elapsed,0);
    catchEggs(g,env,29950);env.tick(49);rejected(g.claim());
    assert.equal(g.read().done,false);env.tick(1);
    assert.equal(g.read().reward,3);
    env.denyWrite=true;rejected(g.claim());assert.equal(f.state.inventory.egg,2);
    env.denyWrite=false;success(g.claim());rejected(g.claim());
    assert.deepEqual([f.state.inventory.feed,f.state.inventory.egg],[1,5]);
  });
  test('旧鸡舍过期和未开工项都退料，落盘失败不生效，普通队列照常结算',()=>{
    const {env,f}=kitchen();
    play(f,'feed');play(f,'flour');
    const raw=JSON.parse(env.store.get(key));
    const start=raw.workshops.mill[0].start;
    raw.workshops.coop=[{id:3,item:'egg',start},{id:4,item:'egg',start:start+8000}];
    raw.nextJob=5;const text=JSON.stringify(raw);
    env.store.set(key,text);env.tick(10000);env.denyWrite=true;
    rejected(f.load());assert.equal(env.store.get(key),text);
    env.denyWrite=false;const before=env.writes;success(f.load());success(f.load());
    assert.equal(env.writes,before+1);
    assert.deepEqual([f.state.inventory.feed,f.state.inventory.egg,f.state.inventory.flour],[5,2,3]);
    assert.equal(f.state.workshops.coop.length,0);
  });
  test('三次失手不扣料，控火成功后取消第二张饼退回两种料，过期连带出售失败回滚',()=>{
    const {env,f}=kitchen(),s=f.state;
    const bad=start(f,'pancake');
    for(let i=0;i<3;i++){bad.input('heat');env.tick(3000);}
    rejected(bad.claim());assert.equal(f.state,s);
    const a=start(f,'pancake');cook(a,env);const one=success(a.claim());
    const b=start(f,'pancake');cook(b,env);success(b.claim());
    rejected(f.beginGame('pancake'));success(f.cancelJob(2));
    assert.deepEqual(f.state.inventory,one.inventory);
    env.tick(6000);const before=f.state;
    env.denyWrite=true;rejected(f.sell('pancake',1));assert.equal(f.state,before);
    env.denyWrite=false;success(f.sell('pancake',1));rejected(f.sell('pancake',2));
    assert.equal(f.state.inventory.pancake,version==='main'?1:0);
    assert.equal(f.state.coins,version==='main'?44:35);
  });
  test('坏队列保留原文，多页同时完成不能覆盖新进度',()=>{
    const {env,f}=kitchen(),other=env.open();other.load();
    const a=start(other,'flour');turn(a);
    play(f,'feed');play(f,'flour');rejected(a.claim());
    const base=env.store.get(key),[x,y]=f.state.workshops.mill;
    for(const jobs of [[x,x],[x,{...y,id:x.id}],[x,{...y,start:x.start}],[{...x,item:'egg'}],
      [{...x,item:'toString'}],[{...x,start:-1}],[null],{},[x,y,x,y]]){
      const s=JSON.parse(base);s.workshops.mill=jobs;const raw=JSON.stringify(s);
      env.store.set(key,raw);assert.equal(f.load().status,'broken');rejected(f.settle());
      assert.equal(env.store.get(key),raw);
    }
  });
}

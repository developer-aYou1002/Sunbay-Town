// node --test tests/farm-unit.cjs
'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { resolve } = require('node:path');
const vm = require('node:vm');
const version = process.env.SUNBAY_VERSION || '0.1';
assert.ok(['0.1','0.2','0.3'].includes(version));
const game = readFileSync(resolve(__dirname, '../可玩版本', version, 'farm.js'), 'utf8');
const key = version === '0.3' ? 'qingwan.farm.v2' : 'qingwan.farm.v1';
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
      vm.runInNewContext(game, { window, Date: class extends Date { static now() { return time; } } });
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
    const s = success(farm.start(hero));
    assert.equal(s.hero, hero);
    assert.equal(s.coins, 20);
    assert.equal(s.xp, 0);
    assert.equal(s.level, 1);
    assert.equal(s.plots.length, 12);
    assert.ok(s.plots.every(p => p === null));
    assert.deepEqual(Object.values(s.inventory), Array(version === '0.3' ? 7 : 3).fill(0));
    assert.equal(farm.order(s).items.wheat, 4);
    assert.equal(farm.order(s).client, '木匠');
    rejected(farm.expand(12));
    rejected(farm.deliver(1));
    const swipe = [0, 1, 2, 3, 3, 2, 1, 0, 12, -1];
    const result = farm.plant(swipe, 'wheat');
    assert.deepEqual(Array.from(result.ids), ids(4));
    assert.equal(env.writes, 2);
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
    assert.equal(env.writes, 5);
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
  success(f.start('boy'));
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
  success(f.start('girl'));
  finishFirst(env, f);
  for (let i = 0; i < 12; i++) {
    const { id, items, coins, xp } = f.order(f.state);
    assert.equal(id, i + 2);
    assert.equal(coins, [24, 36, 18, 45][i % 4]);
    assert.equal(xp, 5);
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
    assert.equal(after.level, 2 + Math.floor((i + 1) / 6));
    assert.equal(after.xp, 10 + 5 * (i + 1));
    rejected(f.deliver(id));
    assert.equal(f.load().status, 'ok');
  }
});
test('全程免费种麦扩至 24 格，单价递增且拒绝重复购买', () => {
  const env = setup();
  const f = env.open();
  f.load();
  success(f.start('boy'));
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
  success(f.start('boy'));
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

if (version === '0.3') {
  function kitchen(n=12) {
    const env = setup(), f = env.open();
    f.load();
    success(f.start('girl'));
    success(f.plant(ids(n), 'wheat'));
    env.tick(10000);
    success(f.harvest(ids(n)));
    for (const id of ['mill','coop','stove']) success(f.build(id));
    return { env, f };
  }
  test('建造去重、拒绝缺钱与未建先做，非法配方或缺料不扣款', () => {
    const env = setup(), f = env.open();
    f.load();success(f.start('boy'));
    rejected(f.enqueue('feed'));
    rejected(f.build('__proto__'));
    success(f.build('coop'));
    const s = success(f.plant(ids(4), 'tomato'));
    assert.equal(s.coins,1);
    const writes=env.writes;
    rejected(f.build('coop'));rejected(f.build('mill'));rejected(f.enqueue('egg'));
    for (const item of ['toString','wheat','__proto__',null,['egg']]) rejected(f.enqueue(item));
    assert.equal(f.state,s);assert.equal(env.writes,writes);
  });
  test('三格排队、取消中间项退原料、后续提前、已开工与重复取消拒绝', () => {
    const {env,f}=kitchen();
    const before=f.state;
    for(const item of ['feed','flour','feed']) success(f.enqueue(item));
    rejected(f.enqueue('flour'));rejected(f.cancelJob(1));
    const [a,b,c]=f.state.workshops.mill;
    assert.equal(c.start,b.start+6000);
    env.tick(3999);
    const after=success(f.cancelJob(b.id));
    assert.equal(after.inventory.wheat,before.inventory.wheat-2);
    assert.equal(after.workshops.mill[1].start,a.start+4000);
    rejected(f.cancelJob(b.id));
    env.tick(1);
    rejected(f.cancelJob(c.id));
    assert.equal(f.state.inventory.feed,1);
    assert.equal(f.state.inventory.wheat,10);
    assert.equal(f.state.workshops.mill[0].id,c.id);
  });
  test('到期先结算，正好到点可投喂、跨工坊做饼、即刻售出，每次仅写一笔', () => {
    const {env,f}=kitchen(3);
    success(f.enqueue('feed'));success(f.enqueue('flour'));
    const writes=env.writes;
    env.tick(4000);success(f.enqueue('egg'));
    assert.equal(env.writes,writes+1);
    env.tick(8000);success(f.enqueue('pancake'));
    assert.equal(env.writes,writes+2);
    env.tick(6000);success(f.sell('pancake',1));
    assert.equal(env.writes,writes+3);assert.equal(f.state.coins,25);
    assert.deepEqual(Object.values(f.state.inventory),Array(7).fill(0));
    assert.equal(f.state.baked,true);
    rejected(f.sell('pancake',1));
  });
  test('材料只够一半时保留面粉，等待中的鸡蛋饼取消后两种原料都退回', () => {
    const {env,f}=kitchen(6);
    success(f.enqueue('flour'));success(f.enqueue('flour'));success(f.enqueue('feed'));
    env.tick(12000);rejected(f.enqueue('pancake'));
    assert.equal(f.state.inventory.flour,2);
    env.tick(4000);success(f.enqueue('egg'));success(f.enqueue('feed'));
    env.tick(4000);success(f.enqueue('egg'));
    env.tick(12000);success(f.enqueue('pancake'));
    const before=f.state;
    const two=success(f.enqueue('pancake'));
    const after=success(f.cancelJob(two.workshops.stove[1].id));
    assert.deepEqual(after.inventory,before.inventory);
    assert.deepEqual(after.workshops,before.workshops);
    assert.equal(after.coins,before.coins);
  });
  test('离线多队列一次入库，重复刷新与时钟回拨不重复生产', () => {
    const {env,f}=kitchen();
    success(f.enqueue('feed'));success(f.enqueue('feed'));
    env.tick(8000);
    success(f.enqueue('egg'));success(f.enqueue('egg'));
    success(f.enqueue('flour'));success(f.enqueue('feed'));
    const writes=env.writes;
    env.tick(86400000);
    const restored=env.open();
    const s=success(restored.load());
    assert.deepEqual(Object.values(s.inventory),[7,0,0,1,1,2,0]);
    env.tick(-3600000);success(restored.settle());success(restored.load());
    assert.equal(env.writes,writes+1);
    assert.deepEqual(restored.state,s);
    rejected(f.settle());
    assert.deepEqual(JSON.parse(env.store.get(key)),JSON.parse(JSON.stringify(s)));
  });
  test('队列写入、退料、离线结算与连带操作写失败均回滚，重试只结算一次', () => {
    const {env,f}=kitchen();
    success(f.enqueue('feed'));success(f.enqueue('flour'));
    const initial=f.state, raw=env.store.get(key);
    env.denyWrite=true;
    rejected(f.enqueue('flour'));rejected(f.cancelJob(2));
    env.tick(4000);
    rejected(f.enqueue('egg'));rejected(f.settle());
    assert.equal(f.state,initial);assert.equal(env.store.get(key),raw);
    const retry=env.open();rejected(retry.load());
    assert.equal(retry.state.inventory.feed,0);
    env.denyWrite=false;success(retry.enqueue('egg'));
    assert.equal(retry.state.inventory.feed,0);
    env.tick(8000);success(retry.load());success(retry.load());
    assert.equal(retry.state.inventory.egg,1);assert.equal(retry.state.inventory.flour,1);
  });
  test('坏队列不会自动发货或覆盖原文', () => {
    const {env,f}=kitchen();
    success(f.enqueue('feed'));success(f.enqueue('flour'));
    const [a,b]=f.state.workshops.mill;
    const base=env.store.get(key);
    env.tick(99999);
    for(const jobs of [[a,a],[a,{...b,id:a.id}],[a,{...b,start:a.start}], [{...a,item:'egg'}],
        [{...a,item:'toString'}],[{...a,start:-1}],[null],{},[a,b,a,b]]){
      const s=JSON.parse(base);
      s.workshops.mill=jobs;
      const raw=JSON.stringify(s);
      env.store.set(key,raw);
      assert.equal(f.load().status,'broken');rejected(f.settle());
      assert.equal(env.store.get(key),raw);
    }
  });
}

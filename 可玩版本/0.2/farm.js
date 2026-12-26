// 晴湾小镇 0.2 · 兼容 0.1 存档 · 一次交易产生一份完整快照，写入成功才替换内存中的农场。
(() => {
  'use strict';
  const key = 'qingwan.farm.v1';
  const version = 1;
  const crops = freeze({
    wheat:  { name: '小麦',   cost: 0, seconds: 10, price: 2 },
    carrot: { name: '胡萝卜', cost: 2, seconds: 30, price: 6 },
    tomato: { name: '番茄',   cost: 4, seconds: 60, price: 12 }
  });
  const regular = [
    ['面点师', { wheat: 2, carrot: 2 }],
    ['摊主', { tomato: 2 }],
    ['木匠', { wheat: 6 }],
    ['摊主', { carrot: 3, tomato: 1 }]
  ];
  const has = (obj, id) => Object.prototype.hasOwnProperty.call(obj, id);
  const isCrop = id => typeof id === 'string' && has(crops, id);
  const isHero = hero => hero === 'girl' || hero === 'boy';
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const levelFor = xp => xp < 10 ? 1 : 2 + Math.floor((xp - 10) / 30);
  const expandCost = s => s.plots.length === 24 ? null : 40 + (s.plots.length - 12) * 10;
  const remaining = (tile, now = Date.now()) => {
    if (!tile) return 0;
    const elapsed = Math.max(0, now - tile.plantedAt);
    return Math.max(0, crops[tile.crop].seconds * 1000 - elapsed);
  };
  function nextOrder(completed, plotCount) {
    if (!completed) return { id: 1, client: '木匠', items: { wheat: 4 }, coins: 30, xp: 10 };
    if (plotCount === 12) return null;
    const [client, items] = regular[(completed - 1) % regular.length];
    const total = Object.entries(items).reduce((sum, [crop, n]) => sum + crops[crop].price * n, 0);
    return { id: completed + 1, client, items, coins: Math.ceil(total * 1.5), xp: 5 };
  }
  function freeze(data) {
    if (data && typeof data === 'object' && !Object.isFrozen(data)) {
      Object.values(data).forEach(freeze);
      Object.freeze(data);
    }
    return data;
  }

  // 拒绝意外字段、越界值以及与已交单数不符的进度和报酬，未知版本保留原样。
  function sameKeys(value, keys) {
    return value && typeof value === 'object' && !Array.isArray(value)
      && Object.keys(value).length === keys.length && keys.every(k => has(value, k));
  }
  function validPlot(t) {
    return t === null || (sameKeys(t, ['crop', 'plantedAt']) && isCrop(t.crop)
      && count(t.plantedAt) && Number.isFinite(new Date(t.plantedAt).getTime()));
  }
  function valid(s) {
    if (!sameKeys(s, ['version', 'hero', 'coins', 'xp', 'level', 'inventory', 'plots', 'completed', 'order', 'unlocks'])
        || s.version !== version || !isHero(s.hero) || !count(s.coins)) return false;
    if (!count(s.completed) || !count(s.xp) || s.xp !== (s.completed ? 10 + (s.completed - 1) * 5 : 0)
        || s.level !== levelFor(s.xp)) return false;
    if (!sameKeys(s.inventory, Object.keys(crops)) || !Object.values(s.inventory).every(count)) return false;
    if (!Array.isArray(s.plots) || s.plots.length < 12 || s.plots.length > 24
        || !s.plots.every(validPlot)) return false;
    if ((!s.completed && s.plots.length > 12) || (s.completed > 1 && s.plots.length === 12)
        || !sameKeys(s.unlocks, ['expansion', 'orders'])
        || s.unlocks.expansion !== (s.completed > 0) || s.unlocks.orders !== (s.plots.length > 12)) return false;
    const expected = nextOrder(s.completed, s.plots.length);
    if (!expected) return s.order === null;
    return sameKeys(s.order, Object.keys(expected))
      && ['id', 'client', 'coins', 'xp'].every(k => s.order[k] === expected[k])
      && sameKeys(s.order.items, Object.keys(expected.items))
      && Object.entries(expected.items).every(([k, n]) => s.order.items[k] === n);
  }

  let state = null, raw = null, status = 'unavailable';
  const errors = {
    unavailable: '无法读取本地存档，请允许浏览器保存数据后刷新。',
    broken: '存档损坏或版本不兼容，已保留原档。',
    stale: '存档已在其他页面更改，请刷新后继续。',
    write: '本地保存失败，本次操作未生效。请检查存储空间和权限。'
  };
  function load() {
    state = null;
    try {
      raw = window.localStorage.getItem(key);
      status = raw === null ? 'new' : 'broken';
    } catch {
      status = 'unavailable';
    }
    if (status === 'broken') {
      try {
        const data = JSON.parse(raw);
        if (valid(data)) {
          state = freeze(data);
          status = 'ok';
        }
      } catch { /* 原始内容保留供玩家处理 */ }
    }
    return { status, state, error: errors[status] };
  }
  const fail = error => ({ ok: false, state, error });
  function save(next, ids) {
    if (status === 'unavailable') return fail(errors.unavailable);
    if (next && status === 'broken') return fail(errors.broken);
    if (next && !valid(next)) return fail('数据异常，本次操作未生效。');
    try {
      const storage = window.localStorage;
      if (storage.getItem(key) !== raw) return fail(errors.stale);
      const encoded = next ? JSON.stringify(next) : null;
      if (next) storage.setItem(key, encoded);
      else storage.removeItem(key);
      raw = encoded;
    } catch {
      return fail(errors.write);
    }
    state = freeze(next);
    status = next ? 'ok' : 'new';
    return { ok: true, state, ids };
  }
  function start(hero) {
    if (!isHero(hero)) return fail('请选择一位主角。');
    if (status !== 'new') return fail(errors[status] || '已有农场存档。');
    return save({
      version, hero, coins: 20, xp: 0, level: 1,
      inventory: { wheat: 0, carrot: 0, tomato: 0 },
      plots: Array(12).fill(null), completed: 0, order: nextOrder(0, 12),
      unlocks: { expansion: false, orders: false }
    });
  }

  // 一笔划过的所有地块使用同一时间戳。按经过的顺序播种，余额不足时停下。
  function tend(ids, crop, harvesting) {
    if (!state) return fail(errors[status] || '请先选择主角。');
    if (!Array.isArray(ids) || (!harvesting && !isCrop(crop))) return fail('请选择作物和农田。');
    const plots = state.plots.slice();
    const inventory = { ...state.inventory };
    const done = [];
    const now = Date.now();
    let coins = state.coins;
    for (const id of new Set(ids)) {
      if (!count(id) || id >= plots.length) continue;
      const tile = plots[id];
      if (harvesting) {
        if (!tile || remaining(tile, now) > 0) continue;
        inventory[tile.crop]++;
        plots[id] = null;
      } else {
        if (tile) continue;
        if (coins < crops[crop].cost) {
          if (!done.length) return fail('金币不足，试试免费的小麦。');
          break;
        }
        coins -= crops[crop].cost;
        plots[id] = { crop, plantedAt: now };
      }
      done.push(id);
    }
    if (!done.length) return fail(harvesting ? '还没有可收获的作物。' : '请选择空田。');
    return save({ ...state, plots, coins, inventory }, done);
  }
  function sell(crop, qty) {
    if (!state) return fail(errors[status] || '请先选择主角。');
    if (!isCrop(crop) || !count(qty) || !qty) return fail('出售数量有误。');
    if (state.inventory[crop] < qty) return fail('仓库里的作物不够。');
    const inventory = { ...state.inventory, [crop]: state.inventory[crop] - qty };
    return save({ ...state, inventory, coins: state.coins + qty * crops[crop].price });
  }
  function deliver(orderId) {
    if (!state) return fail(errors[status] || '请先选择主角。');
    const order = state.order;
    if (!order || order.id !== orderId) return fail('这张订单已失效。');
    const inventory = { ...state.inventory };
    for (const [crop, n] of Object.entries(order.items)) {
      if (inventory[crop] < n) return fail('还差 ' + (n - inventory[crop]) + ' 份' + crops[crop].name + '。');
      inventory[crop] -= n;
    }
    const xp = state.xp + order.xp;
    const completed = state.completed + 1;
    return save({
      ...state, coins: state.coins + order.coins, inventory, xp, level: levelFor(xp), completed,
      order: nextOrder(completed, state.plots.length), unlocks: { ...state.unlocks, expansion: true }
    });
  }
  function expand(plotCount) {
    if (!state) return fail(errors[status] || '请先选择主角。');
    if (!state.unlocks.expansion) return fail('先完成木匠的首张订单。');
    if (plotCount !== state.plots.length) return fail('田块数已变化，请重新确认。');
    const cost = expandCost(state);
    if (cost === null) return fail('农田已全部开垦。');
    if (state.coins < cost) return fail('还差 ' + (cost - state.coins) + ' 金币。');
    const plots = [...state.plots, null];
    return save({
      ...state, coins: state.coins - cost, plots,
      order: nextOrder(state.completed, plots.length), unlocks: { ...state.unlocks, orders: true }
    });
  }
  window.Farm = Object.freeze({
    key, crops, get state() { return state; }, load, start, sell, deliver, expand, expandCost, remaining,
    order: s => s.order, plant: (ids, crop) => tend(ids, crop, false), harvest: ids => tend(ids, null, true),
    // 仅由界面在玩家明确确认清档后调用。
    reset: () => save(null)
  });
})();

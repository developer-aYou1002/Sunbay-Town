// 晴湾小镇 0.4 · 旧版只读，所有生产、换单和交付均按完整快照保存。
(() => {
  'use strict';
  const key = 'qingwan.farm.v3', previousKey = 'qingwan.farm.v2', legacyKey = 'qingwan.farm.v1';
  const version = 3, cleared = JSON.stringify({ version, cleared: true });
  const crops = freeze({
    wheat:  { name: '小麦',   cost: 0, seconds: 10, price: 2 },
    carrot: { name: '胡萝卜', cost: 2, seconds: 30, price: 6 },
    tomato: { name: '番茄',   cost: 4, seconds: 60, price: 12 }
  });
  const stations = freeze({
    mill: { name: '水磨坊', cost: 10, parts: { wheat:2 } },
    coop: { name: '鸡舍', cost: 12, parts: { feed:1 }, requires:'mill' },
    stove: { name: '灶台', cost: 10, parts: {}, requires:'coop', stock:{ flour:1, egg:1 } }
  });
  const recipes = freeze({
    feed: { name: '饲料', station: 'mill', inputs: { wheat: 1 }, seconds: 4, price: 3 },
    flour: { name: '面粉', station: 'mill', inputs: { wheat: 2 }, seconds: 6, price: 6 },
    egg: { name: '鸡蛋', station: 'coop', inputs: { feed: 1 }, seconds: 8, price: 5 },
    pancake: { name: '鸡蛋饼', station: 'stove', inputs: { flour: 1, egg: 1 }, seconds: 6, price: 15 }
  });
  const goods = freeze({ ...crops, ...recipes });
  const capacity = 3;
  // 每份委托由本地目录定价。旧版的四种普通单仍可原样履约。
  const requests = freeze({
    first:   ['木匠', { wheat: 4 }, '修桥的师傅们要吃馒头，帮我备点小麦吧！'],
    buns:    ['面点师', { wheat: 2, carrot: 2 }, '今天蒸胡萝卜花卷，想用现磨的麦子。'],
    tomato:  ['摊主', { tomato: 2 }, '早市开摊啦，给我挑两颗红透的番茄吧！'],
    timber:  ['木匠', { wheat: 6 }, '明早要去河边量木料，先给大伙儿备足干粮。'],
    basket:  ['摊主', { carrot: 3, tomato: 1 }, '给河畔的客人拼个菜篮，红的橙的都要！'],
    flour:   ['面点师', { flour: 2 }, '第一笼包子卖光了，等你送来面粉再揉面。'],
    eggs:    ['摊主', { egg: 2, carrot: 1 }, '我把鲜蛋搁在菜篮里，给熟客带一份。'],
    lunch:   ['木匠', { flour: 1, egg: 1 }, '木架搭好啦！大伙儿想自己擀顿鸡蛋面。'],
    pancake: ['面点师', { pancake: 1 }, '蒸笼还腾不开，帮我赶一张热乎的鸡蛋饼吧！']
  });
  const rotation = [
    ['buns','flour','pancake'], ['tomato','eggs'], ['timber','lunch'], ['basket']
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
  function unlocked(s, item) {
    if (isCrop(item)) return true;
    const recipe = recipes[item];
    return !!s.workshops[recipe.station] && Object.keys(recipe.inputs).every(k => unlocked(s, k));
  }
  const eligible = (s, code) => Object.keys(requests[code][1]).every(k => unlocked(s, k));
  const value = items => Object.entries(items).reduce((sum, [k, n]) => sum + goods[k].price * n, 0);
  function ticket(code, id) {
    const [client, items] = requests[code];
    return { id, client, items, coins: code === 'first' ? 30 : Math.ceil(value(items) * 1.5),
      xp: code === 'first' ? 10 : 5 };
  }
  function identify(order) {
    return Object.keys(requests).find(code => {
      const [client, items] = requests[code];
      return order.client === client && sameKeys(order.items, Object.keys(items))
        && Object.entries(items).every(([k, n]) => order.items[k] === n);
    });
  }
  // 新单才按已建成的整条生产链升级。新建筑、重载和后续扩田不会改变手上的单。
  const group = completed => rotation[(completed - 1) % rotation.length];
  const best = (s, codes) => codes.findLast(code => eligible(s, code));
  function nextOrder(s) {
    if (s.plots.length === 12) return null;
    const choices = group(s.completed);
    const preferred = best(s, choices);
    // 刚换到的恰好是下一轮的招牌菜时，优先换用这位街坊的另一种需求。
    const code = s.order && identify(s.order) === preferred
      ? best(s, choices.filter(k => k !== preferred)) || preferred : preferred;
    return ticket(code, s.completed + s.exchanges + 1);
  }
  function alternatives(s) {
    if (!s?.unlocks.orders || s.replaced) return [];
    const active = identify(s.order);
    // 保留一条无需种子钱的路线，另列当季鲜货与面点委托。预览不消耗换单机会。
    return [['timber','lunch'], ['eggs','basket','tomato'], ['pancake','flour','buns']]
      .map(codes => codes.find(code => code !== active && eligible(s, code)))
      .filter(Boolean).map(code => ({ code, ...ticket(code, s.order.id + 1) }));
  }
  function validOrder(s, source) {
    const { completed, order } = s, old = source < version;
    if (!old && (!count(s.exchanges) || typeof s.replaced !== 'boolean'
        || s.exchanges > Math.max(0, completed - 1) + Number(s.replaced)
        || (s.replaced && (!s.unlocks.orders || !s.exchanges)))) return false;
    if (completed && !s.unlocks.orders) return order === null;
    if (!sameKeys(order, ['id','client','items','coins','xp'])) return false;
    const code = identify(order);
    if (!code) return false;
    if (!completed) {
      if (code !== 'first') return false;
    } else if (old) {
      if (code !== group(completed)[0]) return false;
    } else if (code === 'first' || !eligible(s, code) || (!s.replaced && !group(completed).includes(code))) {
      return false;
    }
    const expected = ticket(code, completed + (old ? 0 : s.exchanges) + 1);
    return count(order.id) && ['id','coins','xp'].every(k => order[k] === expected[k]);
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
  // 未建造用 null，已建造用按开始时间排列的队列。只存配方名，退料和产出由配方表决定。
  const duration = item => recipes[item].seconds * 1000;
  const finish = job => job.start + duration(job.item);
  function validProduction(s) {
    if (!sameKeys(s.workshops, Object.keys(stations)) || !count(s.nextJob) || !s.nextJob
        || typeof s.baked !== 'boolean') return false;
    const ids = new Set();
    return Object.entries(s.workshops).every(([id, jobs]) => jobs === null ||
      (Array.isArray(jobs) && jobs.length <= capacity && jobs.every((job, i) => {
        if (!sameKeys(job, ['id', 'item', 'start']) || !count(job.id) || !job.id || job.id >= s.nextJob
            || ids.has(job.id) || typeof job.item !== 'string' || !has(recipes, job.item)
            || recipes[job.item].station !== id || !count(job.start) || finish(job) > 8640000000000000) return false;
        ids.add(job.id);
        return !i || (jobs[i-1].id < job.id && finish(jobs[i-1]) === job.start);
      })));
  }
  function addWorkshops(s) {
    return { ...s, version, inventory: { ...s.inventory, feed: 0, flour: 0, egg: 0, pancake: 0 },
      workshops: { mill: null, coop: null, stove: null }, nextJob: 1, baked: false };
  }
  function upgrade(s) {
    return { ...(s.version === 1 ? addWorkshops(s) : s), version, exchanges: 0, replaced: false };
  }
  function valid(s, source = version) {
    const legacy = source === 1;
    if (!sameKeys(s, ['version', 'hero', 'coins', 'xp', 'level', 'inventory', 'plots', 'completed', 'order', 'unlocks',
        ...(legacy ? [] : ['workshops', 'nextJob', 'baked']),
        ...(source === version ? ['exchanges', 'replaced'] : [])])
        || s.version !== source || !isHero(s.hero) || !count(s.coins)) return false;
    if (!count(s.completed) || !count(s.xp) || s.xp !== (s.completed ? 10 + (s.completed - 1) * 5 : 0)
        || s.level !== levelFor(s.xp)) return false;
    if (!legacy && !validProduction(s)) return false;
    if (!sameKeys(s.inventory, Object.keys(legacy ? crops : goods)) || !Object.values(s.inventory).every(count)) return false;
    if (!Array.isArray(s.plots) || s.plots.length < 12 || s.plots.length > 24
        || !s.plots.every(validPlot)) return false;
    if ((!s.completed && s.plots.length > 12) || (s.completed > 1 && s.plots.length === 12)
        || !sameKeys(s.unlocks, ['expansion', 'orders'])
        || s.unlocks.expansion !== (s.completed > 0) || s.unlocks.orders !== (s.plots.length > 12)) return false;
    return validOrder(s, source);
  }

  let active=null;
  // 不跨过新版坏档或清档标记去恢复更老的进度。首次落盘前检查源档有没有变化。
  function read(storage) {
    for (const [k, source] of [[key,3], [previousKey,2], [legacyKey,1]]) {
      const raw = storage.getItem(k);
      if (raw !== null) return { raw, source };
    }
    return { raw: null, source: version };
  }
  let state = null, snapshot, status = 'unavailable';
  const errors = {
    unavailable: '无法读取本地存档，请允许浏览器保存数据后刷新。',
    broken: '存档损坏或版本不兼容，已保留原档。',
    stale: '存档已在其他页面更改，请刷新后继续。',
    write: '本地保存失败，本次操作未生效。请检查存储空间和权限。'
  };
  // 首页不访问浏览器存储。点重新开始后只保留本版原文供覆盖前比对，不导入或结算。
  function leave() {
    active=null;state=null;status='unavailable';snapshot=null;
  }
  function prepareStart() {
    leave();
    try {
      snapshot={raw:window.localStorage.getItem(key),source:version};
      status='choosing';
      return {ok:true, overwrite:snapshot.raw!==null && snapshot.raw!==cleared};
    } catch { return fail(errors.unavailable); }
  }
  function load() {
    active=null;
    state = null;
    try {
      snapshot = read(window.localStorage);
      const { raw, source } = snapshot;
      status = raw === null || (source >= 2 && raw === JSON.stringify({ version: source, cleared: true }))
        ? 'new' : 'broken';
    } catch {
      status = 'unavailable';
    }
    if (status === 'broken') {
      try {
        const { raw, source } = snapshot, data = JSON.parse(raw);
        if (valid(data, source)) {
          state = freeze(source === version ? data : upgrade(data));
          status = 'ok';
        }
      } catch { /* 原始内容保留供玩家处理 */ }
    }
    if (state) {
      const returned=state.workshops.coop?.length||0;
      return { status, returned, ...settle() };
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
      const current = status === 'choosing' ? { raw: storage.getItem(key), source: version } : read(storage);
      if (current.raw !== snapshot.raw || current.source !== snapshot.source) return fail(errors.stale);
      const older = !next && (storage.getItem(previousKey) !== null || storage.getItem(legacyKey) !== null);
      const encoded = next ? JSON.stringify(next) : (older ? cleared : null);
      if (encoded !== null) storage.setItem(key, encoded);
      else storage.removeItem(key);
      snapshot = { raw: encoded, source: version };
    } catch {
      return fail(errors.write);
    }
    state = freeze(next);
    status = next ? 'ok' : 'new';
    return { ok: true, state, ids };
  }
  function start(hero, confirmed = false) {
    if (!isHero(hero)) return fail('请选择一位主角。');
    if (status === 'choosing') {
      if (snapshot.raw !== null && snapshot.raw !== cleared && confirmed !== true) return fail('请先确认替换本版存档。');
    } else if (status !== 'new') return fail(errors[status] || '已有农场存档。');
    return save(upgrade({
      version: 1, hero, coins: 20, xp: 0, level: 1,
      inventory: { wheat: 0, carrot: 0, tomato: 0 },
      plots: Array(12).fill(null), completed: 0, order: ticket('first', 1),
      unlocks: { expansion: false, orders: false }
    }));
  }

  // 单一时刻、单次落盘。操作总是看到截至 now 的产出，即使后台暂停了画面计时器。
  // 若操作被拒，仍保留已到期的产出。写盘失败则结算和操作一起回滚。
  const change = (next, ids) => ({ next, ids });
  const reject = error => ({ error });
  function transact(action, ...args) {
    if (!state) return fail(errors[status] || '请先选择主角。');
    const now = Date.now(), produced = [];
    let settled = state;
    // 早期 0.3 的自动产蛋不再生效。连同过期未结算项，原量退回饲料。
    const legacyEggs=state.workshops.coop?.length;
    if(legacyEggs)settled={...state,inventory:{...state.inventory,feed:state.inventory.feed+legacyEggs},
      workshops:{...state.workshops,coop:[]}};
    for (const [id, jobs] of Object.entries(state.workshops)) {
      if (id==='coop' || !jobs?.length || finish(jobs[0]) > now) continue;
      if (settled === state) settled = { ...state, inventory: { ...state.inventory }, workshops: { ...state.workshops } };
      let n = 0;
      while (n < jobs.length && finish(jobs[n]) <= now) {
        const item = jobs[n++].item;
        settled.inventory[item]++;
        if (item === 'pancake') settled.baked = true;
        produced.push(item);
      }
      settled.workshops[id] = jobs.slice(n);
    }
    const result = action ? action(settled, now, ...args) : {};
    const next = result.next || settled;
    if (next !== state) {
      const saved = save(next, result.ids);
      if (!saved.ok) return saved;
    }
    if (result.error) return { ...fail(result.error), produced };
    return { ok: true, state, produced, ids: result.ids };
  }
  const settle = () => transact(null);
  const withQueue = (s, id, jobs) => ({ ...s, workshops: { ...s.workshops, [id]: jobs } });
  function requirement(s,id){
    if(typeof id!=='string'||!has(stations,id))return {error:'请选择建筑。'};
    if(s.workshops[id])return {error:'已经建好了。'};
    const site=stations[id];
    if(id==='mill' && s.plots.length<13)return {error:'完成首单，开出第 13 格田',go:'expand'};
    if(site.requires && !s.workshops[site.requires])
      return {error:'先建造'+stations[site.requires].name,go:site.requires};
    for(const [k,n] of Object.entries(site.stock||site.parts)){
      if(s.inventory[k]<n)return {error:'还差 '+(n-s.inventory[k])+' 份'+goods[k].name,
        go:k==='wheat'?'wheat':recipes[k].station};
    }
    if(s.coins<site.cost)return {error:'还差 '+(site.cost-s.coins)+' 金币',go:'warehouse'};
    return {};
  }
  function build(s, now, id) {
    const {error}=requirement(s,id);
    if(error)return reject(error);
    const {parts,cost}=stations[id],inventory={...s.inventory};
    for(const [k,n] of Object.entries(parts))inventory[k]-=n;
    return change({ ...withQueue(s,id,[]),inventory,coins:s.coins-cost });
  }
  function available(s,item){
    if(typeof item!=='string'||!has(recipes,item))return '未知配方。';
    const {station,inputs}=recipes[item],jobs=s.workshops[station];
    if(!jobs)return '请先建造'+stations[station].name+'。';
    if(jobs.length>=capacity)return '队列已满，请稍等。';
    for(const [k,n] of Object.entries(inputs)){
      if(s.inventory[k]<n)return '还差 '+(n-s.inventory[k])+' 份'+goods[k].name+'。';
    }
  }
  function complete(s,now,item,reward){
    const error=available(s,item);
    if(error)return reject(error);
    const {station,inputs}=recipes[item],jobs=s.workshops[station],inventory={...s.inventory};
    for(const [k,n] of Object.entries(inputs))inventory[k]-=n;
    if(item==='egg'){
      inventory.egg+=reward;
      return change({...s,inventory});
    }
    const start=jobs.length?finish(jobs.at(-1)):now;
    const queue=[...jobs,{id:s.nextJob,item,start}];
    return change({...withQueue(s,station,queue),inventory,nextJob:s.nextJob+1});
  }
  // 局内不预扣。只有当前未领取的一局可以提交，写入失败时可以重试原结果。
  function beginGame(item){
    const result=settle();
    if(!result.ok)return result;
    const error=available(state,item);
    if(error)return {...fail(error),produced:result.produced};
    const round=window.SunbayRound(item);
    active=round;
    function claim(){
      if(active!==round)return fail('这一局已结束。');
      const {done,reward}=round.read();
      if(!done||!reward)return fail('本局还未过关。');
      const saved=transact(complete,item,reward);
      if(saved.ok)active=null;
      return saved;
    }
    const abort=()=>{if(active===round)active=null;};
    return {...result,game:Object.freeze({...round,claim,abort})};
  }
  function cancelJob(s, now, jobId) {
    for (const [id, jobs] of Object.entries(s.workshops)) {
      if (!jobs) continue;
      const index = jobs.findIndex(j => j.id === jobId);
      if (index < 0) continue;
      if (!index || jobs[index].start <= now) return reject('已经开工，不能退料。');
      const queue = jobs.slice(0, index);
      for (const job of jobs.slice(index + 1)) queue.push({ ...job, start: finish(queue.at(-1)) });
      const inventory = { ...s.inventory };
      for (const [k, n] of Object.entries(recipes[jobs[index].item].inputs)) inventory[k] += n;
      return change({ ...withQueue(s, id, queue), inventory });
    }
    return reject('这份配方已完成或已取消。');
  }

  // 一笔划过的所有地块使用同一时间戳。按经过的顺序播种，余额不足时停下。
  function tend(s, now, ids, crop, harvesting) {
    if (!Array.isArray(ids) || (!harvesting && !isCrop(crop))) return reject('请选择作物和农田。');
    const plots = s.plots.slice();
    const inventory = { ...s.inventory };
    const done = [];
    let coins = s.coins;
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
          if (!done.length) return reject('金币不足，试试免费的小麦。');
          break;
        }
        coins -= crops[crop].cost;
        plots[id] = { crop, plantedAt: now };
      }
      done.push(id);
    }
    if (!done.length) return reject(harvesting ? '还没有可收获的作物。' : '请选择空田。');
    return change({ ...s, plots, coins, inventory }, done);
  }
  function sell(s, now, crop, qty) {
    if (typeof crop !== 'string' || !has(goods, crop) || !count(qty) || !qty) return reject('出售数量有误。');
    if (s.inventory[crop] < qty) return reject('仓库里的存货不够。');
    const inventory = { ...s.inventory, [crop]: s.inventory[crop] - qty };
    return change({ ...s, inventory, coins: s.coins + qty * goods[crop].price });
  }
  function replace(s, now, orderId, choice) {
    if (!s.order || s.order.id !== orderId) return reject('这张订单已失效。');
    if (!s.unlocks.orders) return reject('完成首单并开出第 13 块田后才能换单。');
    if (s.replaced) return reject('这次已换过单，交货后可再换。');
    const offer = alternatives(s).find(o => o.code === choice);
    if (!offer) return reject('这份委托暂不可选。');
    return change({ ...s, order: ticket(choice, offer.id), exchanges: s.exchanges + 1, replaced: true });
  }
  function deliver(s, now, orderId) {
    const order = s.order;
    if (!order || order.id !== orderId) return reject('这张订单已失效。');
    const inventory = { ...s.inventory };
    for (const [crop, n] of Object.entries(order.items)) {
      if (inventory[crop] < n) return reject('还差 ' + (n - inventory[crop]) + ' 份' + goods[crop].name + '。');
      inventory[crop] -= n;
    }
    const xp = s.xp + order.xp;
    const completed = s.completed + 1;
    const next = { ...s, coins: s.coins + order.coins, inventory, xp, level: levelFor(xp), completed,
      replaced: false, unlocks: { ...s.unlocks, expansion: true } };
    return change({ ...next, order: nextOrder(next) });
  }
  function expand(s, now, plotCount) {
    if (!s.unlocks.expansion) return reject('先完成木匠的首张订单。');
    if (plotCount !== s.plots.length) return reject('田块数已变化，请重新确认。');
    const cost = expandCost(s);
    if (cost === null) return reject('农田已全部开垦。');
    if (s.coins < cost) return reject('还差 ' + (cost - s.coins) + ' 金币。');
    const plots = [...s.plots, null];
    const next = { ...s, coins: s.coins - cost, plots, unlocks: { ...s.unlocks, orders: true } };
    return change({ ...next, order: s.order || nextOrder(next) });
  }
  window.Farm = Object.freeze({
    key, previousKey, legacyKey, crops, stations, recipes, goods, capacity, get state() { return state; },
    alternatives: () => alternatives(state), replace: (id, code) => transact(replace, id, code),
    value, message: o => requests[identify(o)][2],
    load, leave, prepareStart, start, expandCost, remaining, finish, settle, order: s => s.order,
    sell: (item, qty) => transact(sell, item, qty), deliver: id => transact(deliver, id),
    expand: n => transact(expand, n), build: id => transact(build, id),
    requirement, beginGame, cancelJob: id => transact(cancelJob, id),
    plant: (ids, crop) => transact(tend, ids, crop, false), harvest: ids => transact(tend, ids, null, true),
    // 仅由界面在玩家明确确认清档后调用。
    reset: () => {const r=save(null);if(r.ok)active=null;return r;}
  });
})();

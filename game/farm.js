// 晴湾小镇主线 · 旧版只读，所有生产、换单和交付均按完整快照保存。
(() => {
  'use strict';
  const yard = window.Homestead;
  // 主线沿用同一个存档位置，结构版本与发布标签分别管理。历史试玩进度只读。
  const key = 'qingwan.farm.main', yardKey = 'qingwan.farm.v4';
  const previousKey = 'qingwan.farm.v3', workshopKey = 'qingwan.farm.v2', legacyKey = 'qingwan.farm.v1';
  const version = 9, cleared = JSON.stringify({ version, cleared: true });
  const archives = [[yardKey, 4], [previousKey, 3], [workshopKey, 2], [legacyKey, 1]];
  const saveKeys = Object.freeze([key, ...archives.map(([k]) => k)]);
  const staples = freeze({
    wheat:  { name: '小麦',   cost: 0, seconds: 10, price: 2 },
    carrot: { name: '胡萝卜', cost: 2, seconds: 30, price: 6 },
    tomato: { name: '番茄',   cost: 4, seconds: 60, price: 12 }
  });
  const crops = freeze({...staples, cosmos:{ name:'波斯菊', cost:0, seconds:15, price:8 }});
  const fair = freeze({reward:30, fountainCost:12, price:4, discount:2, maxSeeds:99});
  const packets = s => s.town.bought - s.town.sown;
  const seedPrice = s => s.town.fountain ? fair.discount : fair.price;
  // 开集时两包够送花和迎客，第一次合购省两币，单包与喷泉价不变。
  const packetCost=(s,n)=>n===2&&!s.town.bought?6:n*seedPrice(s);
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
  const goods = freeze({ ...crops, ...recipes, fish:{name:'鲫鱼',price:4} });
  const capacity = 3;
  // 每份委托由本地目录定价。旧版的四种普通单仍可原样履约。
  const requests = freeze({
    first:   ['木匠', { wheat: 4 }, '修桥的师傅们要吃馒头，帮我备点小麦吧！'],
    fish:    ['摊主', { fish: 2 }, '早市想添一锅鲫鱼汤，帮我从桥边钓两条吧！'],
    buns:    ['面点师', { wheat: 2, carrot: 2 }, '今天蒸胡萝卜花卷，想用现磨的麦子。'],
    tomato:  ['摊主', { tomato: 2 }, '早市开摊啦，给我挑两颗红透的番茄吧！'],
    timber:  ['木匠', { wheat: 6 }, '明早要去河边量木料，先给大伙儿备足干粮。'],
    market:  ['摊主', { tomato: 2, carrot: 1 }, '番茄红了，配根脆萝卜做一份早市沙拉吧！'],
    muffin:  ['面点师', { carrot: 3 }, '想给孩子们蒸一锅萝卜糕，挑几根甜的吧！'],
    rolls:   ['面点师', { wheat: 4 }, '留几穗好麦给我，下午做一炉小麦卷。'],
    basket:  ['摊主', { carrot: 3, tomato: 1 }, '给河畔的客人拼个菜篮，红的橙的都要！'],
    flour:   ['面点师', { flour: 2 }, '第一笼包子卖光了，等你送来面粉再揉面。'],
    eggs:    ['摊主', { egg: 2, carrot: 1 }, '我把鲜蛋搁在菜篮里，给熟客带一份。'],
    lunch:   ['木匠', { flour: 1, egg: 1 }, '木架搭好啦！大伙儿想自己擀顿鸡蛋面。'],
    pancake: ['面点师', { pancake: 1 }, '蒸笼还腾不开，帮我赶一张热乎的鸡蛋饼吧！']
  });
  // 每类订单按整单定价，使用整数百分比。收据的第二句在交替回访时出现。
  const notes = freeze({
    first: ['修桥备粮','师傅们今天有热馒头吃啦！','多谢这袋新麦！'],
    fish: ['河湾鲜汤','锅里正炖着豆腐，这两条鱼来得巧！','今天的鱼汤，给你留第一碗。'],
    buns: ['花卷馅料','这批胡萝卜甜，蒸出来肯定香！','花卷刚好赶上了早市！'],
    tomato: ['鲜红番茄','瞧这色泽，摆在头一排准没错！','老顾客正等着这篮番茄呢！'],
    timber: ['工地干粮','屋顶刚铺好，正好开饭！','量完木料，大家都饿了！'],
    market: ['早市沙拉','一拌就香，开摊喽！','这篮鲜菜，刚摆出来就有人问！'],
    muffin: ['萝卜甜糕','甜丝丝的，孩子们一定喜欢！','萝卜糕这就上笼！'],
    rolls: ['麦香小卷','这麦香，隔着纸袋都闻得到！','小麦卷出炉了，给你留一个！'],
    basket: ['时蔬拼篮','红的橙的，搭在一起真好看！','这篮鲜蔬，我给河畔人家送去！'],
    flour: ['面铺补粉','这粉细，揉出面团准筋道！','赶上第二笼了，多亏你！'],
    eggs: ['晨市鲜货','我拿麦秆垫好，路上磕不坏！','鸡蛋配鲜菜，熟客就爱这一篮！'],
    lunch: ['工棚午餐','一碗鸡蛋面，干起活来有劲！','大伙儿都夸这碗面香！'],
    pancake: ['趁热送饼','饼边焦脆，火候真准！','热饼来得巧，客人刚落座！']
  });
  const tariffs = freeze({ basic:[130,3], combo:[150,5], craft:[180,8], meal:[200,10] });
  function tier(code) {
    if (code === 'pancake') return 'meal';
    const items = Object.keys(requests[code][1]);
    if (items.some(k => recipes[k])) return 'craft';
    return items.length > 1 ? 'combo' : 'basic';
  }
  const rotation = [
    ['buns','flour','pancake'], ['tomato','eggs'], ['timber','lunch'], ['basket']
  ];
  const has = (obj, id) => Object.prototype.hasOwnProperty.call(obj, id);
  const isCrop = id => typeof id === 'string' && has(crops, id);
  const isHero = hero => hero === 'girl' || hero === 'boy';
  const count = n => Number.isSafeInteger(n) && n >= 0;
  const levelFor = xp => xp < 10 ? 1 : 2 + Math.floor((xp - 10) / 30);
  const expandCost = s => s.plots.length === 24 ? null : s.plots.length < 12 ? [10,15,18,20,23,26,29,32,35][s.plots.length-3] : 40 + (s.plots.length - 12) * 10;
  const remaining = (tile, now = Date.now()) => {
    if (!tile) return 0;
    const elapsed = Math.max(0, now - tile.plantedAt);
    return Math.max(0, crops[tile.crop].seconds * 1000 - elapsed);
  };
  function unlocked(s, item) {
    if (item === 'fish' || isCrop(item)) return true;
    const recipe = recipes[item];
    return !!s.workshops[recipe.station] && Object.keys(recipe.inputs).every(k => unlocked(s, k));
  }
  const eligible = (s, code) => Object.keys(requests[code][1]).every(k => unlocked(s, k));
  const value = items => Object.entries(items).reduce((sum, [k, n]) => sum + goods[k].price * n, 0);
  function ticket(code, id, honored = false) {
    const [client, items] = requests[code];
    const [rate, reward] = tariffs[honored ? 'combo' : tier(code)];
    return { id, client, items, coins: code === 'first' ? 30 : Math.ceil(value(items) * rate / 100),
      xp: code === 'first' ? 10 : reward };
  }
  function identify(order) {
    if(order.client===requests.first[0] && sameKeys(order.items,['wheat']) && order.items.wheat===3)return 'first';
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
    if (!s.unlocks.orders) return null;
    const choices = group(s.completed);
    const preferred = best(s, choices.filter(k => !s.book.recent.includes(k))) || best(s, choices);
    // 刚换到的恰好是下一轮的招牌菜时，优先换用这位街坊的另一种需求。
    const fallback = { timber:'rolls', basket:'market', tomato:'market', buns:'rolls' };
    const code = s.order && identify(s.order) === preferred
      ? best(s, choices.filter(k => k !== preferred)) || fallback[preferred] || preferred : preferred;
    return ticket(code, s.completed + s.exchanges + 1);
  }
  // 同一份进度总是给出相同选项。预览、取消和刷新不改变近期记录。
  function alternatives(s) {
    if (!s?.unlocks.orders || s.replaced) return [];
    const used = new Set([identify(s.order)]);
    const rows = [];
    const recent = s.book.recent;
    const ready = code => Object.entries(requests[code][1]).every(([k,n]) => s.inventory[k] >= n);
    function pick(label, pool, bonus) {
      const score = code => bonus(code) - (recent[0] === code ? 17 : recent.includes(code) ? 12 : 0);
      const code = pool.filter(c => !used.has(c) && eligible(s,c))
        .sort((a,b) => score(b) - score(a))[0];
      if (!code) return;
      used.add(code);
      rows.push({code, label, ...ticket(code, s.order.id + 1)});
    }
    // 至少一张随时可交或仅需免费麦。订单免种子钱时，零金币也能继续。
    pick('轻松完成', ['timber','rolls',...['tomato','buns','flour','muffin'].filter(ready)],
      c => (ready(c) ? 40 : 0) + (c === 'timber' ? 1 : 0));
    pick('高额委托', ['pancake','eggs','lunch','basket','market'],
      c => (ready(c) ? 40 : 0) + (c === 'pancake' && s.inventory.egg ? (s.inventory.flour ? 60 : 18) : 0));
    pick('日常经营', ['flour','buns','muffin','tomato'],
      c => (ready(c) ? 20 : 0) + (c === 'flour' && s.workshops.mill?.some(j => j.item === 'flour') ? 8 : 0)
        - (rows.some(o=>o.client === requests[c][0]) ? 6 : 0));
    // 保留三种经营选择。鱼单自选，不改变普通轮次和手上的报价。
    pick('河畔鲜货', ['fish'], () => 0);
    return [rows[0],rows[2],rows[1],rows[3]];
  }
  function validBook(s) {
    const b = s.book, kinds = Object.keys(tariffs);
    if (!sameKeys(b,[...kinds,'recent','honored']) || !kinds.every(k=>count(b[k]))
        || typeof b.honored !== 'boolean' || (b.honored && (!s.order || !s.completed))
        || !Array.isArray(b.recent) || b.recent.length > Math.min(s.completed,2)
        || !b.recent.every(c => typeof c === 'string' && has(requests,c))) return false;
    return kinds.reduce((n,k)=>n+b[k],0) === Math.max(0,s.completed-1)
      && s.xp === kinds.reduce((n,k)=>n+b[k]*tariffs[k][1],s.completed ? 10 : 0);
  }
  function validOrder(s, source) {
    const { completed, order } = s, old = source < 3;
    if (!old && (!count(s.exchanges) || typeof s.replaced !== 'boolean'
        || s.exchanges > Math.max(0, completed - 1) + Number(s.replaced)
        || (s.replaced && (!s.unlocks.orders || !s.exchanges)))) return false;
    if (completed && !s.unlocks.orders) return order === null;
    if (!sameKeys(order, ['id','client','items','coins','xp'])) return false;
    const code = identify(order);
    if (source<7 && (code==='fish'||s.book?.recent.includes('fish'))) return false;
    if (!code || (['market','rolls','muffin','fish'].includes(code) && (!s.book || s.book.honored))) return false;
    if (s.book?.honored && (s.book.recent.length || tier(code) === 'combo')) return false;
    if (!completed) {
      if (code !== 'first' || order.items.wheat!==(s.plots.length===3?3:4)) return false;
    } else if (old) {
      if (code !== group(completed)[0]) return false;
    } else if (code === 'first' || !eligible(s, code) || (!s.replaced && !group(completed).includes(code)
        && !(code === 'rolls' && completed % 2 === 1) && !(code === 'market' && completed % 2 === 0))) {
      return false;
    }
    const expected = ticket(code, completed + (old ? 0 : s.exchanges) + 1, !s.book || s.book.honored);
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
  const finish = job => job.start + duration(job.item) - (job.green?1000:0);
  // 厨房成长按需写入。早期主线没有此字段，原库存按普通品质计算。
  const initialKitchen = freeze({milled:0, good:0, perfect:0, love:0, breed:'', growth:0,
    coopLevel:1, breakfast:0, stall:false, sold:0});
  const kitchen = s => s.kitchen || initialKitchen;
  const grades = freeze([{name:'普通',price:15},{name:'优秀',price:19},{name:'完美',price:24}]);
  const hens = freeze({
    amber:{name:'琥珀鸡',benefit:'金蛋多加 1 分'},
    snow:{name:'雪羽鸡',benefit:'挡住首枚炸弹'}
  });
  const menu = freeze({
    carrot:{name:'萝卜脆饼',price:31},
    tomato:{name:'番茄蛋卷',price:39}
  });
  function validKitchen(s){
    const k=s.kitchen;
    if(!sameKeys(k,Object.keys(initialKitchen)))return false;
    return ['milled','good','perfect','love','growth','breakfast','sold'].every(id=>count(k[id]))
      && k.milled<=3 && k.good+k.perfect<=s.inventory.pancake && k.love<=100 && k.growth<=2 && k.breakfast<=3
      && (k.breed==='' ? !k.growth : typeof k.breed==='string' && has(hens,k.breed) && !!s.workshops.coop)
      && (k.coopLevel===1 || (k.coopLevel===2 && k.growth===2))
      && typeof k.stall==='boolean' && (!k.breakfast || s.town?.bridge)
      && (!k.stall || (k.breakfast===3 && k.coopLevel===2)) && (!k.sold || k.stall);
  }
  // 从普通到完美出库。订单和镇上任务维持原报价，不会把已交付的高品质再次售出。
  function cakeLots(s,qty){
    const {good,perfect}=kitchen(s);
    const plain=Math.min(qty,s.inventory.pancake-good-perfect);
    const fine=Math.min(qty-plain,good);
    return [plain,fine,qty-plain-fine];
  }
  const quote=(s,item,n)=>item==='pancake'
    ? cakeLots(s,n).reduce((sum,num,i)=>sum+num*grades[i].price,0) : goods[item].price*n;
  function consumeCakes(s,next){
    const n=s.inventory.pancake-next.inventory.pancake;
    if(n<=0 || !s.kitchen)return next;
    const [,fine,best]=cakeLots(s,n), k=kitchen(next);
    return {...next,kitchen:{...k,good:k.good-fine,perfect:k.perfect-best}};
  }
  // 旧档的鸡舍等级和花盆数是已付款凭证，无需补购。
  const baseWorks=freeze({rev:0,mill:1,stove:1,stall:1,trained:false,mix:1});
  const works=s=>s.production||baseWorks;
  const tiersOf=(s,id)=>id==='coop'?(works(s).trained?3:kitchen(s).coopLevel):
    id==='glass'?(s.garden?.pots?.length||0)/3:works(s)[id];
  const slots=(s,id)=>id==='mill'&&tiersOf(s,id)>=2?4:capacity;
  const pricesBySite=freeze({mill:[24,48],stove:[24,48],stall:[28,56],coop:[0,48],glass:[20,50]});
  function validWorks(s){
    const w=s.production;
    return sameKeys(w,Object.keys(baseWorks))&&count(w.rev)&&typeof w.trained==='boolean'&&
      (!w.trained||kitchen(s).coopLevel===2)&&[1,2].includes(w.mix)&&
      (w.mix===1||w.mill===3)&&['mill','stove','stall'].every(id=>[1,2,3].includes(w[id])&&
        (w[id]===1||!!(id==='stall'?kitchen(s).stall:s.workshops[id])));
  }
  const sideBonus=4,platePrice=78;
  const sideOf=now=>Math.floor(sky(now).day/3)%2?'tomato':'carrot';
  function produce(s,now,stamp,id,action,value){
    const old=works(s),level=tiersOf(s,id);
    if(typeof id!=='string'||stamp!==old.rev||!has(pricesBySite,id)||id==='glass'||!(id==='stall'?kitchen(s).stall:s.workshops[id]))
      return reject('请重新查看建筑。');
    const w={...old,rev:old.rev+1},inventory={...s.inventory},next={...s,inventory,production:w};
    if(action==='upgrade'&&value===level&&level<3){
      if(id==='coop'&&level===1)return reject('先在养鸡面板完成二级升级。');
      const price=pricesBySite[id][level-1];
      if(s.coins<price)return reject('还差 '+(price-s.coins)+' 金币');
      next.coins-=price;
      if(id==='coop')w.trained=true;else w[id]++;
    }else if(id==='mill'&&level===3&&action==='mix'&&[1,2].includes(value)){
      w.mix=value;
    }else if(id==='mill'&&level===3&&action==='queue'&&value===w.mix){
      if(kitchen(s).milled<3)return reject('累计入库三份后可批量加工');
      const queue=s.workshops.mill.slice();
      if(queue.length+3>slots(s,id)||inventory.wheat<3+w.mix)return reject('需要三个空位和 '+(3+w.mix)+' 份小麦');
      inventory.wheat-=3+w.mix;
      for(let i=0;i<3;i++)queue.push({...gridPower(s,'mill'),id:next.nextJob++,item:i<w.mix?'flour':'feed',start:queue.length?finish(queue.at(-1)):now});
      next.workshops={...s.workshops,mill:queue};
    }else if(id==='coop'&&level===3&&action==='collect'){
      if(!inventory.feed)return reject('需要一份饲料');
      inventory.feed--;inventory.egg++;
    }else if(id==='stove'&&level===3&&action==='side'&&value===sideOf(now)){
      if(!inventory.pancake||!inventory[value])return reject('需要一张饼和一份当日蔬菜');
      next.coins+=quote(s,'pancake',1)+goods[value].price+sideBonus;
      inventory.pancake--;inventory[value]--;
    }else if(id==='stall'&&level>=2&&['carrot','tomato','plate'].includes(action)&&[1,2,3].includes(value)){
      const plate=action==='plate';
      if(plate&&level<3)return reject('请先升级早餐摊');
      const cakes=value*(plate?2:1);
      if(inventory.pancake<cakes)return reject('鸡蛋饼不足');
      for(const veg of plate?['carrot','tomato']:[action]){
        if(inventory[veg]<value)return reject('蔬菜不足');
        inventory[veg]-=value;
      }
      inventory.pancake-=cakes;next.coins+=value*(plate?platePrice:menu[action].price);
      next.kitchen={...kitchen(s),sold:kitchen(s).sold+value};
    }else return reject('状态已变化，请重新打开。');
    return change(next);
  }
  const mixSeed=(choice,i)=>choice<3?choice:choice===3?i%3:[0,0,1,0,0,2][i%6];
  function tendRack(s,now,rev,action,zone,choice){
    const g=garden(s);
    if(g.stage!==2||rev!==g.rev||![0,1,2,3].includes(zone)||zone>g.pots.length/3||
      (zone&&g.pots.length!==9))return reject('请重新查看花架');
    const pots=g.pots.slice(),stems=g.stems.slice();
    let {gifts}=g,coins=s.coins,n=0;
    if(action==='wing'&&pots.length===6){
      coins-=pricesBySite.glass[1];pots.push(null,null,null);n++;
    }else for(let i=0;i<pots.length;i++){
      if(zone&&Math.floor(i/3)!==zone-1)continue;
      const p=pots[i];
      if(action==='pick'&&p&&ripens(p)<=now){stems[p.kind]++;pots[i]=null;n++}
      if(action==='fill'&&!p&&count(choice)&&(choice<3||pots.length>=6&&choice<5)){
        const kind=mixSeed(choice,i);
        if(gifts)gifts--;else coins-=blooms[kind].price;
        pots[i]={kind,time:now};n++;
      }
    }
    if(!n)return reject(action==='pick'?'还没有成熟的花':'没有可用空盆');
    if(coins<0)return reject('还差 '+(-coins)+' 金币');
    return change({...s,coins,garden:{...g,rev:rev+1,pots,stems,gifts}});
  }
  function batchLimit(s,item){
    const r=recipes[item];
    if(!r || r.station!=='mill'||!s.workshops.mill||kitchen(s).milled<3)return 1;
    return Math.max(1,Math.min(3,slots(s,"mill")-s.workshops.mill.length,Math.floor(s.inventory.wheat/r.inputs.wheat)));
  }
  function reserveForCake(s){
    const stock={...s.inventory}, hold={wheat:0,egg:0,flour:0,feed:0};
    const {mill,coop,stove}=s.workshops;
    for(const job of mill||[])stock[job.item]++;
    const needCake=(!s.baked || (!s.town?.bridge && !stock.pancake) ||
      s.order?.items.pancake>stock.pancake) && !stove?.length;
    if(!s.unlocks.orders)return hold;
    if(!needCake)return hold;
    if(!mill)hold.wheat+=stations.mill.parts.wheat;
    hold.flour=1;hold.egg=1;
    if(!stock.flour)hold.wheat+=recipes.flour.inputs.wheat;
    hold.feed=Number(!coop)+Number(!stock.egg);
    hold.wheat+=Math.max(0,hold.feed-stock.feed);
    return hold;
  }
  function workshopBudget(s){
    const cost=Object.entries(s.workshops).reduce((n,[id,q])=>n+(q?0:stations[id].cost),0);
    const reserve=reserveForCake(s).wheat;
    const qty=Math.ceil(Math.max(0,cost-s.coins)/crops.wheat.price);
    const field=s.plots.filter(t=>t?.crop==='wheat').length;
    const missing=Math.max(0,qty+reserve-s.inventory.wheat);
    return {cost,reserve,qty,field,missing};
  }
  const upgradePrice=s=>kitchen(s).love>=6?20:24;
  function kitchenTask(s,now,action,stamp){
    const k={...kitchen(s)}, inventory={...s.inventory};
    if(!s.workshops.coop)return reject('请先建造鸡舍。');
    let coins=s.coins;
    if(typeof action!=='string')return reject('无效操作。');
    if(has(hens,action)){
      if(k.breed)return reject('小鸡已经到家了。');
      if(coins<8)return reject('还需要 '+(8-coins)+' 金币。');
      coins-=8;k.breed=action;
    }else if(action==='upgrade'){
      if(k.coopLevel!==1||k.growth<2)return reject('先喂养小鸡长大。');
      const cost=upgradePrice(s);
      if(coins<cost)return reject('还需要 '+(cost-coins)+' 金币。');
      coins-=cost;k.coopLevel=2;
    }else if(action==='breakfast'){
      if(!s.town?.bridge||k.breakfast!==stamp||stamp>=3)return reject('委托已更新，请重新查看。');
      if(!inventory.pancake)return reject('在灶台再烙一张饼吧。');
      inventory.pancake--;k.breakfast++;coins+=stamp===2?40:30;
    }else if(action==='stall'){
      if(k.stall||k.breakfast!==3||k.coopLevel!==2||!s.workshops.stove)return reject('先完成街坊早餐并升级鸡舍。');
      if(coins<40)return reject('还需要 '+(40-coins)+' 金币。');
      coins-=40;k.stall=true;
    }else if(has(menu,action)){
      if(!k.stall||stamp!==k.sold)return reject('摊位已更新，请重新查看。');
      if(!inventory.pancake||!inventory[action])return reject('还需要鸡蛋饼和新鲜蔬菜。');
      inventory.pancake--;inventory[action]--;coins+=menu[action].price;k.sold++;
    }else return reject('无效操作。');
    return change({...s,coins,inventory,kitchen:k});
  }

  // 奖励与原料同属一次开工。没有加产标记的旧完美饼仍只做一张。
  const yieldOf = job => job.double ? 2 : 1;
  function validProduction(s) {
    if (!sameKeys(s.workshops, Object.keys(stations)) || !count(s.nextJob) || !s.nextJob
        || typeof s.baked !== 'boolean') return false;
    const ids = new Set();
    return Object.entries(s.workshops).every(([id, jobs]) => jobs === null ||
      (Array.isArray(jobs) && jobs.length <= slots(s,id) && jobs.every((job, i) => {
        const graded=job?.item==='pancake' && has(job,'grade');
        const keys=['id','item','start'];
        if(job?.green===true&&street(s).stage===6&&id!=='coop')keys.push('green');
        if(graded){
          if(![0,1,2].includes(job.grade))return false;
          keys.push('grade');
          if(s.version>=7 && job.grade===2 && job.double===true)keys.push('double');
        }
        if (!sameKeys(job,keys) || !count(job.id) || !job.id || job.id >= s.nextJob
            || ids.has(job.id) || typeof job.item !== 'string' || !has(recipes, job.item)
            || recipes[job.item].station !== id || !count(job.start) || finish(job) > 8640000000000000) return false;
        ids.add(job.id);
        return !i || (jobs[i-1].id < job.id && finish(jobs[i-1]) === job.start);
      })));
  }
  // 估算只读库存与排队快照。栽种可并行，同一台磨坊的加工串行，接蛋按一局过关。
  function estimate(s,order,now) {
    if(order.items.fish){
      const need=Math.max(0,order.items.fish-s.inventory.fish);
      return {status:need?'去河钓':'可立即交付', seconds:need*6, short:0};
    }
    const stock = {...s.inventory}, stationsFree = {}, fields = [];
    const pending = Object.fromEntries(Object.keys(goods).map(k=>[k,[]]));
    let plant = false, play = false, harvest = false, waiting = false, seeds = 0, hands = 0;
    for (const plot of s.plots) {
      const ms = remaining(plot,now);
      fields.push(ms);
      if (plot) pending[plot.crop].push(ms);
    }
    for (const [id,jobs] of Object.entries(s.workshops)) {
      stationsFree[id] = 0;
      for (const job of jobs || []) {
        const ms = Math.max(0,finish(job)-now);
        for(let i=0;i<yieldOf(job);i++)pending[job.item].push(ms);
        stationsFree[id] = ms;
      }
    }
    for (const list of Object.values(pending)) list.sort((a,b)=>a-b);
    function need(k,n) {
      const take = Math.min(stock[k],n);
      stock[k] -= take;
      n -= take;
      if (!n) return 0;
      let done = 0;
      while (n && pending[k].length) {
        done = Math.max(done,pending[k].shift());
        if (isCrop(k)) harvest=true;
        else waiting=true;
        n--;
      }
      if (!n) return done;
      if (isCrop(k)) {
        plant = true; seeds += n*crops[k].cost;
        for (let i=0;i<n;i++) {
          fields.sort((a,b)=>a-b);
          fields[0] += crops[k].seconds*1000;
          done = Math.max(done,fields[0]);
        }
        return done;
      }
      play = true;
      const r = recipes[k], batches = k === 'egg' ? 1 : n;
      for (let i=0;i<batches;i++) {
        const starts = Object.entries(r.inputs).map(([item,count])=>need(item,count));
        const start = Math.max(hands,...starts);
        hands = start + ({feed:3000,flour:4000,egg:30000,pancake:4000})[k];
        stationsFree[r.station] = Math.max(hands,stationsFree[r.station]) + (k === 'egg' ? 0 : duration(k));
        done = Math.max(done,stationsFree[r.station]);
      }
      return done;
    }
    const ms = Math.max(...Object.entries(order.items).map(([k,n])=>need(k,n)));
    const status = seeds > s.coins ? '先攒种子钱' : play ? '需要加工' : plant ? '需要种植'
      : waiting ? '等待入库' : harvest ? (ms ? '田里生长中' : '可以收获') : '可立即交付';
    return {status, seconds:Math.ceil(ms/1000), short:Math.max(0,seeds-s.coins)};
  }
  // 街坊订单与连续委托分账。事件选择就是家具所有权，不再保存第二份领奖标记。
  const residents=freeze({
    carpenter:{name:'木匠',gift:'wheat',tasks:[['给帮工蒸馒头','wheat',2],['给坐垫染暖色','carrot',1]],reward:'榉木摇椅'},
    vendor:{name:'摊主',gift:'cosmos',tasks:[['摆一篮橙色','carrot',1],['添一枝粉色','cosmos',1]],reward:'晴湾花架'},
    baker:{name:'面点师',gift:'carrot',tasks:[['留几穗做招牌','wheat',2],['筛粉试新点心','flour',1]],reward:'蜜糖点心车'}
  });
  const people=Object.keys(residents);
  const phaseLength=75000;
  function sky(now=Date.now()){
    const slot=Math.floor(now/phaseLength),day=Math.floor(slot/4),phase=slot%4;
    const weather=['晴','微风','晴','小雨','微风','小雨','晴','晴'][slot%8];
    return {day,phase,weather,period:['清晨','午后','黄昏','夜晚'][phase],next:(slot+1)*phaseLength};
  }
  function newLife(){
    return {revision:0,room:[1,6,3,-1,-1,-1],
      friends:Object.fromEntries(people.map(id=>[id,{points:0,talk:-1,gift:-1,step:0,choice:0}]))};
  }
  const met=(s,id)=>id==='carpenter' ? s.completed>0 : !!s.town[id];
  const canVisit=f=>f.points>=5 && f.step===2 && !f.choice;
  const owned=(life,i)=>i<3 || !!life.friends[people[i-3]].choice;
  // 整数的十位表示分区，原有 0–9 与收回标记 -1 不变。
  const rooms=[['客厅',1],['厨房',2],['卧室',3],['阳台',3]];
  const openSpot=(s,n)=>count(n)&&n<rooms.length*10&&rooms[Math.floor(n/10)][1]<=s.layout.level;
  function validLife(s){
    const l=s.life;
    if(l&&has(l,'turns')&&(!Array.isArray(l.turns)||l.turns.length!==12||
      !l.turns.every((v,i)=>[0,1,2].includes(v)&&(!v||((i<6||has(l,'other'))&&owned(l,i%6))))))return false;
    if(l&&has(l,'lighting')&&(!count(l.lighting)||l.lighting>15))return false;
    if(l&&has(l,'giftDay')&&(!s.completed||!count(l.giftDay)||l.giftDay>100000000))return false;
    if(!sameKeys(l,['revision','friends','room',...(l&&has(l,'giftDay')?['giftDay']:[]),...(l&&has(l,'lighting')?['lighting']:[]),...(l&&has(l,'turns')?['turns']:[]),...(l&&has(l,'other')?['other','active']:[])])
        || (has(l,'other')&&(s.layout.level<2||![1,2].includes(l.active)||!Array.isArray(l.other)||l.other.length!==6
          ||new Set(l.other.filter(n=>n!==-1)).size!==l.other.filter(n=>n!==-1).length
          ||!l.other.every((n,i)=>n===-1||(openSpot(s,n)&&owned(l,i))))) || !count(l.revision) || !sameKeys(l.friends,people)
        || !Array.isArray(l.room) || l.room.length!==6)return false;
    const placed=l.room.filter(n=>n!==-1);
    if(new Set(placed).size!==placed.length || !people.every(id=>{
      const f=l.friends[id];
      return sameKeys(f,['points','talk','gift','step','choice']) && count(f.points)
        && [f.talk,f.gift].every(n=>n===-1||count(n)) && [0,1,2].includes(f.step)
        && [0,1,2].includes(f.choice) && (!f.choice || (f.step===2 && f.points>=5))
        && f.points>=f.step+Number(f.talk>=0)+2*Number(f.gift>=0)
        && (met(s,id) || (!f.step && f.talk===-1 && f.gift===-1));
    }))return false;
    return l.room.every((n,i)=>n===-1 || (openSpot(s,n) && owned(l,i)));
  }
  function bond(s,id,points,patch={}){
    const l=s.life,friend=l.friends[id];
    return {...s,life:{...l,revision:l.revision+1,
      friends:{...l.friends,[id]:{...friend,...patch,points:friend.points+points}}}};
  }
  function visit(s,now,id,action,revision,value){
    if(typeof id!=='string' || !has(residents,id) || !met(s,id))return reject('还没结识这位街坊。');
    if(s.life.revision!==revision)return reject('进度有变化，请重新查看。');
    const f=s.life.friends[id],person=residents[id],day=sky(now).day;
    if(action==='talk' || action==='gift'){
      if(value!==day || f[action]>=day)return reject('小镇新的一天再来吧。');
      if(action==='talk')return change(bond(s,id,1,{talk:day}));
      const item=person.gift;
      if(!s.inventory[item])return reject('礼物还没有备齐。');
      return change(bond({...s,inventory:{...s.inventory,[item]:s.inventory[item]-1}},id,2,{gift:day}));
    }
    if(action==='task' && f.step<2 && value===f.step){
      const [,item,n]=person.tasks[f.step];
      if(s.inventory[item]<n)return reject('委托还缺材料。');
      return change(bond({...s,inventory:{...s.inventory,[item]:s.inventory[item]-n}},id,1,{step:f.step+1}));
    }
    if(action==='event' && canVisit(f) && (value===1 || value===2))
      return change(bond(s,id,0,{choice:value}));
    return reject('这段故事还不能继续，请查看街坊手册。');
  }
  function furnish(s,now,revision,index,place,angle){
    const l=s.life,room=l.room.slice();
    if(revision!==l.revision || !count(index) || index>=room.length || !owned(l,index))
      return reject('请重新选择已有的家具。');
    const turns=l.turns?.slice()||Array(12).fill(0),slot=index+(l.active===2?6:0);
    if(angle===undefined)angle=turns[slot];
    if(![0,1,2].includes(angle)||(room[index]===place&&turns[slot]===angle))
      return reject('请先移动或旋转家具。');
    if(place!==-1&&(!openSpot(s,place)||room.some((n,i)=>i!==index&&n===place)))
      return reject('请另选开放房间内的空位。');
    room[index]=place;turns[slot]=angle;
    const life={...l,revision:revision+1,room};
    if(turns.some(Boolean))life.turns=turns;else delete life.turns;
    return change({...s,life});
  }

  function addWorkshops(s) {
    return { ...s, version, inventory: { ...s.inventory, feed: 0, flour: 0, egg: 0, pancake: 0 },
      workshops: { mill: null, coop: null, stove: null }, nextJob: 1, baked: false };
  }
  function addTown(s) {
    return {...s, version, life:newLife(), inventory:{...s.inventory,cosmos:0,fish:0},
      town:{bridge:false,bought:0,sown:0,vendor:false,baker:false,fountain:false}};
  }
  function upgrade(s,modern=true) {
    if (s.version === 7 || s.version === 8) return {...s,version};
    if (s.version === 6 || s.version === 5)
      return {...s,version,life:s.life??newLife(),inventory:{...s.inventory,fish:0}};
    if (s.version === 4) return addTown(s);
    // 原 0.4 同样使用 v3 位置。没有账本的档按旧规则校验后迁移，保留在手单及换单状态。
    const prior = s.version === 3;
    return addTown({ ...(s.version === 1 ? addWorkshops(s) : s), version,
      exchanges: prior ? s.exchanges : 0, replaced: prior ? s.replaced : false,
      layout:yard.initial(modern),
      book: s.book ?? { basic:0, combo:Math.max(0,s.completed-1), craft:0, meal:0, recent:[],
        honored:!!(s.order && s.completed && tier(identify(s.order)) !== 'combo') } });
  }
  // 站前街按首次开工写入。繁荣只取决于已完成的工程和首班记录，不能靠刷新累积。
  const projects=freeze([
    {id:'nursery',name:'春芽温室',need:2,cost:6,benefit:'免费育苗，首盘 8 秒收 4 份小麦，之后每盘 12 秒。'},
    {id:'cafe',name:'面包商街',need:4,cost:6,benefit:'给面包房送 2 份小麦，赚 9 金币。'},
    {id:'coach',name:'晴湾客运站',need:6,cost:8,benefit:'用一束波斯菊迎客，每班收 14 金币。'},
    {id:'depot',name:'跨镇货栈',need:9,cost:8,benefit:'给三个邻镇发货，换取比直售更高的报酬。'},
    {id:'tram',name:'河畔轻轨',need:11,cost:16,benefit:'通车后每笔跨镇货款多 6 金币，客车照常经营。'},
    {id:'solar',name:'向阳电站',need:12,cost:10,benefit:'太阳能为温室供电。新一盘麦苗只需 6 秒，夜雨天也能用。'}
  ]);
  const services=freeze({
    pastry:{name:'面粉橱窗',item:'flour',qty:1,pay:12,at:2},
    supply:{name:'面包房',item:'wheat',qty:2,pay:9,at:2},
    welcome:{name:'赏花客运',item:'cosmos',qty:1,pay:14,at:3},
    grain:{name:'松林镇',item:'wheat',qty:4,pay:16,at:4},
    fresh:{name:'月泉镇',item:'fish',qty:2,pay:18,at:4},
    snack:{name:'白石镇',item:'pancake',qty:1,pay:32,at:4}
  });
  const emptyStreet=freeze({stage:0,readyAt:0,trays:0,supplied:0,trips:0,shipments:0});
  const street=s=>s.street||emptyStreet;
  const prosperity=s=>{
    const {bridge,vendor,fountain,baker}=s.town,{stage,trips,shipments}=street(s);
    return 2*bridge+vendor+fountain+baker+stage+Number(trips>0)+Number(shipments>0);
  };
  const nurseryTime=s=>street(s).stage>=6?6:street(s).trays?12:8;
  const avenue=s=>s.avenue||{rev:0,next:0,route:'',power:''};
  const gridPower=(s,id)=>avenue(s).power===id?{green:true}:{};
  function validAvenue(s){
    const v=s.avenue,a=street(s);
    return sameKeys(v,['rev','next','route','power'])&&count(v.rev)&&v.rev>0&&a.stage>0&&
      count(v.next)&&(!v.next||a.readyAt>0&&[6000,12000].includes(v.next-a.readyAt))&&
      (v.route===''||a.stage>=4&&['grain','fresh','snack'].includes(v.route))&&
      (v.power===''||a.stage===6&&['mill','stove'].includes(v.power));
  }
  const receipt=s=>{
    const {stage,readyAt,trays,supplied,trips,shipments}=street(s);
    return avenue(s).rev+stage+Number(!!readyAt)+2*trays+supplied+trips+shipments;
  };
  const freight=(s,id)=>services[id].pay+(services[id].at===4&&street(s).stage>=5?6:0);
  function validStreet(s){
    const a=s.street;
    if(!sameKeys(a,Object.keys(emptyStreet))||!Object.values(a).every(count))return false;
    const {stage,readyAt,supplied,trips,shipments}=a;
    return stage>=1 && stage<=projects.length && s.town.bridge && count(receipt(s))
      && Number.isFinite(new Date(readyAt).getTime())
      && (!supplied||stage>=2) && (!trips||stage>=3) && (!shipments||stage>=4)
      && (stage<2||s.town.vendor) && (stage<3||s.town.fountain)
      && (stage<4||(s.town.baker&&trips>0)) && (stage<5||shipments>0)
      && s.town.sown>=trips+Number(s.town.vendor)+s.inventory.cosmos+s.plots.filter(p=>p?.crop==='cosmos').length;
  }
  function operate(s,now,id,stamp){
    if(!s.town.bridge)return reject('请先修桥开集。');
    if(stamp!==receipt(s))return reject('这张凭单已失效，请重新查看。');
    const a={...street(s)},plan=projects[a.stage],inventory={...s.inventory};
    const v={...avenue(s)};
    let coins=s.coins;
    if(id==='queueTray'&&a.readyAt&&!v.next){
      v.next=a.readyAt+(a.stage===6?6000:12000);
      v.rev++;
    }else if(a.stage>=4&&['pin-grain','pin-fresh','pin-snack'].includes(id)){
      v.route=v.route===id.slice(4)?'':id.slice(4);v.rev++;
    }else if(a.stage===6&&['grid-mill','grid-stove'].includes(id)){
      v.power=v.power===id.slice(5)?'':id.slice(5);v.rev++;
    }else if(id==='batchSupply'&&a.stage>=2){
      const n=Math.min(5,Math.floor((inventory.wheat-(s.order?.items.wheat||0))/2));
      if(n<2)return reject('留足街坊备货后，不够两趟。');
      a.supplied+=n;inventory.wheat-=n*2;coins+=n*9;
    }else if(plan && id===plan.id){
      if(prosperity(s)<plan.need)return reject('繁荣度不足，先完成站前街的目标。');
      if(coins<plan.cost)return reject('还差 '+(plan.cost-coins)+' 金币。');
      coins-=plan.cost;
      a.stage++;
    }else if(id==='sow'&&a.stage&&!a.readyAt){
      a.readyAt=now+nurseryTime(s)*1000;
    }else if((id==='reap'||id==='again')&&a.readyAt&&a.readyAt<=now){
      if(id==='again'&&v.next)return reject('已有候补盘。');
      a.trays++;inventory.wheat+=4;
      a.readyAt=v.next||(id==='again'?now+(a.stage===6?6000:12000):0);
      if(v.next){v.next=0;v.rev++}
    }else if(typeof id==='string'&&has(services,id)){
      const {item,qty,at}=services[id];
      if(a.stage<at||id==='pastry'&&!a.supplied)return reject('请先建好对应的设施。');
      if(inventory[item]<qty)return reject('还缺 '+(qty-inventory[item])+' 份'+goods[item].name+'。');
      inventory[item]-=qty;coins+=freight(s,id);
      if(id==='supply'||id==='pastry')a.supplied++;
      else if(id==='welcome')a.trips++;
      else a.shipments++;
    }else return reject('请检查设施进度或温室的收获时间。');
    return change({...s,street:a,coins,inventory,...(v.rev?{avenue:v}:{})});
  }

  // 衣橱和丰收节按首次参与写入，旧档未选装时沿用小农夫。
  const suits=freeze({farmer:'小农夫',daily:'日常',sport:'运动',knit:'针织',petal:'花房围裙',breeze:'海风便装',gala:'花集礼服',morning:'晴湾日常',sage:'花房午后',baking:'麦香早晨',rain:'雨后散步',weekend:'周末去车站',star:'星灯晚宴'});
  // 钻石从交花回执推导，原有的交付量作为起点，导入旧档不会重复补发。
  const wallet=s=>s.style??{base:s.garden?.delivered??0,purchases:[]};
  const jobs=s=>(s.garden?.delivered??0)-wallet(s).base;
  const firstGems=30,repeatGems=5;
  const earned=n=>n?firstGems+(n-1)*repeatGems:0;
  function bundlesNeeded(s,k){
    const short=prices[k]-diamonds(s);
    if(short<=0||closet(s,k))return 0;
    const next=jobs(s)?repeatGems:firstGems;
    return 1+Math.ceil(Math.max(0,short-next)/repeatGems);
  }
  const prices=freeze({petal:30,breeze:30,gala:45,sage:30,rain:30,star:45});
  const closet=(s,k)=>has(suits,k)&&(k==='morning'?s.completed>0:k==='baking'?kitchen(s).breakfast===3:
    k==='weekend'?street(s).trips>0:!has(prices,k)||wallet(s).purchases.includes(k));
  function favorite(s,now,k,expected){
    const list=s.favorites||[];
    if(typeof k!=='string'||!closet(s,k)||list.includes(k)!==expected)return reject('请重新打开衣橱。');
    return change({...s,favorites:expected?list.filter(id=>id!==k):[...list,k]});
  }
  const diamonds=s=>earned(jobs(s))-wallet(s).purchases.reduce((n,k)=>n+prices[k],0);
  function validPet(p){
    return sameKeys(p,['rev','name','kind','follow','love','pat','feed'])&&count(p.rev)&&p.rev>0
      &&typeof p.name==='string'&&/^[\p{L}\p{N}·]{1,8}$/u.test(p.name)&&['cat','dog'].includes(p.kind)
      &&typeof p.follow==='boolean'&&count(p.love)&&count(p.pat)&&count(p.feed);
  }
  function petAction(s,now,rev,action,kind,name){
    const p=s.pet;
    if(!s.town.bridge||rev!==(p?.rev??0))return reject('请重新打开领养小屋。');
    if(!p&&action==='adopt'){
      const pet={rev:1,kind,name,follow:true,love:0,pat:0,feed:0};
      return validPet(pet)?change({...s,pet}):reject('名字请用 1 至 8 个汉字、字母或数字。');
    }
    if(p&&(action==='pat'||action==='feed')){
      const feeding=action==='feed',wait=Math.ceil((p[action]-now)/1000);
      if(wait>0)return reject('休息 '+wait+' 秒再来吧。');
      if(feeding&&!s.inventory.wheat)return reject('需要一份小麦，田里可以免费种。');
      const inventory=feeding?{...s.inventory,wheat:s.inventory.wheat-1}:s.inventory;
      const pet={...p,[action]:now+(feeding?30000:15000),love:p.love+(feeding?2:1),rev:p.rev+1};
      return change({...s,inventory,pet});
    }
    if(p&&action==='follow')return change({...s,pet:{...p,follow:!p.follow,rev:p.rev+1}});
    return reject('请重新选择。');
  }
  function purchase(s,now,k){
    if(!s.town.bridge||typeof k!=='string'||!has(prices,k)||closet(s,k))return reject('请选一套尚未拥有的新衣。');
    if(diamonds(s)<prices[k])return reject('钻石不足，去花摊交花吧。');
    const w=wallet(s);
    return change({...s,...(square(s).wish===k?{square:{...square(s),wish:''}}:{}),style:{...w,purchases:[...w.purchases,k]}});
  }
  function validStyle(s){
    const w=s.style;
    return s.garden?.stage===2&&sameKeys(w,['base','purchases'])&&count(w.base)&&
      count(jobs(s))&&Array.isArray(w.purchases)&&w.purchases.every(k=>typeof k==='string'&&has(prices,k))&&
      new Set(w.purchases).size===w.purchases.length&&count(diamonds(s));
  }
  const outfit=s=>s.outfit??'farmer';
  // 只保存玩家选择。建筑阶段由原有成就推导，旧档不用补做任务。
  const defaults=freeze({back:false,pin:0,last:0,wish:'',display:'',looks:[],color:0});
  const square=s=>s.square??defaults;
  function collection(s){
    return new Set([...wallet(s).purchases,...square(s).looks,outfit(s)].filter(k=>k!=='farmer')).size;
  }
  function district(s,id){
    const delivered=s.garden?.delivered||0;
    if(id==='tailor'){const n=collection(s);return n>=3?2:n?1:0}
    if(id==='stall')return delivered>=3?2:delivered?1:0;
    if(id==='lodging')return +s.town.vendor + +s.town.baker;
    if(id==='fountain')return Math.min(2,s.flowerFair?.won||0);
    return square(s).back||s.town.sown?1:0;
  }
  function validSquare(s){
    const a=s.square;
    return sameKeys(a,Object.keys(defaults))&&s.town.bridge&&typeof a.back==='boolean'&&
      [a.pin,a.last,a.color].every(n=>n===0||n===1)&&(!a.color||district(s,'fountain')>0)&&
      (a.wish===''||typeof a.wish==='string'&&has(prices,a.wish))&&
      (a.display===''||typeof a.display==='string'&&closet(s,a.display))&&
      Array.isArray(a.looks)&&new Set(a.looks).size===a.looks.length&&
      a.looks.every(k=>typeof k==='string'&&k!=='farmer'&&!has(prices,k)&&closet(s,k));
  }
  function setSquare(s,now,key,value){
    if(!['pin','wish','display','color','back'].includes(key)||
      key==='display'&&district(s,'tailor')<2||key==='back'&&value!==true)return reject('尚未解锁');
    const next={...s,square:{...square(s),[key]:value}};
    return validSquare(next)?change(next):reject('请重新选择');
  }
  function wear(s,now,id){
    if(typeof id!=='string'||!closet(s,id))return reject('请选择衣橱里的套装。');
    if(outfit(s)===id)return reject('已经穿着这套衣服。');
    const a=square(s);
    const looks=[...new Set([...a.looks,outfit(s),id].filter(k=>k!=='farmer'&&!has(prices,k)))];
    return change({...s,outfit:id,...(s.town.bridge?{square:{...a,looks}}:{})});
  }
  const feast=freeze([
    {person:'carpenter',item:'wheat',qty:2,pay:7,task:'麦穗拱门',reply:'金麦穗扎上去，河风一吹就响！'},
    {person:'vendor',item:'carrot',qty:1,pay:10,task:'花篮配菜',reply:'瞧，花篮里多了一抹橙色。'},
    {person:'baker',item:'flour',qty:1,pay:12,task:'小兔花馍',reply:'热腾腾的小兔子出笼喽！'}
  ]);
  const festivalTime=300000,bonus=12;
  const invitation=freeze({round:0,start:0,served:[],closed:false});
  const festival=s=>s.festival||invitation;
  function validFestival(s){
    const a=s.festival;
    return !!s.workshops.mill && sameKeys(a,Object.keys(invitation))
      && count(a.round)&&a.round>0 && count(a.start)&&a.start<=8640000000000000-festivalTime
      && Array.isArray(a.served) && a.served.length<=feast.length
      && new Set(a.served).size===a.served.length
      && a.served.every(id=>people.includes(id)&&s.life.friends[id].points>0)
      && typeof a.closed==='boolean' && (a.served.length<feast.length||a.closed);
  }
  function festivalPhase(s,now=Date.now()){
    const a=festival(s);
    if(!a.round)return 'invite';
    if(a.served.length===feast.length)return 'done';
    if(a.closed||now<a.start||now>=a.start+festivalTime)return 'missed';
    return 'open';
  }
  function gather(s,now,id,round){
    const a=festival(s),phase=festivalPhase(s,now);
    if(!s.workshops.mill)return reject('先建好水磨坊，再来过节吧。');
    if(a.round!==round)return reject('这是上一场的邀请，请重新查看。');
    if(id==='start'&&phase!=='open'){
      return change({...s,festival:{round:round+1,start:now,served:[],closed:false}});
    }
    if(phase!=='open')return reject('本场已结束，可以再办一场。');
    if(id==='end')return change({...s,festival:{...a,closed:true}});
    const request=feast.find(o=>o.person===id);
    if(!request||a.served.includes(id))return reject('请选一张还没交的节庆单。');
    const {item,qty,pay}=request;
    if(s.inventory[item]<qty)return reject('还差 '+(qty-s.inventory[item])+' 份'+goods[item].name+'。');
    const served=[...a.served,id],closed=served.length===feast.length;
    const inventory={...s.inventory,[item]:s.inventory[item]-qty};
    // 同一个居民每场只有一张单。最后一单连同全席奖励一起保存，没有二次领取。
    return change(bond({...s,inventory,coins:s.coins+pay+(closed?bonus:0),
      festival:{...a,served,closed}},id,1));
  }

  function validTown(s) {
    const m=s.town;
    if (!sameKeys(m,['bridge','bought','sown','vendor','baker','fountain'])
        || ![m.bridge,m.vendor,m.baker,m.fountain].every(v=>typeof v==='boolean')
        || !count(m.bought) || !count(m.sown) || !count(packets(s)) || packets(s)>fair.maxSeeds) return false;
    const growing=s.plots.filter(p=>p?.crop==='cosmos').length;
    if (m.sown<growing+s.inventory.cosmos+Number(m.vendor) || (m.fountain&&!m.vendor) || (m.baker&&!m.fountain)) return false;
    return m.bridge ? s.unlocks.orders && s.baked && Object.values(s.workshops).every(Boolean) : !m.bought;
  }
  function valid(s, source = version, original = false) {
    const legacy = source === 1;
    if (!sameKeys(s, ['version', 'hero', 'coins', 'xp', 'level', 'inventory', 'plots', 'completed', 'order', 'unlocks',
        ...(legacy ? [] : ['workshops', 'nextJob', 'baked']),
        ...(source>=9 ? ['production','outfit','festival','garden','style','pet','flowerFair','square','avenue','favorites'].filter(k=>has(s,k)) : []),
        ...(source>=8 && has(s,'street') ? ['street'] : []),
        ...(source>=4 && has(s,'kitchen') ? ['kitchen'] : []),
        ...(source >= 3 ? ['exchanges', 'replaced'] : []), ...(original ? [] : ['book']),
        ...(source >= 4 ? ['layout'] : []), ...(source >= 5 ? ['town'] : []), ...(source>=6 ? ['life'] : [])])
        || s.version !== source || !isHero(s.hero) || !count(s.coins)) return false;
    if (!count(s.completed) || !count(s.xp) || (original ? s.xp !== (s.completed ? 10 + (s.completed - 1) * 5 : 0) : !validBook(s))
        || s.level !== levelFor(s.xp)) return false;
    if(has(s,"production")&&(!s.workshops||!validWorks(s)))return false;
    if (!legacy && !validProduction(s)) return false;
    if (!sameKeys(s.inventory, Object.keys(legacy ? staples : source<5 ? {...staples,...recipes} : source<7 ? {...crops,...recipes} : goods)) || !Object.values(s.inventory).every(count)) return false;
    if (has(s,'kitchen') && !validKitchen(s))return false;
    if (!Array.isArray(s.plots) || s.plots.length < (source<9?12:3) || s.plots.length > 24
        || !s.plots.every(validPlot)) return false;
    // 旧档可能在十二格尚未扩田，新档的第十二格已经开放订单。
    const initial = s.plots.length===12 && !s.unlocks?.orders ? 12 : 3;
    if ((!s.completed && s.plots.length > initial) || (s.completed > 1 && s.plots.length === initial)
        || !sameKeys(s.unlocks, ['expansion', 'orders'])
        || s.unlocks.expansion !== (s.completed > 0) || s.unlocks.orders !== (s.plots.length > initial)) return false;
    if(source<5 ? s.plots.some(t=>t?.crop==='cosmos') : !validTown(s))return false;
    if(source>=4 && (!s.layout || (s.layout!==state?.layout && yard.check(s.layout))))return false;
    if(source>=6 && !validLife(s))return false;
    if(has(s,'street') && !validStreet(s))return false;

    if(has(s,'festival') && !validFestival(s))return false;
    if(has(s,'garden') && (!s.town.bridge || !validGarden(s.garden)))return false;
    if(has(s,'style')&&!validStyle(s))return false;
    if(has(s,'outfit') && (typeof s.outfit!=='string'||!closet(s,s.outfit)))return false;
    if(has(s,'pet')&&(!s.town.bridge||!validPet(s.pet)))return false;
    if(has(s,'avenue')&&!validAvenue(s))return false;
    if(has(s,'favorites')&&(!Array.isArray(s.favorites)||new Set(s.favorites).size!==s.favorites.length||
        !s.favorites.every(k=>typeof k==='string'&&closet(s,k))))return false;
    if(has(s,'square')&&!validSquare(s))return false;
    if(has(s,'flowerFair')&&(s.garden?.stage!==2||!validFair(s.flowerFair)))return false;
    return validOrder(s, source);
  }

  let active=null;
  // 不跨过新版坏档或清档标记去恢复更老的进度。首次落盘前检查源档有没有变化。
  function read(storage) {
    for (const [k, source] of [[key, version], ...archives]) {
      const raw = storage.getItem(k);
      if (raw !== null) {
        // 主线旧进度与 v4 至 v8 清档标记也在 main。坏档绝不降级到历史位置。
        if (k===key) {
          try { const v=JSON.parse(raw)?.version; if ([4,5,6,7,8].includes(v)) return {raw,source:v,slot:k}; }
          catch { /* 交给 load 保留原文并提示 */ }
        }
        return { raw, source, slot: k };
      }
    }
    return { raw: null, source: version, slot: key };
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
  const isCleared = raw => raw===cleared || [4,5,6,7,8].some(v=>raw===JSON.stringify({version:v,cleared:true}));
  function prepareStart() {
    leave();
    try {
      snapshot={raw:window.localStorage.getItem(key), source:version, slot:key};
      status='choosing';
      return {ok:true, overwrite:snapshot.raw!==null && !isCleared(snapshot.raw)};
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
        state = decode(snapshot.raw,snapshot.source);
        status = 'ok';
      } catch { /* 原始内容保留供玩家处理 */ }
    }
    if (state) {
      const returned=state.workshops.coop?.length||0;
      return { status, returned, ...settle() };
    }
    return { status, state, error: errors[status] };
  }
  const fail = error => ({ ok: false, state, error });
  // 文件与同源存档共用校验。先按原版检查，迁移后再次按当前结构检查。
  function decode(raw,expected){
    const data=JSON.parse(raw), source=data?.version;
    if(!Number.isInteger(source)||source<1||source>version||(expected!==undefined&&expected!==source))
      throw Error('version');
    if(!valid(data,source,source<3||(source===3&&!has(data,'book'))))throw Error('data');
    const result=source===version?data:upgrade(data);
    if(source!==version&&!valid(result))throw Error('upgrade');
    return freeze(result);
  }
  const backups={manual:key+'.manual',auto:key+'.auto',damaged:key+'.damaged'};
  const matches=(a,b)=>a.slot===b.slot&&a.raw===b.raw;
  const put=(storage,k,raw)=>raw===null?storage.removeItem(k):storage.setItem(k,raw);
  // 危险操作先保留原文。主档是最后的提交点，主档写失败则还原旧备份。
  function commit(storage,before,encoded,protect,readCurrent){
    if(!matches(before,readCurrent()))return fail(errors.stale);
    let slot,prior;
    if(protect && before.slot===key && before.raw!==null && !isCleared(before.raw)){
      try{decode(before.raw);slot=backups.auto;}catch{slot=backups.damaged;}
      prior=storage.getItem(slot);
      storage.setItem(slot,before.raw);
    }
    try{
      if(slot&&!matches(before,readCurrent()))throw Error('stale');
      put(storage,key,encoded);
    }catch(e){
      if(slot&&storage.getItem(slot)===before.raw)put(storage,slot,prior);
      return fail(e.message==='stale'?errors.stale:errors.write);
    }
    snapshot={raw:encoded,source:version,slot:key};
    return {ok:true};
  }
  function save(next, ids) {
    if (status === 'unavailable') return fail(errors.unavailable);
    if (next && status === 'broken') return fail(errors.broken);
    if (next && !valid(next)) return fail('数据异常，本次操作未生效。');
    try {
      const storage=window.localStorage, choosing=status==='choosing';
      const older=!next&&archives.some(([k])=>storage.getItem(k)!==null);
      const encoded=next?JSON.stringify(next):(older?cleared:null);
      const saved=commit(storage,snapshot,encoded,choosing||!next||snapshot.source!==version,
        ()=>choosing?{raw:storage.getItem(key),slot:key}:read(storage));
      if(!saved.ok)return saved;
    }catch{return fail(errors.write);}
    state=freeze(next);
    status=next?'ok':'new';
    return {ok:true,state,ids};
  }

  // 只有玩家打开存档簿时才读取这些位置。确认动作绑定当时看到的主档、源档与备份。
  function ledger(){
    try{
      const storage=window.localStorage,before=read(storage);
      if(state&&!matches(before,snapshot))return fail(errors.stale);
      const raw={current:before.raw};
      for(const [id,k] of Object.entries(backups))raw[id]=storage.getItem(k);
      const entries={};
      for(const [id,text] of Object.entries(raw)){
        if(text===null||isCleared(text))continue;
        try{
          entries[id]={raw:text,data:decode(text,id==='current'?before.source:undefined)};
        }catch{entries[id]={raw:text};}
      }
      function unchanged(){
        return matches(before,read(storage))&&Object.entries(backups).every(([id,k])=>storage.getItem(k)===raw[id]);
      }
      function pin(){
        if(!entries.current?.data)return fail(errors.broken);
        try{
          if(!unchanged())return fail(errors.stale);
          storage.setItem(backups.manual,before.raw);
          return {ok:true};
        }catch{return fail(errors.write);}
      }
      function preview(text){
        let data;
        try{
          if(typeof text!=='string'||text.length>524288)throw Error('size');
          data=decode(text);
        }catch{return fail('无法导入。请选择完整的晴湾小镇存档（v1 至 v9）。');}
        let applied=false;
        function apply(){
          try{
            if(applied||!unchanged())return fail(errors.stale);
            const {settled,produced}=settlement(data,Date.now());
            if(!valid(settled))return fail(errors.broken);
            const saved=commit(storage,before,JSON.stringify(settled),true,()=>read(storage));
            if(!saved.ok)return saved;
            applied=true;active=null;status='ok';state=freeze(settled);
            return {ok:true,state,produced};
          }catch{return fail(errors.write);}
        }
        return {ok:true,data,source:JSON.parse(text).version,apply};
      }
      // 整包只用于携带和挑选，任何单槽损坏都不能触发替换。
      const slots=['current','manual','auto'];
      function bundle(){
        if(slots.some(k=>entries[k]&&!entries[k].data))return fail('请先单独导出异常原文');
        const text=JSON.stringify({format:'Sunbay/1',slots:slots.map(k=>entries[k]?.raw??null)});
        if(!slots.some(k=>entries[k]))return fail('没有可导出的进度');
        return new TextEncoder().encode(text).length>524288?fail('请逐份导出'): {ok:true,text};
      }
      function unpack(text){
        try{
          const obj=JSON.parse(text);
          if(obj?.format!=='Sunbay/1')return null;
          if(text.length<=524288&&Array.isArray(obj.slots)&&obj.slots.length===3){
            const plans=obj.slots.map(raw=>raw===null?null:preview(raw));
            if(plans.some(Boolean)&&plans.every(x=>x===null||x.ok))return {ok:true,plans,slots:obj.slots};
          }
          return fail('合集损坏，未导入任何存档');
        }catch{return null}
      }
      return {ok:true,entries:freeze(entries),pin,preview,bundle,unpack};
    }catch{return fail(errors.unavailable);}
  }
  function start(hero, confirmed = false, court=false) {
    if (!isHero(hero)) return fail('请选择一位主角。');
    if (status === 'choosing') {
      if (snapshot.raw !== null && !isCleared(snapshot.raw) && confirmed !== true) return fail('请先确认替换本版存档。');
    } else if (status !== 'new') return fail(errors[status] || '已有农场存档。');
    const fresh=upgrade({
      version: 1, hero, coins: 20, xp: 0, level: 1,
      inventory: { wheat: 0, carrot: 0, tomato: 0 },
      plots: Array(3).fill(null), completed: 0, order: {...ticket('first', 1),items:{wheat:3}},
      unlocks: { expansion: false, orders: false }
    },false);
    if(court)fresh.layout=yard.spacious();
    return save(fresh);
  }

  // 单一时刻、单次落盘。操作总是看到截至 now 的产出，即使后台暂停了画面计时器。
  // 若操作被拒，仍保留已到期的产出。写盘失败则结算和操作一起回滚。
  const change = (next, ids) => ({ next, ids });
  const reject = error => ({ error });
  function transact(action, ...args) {
    if (!state) return fail(errors[status] || '请先选择主角。');
    const now = Date.now(), produced = [];
    const {settled}=settlement(state,now,produced);
    const result = action ? action(settled, now, ...args) : {};
    const next = result.next ? consumeCakes(settled,result.next) : settled;
    if (next !== state) {
      const saved = save(next, result.ids);
      if (!saved.ok) return saved;
    }
    if (result.error) return { ...fail(result.error), produced };
    return { ok: true, state, produced, ids: result.ids };
  }
  function settlement(initial,now,produced=[]){
    let settled = initial;
    // 早期 0.3 的自动产蛋不再生效。连同过期未结算项，原量退回饲料。
    const legacyEggs=initial.workshops.coop?.length;
    if(legacyEggs)settled={...initial,inventory:{...initial.inventory,feed:initial.inventory.feed+legacyEggs},
      workshops:{...initial.workshops,coop:[]}};
    for (const [id, jobs] of Object.entries(initial.workshops)) {
      if (id==='coop' || !jobs?.length || finish(jobs[0]) > now) continue;
      if (settled === initial) settled = { ...initial, inventory: { ...initial.inventory }, workshops: { ...initial.workshops } };
      let n = 0;
      while (n < jobs.length && finish(jobs[n]) <= now) {
        const job=jobs[n++], {item,grade=0}=job, qty=yieldOf(job);
        settled.inventory[item]+=qty;
        const k={...kitchen(settled)};
        if(item==='pancake'){
          settled.baked=true;
          if(grade===1)k.good++;
          if(grade===2)k.perfect+=qty;
        }else if(id==='mill')k.milled=Math.min(3,k.milled+1);
        settled.kitchen=k;
        for(let i=0;i<qty;i++)produced.push(item);
      }
      settled.workshops[id] = jobs.slice(n);
    }
    // 首次观察到离线过期或时钟回拨即封存。后续回拨不能让旧邀请重新生效。
    if(settled.festival && !settled.festival.closed && festivalPhase(settled,now)==='missed')
      settled={...settled,festival:{...settled.festival,closed:true}};
    return {settled,produced};
  }
  const settle = () => transact(null);
  const withQueue = (s, id, jobs) => ({ ...s, workshops: { ...s.workshops, [id]: jobs } });
  function requirement(s,id){
    if(typeof id!=='string'||!has(stations,id))return {error:'请选择建筑。'};
    if(s.workshops[id])return {error:'已经建好了。'};
    const site=stations[id];
    if(id==='mill' && !s.unlocks.orders)return {error:'完成首单，首次扩田',go:'expand'};
    if(site.requires && !s.workshops[site.requires])
      return {error:'先建造'+stations[site.requires].name,go:site.requires};
    for(const [k,n] of Object.entries(site.stock||site.parts)){
      if(s.inventory[k]<n)return {error:'还差 '+(n-s.inventory[k])+' 份'+goods[k].name,
        go:k==='wheat'?'wheat':recipes[k].station};
    }
    if(s.coins<site.cost){
      const short=site.cost-s.coins;
      const n=Math.ceil(short/crops.wheat.price);
      const spare=s.inventory.wheat-(site.parts.wheat||0);
      const inField=s.plots.filter(p=>p?.crop==='wheat').length;
      const missing=n-spare-inField;
      const hint=spare>=n?'卖 '+n+' 份麦就够了':missing<=0?'麦熟后收获，再卖 '+n+' 份':
        !s.plots.includes(null)?'收获后再种免费麦':'再种 '+missing+' 格免费麦';
      return {error:'还差 '+short+' 金币',hint,go:spare>=n?'warehouse':'wheat'};
    }
    return {};
  }
  function build(s, now, id) {
    const {error}=requirement(s,id);
    if(error)return reject(error);
    const {parts,cost}=stations[id],inventory={...s.inventory};
    for(const [k,n] of Object.entries(parts))inventory[k]-=n;
    return change({ ...withQueue(s,id,[]),inventory,coins:s.coins-cost });
  }
  function available(s,item,qty){
    if(item==='fish')return qty===1 ? undefined : '一次只能抛一竿。';
    if(typeof item!=='string'||!has(recipes,item))return '未知配方。';
    const {station,inputs}=recipes[item],jobs=s.workshops[station];
    if(!jobs)return '请先建造'+stations[station].name+'。';
    if(!count(qty)||!qty||qty>batchLimit(s,item))return '批量份数、空位或原料不足。';
    if(jobs.length>=slots(s,station))return '队列已满，请稍等。';
    for(const [k,n] of Object.entries(inputs)){
      if(s.inventory[k]<n)return '还差 '+(n-s.inventory[k])+' 份'+goods[k].name+'。';
    }
  }
  function complete(s,now,item,qty,round){
    const error=available(s,item,qty);
    if(error)return reject(error);
    if(item==='fish')return change({...s,inventory:{...s.inventory,fish:s.inventory.fish+1}});
    const {station,inputs}=recipes[item],jobs=s.workshops[station],inventory={...s.inventory};
    for(const [k,n] of Object.entries(inputs))inventory[k]-=n*qty;
    if(item==='egg'){
      const k={...kitchen(s)};
      k.love=Math.min(100,k.love+round.hearts);
      if(k.breed)k.growth=Math.min(2,k.growth+1);
      inventory.egg+=round.reward;
      return change({...s,inventory,kitchen:k});
    }
    // 一份占一格。逐份排队，退料仍由原配方决定。
    const queue=jobs.slice();
    for(let n=0;n<qty;n++){
      const start=queue.length?finish(queue.at(-1)):now;
      const job={id:s.nextJob+n,item,start,...gridPower(s,station)};
      if(item==='pancake'){
        job.grade=round.grade;
        if(round.grade===2)job.double=true;
      }
      queue.push(job);
    }
    return change({...withQueue(s,station,queue),inventory,nextJob:s.nextJob+qty});
  }
  // 局内不预扣。只有当前未领取的一局可以提交，写入失败时可以重试原结果。
  function beginGame(item,qty=1){
    const result=settle();
    if(!result.ok)return result;
    const error=available(state,item,qty);
    if(error)return {...fail(error),produced:result.produced};
    const round=window.SunbayRound(item,kitchen(state),qty);
    active=round;
    function claim(){
      if(active!==round)return fail('这一局已结束。');
      const result=round.read();
      const {done,reward}=result;
      if(!done||!reward)return fail('本局还未过关。');
      const saved=transact(complete,item,qty,result);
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

  // 修桥不是换单。午餐、谢礼和通行资格一次落盘，过场动画没有发奖权限。
  // 已通桥的历史档没有花房记录，主动领图后保留原址并抵扣建造费。
  const blooms=freeze([
    {name:'波斯菊',seconds:15,price:1},
    {name:'郁金香',seconds:90,price:2},
    {name:'绣球',seconds:35,price:3}
  ]);
  const bouquets=freeze([
    {name:'晨光小束',recipe:[3,0,0],reward:14},
    {name:'晴湾花礼',recipe:[1,1,1],reward:28}
  ]);
  const made=g=>g.delivered+g.wraps[0]+g.wraps[1];
  const starter=freeze({wraps:[0,0],delivered:0,pots:[null,null,null],stems:[0,0,0],gifts:3});
  const garden=s=>s.garden?.stage===2?{...starter,...s.garden}:s.garden||{stage:0,rev:0,coupon:s.town.bridge};
  const ripens=p=>p.time+1000*blooms[p.kind].seconds;
  const variety=n=>count(n)&&n<blooms.length;
  function validGarden(g){
    const keys=['stage','rev','coupon'];
    if(!g||typeof g.coupon!=='boolean'||!count(g.rev))return false;
    if(sameKeys(g,keys))return [0,1,2].includes(g.stage)&&g.rev===g.stage;
    const old=sameKeys(g,[...keys,'pots','stems','gifts']);
    const orders=sameKeys(g,[...keys,...Object.keys(starter)])&&count(g.delivered)&&
      Array.isArray(g.wraps)&&g.wraps.length===2&&g.wraps.every(count)&&made(g)<=g.rev;
    return g.stage===2&&g.rev>=2&&(old||orders)&&
      Array.isArray(g.stems)&&g.stems.length===3&&g.stems.every(count)&&count(g.gifts)&&g.gifts<=3&&
      Array.isArray(g.pots)&&[3,6,9].includes(g.pots.length)&&g.pots.every(p=>p===null||
        (sameKeys(p,['kind','time'])&&variety(p.kind)&&count(p.time)&&Number.isSafeInteger(ripens(p))));
  }
  const flowerTime=300000;
  function validFair(a){
    return sameKeys(a,['round','start','given','won','claimed','rev'])&&count(a.round)&&a.round>0&&
      count(a.start)&&count(a.rev)&&a.rev>=a.round&&count(a.given)&&a.given<=3&&count(a.won)&&
      typeof a.claimed==='boolean'&&a.won<=a.round&&
      (a.claimed?a.given===3&&a.won>0:a.won<a.round);
  }
  function fairPhase(a,now=Date.now()){
    if(!a)return 'invite';
    if(a.claimed)return 'done';
    if(a.given===3)return 'prize';
    return now>=a.start+flowerTime?'closed':'open';
  }
  function flowers(s,now,rev,action,k){
    const g=garden(s),a=s.flowerFair,phase=fairPhase(a,now);
    if(!s.town.bridge||g.stage!==2)return reject('先去集市建好玻璃花房。');
    if(rev!==(a?.rev??0))return reject('请重新查看花集。');
    if(action==='open'&&['invite','closed','done'].includes(phase))
      return change({...s,flowerFair:{round:(a?.round??0)+1,start:now,given:0,won:a?.won??0,claimed:false,rev:rev+1}});
    if(action==='give'&&phase==='open'&&variety(k)&&g.stems[k]){
      const stems=g.stems.slice();stems[k]--;
      return change({...s,garden:{...g,stems,rev:g.rev+1},flowerFair:{...a,given:a.given+1,rev:rev+1}});
    }
    if(action==='claim'&&phase==='prize')
      return change({...s,coins:s.coins+15,flowerFair:{...a,won:a.won+1,claimed:true,rev:rev+1}});
    return reject(phase==='closed'?'本轮已结束。':'请选择有库存的鲜花。');
  }
  // 只收预览时成熟的盆。预览后新开的花留给下一轮。
  function cutPlan(s,at){
    const g=garden(s),picked=[0,0,0],pots=g.pots.slice();
    let coins=s.coins,gifts=g.gifts,total=0,filled=0;
    pots.forEach((p,i)=>{
      if(!p||ripens(p)>at)return;
      picked[p.kind]++;total++;pots[i]=null;
      const price=blooms[p.kind].price;
      if(!gifts&&coins<price)return;
      if(gifts)gifts--;else coins-=price;
      filled++;pots[i]={kind:p.kind,time:at};
    });
    return {total,filled,picked,pots,coins,gifts};
  }
  const bundleLimit=(g,i)=>Math.min(...bouquets[i].recipe.map((n,k)=>n?Math.floor(g.stems[k]/n):Infinity));
  const gemGain=(s,n)=>earned(jobs(s)+n)-earned(jobs(s));
  function gardening(s,now,rev,action,index,kind){
    if(!s.town.bridge)return reject('先修好花桥。');
    const g=garden(s);
    if(g.rev!==rev)return reject('花房已更新，请重新查看。');
    let coins=s.coins,next={...g,rev:rev+1};
    if(action==='plan' && !g.stage)next.stage=1;
    else if(action==='build' && g.stage===1){
      coins-=g.coupon?0:30;
      Object.assign(next,starter,{stage:2});
    }else if(g.stage===2 && action==='rack' && g.pots.length===3){
      if(!made(g))return reject('先扎好第一束花，就能添花架。');
      coins-=20;next.pots=g.pots.concat([null,null,null]);
    }else if(g.stage===2&&action==='cut'&&count(index)&&index<=now&&typeof kind==='boolean'){
      const plan=cutPlan(s,index);
      if(!plan.total)return reject('还没有成熟的花。');
      next.stems=g.stems.map((n,k)=>n+plan.picked[k]);
      next.pots=g.pots.map((p,i)=>!p||ripens(p)>index?p:kind&&plan.pots[i]?{kind:p.kind,time:now}:null);
      if(kind){coins=plan.coins;next.gifts=plan.gifts;}
    }else if(g.stage===2 && count(index) && index<bouquets.length && ['wrap','deliver'].includes(action)){
      const qty=kind===undefined?1:kind;
      if(!count(qty)||!qty)return reject('请重新选择花束数量。');
      const b=bouquets[index];next.wraps=g.wraps.slice();
      if(action==='wrap'){
        if(qty>bundleLimit(g,index))return reject('花材还不够，去花架看看吧。');
        next.stems=g.stems.map((n,k)=>n-b.recipe[k]*qty);
        next.wraps[index]+=qty;next.rev+=qty-1;
      }else{
        if(g.wraps[index]<qty)return reject('请先扎好这束花。');
        next.wraps[index]-=qty;next.delivered+=qty;coins+=b.reward*qty;
      }
    }else if(g.stage===2 && count(index) && index<g.pots.length){
      const pot=g.pots[index];
      next.pots=g.pots.slice();
      if(action==='sow'&&!pot&&variety(kind)){
        if(g.gifts)next.gifts--;else coins-=blooms[kind].price;
        next.pots[index]={kind,time:now};
      }else if(action==='pick'&&pot&&ripens(pot)<=now){
        next.stems=g.stems.slice();next.stems[pot.kind]++;next.pots[index]=null;
      }else return reject('这盆花还不能操作。');
    }else return reject('请先核对花房进度。');
    if(coins<0)return reject('还差 '+(-coins)+' 金币，卖些收成再来吧。');
    return change({...s,coins,garden:next,...(action==='deliver'?{style:wallet(s),square:{...square(s),last:index}}:{})});
  }
  function repair(s) {
    if(s.town.bridge)return reject('旧桥已经修好了。');
    if(!s.unlocks.orders || !Object.values(s.workshops).every(Boolean))
      return reject('先扩田并建齐水磨坊、鸡舍和灶台。');
    if(!s.baked || !s.inventory.pancake)return reject('请先烙一张鸡蛋饼。');
    return change({...s,garden:{stage:0,rev:0,coupon:false},coins:s.coins+fair.reward,town:{...s.town,bridge:true},
      inventory:{...s.inventory,pancake:s.inventory.pancake-1}});
  }
  function market(s,now,id,receipt,qty) {
    const town={...s.town},inventory={...s.inventory};
    if(!town.bridge)return reject('请先修好旧桥。');
    let coins=s.coins;
    if(id==='seeds'){
      if(receipt!==town.bought)return reject('这笔花种已经买过了。');
      if(![1,2,3].includes(qty) || packets(s)+qty>fair.maxSeeds)return reject('请核对数量，最多携带 99 包。');
      coins-=packetCost(s,qty);
      town.bought+=qty;
    }else if(id==='vendor'){
      if(town.vendor)return reject('摊主已经入住了。');
      if(!inventory.cosmos)return reject('带一束波斯菊来迎接摊主吧。');
      inventory.cosmos--;town.vendor=true;
    }else if(id==='fountain'){
      if(!town.vendor || town.fountain)return reject('请在摊主入住后修复一次喷泉。');
      coins-=fair.fountainCost;town.fountain=true;
    }else if(id==='baker'){
      if(!town.fountain || town.baker)return reject('喷泉通水后可以邀请面点师入住。');
      if(!inventory.flour)return reject('需要 1 份面粉。');
      inventory.flour--;town.baker=true;inventory.pancake++;
    }else return reject('请选择集市项目。');
    if(coins<0)return reject('还差 '+(-coins)+' 金币，回小院卖些收成吧。');
    return change({...s,coins,town,inventory});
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
        if (crop==='cosmos' && done.length>=packets(s)) {
          if (!done.length) return reject('花种用完了，去对岸花摊买一包吧。');
          break;
        }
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
    const town = !harvesting && crop==='cosmos' ? {...s.town,sown:s.town.sown+done.length} : s.town;
    return change({ ...s, plots, coins, inventory, town }, done);
  }
  function sell(s, now, crop, qty) {
    if (typeof crop !== 'string' || !has(goods, crop) || !count(qty) || !qty) return reject('出售数量有误。');
    if (s.inventory[crop] < qty) return reject('仓库里的存货不够。');
    const inventory = { ...s.inventory, [crop]: s.inventory[crop] - qty };
    return change({ ...s, inventory, coins: s.coins + quote(s,crop,qty) });
  }
  function replace(s, now, orderId, choice) {
    if (!s.order || s.order.id !== orderId) return reject('这张订单已失效。');
    if (!s.unlocks.orders) return reject('完成首单并首次扩田后才能换单。');
    if (s.replaced) return reject('这次已换过单，交货后可再换。');
    const offer = alternatives(s).find(o => o.code === choice);
    if (!offer) return reject('这份委托暂不可选。');
    return change({ ...s, order: ticket(choice, offer.id), exchanges: s.exchanges + 1, replaced: true, book:{...s.book,honored:false} });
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
    const code = identify(order);
    const book = { ...s.book, honored:false, recent:[code,...s.book.recent].slice(0,2) };
    if (s.completed) book[s.book.honored ? 'combo' : tier(code)]++;
    const next = { ...s, coins: s.coins + order.coins, inventory, xp, level: levelFor(xp), completed, book,
      replaced: false, unlocks: { ...s.unlocks, expansion: true } };
    const id=people.find(k=>residents[k].name===order.client);
    return change(bond({ ...next, order: nextOrder(next) },id,1));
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
  // 仅按档记录室内表现偏好，图鉴试映不参与能力或收益。
  // 每日礼按本地日历结算，与五分钟的镇内日夜分开。
  function today(now=Date.now()){
    const d=new Date(now);
    return Math.floor(Date.UTC(d.getFullYear(),d.getMonth(),d.getDate())/86400000);
  }
  function collectDaily(s,now,day){
    if(!s.completed)return reject('完成首单后开启每日礼');
    if(day!==today(now)||!count(day)||day<=(s.life.giftDay??-1))return reject('已跨日或今天已领，请重新查看');
    if(!Number.isSafeInteger(s.coins+1))return reject('金币已满');
    return change({...s,coins:s.coins+1,life:{...s.life,giftDay:day}});
  }
  function lights(s,now,revision,bit){
    const life=s.life;
    if(life.revision!==revision||![1,2,4,8].includes(bit))return reject('请重新打开室内设置');
    return change({...s,life:{...life,revision:revision+1,lighting:(life.lighting||0)^bit}});
  }
  function swapRooms(s,now,revision){
    const life=s.life;
    if(s.layout.level<2||life.revision!==revision)return reject('请重新打开客厅');
    return change({...s,life:{...life,revision:revision+1,active:life.active===2?1:2,
      other:life.room,room:life.other||[2,7,4,-1,-1,-1]}});
  }
  function arrange(s,now,cmd){
    const result=yard.plan(s,cmd);
    if(result.error)return reject(result.error);
    return change({...s,layout:result.layout,coins:s.coins-result.cost});
  }
  window.Farm = Object.freeze({
    mixSeed,works,tiersOf,slots,pricesBySite,sideOf,sideBonus,platePrice,produce:(...args)=>transact(produce,...args),
    tendRack:(...args)=>transact(tendRack,...args),
    petAction:(...args)=>transact(petAction,...args),
    favorite:(...args)=>transact(favorite,...args),square,district,collection,setSquare:(...args)=>transact(setSquare,...args),
    bundlesNeeded,prices,closet,purchase:k=>transact(purchase,k),diamonds,wallet,jobs,suits,outfit,wear:id=>transact(wear,id),
    feast,festival,festivalPhase,festivalTime,bonus,gather:(id,round)=>transact(gather,id,round),
    residents, sky, met, canVisit, owned,
    visit:(id,action,revision,value)=>transact(visit,id,action,revision,value),
    today,collectDaily:day=>transact(collectDaily,day),lights:(rev,bit)=>transact(lights,rev,bit),rooms:freeze(rooms),swapRooms:revision=>transact(swapRooms,revision),
    furnish:(revision,index,place,angle)=>transact(furnish,revision,index,place,angle),
    street,projects,services,prosperity,nurseryTime,receipt,freight,
    avenue,operate:(id,stamp)=>transact(operate,id,stamp),
    flowers:(...args)=>transact(flowers,...args),flowerTime,fairPhase,
    garden,blooms,ripens,bouquets,made,cutPlan,bundleLimit,gemGain,gardening:(rev,...args)=>transact(gardening,rev,...args),
    fair, packets, seedPrice, packetCost, repair: () => transact(repair),
    buySeeds: (receipt,qty) => transact(market,'seeds',receipt,qty),
    invite: id => ['vendor','baker'].includes(id) ? transact(market,id) : fail('请选择街坊。'),
    restoreFountain: () => transact(market,'fountain'),
    kitchen, grades, hens, menu, upgradePrice, batchLimit, quote, cakeLots, reserveForCake, workshopBudget,
    kitchenTask: (action,stamp)=>transact(kitchenTask,action,stamp),
    arrange: cmd => transact(arrange,cmd),
    key, saveKeys, previousKey, workshopKey, legacyKey, crops, stations, recipes, goods, capacity, get state() { return state; },
    alternatives: () => alternatives(state), replace: (id, code) => transact(replace, id, code),
    estimate: (o,now=Date.now()) => estimate(state,o,now),
    value, message: o => requests[identify(o)][2], title: o => notes[identify(o)][0],
    thanks: o => notes[identify(o)][1 + Math.floor((state.completed - 1) / 4) % 2],
    ledger, load, leave, prepareStart, start, expandCost, remaining, finish, yieldOf, settle, order: s => s.order,
    sell: (item, qty) => transact(sell, item, qty), deliver: id => transact(deliver, id),
    expand: n => transact(expand, n), build: id => transact(build, id),
    requirement, beginGame, cancelJob: id => transact(cancelJob, id),
    plant: (ids, crop) => transact(tend, ids, crop, false), harvest: ids => transact(tend, ids, null, true),
    // 仅由界面在玩家明确确认清档后调用。
    reset: () => {const r=save(null);if(r.ok)active=null;return r;}
  });
})();

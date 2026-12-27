// 用历史游戏的实际脚本生成旧档，验证主线在同一来源下只读迁移。
'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const target=require('./target.cjs');
const main='qingwan.farm.main';
const open=(storage,version='main')=>{
  const window={localStorage:{
    getItem:k=>storage.get(k)??null,
    setItem(k,v){if(storage.locked||storage.denied===k)throw Error('quota');storage.set(k,v);},
    removeItem(k){if(storage.locked||storage.denied===k)throw Error('quota');storage.delete(k);}
  }};
  const files=target.yard(version)?['paths','layout','craft','farm']:version>='0.3'?['craft','farm']:['farm'];
  const script=files.map(f=>fs.readFileSync(path.join(target.dir(version),f+'.js'),'utf8')).join('\n');
  vm.runInNewContext(script,{window,Date,performance,TextEncoder});
  return window.Farm;
};
function seed(storage,version) {
  const old=open(storage,version);
  old.load();
  assert.ok(old.start('girl').ok);
  assert.ok(old.plant([0,1],'carrot').ok);
  if (version==='0.5') assert.ok(old.arrange({kind:'place',revision:0,id:'well',x:840,y:990}).ok);
  return old;
}
const plain=v=>JSON.parse(JSON.stringify(v));
for(const v of ['0.1','0.2','0.3','0.4','0.5'])test(v+' 旧档只读继承，保存、重载与清档不影响历史试玩',()=>{
  const storage=new Map(),old=seed(storage,v),raw=storage.get(old.key);
  const f=open(storage);
  assert.equal(f.key,main);
  assert.equal(f.load().status,'ok');
  assert.equal(storage.has(main),false);
  assert.deepEqual(plain(f.state.plots),plain(old.state.plots));
  assert.equal(f.state.hero,'girl');
  assert.equal(f.state.coins,old.state.coins);
  if(v==='0.5')assert.deepEqual(plain(f.state),target.withTown(plain(old.state),'main'));
  else assert.equal(f.state.layout.level,2);
  storage.locked=true;
  assert.equal(f.plant([2],'wheat').ok,false);
  assert.equal(storage.has(main),false);
  storage.locked=false;
  assert.ok(f.plant([2],'wheat').ok);
  const next=open(storage);next.load();
  assert.deepEqual(plain(next.state),plain(f.state));
  assert.ok(next.reset().ok);
  assert.equal(open(storage).load().status,'new');
  assert.equal(storage.get(old.key),raw);
});
test('主线与历史位置的 v4 必须核对来源与并发写入',()=>{
  const storage=new Map(),old=seed(storage,'0.5'),f=open(storage);
  const raw=storage.get(old.key);
  f.load();
  storage.set(main,raw);
  assert.equal(f.plant([2],'wheat').ok,false);
  assert.equal(storage.get(main),raw);
  storage.delete(main);f.load();
  assert.ok(old.plant([3],'wheat').ok);
  assert.equal(f.plant([2],'wheat').ok,false);
  assert.equal(storage.has(main),false);
  storage.set(main,'{');
  assert.equal(f.load().status,'broken');
  assert.equal(storage.get(main),'{');
});
test('0.5 优先于早期存档，重开只覆盖主线',()=>{
  const storage=new Map(),old=seed(storage,'0.5'),raw=storage.get(old.key);
  storage.set('qingwan.farm.v3','{');
  const f=open(storage);
  assert.equal(f.load().status,'ok');
  assert.equal(f.prepareStart().overwrite,false);
  assert.ok(f.start('boy').ok);
  assert.equal(f.prepareStart().overwrite,true);
  assert.equal(f.start('girl').ok,false);
  assert.ok(f.start('girl',true).ok);
  assert.equal(storage.get(old.key),raw);
  assert.equal(storage.get('qingwan.farm.v3'),'{');
});

for(const v of ['0.1','0.2','0.3','0.4','0.5'])test(v+' 的原始文件可在空白环境预览、导入和重读',()=>{
  const source=new Map(),old=seed(source,v);
  const text=source.get(old.key),storage=new Map(),f=open(storage);
  const plan=f.ledger().preview(text);
  assert.equal(plan.ok,true,plan.error);
  assert.equal(f.state,null);assert.equal(storage.size,0);
  assert.deepEqual(plain(plan.data),plain(open(source).load().state));
  assert.ok(plan.apply().ok);
  assert.equal(plan.apply().ok,false);
  assert.deepEqual(plain(open(storage).load().state),plain(plan.data));
  assert.deepEqual([...storage.keys()],[main]);
  assert.equal(source.get(old.key),text);
});

test('备份或主档写入失败均回滚原文、进度与到期产出，同一次确认可重试',()=>{
  const store=new Map(),f=open(store);
  f.load();assert.ok(f.start('boy').ok);
  const next={...plain(f.state),hero:'girl',coins:74,nextJob:2};
  next.workshops.mill=[{id:1,item:'feed',start:Date.now()-8000}];
  const old=store.get(main);assert.ok(f.ledger().pin().ok);
  store.set(main+'.auto','prior');
  const p=f.ledger().preview(JSON.stringify(next));
  assert.equal(p.data.inventory.feed,0);
  const before=f.state;
  for(const denied of [main+'.auto',main]){
    store.denied=denied;
    assert.match(p.apply().error,/保存失败/);
    assert.equal(f.state,before);assert.equal(store.get(main),old);
    assert.equal(store.get(main+'.auto'),'prior');assert.equal(store.get(main+'.manual'),old);
  }
  delete store.denied;
  assert.ok(p.apply().ok);assert.equal(f.state.inventory.feed,1);
  assert.equal(f.load().state.inventory.feed,1);
  assert.equal(store.get(main+'.auto'),old);
  const ledger=f.ledger(),tmp=store.get(main);
  assert.ok(ledger.preview(ledger.entries.manual.raw).apply().ok);
  assert.equal(store.get(main),old);assert.equal(store.get(main+'.auto'),tmp);
  assert.equal(store.get(main+'.manual'),old);
  assert.ok(f.ledger().preview(tmp).apply().ok);
  store.denied=main;
  assert.equal(f.reset().ok,false);assert.equal(store.get(main),tmp);
  assert.equal(store.get(main+'.auto'),old);
  delete store.denied;
  assert.ok(f.reset().ok);assert.equal(f.load().status,'new');
  assert.equal(f.ledger().entries.auto.raw,tmp);
});
test('坏档、清档、跨标签、过大文件和未来版本不能静默替换',()=>{
  const store=new Map(),f=open(store);
  f.load();f.start('girl');const raw=store.get(main);
  const ledger=f.ledger();
  for(const text of ['{','null',raw+' '.repeat(524288),JSON.stringify({version:9,cleared:true}),
    ...[{version:10},{hero:'<img>'},{coins:1.5},{xp:20},{extra:true},{inventory:null},{outfit:'none'},
        {layout:{}},{town:null},{book:null}].map(p=>JSON.stringify({...f.state,...p}))]){
    assert.equal(ledger.preview(text).ok,false);
    assert.equal(store.get(main),raw);
  }
  const p=ledger.preview(raw),other=open(store);
  other.load();assert.ok(other.wear('daily').ok);
  assert.match(p.apply().error,/其他页面/);assert.match(ledger.pin().error,/其他页面/);
  assert.match(f.ledger().error,/其他页面/);
  f.load();const plan=f.ledger().preview(raw);assert.ok(other.ledger().pin().ok);
  assert.match(plan.apply().error,/其他页面/);
  const good=store.get(main);store.set(main+'.auto',good);
  store.set(main,'{');assert.equal(f.load().status,'broken');
  const records=f.ledger();
  assert.equal(records.entries.current.raw,'{');
  assert.ok(records.preview(records.entries.manual.raw).apply().ok);
  assert.equal(store.get(main),good);assert.equal(store.get(main+'.damaged'),'{');
  assert.equal(store.get(main+'.auto'),good);
});

test('新档三格首单、扩田 3 至 24 格，重载与不足额保护',()=>{
  const disk=new Map(),f=open(disk);
  f.load();assert.ok(f.start('girl').ok);
  const s=plain(f.state);
  assert.deepEqual(s.plots,[null,null,null]);assert.equal(s.order.items.wheat,3);
  assert.equal(f.expand(3).ok,false);
  s.inventory.wheat=3;disk.set(main,JSON.stringify(s));f.load();
  assert.ok(f.deliver(1).ok);assert.equal(f.state.coins,50);
  assert.ok(f.expand(3).ok);assert.equal(f.state.coins,40);
  assert.equal(f.expand(3).ok,false);
  const current=plain(f.state);
  disk.set(main,JSON.stringify({...current,coins:0}));f.load();
  assert.equal(f.expand(4).ok,false);
  disk.set(main,JSON.stringify({...current,coins:2000}));f.load();
  let prev=10;
  for(let n=4;n<24;n++){
    const price=f.expandCost(f.state),balance=f.state.coins;
    assert.ok(price>prev);prev=price;
    assert.ok(f.expand(n).ok);assert.ok(f.load().ok);
    assert.equal(f.state.coins,balance-price);
    assert.ok(f.state.unlocks.orders && f.state.order);
  }
  assert.equal(f.expandCost(f.state),null);assert.equal(f.expand(24).ok,false);
});

test('079 三类独立样本可由现行入口续玩，在途单只结算一次',()=>{
  const {sample}=require('./baseline.cjs');
  const store=new Map(), f=open(store);
  f.load();assert.ok(f.start('boy').ok);
  const original=store.get(main), fresh=JSON.parse(original);
  for(const kind of ['fresh','mature','transit']){
    const s=sample(fresh,kind,Date.now()-60000);
    const copy=new Map([[main,JSON.stringify(s)]]), other=open(copy);
    assert.equal(other.load().status,'ok');
    assert.equal(other.state.plots.length,kind==='fresh'?3:13);
    assert.ok(other.settle().ok);
    other.load();other.settle();
    assert.equal(other.state.inventory.flour,kind==='transit'?2:0);
  }
  assert.equal(JSON.stringify(fresh),original);
  assert.equal(store.get(main),original);
});
test('123 三槽原文可重复预览，任一槽损坏整包不写入',()=>{
  const raw=v=>{const m=new Map();return m.get(seed(m,v).key)};
  const m=new Map([[main,raw('0.5')],[main+'.auto',raw('0.2')],[main+'.manual',raw('0.3')]]);
  const f=open(m),before=[...m];
  const a=f.ledger(),archive=a.bundle();
  assert.ok(archive.ok);
  const {plans,slots}=a.unpack(archive.text);
  for(const p of plans)assert.deepEqual(plain(a.preview(JSON.stringify(p.data)).data),plain(p.data));
  for(let i=0;i<3;i++){
    const broken=JSON.parse(archive.text);broken.slots[i]='{';
    assert.equal(a.unpack(JSON.stringify(broken)).ok,false);
  }
  assert.deepEqual([...m],before);
  assert.ok(plans[2].apply().ok);assert.equal(plans[1].apply().ok,false);
  assert.equal(m.get(main+'.auto'),slots[0]);assert.equal(m.get(main+'.manual'),slots[1]);
});

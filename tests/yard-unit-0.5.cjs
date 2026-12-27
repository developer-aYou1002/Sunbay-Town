// WORK-038 · 地基、入口、旧档和交易。独立内存存储，测试浏览器逻辑的同一组脚本。
'use strict';
const target = require('./target.cjs');
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
function load(store=new Map(),v=process.env.SUNBAY_VERSION==='main'?'main':'0.5'){
  const window={localStorage:{
    getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k),
    setItem(k,raw){if(store.locked)throw Error('QuotaExceededError');store.set(k,raw);}
  }};
  const files=target.yard(v)?['paths','layout','craft','farm']:['craft','farm'];
  const code=files.map(n=>fs.readFileSync(path.join(target.dir(v),n+'.js'),'utf8')).join('\n');
  vm.runInNewContext(code,{window,Date,performance});
  const f=window.Farm,H=window.Homestead;
  if(f.load().status==='new')assert.ok(f.start('girl').ok);
  return {f,H,store,doEdit:cmd=>f.arrange({revision:f.state.layout.revision,...cmd})};
}
const place=(id,x,y)=>({kind:'place',id,x,y});
const paint=(id,...points)=>({kind:'paint',id,cells:points.map(([x,y])=>({x,y}))});
const plain=o=>JSON.parse(JSON.stringify(o));
test('越界、河岸、未扩地、重叠、入口、固定桥位、未来田界、未建工坊与非法指令不改变原文',()=>{
  const {f,store,doEdit}=load(),raw=store.get(f.key);
  for(const [cmd,re] of [
    [place('well',0,900),/边界/],[place('well',1460,310),/河岸|桥位/],
    [place('well',1120,1200),/先向南/],[place('well',300,740),/重叠/],
    [paint('pink',[392,788]),/门口/],[place('well',1260,300),/固定桥位/],
    [place('well',840,500),/农田/],[place('mill',840,900),/先在木牌/],
    [place('well',121,910),/坐标/],[place('bridge',840,900),/选择/],
    [place('__proto__',1200,900),/选择/],[paint('road',[840,900],[840,900]),/铺设过/],
    [paint('erase',[840,900]),/收回/],[{kind:'upgrade'},/还差 16/]]){
    const r=doEdit(cmd);assert.equal(r.ok,false);assert.match(r.error,re);assert.equal(store.get(f.key),raw);
  }
});
test('井口本身可走，但花和地界围死入口时整笔拒绝，同格铺路可通行',()=>{
  const {f,H,doEdit}=load();
  assert.ok(doEdit(place('well',840,990)).ok);
  const start=H.field(12).spawn,door=H.entry(f.state.layout,'well');
  const cut=plain(f.state.layout);
  cut.tiles.push({kind:'pink',x:728,y:1012});
  const nav=H.navigation(cut,f.state.workshops,12);
  assert.ok(nav.walkable(door));assert.equal(nav.path(start,door),null);
  assert.match(doEdit(paint('pink',[728,1012])).error,/无法到达/);
  assert.equal(f.state.coins,12);assert.equal(f.state.layout.tiles.length,0);
  assert.ok(doEdit(paint('road',[728,1012])).ok);
  assert.ok(H.navigation(f.state.layout,f.state.workshops,12).path(start,door));
});
test('扣款只发生一次。重复提交、旧标签页与保存失败时不覆盖，移动免费，收回按原价',()=>{
  const {f,store,doEdit}=load(),other=load(store);
  const buy=place('well',1120,940);
  store.locked=true;assert.equal(doEdit(buy).ok,false);store.locked=false;
  assert.equal(f.state.coins,20);assert.equal(f.state.layout.sites.well,null);
  assert.ok(doEdit(buy).ok);assert.equal(f.state.coins,12);
  assert.match(doEdit({...buy,revision:0}).error,/布置已变化/);
  assert.match(other.doEdit(place('pavilion',680,910)).error,/其他页面/);
  assert.ok(doEdit(place('well',1300,880)).ok);assert.equal(f.state.coins,12);
  assert.ok(doEdit(paint('road',[840,900],[896,928])).ok);
  assert.ok(doEdit(paint('daisy',[784,928])).ok);assert.equal(f.state.coins,8);
  assert.ok(doEdit(paint('erase',[840,900],[896,928],[784,928])).ok);
  assert.equal(f.state.coins,12);assert.equal(f.state.layout.tiles.length,0);
  assert.deepEqual(plain(load(store).f.state),plain(f.state));
});
test('两个扩地阶段，升级一次，七座建筑与公共地标在各扩田阶段都可达',()=>{
  const {f,store,doEdit,H}=load(),s=plain(f.state);
  s.coins=150;s.workshops={mill:[],coop:[],stove:[]};
  store.set(f.key,JSON.stringify(s));f.load();
  for(const kind of ['expand','expand','upgrade'])assert.ok(doEdit({kind}).ok);
  assert.equal(f.state.coins,64);
  for(const kind of ['expand','upgrade'])assert.equal(doEdit({kind}).ok,false);
  for(const cmd of [place('home',460,1400),place('pavilion',1100,1310),place('well',1320,1170),
       place('mill',300,1030),place('coop',940,990),place('stove',1400,930),place('glass',1340,1450)]){
    const r=doEdit(cmd);assert.ok(r.ok,r.error);
  }
  assert.equal(f.state.coins,40);
  for(let n=process.env.SUNBAY_VERSION==="main"?3:12;n<=24;n++){
    const {layout,workshops}=f.state,nav=H.navigation(layout,{...workshops,glass:true},n),start=H.field(n).spawn;
    for(const id of [...Object.keys(layout.sites),'bridge','mailbox']){
      const dest=H.entry(layout,id),route=nav.path(start,dest);
      assert.ok(route,n+' '+id);
      let last=start;
      for(const p of route){assert.ok(nav.clear(last,p));last=p;}
      if(layout.sites[id])assert.equal(nav.walkable(layout.sites[id]),false);
    }
    for(let i=0;i<n;i++)assert.ok(nav.approach(start,H.tile(i,H.grid(n))));
  }
});
test('0.4 在手换单、已建建筑与加工队列只读继承，新版独立续存且不会复活旧档',()=>{
  const store=new Map(),old=load(store,'0.4').f;
  const data=plain(old.state);
  Object.assign(data,{coins:80,xp:10,level:2,completed:1,unlocks:{orders:true,expansion:true},
    order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5},
    workshops:{mill:[{item:'feed',id:1,start:Date.now()+60000}],coop:[],stove:[]},nextJob:2});
  data.plots.push(null);store.set(old.key,JSON.stringify(data));old.load();
  assert.ok(old.replace(2,'pancake').ok);
  const raw=store.get(old.key),{f,doEdit}=load(store);
  assert.equal(f.state.layout.level,2);assert.equal(store.get(f.key),undefined);
  assert.deepEqual(plain(f.state),target.withTown({...plain(old.state),version:4,layout:plain(f.state.layout)}));
  assert.ok(doEdit(place('mill',1360,960)).ok);assert.equal(store.get(old.key),raw);
  assert.deepEqual(plain(f.state.workshops),plain(old.state.workshops));
  assert.ok(f.reset().ok);assert.equal(f.load().status,'new');assert.equal(store.get(old.key),raw);
});
test('新版坏布局保留原文，不静默退回旧档',()=>{
  const {store,f}=load(),s=plain(f.state);
  for(const patch of [{level:8},{land:3},{revision:-1},{sites:{}},{tiles:[{kind:'pink',x:840,y:500}]},
    {sites:{...s.layout.sites,home:{x:1400,y:300}}},{tiles:[null]},{tiles:[{kind:'toString',x:840,y:900}]}]){
    const raw=JSON.stringify({...s,layout:{...s.layout,...patch}});
    store.set(f.key,raw);assert.equal(f.load().status,'broken');assert.equal(store.get(f.key),raw);
  }
});
test('修订版账本按实际分档验经验，保留最近两单和待交付订单，搬家不改变账本',()=>{
  const store=new Map(),old=load(store,'0.4').f,s=plain(old.state);
  s.plots.push(null);
  Object.assign(s,{xp:23,level:2,completed:3,coins:64,unlocks:{orders:true,expansion:true},
    book:{basic:1,combo:0,craft:0,meal:1,recent:['pancake','timber'],honored:false},
    workshops:{mill:[],coop:[],stove:[]},replaced:true,exchanges:2,
    order:{client:'面点师',id:6,items:{flour:2},coins:22,xp:8}});
  s.inventory.flour=2;
  const raw=JSON.stringify(s);store.set(old.key,raw);
  assert.ok(old.load().ok);
  const {f,doEdit}=load(store);
  assert.equal(f.state.xp,23);assert.deepEqual(plain(f.state.book),s.book);
  assert.deepEqual(plain(f.state.order),s.order);assert.equal(f.alternatives().length,0);
  assert.ok(doEdit(place('coop',240,920)).ok);assert.deepEqual(plain(f.state.book),s.book);
  assert.ok(f.deliver(6).ok);assert.equal(f.state.xp,31);
  assert.deepEqual(plain(f.state.book.recent),['flour','pancake']);
  assert.equal(store.get(old.key),raw);assert.deepEqual(plain(load(store).f.state),plain(f.state));
});

// WORK-039 · 用真实 0.5 格式构造隔离输入，交易与重载运行主线的原始代码。
'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {dir,withTown}=require('./target.cjs');
const plain=v=>JSON.parse(JSON.stringify(v));
const main='qingwan.farm.main',legacy='qingwan.farm.v4';
function fixture(){
  const store=new Map();
  let time=Date.UTC(2026,11,27);
  function open(v='main'){
    const window={localStorage:{
      getItem:k=>store.get(k)??null,
      setItem(k,v){if(store.fail)throw Error('quota');store.set(k,v);},
      removeItem:k=>store.delete(k)
    }};
    const js=['paths','layout','craft','farm'].map(n=>fs.readFileSync(path.join(dir(v),n+'.js'),'utf8')).join('\n');
    vm.runInNewContext(js,{window,Date:class extends Date{static now(){return time;}},performance});
    return window;
  }
  const prior=open('0.5').Farm;
  prior.load();ok(prior.start('girl'));ok(prior.plant([0,1,2,3],'wheat'));time+=10000;
  ok(prior.harvest([0,1,2,3]));ok(prior.deliver(1));ok(prior.expand(12));
  const s=plain(prior.state);
  s.workshops={mill:[],coop:[],stove:[]};s.baked=true;
  Object.assign(s.inventory,{pancake:2,flour:1});s.coins=100;
  store.set(legacy,JSON.stringify(s));ok(prior.load());
  ok(prior.replace(2,'pancake'));
  for(const cmd of [{kind:'upgrade'},{kind:'place',id:'mill',x:1360,y:960},{kind:'place',id:'stove',x:740,y:960}])
    ok(prior.arrange({...cmd,revision:prior.state.layout.revision}));
  store.set(main,store.get(legacy));
  const {Farm:f,Homestead:H}=open();ok(f.load());
  return {f,H,open,store,prior,advance:ms=>time+=ms};
}
function ok(r){assert.ok(r.ok,r.error);return r.state;}
function no(r){assert.equal(r.ok,false);assert.ok(r.error);}
test('主线 v4 完整继承搬迁、升级和在手饼单，桥头双向可达。清档不复活历史档',()=>{
  const {f,H,prior,store}=fixture(),raw=store.get(main);
  const {town,...same}=plain(f.state);
  assert.equal(same.version,9);assert.equal(town.bridge,false);
  assert.deepEqual(plain(f.state),withTown(plain(prior.state),'main'));
  const {layout,workshops,plots}=f.state,paths=H.navigation(layout,workshops,plots.length),gate=H.entry(layout,'bridge');
  for(const id of ['home','mill','coop','stove','glass']){
    const entry=H.entry(layout,id);
    assert.ok(paths.path(entry,gate));assert.ok(paths.path(gate,entry));
  }
  assert.equal(store.get(main),raw);ok(f.repair());assert.equal(store.get(legacy),raw);
  ok(f.reset());assert.equal(f.load().status,'new');
  store.set(main,JSON.stringify({version:4,cleared:true}));
  assert.equal(f.load().status,'new');assert.equal(f.prepareStart().overwrite,false);
  ok(f.start('boy'));assert.equal(f.state.town.bridge,false);
});
test('门槛、取消前预览、未开集和未备午餐，拒绝越级交易与未知项目',()=>{
  const {f,store}=fixture(),raw=store.get(main);
  for(const r of [f.buySeeds(0,1),f.invite('vendor'),f.invite('baker'),f.restoreFountain(),f.plant([0],'cosmos')])no(r);
  assert.equal(store.get(main),raw);
  ok(f.sell('pancake',2));const empty=store.get(main);no(f.repair());assert.equal(store.get(main),empty);
  ok(f.prepareStart());ok(f.start('boy',true));no(f.repair());
});
test('桥、花种、种收、入住与喷泉写失败回滚，重试只扣一次，重复和跨页旧收据无效',()=>{
  const {f,store,open,advance}=fixture(),prior=store.get(legacy);
  const stale=open().Farm;ok(stale.load());
  function retry(action){
    const raw=store.get(main),prev=f.state;
    store.fail=true;
    assert.match(action().error,/保存失败/);store.fail=false;
    assert.equal(f.state,prev);assert.equal(store.get(main),raw);
    const next=ok(action());assert.deepEqual(ok(f.load()),next);
    const once=store.get(main);no(action());assert.equal(store.get(main),once);
  }
  const before=f.state;
  retry(()=>f.repair());assert.match(stale.repair().error,/其他页面/);
  assert.equal(f.state.coins,before.coins+30);assert.equal(f.state.inventory.pancake,1);
  for(const key of ['order','completed','xp','book','layout','workshops','replaced'])assert.deepEqual(f.state[key],before[key]);
  for(const n of [-1,0,'2','1',4,1.1,1e24])no(f.buySeeds(0,n));
  no(f.invite('vendor'));no(f.restoreFountain());no(f.invite('baker'));no(f.invite('seeds'));
  retry(()=>f.buySeeds(0,3));assert.equal(f.packets(f.state),3);
  const paid=f.state.coins;
  retry(()=>f.plant([0,0,1,2,3],'cosmos'));
  assert.equal(f.state.coins,paid);assert.equal(f.packets(f.state),0);assert.equal(f.state.plots[3],null);
  no(f.harvest([0]));advance(15000);ok(f.load());retry(()=>f.harvest([0,1,2]));
  assert.equal(f.state.inventory.cosmos,3);
  retry(()=>f.invite('vendor'));no(f.invite('baker'));
  retry(()=>f.restoreFountain());retry(()=>f.invite('baker'));
  assert.equal(f.state.inventory.pancake,2);assert.equal(f.state.inventory.flour,0);
  assert.equal(f.seedPrice(f.state),2);retry(()=>f.buySeeds(3,1));assert.equal(f.state.coins,paid-14);
  ok(f.sell('cosmos',2));assert.equal(f.state.coins,paid+2);ok(f.deliver(before.order.id));
  assert.equal(f.state.xp,before.xp+10);assert.equal(store.get(legacy),prior);
});
test('余额不足与篡改状态保留原文，错误存档不会降级',()=>{
  const {f,store,advance}=fixture();
  ok(f.repair());ok(f.buySeeds(0,1));ok(f.plant([0],'cosmos'));advance(15000);
  ok(f.harvest([0]));ok(f.invite('vendor'));
  const s=plain(f.state);s.coins=1;
  const raw=JSON.stringify(s);store.set(main,raw);ok(f.load());
  no(f.buySeeds(1,1));no(f.restoreFountain());assert.equal(store.get(main),raw);
  for(const bad of [{sown:2},{sown:-1},{bridge:false},{vendor:false,fountain:true},{baker:true},{bought:101},{free:true}]){
    const corrupt=JSON.stringify({...s,town:{...s.town,...bad}});
    store.set(main,corrupt);assert.equal(f.load().status,'broken');assert.equal(store.get(main),corrupt);
  }
});

test('开集首次两包 6 金币，一次凭单不能再扣。之后恢复原价',()=>{
  const {f}=fixture();
  ok(f.repair());
  const coins=f.state.coins;
  ok(f.buySeeds(0,2));
  assert.equal(f.state.coins,coins-6);
  no(f.buySeeds(0,2));
  ok(f.buySeeds(2,2));
  assert.equal(f.state.coins,coins-14);
  assert.equal(f.packets(f.state),4);
});
test('花房图纸、旧档抵扣、重复提交与写失败',()=>{
  const {f,store}=fixture();no(f.gardening(0,'plan'));ok(f.repair());
  const s=plain(f.state);s.coins=30;store.set(main,JSON.stringify(s));ok(f.load());
  no(f.gardening(0,'build'));ok(f.gardening(0,'plan'));no(f.gardening(0,'plan'));
  store.fail=true;no(f.gardening(1,'build'));store.fail=false;
  ok(f.gardening(1,'build'));assert.equal(f.state.coins,0);no(f.gardening(1,'build'));
  delete s.garden;store.set(main,JSON.stringify(s));ok(f.load());
  ok(f.gardening(0,'plan'));ok(f.gardening(1,'build'));assert.equal(f.state.coins,30);
});
test('花房种子、离线收花、升级与存档失败回滚',()=>{
  const {f,store,advance}=fixture();ok(f.repair());ok(f.gardening(0,'plan'));
  const s=plain(f.state);s.coins=50;store.set(main,JSON.stringify(s));ok(f.load());
  ok(f.gardening(1,'build'));ok(f.gardening(2,'sow',0,2));
  no(f.gardening(2,'sow',1,2));no(f.gardening(3,'sow',0,1));no(f.gardening(3,'pick',0));
  advance(35000);ok(f.load());store.fail=true;no(f.gardening(3,'pick',0));store.fail=false;
  ok(f.gardening(3,'pick',0));no(f.gardening(4,'pick',0));
  assert.deepEqual(plain(f.state.garden.stems),[0,0,1]);
  ok(f.gardening(4,'sow',0,1));ok(f.gardening(5,'sow',1,0));assert.equal(f.state.garden.gifts,0);
  no(f.gardening(6,'sow',2,5));
});
test('扎花与交付分开，重复订单不重发，旧存档可重建',()=>{
  const {f,store,advance}=fixture();ok(f.repair());
  const s=plain(f.state);s.coins=30;store.set(main,JSON.stringify(s));ok(f.load());
  const go=(...args)=>f.gardening(f.garden(f.state).rev,...args);
  ok(go('plan'));ok(go('build'));no(go('rack'));no(go('wrap',0));no(go('deliver',0));
  for(let round=1;round<=2;round++){
    for(let i=0;i<3;i++)ok(go('sow',i,0));
    advance(15000);
    for(let i=0;i<3;i++)ok(go('pick',i));
    no(go('wrap',1));ok(go('wrap',0));no(go('wrap',0));
    const rev=f.state.garden.rev;
    const raw=store.get(main);
    store.fail=true;no(go('deliver',0));store.fail=false;assert.equal(raw,store.get(main));
    ok(f.load());ok(go('deliver',0));no(f.gardening(rev,'deliver',0));no(go('deliver',0));
    assert.equal(f.diamonds(f.state),round===1?30:35);assert.equal(f.state.garden.delivered,round);assert.equal(f.state.coins,round===1?14:25);
  }
  ok(go('rack'));no(go('rack'));assert.equal(f.state.coins,5);
  for(const patch of [{stems:[-1,0,0]},{wraps:[10,99]},{pots:[]},{delivered:-1}]){
    const raw=JSON.stringify({...f.state,garden:{...f.state.garden,...patch}});
    no(f.ledger().preview(raw));
  }
});
test('旧花单不重复领奖，试穿未购、重复购买、存储失败不扣款',()=>{
  const {f,store}=fixture();ok(f.repair());ok(f.gardening(0,'plan'));ok(f.gardening(1,'build'));
  const old=plain(f.state);Object.assign(old.garden,{delivered:4,rev:42,wraps:[7,0]});
  store.set(main,JSON.stringify(old));ok(f.load());assert.equal(f.diamonds(f.state),0);
  no(f.wear('petal'));no(f.purchase('daily'));no(f.purchase('petal'));
  ok(f.gardening(42,'deliver',0));store.fail=true;no(f.purchase('petal'));store.fail=false;
  assert.equal(f.diamonds(f.state),30);ok(f.purchase('petal'));ok(f.wear('petal'));
  for(let i=43;i<=48;i++)ok(f.gardening(i,'deliver',0));
  no(f.purchase('petal'));assert.equal(f.diamonds(f.state),30);ok(f.purchase('breeze'));
  ok(f.load());assert.equal(f.diamonds(f.state),0);assert.equal(f.state.outfit,'petal');
});
test('修桥后可领养一次，回窝后仍保持',()=>{
 const {f}=fixture();ok(f.repair());
 assert.equal(f.petAction(0,'adopt','cat','<b>').ok,false);
 ok(f.petAction(0,'adopt','cat','橙子'));
 assert.equal(f.petAction(0,'adopt','dog','团团').ok,false);
 ok(f.petAction(1,'follow'));ok(f.load());
 assert.equal(f.state.pet.name,'橙子');assert.equal(f.state.pet.follow,false);
});
test('宠物连续点击和失败回滚，长期离线保留亲密度',()=>{
 const {f,advance,store}=fixture();ok(f.repair());ok(f.petAction(0,'adopt','dog','豆豆'));
 store.fail=true;assert.equal(f.petAction(1,'pat').ok,false);store.fail=false;
 ok(f.petAction(1,'pat'));assert.equal(f.petAction(1,'pat').ok,false);
 assert.equal(f.petAction(2,'pat').ok,false);advance(8640000000);ok(f.load());
 assert.equal(f.state.pet.love,1);ok(f.petAction(2,'pat'));
});
test('错过花集可重开，已齐的花跨日可领奖且只领一次',()=>{
 const {f,advance,store}=fixture();ok(f.repair());ok(f.gardening(0,'plan'));ok(f.gardening(1,'build'));
 for(let i=0;i<3;i++)ok(f.gardening(2+i,'sow',i,0));
 ok(f.flowers(0,'open'));advance(f.flowerTime);no(f.flowers(1,'give',0));
 ok(f.flowers(1,'open'));
 for(let i=0;i<3;i++){
   ok(f.gardening(f.state.garden.rev,'pick',i));ok(f.flowers(2+i,'give',0));no(f.flowers(2+i,'give',0));
 }
 advance(86400000);ok(f.load());const coins=f.state.coins;
 store.fail=true;no(f.flowers(5,'claim'));store.fail=false;
 ok(f.flowers(5,'claim'));no(f.flowers(6,'claim'));ok(f.load());
 assert.equal(f.state.coins,coins+15);assert.equal(f.diamonds(f.state),0);ok(f.flowers(6,'open'));
 assert.equal(f.state.flowerFair.won,1);
});
test('购衣报价区分首次交花、复购和旧档首奖',()=>{
  const {f}=fixture();ok(f.repair());
  assert.equal(f.bundlesNeeded(f.state,'petal'),1);
  assert.equal(f.bundlesNeeded(f.state,'gala'),4);
  const s={...f.state,garden:{delivered:8}};
  assert.equal(f.bundlesNeeded(s,'gala'),4);
  s.style={base:7,purchases:['petal']};
  assert.equal(f.bundlesNeeded(s,'petal'),0);
  assert.equal(f.bundlesNeeded(s,'breeze'),6);
  s.garden.delivered+=6;
  assert.equal(f.bundlesNeeded(s,'breeze'),0);
  assert.equal(f.bundlesNeeded(s,'gala'),3);
});

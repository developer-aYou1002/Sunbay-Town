// 用历史游戏的实际脚本生成旧档，验证主线在同一来源下只读迁移。
'use strict';
const {test}=require('node:test'), assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const target=require('./target.cjs');
const main='qingwan.farm.main';
const open=(storage,version='main')=>{
  const window={localStorage:{
    getItem:k=>storage.get(k)??null,
    setItem(k,v){if(storage.locked)throw Error('quota');storage.set(k,v);},
    removeItem:k=>storage.delete(k)
  }};
  const files=target.yard(version)?['paths','layout','craft','farm']:version>='0.3'?['craft','farm']:['farm'];
  const script=files.map(f=>fs.readFileSync(path.join(target.dir(version),f+'.js'),'utf8')).join('\n');
  vm.runInNewContext(script,{window,Date,performance});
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

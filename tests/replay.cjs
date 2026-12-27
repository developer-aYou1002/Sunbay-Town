const {test}=require('node:test'),assert=require('node:assert/strict');
const {factory}=require('../tools/phase1/factory.cjs');
const {createSession}=require('../tools/phase1/session.js');
const {sample}=require('./baseline.cjs');
const boot=factory(require('./target.cjs').dir('main'));
const epoch=1800000000000;
function seed(){
  const m=new Map(),api={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)};
  const f=boot({localStorage:api},Date,performance);
  f.load();assert.ok(f.start('boy').ok);
  return sample(f.state,'mature',epoch);
}
const steps=[[0,'harvest',[0]],[1,'plant',[0]],[10001,'harvest',[0]],
  [10002,'flour'],[10003,'flour'],[10004,'cancel',2],[16002,'resume'],[30000,'resume']]
  .map(([dt,type,value])=>({at:epoch+dt,type,value}));
test('080 收播收、双单、取消、跨时与重复结算可以无画面重放',()=>{
  const initial=seed(),events=[],s=createSession(boot,initial,new Map(),e=>events.push(e));
  for(const cmd of steps)s.dispatch(cmd);
  assert.deepEqual(events.map(e=>[e.inventory.wheat,e.inventory.flour,e.queue.length]),
    [[11,0,0],[11,0,0],[12,0,0],[10,0,1],[8,0,2],[10,0,1],[10,1,0],[10,1,0]]);
  const silent=createSession(boot,initial);
  s.record().forEach(silent.dispatch);
  assert.equal(JSON.stringify(s.read()),JSON.stringify(silent.read()));
  const twin=createSession(boot,initial);
  steps.slice(0,5).forEach(twin.dispatch);
  twin.dispatch(steps.at(-1));twin.dispatch(steps.at(-1));
  assert.equal(twin.read().inventory.flour,2);
  assert.equal(twin.read().inventory.wheat,8);
});
test('080 表现异常不重扣，录像与观察者均不能更改真实输入',()=>{
  const s=createSession(boot,seed(),new Map(),e=>{e.inventory.wheat=0;throw Error('画面丢失')});
  const cmd=structuredClone(steps[0]);
  assert.ok(s.dispatch(cmd).ok);
  cmd.value[0]=2;s.record()[0].value[0]=5;
  assert.equal(s.record()[0].value[0],0);
  assert.equal(s.warnings().length,1);
  assert.equal(s.read().inventory.wheat,11);
  assert.throws(()=>s.dispatch({...cmd,at:epoch-1}));
});
test('080 写入失败时不广播虚假收成，成功重试后只记一次',()=>{
  const disk=new Map(),events=[],s=createSession(boot,seed(),disk,e=>events.push(e));
  disk.set=()=>{throw Error('quota')};
  assert.equal(s.dispatch(steps[0]).ok,false);
  assert.equal(s.read().inventory.wheat,10);
  assert.equal(events.length,0);
  delete disk.set;
  assert.ok(s.dispatch(steps[0]).ok);
  assert.equal(s.record().length,1);
  assert.equal(events.length,1);
});

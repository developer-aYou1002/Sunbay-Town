const {chromium}=require('playwright-core');
const {trialMigration}=require('../tools/phase1/migrate.js'),{factory}=require('../tools/phase1/factory.cjs');
const assert=require('node:assert/strict'),target=require('./target.cjs'),{sample}=require('./baseline.cjs');
const port=process.env.SUNBAY_LAB_PORT;
function open(dir){
 const map=new Map(),store={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)};
 const farm=factory(dir)({localStorage:store},Date,performance);
 farm.load();assert.ok(farm.start('girl').ok);
 return farm;
}
(async()=>{
 const old=open(target.dir('0.5')),candidate=open(target.dir('main'));
 const samples={current:sample(candidate.state,'transit',1800000000000),manual:old.state,auto:sample(candidate.state,'mature',1800000000000)};
 let b;
 if(port){
  assert(/^\d+$/.test(port));const addr='http://127.0.0.1:'+port;
  assert.equal((await (await fetch(addr+'/json/version')).json())['Android-Package'],'com.developerayou1002.sunbaytown.lab');
  b=await chromium.connectOverCDP(addr,{noDefaults:true});
 }else b=await chromium.launch();
 try{
  const p=port?b.contexts()[0].pages()[0]:await b.newPage({offline:true});
  if(!port)await p.goto(require('node:url').pathToFileURL(target.entry('main')).href);
  else assert.equal(p.url(),'https://appassets.androidplatform.net/game/index.html');
  const slots=await p.evaluate(samples=>{
    const ledger=Farm.ledger(),names=[Farm.key,Farm.key+'.manual',Farm.key+'.auto'];
    const before=names.map(k=>localStorage.getItem(k));
    const result=Object.fromEntries(Object.entries(samples).map(([id,s])=>{
      const raw=JSON.stringify(s),preview=ledger.preview(raw);
      if(!preview.ok)throw Error(id);
      return [id,{raw,normalized:JSON.stringify(preview.data)}];
    }));
    if(JSON.stringify(before)!==JSON.stringify(names.map(k=>localStorage.getItem(k))))throw Error('原档被改写');
    return result;
  },samples);
  const source=Object.fromEntries(Object.entries(slots).map(([id,v])=>[id,v.raw]));
  const expected=Object.fromEntries(Object.entries(slots).map(([id,v])=>[id,v.normalized]));
  const disk=new Map([['candidate-v9','original']]),preview=candidate.ledger().preview;
  for(const breakAt of Object.keys(source)){
   assert.throws(()=>trialMigration(preview,source,disk,id=>{if(id===breakAt)throw Error('interrupt')}),/interrupt/);
   assert.equal(disk.get('candidate-v9'),'original');
  }
  assert.throws(()=>trialMigration(preview,{...source,auto:'{'},disk));
  assert.equal(disk.get('candidate-v9'),'original');
  assert.deepEqual(trialMigration(preview,source,disk),expected);
  assert.deepEqual(trialMigration(preview,expected,disk),expected);
  for(const raw of Object.values(JSON.parse(disk.get('candidate-v9')))){
   const f=factory(target.dir('main'))({localStorage:{getItem:k=>k===candidate.key?raw:null}},Date,performance);
   assert.equal(f.load().status,'ok');assert.deepEqual(JSON.parse(JSON.stringify(f.state)),JSON.parse(raw));
  }
  console.log(port?'WebView':'Chromium',Object.values(samples).map(s=>s.version),'PASS');
 }finally{await b.close()}
})();

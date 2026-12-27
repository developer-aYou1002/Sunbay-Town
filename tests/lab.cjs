const assert=require('node:assert/strict');
module.exports=async({p,tap,snap,state})=>{
 const before=await state();
 assert.equal(await p.evaluate(()=>localStorage.getItem(SunbayLab.key)),null);
 await tap('settings','openLab','labNew','run','manual','step');
 const read=()=>p.evaluate(()=>JSON.parse(localStorage.getItem(SunbayLab.key)));
 const a=await read();assert.equal(a.stock.sample,1);assert.equal(a.stock.part,6);
 await tap('run','step','step','history');await snap('lab-log');await tap('labReturn');
 const b=await read();assert.equal(b.stock.sample,3);assert.equal(b.log.length,6);
 await tap('step');assert.deepEqual((await read()).stock,b.stock);
 await tap('labExit');assert.deepEqual(await state(),before);
 const cases=await p.evaluate(()=>{
   const {change,create}=SunbayLab;
   return ['reserve','limit','target','capacity'].map(k=>{
     const l=create(Farm.state,0),d=l.devices.bench;
     if(k==='reserve')d.reserve=6;else if(k==='capacity')l.capacity=1;else d[k]=1;
     change(l,0,'bench','run');change(l,100000,'bench','syncLab');
     return [l.stock.sample,l.stock.part,l.log.length];
   });
 });
 for(const pair of cases)assert.deepEqual(pair,[1,6,2]);
 await tap('settings','openLab','lab-garden');
 assert.ok(await p.locator('#run').isDisabled());
 await tap('lab-field','plot','run','step','step','step');
 assert.equal((await read()).stock.wheat,3);await snap('lab-field');await tap('labExit');
 const flower=await p.evaluate(()=>{
   const {change,create}=SunbayLab;
   const s={...Farm.state,garden:{stage:2,gifts:1}},l=create(s,0);
   const d=l.devices.garden;
   change(l,0,'garden','variety');change(l,0,'garden','run');
   change(l,270000,'garden','syncLab');
   const f=l.devices.field;f.item='cosmos';
   change(l,270000,'field','run');
   return [d.count,l.stock.stem1,l.stock.coins,l.stock.gift,l.stock.packet,f.job,l.beds.field.length];
 });
 assert.deepEqual(flower,[3,3,before.coins-4,0,0,null,3]);
 const shared=await p.evaluate(()=>{
   const {change,create}=SunbayLab;
   const s={...Farm.state,workshops:{mill:[],coop:[]},order:{items:{wheat:1}}};
   const l=create(s,0);l.stock.wheat=3;
   change(l,0,'mill','run');change(l,0,'coop','run');
   change(l,30000,'coop','syncLab');
   const first=[l.stock.wheat,l.stock.flour,l.stock.egg];
   l.stock.wheat++;change(l,30000,'coop','syncLab');
   change(l,42000,'coop','syncLab');
   return [first,l.stock.wheat,l.stock.egg,l.stock.feed,l.log.length];
 });
 assert.deepEqual(shared,[[1,1,0],1,1,0,4]);
 const chain=await p.evaluate(()=>{
   const {create,change}=SunbayLab;
   const s={...Farm.state,workshops:{mill:[],coop:[],stove:[]},order:null};
   const l=create(s,0);l.stock.egg=1;
   for(const k of ['field','mill','stove'])change(l,0,k,'run');
   change(l,27000,'field','stopAll');
   const cooking=l.devices.stove.job;
   change(l,90000,'field','syncLab');
   return [!!cooking,l.stock.wheat,l.stock.flour,l.stock.egg,l.stock.pancake,Object.values(l.devices).some(d=>d.run)];
 });
 assert.deepEqual(chain,[true,1,0,0,1,false]);
 await tap('settings','openLab','boardLab','control-bench','run','boardLab','stopAll');await snap('lab-house');
 assert.ok(await p.locator('#stopAll').isDisabled());await tap('labExit');
 const audit=await p.evaluate(()=>{
   const {create,change}=SunbayLab,start=Date.UTC(2026,11,27,23,59,58),day=86400000;
   const l=create(Farm.state,start);
   const send=(t,k)=>change(l,start+t,'bench',k);
   send(0,'run');send(2000,'power');send(day*40,'syncLab');
   const outage=[l.stock.sample,l.stock.part,l.devices.bench.job.due-l.time];
   send(day*41,'power');send(-day,'syncLab');send(day*41+2999,'syncLab');
   const early=l.stock.sample;
   send(day*42,'syncLab');const copy=structuredClone(l);
   for(let i=0;i<5;i++)send(day*42,'syncLab');
   const manual=create(Farm.state,start);
   for(let i=0;i<3;i++)change(manual,start+i*5000,'bench','manual');
   change(manual,start+15000,'bench','syncLab');
   return [outage,early,JSON.stringify(copy)===JSON.stringify(l),JSON.stringify(l.stock)===JSON.stringify(manual.stock),
     l.log.filter(x=>x.serial).map(x=>x.serial),Object.values(l.stock).every(v=>v>=0)];
 });
 assert.deepEqual(audit,[[0,6,3000],0,true,true,[3,3,2,2,1,1],true]);
 await tap('settings','openLab','boardLab','power');
 const saved=await read();await p.evaluate(()=>window.quota=true);await tap('power');
 assert.deepEqual(await read(),saved);await p.evaluate(()=>window.quota=false);
 await tap('labExit','settings','openLab');assert.ok(await p.locator('#step').isDisabled());
 await snap('lab-off');await tap('power');assert.ok(await p.locator('#stopAll').isVisible());await tap('labExit');
 assert.deepEqual(await state(),before);
 assert.deepEqual(await state(),before);
};

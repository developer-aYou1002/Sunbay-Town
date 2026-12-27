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
 assert.deepEqual(await state(),before);
};

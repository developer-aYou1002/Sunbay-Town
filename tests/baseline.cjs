// Only use with disposable test contexts. Input is a freshly started farm.
function sample(fresh, kind, now) {
  const s=structuredClone(fresh);
  if(kind==='fresh') return s;
  if(!['mature','transit'].includes(kind)) throw Error('未知样本');
  Object.assign(s,{coins:200,completed:1,xp:10,level:2,baked:true,
    workshops:{mill:[],coop:[],stove:[]},unlocks:{orders:true,expansion:true},
    order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
  s.plots=Array.from({length:13},()=>({crop:'wheat',plantedAt:now-60000}));
  s.town.bridge=true;
  Object.assign(s.inventory,{wheat:10,feed:4,pancake:7,carrot:9,tomato:9});
  if(kind==='transit'){
    s.inventory.wheat-=4;
    s.workshops.mill=[{id:1,item:'flour',start:now},{id:2,item:'flour',start:now+6000}];
    s.nextJob=3;
  }
  return s;
}
module.exports={sample};

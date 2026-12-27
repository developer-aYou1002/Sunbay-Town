// Standalone trial. Inject the existing Farm factory, never a player's Storage.
function createSession(boot,initial,storage=new Map(),emit=()=>{}){
  const key='qingwan.farm.main';
  let now=0;
  class clock extends Date { static now(){return now} }
  const localStorage={
    getItem:k=>storage.get(k)??null,
    setItem:(k,v)=>storage.set(k,v),
    removeItem:k=>storage.delete(k)
  };
  if(initial && !storage.has(key))storage.set(key,JSON.stringify(initial));
  const farm=boot({localStorage},clock,clock);
  if(farm.load().status!=='ok')throw Error('样本无法读取');
  const history=[],warnings=[];
  function flour(){
    const result=farm.beginGame('flour');
    if(!result.ok)return result;
    for(let i=1;i<=12;i++)result.game.input('quarter',i%4);
    return result.game.claim();
  }
  const commands={
    plant:ids=>farm.plant(ids,'wheat'), harvest:ids=>farm.harvest(ids),
    flour, cancel:id=>farm.cancelJob(id), resume:()=>farm.settle()
  };
  function dispatch({at,type,value}){
    if(!Number.isSafeInteger(at)||at<now||!Object.hasOwn(commands,type))throw Error('无效输入');
    now=at;
    const result=commands[type](value);
    if(result.ok)history.push(structuredClone({at,type,value}));
    const event={at,type,ok:result.ok,produced:result.produced||[],inventory:farm.state.inventory,
      queue:farm.state.workshops.mill,coins:farm.state.coins};
    // A broken effect must never invite a second purchase or repeat a settlement.
    if(result.ok||event.produced.length){
      try{emit(structuredClone(event))}catch(error){warnings.push({at,type,message:String(error)})}
    }
    return event;
  }
  return {dispatch,read:()=>farm.state,record:()=>structuredClone(history),warnings:()=>structuredClone(warnings)};
}
if(typeof module!=='undefined')module.exports={createSession};

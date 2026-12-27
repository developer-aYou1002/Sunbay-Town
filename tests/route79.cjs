// Browser: node tests/route79.cjs. WebView: isolated .lab shell ONLY.
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const {sample}=require('./baseline.cjs');
const url=require('node:url').pathToFileURL(require('./target.cjs').entry('main')).href;
const port=process.env.SUNBAY_LAB_PORT;
async function route(p){
  p.setDefaultTimeout(20000);
  const wait=f=>p.waitForFunction(f,null,{timeout:30000});
  const tap=async id=>{
    const el=p.locator('#'+id);await el.waitFor();await el.scrollIntoViewIfNeeded();
    const r=await el.boundingBox();assert(r,id);await p.mouse.click(r.x+r.width/2,r.y+r.height/2);
  };
  const shot=async name=>console.log(name,await p.evaluate(()=>{
    const s=Farm.state;return [s.coins,s.xp,s.inventory.wheat,s.inventory.flour,s.workshops.mill?.length,s.order?.id];
  }));
  const point=async k=>p.evaluate(k=>{
    const {x,y}=typeof k==='string'?Qingwan.site(k):Qingwan.center(k);
    if(document.elementFromPoint(x,y)?.id!=='world')throw Error('未露出 '+k);
    return {x,y};
  },k);
  const drag=async ids=>{
    const [first,...rest]=await Promise.all(ids.map(point));
    await p.mouse.move(first.x,first.y);await p.mouse.down();
    for(const pt of rest)await p.mouse.move(pt.x,pt.y,{steps:5});
    await p.mouse.up();
  };
  const resume=async()=>{await p.reload();await tap('continueFarm');await wait(()=>!!window.Farm?.state)};
  if(port){
    assert.equal(p.url(),'https://appassets.androidplatform.net/game/index.html');
    await p.evaluate(()=>{for(const k of Object.keys(localStorage))if(k.startsWith('qingwan.farm.main'))localStorage.removeItem(k)});
    await p.reload();
  }else await p.goto(url);
  await tap('newFarm');await tap('boy');await tap('start');await wait(()=>!!Farm.state);
  const fresh=await p.evaluate(()=>Farm.state);
  await shot('new');
  await tap('seed-wheat');await drag([0,1,2]);await wait(()=>Farm.state.plots.every(Boolean));
  await wait(()=>Farm.state.plots.every(t=>t&&Date.now()-t.plantedAt>10100));
  await drag([2,1,0]);await wait(()=>Farm.state.inventory.wheat===3);
  await tap('order');await tap('deliver');await wait(()=>Farm.state.completed===1);
  await shot('first');assert.deepEqual(await p.evaluate(()=>[Farm.state.coins,Farm.state.xp]),[50,10]);
  const load=async kind=>{
    const s=sample(fresh,kind,await p.evaluate(()=>Date.now()));
    await p.evaluate(s=>localStorage.setItem(Farm.key,JSON.stringify(s)),s);await resume();
  };
  await load('mature');
  const top=await p.evaluate(()=>Farm.state.plots.map((_,i)=>({i,...Qingwan.center(i)}))
    .filter(({x,y})=>document.elementFromPoint(x,y)?.id==='world').sort((a,b)=>a.y-b.y)[0].i);
  await drag([top]);await wait(()=>Farm.state.inventory.wheat===11);
  const mill=await point('mill');await p.mouse.click(mill.x,mill.y);
  for(let n=1;n<=2;n++){
    await tap('make-flour');await tap('startGame');await wait(()=>!!document.querySelector('.next-turn'));
    for(let i=1;i<=12;i++)await tap('quarter-'+i%4);
    await tap('finishGame');await shot('mill'+n);
  }
  await tap('close');await resume();await wait(()=>Farm.state.inventory.flour===2);
  await tap('order');await p.locator('#deliver').waitFor();await shot('back');
  assert.equal(await p.evaluate(()=>Farm.state.inventory.wheat),7);
  await tap('close');
  await load('transit');await shot('transit');await wait(()=>Farm.state.inventory.flour===2);
  await resume();await shot('settled');
  assert.deepEqual(await p.evaluate(()=>[Farm.state.inventory.wheat,Farm.state.inventory.flour,Farm.state.workshops.mill.length]),[6,2,0]);
  console.log('perf',await p.evaluate(async()=>{
    const dt=[];let prev;
    while(dt.length<60){const t=await new Promise(requestAnimationFrame);if(prev)dt.push(t-prev);prev=t}
    return [performance.getEntriesByType('navigation')[0].loadEventEnd,dt.sort((a,b)=>a-b)[56],performance.memory?.usedJSHeapSize];
  }));
}
(async()=>{
  let b;
  if(port){
    assert(/^\d+$/.test(port));
    const addr='http://127.0.0.1:'+port;
    assert.equal((await (await fetch(addr+'/json/version')).json())['Android-Package'],'com.developerayou1002.sunbaytown.lab');
    b=await chromium.connectOverCDP(addr,{noDefaults:true});
  }else b=await chromium.launch();
  try{await route(port?b.contexts()[0].pages()[0]:await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true}))}
  finally{await b.close()}
})();

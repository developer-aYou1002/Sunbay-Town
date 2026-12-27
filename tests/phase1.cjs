// node tests/phase1.cjs path/to/scene.html [--nodes]
const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
const url=require('node:url').pathToFileURL(process.argv[2]).href;
(async()=>{
 const b=await chromium.launch();
 try{
 for(const nodes of process.argv.includes('--nodes')?[false,true]:[false]){
  const p=await b.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(url);
  const tap=async(...ids)=>{for(const id of ids)await p.locator('#'+id).tap()};
  if(nodes)await tap('mode');
  assert.equal(await p.evaluate(()=>candidate),nodes);
  await p.mouse.move(415,180);await p.mouse.down();await p.mouse.move(480,195,{steps:5});await p.mouse.up();
  await tap('more');
  const m=await p.evaluate(()=>matrix());
  assert.ok(m[0]>1&&m[4]>450);
  await tap('home');await p.touchscreen.tap(420,180);
  await p.waitForFunction(()=>document.querySelector('#label').textContent.includes('2 小麦'));
  await tap('make','make');
  assert.equal(await p.evaluate(()=>trial.read().workshops.mill.length),2);
  await p.reload();if(nodes)await tap('mode');
  await tap('away','away');
  assert.deepEqual(await p.evaluate(()=>[trial.read().inventory.wheat,trial.read().inventory.flour,trial.read().workshops.mill.length]),[6,2,0]);
  assert.deepEqual(errors,[]);await p.close();console.log(nodes?'nodes':'canvas','PASS',m);
 }
 }finally{await b.close()}
})();

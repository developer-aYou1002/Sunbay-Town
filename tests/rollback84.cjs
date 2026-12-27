const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
(async()=>{
 const b=await chromium.launch();
 try{
  const p=await b.newPage({offline:true,viewport:{width:844,height:390}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(require('node:url').pathToFileURL(process.argv[2]).href);
  await p.click('#mode');await p.click('#make');await p.click('#make');
  assert.ok(await p.evaluate(()=>candidate));
  await p.evaluate(()=>{graph.set=()=>{throw Error('模拟节点绘制失败')}});
  await p.waitForTimeout(250);
  assert.deepEqual(errors,[]);
  assert.equal(await p.evaluate(()=>candidate),false);
  await p.click('#away');await p.reload();await p.click('#away');
  assert.deepEqual(await p.evaluate(()=>[trial.read().inventory.wheat,trial.read().inventory.flour]),[6,2]);
  await p.evaluate(()=>{const log=JSON.parse(sessionStorage.getItem(slot));log.inputs.push({at:0,type:'bad'});sessionStorage.setItem(slot,JSON.stringify(log))});
  await p.reload();
  assert.equal(await p.evaluate(()=>trial.read().inventory.wheat),10);
  assert.ok(await p.evaluate(()=>sessionStorage.getItem(slot+'.damaged')));
  assert.deepEqual(errors,[]);console.log('rollback PASS');
 }finally{await b.close()}
})();

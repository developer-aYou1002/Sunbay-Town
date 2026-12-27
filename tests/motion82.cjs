const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
(async()=>{
 const browser=await chromium.launch();
 try{
  const p=await browser.newPage({reducedMotion:'reduce',offline:true,viewport:{width:667,height:375}});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.goto(require('url').pathToFileURL(process.argv[2]).href);
  await p.waitForFunction(()=>ready&&!raf);
  const pose=()=>p.evaluate(()=>[angle,frame,suit,raf,document.body.scrollHeight<=innerHeight]);
  assert.deepEqual(await pose(),[0,12,'bay',0,true]);
  await p.click('#bend');await p.click('#swap');await p.waitForFunction(()=>!raf);
  assert.deepEqual(await pose(),[0,6,'daily',0,true]);
  await p.click('#reduce');await p.waitForFunction(()=>angle>.1);
  await p.click('#turn');await p.click('#reduce');await p.waitForFunction(()=>!raf);
  const frozen=await pose();await p.waitForTimeout(350);assert.deepEqual(await pose(),frozen);
  assert.deepEqual(errors,[]);console.log('PASS',frozen);
 }finally{await browser.close()}
})();

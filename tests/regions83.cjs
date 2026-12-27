const assert=require('node:assert/strict'),{chromium}=require('playwright-core');
(async()=>{
 const b=await chromium.launch();
 try{
  for(const id of ['yard','market']){
   const p=await b.newPage({offline:true,viewport:{width:667,height:375}});
   await p.goto(require('node:url').pathToFileURL(process.argv[2]).href+'#'+id);
   await p.waitForFunction(k=>active===k,id);
   assert.equal(await p.evaluate(()=>cache.has('square')),false);
   await p.click('#miss');await p.waitForSelector('#retry');
   assert.equal(await p.evaluate(()=>active),id);await p.click('#retry');
   await p.waitForFunction(k=>active!==k,id);
   await p.click('#detail');await p.waitForFunction(()=>active==='detail');
   await p.evaluate(()=>Promise.all([enter('market',true),enter('yard')]));
   assert.deepEqual(await p.evaluate(()=>[active,document.querySelector('#retry').hidden]),['yard',true]);
   console.log(id,'PASS');await p.close();
  }
 }finally{await b.close()}
})();

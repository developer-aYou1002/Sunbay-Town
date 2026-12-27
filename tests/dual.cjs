// WORK-046 只模拟 Android 对页面发出的消息，不替代模拟器的系统选档与签名覆盖测试。
'use strict';
const {entry}=require('./target.cjs');
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const [engine='chromium',out]=process.argv.slice(2);
fs.mkdirSync(out,{recursive:true});
(async()=>{
  const browser=await require('playwright-core')[engine].launch();
  const page=await browser.newPage({viewport:{width:640,height:360},hasTouch:true,isMobile:true});
  const origin='https://appassets.androidplatform.net',url=origin+'/game/index.html';
  const report={engine,version:browser.version(),mockAndroid:true,external:[],errors:[],pass:false};
  page.on('pageerror',e=>report.errors.push(e.message));
  page.setDefaultTimeout(12000);
  const tap=async(...ids)=>{for(const id of ids)await page.locator('#'+id).tap();};
  const back=()=>page.evaluate(()=>window.sunbayBack());
  const disk=()=>page.evaluate(()=>({...localStorage}));
  const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
  let missing=true;
  try{
    await page.route('**/*',async route=>{
      const {origin:host,pathname}=new URL(route.request().url());
      if(host!==origin||!/^\/game\/(assets\/)?[\w-]+\.\w+$/.test(pathname)){
        report.external.push(pathname);return route.abort();
      }
      if(missing&&pathname.endsWith('/river.png'))return route.fulfill({status:404,body:''});
      return route.fulfill({path:path.join(path.dirname(entry('main')),pathname.slice(6))});
    });
    await page.addInitScript(()=>{
      // 低内存环境可能拒绝预解码，已加载的 PNG 仍可按需绘制。
      Image.prototype.decode=()=>Promise.reject(new DOMException('decode','EncodingError'));
      window.addEventListener('load',()=>{
        const {port1,port2}=new MessageChannel();
        window.sendReply=reply=>port1.postMessage(JSON.stringify(reply));
        port1.onmessage=e=>{
          const request=JSON.parse(e.data);
          if(request.action==='export'){window.output=request;sendReply({saved:true});}
          else sendReply(window.reply);
        };
        window.dispatchEvent(new MessageEvent('message',{data:'sunbay-files',ports:[port2]}));
      });
    });
    await page.goto(url);
    await page.locator('#retryLoad').waitFor();
    assert.deepEqual(await disk(),{});
    missing=false;await tap('retryLoad');
    await page.locator('#titleMenu').waitFor();
    assert.deepEqual(await disk(),{});
    assert.equal(await back(),false);
    await tap('newFarm');await back();await tap('newFarm','girl','start','settings','saves','pin','acceptFile');
    await tap('export-current');
    await page.waitForFunction(()=>window.output);
    const before=await disk(),raw=before['qingwan.farm.main'];
    assert.equal((await page.evaluate(()=>window.output)).text,raw);
    for(const reply of [{cancel:true},{error:'文件读取失败'},{text:'{bad'}]){
      await page.evaluate(r=>window.reply=r,reply);
      await tap('importFile');
      const expected=reply.cancel?'已取消导入':reply.error||'无法导入';
      await page.waitForFunction(t=>document.querySelector('#toast').textContent.includes(t),expected);
      assert.deepEqual(await disk(),before);
    }
    await back();await tap('resume');
    const pos=await page.evaluate(()=>Qingwan.center(0));
    await page.touchscreen.tap(pos.x,pos.y);
    await tap('settings','saves');
    const planted=await disk();
    assert.notDeepEqual(planted,before);
    await page.evaluate(text=>window.reply={text},raw);await tap('importFile');
    await page.locator('#acceptFile').waitFor();
    const diff=await page.locator('#content').innerText();
    assert.match(diff,/田里 0 格/);assert.match(diff,/田里 1 格/);
    await shot('compare');
    await back();assert.deepEqual(await disk(),planted);
    await tap('importFile','acceptFile');
    const saved=await disk();
    assert.equal(saved['qingwan.farm.main.auto'],planted['qingwan.farm.main']);
    assert.equal(saved['qingwan.farm.main.manual'],raw);
    assert.equal(saved['qingwan.farm.main'],raw);
    assert.equal(await back(),false);
    await page.reload();await tap('continueFarm','settings','saves');
    assert.deepEqual(await disk(),saved);await shot('resumed');
    assert.deepEqual(report.external,[]);assert.deepEqual(report.errors,[]);
    report.pass=true;
  } finally {
    fs.writeFileSync(path.join(out,'dual.json'),JSON.stringify(report,null,2));
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});

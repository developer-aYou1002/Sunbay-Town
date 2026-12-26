// 通过已绘制的画面决定落篮位置和出手时机。所有关卡都通过浏览器触屏操作。
'use strict';
const assert=require('node:assert/strict');
async function watchDrops(ctx){
  await ctx.addInitScript(()=>{
    const draw=CanvasRenderingContext2D.prototype.drawImage;
    CanvasRenderingContext2D.prototype.drawImage=function(img,...args){
      if(this.canvas.id==='catch'){
        const name=img.src?.split('/').pop();
        if(name==='henhouse.png')window.dropsOnScreen=[];
        if(name==='workshops.png'||(name==='tools.png'&&args[0]===741)){
          const {e,f}=this.getTransform();
          window.dropsOnScreen.push({x:e/2,y:f/2,bomb:name==='tools.png'});
        }
      }
      return draw.call(this,img,...args);
    };
  });
}

async function craft(page,item,snap=async()=>{}){
  const tap=id=>page.locator('#'+id).tap();
  await tap('make-'+item);
  const start=Date.now();
  await tap('startGame');
  let result;
  if(item==='feed'){
    for(const b of await page.locator('[aria-label="金色麦穗"]').all())await b.tap();
  }else if(item==='flour'){
    for(let i=1;i<=12;i++)await tap('quarter-'+i%4);
  }else if(item==='pancake'){
    // 主线实时经营以普通成功作比较。先故意失手一次，仍须按顺序完成三步。
    if((await page.locator('#score').textContent()).includes('正中')){
      await tap('hitHeat');
      await page.waitForTimeout(500);
    }
    // 指针在触控事件送达前仍会移动。读取实际进度，失手后继续本步。
    // 三次失手即按关卡失败处理，不重开、不修改时钟或库存。
    for(let taps=0;taps<5;taps++){
      const stage=await page.waitForFunction(()=>{
        if(document.querySelector('#finishGame'))return 'done';
        if(document.querySelector('#retryGame'))return 'failed';
        const zone=document.querySelector('#heat i'),needle=document.querySelector('#heat b');
        if(!zone||!needle)return false;
        const x=(parseFloat(needle.style.left)-parseFloat(zone.style.left))/parseFloat(zone.style.width);
        return x>.29&&x<.71 && document.querySelector('#hitHeat').textContent;
      });
      const step=await stage.jsonValue();
      if(step==='done')break;
      assert.notEqual(step,'failed','控火累计失手三次');
      const rect=await page.locator('#hitHeat').boundingBox();
      await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
      if(step==='翻面')await snap('09-cook');
      await page.waitForTimeout(510);
    }
    assert.ok(await page.locator('#finishGame').isVisible(),'三步控火必须全部完成');
  }else{
    const cv=page.locator('#catch');await cv.waitFor();
    const rect=await cv.boundingBox();
    let last=0,saved=false;
    while(await cv.count()){
      const elapsed=Date.now()-start;
      assert.ok(elapsed<36000,'接蛋计时未结束');
      const d=await page.evaluate(()=>window.dropsOnScreen?.find(d=>d.y>210&&d.y<330));
      if(d){
        const x=d.bomb?(d.x>500?126:874):d.x;
        if(last!==x){
          await page.touchscreen.tap(rect.x+rect.width*x/1000,rect.y+rect.height*.86);
          last=x;
        }
        if(elapsed>3000&&!saved){await snap('06-catch');saved=true;}
      }
      await page.waitForTimeout(40);
    }
    result={ms:Date.now()-start,text:await page.locator('#content').innerText()};
    assert.ok(result.ms>=30000);assert.match(result.text,/鸡蛋 × 3/);
    await snap('07-eggs');
  }
  await tap('finishGame');
  return result;
}
module.exports={watchDrops,craft};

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
    for(let i=0;i<3;i++){
      await page.waitForFunction(step=>{
        const zone=document.querySelector('#heat i'),needle=document.querySelector('#heat b');
        if(!zone||!needle||!document.querySelector('#score').textContent.includes(step+' / 3'))return false;
        const x=(parseFloat(needle.style.left)-parseFloat(zone.style.left))/parseFloat(zone.style.width);
        return x>.29&&x<.71;
      },i);
      await tap('hitHeat');
      if(i===1)await snap('09-cook');
      if(i!==2)await page.waitForTimeout(500);
    }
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

// 小游戏只持有本轮输入和前台经过的时间。产出由农场根据真实的过关结果结算。
(() => {
  'use strict';
  const clamp=(x,lo,hi)=>Math.min(hi,Math.max(lo,x));
  const lanes=[126,314,500,686,874];
  const tau=2*Math.PI;
  function round(item,k={},qty=1,practice=false){
    const breed=k.growth===2?k.breed:'';
    const special=k.coopLevel===2, timed=item==='feed'&&qty>1;
    let combo=0,best=0,precise=0,shield=breed==='snow';
    const eggs=()=>score>=12?3:score>=7?2:score>=3?1:0;
    let elapsed=0, last=performance.now(), paused=false, done=false, reward=0;
    let score=0, caught=0, bombs=0, basket=500, moved=false, miss=0, step=0;
    let effect=null, angle=0, lastAngle=null, lastHit=-1000;
    const grain=Array.from({length:9},(_,i)=>i<5?'wheat':i===5?'pebble':'shoot');
    for(let i=8;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [grain[i],grain[j]]=[grain[j],grain[i]];
    }
    // 下沉两次。窗口开始前是试探，第一次成功后有一段防连点时间。
    const fishing=item==='fish', windowMs=1450;
    let bite=fishing?1700+Math.random()*1000:0;
    const drops=[];
    if(item==='egg'){
      // 每个落物有唯一的过篮时刻。即使帧间隔变长，也只在这个时刻判定一次。
      let lane=-1;
      for(let i=0,at=400;at<28300;i++,at+=940-i*6){
        lane=(lane+1+Math.floor(Math.random()*4))%5;
        const bomb=i%4===2 || (i>18 && i%7===0 && i%4===0);
        const gold=!bomb && (i===13||i===21||i===29||(special && i%5===0));
        drops.push({x:lanes[lane],bomb,gold,at,land:at+1500-i*11,checked:false});
      }
    }
    function end(qty){
      done=true;reward=qty;
    }
    const target=()=>[.38,.68,.47][step]??.5;
    const radius=()=>[.17,.145,.12][step]??.12;
    const pointer=()=>1-Math.abs((elapsed/(1500-step*140))%2-1);
    function tick(){
      if(done||paused)return;
      const now=performance.now();
      elapsed+=Math.max(0,now-last);last=now;
      if(timed && elapsed>=12000)end(0);
      if(fishing && elapsed>=bite+windowMs){
        effect={at:elapsed,late:true};
        end(0);
      }
      if(item!=='egg')return;
      elapsed=Math.min((practice?10000:30000),elapsed);
      for(const d of drops){
        if(d.checked||d.land>elapsed)continue;
        d.checked=true;
        if(!moved||Math.abs(d.x-basket)>78){
          if(!d.bomb)combo=0;
          continue;
        }
        d.caught=true;
        const points=d.bomb?(shield?0:-2):d.gold?(breed==='amber'?3:2):1;
        if(d.bomb){bombs++;if(!shield)combo=0;shield=false;}
        else{caught++;combo++;best=Math.max(best,combo);}
        score=Math.max(0,score+points);
        effect={at:d.land,x:d.x,bomb:d.bomb,points};
      }
      if(elapsed>=(practice?10000:30000))end(eggs());
    }
    function input(kind,n){
      tick();
      if(done||paused)return;
      if(item==='egg' && kind==='move' && Number.isFinite(n)){
        const x=clamp(n,90,910);
        moved=true; // 在初始位置按住也算操作，完全无输入仍不得分。
        basket=x;
      }
      if(item==='feed' && kind==='pick' && Number.isInteger(n) && n>=0 && n<9 && grain[n]){
        const good=grain[n]==='wheat';
        grain[n]=null;
        if(good)step++;else miss++;
        effect={at:elapsed,good,index:n};
        if(step===5||miss===2)end(step===5?1:0);
      }
      if(item==='flour'){
        if(kind==='release')lastAngle=null;
        if(kind==='turn' && Number.isFinite(n)){
          if(lastAngle!==null){
            // 用最短角差越过 ±π。逆转抵消进度，往返抖动不会累计成整圈。
            const delta=Math.atan2(Math.sin(n-lastAngle),Math.cos(n-lastAngle));
            if(Math.abs(delta)<=1.9)angle=Math.max(0,angle+delta);
          }
          lastAngle=n;
        }
        if(kind==='quarter' && n===(Math.floor(angle*4/tau+1e-6)+1)%4){
          angle=(Math.floor(angle*4/tau+1e-6)+1)*tau/4;
          lastAngle=null;
        }
        if(angle>=3*tau-1e-6)end(1);
      }
      if(fishing && kind==='reel' && elapsed-lastHit>=480){
        lastHit=elapsed;
        const good=elapsed>=bite;
        effect={at:elapsed,good};
        if(!good)end(0);
        else if(++step===2)end(1);
        else bite=elapsed+1450+Math.random()*1000;
      }
      if(item==='pancake' && kind==='heat' && elapsed-lastHit>=480){
        lastHit=elapsed;
        const good=Math.abs(pointer()-target())<=radius();
        effect={at:elapsed,good};
        if(good){if(Math.abs(pointer()-target())<=radius()*.55)precise++;step++;}else miss++;
        if(step===3||miss===3)end(step===3?1:0);
      }
    }
    function read(){
      tick();
      const falling=[];
      if(item==='egg')for(const d of drops){
        const f=(elapsed-d.at)/(d.land-d.at);
        if(!d.caught&&f>=0&&f<1.25)falling.push({x:d.x,y:102+238*(.36*f+.64*f*f),bomb:d.bomb,gold:d.gold});
      }
      const warning=item==='egg'?drops.find(d=>d.bomb && d.at>elapsed && d.at<=elapsed+550)?.x:null;
      const grade=miss===0 && precise===3?2:miss===0?1:0;
      if(fishing)return {elapsed,paused,done,reward,step,effect:effect&&{...effect},
        biteIn:bite-elapsed, remaining:clamp((bite+windowMs-elapsed)/windowMs,0,1)};
      return {elapsed,paused,done,reward,step,miss,precise,angle,basket,score,caught,bombs,falling,
        grade,warning,combo,best,shield,earned:eggs(),hearts:1+Number(best>=6)+Number(score>=20),timed,
        grain:grain.slice(),target:target(),radius:radius(),pointer:pointer(),effect:effect&&{...effect}};
    }
    function pause(value){
      tick();paused=!!value;last=performance.now();lastAngle=null;
    }
    return Object.freeze({read,input,pause});
  }
  window.SunbayRound=round;
})();

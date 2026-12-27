'use strict';
window.SunbayPets=(()=>{
  const names={cat:'橘猫',dog:'小狗'};
  // 以四爪下沿为锚点，窝垫、尾巴和表情分别绘制。
  function draw(c,pet,x,y,scale,t=0,walk=false,rest=false,wave=false,play=0,nap=false){
    const cat=pet.kind==='cat',cream='#fff3d6',fur=cat?'#ffac48':'#c88b5c',dark=cat?'#d16a26':'#80422e',ink='#643621';
    c.save();c.translate(x,y);c.scale(scale,Math.abs(scale));
    const oval=(x,y,a,b,col,line=0,r=0)=>{
      c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fillStyle=col;c.fill();
      if(line){c.strokeStyle=ink;c.lineWidth=line;c.stroke()}
    };
    const stroke=(d,col,w)=>{c.lineCap='round';c.lineWidth=w;c.strokeStyle=col;c.stroke(new Path2D(d))};
    const shape=(d,col)=>{const path=new Path2D(d);c.fillStyle=col;c.fill(path);c.strokeStyle=ink;c.lineWidth=2.6;c.stroke(path)};
    oval(0,1,56,10,'#72371840');
    if(rest){
      oval(0,-5,69,23,'#bc6b47',3);oval(0,-11,68,20,pet.love>=8?'#87cfc1':'#fac77b',3);
      oval(0,-10,56,13,'#87422b44');c.translate(0,-10);
    }
    if(play){
      const u=48+11*play,v=-12-14*play;
      oval(u,0,11,3,'#79442144');oval(u,v,11,11,'#fe8552',2);
      oval(u-3,v-4,4,3,cream);oval(u+5,v+3,3,3,'#ffe370');
      c.translate(3*play,-5*play);
    }
    if(nap){c.translate(0,-5);c.scale(1.04,.81)}
    const bounce=Math.sin(t/100);
    c.save();c.translate(-26,-27);c.rotate(.25*Math.sin(t/180));
    const tail=cat?'M0 8Q-32 12 -32 -13Q-32 -28 -40 -28':'M0 4Q-31 1 -23 -21Q-14 -31 -11 -22';
    stroke(tail,ink,17);stroke(tail,fur,12);oval(cat?-40:-12,cat?-28:-22,6,7,cream);c.restore();
    for(const i of [-1,1])oval(i*18,-7+(walk?5*i*bounce:0),12,9,cream,2.8);
    c.translate(0,walk?Math.abs(bounce)*-5:Math.sin(t/400)*1.2);
    oval(0,-25,32,24,fur,3);oval(6,-24,19,17,cream);
    c.translate(3,-60);
    if(cat){
      shape('M-39 0 Q-47 -53 -32 -43 L-7 -22 M38 0 Q46 -53 31 -43 L6 -22',fur);
      for(const i of [-1,1])oval(i*32,-25,6,12,'#f38c72',0,i*.33);
    }
    const grad=c.createLinearGradient(0,-33,0,28);grad.addColorStop(0,fur);grad.addColorStop(1,'#ffdda0');
    oval(0,1,44,34,grad,3);
    if(cat){
      for(const i of [-1,0,1])oval(i*11,-24,3.5,8,dark,0,-i*.25);
      for(const i of [-1,1])for(let j=0;j<2;j++)oval(i*38,j*8,5,2.5,dark,0,i*.22);
    }else{
      oval(0,-5,10,26,cream);
      for(const i of [-1,1])oval(i*41,-6,13,26,dark,3,-i*.32);
    }
    oval(1,17,24,13,cream);
    for(const i of [-1,1]){
      const a=17*i;
      oval(i*27,12,7,4,'#f59077');
      if(rest||nap||t%4200>4000)stroke('M'+(a-6)+' 4q6 -7 12 0',ink,3);
      else {oval(a,3,6.1,8,'#43281c');oval(a-2,0,2.5,2.8,'white')}
    }
    oval(1,12,5,3.8,cat?'#c5574b':'#482b23');
    stroke('M-8 18Q-4 22 1 16Q6 22 10 18',ink,2.4);
    if(wave){
      c.save();c.translate(24,42);c.rotate(.57+Math.sin(t/85)*.32);
      oval(0,-14,10,22,fur,2);oval(0,-32,13,13,cream,2);oval(0,-30,6,5,'#f39b89');
      for(let i=-1;i<=1;i++)oval(i*6,-37+Math.abs(i)*2,2.3,2.6,'#f39b89');
      c.restore();
    }
    if(pet.love>=5)for(let k=-2;k<=2;k++){
      const a=k*14,b=-31+k*k*2;
      oval(a,b,8,7,k%2?'#ff8398':'#fff0c2',1);oval(a,b,3,3,'#f8bf32');
    }
    c.restore();
  }
  // 每个地图的行走实例各自记录脚印，换地图或重建道路时就近落脚。
  let call=0;
  function companion(paths,reduced){
    let trail=[],side=1,since,heard=call;
    const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
    function beside(p,target){
      const away=target&&target.x>p.x?-1:1;
      for(const dx of [108*away,-108*away,79*away,-79*away,0])for(const dy of [14,65,-63]){

        const q={x:p.x+dx,y:p.y+dy};
        if(target&&dist(q,target)<108)continue;
        if(paths.walkable(q)&&paths.clear(p,q))return q;
      }
      return target?beside(p):paths.stand(p);
    }
    return (c,pet,p,t,moving,target,cheer,far)=>{
      if(!pet?.follow){trail=[];since=undefined;return}
      if(heard!==call){heard=call;trail=[];since=undefined}
      const last=trail[trail.length-1];
      if(!last||dist(last,p)>130||!paths.clear(last,p))trail=[beside(p),p];
      else if(dist(last,p)>4)trail.push(p);
      while(trail.length>1&&dist(trail[1],p)>90)trail.shift();
      if(trail.length>42||dist(trail[0],p)<55)trail=[beside(p),p];
      // 侧让时也走可通行地面，绝不截获点击。
      if(target&&dist(trail[0],target)<108)trail=[beside(p,target),p];
      const q=trail[0];
      if(Math.abs(q.x-p.x)>15)side=q.x>p.x?-1:1;
      const clock=reduced?0:far?Math.floor(t/160)*160:t;
      if(since===undefined||moving||target||cheer)since=clock;
      const age=Math.max(0,clock-since)%16000;
      const play=age>2100&&age<6100&&dist(q,p)>92?(.18+.82*Math.sin(Math.PI*(age-2100)/800)**2):0;
      draw(c,pet,q.x,q.y,side*.81,clock,moving&&!reduced,false,cheer&&!reduced,play,age>8700);
    };
  }
  function ui({farm,act,on,modal,close,toast,success}){
    const $=id=>document.getElementById(id);
    function picture(id,p,bed=false){
      const canvas=$(id);canvas.width=320;canvas.height=236;
      draw(canvas.getContext('2d'),p,165,210,1.75,200,false,bed);
    }
    function room(kind='cat'){
      const s=farm.state,p=s.pet;
      if(!s.town.bridge)return;
      if(!p){
        modal('晴湾领养小屋','<div class="petPick">'+Object.entries(names).map(([id,label])=>
          '<button id="choose-'+id+'" aria-pressed="'+(id===kind)+'"><canvas id="look-'+id+'"></canvas>'+label+'</button>').join('')+
          '</div><input id="petName" aria-label="宠物名字" maxlength="16" placeholder="取个名字（1 至 8 个字）">'+
          '<p class="note">免费领养一只，确定后将一直陪伴你。</p><div class="actions">'+act('petLater','稍后再来','sub')+act('adoptPet','领养'+names[kind])+'</div>');
        for(const id in names){
          picture('look-'+id,{kind:id});
          on('choose-'+id,()=>{const name=$('petName').value;room(id);$('petName').value=name});
        }
        on('petLater',close);
        on('adoptPet',()=>{if(success(farm.petAction(0,'adopt',kind,$('petName').value.trim())))room()});
      }else{
        modal(p.name+' · '+names[p.kind],'<canvas id="myPet"></canvas><p class="note">'+(p.follow?'跟随中':'窝里休息')+' · 亲密 '+p.love+' · '+
          (p.love>=3?'点宠物招手 · ':'亲密 3 可招手 · ')+(p.love>=8?'花环与薄荷窝垫':p.love>=5?'亲密 8 得窝垫':'亲密 5 得花环')+'</p>'+
          '<div class="actions">'+act('pat','抚摸 +1 · 15秒')+act('feed','投喂 +2 · 30秒 · 小麦 '+s.inventory.wheat+'/1')+'</div>'+
          '<div class="actions">'+act('petDone','返回','sub')+(p.follow?act('recallPet','叫到身边','sub'):'')+act('petFollow',p.follow?'回窝':'召回同行')+'</div>');
        picture('myPet',p,!p.follow);
        if(p.love>=3){
          const canvas=$('myPet');
          const greet=()=>{
            const start=performance.now(),still=matchMedia('(prefers-reduced-motion: reduce)').matches;
            function frame(t){
              if(!canvas.isConnected)return;
              const ctx=canvas.getContext('2d');
              ctx.clearRect(0,0,320,236);
              draw(ctx,p,165,210,1.75,still?0:t,false,false,true);
              if(!still&&t-start<1100)requestAnimationFrame(frame);
              else setTimeout(()=>{if(canvas.isConnected)picture('myPet',p,!p.follow)},still?1100:120);
            }
            requestAnimationFrame(frame);toast(p.name+' 向你挥了挥爪子！');
          };
          canvas.setAttribute('role','button');canvas.tabIndex=0;canvas.setAttribute('aria-label','向宠物招手');
          on('myPet',greet);
          canvas.onkeydown=e=>{if(e.key==='Enter'||e.key===' ')greet()};
        }
        if(p.follow)on('recallPet',()=>{call++;close();toast(p.name+' 来啦！')});
        on('petFollow',()=>{
          if(!success(farm.petAction(p.rev,'follow')))return;
          call++;room();toast(p.name+(p.follow?' 回窝休息了':' 开始跟随'));
        });
        for(const id of ['pat','feed'])on(id,()=>{
          if(success(farm.petAction(p.rev,id))){
            room();toast(p.name+(id==='pat'?' 蹭了蹭你，亲密 +1':' 吃饱啦，亲密 +2'));
          }
        });
        on('petDone',close);
      }
      $('panel').classList.add('petRoom','wide');
    }
    on('pets',()=>room());
    return {room};
  }
  return {draw,ui,companion};
})();

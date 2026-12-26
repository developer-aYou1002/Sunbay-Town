// 动作只读农场。较新的指令从当前脚下改道，不累积逐格动画或延迟交易。
(() => {
  'use strict';
  // 每行四格。逐帧校准脚下支点，使发顶或帽冠在同一轮步态中保持稳定。
  const anchors={
    boy:[[206,468],[177,468],[177,468],[155,469],[180,476],[148,479],[122,475],[157,478]],
    girl:[[198,454],[178,456],[164,456],[164,456],[148,460],[157,460],[138,450],[166,458]]
  };
  const rearAnchors={
    boy:[[194,477],[194,477],[194,477],[194,477]],
    girl:[[189,478],[189,478],[189,478],[189,478]]
  };
  const turnAnchors={
    boy:[[193,479],[194,480],[194,480],[193,479],[197,484],[191,484],[179,484],[174,484]],
    girl:[[189,471],[182,470],[179,470],[180,470],[187,476],[191,474],[175,475],[159,474]]
  };
  const walk=[1,2,3,2];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  // 转身沿最短方向走过正面、侧面或背面。0 正对镜头，±2 斜前，±6 斜后，7 正背。
  const turnFrames=[0,1,1,2,3,4,4,5];
  const wrap=n=>((n+20)%14)-6;
  const turnMs=46;
  function farmer(hero,image,turnImage,paths,home,reduced,backImage){
    let pos=home,route=[],target=null,task='',facing=1,away=false,phase='idle';
    let last=performance.now(),arrived=last,steps=0,speed=0;
    let heading=2,aim=2,turnAt=0,working=false,rise=null;
    function look(t,side,back){
      facing=side;away=back;
      const next=side*(back?6:2);
      if(next===aim)return;
      // 连续改道从当前已画出的姿势继续，避免来回重置。
      if(heading===aim)turnAt=t;
      aim=next;
      if(reduced)heading=aim;
    }
    function orient(t){
      if(route.length){
        const dx=route[0].x-pos.x,dy=route[0].y-pos.y;
        const side=Math.abs(dx)>.06*Math.hypot(dx,dy)?Math.sign(dx):facing;
        look(t,side,dy<-.24*Math.abs(dx));
      }else if(task)look(t,target.x>=pos.x?1:-1,false);
      else if(target===home)look(t,1,false);
    }
    function go(destination,action=''){
      const path=action?paths.approach(pos,destination):paths.path(pos,destination);
      if(!path)return false;
      // 蹲下时接到新指令，先用原朝向起身；只影响表现，不阻塞交易。
      if(!reduced && !rise && (phase==='gather'||phase==='bend')){
        rise={side:facing,at:performance.now(),half:phase==='gather'?80:0};
      }
      route=path.filter((p,i)=>dist(i?path[i-1]:pos,p)>.01);
      target=destination;task=action;working=false;last=performance.now();
      phase='walk';
      orient(last);
      if(reduced)advance(last);
      return true;
    }
    function turning(t){
      if(heading===aim)return false;
      speed=0;
      if(t>=turnAt){
        heading=wrap(heading+Math.sign(wrap(aim-heading)));
        turnAt=t+turnMs;
      }
      return heading!==aim;
    }
    function advance(t){
      const dt=Math.max(0,Math.min(80,t-last));
      last=t;
      if(rise){
        const elapsed=t-rise.at;
        if(elapsed<rise.half+80){
          phase=elapsed<rise.half?'bend':'lean';
          return;
        }
        rise=null;phase='walk';
      }
      if(turning(t))return;
      if(route.length){
        const d=dist(pos,route[0]);
        const stopping=route.length===1 || (route[1].y-route[0].y<0)!==away;
        const limit=stopping?Math.min(.48,Math.sqrt(.006*d)+.075):.48;
        speed=Math.min(limit,speed+dt*.004);
        let stride=reduced?Infinity:speed*dt;
        while(route.length){
          const next=route[0],length=dist(pos,next);
          steps+=Math.min(length,stride);
          if(length>stride){
            pos={x:pos.x+(next.x-pos.x)*stride/length,y:pos.y+(next.y-pos.y)*stride/length};
            return;
          }
          pos=route.shift();stride-=length;
          orient(t);
          if(turning(t))return;
        }
      }
      speed=0;
      if(!working){
        arrived=t;working=true;steps=0;
      }
      const age=t-arrived;
      phase='idle';
      if(!task)return;
      // 先垂眼、屈膝，再伸手。收获起身时按相反顺序经过半蹲姿态。
      if(age<90)phase='lean';
      else if(task==='harvest'){
        if(age<190)phase='bend';
        else if(age<530)phase='gather';
        else if(age<630)phase='bend';
        else if(age<715)phase='lean';
        else if(age<1400)phase='basket';
      }else{
        if(task==='plant' && age<550)phase='sow';
        else if(age<(task==='plant'?1360:900))phase='water';
      }
      if(phase==='idle'){
        const end=task==='harvest'?1400:task==='plant'?1360:900;
        if(age<end+95)phase='lean';
        else if(!reduced && age>end+330){go(home);turning(last);}
        else if(reduced)task='';
      }
    }
    function draw(c,t,{shade,oval,glint},dim){
      advance(t);
      const age=t-arrived,moving=phase==='walk',pivot=!rise && heading!==aim;
      const angle=Math.abs(heading);
      const transition=pivot || phase==='lean'||phase==='bend';
      const i=pivot ? turnFrames[angle] : phase==='lean'?6:phase==='bend'?7:
        moving?walk[Math.floor(steps/50)%4]:({idle:0,sow:4,water:5,gather:6,basket:7})[phase];
      const [ax,ay]=(transition?turnAnchors:away?rearAnchors:anchors)[hero][i];
      const flip=rise?rise.side:pivot?(Math.sign(heading)||1):facing;
      const scale=transition?(hero==='girl' ? .387 : .381):away ? .387 :
        hero==='girl'?(i>=4 ? .395 : .402):(i>=4 ? .381 : .39);
      const bounce=reduced?0:pivot?0:moving?Math.sin(steps/100*Math.PI)**2*2.4:
        phase==='basket'?Math.sin(Math.PI*(age-715)/685)*3:Math.sin(t/510)*.8;
      const {x,y}=pos;
      if(moving && !task){
        c.save();c.lineWidth=4;c.strokeStyle='#fff6b8';
        oval(c,target.x,target.y,27+3*Math.sin(t/104),13,'#aad337aa');c.stroke();
        spriteLeaf(c,target.x,target.y);
        c.restore();
      }
      c.save();
      if(dim)c.globalAlpha=.54;
      shade(c,x+3,y-3,59,17);shade(c,x,y-3,32,9);
      c.translate(x,y-bounce);c.scale(flip*scale,scale);
      const source=transition?turnImage:away?backImage:image;
      const row=source===backImage?Number(hero==='girl'):Math.floor(i/4);
      c.drawImage(source,i%4*384,row*512,384,512,-ax,-ay,384,512);
      c.restore();
      if(reduced)return;
      if(phase==='water'||phase==='sow'){
        const water=phase==='water',dt=age-(water && task==='plant'?550:90);
        const startX=x+facing*(water?65:59),startY=y-(water?54:73);
        const endX=target.x+facing*34,endY=target.y+17,arc=Math.min(52,dist(pos,target)*.23);
        c.save();
        for(let j=0;j<(water?25:8);j++){
          const u=(dt-j*(water?21:31))/290;
          if(u<0||u>1)continue;
          const dx=startX+(endX-startX+Math.sin(j*4)*20)*u;
          const dy=startY+(endY-startY+Math.sin(j)*10)*u-arc*4*u*(1-u);
          oval(c,dx,dy,4,6,water?'#1887bb':'#985629');
          oval(c,dx,dy-1,3,4.9,water?'#89edff':'#ffce52');
          oval(c,dx-1,dy-3,1.7,2.4,'#fffad6');
        }
        c.restore();
      }
      if(phase==='basket')glint(c,x+facing*52,y-113,15*Math.sin((age-715)/685*Math.PI));
    }
    function spriteLeaf(c,x,y){
      c.fillStyle='#fffde8';c.beginPath();c.moveTo(x-13,y-4);
      c.quadraticCurveTo(x-2,y-5,x,y+4);
      c.quadraticCurveTo(x+5,y-11,x+15,y-8);
      c.quadraticCurveTo(x+12,y+4,x,y+6);
      c.quadraticCurveTo(x-11,y+5,x-13,y-4);c.fill();
    }
    return {go,draw,active:()=>phase!=='idle'||!!task,inspect:()=>({...pos,phase,task,facing,away,heading,aim,route:route.map(p=>({...p}))})};
  }
  window.TownFarmer=farmer;
})();

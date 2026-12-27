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
  // 以鞋底为原点。按发顶到脚下支点的距离归一，保留弯腰、蹲下的高度差。
  const heights={
    boy:[453,453,453,453,467,476,392,477,466,466,464,463,470,471,469,436,462,462,462,462],
    girl:[445,445,445,445,450,450,369,451,458,457,456,456,463,462,462,424,462,462,462,462]
  };
  function rig(hero,frame){
    const rear=frame>=16,turn=frame>=8&&!rear;
    const i=frame%8;
    const [ax,ay]=(turn?turnAnchors:rear?rearAnchors:anchors)[hero][i];
    const h=(hero==='girl'?180:178)*({6:.83,14:.98,15:.91}[frame]||1);
    const grip=hero==='girl'?[48,72]:[51,74];
    const tool=frame===5?[66,54]:frame===7?[52,111]:[59,73];
    return {ax,ay,h,scale:h/heights[hero][frame],grip,tool};
  }
  window.FarmerRig=rig;
  const walk=[1,2,3,2];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  // 转身沿最短方向走过正面、侧面或背面。0 正对镜头，±2 斜前，±6 斜后，7 正背。
  const turnFrames=[0,1,1,2,3,4,4,5];
  const wrap=n=>((n+20)%14)-6;
  const turnMs=46;
  // 只在斜前方的站立和三帧步态上绘制表情。坐标随原画帧一起翻转和缩放。
  const lips={
    boy:[[234,164],[207,163],[207,164],[185,163]],
    girl:[[235,164],[216,164],[203,164],[203,164]]
  };
  const clamp01=n=>Math.max(0,Math.min(1,n));
  function expression(c,hero,frame,age,finished,reduced){
    const girl=hero==='girl',walking=frame!==0;
    const [x,y]=lips[hero][frame];
    // 赶路时抿嘴，停下后慢慢笑起来。收工先保留提篮时的笑容，再放松。
    const smile=walking?0:(reduced||finished?1:clamp01(age/220));
    const delight=!walking && finished && !reduced?clamp01((720-age)/320):0;
    if(delight<1){
      c.save();
      c.translate(x,y);
      if(girl)c.scale(.86,.84);
      const skin=c.createRadialGradient(-3,2,1,-3,2,17);
      skin.addColorStop(0,'#ffc7a3');skin.addColorStop(.6,'#fec09b');skin.addColorStop(1,'#fcb38d');
      c.fillStyle=skin;
      c.beginPath();c.moveTo(-15,-5);
      c.quadraticCurveTo(-15,-10,-10,-8);
      c.quadraticCurveTo(-2,-6,12,-7);
      c.quadraticCurveTo(20,-6,11,2);
      c.bezierCurveTo(7,13,-7,15,-15,-5);c.fill();
      c.lineCap='round';c.lineJoin='round';
      const w=7.5+smile*3+delight*1.8,top=-.6-smile*2.1-delight*2;
      c.translate(0,top);
      c.beginPath();c.moveTo(-w,0);
      c.quadraticCurveTo(-1,2.5+smile*1.6,w*.88,.7);
      if(smile>.04){
        const depth=2.5+smile*6.6+delight*5;
        c.bezierCurveTo(w*.38,depth*1.2,-w*.45,depth*1.24,-w,0);
        const inside=c.createLinearGradient(0,2,0,depth);
        inside.addColorStop(0,'#5c130d');inside.addColorStop(.44,'#8f281e');
        inside.addColorStop(.68,'#e65b4d');inside.addColorStop(1,'#fa9481');
        c.fillStyle=inside;c.fill();
      }
      c.lineWidth=2.4-smile*.92;c.strokeStyle='#702415';c.stroke();
      if(smile>.55){
        c.beginPath();c.moveTo(-w*.77,1.95);
        c.quadraticCurveTo(0,5,w*.67,2.02);
        c.strokeStyle='#fff5e6';c.lineWidth=1.83*smile;c.stroke();
      }
      c.restore();
    }
    if(walking||reduced)return;
    // 停步后偶尔眨眼，收工时短暂笑弯眼睛。两次眨眼之间的间隔交替变化。
    const t=age%7850;
    const blink=ms=>Math.min(clamp01(ms/56),clamp01((184-ms)/85));
    const happy=finished?Math.min(clamp01((age-45)/82),clamp01((448-age)/128)):0;
    const lid=Math.max(happy,blink(t-1660),blink(t-5090));
    if(lid<=0)return;
    // 上下眼睑沿同一条弧线合拢。远眼沿鼻侧轮廓收窄，避免盖到鬓发。
    const eyes=girl?[[198,234,138,140,121,152],[248.5,263,138,133,120,149]]:
                    [[201,233,139,138,120,150],[243,256.5,138,133,120,147]];
    for(const [left,right,y1,y2,top,bottom] of eyes){
      const w=right-left,far=w<20,mid=left+w*.58;
      const skin=c.createLinearGradient(0,top,0,bottom);
      skin.addColorStop(0,far?'#efa17b':'#f6ae88');
      skin.addColorStop(.55,far?'#ffc099':'#ffc4a0');skin.addColorStop(1,'#f9b08a');
      const crease=(y1+y2)/2+(happy>0?-10:7);
      const hi=top-9+(crease-top+9)*lid,lo=bottom+8+(crease-bottom-8)*lid;
      c.fillStyle=skin;
      c.beginPath();
      c.moveTo(left,y1);c.bezierCurveTo(mid-w*.28,top-1,right,top-3,right,y2);
      c.quadraticCurveTo(mid,hi,left,y1);c.fill();
      c.beginPath();c.moveTo(left,y1);
      c.bezierCurveTo(left,bottom,right,bottom+3,right,y2);
      c.quadraticCurveTo(mid,lo,left,y1);c.fill();
      c.fillStyle='#482115';
      c.beginPath();c.moveTo(left+.75,y1-.3);
      c.quadraticCurveTo(mid,hi-(far?2.5:3.6),right-1,y2);
      c.quadraticCurveTo(mid,hi+(far?2.1:3.1),left+.75,y1-.3);c.fill();
    }
  }
  function farmer(hero,image,turnImage,paths,home,reduced,backImage,prior=null){
    let pos=prior?paths.stand(prior):home,route=[],target=null,task='',phase='idle';
    let facing=prior?.facing??1,away=prior?.away??false,finished=false;
    let layer=null,picked=null;
    let last=performance.now(),arrived=last,steps=0,speed=0;
    let heading=facing*(away?6:2),aim=heading,turnAt=0,working=false,rise=null;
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
    }
    function go(destination,action='',crop=null){
      const path=action&&action!=='feed'?paths.approach(pos,destination):paths.path(pos,destination);
      if(!path)return false;
      // 蹲下时接到新指令，先用原朝向起身；只影响表现，不阻塞交易。
      if(!reduced && !rise && (phase==='gather'||phase==='bend')){
        rise={side:facing,at:performance.now(),half:phase==='gather'?80:0};
      }
      route=path.filter((p,i)=>dist(i?path[i-1]:pos,p)>.01);
      picked=crop;target=action==='feed'?Farm.state.layout.sites.coop:destination;task=action;working=false;finished=false;last=performance.now();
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
    function gait(){
      if(heading!==aim)return 'turn';
      if(phase!=='walk')return phase;
      return speed>.36?'run':'walk';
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
        const pace=route.length===1&&d<95 ? .32 : .51;
        const limit=stopping?Math.min(pace,Math.sqrt(.003*d)+.055):pace;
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
      if(reduced){target=null;task='';return}
      if(!task)return;
      // 先垂眼、屈膝，再伸手。收获起身时按相反顺序经过半蹲姿态。
      if(age<90)phase='lean';
      else if(task==='feed'){
        if(age<870)phase='scatter';
      }else if(task==='harvest'){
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
        const end=task==='harvest'?1400:task==='plant'?1360:task==='feed'?870:900;
        if(age<end+95)phase='lean';
        else{
          // 放好工具就停在田边，只有玩家的新指令才能发起下一段路。
          target=null;task='';arrived=t;finished=true;
        }
      }
    }
    const companion=SunbayPets.companion(paths,reduced);
    function draw(c,t,{shade,oval,glint,sprite,far},dim,advanced=false){
      if(!advanced)advance(t);
      const age=t-arrived,moving=phase==='walk',pivot=!rise && heading!==aim;
      const angle=Math.abs(heading);
      const transition=pivot || phase==='lean'||phase==='bend';
      const i=pivot ? turnFrames[angle] : phase==='lean'?6:phase==='bend'?7:
        moving?walk[Math.floor(steps/50)%4]:({idle:0,scatter:4,sow:4,water:5,gather:6,basket:7})[phase];
      const frame=i+(transition?8:away?16:0);
      const {ax,ay,scale,tool}=rig(hero,frame);
      const flip=rise?rise.side:pivot?(Math.sign(heading)||1):facing;
      const bounce=reduced?0:pivot?0:moving?Math.sin(steps/100*Math.PI)**2*2.4:
        phase==='basket'?Math.sin(Math.PI*(age-715)/685)*3:Math.sin(t/510)*.8;
      const {x,y}=pos;
      companion(c,Farm.state.pet,pos,t,moving,task?target:null,phase==='basket',far);
      if(moving && !task){
        c.save();c.lineWidth=4;c.strokeStyle='#fff6b8';
        oval(c,target.x,target.y,27+3*Math.sin(t/104),13,'#aad337aa');c.stroke();
        spriteLeaf(c,target.x,target.y);
        c.restore();
      }
      c.save();
      if(dim)c.globalAlpha=.54;
      shade(c,x+3,y-3,59,17);shade(c,x,y-3,32,9);
      const suit=Farm.outfit(Farm.state),size=suit==='farmer'?scale:1;
      c.translate(x,y-bounce);c.scale(flip*size,size);
      if(moving&&speed>.36&&!reduced){
        // 跑动时重心轻微前倾，以鞋底为轴，步幅仍由行进距离决定。
        c.transform(1,0,-.032*clamp01((speed-.36)/.15),1,0,0);
      }
      const source=transition?turnImage:away?backImage:image;
      const row=source===backImage?Number(hero==='girl'):Math.floor(i/4);
      const face=source===image && i<4;
      // 预览田格时，先把表情与身体画在一起，再整体淡出，避免嘴和眼睛出现重影。
      if(suit!=='farmer'){
        TownOutfits.draw(c,hero,suit,frame,age,finished,reduced);
      }else if(dim && face){
        if(!layer){
          const canvas=document.createElement('canvas');
          canvas.width=384;canvas.height=512;
          layer=canvas.getContext('2d');
        }
        layer.clearRect(0,0,384,512);
        layer.drawImage(source,i*384,0,384,512,0,0,384,512);
        expression(layer,hero,i,age,finished,reduced);
        c.drawImage(layer.canvas,-ax,-ay);
      }else{
        c.drawImage(source,i%4*384,row*512,384,512,-ax,-ay,384,512);
        if(face){
          c.translate(-ax,-ay);
          expression(c,hero,i,age,finished,reduced);
        }
      }
      c.restore();
      if(reduced)return;
      if(phase==='scatter'){
        for(let j=0;j<14;j++){
          const u=(age-95-j*28)/365;
          if(u<0||u>1)continue;
          const dx=x+facing*(tool[0]+(15+Math.sin(j)*23)*u);
          const dy=y-tool[1]*(1-u)-u*(1-u)*84-13*u;
          oval(c,dx,dy,4,3,'#ab5b18');oval(c,dx,dy-1,3,2,'#fce068');
        }
      }
      if(phase==='water'||phase==='sow'){
        const water=phase==='water',dt=age-(water && task==='plant'?550:90);
        const startX=x+facing*tool[0],startY=y-tool[1];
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
      // 收获凭据已写入。只画从田间到篮口的一次抛物线，改道立即中断。
      if(!rise&&picked&&sprite&&task==='harvest'&&age>=300&&age<1030&&!moving){
        const u=Math.min(1,(age-300)/535),k=u*u*(3-2*u);
        const hand=x+facing*57,dy=y-87;
        const tx=target.x+(hand-target.x)*k,ty=target.y+(dy-target.y)*k-190*u*(1-u);
        c.save();c.globalAlpha*=Math.min(1,(age-300)/80,(1030-age)/180);
        sprite(c,picked,tx,ty,46+18*Math.sin(u*Math.PI));c.restore();
      }
      if(phase==='basket')glint(c,x+facing*tool[0],y-tool[1],15*Math.sin((age-715)/685*Math.PI));
    }
    function spriteLeaf(c,x,y){
      c.fillStyle='#fffde8';c.beginPath();c.moveTo(x-13,y-4);
      c.quadraticCurveTo(x-2,y-5,x,y+4);
      c.quadraticCurveTo(x+5,y-11,x+15,y-8);
      c.quadraticCurveTo(x+12,y+4,x,y+6);
      c.quadraticCurveTo(x-11,y+5,x-13,y-4);c.fill();
    }
    return {go,draw,advance,pose:()=>{look(performance.now(),-1,false);heading=aim},active:()=>phase!=='idle'||!!task,inspect:()=>({...pos,phase,gait:gait(),steps,task,facing,away,heading,aim,route:route.map(p=>({...p}))})};
  }
  window.TownFarmer=farmer;
})();

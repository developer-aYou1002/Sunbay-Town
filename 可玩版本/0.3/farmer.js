// 动作只读农场。较新的指令从当前脚下改道，不累积逐格动画或延迟交易。
(() => {
  'use strict';
  // 4 × 2 图集，每帧 384 × 512。脚底锚点相对各自帧的左上角。
  const anchors={
    boy:[[209,468],[186,465],[183,469],[155,465],[180,476],[148,479],[122,475],[157,478]],
    girl:[[198,454],[182,450],[181,456],[180,448],[148,460],[157,460],[138,450],[166,458]]
  };
  // 背面图集第一行男主、第二行女主，各有站立和三个步态。
  const rearAnchors={
    boy:[[194,477],[181,475],[191,471],[177,478]],
    girl:[[189,478],[180,480],[189,475],[177,480]]
  };
  const walk=[1,2,3,2];
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
  function farmer(hero,image,stepImage,paths,home,reduced,backImage){
    let pos=home,route=[],target=null,task='',facing=1,away=false,phase='idle';
    let last=performance.now(),arrived=last,steps=0;
    function go(destination,action=''){
      const path=action?paths.approach(pos,destination):paths.path(pos,destination);
      if(!path)return false;
      route=path;target=destination;task=action;last=performance.now();
      phase='walk';
      advance(last); // 起步或收工改道的第一帧也要面向新路段。
      return true;
    }
    function advance(t){
      let stride=reduced?Infinity:Math.max(0,Math.min(100,t-last))*.52;
      last=t;
      while(route.length){
        const next=route[0],d=dist(pos,next);
        // 使用当前路段的方向，转过田角时同步转身。近乎竖直时沿用左右朝向。
        const dx=next.x-pos.x,dy=next.y-pos.y;
        if(d>0.01){
          if(Math.abs(dx)>.06*d)facing=Math.sign(dx);
          away=dy<-.24*Math.abs(dx);
        }
        steps+=Math.min(d,stride);
        if(d>stride){
          pos={x:pos.x+(next.x-pos.x)*stride/d,y:pos.y+(next.y-pos.y)*stride/d};
          return;
        }
        pos=route.shift();stride-=d;
        if(!route.length){
          arrived=t;
          if(task){
            facing=target.x>=pos.x?1:-1;away=false;
          }else if(target===home){
            facing=1;away=false;
          }
        }
      }
      const age=t-arrived;
      phase='idle';
      if(task==='plant' && age<460)phase='sow';
      else if((task==='plant' && age<1270)||(task==='water' && age<810))phase='water';
      else if(task==='harvest' && age<370)phase='gather';
      else if(task==='harvest' && age<1150)phase='basket';
      else if(task){
        // 收工后退回小径，给田格和扩建按钮让位。
        if(!reduced && age>1620)go(home);
        if(reduced)task='';
      }
    }
    function draw(c,t,{shade,oval,glint},dim){
      advance(t);
      const age=t-arrived,moving=phase==='walk';
      const i=moving?walk[Math.floor(steps/46)%4]:({idle:0,sow:4,water:5,gather:6,basket:7})[phase];
      const [ax,ay]=(away?rearAnchors:anchors)[hero][i];
      // 新图集的脸、脚、手和农具都朝右。只有三视图的原始迈步帧朝左。
      const originalStride=!away && i===3;
      const flip=originalStride?-facing:facing;
      const scale=away ? .387 : hero==='girl' ? .402 : .39;
      const bounce=reduced?0:moving?Math.sin(steps/92*Math.PI)**2*5:
        phase==='basket'?Math.sin(Math.PI*(age-370)/780)*6:Math.sin(t/510)*1.2;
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
      if(away){
        c.drawImage(backImage,i*384,hero==='girl'?512:0,384,512,-ax,-ay,384,512);
      }else if(originalStride){
        // 定稿三视图的迈步帧与图集交替，前脚左右换步。
        const h=hero==='girl'?452:462,w=h*stepImage.width/stepImage.height;
        c.drawImage(stepImage,-w/2,-h,w,h);
      }else c.drawImage(image,i%4*384,i>3?512:0,384,512,-ax,-ay,384,512);
      c.restore();
      if(reduced)return;
      if(phase==='water'||phase==='sow'){
        const water=phase==='water',dt=age-(water && task==='plant'?460:0);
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
      if(phase==='basket')glint(c,x+facing*52,y-113,15*Math.sin((age-370)/780*Math.PI));
    }
    function spriteLeaf(c,x,y){
      c.fillStyle='#fffde8';c.beginPath();c.moveTo(x-13,y-4);
      c.quadraticCurveTo(x-2,y-5,x,y+4);
      c.quadraticCurveTo(x+5,y-11,x+15,y-8);
      c.quadraticCurveTo(x+12,y+4,x,y+6);
      c.quadraticCurveTo(x-11,y+5,x-13,y-4);c.fill();
    }
    return {go,draw,inspect:()=>({...pos,phase,task,facing,away,route:route.map(p=>({...p}))})};
  }
  window.TownFarmer=farmer;
})();

// 两岸共用一只钟。人物的行程只决定在哪里相遇，街坊手册始终能联系到本人。
(() => {
  'use strict';
  const frames={
    carpenterBody:[135,0,480,818,'folk'],vendorBody:[740,0,465,818,'folk'],bakerBody:[1332,0,430,818,'folk'],
    sofa:[34,64,480,387,'furniture'],tea:[550,89,439,348,'furniture'],shelf:[1070,4,403,470,'furniture'],
    rocker:[78,508,420,503,'furniture'],vase:[570,482,355,528,'furniture'],pastry:[1006,499,491,508,'furniture']
  };
  const schedule={
    carpenter:[
      ['门前量窗','窗台得低一点，坐着也能瞧见花。'],
      ['桥头巡木','木头晒热了，会散出一点儿甜香。'],
      ['信箱取信','刚收到一张老图纸，你猜画的是什么？'],
      ['檐下歇脚','嘘，今晚不敲锤了。听，河水在响呢。']
    ],
    vendor:[
      ['花摊理花','早露还在花瓣上，闻一闻，有点甜。'],
      ['广场歇脚','午后的花怕晒，我给它们搭了个小凉棚。'],
      ['花摊收种','别急着剪掉残花，等一等就有种子了。'],
      ['楼下晾花','夜风轻，我把今天最后一束留给窗台。']
    ],
    baker:[
      ['楼下出笼','刚掀蒸笼，连楼上的玻璃都白了！'],
      ['花摊送饭','花摊阿姨忙得顾不上吃，我来给她送两只包子。'],
      ['泉边分饼','趁热掰开，一半给你，一半给我。'],
      ['楼下醒面','揉好的面团得睡一晚。你也早点休息呀。']
    ]
  };
  // 同一日历推导出位置，切回场景无需创建计时器。每时段末沿广场通道前往下一个地点。
  const spots={
    vendor:[[647,562],[681,584],[285,566],[966,550]],
    baker:[[1452,462],[284,552],[932,506],[1452,462]]
  };
  const between=(a,b,u)=>a+(b-a)*u;
  let conversation=null;
  function locals(s,market,now=Date.now(),still=SunbayComfort.reduced){
    const {phase,next}=Farm.sky(now),home=s.layout.sites.home;
    const porch=[home.x+(s.layout.court?139:-139),home.y+118];
    const yard=[porch,[1119,343],[1007,370],porch];
    return (market?['vendor','baker']:['carpenter']).filter(id=>Farm.met(s,id)).map(id=>{
      if(conversation?.id===id)return conversation;
      const points=market?spots[id]:yard;
      const [a,b]=points[phase],[X,Y]=points[(phase+1)%4];
      const elapsed=75000-(next-now);
      const span=id==='baker'?14000:10500;
      const travel=elapsed>75000-span&&!still&&(a!==X||b!==Y);
      const resting=phase===3||id==='vendor'&&phase===1;
      const mode=travel?'walk':resting?'rest':'work';
      const lane=id==='baker'?649:568;
      const route=[[a,lane],[X,lane]];
      // 店铺前的摊主独占柜台，面点师绕过喷泉底部，从店门上方通过。
      if(id==='baker'){
        if(a>1040)route.splice(0,1,[a,495],[950,495],[907,lane]);
        if(X>1040)route.splice(-1,1,[907,lane],[950,495],[X,495]);
      }
      const via=market?route:[[914,434]];
      const path=[[a,b],...via,[X,Y]];
      let x=a,y=b,left=a>836;
      if(travel){
        const lens=path.slice(1).map(([u,v],i)=>Math.hypot(u-path[i][0],v-path[i][1]));
        let distance=(1-(next-now)/span)*lens.reduce((u,v)=>u+v,0);
        for(const [i,length] of lens.entries()){
          if(distance>length||!length){distance-=length;continue}
          const [u,v]=path[i],[U,V]=path[i+1];
          x=between(u,U,distance/length);y=between(v,V,distance/length);
          left=U<u;break;
        }
      }
      return {x,y,id,mode,left};
    });
  }
  function listen(id,market){
    if(conversation?.id===id)return;
    const a=locals(Farm.state,market).find(p=>p.id===id);
    conversation=a?{...a,mode:'talk'}:null;
  }
  function resume(){conversation=null}
  function center(id,market){
    const a=locals(Farm.state,market).find(p=>p.id===id);
    if(a)return {x:a.x,y:a.y-64};
  }
  function hit(p,market){
    return locals(Farm.state,market).find(a=>Math.abs(a.x-p.x)<48 && p.y<=a.y+6 && p.y>a.y-159)?.id;
  }
  function approach(id){
    const next=locals(Farm.state,true).find(p=>p.id===id);
    if(next&&next.x>610&&next.x<765)return {x:920,y:696};
    if(next?.x>1400)return {x:995,y:672};
    if(next)return {x:next.x+(next.x<836?113:-113),y:680};
  }
  // 在接近时打一次招呼。离远或换区后才允许再次触发。
  const greetings=new Map();
  let lastArea=null;
  function draw(c,t,market,{sprite,shade,glint,reduced},actor){
    if(market!==lastArea){greetings.clear();lastArea=market}
    const here=locals(Farm.state,market);
    const nearest=actor&&here.reduce((best,a)=>!best||
      Math.hypot(actor.x-a.x,actor.y-a.y)<Math.hypot(actor.x-best.x,actor.y-best.y)?a:best,null);
    for(const {x,y,id,mode,left} of here){
      const ready=Farm.canVisit(Farm.state.life.friends[id]);
      shade(c,x,y,48,15);
      const walking=mode==='walk',rest=mode==='rest',clock=reduced?0:t;
      const bob=walking?Math.abs(Math.sin(clock/115))*6:0;
      c.save();c.translate(x,y-bob);
      if(walking)c.rotate(Math.sin(clock/115)*.037);
      if(rest)c.rotate(left?-.043:.043);
      sprite(c,id+'Body',0,0,96,142+(reduced?0:Math.sin(clock/570+x)*1.8),left);
      c.restore();
      if(!walking&&mode!=='talk'){
        const dx=x+(left?-39:39),lift=reduced?0:Math.sin(clock/390)*4;
        if(rest){
          c.save();c.fillStyle='#fff8d2';c.font='bold 23px sans-serif';
          c.fillText('z',dx,y-134+lift);c.fillText('Z',dx+11,y-153+lift);c.restore();
        }else if(id==='carpenter'){
          c.save();c.translate(dx,y-62+lift);c.rotate(-.4+lift*.09);
          c.fillStyle='#a15d30';c.fillRect(-3,-18,7,31);
          c.fillStyle='#56757c';c.fillRect(-13,-22,26,11);c.restore();
        }else sprite(c,id==='vendor'?'cosmos':'pancake',dx,y-47+lift,42);
      }
      const distance=actor?Math.hypot(actor.x-x,actor.y-y):Infinity;
      if(distance>300)greetings.delete(id);
      if(nearest?.id===id&&!actor.task&&distance<210&&!greetings.has(id))greetings.set(id,t);
      const elapsed=t-greetings.get(id);
      if(nearest?.id===id&&!actor.task&&elapsed>=0&&elapsed<1900){
        const text=({vendor:['花开啦','闻闻花','明天见','晚安'],baker:['出炉啦','尝尝看','吃饱没','晚安'],carpenter:['早呀','午安','辛苦啦','晚安']})[id][Farm.sky().phase];
        c.save();c.translate(x+(actor.x>x?-51:51),y-169);
        if(!reduced){c.globalAlpha*=Math.min(1,(1900-elapsed)/280);c.translate(0,-5*Math.sin(elapsed/173))}
        c.fillStyle='#fff6d9';c.strokeStyle='#ac6331';c.lineWidth=3;
        c.beginPath();c.roundRect(-54,-25,108,51,24);c.fill();c.stroke();
        c.fillStyle='#763a22';c.font='bold 27px sans-serif';c.textAlign='center';c.fillText(text,0,10);c.restore();
      }
      if(ready)glint(c,x+34,y-131,16);
    }
  }
  // 在世界绘制完成后叠色，UI 与触控命中不经过滤镜。夜色使用局部暖光。
  function light(c,t,w,h,pixel,reduced,lamps){
    const now=Date.now(),{phase,weather,next}=Farm.sky(now);
    const blend=Math.min(1,Math.max(0,(next-now)/4000));
    const tones=['#ffdb7710','#fffdbc00','#f4722033','#14265965'];
    c.save();c.setTransform(pixel,0,0,pixel,0,0);
    for(const [p,a] of [[phase,blend],[(phase+1)%4,1-blend]]){
      if(!a)continue;
      c.globalAlpha=a;c.fillStyle=tones[p];c.fillRect(0,0,w,h);
      if(p>=2)for(const {x,y} of lamps){
        const r=h*.18;
        const glow=c.createRadialGradient(x,y,0,x,y,r);
        glow.addColorStop(0,'#ffdf83af');glow.addColorStop(.36,'#ffb73540');glow.addColorStop(1,'#ffb73500');
        c.fillStyle=glow;c.fillRect(x-r,y-r,2*r,2*r);
      }
    }
    c.globalAlpha=1;
    if(weather==='小雨'){
      c.fillStyle='#4777aa15';c.fillRect(0,0,w,h);
      c.beginPath();c.lineWidth=1.4;c.strokeStyle='#e0faff8c';
      for(let i=0;i<84;i++){
        const u=(i*.613+(reduced?0:t/(770+51*(i%6))))%1;
        const x=((i*.371)%1)*(w+h*.19)-u*h*.19,y=u*(h+20)-14;
        c.moveTo(x,y);c.lineTo(x-2.5,y+12);
      }
      c.stroke();
    }else if(weather==='微风' && !reduced){
      c.fillStyle='#e3f894cf';
      for(let i=0;i<13;i++){
        const x=((i*.38+t/8100)%1)*w;
        const y=((i*.27)%1)*h+Math.sin(t/660+i)*24;
        c.beginPath();c.ellipse(x,y,5,1.9,i+t/660,0,Math.PI*2);c.fill();
      }
    }
    c.restore();
  }
  window.SunbayDay={frames,schedule,listen,resume,locals,center,hit,approach,draw,light};
})();

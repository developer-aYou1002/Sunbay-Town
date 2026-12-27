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
  const spots={
    vendor:[[590,598],[681,584],[286,570],[996,514]],
    baker:[[1452,462],[282,570],[983,505],[1452,462]]
  };
  function locals(s,market){
    const {phase}=Farm.sky(),home=s.layout.sites.home;
    // 紧凑旧院的入口在右下角，木匠站到门阶另一侧，留出通行触点。
    const porch=[home.x+(s.layout.court?127:-127),home.y+108];
    const yard=[porch,[1158,289],[1034,317],porch];
    return (market?['vendor','baker']:['carpenter']).filter(id=>Farm.met(s,id)).map(id=>{
      const [x,y]=market?spots[id][phase]:yard[phase];
      return {x,y,id};
    });
  }
  function hit(p,market){
    return locals(Farm.state,market).find(a=>Math.abs(a.x-p.x)<48 && p.y<=a.y+6 && p.y>a.y-159)?.id;
  }
  function approach(id){
    const next=locals(Farm.state,true).find(p=>p.id===id);
    if(next?.x===681)return {x:920,y:696};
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
    for(const {x,y,id} of here){
      const ready=Farm.canVisit(Farm.state.life.friends[id]);
      shade(c,x,y,48,15);
      sprite(c,id+'Body',x,y,96,142+(reduced?0:Math.sin(t/570+x)*1.8),x>900);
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
  window.SunbayDay={frames,schedule,hit,approach,draw,light};
})();

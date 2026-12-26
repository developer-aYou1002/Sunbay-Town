// 晴湾小镇 · 世界坐标为等距投影，屏幕坐标只在镜头和指针入口处转换。
(() => {
  'use strict';
  const canvas = document.querySelector('#world');
  const ctx = canvas.getContext('2d', {alpha:false});
  const images = {};
  const frames = {
    carpenter:[0,0,724,724,'neighbors'], vendor:[724,0,724,724,'neighbors'], baker:[1448,0,724,724,'neighbors'],
    wheatRipe: [32,10,325,342], carrotRipe: [401,23,314,334],
    tomatoRipe: [749,42,329,310], shoot: [1144,117,251,183],
    wheat: [39,379,324,331], carrot:[422,383,280,321], tomato:[762,409,278,279],
    coin:[1118,403,286,286], barn:[10,729,378,347], shovel:[426,738,274,323],
    list:[733,730,304,329], daisy:[1081,747,364,296],
    glass:[41,98,563,520,'garden'], coop:[632,78,578,552,'garden'],
    basket:[35,180,576,360,'tools'],bomb:[741,55,478,493,'tools'],
    stone:[47,693,494,491,'tools'],pan:[630,713,609,460,'tools'],
    mill:[12,95,637,648,'workshops'], stove:[651,136,583,607,'workshops'],
    feed:[12,852,302,315,'workshops'], flour:[333,859,294,307,'workshops'],
    egg:[650,890,218,269,'workshops'], pancake:[886,894,360,274,'workshops'],
    fence:[24,704,584,446,'garden'], mailbox:[650,680,529,460,'garden']
  };
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  function frame(name){
    if (frames[name]) return frames[name];
    return [0,0,images[name].width,images[name].height,name];
  }
  // 以底部中心为锚点，等比例放入指定框。
  function sprite(c,name,x,y,width,height=Infinity,flip=false){
    const [sx,sy,sw,sh,atlas='produce'] = frame(name);
    const s = Math.min(width/sw,height/sh), w=sw*s,h=sh*s;
    if (flip){ c.save();c.translate(x,y);c.scale(-1,1);x=y=0; }
    c.drawImage(images[atlas],sx,sy,sw,sh,x-w/2,y-h,w,h);
    if (flip) c.restore();
  }
  function icons(el=document){
    for (const a of el.querySelectorAll('canvas[data-art]')){
      a.width=a.height=224;
      const [, ,w,h] = frame(a.dataset.art);
      sprite(a.getContext('2d'),a.dataset.art,112,112+112*Math.min(1,h/w),224,224);
    }
  }
  const offscreen=(w,h)=>{
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;return cv;
  };
  function rng(seed){
    return () => ((seed = Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  }
  function oval(c,x,y,w,h,color){
    c.beginPath();c.ellipse(x,y,w,h,0,0,2*Math.PI);c.fillStyle=color;c.fill();
  }
  function shade(c,x,y,w,h){
    c.save();c.translate(x,y);c.scale(w,h);
    const g=c.createRadialGradient(0,0,.1,0,0,1);
    g.addColorStop(0,'#48220198');g.addColorStop(.72,'#43300851');g.addColorStop(1,'#52390800');
    oval(c,0,0,1,1,g);c.restore();
  }
  function glint(c,x,y,r){
    c.beginPath();c.moveTo(x,y-r);
    c.quadraticCurveTo(x,y,x+r*.78,y);c.quadraticCurveTo(x,y,x,y+r);
    c.quadraticCurveTo(x,y,x-r*.78,y);c.quadraticCurveTo(x,y,x,y-r);
    c.fillStyle='#fffeda';c.fill();
  }
  // 菱形顶点 (±2r,0)、(0,±r)，绘制、预览、选中共用。
  function diamond(c,x,y,r){
    c.beginPath();c.moveTo(x,y-r);c.lineTo(x+2*r,y);c.lineTo(x,y+r);c.lineTo(x-2*r,y);c.closePath();
  }
  function soil(seed){
    const cv=offscreen(552,304), c=cv.getContext('2d'), random=rng(seed+7200);
    c.scale(2,2);c.translate(138,136/2);c.lineJoin='round';
    function layer(r,y,fill,line,stroke){
      diamond(c,0,y,r);
      c.lineWidth=line;c.strokeStyle=stroke;c.stroke();c.fillStyle=fill;c.fill();
    }
    function grad(a,b,d){
      const g=c.createLinearGradient(0,-60,0,60);g.addColorStop(0,a);g.addColorStop(.52,b);g.addColorStop(1,d);return g;
    }
    layer(62,10,'#944219',5,'#6735118c');
    layer(62,7,'#c7772c',4,'#874117');
    layer(62,4,'#eca453',4,'#bf6223');
    layer(62,0,grad('#ffeaae','#f2af5a','#ffd682'),4,'#fff0bc');
    layer(57,0,'#5a2b12',3,'#de8d39');
    layer(55,3,grad('#673016','#904323','#b66232'),3,'#672e13');
    c.save();diamond(c,0,2,54);c.clip();
    for(let i=0;i<340;i++){
      const x=random()*224-112, y=random()*112-56, sz=random()*6;
      oval(c,x,y,sz*1.6,sz*.85,random()<.5?'#56270e23':'#ffc27a1f');
    }
    for(let i=0;i<45;i++){
      const x=random()*216-108,y=random()*100-50,sz=1+random()**2*6;
      oval(c,x+1,y+sz*.35,sz*1.2,sz*.7,'#54230c94');
      oval(c,x,y,sz,sz*.65,random()<.65?'#b26437':'#c77942');
      oval(c,x-sz*.23,y-sz*.31,sz*.62,sz*.23,'#ffc7806e');
    }
    c.restore();return cv;
  }
  const soils=Array.from({length:6},(_,i)=>soil(i));
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam={x:836,y:470,z:1}, far=.91;
  let w,h,pixel,base,groundW,groundH,ready=false,playing=false,dirty=true;
  let game, gesture=null, hover=-1, lastFrame=0, lastTick=-1, bursts=[];
  const pointers = new Map();
  let farmer=null,flowers=[];
  function buildYard(keepPosition=false){
    const n=Farm.state.plots.length,g=grid(n),r=g.r;
    const rows=n>=15?4:3,cols=n>20?6:n>12?5:4;
    flowers=Array.from({length:cols*3},(_,i)=>({
      x:g.x-2*rows*r+2*r*(i+.5)/3-18, y:g.y+rows*r+r*(i+.5)/3+45,
      size:55+(i*17)%18
    }));
    const tiles=Farm.state.plots.map((_,i)=>tile(i,g));
    const paths=YardPaths(tiles,r,flowers,Farm.state.workshops);
    const home=rows===3?{x:377,y:518}:{x:346,y:527};
    const hero=Farm.state.hero;
    const prior=keepPosition?farmer?.inspect():null;
    farmer=TownFarmer(hero,images[hero+'-actions'],images[hero+'-turns'],paths,home,reduced,images.back,prior);
  }
  const coords = [];
  for(let r=0;r<3;r++) for(let col=0;col<4;col++) coords.push([col,r]);
  for(let r=0;r<3;r++) coords.push([4,r]);
  for(let col=0;col<5;col++) coords.push([col,3]);
  for(let r=0;r<4;r++) coords.push([5,r]);
  function grid(n=Farm.state?.plots.length||12){
    // 保持格心与地块顺序。开出新行列时，整块田统一适配河岸留白。
    const [x,y,r] = n<=12?[830,280,63]:n<=14?[792,280,58]:n<=20?[816,279,51]:[815,277,46];
    return {x,y,r};
  }
  function tile(i,g=grid()){
    const [col,row]=coords[i];
    return {x:g.x+2*g.r*(col-row),y:g.y+g.r*(col+row+1)};
  }
  const zoom=()=>base*cam.z;
  function screen({x,y}){return {x:(x-cam.x)*zoom()+w/2,y:(y-cam.y)*zoom()+h/2};}
  function world({x,y}){return {x:cam.x+(x-w/2)/zoom(),y:cam.y+(y-h/2)/zoom()};}
  function pick(p){
    const {x,y}=world(p),g=grid(),s=Farm.state;
    if(!s) return -1;
    const u=(x-g.x)/(2*g.r),v=(y-g.y)/g.r;
    const col=Math.floor((v+u)/2),row=Math.floor((v-u)/2);
    return coords.findIndex(([a,b],i)=>i<s.plots.length && a===col && b===row);
  }
  function isNext(p){
    const s=Farm.state;
    if(!s?.unlocks.expansion || s.plots.length===24) return false;
    const pos=world(p),g=grid(),a=tile(s.plots.length,g);
    return Math.abs(pos.x-a.x)*.5+Math.abs(pos.y-a.y)<=g.r;
  }
  function keepInBounds(){
    const dx=Math.max(0,(groundW-w/zoom())/2),dy=Math.max(0,(groundH-h/zoom())/2);
    cam.x=clamp(cam.x,836-dx,836+dx);cam.y=clamp(cam.y,470-dy,470+dy);dirty=true;
  }
  function reset(){Object.assign(cam,{x:836,y:470,z:1});dirty=true;}
  function scaleAt(z,p,anchor=world(p)){
    cam.z=clamp(z,far,2.25);
    cam.x=anchor.x-(p.x-w/2)/zoom();cam.y=anchor.y-(p.y-h/2)/zoom();keepInBounds();
  }
  function cancel(){pointers.clear();gesture=null;hover=-1;dirty=true;lastTick=-1;}
  function resize(){
    w=innerWidth;h=innerHeight;pixel=Math.min(2,devicePixelRatio||1);
    canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel);
    base=Math.min(w/1560,h/915);
    // 只在视口变化时确定地形范围。拉到最远也不越界，平移时河岸与庭院一同移动。
    groundW=Math.max(1672,w/base/far);groundH=Math.max(941,h/base/far);
    const ui=document.getElementById('ui');
    const safe=getComputedStyle(document.getElementById('play'));
    const left=parseFloat(safe.paddingLeft), top=parseFloat(safe.paddingTop);
    const width=w-left-parseFloat(safe.paddingRight), height=h-top-parseFloat(safe.paddingBottom);
    const s=Math.min(width/1330,height/850);
    ui.style.cssText='left:'+left+'px;top:'+top+'px;width:'+width/s+'px;height:'+height/s+'px;transform:scale('+s+')';
    cancel();keepInBounds();
  }
  function garden(c,t,intro){
    const gw=groundW, gh=groundH;
    c.drawImage(images.river,836-gw/2,470-gh/2,gw,gh);
    if(!reduced){
      for(let i=0;i<16;i++){
        const a=i*71.43%1, u=1124+415*a+Math.sin(i*47)*40, v=27+414*a+Math.cos(i*41)*38;
        if((v>205 && v<316) || i===12 || u>1455 && v>360) continue;
        const radius=8*Math.max(0,Math.sin(t/640+13*i))**4;
        if(radius>.6) glint(c,836+(u-836)*gw/1672,470+(v-470)*gh/941,radius);
      }
    }
    shade(c,397,283,311,109);
    sprite(c,'home',intro?278:416,intro?445:411,intro?566:563);
    shade(c,147,546,136,62);sprite(c,'glass',147,588,247);
    if(intro){
      sprite(c,'daisy',297,800,120);sprite(c,'daisy',374,809,78);
      sprite(c,'fence',579,845,300);
      sprite(c,'fence',1090,845,300,Infinity,true);
      sprite(c,'mailbox',1270,478,158);
    } else {
      sprite(c,'mailbox',1135,353,107);
      sprite(c,'fence',1555,835,213,Infinity,true);
    }
    for(const [x,y,sz] of [[20,676,96],[67,715,67],[450,827,103],[498,842,64],[1372,830,108],[1614,656,83],[1570,684,60],[691,259,58],[671,266,37]]){
      sprite(c,'daisy',x,y,sz);
    }
  }
  // 建筑的图像、名牌和点按共用世界坐标，缩放与移动不会改变命中位置。
  const sites = {
    mill: {x:1390,y:430,size:228},
    coop: {x:311,y:802,size:246},
    stove:{x:1492,y:693,size:204}
  };
  const markers={mill:{x:1245,y:385},coop:{x:315,y:703},stove:{x:1455,y:613}};
  function siteCenter(id){
    const {x,y,size}=sites[id];
    return screen(Farm.state.workshops[id]?{x,y:y-size*.44}:markers[id]);
  }
  function siteAt(p){
    const pos=world(p);
    return Object.keys(sites).find(id=>{
      if(!Farm.state.workshops[id]){
        const p=markers[id];
        return Math.abs(p.x-pos.x)<108 && Math.abs(p.y-pos.y)<55;
      }
      const {x,y,size}=sites[id], dx=Math.abs(pos.x-x), dy=y-pos.y;
      return (dx<=size*.48 && dy>=0 && dy<size*.92) || (dx<96 && dy>=-48 && dy<=22);
    });
  }
  function drawSites(c,t){
    for(const [id,{x,y,size}] of Object.entries(sites)){
      const jobs=Farm.state.workshops[id], job=jobs?.[0], built=!!jobs;
      const name=Farm.stations[id].name;
      if(!built){
        // 地图未建造时只放施工木牌，不绘制缩小图、半透明建筑或地基。
        const m=markers[id], width=94+name.length*30;
        c.save();c.translate(m.x,m.y);
        shade(c,0,48,54,11);
        c.fillStyle='#82431a';c.fillRect(-10,12,20,38);
        c.fillStyle='#d89040';c.fillRect(-6,13,9,34);
        c.beginPath();c.roundRect(-width/2,-29,width,60,19);
        const wood=c.createLinearGradient(0,-29,0,31);
        wood.addColorStop(0,'#fff9cc');wood.addColorStop(1,'#ffc966');
        c.fillStyle=wood;c.lineWidth=6;c.strokeStyle='#914714';c.fill();c.stroke();
        sprite(c,'shovel',-width/2+28,23,54,61);
        c.textAlign='center';c.textBaseline='middle';
        c.font='900 28px "PingFang SC",system-ui';c.fillStyle='#743812';
        c.fillText('建'+name,24,1);c.restore();
        continue;
      }
      c.save();c.translate(x,y);
      shade(c,0,-22,size*.57,size*.23);sprite(c,id,0,0,size);
      if(job && !reduced){
        if(id==='stove'){
          for(let n=0;n<3;n++){
            const u=(t/2000+n/3)%1;
            oval(c,-58+Math.sin(u*5)*11,-193-u*83,5+u*14,9+u*7,'rgba(255,251,222,'+(.8*(1-u))+')');
          }
        }else{
          for(let n=0;n<4;n++){
            const u=(t/950+n*.25)%1;
            glint(c,(id==='mill'?54:13)+n*15,-30-60*u,Math.sin(u*Math.PI)*10);
          }
        }
      }
      c.translate(0,10);
      const width=job?166:name.length*30+54;
      c.beginPath();c.roundRect(-width/2,-24,width,54,26);
      c.fillStyle='#7e421a';c.fill();c.translate(0,-4);
      c.beginPath();c.roundRect(-width/2,-24,width,52,25);
      const fill=c.createLinearGradient(0,-23,0,27);
      fill.addColorStop(0,'#fffef6');fill.addColorStop(1,'#ffe5aa');
      c.fillStyle=fill;c.fill();c.lineWidth=4;c.strokeStyle='#87471e';c.stroke();
      c.textAlign='center';c.textBaseline='middle';c.font='900 29px "PingFang SC",system-ui';
      c.fillStyle='#6a3514';
      if(job){
        sprite(c,job.item,-47,21,49,46);
        const left=Math.max(0,Farm.finish(job)-Date.now());
        c.fillText(Math.ceil(left/1000)+' 秒',23,0);
        c.fillStyle='#80bd1f';c.fillRect(-57,19,114*clamp(1-left/(1000*Farm.recipes[job.item].seconds),0,1),6);
      }else c.fillText(name,0,1);
      c.restore();
    }
  }
  function drawCrop(c,crop,x,y,r,left,index,t){
    c.save();c.translate(x,y);c.scale(r/64,r/64);
    if(!left){
      shade(c,0,22,71,26);
      const sway=reduced?0:Math.sin(t/480+index)*1.7;
      const wheat=crop==='wheat';
      sprite(c,crop+'Ripe',sway,34,130,wheat?132:112);
      if(!reduced) glint(c,45,-43,12*Math.max(0,Math.sin(t/400+index*2))**3);
    } else {
      const progress=1-left/(Farm.crops[crop].seconds*1000);
      const sz=24+progress*28;
      for (const [dx,dy,k] of [[-43,14,1],[43,14,.96],[0,33,1.02]]){
        shade(c,dx,dy,18,6);sprite(c,'shoot',dx,dy,sz*k);
      }
      // 倒计时在土面内，成熟后自动消失。
      c.fillStyle='#46220cd9';c.beginPath();c.roundRect(-39,-48,78,31,17);c.fill();
      c.fillStyle='#fff5cc';c.textAlign='center';c.textBaseline='middle';
      c.font='800 23px system-ui';c.fillText(Math.ceil(left/1000)+'s',0,-33);
      c.fillStyle='#c1ed44';c.fillRect(-27,-20,54*progress,3);
    }
    c.restore();
  }
  function field(c,t){
    const s=Farm.state, g=grid(), r=g.r, now=Date.now();
    const active=gesture?.kind==='tend'?gesture:null;
    const fields=s.plots.map((plant,i)=>({...tile(i,g),i,plant})).sort((a,b)=>a.y-b.y);
    for(const {x,y,i} of fields) {
      c.drawImage(soils[i%6],x-2.15625*r,y-1.0625*r,4.3125*r,2.375*r);
    }
    if(s.unlocks.expansion && s.plots.length<24){
      const {x,y}=tile(s.plots.length,g);
      c.save();diamond(c,x,y,r*.9);c.fillStyle='#71932886';c.fill();
      c.strokeStyle='#fffac6';c.lineWidth=5;c.setLineDash([11,8]);c.stroke();c.restore();
      const rad=r*.53;
      oval(c,x,y+4,rad,rad,'#694019');
      oval(c,x,y,rad,rad,'#fffae2');oval(c,x,y,rad-4,rad-4,'#7ac82b');
      c.fillStyle='white';c.fillRect(x-4,y-rad*.55,8,rad*1.1);c.fillRect(x-rad*.55,y-4,rad*1.1,8);
    }
    for(const {x,y,i,plant} of fields){
      const preview=active?.ids.has(i);
      if (preview || i===hover) {
        diamond(c,x,y,r*.94);c.fillStyle=preview?'#ffe27380':'#ffe99635';c.fill();
        c.lineWidth=6;c.lineJoin='round';c.strokeStyle='#fff9bb';c.stroke();
      }
      if(plant) drawCrop(c,plant.crop,x,y,r,Farm.remaining(plant,now),i,t);
      else if(preview) sprite(c,'shoot',x,y+14,r*.94);
    }
    for(const {x,y,size} of flowers)sprite(c,'daisy',x,y,size);
    const pos=farmer.inspect();
    const dim=(active||hover>=0) && fields.some(p=>Math.abs(p.x-pos.x)<115 && pos.y>p.y && pos.y<p.y+213);
    farmer.draw(c,t,{shade,oval,glint},dim);
  }
  function celebrate(ids,type,before){
    const start=performance.now();
    if(type==='buy'){
      bursts=[];buildYard(true);
    }else{
      farmer.go(tile(ids[0]),type);
    }
    for(const [index,i] of ids.entries()){
      const {x,y}=tile(i);
      bursts.push({x,y,start,type,crop:before?.[i]?.crop,delay:Math.min(index*46,210)});
    }
    dirty=true;
  }
  function effects(c,t){
    bursts=bursts.filter(b=>t-b.start<1040);
    if(reduced || !bursts.length)return;
    // 飞行终点取自屏幕上的仓库，缩放、平移和安全区都不会让收成飞偏。
    let dest;
    if(bursts.some(b=>b.type==='harvest')){
      const goal=document.querySelector('#warehouse canvas').getBoundingClientRect();
      dest=world({x:goal.x+goal.width/2,y:goal.y+goal.height/2});
    }
    for(const {x,y,start,type,crop,delay} of bursts){
      const u=clamp((t-start)/800,0,1);
      c.save();c.globalAlpha=1-u*u;
      for(let j=0;j<6;j++){
        const a=j*1.047;
        const dx=x+Math.cos(a)*(12+u*85),dy=y+Math.sin(a)*u*46-26-u*27;
        if(type==='water'||type==='plant'){
          oval(c,dx,dy+u*42,4.3,6.9,type==='plant'?'#efac32':'#52cafa');
          oval(c,dx-1,dy+u*42-2,2.6,3.4,type==='plant'?'#ffffa9':'#e0fcff');
        }else glint(c,dx,dy,Math.sin(u*Math.PI)*14);
      }
      if(type==='harvest'){
        c.font='900 42px system-ui';c.textAlign='center';c.lineWidth=7;
        c.strokeStyle='#773612';c.fillStyle='#fff59e';
        c.strokeText('+1',x+21,y-90*u);c.fillText('+1',x+21,y-90*u);
        const f=clamp((t-start-delay)/730,0,1);
        if(f<1){
          const travel=f*f, lift=Math.sin(f*Math.PI);
          const px=x-34+(dest.x-x+34)*travel, py=y+(dest.y-y)*travel-154*lift;
          c.globalAlpha=Math.min(1,(1-f)*8);
          sprite(c,crop,px,py,60+22*lift);
          glint(c,px+34,py-30,lift*9);
        }
      }
      c.restore();
    }
  }
  function petals(c,t){
    if(reduced) return;
    // 落瓣从树冠飘到小径，始终避开耕作区。
    for(let i=0;i<10;i++){
      const u=(t/(3900+450*(i%4))+i*.413)%1;
      const x=740+(i*79)%193+Math.sin(u*5+i)*28+u*66;
      c.save();c.translate(x,58+u*184);c.rotate(i+u*5);
      c.globalAlpha=Math.sin(u*Math.PI);
      oval(c,0,0,6,2.8,'#ff95ac');oval(c,1,-.7,4.7,1.8,'#ffebf1');c.restore();
    }
  }
  function paint(t){
    if(!ready || document.hidden) return;
    const now=Math.floor(Date.now()/250);
    if(playing && now!==lastTick){game.tick();lastTick=now;if(reduced)dirty=true;}
    if(!dirty && (reduced||!playing||(!farmer.active() && t-lastFrame<40))) return;
    lastFrame=t;dirty=false;
    const z=zoom()*pixel;
    ctx.setTransform(z,0,0,z,canvas.width/2-cam.x*z,canvas.height/2-cam.y*z);
    garden(ctx,t,!playing);
    if(playing){drawSites(ctx,t);field(ctx,t);effects(ctx,t);petals(ctx,t);}
    else {
      for(let row=0;row<3;row++) for(let a=0;a<3;a++){
        const x=1344+(a-row)*93, y=520+46.5*(row+a);
        ctx.drawImage(soils[a+row],x-100,y-49,200,110);
        drawCrop(ctx,['wheat','tomato','carrot'][row],x,y,46,0,0,0);
      }
    }
  }
  function loop(t){paint(t);requestAnimationFrame(loop);}

  const point=e=>({x:e.clientX,y:e.clientY});
  const distance=(p,q)=>Math.hypot(p.x-q.x,p.y-q.y);
  const middle=(p,q)=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});
  function enabled(){return playing && !game.blocked();}
  // 一指从哪个表面起手就归哪个表面。第二指即使落在按钮上也撤销预览。
  // 缩放中替换触点时重设基准，最后一指抬起前不会变回耕作或单击。
  function pinch(){
    const [a,b]=pointers.values();
    gesture={kind:'pinch',anchor:world(middle(a,b)),z:cam.z,d:Math.max(1,distance(a,b))};
    lastTick=-1;
  }
  function begin(e){
    if(!enabled() || e.button!==0 || (!pointers.size && e.target!==canvas))return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    const p=point(e);
    pointers.set(e.pointerId,p);hover=-1;dirty=true;
    if(pointers.size>=2){pinch();return;}
    if(e.pointerType==='touch' && !e.isPrimary){gesture={kind:'ignore'};return;}
    const id=pick(p);
    if(id<0){
      gesture={kind:'pan',start:p,anchor:world(p),plus:isNext(p),site:siteAt(p),drag:false};
    }else{
      const plant=Farm.state.plots[id];
      gesture={kind:'tend',last:p,ids:new Set(),mode:plant?'harvest':'plant',first:id,crop:game.selected()};
      collect(p);
    }
  }
  function pan(p){
    const g=gesture;
    if(distance(p,g.start)>6)g.drag=true;
    if(g.drag)scaleAt(cam.z,p,g.anchor);
  }
  function collect(p){
    const g=gesture;
    // 按格高插值，快速划动也覆盖中间格。同一次手势只执行一种操作。
    const steps=Math.max(1,Math.ceil(distance(p,g.last)/(grid().r*zoom()*.28)));
    for(let j=1;j<=steps;j++){
      const sample={x:g.last.x+(p.x-g.last.x)*j/steps,y:g.last.y+(p.y-g.last.y)*j/steps};
      const id=pick(sample);
      if(id<0 || g.ids.has(id)) continue;
      if(id!==g.first){
        // 拖动时只擦过邻格的尖角不算进入，点击仍覆盖整格。
        const pos=world(sample),center=tile(id);
        if(Math.abs(pos.x-center.x)/2+Math.abs(pos.y-center.y) > grid().r*.88)continue;
      }
      const plant=Farm.state.plots[id];
      if(g.mode==='harvest'?plant && !Farm.remaining(plant):!plant) g.ids.add(id);
    }
    g.last=p;lastTick=-1;
  }
  function preview(){
    if(gesture?.kind!=='tend')return null;
    return {length:gesture.ids.size,crop:gesture.crop,mode:gesture.mode};
  }
  function move(e){
    if(!enabled())return;
    const p=point(e);
    if(!pointers.has(e.pointerId)){
      if(!gesture && e.pointerType==='mouse'){
        const i=pick(p);if(i!==hover){hover=i;dirty=true;}
        canvas.style.cursor=i>=0||isNext(p)||siteAt(p)?'pointer':'grab';
      }
      return;
    }
    pointers.set(e.pointerId,p);dirty=true;
    if(gesture.kind==='pinch'){
      const [a,b]=pointers.values();
      if(b)scaleAt(gesture.z*distance(a,b)/gesture.d,middle(a,b),gesture.anchor);
    }else if(gesture.kind==='pan')pan(p);
    else if(gesture.kind==='tend'){
      for(const sample of e.getCoalescedEvents?.()||[])collect(point(sample));
      collect(p);
    }
  }
  function end(e){
    if(!pointers.delete(e.pointerId))return;
    dirty=true;lastTick=-1;
    if(pointers.size>=2){pinch();return;}
    if(pointers.size){gesture={kind:'ignore'};return;}
    const g=gesture,p=point(e);
    if(g.kind==='tend' && enabled()){
      collect(p);gesture=null;
      game.tend(g.mode,[...g.ids],g.crop,g.first);
    }else if(g.kind==='pan' && enabled()){
      pan(p);gesture=null;
      if(!g.drag){
        if(g.plus)game.expand();
        else if(g.site)game.workshop(g.site);
        else farmer.go(g.anchor);
      }
    }else gesture=null;
  }
  async function init(callbacks){
    game=callbacks;
    resize();
    window.addEventListener('resize',resize);
    window.addEventListener('blur',cancel);
    document.addEventListener('visibilitychange',()=>{cancel();lastTick=-1;});
    await Promise.all(['river','home','garden','produce','workshops','neighbors','tools','henhouse','girl-actions','boy-actions','back','boy-turns','girl-turns','boy','girl','logo'].map(async name=>{
      const img=images[name]=new Image();
      img.src='assets/'+name+'.png';
      await img.decode();
    }));
    document.addEventListener('pointerdown',begin,true);
    // 触屏在 pointerup 打开面板后可能把兼容鼠标点击发给刚出现的按钮或遮罩。
    canvas.addEventListener('touchend',e=>{if(e.cancelable)e.preventDefault();},{passive:false});
    canvas.addEventListener('pointermove',move);
    canvas.addEventListener('pointerup',end);
    canvas.addEventListener('pointercancel',cancel);
    canvas.addEventListener('lostpointercapture',e=>{if(pointers.has(e.pointerId))cancel()});
    canvas.addEventListener('pointerleave',()=>{hover=-1;dirty=true;});
    canvas.addEventListener('wheel',e=>{
      if(!enabled())return;
      e.preventDefault();cancel();
      scaleAt(cam.z*Math.exp(-e.deltaY*(e.deltaMode ? .05 : .0017)),point(e));
    },{passive:false});
    ready=true;loop(performance.now());
  }
  function show(state){
    cancel();reset();bursts=[];playing=!!state;
    if(playing)buildYard();else farmer=null;
    paint(performance.now());
  }
  window.Qingwan=Object.freeze({init,icons,show,reset,cancel,celebrate,preview,center:i=>screen(tile(i)),
    site:siteCenter, rebuild:()=>{buildYard(true);dirty=true;},sprite,actor:()=>farmer?.inspect()});
})();

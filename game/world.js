// 晴湾小镇 · 世界坐标为等距投影，屏幕坐标只在镜头和指针入口处转换。
(() => {
  'use strict';
  const H=window.Homestead;
  const canvas = document.querySelector('#world');
  const ctx = canvas.getContext('2d', {alpha:false});
  const images = {};
  const frames = {
    ...Boulevard.frames,...Quay.frames,...SunbayDay.frames,
    apple:[0,0,679,705,'trees'],cherry:[684,0,774,707,'trees'],hedge:[1460,25,712,648,'trees'],
    road:[0,0,224,224,'road'], cottage:[0,10,705,579,'yard'],
    house1:[20,245,680,610,'houses'],house2:[0,120,813,780,'villa'],house3:[0,0,1536,1024,'manor'],
    pavilion:[1040,0,485,502,'court'],teaSet:[18,4,490,488,'court'],orange:[548,514,460,488,'court'],
    flowers:[22,552,486,424,'court'],gateLight:[1094,520,314,476,'court'],
    well:[570,8,382,465,'court'],pink:[625,656,624,523,'yard'],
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
      const id=a.dataset.art;
      if(Farm.state&&Farm.projects.some(project=>project.id===id)){
        a.width=a.height=224;
        TownArt.paint(a.getContext('2d'),id,TownArt.rank(id,3),112,204,187,0,{reduced:true});
        continue;
      }
      if(Farm.state&&ProductionArt.frames[id]){
        const level=Farm.tiersOf(Farm.state,id)||1;
        window.Qingwan.portrait(a,id,level);continue;
      }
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
  let reduced=SunbayComfort.reduced;
  const cam={x:836,y:470,z:1}, far=.81;
  let w,h,pixel,base,groundW,groundH,ready=false,playing=false,dirty=true;
  let game, gesture=null, hover=-1, lastFrame=0, lastTick=-1, bursts=[];
  const pointers = new Map();
  // 画面仍按中景取景，地标在缺口屏避开安全边距和底栏。绘制与点击共用同一坐标。
  let margins;
  function fitTag(p,half,workshop=false,river=false){
    const {left,right,bottom,scale}=margins;
    const q=screen(p),z=zoom();
    if(river&&q.y>=-4&&q.x<right+50){
      const low=margins.top+(q.x>right-460*scale?237:131)*scale+31*z;
      if(q.y<low)return {x:p.x+(clamp(q.x,left+half*z+4,right-half*z-4)-q.x)/z,y:p.y+(low-q.y)/z};
    }
    const side=workshop&&q.y>bottom-405*scale?207*scale:0;
    const bar=q.x<(left+right)/2?198:168;
    // 只微调靠边名牌，平移时不能把画外建筑的牌子钉在屏幕上。
    const shift=(d,limit)=>clamp(d/z,-limit,limit);
    return {
      x:p.x+shift(clamp(q.x,left+side+half*z+4,right-half*z-4)-q.x,140),
      y:p.y+(workshop?shift(Math.min(0,bottom-bar*scale-34*z-q.y),125):0)
    };
  }
  const docks=()=>Quay.quay({fitTag,sprite,shade,glint,sign,images,oval,reduced,pathStone});
  let quay=docks();
  function motion(value){
    if(value===reduced)return;
    reduced=value;
    const away=quay.inside(),street=quay.abroad(),crossing=quay.crossing();
    quay=docks();
    if(playing){
      buildYard(true);
      if(away)quay.enter(street);
      if(crossing)quay.depart();
    }
    bursts=[];dirty=true;
  }
  function goBridge(){return farmer.go(H.entry(Farm.state.layout,'bridge'));}
  function travel(mode){
    if(!quay.inside()&&!quay.crossing())homeCamera={...cam};
    cancel();reset();
    if(mode==='parade'){
      quay.depart();
      Object.assign(cam,{x:1295,y:232,z:2.12});
      keepInBounds();
    }else if(mode==='market'||mode==='street'){quay.enter(mode==='street');reset();}
    else{
      quay.leave();
      if(homeCamera){Object.assign(cam,homeCamera);keepInBounds();}
    }
  }
  let doorway=null,homeCamera=null,farmer=null,buildings=[],faded=[];
  function buildYard(keepPosition=false,door=null){
    const {plots,hero,layout,workshops}=Farm.state,n=plots.length;
    const garden=Farm.garden(Farm.state),occupied={...workshops,glass:garden.stage===2};
    const area=H.field(n,layout),paths=H.navigation(layout,occupied,n);
    buildings=H.sites(layout,occupied).filter(s=>s.id!=='glass'||garden.stage).sort((a,b)=>a.y-b.y);
    for(const s of buildings){
      if(s.id==='home'){DistrictArt.home(s,layout);continue}
      if(s.built&&s.id==='glass'){
        s.rank=TownArt.rank('glass',Farm.tiersOf(Farm.state,'glass'));
        s.size=[182,227,282,301,323][s.rank-1];s.height=s.size*.9;continue;
      }
      if(s.built&&s.id==='coop'){
        s.rank=TownArt.rank(s.id,Farm.tiersOf(Farm.state,s.id));
        s.size=[220,249,279,302,328][s.rank-1];s.height=s.size*.78;continue;
      }
      if(s.built&&s.id==='mill'){
        s.rank=TownArt.rank(s.id,Farm.tiersOf(Farm.state,s.id));
        s.size=[207,244,280,301,328][s.rank-1];s.height=s.size*[.87,.78,.72,.73,.71][s.rank-1];continue;
      }
      if(s.built&&s.id==='stove'){
        s.rank=TownArt.rank(s.id,Farm.tiersOf(Farm.state,s.id));
        s.size=[174,210,260,282,302][s.rank-1];s.height=s.size*.84;continue;
      }
      const upgrade=s.built&&ProductionArt.frames[s.id]?.[Farm.tiersOf(Farm.state,s.id)-1];
      if(upgrade){s.size=upgrade[4];s.height=s.size*upgrade[3]/upgrade[2];continue}
      const [,,w,h]=frame(s.art);
      s.height=s.id==='home'?[0,226,373,316][H.look(layout)]:s.size*h/w;
    }
    farmer=TownFarmer(hero,images[hero+'-actions'],images[hero+'-turns'],paths,area.spawn,reduced,images.back,door||(keepPosition?farmer?.inspect():null));
  }
  const coords=H.coords;
  const grid=()=>H.grid(Farm.state?.plots.length||12,Farm.state?.layout);
  const tile=(i,g=grid())=>H.tile(i,g);
  const zoom=()=>quay.inside()?Math.min(w/1500,h/895)*cam.z:base*cam.z;
  function screen({x,y}){return {x:(x-cam.x)*zoom()+w/2,y:(y-cam.y)*zoom()+h/2};}
  function world({x,y}){return {x:cam.x+(x-w/2)/zoom(),y:cam.y+(y-h/2)/zoom()};}
  function pick(p){
    const {x,y}=world(p),g=grid(),s=Farm.state;
    if(!s) return -1;
    const u=(x-g.x)/(2*g.r),v=(y-g.y)/g.r;
    const col=Math.floor((v+u)/2),row=Math.floor((v-u)/2);
    return coords.findIndex(([a,b],i)=>i<s.plots.length && (g.court?a===row&&b===col:a===col&&b===row));
  }
  function isNext(p){
    const s=Farm.state;
    if(!s?.unlocks.expansion || s.plots.length===24) return false;
    const pos=world(p),g=grid(),a=tile(s.plots.length,g);
    return Math.abs(pos.x-a.x)*.5+Math.abs(pos.y-a.y)<=g.r;
  }
  function keepInBounds(){
    if(quay.inside()){
      const dx=Math.max(0,835-w/zoom()/2),dy=Math.max(0,469-h/zoom()/2);
      cam.x=clamp(cam.x,836-dx,836+dx);cam.y=clamp(cam.y,470-dy,470+dy);dirty=true;
      return;
    }
    const dx=Math.max(0,(groundW-w/zoom())/2),dy=Math.max(0,(groundH-h/zoom())/2);
    cam.x=clamp(cam.x,836-dx,836+dx);cam.y=clamp(cam.y,470-dy,470+dy+(playing?890:0));dirty=true;
  }
  // Compute the optical center once. Rendering and hit tests still share a single affine transform.
  function frameYard(s){
    if(!s?.layout.court||quay.inside())return {x:836,y:470,z:1};
    const n=s.plots.length,z=far;
    // Reserve the bottom tray while keeping the north bridge on screen.
    const bottom=Math.max(...s.plots.map((_,i)=>tile(i).y));
    const tray=margins.bottom-177*margins.scale;
    const target=bottom+38-(tray-h/2)/(base*z);
    const offset=margins?(margins.left+margins.right-w)/2:0;
    return {x:836-offset/(base*z),y:n<=4?640:clamp(target,675,788),z};
  }
  function reset(){
    const s=Farm.state;
    Object.assign(cam,frameYard(s));keepInBounds();
  }
  function frameFields(){
    const s=Farm.state;
    if(!s.layout.court||quay.inside())return reset();
    const field=s.plots.map((_,i)=>tile(i));
    const y=Math.max(990,(Math.min(...field.map(q=>q.y))+Math.max(...field.map(q=>q.y)))/2+48);
    const x=836-(margins.left+margins.right-w)/(2*base);
    Object.assign(cam,{x,y,z:1});keepInBounds();
  }
  function scaleAt(z,p,anchor=world(p)){
    cam.z=clamp(z,far,2.25);
    cam.x=anchor.x-(p.x-w/2)/zoom();cam.y=anchor.y-(p.y-h/2)/zoom();keepInBounds();
  }
  let panelUntil=0;
  function cancel(panel){
    if(panel===true)panelUntil=performance.now()+100;
    gesture?.handle?.rollback?.();
    pointers.clear();gesture=null;hover=-1;dirty=true;lastTick=-1;
  }
  let lite=false;
  function quality(value){
    if(value===lite)return;
    lite=value;resize();dirty=true;
  }
  function resize(){
    w=innerWidth;h=innerHeight;pixel=Math.min(lite?1:2,devicePixelRatio||1);
    canvas.width=Math.round(w*pixel);canvas.height=Math.round(h*pixel);
    base=Math.min(w/1560,h/915);
    // 只在视口变化时确定地形范围。拉到最远也不越界，平移时河岸与庭院一同移动。
    terrain=null;yardLayer=null;
    groundW=Math.ceil(w/base/far)+440;groundH=Math.ceil(h/base/far)+224;
    const ui=document.getElementById('ui');
    const safe=getComputedStyle(document.getElementById('play'));
    const left=parseFloat(safe.paddingLeft), top=parseFloat(safe.paddingTop);
    const width=w-left-parseFloat(safe.paddingRight), height=h-top-parseFloat(safe.paddingBottom);
    const s=Math.min(width/1330,height/850);
    margins={top,left,right:left+width,bottom:top+height,scale:s};
    ui.style.cssText='left:'+left+'px;top:'+top+'px;width:'+width/s+'px;height:'+height/s+'px;transform:scale('+s+');--hit:'+Math.max(78,Math.ceil(44/s))+'px';
    cancel();keepInBounds();
  }
  function garden(c){
    c.drawImage(images.river,836-groundW/2,470-groundH/2,groundW,groundH);
    shade(c,339,365,211,89);sprite(c,'cottage',304,461,485);
    shade(c,147,546,136,62);sprite(c,'glass',147,588,247);
    sprite(c,'daisy',297,800,120);sprite(c,'daisy',374,809,78);
    sprite(c,'fence',579,845,300);
    sprite(c,'fence',1090,845,300,Infinity,true);
    sprite(c,'mailbox',1270,478,158);
  }
  // 河湾原画的桥、河岸、道路始终固定在世界坐标。向南延展草坡，宽屏仅补全边缘。
  let terrain;
  function ground(){
    if(terrain)return terrain;
    terrain=offscreen(1672,1841);
    const c=terrain.getContext('2d'),img=images.river;
    c.drawImage(img,0,0,1672,742,0,0,1672,742);
    // 在同一接缝上交替翻转草纹，树篱和花带盖住两侧边界。
    for(let k=0;k<10;k++){
      c.save();c.translate(0,742+k*90);
      if(k%2===0){c.translate(0,90);c.scale(1,-1);}
      c.drawImage(img,0,652,1672,90,0,0,1672,90);
      c.restore();
    }
    c.drawImage(img,0,742,1672,199,0,1642,1672,199);
    for(let i=0;i<12;i++){
      for(let side=0;side<2;side++){
        const x=side?1660:16,y=816+78*i+side*28;
        const tree=i%3===1;
        sprite(c,tree?((i+side)%2?'apple':'cherry'):'hedge',x,y,tree?266:157,Infinity,!!side);
        if(i%3!==0)sprite(c,i%2?'pink':'daisy',x+(side?-1:1)*93,y-6,54+i%5*8);
      }
    }
    for(let i=0;i<14;i++){
      sprite(c,i%4?'hedge':'apple',i*138-32,1810+i%2*36,226);
    }
    // 边缘只拉伸树冠和水面，草地与桥头不会随设备宽高比移动。
    const padX=Math.ceil(Math.max(0,groundW/2/1.1-836)),padY=Math.ceil(Math.max(0,groundH/2/1.1-470));
    const bg=offscreen(1672+padX*2,1841+padY*2),g=bg.getContext('2d');
    const column=[0,220,1452,1672],row=[0,113,1728,1841];
    const toX=[0,220+padX,1452+padX,bg.width],toY=[0,113+padY,1728+padY,bg.height];
    for(let j=0;j<3;j++)for(let i=0;i<3;i++){
      g.drawImage(terrain,column[i],row[j],column[i+1]-column[i],row[j+1]-row[j],
        toX[i],toY[j],toX[i+1]-toX[i],toY[j+1]-toY[j]);
    }
    terrain={bg,padX,padY};
    return terrain;
  }
  let yardLayer=null;
  // 固定镜头下合并草地、院墙与地界，移动或编辑时直接画，水光和人物仍逐帧更新。
  function landscape(c,t){
    const l=Farm.state.layout,edit=game.edit(),z=zoom()*pixel;
    const key=[cam.x,cam.y,z,canvas.width,canvas.height].join('/');
    const fixed=!edit&&!gesture&&!quay.crossing();
    const base=target=>{
      target.save();target.translate(836,470);target.scale(1.1,1.1);target.translate(-836,-470);
      const {bg,padX,padY}=ground();
      target.drawImage(bg,-padX,-padY);target.restore();
      if(l.court)court.back(target,l,buildings.find(s=>s.id==='mill'));
      plotLand(target,edit);
    };
    if(!fixed)base(c);
    else{
      if(!yardLayer)yardLayer={image:offscreen(canvas.width,canvas.height)};
      if(yardLayer.key!==key||yardLayer.layout!==l||yardLayer.sites!==buildings){
        const a=yardLayer.image.getContext('2d');
        a.setTransform(c.getTransform());base(a);
        Object.assign(yardLayer,{key,layout:l,sites:buildings});
      }
      c.save();c.resetTransform();c.drawImage(yardLayer.image,0,0);c.restore();
    }
    c.save();c.translate(836,470);c.scale(1.1,1.1);c.translate(-836,-470);
    if(!reduced)for(let i=0;i<16;i++){
      const a=i*71.43%1, u=1124+415*a+Math.sin(i*47)*40, v=27+414*a+Math.cos(i*41)*38;
      if((v>205&&v<316)||i===12||u>1455&&v>360)continue;
      const radius=8*Math.max(0,Math.sin(t/640+13*i))**4;
      if(radius>.6)glint(c,u,v,radius);
    }
    c.restore();
  }
  function sign(c,x,y,text){
    c.save();c.translate(x,y);
    c.font='900 27px "PingFang SC",system-ui';
    const width=c.measureText(text).width+48;
    c.fillStyle='#60320dd6';c.beginPath();c.roundRect(-width/2,-26,width,52,24);c.fill();
    c.lineWidth=3;c.strokeStyle='#ffe695';c.stroke();c.textAlign='center';
    c.fillStyle='#fff5cb';c.textBaseline='middle';c.fillText(text,0,1);c.restore();
  }
  function pathStone(c,x,y){
    c.save();c.translate(x,y);c.scale(1,.5);c.rotate(Math.PI/4);
    for(let j=0;j<2;j++)for(let i=0;i<2;i++){
      const a=(i-1)*39.6,b=(j-1)*39.6;
      for(const [lift,color] of [[4,'#995938'],[0,'#fff0c5'],[3,(i+j)%2?'#efc186':'#ffd9a0']]){
        c.beginPath();c.roundRect(a+.6,b+lift,38,37,6);c.fillStyle=color;c.fill();
      }
      oval(c,a+11,b+10,6,1.8,'#ffedba');
      oval(c,a+31,b+28,3,2,'#dca675');
    }
    c.restore();
  }
  function colorArea(c,poly,fill,edge,solid=false){
    c.save();c.beginPath();for(const p of poly)c.lineTo(p.x,p.y);c.closePath();
    c.fillStyle=fill;c.fill();
    if(edge){c.strokeStyle=edge;c.lineWidth=solid?4:3;c.setLineDash(solid?[]:[10,7]);c.stroke();}
    c.restore();
  }
  function plotLand(c,edit){
    const l=Farm.state.layout, limit=H.limit(l),grow=edit?.cmd.kind==='expand';
    const next=grow&&H.limit(l,l.land+1);
    if(limit<1650){
      c.save();c.fillStyle='#38551a59';c.fillRect(-84,next||limit,1850,1910-(next||limit));c.restore();
      if(next)colorArea(c,[{x:48,y:limit},{x:1624,y:limit},{x:1624,y:next},{x:48,y:next}],'#cfff6966','#ffffd5');
      const border=next||limit;
      for(let i=0;i<10;i++){
        const x=88+i*167;
        sprite(c,i%3===1?'cherry':i%3?'apple':'hedge',x,border+295+i%3*30,266+i%4*27);
      }
      for(let i=0;i<11;i++){
        const x=80+i*152;
        if(i!==5)sprite(c,'fence',x,border+100,148,Infinity,!!(i%2));
        if(i%2===0)sprite(c,i%4?'pink':'daisy',x+48,border+91,87);
      }
      sign(c,840,border+42,next?'新地界':'南坡草地 · 布置里扩地');
    }
    if(!edit)return;
    colorArea(c,[{x:48,y:128},{x:1624,y:128},{x:1624,y:limit},{x:48,y:limit}],'#f7ff9722','#fffdb8');
    colorArea(c,l.court?H.field(24,l).rim:H.reserve,'#71432840','#fff0a4');
    colorArea(c,H.bridge,'#76361fa6','#fff7db');
    sign(c,1330,257,(Farm.state.town.bridge?'花桥':'旧桥')+' · 固定');
    if(edit.cmd.kind==='paint'||edit.map){
      c.save();c.beginPath();c.rect(48,128,1576,limit-128);c.clip();c.lineWidth=2;c.strokeStyle='#fffece8a';c.beginPath();
      for(let i=-32;i<=32;i++){
        const y=928+56*i;
        c.moveTo(48,y-396);c.lineTo(1624,y+392);c.moveTo(48,y+396);c.lineTo(1624,y-392);
      }
      c.stroke();c.restore();
    }
  }
  const marker=s=>fitTag(s.id==='coop'?{x:s.x,y:s.y-37}:s.id==='stove'?{x:s.x-22,y:s.y-27}:{x:s.x,y:s.y-12},100,true);
  const nameplate=s=>fitTag({x:s.x,y:s.base+10},83,true);
  function siteCenter(id){
    if(Farm.residents[id]&&!quay.abroad()){
      const actor=SunbayDay.center(id,quay.inside());
      return actor?screen(actor):null;
    }
    const publicPlace=quay.center(id);
    if(publicPlace)return screen(publicPlace);
    const s=buildings.find(s=>s.id===id);
    if(!s)return null;
    return screen(s.built?{x:s.x,y:s.base-s.size*.43}:marker(s));
  }
  const deliveries=new Map();
  let feeding=false;
  function showFeeding(){
    if(!feeding)return;
    feeding=false;
    if(!playing||quay.inside())return;
    const yard=Farm.state.layout,gate=H.entry(yard,'coop');
    if(!gate||!farmer.go(gate,'feed'))return;
    // 只在鸡舍门前被底栏挡住时上移画面，保持缩放。
    const feet=screen(gate),limit=h-Math.min(110,h*.28);
    if(feet.y>limit){cam.y+=(feet.y-limit)/zoom();keepInBounds()}
    dirty=true;
  }
  function delivered(items,amount=0){
    if(items.includes('egg'))feeding=true;
    for(const item of items){
      const station=Farm.recipes[item]?.station;
      if(station)deliveries.set(station,{item,amount,until:performance.now()+9000});
    }
    dirty=true;
  }
  function showLabel(s){
    return deliveries.get(s.id)?.until>performance.now()||!s.built||game.edit()||!document.getElementById('hud').classList.contains('compact')
      ||Farm.state.workshops[s.id]?.length||s.id==='glass'&&Farm.state.garden?.pots?.some(p=>p&&Farm.ripens(p)<=Date.now());
  }
  // The same bottom edge orders scenery and resolves overlapping click targets.
  function frontage(s,x){
    return s.kind?s.y:s.base-Math.min(s.r,Math.abs(s.x-x)/2);
  }
  function crown(c,s,pos){
    const top=s.y-s.w*1.08,split=s.y-s.w*.18;
    const hides=pos.y<s.y&&pos.y>top&&Math.abs(pos.x-s.x)<s.w*.48;
    if(!hides){sprite(c,s.art,s.x,s.y,s.w);return}
    for(const [a,b,alpha] of [[top-50,split,.29],[split,s.y+4,.85]]){
      c.save();c.beginPath();c.rect(s.x-s.w,a,2*s.w,b-a);c.clip();c.globalAlpha=alpha;
      sprite(c,s.art,s.x,s.y,s.w);c.restore();
    }
  }
  const counter=s=>s.size*(s.rank>=4?.68:.58);
  function storePreview(){
    const rank=TownArt.rank('warehouse',0);
    if(!rank||game.edit()||buildings.some(s=>Math.abs(s.x-164)<215&&Math.abs(s.y-752)<192))return null;
    const size=170+rank*20;
    return {id:'warehouse',rank,size,x:164,y:752,r:46,base:798,built:true,height:size*.9};
  }
  function siteAt(p){
    const pos=world(p);
    const door=H.entry(Farm.state.layout,'home');
    // 门前地面仍可走，抵达后再点才进入，避免截断改道。
    if(door&&distance(p,screen(door))<22&&!farmer.active()&&distance(door,farmer.inspect())<10)return 'home';
    const store=storePreview();
    if(store&&Math.abs(pos.x-store.x)<store.size*.42&&pos.y<store.base&&pos.y>store.base-store.height)return store.id;
    const stove=buildings.find(s=>s.id==='stove');
    if(stove&&Farm.kitchen(Farm.state).stall&&Math.abs(pos.x-stove.x-counter(stove))<73&&
      pos.y<=stove.base+39&&pos.y>stove.base-85)return 'stall';
    // 先检查名牌和木牌，再按从前到后的顺序检查实体。
    const ordered=buildings.slice().sort((a,b)=>frontage(b,pos.x)-frontage(a,pos.x));
    for(const s of ordered){
      if(Farm.state.layout.court&&screen(s).y>h+20)continue;
      if(!s.built){
        const m=marker(s);
        if(Math.abs(m.x-pos.x)<104&&Math.abs(m.y-pos.y)<54)return s.id;
      }else if((s.id==='glass'||H.stations.includes(s.id))&&showLabel(s)){
        const m=nameplate(s);
        if(Math.abs(m.x-pos.x)<89&&Math.abs(m.y-pos.y)<30)return s.id;
      }
    }
    for(const s of ordered){
      if(!s.built)continue;
      const dx=Math.abs(pos.x-s.x),dy=s.base-pos.y;
      if(s.id==='home'){
        if(dx<s.size*.35&&dy< s.height*.86&&dy>35)return s.id;
      }else if(s.id==='well'||s.id==='pavilion'){
        if(dx<s.size*.42&&dy>=0&&dy<s.height*(s.id==='well'?.85:.53))return s.id;
      }else if(dx<s.size*.46&&dy>=0&&dy<=s.height*.94)return s.id;
    }
    return SunbayDay.hit(pos,false);
  }
  const court=SunbayCourt({sprite,shade,oval,offscreen});
  function drawStall(c,t,x,y){
    const level=TownArt.rank('stall',Farm.tiersOf(Farm.state,'stall'));
    TownArt.paint(c,'stall',level,x,y,[110,136,154,172,191][level-1],t,{reduced});
  }
  function drawSite(c,t,s,fade){
    const {id,x,base:y,size}=s;
    if(Math.abs(cam.x-x)>w/(2*zoom())+size||Math.abs(cam.y-y)>h/(2*zoom())+size*1.6)return;
    const job=Farm.state.workshops[id]?.[0];
    c.save();c.translate(x,y);c.globalAlpha=fade;
    shade(c,0,-s.r*.65,size*.56,size*.19);
    if(id==='home')DistrictArt.drawHome(c,s,t,fade,reduced);
    else if(id==='glass'||id==='warehouse')TownArt.paint(c,id,s.rank,0,0,size,t,{reduced,pots:Farm.garden(Farm.state).pots});
    else if(id==='mill'||id==='coop'||id==='stove')TownArt.paint(c,id,s.rank,0,0,size,t,{job,reduced,far:cam.z<=.9,night:id==='coop'&&Farm.sky().phase===3,done:deliveries.get(id)?.until>performance.now()});
    else if(ProductionArt.frames[id])ProductionArt.draw(c,images,id,Farm.tiersOf(Farm.state,id),t,reduced);
    else sprite(c,s.art,0,0,size);
    if(!H.stations.includes(id)){c.restore();return;}
    if(id==='stove'&&Farm.kitchen(Farm.state).stall)
      drawStall(c,t,counter(s),39);
    c.globalAlpha=1;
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
    c.restore();
  }
  function drawLabel(c,s){
    if(Farm.state.layout.court&&screen(s).y>h+20)return;
    if(!showLabel(s))return;
    const {id,built,name}=s;
    const job=Farm.state.workshops[id]?.[0];
    const actor=farmer.inspect();
    // 角色靠近工坊时让牌子淡出，保留原触控区域。人物离开后恢复。
    const coversFace=(mx,my)=>Math.abs(actor.x-mx)<139&&Math.abs(actor.y-129-my)<78;
    if(!built){
      // 地图未建造时只放施工木牌，不绘制缩小图、半透明建筑或地基。
      const m=marker(s), width=94+name.length*30;
      c.save();c.translate(m.x,m.y);
      if(coversFace(m.x,m.y))c.globalAlpha=actor.phase==='idle'?.56:.22;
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
      return;
    }
    const m=nameplate(s);
    c.save();c.translate(m.x,m.y);
    if(coversFace(m.x,m.y))c.globalAlpha=.24;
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
    }else if(deliveries.get(id)?.until>performance.now()){
      sprite(c,deliveries.get(id).item,-49,21,43,43);
      c.fillStyle='#245831';const amount=deliveries.get(id).amount;
      c.fillText(amount>0?'+'+amount:'已入库',20,1,100);
    }else if(id==='glass'&&Farm.garden(Farm.state).pots.some(p=>p&&Farm.ripens(p)<=Date.now())){
      c.fillText('鲜花可采',0,1);
    }else c.fillText(name,0,1);
    c.restore();
  }
  function previewLayout(c,edit){
    const {cmd,quote}=edit,bad=!!quote.error;
    const edge=bad?'#ffeddf':'#ffffe8',color=bad?'#c62a17c9':'#3da427cf';
    if(cmd.kind==='place'||cmd.kind==='upgrade'){
      const id=cmd.id,photo=buildings.find(s=>s.id===id),item=H.catalogue[id];
      const p=cmd.kind==='upgrade'?photo:cmd;
      if(!Number.isFinite(p.x))return;
      c.save();
      colorArea(c,YardPaths.diamond(p,item.r),color,edge);
      c.globalAlpha=.78;
      const l=Farm.state.layout;
      if(id==='home'){
        const spec={};DistrictArt.home(spec,l,cmd.kind==='upgrade'?l.level+1:photo.rank);
        TownArt.paint(c,id,spec.rank,p.x+spec.offset,p.y+item.r+6,spec.size);
      }
      else if((id==='mill'||id==='coop'||id==='stove'||id==='glass')&&photo.built){
        TownArt.paint(c,id,photo.rank,p.x,p.y+item.r,photo.size);
        if(id==='stove'&&Farm.kitchen(Farm.state).stall)
          drawStall(c,0,p.x+counter(photo),p.y+item.r+39);
      }
      else if(ProductionArt.frames[id]){
        ProductionArt.draw(c,images,id,Farm.tiersOf(Farm.state,id)||1,0,true,p.x,p.y+item.r);
        if(id==='stove'&&Farm.kitchen(Farm.state).stall)
          drawStall(c,0,p.x+counter(photo),p.y+item.r+39);
      }else sprite(c,id,p.x,p.y+item.r,item.size);
      c.globalAlpha=1;
      const [dx,dy]=id==='home'&&l.court?[-40,175]:item.gate;
      oval(c,p.x+dx,p.y+dy,25,14,'#fffcdf');
      oval(c,p.x+dx,p.y+dy,18,9,bad?'#e13f19':'#3d9d18');
      c.restore();
    }else if(cmd.kind==='paint'){
      for(const p of cmd.cells){
        if(cmd.id==='road')pathStone(c,p.x,p.y);
        colorArea(c,YardPaths.diamond(p,28),bad||cmd.id==='erase'?'#dd4422b3':'#57c44566',edge);
        if(cmd.id==='pink'||cmd.id==='daisy')sprite(c,cmd.id,p.x,p.y+20,88);
      }
    }
  }
  // 只在开席时挂起彩旗，旗绳固定在树梢上，不占用格子或点击区域。
  function bunting(c,t,x,y,width){
    const palette=['#ee5130','#ffbf26','#47afa6','#fff1b2'],count=13;
    c.save();c.translate(x,y);c.strokeStyle='#86411d';c.lineWidth=3;
    c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(width/2,92,width,0);c.stroke();
    for(let i=0;i<count;i++){
      const u=(i+.5)/count;
      c.save();c.translate(u*width,184*u*(1-u));c.rotate(Math.atan(184*(1-2*u)/width));
      const sway=reduced?0:Math.sin(t/520-i*.67);
      c.beginPath();c.moveTo(-16,0);c.lineTo(16,0);c.lineTo(6*sway,39+2*sway);c.closePath();
      c.fillStyle=palette[i%4];c.fill();c.lineWidth=2;c.stroke();
      c.fillStyle='#fff5c994';c.fillRect(-13,2,26,4);
      c.restore();
    }
    c.restore();
  }
  function town(c,t){
    const edit=game.edit(),l=Farm.state.layout;
    if(!edit&&Farm.state.flowerFair?.won)flowerBasket(c,945,341,3,.86);
    quay.riverside(c,edit);
    for(const p of l.tiles)if(p.kind==='road')pathStone(c,p.x,p.y);
    sprite(c,'mailbox',1100,353,107);
    if(!edit && Farm.festivalPhase(Farm.state)==='open')bunting(c,t,593,107,555);
    if(edit)for(const s of buildings){
      colorArea(c,YardPaths.diamond(s,s.r),'#69351b5b','#fff3b2');
      oval(c,s.door.x,s.door.y,19,10,'#fdf8b2');
    }
    if(edit?.cmd.kind==='paint'&&edit.cmd.id==='road')previewLayout(c,edit);
    // 使用本帧足点，避免跨过门槛后下一帧才恢复前檐。
    farmer.advance(t);
    const dim=field(c,t),pos=farmer.inspect();
    let painted=false;
    faded=[];
    function hero(){farmer.draw(c,t,{shade,oval,glint,sprite,far:cam.z<=.9},dim,true);painted=true;}
    const scenery=[...buildings,...l.tiles.filter(p=>p.kind!=='road')].sort((a,b)=>a.y-b.y);
    if(l.court){
      scenery.push(...court.crowns(),{kind:'teaSet',x:810,y:622},{kind:'front',x:0,y:pos.x<540?565+pos.x/2:1105-pos.x/2});

    }
    const store=storePreview();if(store)scenery.push(store);
    scenery.sort((a,b)=>frontage(a,pos.x)-frontage(b,pos.x));
    for(const s of scenery){
      if(!painted&&frontage(s,pos.x)>pos.y)hero();
      if(s.kind==='canopy'){
        if(!store||Math.abs(s.x-store.x)>store.size*.55||Math.abs(s.y-store.y)>150)crown(c,s,pos);
        continue;
      }
      if(s.kind==='front'){court.front(c);continue}
      if(s.kind==='teaSet'){shade(c,s.x,s.y,93,24);sprite(c,'teaSet',s.x+19,s.y+31,139);continue}
      if(s.kind){
        shade(c,s.x,s.y,54,20);sprite(c,s.kind,s.x,s.y+20,88);continue;
      }
      if(!s.built)continue;
      const moving=edit?.cmd.id===s.id;
      const behind=s.built&&pos.y<frontage(s,pos.x)&&Math.abs(pos.x-s.x)<s.size*.49+34&&pos.y>s.base-s.height;
      if(behind)faded.push(s.id);
      drawSite(c,t,s,moving ? .22 : behind ? .32 : 1);
    }
    if(!edit&&!quay.crossing())SunbayDay.draw(c,t,false,{sprite,shade,glint,reduced},pos);
    if(!edit&&Farm.state.pet&&!Farm.state.pet.follow){
      const door=H.entry(l,'home');
      SunbayPets.draw(c,Farm.state.pet,door.x-89,door.y+27,.85,0,false,true);
    }
    if(!painted)hero();
    if(edit)for(const s of buildings)if((s.id==='glass'||H.stations.includes(s.id))&&s.id!==edit?.cmd.id)drawLabel(c,s);
    if(edit&&edit.cmd.id!=='road')previewLayout(c,edit);
    if(edit?.map){
      c.save();
      for(const lot of edit.map.lots){
        c.shadowColor='#432808';c.shadowBlur=3;
        colorArea(c,lot.outline,'#fff9d21a',lot.conflict||lot.id===edit.cmd.id&&edit.quote.error?'#ff4b34':'#fff9d2');
        c.setLineDash([]);
        colorArea(c,lot.foot,'#19765618','#17573d',true);
        oval(c,lot.door.x,lot.door.y,21,12,'#4a2c13');
        oval(c,lot.door.x,lot.door.y,16,8,'#ffe975');
      }
      c.restore();
    }
    effects(c,t);petals(c,t);
  }
  // 田内坐标与真实田格解耦，三簇共用一个生长时钟、触控目标与收获量。
  const rows={
    wheat:[[-42,4,.88],[40,5,.91],[0,37,1]],
    carrot:[[-39,4,.88],[40,5,.9],[0,35,1]],
    tomato:[[-38,3,.88],[40,4,.87],[0,36,1]],
    cosmos:[[-40,4,.91],[41,4,.91],[0,35,1]]
  };
  function drawCrop(c,crop,x,y,r,left,index,t){
    c.save();c.translate(x,y);c.scale(r/64,r/64);
    const progress=clamp(1-left/(Farm.crops[crop].seconds*1000),0,1);
    const sway=reduced?0:Math.sin(t/480+index)*1.7;
    const size=(crop==='wheat'?95:87)+(index*7%11)-5;
    for(const [dx,dy,k] of rows[crop]){
      const jitter=((index*13+dx*7+dy*3+500)%9)-4;
      const ox=dx+sway*k+jitter,oy=dy+(index%3-1)*2;
      shade(c,dx,oy,16+progress*19,6+progress*4);
      if(!left)sprite(c,crop+'Ripe',ox,oy,size*k,99,dx<0);
      else if(progress<.55)sprite(c,'shoot',ox,oy,(19+progress*55)*k,60,dx<0);
      else{
        const scale=(.56+(progress-.55)*.62)*k;
        c.save();c.globalAlpha=.56;
        sprite(c,crop+'Ripe',ox,oy,size*scale,84,dx<0);c.restore();
        sprite(c,'shoot',ox,oy,39*k);
      }
    }
    if(!left){
      if(!reduced) glint(c,45,-43,12*Math.max(0,Math.sin(t/400+index*2))**3);
    }else{
      // 倒计时在土面内，成熟后自动消失。
      c.fillStyle='#46220cd9';c.beginPath();c.roundRect(-42,-53,84,37,17);c.fill();
      c.fillStyle='#fff5cc';c.textAlign='center';c.textBaseline='middle';
      c.font='800 26px system-ui';c.fillText(Math.ceil(left/1000)+'s',0,-35);
      c.fillStyle='#c1ed44';c.fillRect(-27,-20,54*progress,3);
    }
    c.restore();
  }
  function field(c,t){
    const s=Farm.state, g=grid(), r=g.r, now=Date.now();
    const active=gesture?.kind==='tend'?gesture:null;
    const fields=s.plots.map((plant,i)=>({...tile(i,g),i,plant})).sort((a,b)=>a.y-b.y);
    // 仅跳过视口外的绘制，触点与遮挡仍按完整田区计算。
    const visible=fields.filter(({x,y})=>Math.abs(cam.x-x)<=w/(2*zoom())+3*r&&Math.abs(cam.y-y)<=h/(2*zoom())+3*r);
    for(const {x,y,i} of visible) {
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
    for(const {x,y,i,plant} of visible){
      const preview=active?.ids.has(i);
      if (preview || i===hover) {
        diamond(c,x,y,r*.94);c.fillStyle=preview?'#ffe27380':'#ffe99635';c.fill();
        c.lineWidth=6;c.lineJoin='round';c.strokeStyle='#fff9bb';c.stroke();
      }
      if(plant) drawCrop(c,plant.crop,x,y,r,Farm.remaining(plant,now),i,t);
      else if(preview) sprite(c,'shoot',x,y+14,r*.94);
    }
    const pos=farmer.inspect();
    const dim=(active||hover>=0) && fields.some(p=>Math.abs(p.x-pos.x)<115 && pos.y>p.y && pos.y<p.y+213);
    return dim;
  }
  function celebrate(ids,type,before){
    const start=performance.now();
    if(type==='buy'){
      bursts=[];buildYard(true);
    }else{
      farmer.go(tile(ids[0]),type,before?.[ids[0]]?.crop);
      if(reduced){dirty=true;return}
    }
    // 滑收保留每格的星光。同一手势按作物合计，飞向仓库的图标不盖住整片田。
    const totals=new Map();
    let cx=0,cy=0;
    for(const [index,i] of ids.entries()){
      const {x,y}=tile(i);
      const crop=before?.[i]?.crop;
      if(type==='harvest' && ids.length>1){
        totals.set(crop,(totals.get(crop)||0)+1);
        cx+=x;cy+=y;
        bursts.push({x,y,start,type:'spark'});
      }else bursts.push({x,y,start,type,crop,count:1,delay:Math.min(index*46,210)});
    }
    let slot=0;
    for(const [crop,count] of totals){
      const x=cx/ids.length+(slot-(totals.size-1)/2)*195;
      bursts.push({x,y:cy/ids.length,start,type,crop,count,delay:slot++*60,summary:true});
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
    for(const {x,y,start,type,crop,delay,count,summary} of bursts){
      const u=clamp((t-start)/800,0,1);
      c.save();c.globalAlpha=1-u*u;
      if(!summary)for(let j=0;j<6;j++){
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
        c.strokeText('+'+count,x+24,y-90*u);c.fillText('+'+count,x+24,y-90*u);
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
    // 屋内继续结算生产，无需绘制被遮住的院落。
    if(doorway)return;
    // 新面板先上屏，计时和队列仍在上面更新。关闭后直接绘制当前场景。
    if(t<panelUntil&&game.blocked()&&!quay.crossing())return;
    // 保持真实时间结算，触摸和过桥优先刷新。
    if(lite&&!dirty&&playing&&!quay.crossing()&&t-lastFrame<33)return;
    // 存档簿和小游戏覆盖画面时，降低背后地图的刷新频率。计时与入库不受影响。
    if(!dirty && playing && !quay.crossing() && game.blocked() && t-lastFrame<200)return;
    if(!dirty && !quay.crossing() && (reduced||!playing||(!farmer.active() && !quay.inside() && t-lastFrame<40))) return;
    lastFrame=t;dirty=false;
    const z=zoom()*pixel;
    ctx.setTransform(z,0,0,z,canvas.width/2-cam.x*z,canvas.height/2-cam.y*z);
    if(playing){
      if(quay.inside())quay.market(ctx,t,w/zoom(),h/zoom());
      else {
        landscape(ctx,t);town(ctx,t);
        if(quay.crossing()&&quay.parade(ctx,t))game.destination('market');
      }
      if(!quay.crossing()&&!game.edit()){
        const home=Farm.state.layout.sites.home;
        const lamps=quay.abroad()?[{x:349,y:402},{x:759,y:399},{x:1220,y:367},{x:1133,y:720}].slice(0,Farm.street(Farm.state).stage):
          quay.inside()?[{x:435,y:344},{x:1224,y:320},{x:1270,y:625},{x:717,y:620}]:[{x:home.x,y:home.y+10},{x:1100,y:320}];
        SunbayDay.light(ctx,t,w,h,pixel,reduced,lamps.map(screen));
        if(quay.inside())quay.labels(ctx);
        else{
          quay.bridgeLabel(ctx);
          for(const s of buildings)if((s.id==='glass'||H.stations.includes(s.id)))drawLabel(ctx,s);
        }
      }
    }
    else {
      garden(ctx);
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
  function enabled(){if(document.getElementById("endPhoto"))return false;return playing && !game.blocked();}
  // 一指从哪个表面起手就归哪个表面。第二指即使落在按钮上也撤销预览。
  // 缩放中替换触点时重设基准，最后一指抬起前不会变回耕作或单击。
  function pinch(){
    gesture?.handle?.rollback?.();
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
    if(game.edit()){
      const anchor=world(p);
      gesture={kind:'pan',start:p,anchor,editing:true,drag:false,handle:game.handle(anchor)};
      return;
    }
    if(quay.inside()){
      gesture={kind:'visit',start:p,anchor:world(p),site:quay.hit(world(p))};
      return;
    }
    const id=pick(p);
    if(id<0){
      gesture={kind:'pan',start:p,anchor:world(p),plus:isNext(p),site:siteAt(p),destination:quay.hit(world(p)),drag:false};
    }else{
      const plant=Farm.state.plots[id];
      gesture={kind:'tend',start:p,last:p,ids:new Set(),unripe:new Set(),mode:plant?'harvest':'plant',first:id,crop:game.selected()};
      collect(p);
    }
  }
  function pan(p){
    const g=gesture;
    // 快速划出再划回起点时仍然算拖动，不在抬手时触发建筑。
    if(distance(p,g.start)>6)g.drag=true;
    if(g.drag){
      if(g.handle)game.place(world(p),g.handle);
      else scaleAt(cam.z,p,g.anchor);
    }
  }
  function collect(p){
    const g=gesture;
    if(distance(g.start,p)>7)g.drag=true;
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
      if(g.mode==='harvest'){
        if(plant)g.unripe.add(id);
      }else if(!plant)g.ids.add(id);
    }
    refreshHarvest(g);
    g.last=p;lastTick=-1;
  }
  // 手指按住期间刚成熟的格子也可选中。只在松手时结算，第二指和系统取消仍丢弃预览。
  function refreshHarvest(g){
    for(const i of g.unripe){
      const plant=Farm.state.plots[i];
      if(plant && !Farm.remaining(plant)){
        g.unripe.delete(i);g.ids.add(i);dirty=true;
      }
    }
  }
  function preview(){
    if(gesture?.kind!=='tend')return null;
    refreshHarvest(gesture);
    return {length:gesture.ids.size,crop:gesture.crop,mode:gesture.mode};
  }
  function move(e){
    if(!enabled())return;
    const p=point(e);
    if(!pointers.has(e.pointerId)){
      if(!gesture && e.pointerType==='mouse'){
        if(quay.inside()){canvas.style.cursor=quay.hit(world(p))?'pointer':'default';return;}
        const i=game.edit()?-1:pick(p);if(i!==hover){hover=i;dirty=true;}
        canvas.style.cursor=i>=0||isNext(p)||siteAt(p)||quay.hit(world(p))?'pointer':'grab';
      }
      return;
    }
    pointers.set(e.pointerId,p);dirty=true;
    if(gesture.kind==='pinch'){
      const [a,b]=pointers.values();
      if(b)scaleAt(gesture.z*distance(a,b)/gesture.d,middle(a,b),gesture.anchor);
    }else if(gesture.kind==='pan'||gesture.kind==='visit'){
      if(!gesture.drag)for(const sample of e.getCoalescedEvents?.()||[]){
        if(distance(point(sample),gesture.start)>6){gesture.drag=true;break}
      }
      pan(p);
    }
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
    if(g.kind==='visit' && enabled()){
      gesture=null;
      if(g.drag||distance(p,g.start)>10)return;
      quay.visit(world(p),g.site);
      if(g.site)game.destination(g.site);
    }else if(g.kind==='tend' && enabled()){
      collect(p);gesture=null;
      game.tend(g.mode,[...g.ids],g.crop,g.first,g.drag);
    }else if(g.kind==='pan' && enabled()){
      pan(p);gesture=null;
      if(!g.drag){
        if(g.editing)game.place(g.anchor);
        else if(g.plus)game.expand();
        else if(g.site){
          if(g.site==='warehouse')return game.warehouse();
          if(g.site==='stall'){farmer.go(H.entry(Farm.state.layout,'stove'));return game.breakfast()}
          if(g.site==='well'||g.site==='pavilion')return game.landmark(g.site);
          if(g.site==='home'||Farm.residents[g.site])return game.visit(g.site);
          if(g.site==='glass'||Farm.state.workshops[g.site])farmer.go(H.entry(Farm.state.layout,g.site));
          game.workshop(g.site);
        }
        else if(g.destination)game.destination(g.destination);
        else if(farmer.go(g.anchor)&&Farm.state.layout.court){
          // 北侧窄路离屏幕上缘很近。只在落点有效且头部会被切掉时留出空间。
          const head=screen({x:g.anchor.x,y:g.anchor.y-176});
          if(head.y<margins.top+8){
            cam.y-=(margins.top+8-head.y)/zoom();
            keepInBounds();
          }
        }
      }
    }else gesture=null;
  }
  async function init(callbacks){
    game=callbacks;
    resize();
    window.addEventListener('resize',resize);
    window.addEventListener('blur',cancel);
    document.addEventListener('visibilitychange',()=>{cancel();lastTick=-1;});
    // 部分 WebView 会拒绝同时预解码全部大图。最多并发六个 load，
    // 让内核按绘制需要解码，避免把尚未用到的场景一起驻留在内存。
    const names=[...DistrictArt.files,'square','spring','production','flock','court','houses','villa','manor',...TownOutfits.assets,'station','guests','meadow','fish','pool','flowershop','furniture','folk','parlor','quay','fair','trees','yard','river','home','garden','produce','workshops','neighbors','tools','henhouse','girl-actions','boy-actions','back','boy-turns','girl-turns','boy','girl','logo'];
    const status=document.querySelector('#loading span');
    let loaded=0;
    const load=name=>new Promise((resolve,reject)=>{
      const img=images[name]=new Image();
      img.onload=()=>{
        status.textContent='正在整理小院… '+Math.floor(100*++loaded/names.length)+'%';
        resolve();
      };
      img.onerror=()=>reject(new Error('无法载入 '+name));
      img.src='assets/'+name+(name.endsWith('.webp')?'':'.png');
    });
    let next=0;
    async function worker(){
      while(next<names.length)await load(names[next++]);
    }
    await Promise.all(Array.from({length:6},worker));
    DistrictArt.init(images);TownOutfits.init(images);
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
    images.road=offscreen(224,224);
    const rc=images.road.getContext("2d");rc.translate(112,110);rc.scale(1.95,1.95);pathStone(rc,0,0);
    ready=true;loop(performance.now());
  }
  function show(state){
    SunbayDay.resume();feeding=false;doorway=null;deliveries.clear();homeCamera=null;quay.leave();cancel();playing=!!state;reset();bursts=[];
    if(playing)buildYard();else farmer=null;
    paint(performance.now());
  }
  window.Qingwan=Object.freeze({init,motion,quality,icons,show,showFeeding,delivered,reset,frameFields,cancel,celebrate,preview,center:i=>screen(tile(i)),
    portrait:(cv,id,n)=>{
      cv.width=cv.height=360;const c=cv.getContext('2d');
      const [,,w,h,size]=ProductionArt.frames[id][n-1],k=340/Math.max(size,size*h/w);
      c.translate(180,180+size*h/w*k/2);c.scale(k,k);
      ProductionArt.draw(c,images,id,n,0,true);
    },
    camera:()=>({...cam}),
    focus:(p,z=1)=>{cancel();Object.assign(cam,{x:p.x,y:p.y,z});keepInBounds();},
    faceCamera:()=>{farmer.pose();dirty=true;},
    enterHouse:()=>{
      cancel();
      doorway={camera:{...cam},gate:quay.inside()?null:H.entry(Farm.state.layout,'home')};
    },
    exitHouse:()=>{
      const saved=doorway;
      doorway=null;cancel();
      if(!saved)return;
      if(saved.gate&&!quay.inside())buildYard(false,saved.gate);
      Object.assign(cam,saved.camera);keepInBounds();
      // 从手册远程进屋时门口可能已在屏外。仅在看不见主角时纠正中心。
      if(saved.gate&&!quay.inside()){
        const point=screen(farmer.inspect());
        if(point.x<75||point.x>w-75||point.y<90||point.y>h-65){
          cam.x=saved.gate.x;cam.y=saved.gate.y-36/zoom();keepInBounds();
        }
      }
      dirty=true;
    },
    poseAt:id=>farmer.go(H.entry(Farm.state.layout,id)),
    screen,world, faded:()=>faded.slice(), site:siteCenter, rebuild:()=>{buildYard(true);dirty=true;},sprite,
    stationPhoto:c=>quay.postcard(c),souvenir:c=>quay.souvenir(c),travel,goBridge,abroad:()=>quay.abroad(),inside:()=>quay.inside(),crossing:()=>quay.crossing(),actor:()=>quay.actor()||farmer?.inspect()});
})();

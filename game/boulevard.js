// 站前街与集市共用坐标系、人物和照明。列车、游客和施工动画不参与结算。
(() => {
  'use strict';
  const frames={
    nursery:[17,33,456,443,'station'],cafe:[500,15,478,461,'station'],
    coach:[1008,12,520,458,'station'],depot:[6,546,485,427,'station'],
    solar:[518,580,455,370,'station'],tram:[1007,630,518,259,'station'],
    shuttle:[66,84,847,768,'guests'],tourists:[1059,27,647,838,'guests']
  };
  // 位置按建筑底部中心，脚下留一条可绕行的通道。
  const sites=[
    {id:'nursery',x:349,y:490,w:271},
    {id:'cafe',x:759,y:493,w:269},
    {id:'coach',x:1220,y:479,w:354},
    {id:'depot',x:1133,y:784,w:269},
    {id:'tram',x:563,y:243,w:248},
    {id:'solar',x:492,y:787,w:251}
  ];
  const spawn={x:217,y:579};
  function park({sprite,shade,glint,sign,images,oval,reduced,pathStone}){
    let guestX=957,train=980,began=0,lastStage=0,passengers=0,arrival=0,railTime=0;
    function enter(){
      const {stage,trips}=Farm.street(Farm.state);
      lastStage=stage;passengers=trips;arrival=began=-10000;railTime=performance.now()-4400;
      const blocks=sites.filter(s=>s.id!=='tram').map(s=>
        YardPaths.diamond({x:s.x,y:s.y-48},s.w*.26));
      // 北侧专供站台和车道，主角沿建筑前的人行道走。游客和中央树丛要绕行。
      const platform=[{x:0,y:0},{x:1672,y:0},{x:1672,y:505},{x:0,y:505}];
      blocks.push(YardPaths.diamond({x:957,y:519},42),YardPaths.diamond({x:833,y:772},36));
      const paths=YardPaths.yard(platform,blocks,822,spawn);
      const hero=Farm.state.hero;
      const farmer=TownFarmer(hero,images[hero+'-actions'],images[hero+'-turns'],paths,spawn,reduced,images.back);
      farmer.go({x:662,y:622});
      return farmer;
    }
    function center(id){
      const o=sites.find(o=>o.id===id);
      if(o)return {x:o.x,y:o.y-(id==='tram'?0:70)};
    }
    function hit(p){
      const {stage,trips}=Farm.street(Farm.state);
      if(stage>=5&&(Math.abs(train-p.x)<124||Farm.street(Farm.state).shipments>1&&Math.abs(train+226-p.x)<112)&&p.y>66&&p.y<192)return 'tram';
      if(stage>=3&&Math.abs(p.x-1412)<82&&p.y>360&&p.y<512)return 'coach';
      if(trips&&Math.abs(p.x-guestX)<52&&p.y>418&&p.y<552)return 'coach';
      return sites.find(({x,y,w,id},i)=>Math.abs(p.x-x)<Math.max(w*.51,145)
        && p.y>=y-(id==='tram'?72:stage>i?w*.93:166)&&p.y<=y+(id==='tram'?39:59))?.id;
    }
    function visit(farmer,p,id){
      const site=sites.find(o=>o.id===id);
      if(site){
        if(id==='tram')farmer.go({x:1056,y:604});
        else if(site.y>600)farmer.go({x:site.x+177,y:769});
        else farmer.go({x:site.x+(id==='coach'?-164:-182),y:603});
      }else if(p.x>160&&p.x<1510&&p.y>250&&p.y<835)farmer.go({...p,y:Math.max(560,Math.min(p.y,818))});
    }
    function trim(c,x,y,w,h,fill){
      c.save();c.translate(x,y);c.lineWidth=2.7;c.strokeStyle='#8b4a25';
      c.fillStyle=fill;c.beginPath();c.roundRect(-w/2,-h,w,h,Math.min(6,h/2));c.fill();c.stroke();
      c.fillStyle='#fff6bd88';c.fillRect(3-w/2,2-h,w-6,3);c.restore();
    }
    function frontage(c,id,x,y){
      c.save();c.translate(x,y);
      const beds=(xs,key)=>xs.forEach(u=>sprite(c,key,u,0,69));
      if(id==='coach'){
        for(const u of [-87,87]){
          trim(c,u,-8,10,64,'#ffca6e');sprite(c,'gateLight',u,-37,59);
        }
        trim(c,0,-63,198,15,'#238f8d');
        for(let j=-4;j<=4;j++)trim(c,j*21,-58,21,11,j%2?'#fff0c5':'#53c8ab');
        beds([-131,131],'pink');
      }else if(id==='nursery'){
        for(const side of [-1,1]){
          trim(c,side*94,-2,79,24,'#ce7545');
          for(let j=-1;j<=1;j++)sprite(c,'wheatRipe',side*94+j*20,-15,38);
        }
      }else if(id==='solar'){
        trim(c,110,-11,12,115,'#f2b457');trim(c,110,-110,30,35,'#ffdd76');
        trim(c,110,-143,38,9,'#548c91');glint(c,110,-128,12);
        beds([-109,106],'daisy');
      }else if(id==='depot'){
        trim(c,0,3,254,17,'#bf774a');
        for(const [u,v] of [[-90,-12],[-52,-12],[-70,-45],[94,-12]]){
          trim(c,u,v,37,33,'#e89752');trim(c,u,v,8,33,'#ffda87');
        }
      }else{
        for(const u of [-103,104]){
          sprite(c,'flowers',u,-3,81);trim(c,u,1,62,15,'#e18652');
        }
        if(Farm.street(Farm.state).supplied) sprite(c,'flour',76,-15,55);
      }
      c.restore();
    }
    function building(c,id,x,y,w,t=0){
      const l=TownArt.rank(id,3);
      TownArt.paint(c,id,l,x,y,w*[.74,.87,1,1.02,1.07][l-1],t,{reduced});
      if(l===3&&id!=='tram')frontage(c,id,x,y);
    }
    function postcard(c){
      c.drawImage(images.meadow,484,120,860,440,0,0,860,440);
      building(c,'coach',442,356,383);
      sprite(c,'shuttle',670,390,213);sprite(c,'tourists',349,421,150);
      const cv=document.createElement('canvas'),s=Farm.state;
      TownOutfits.show(cv,s.hero,Farm.outfit(s));
      const w=178*cv.width/cv.height;c.drawImage(cv,464-w/2,243,w,178);
      for(const u of [150,730])sprite(c,'gateLight',u,375,117);
    }
    function rails(c,t,left,right){
      c.fillStyle='#94724a';c.fillRect(left,165,right-left,30);
      for(let x=Math.floor(left/34)*34;x<right;x+=34){
        c.fillStyle='#674629';c.fillRect(x,160,17,43);
        c.fillStyle='#c48c4c';c.fillRect(x,160,14,38);
        c.fillStyle='#eabb72';c.fillRect(x,160,3,38);
      }
      for(const y of [165,186]){
        c.fillStyle='#4e4642';c.fillRect(left,y,right-left,9);
        c.fillStyle='#f5e9ca';c.fillRect(left,y,right-left,4);
      }
      // 车站后方的木站台与黄线。进站、停靠和离站各自缓动。
      c.fillStyle='#92572b';c.fillRect(833,195,528,35);
      for(let x=834;x<1361;x+=22){
        c.fillStyle='#e8b274';c.fillRect(x,195,20,27);
        c.fillStyle='#ffdb90';c.fillRect(x,195,4,27);
      }
      c.fillStyle='#fff1a5';c.fillRect(833,199,528,5);
      building(c,'tram',540,217,153,t);
      const u=reduced ? .5 : ((t-railTime)%13500)/13500;
      const ease=v=>v*v*(3-2*v);
      train=u<.32?right+148-(right+148-980)*ease(u/.32):
        u<.68?980:980-(1128-left)*ease((u-.68)/.32);
      for(let u=72;u<1650;u+=82)oval(c,u,193,5,5,'#fff1a8');
      if(Farm.street(Farm.state).shipments>1){
        sprite(c,'tram',train+226,194,221);
        sprite(c,'pink',train+221,178,45);
      }
      shade(c,train,188,116,12);sprite(c,'tram',train,194,244);
      glint(c,train-111,164,10);
    }
    function draw(c,t,farmer,left,right){
      const a=Farm.street(Farm.state);
      if(lastStage!==a.stage){began=t;lastStage=a.stage;if(a.stage===5)railTime=t;}
      if(passengers!==a.trips){arrival=t;passengers=a.trips;}
      if(a.stage>=5)rails(c,t,left,right);
      // 台阶沿弯路接到各店门前，留出游客等候的位置。
      const walks=[[353,490,2,35],[767,492,4,36],[1224,476,4,34],[1128,694,2,32],null,[493,672,3,33]];
      for(const [x,y,n,step] of walks.slice(0,a.stage).filter(Boolean)){
        for(let j=0;j<n;j++){
          c.save();c.translate(x,y+j*step);c.scale(.85,.76);pathStone(c,0,0);c.restore();
        }
      }
      const pos=farmer.inspect();
      const hero=()=>farmer.draw(c,t,{shade,oval,glint},false);
      let behind=true;
      for(const [x,y,w,key] of [[130,437,210,'apple'],[548,357,178,'cherry'],[1010,366,164,'apple'],
          [1523,370,225,'cherry'],[277,763,103,'hedge'],[1420,749,108,'pink'],[833,802,122,'hedge']]){
        shade(c,x,y-16,w*.39,16);sprite(c,key,x,y,w);
      }
      if(a.stage>=2){
        for(const [x,y] of [[490,474],[578,459],[908,469],[1369,514],[1079,463],[630,518]]){
          sprite(c,'cosmos',x,y,66);
        }
        for(let j=0;j<9;j++)sprite(c,'daisy',600+j*24,564+j*5,40);
      }
      for(const [i,o] of sites.entries()){
        const {id,x,y,w}=o;
        if(id==='tram')continue;
        if(behind&&pos.y<y-25){hero();behind=false;}
        c.save();
        // 横向电板和低围栏比图宽矮，脚底尚未进入屋顶轮廓时保留完整画面。
        const [, ,sw,sh]=frames[id];
        const roof=i<a.stage?w*sh/sw:122;
        if(pos.y<y-25&&pos.y>y-roof+37&&Math.abs(pos.x-x)<w*.54)c.globalAlpha=.42;
        if(i<a.stage){
          const age=reduced?1:Math.min(1,(t-began)/850);
          const rise=i===a.stage-1?1+.11*Math.sin(age*Math.PI*2)*(1-age):1;
          shade(c,x,y-27,w*.54,w*.15);
          building(c,id,x,y,w*rise,t);
          if(id==='coach'&&TownArt.rank(id,3)===3){
            shade(c,1414,484,76,18);sprite(c,'shuttle',1414,496,151);
          }
          if(id==='nursery'&&a.readyAt&&a.readyAt<=Date.now())sprite(c,'wheatRipe',x+108,y-9,85);
          if(id==='solar'||id==='nursery'||i===a.stage-1&&age<1){
            for(let j=0;j<4;j++){
              const f=reduced ? .45 : (t/1830+j*.28)%1;
              glint(c,x-w*.36+w*j*.24,y-w*(.35+.46*f),Math.sin(Math.PI*f)*11);
            }
          }
        }else{
          // 未施工时保留草坡，用低矮围栏和花木表示预留地。
          shade(c,x,y-28,113,20);
          sprite(c,'fence',x-13,y-8,185);
          sprite(c,i%2?'pink':'hedge',x+81,y+4,88);
          sprite(c,i===a.stage?'shovel':'daisy',x-47,y-9,i===a.stage?121:74);
        }
        c.restore();
      }
      if(a.trips){
        const f=reduced?1:Math.min(1,(t-arrival)/1900);
        const x=957+247*(1-f),y=516+Math.sin(f*Math.PI*9)*4;
        guestX=x;
        shade(c,x,y,51,13);sprite(c,'tourists',x,y,98);
      }
      if(behind)hero();
    }
    function labels(c){
      const s=Farm.state,{stage,readyAt}=Farm.street(s),now=Date.now();
      sites.forEach(({id,x,y},i)=>{
        const {name,need}=Farm.projects[i];
        let label=name+' ›';
        if(i===stage&&Farm.prosperity(s)>=need)label='建'+name+' ＋';
        else if(i>=stage)label=name+' · '+need+' 繁荣';
        else if(!i&&readyAt)label=readyAt<=now?'收麦 × 4 ›':'温室 · '+Math.ceil((readyAt-now)/1000)+' 秒';
        else if(id==='tram')label='轻轨已通车 ›';
        sign(c,x,y+(id==='tram'?0:25),label);
      });
    }
    return {postcard,enter,draw,labels,center,hit,visit};
  }
  window.Boulevard={frames,park};
})();

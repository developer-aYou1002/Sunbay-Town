// 河湾两岸使用各自的地图坐标。营业资格由存档决定，演出和镜头都不修改进度。
(() => {
  'use strict';
  const H=window.Homestead;
  const {diamond,yard}=window.YardPaths;
  const bridge=H.publicSites.bridge;
  const frames={
    cartA:[46,15,434,474,'fair'],cartB:[556,15,434,474,'fair'],
    stall:[1014,0,520,489,'fair'],lodging:[16,518,471,492,'fair'],
    fountain:[518,554,495,424,'fair'],cosmos:[1064,548,438,433,'fair']
  };
  frames.cosmosRipe=frames.cosmos;
  const bank={x:1544,y:278};
  const places=H.market;
  const spawn={x:337,y:645};
  function quay({fitTag,sprite,shade,glint,sign,images,oval,reduced,pathStone}){
    const park=Boulevard.park({sprite,shade,glint,sign,images,oval,reduced,pathStone});
    let visitor=null,trip=null,district=false;
    const abroad=()=>district;
    const inside=()=>!!visitor;
    const crossing=()=>!!trip;
    function leave(){district=false;visitor=null;trip=null;}
    function enter(street=false){
      const {hero,town}=Farm.state;
      if(!town.bridge)return;
      trip=null;district=street;
      if(district){visitor=park.enter();return;}
      const [stall,house,pool]=places.slice(0,3).map(p=>diamond({x:p.x,y:p.y-p.r*.5},p.r+12));
      const paths=yard(pool,[stall,house,diamond({x:425,y:742},80),diamond({x:818,y:735},76),
        [{x:1080,y:555},{x:1460,y:555},{x:1460,y:746},{x:1080,y:746}]],724,spawn);
      visitor=TownFarmer(hero,images[hero+'-actions'],images[hero+'-turns'],paths,spawn,reduced,images.back);
      visitor.go({x:548,y:655});
    }
    function depart(){
      if(!Farm.state.town.bridge)return;
      district=false;visitor=null;trip={elapsed:0,last:performance.now()};
    }
    function center(id){
      if(district)return park.center(id);
      if(id==='owner')return {x:level('tailor')===2?1012:1116,y:639};
      if(id==='tailor')return {x:1270,y:646};
      if(id==='fish')return fitTag(bank,95,false,true);
      if(id==='bridge')return Farm.state.layout.court?{x:1250,y:302}:{x:bridge.x,y:bridge.y-24};
      const place=places.find(p=>p.id===id);
      if(place)return {x:place.x,y:place.y-(place.r||0)};
    }
    function hit(p){
      if(!visitor){
        if(Math.abs(p.x-center('fish').x)<110 && Math.abs(p.y-center('fish').y)<51)return 'fish';
        if(Farm.state.layout.court&&Math.abs(p.x-1250)<105&&Math.abs(p.y-302)<38 ||
            Math.abs(p.x-bridge.x)<120 && Math.abs(p.y-154)<46 ||
            YardPaths.crosses(H.bridge,p,p) ||
            Farm.state.town.bridge && p.x>1440&&p.x<1610&&p.y>78&&p.y<229)return 'bridge';
        return;
      }
      if(district)return park.hit(p);
      const grand=level('tailor')===2;
      if(Math.abs(p.x-center('owner').x)<58&&p.y>550&&p.y<738)return 'owner';
      // 名牌与核心入口优先，居民经过时也能直接打开商铺。
      for(const o of places){
        if(Math.abs(p.x-o.x)<84&&(Math.abs(p.y-o.y+o.r)<40||Math.abs(p.y-o.y-25)<35))return o.id;
      }
      const who=SunbayDay.hit(p,true);
      if(who)return who;
      if(p.y>548&&p.y<785&&p.x>(grand?948:1052)&&p.x<(grand?1566:1404))return 'tailor';
      return places.find(o=>Math.abs(o.x-p.x)<o.width*.52 &&
        p.y>=o.y-o.width*.94 && p.y<=o.y+65)?.id;
    }
    function visit(p,id){
      if(district)return park.visit(visitor,p,id);
      if(id==='tailor'||id==='owner')return;
      const o=places.find(v=>v.id===id);
      // 点人时停在身侧，不能把对方脚下或脸上的点当作行走终点。
      if(Farm.residents[id])return visitor.go(SunbayDay.approach(id));
      if(o?.r)visitor.go({x:o.x+142,y:o.y+o.r*.5+110});
      else if(!o && p.x>195 && p.x<1476 && p.y>228)visitor.go(p);
    }

    // 原画只铺到河心。沿原桥面的两条长边续铺木板，桥桩、花篮与阴影压住接缝。

    const stages={
      tailor:[[34,106,252,257,199],[315,68,332,296,232],[672,0,397,364,268]],
      stall:[[16,430,262,269,244],[293,419,335,281,311],[640,373,442,329,379]],
      lodging:[[8,780,290,254,259],[301,704,329,331,297],[635,709,443,326,368]],
      fountain:[[10,1174,259,218,192],[292,1104,319,297,233],[622,1044,451,376,283]]
    };
    const decor={
      palace:[20,0,1216,643],tea:[22,644,298,278],rack:[346,665,271,254],
      seat:[626,710,339,200],lamp:[1014,640,207,278],
      shopper:[77,924,254,326],coffee:[371,919,190,329],bouquet:[656,918,232,336],guest:[982,924,158,327]
    };
    const key=id=>id==='stall'?'flowers':id;
    const tier=id=>TownArt.rank(key(id),Farm.district(Farm.state,id)+1);
    const level=id=>Math.min(2,tier(id)-1);
    const skyline={
      tailor:[[15,18,389,378,336],[417,0,419,395,360]],
      stall:[[851,15,395,377,328],[1,409,413,397,339]],
      lodging:[[434,397,382,410,302],[836,400,418,407,319]],
      fountain:[[415,812,420,384,271],[838,810,416,393,291]]
    };
    const cell=(id,l)=>l<=3?stages[id][l-1]:skyline[id][l-4];
    for(const id of Object.keys(stages)){
      TownArt.register(key(id),(c,l)=>{
        let [a,b,w,h]=cell(id,l),sheet=l<=3?images.square:images['plaza.webp'];
        if(id==='tailor'&&l===3){[a,b,w,h]=decor.palace;sheet=images.spring}
        c.drawImage(sheet,a,b,w,h,-60,-120*h/w,120,120*h/w);
      });
    }
    function arch(c,l){
      c.save();c.lineCap='round';
      for(const x of [-43,43]){
        c.fillStyle=l>=4?'#375e77':'#974c29';c.fillRect(x-3,-43,6,42);
        c.fillStyle='#ffd672';c.fillRect(x-5,-9,10,8);
      }
      if(l===3){
        c.fillStyle='#ca592b';c.beginPath();c.moveTo(-58,-36);c.lineTo(0,-58);c.lineTo(58,-36);c.closePath();c.fill();
        c.fillStyle='#ffc251';c.fillRect(-55,-38,110,4);
      }else{
        for(const [w,k] of [[8,'#87533b'],[5,'#ffcd70'],[2,'#c8ffff']]){
          c.lineWidth=w;c.strokeStyle=k;c.beginPath();c.moveTo(-43,-30);c.quadraticCurveTo(0,l===5?-102:-65,43,-30);c.stroke();
        }
        if(l===5){
          c.strokeStyle='#68fff7';c.lineWidth=3;c.beginPath();c.arc(0,-63,12,0,Math.PI*2);c.stroke();
          glint(c,0,-63,11);
        }
      }
      c.restore();
    }
    TownArt.register('bridge',(c,l)=>{
      for(let i=-5;i<=5;i++){
        c.fillStyle=i%2?'#c8814b':'#e7b26f';c.fillRect(i*10-5,-18,10,18);
      }
      if(l>=2)for(const x of [-45,45])sprite(c,'flowers',x,0,31);
      if(l>=3)arch(c,l);
    });

    const display=document.createElement('canvas');
    const routes=[
      ['coffee',65,591,673,678,0],
      ['shopper',86,503,643,752,1],
      ['bouquet',73,326,412,628,1],
      ['guest',48,1323,1445,748,2]
    ];
    // 来回各走一段，余下时间在花摊、茶座或橱窗驻足。访客不占用建筑热区。
    function stroll(c,t,stage){
      for(const [key,w,a,b,y,min] of routes){
        if(stage<min)continue;
        const f=reduced?0:(t/(3800+2*(b-a))+y)%4;
        const walking=f<1||f>=2&&f<3;
        const x=a+(b-a)*Math.max(0,Math.min(1,f<2?f:3-f));
        prop(c,key,x,y-(walking&&!reduced?Math.abs(Math.sin(t/138))*4:0),w,f>=2);
        if(!walking&&!reduced)glint(c,x+w*.36,y-w*1.42,5+Math.sin(t/230)*3);
      }
    }
    function prop(c,key,x,y,w,flip=false){
      const [a,b,u,v]=decor[key],h=v*w/u;
      c.save();c.translate(x,y);if(flip)c.scale(-1,1);
      shade(c,0,-w*.048,w*.47,w*.11);
      c.drawImage(images.spring,a,b,u,v,-w/2,-h,w,h);c.restore();
    }
    function show(c,id,x,y,scale=1){
      const l=tier(id),d=cell(id,l)[4]*scale;
      TownArt.paint(c,key(id),l,x,y,d);
    }
    function garland(c,x,y,X,Y,drop,count){
      c.save();c.strokeStyle='#85501e';c.lineWidth=3;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo((x+X)/2,(y+Y)/2+2*drop,X,Y);c.stroke();
      for(let j=1;j<count;j++){
        const f=j/count;
        c.save();c.translate(x+(X-x)*f,y+(Y-y)*f+4*drop*f*(1-f));c.rotate(Math.atan2(Y-y+4*drop*(1-2*f),X-x));
        c.fillStyle=['#db583c','#ffcc54','#4cb491','#fc9464'][j%4];c.strokeStyle='#8f511f';c.lineWidth=1.4;
        c.beginPath();c.moveTo(-9,0);c.lineTo(9,0);c.lineTo(0,22);c.closePath();c.fill();c.stroke();
        oval(c,0,6,2.5,2.5,'#ffffdc');c.restore();
      }
      c.restore();
    }
    function deck(c){
      c.save();c.translate(836,470);c.scale(1.1,1.1);c.translate(-836,-470);
      // 从旧桥中段取木纹，沿桥轴续接到石岸，仅绘制菱形桥面和朝水一侧的厚度。
      for(let i=0;i<2;i++){
        c.save();
        c.translate(1350+i*54,235-i*25);
        c.beginPath();
        for(const [x,y] of [[0,0],[55,-26],[113,5],[113,20],[57,46],[57,31]])c.lineTo(x,y);
        c.closePath();c.clip();
        c.drawImage(images.river,-1282,-266);
        c.restore();
      }
      for(const [x,y] of [[1351,234],[1408,264],[1460,188],[1517,220]]){
        c.save();c.beginPath();c.roundRect(x-9.5,y-36,19,41,7);c.clip();
        c.drawImage(images.river,1232,247,20,42,x-10,y-36,20,42);c.restore();
      }
      for(const [x,y] of [[1460,178],[1516,210],[1408,262],[1300,326]]){
        sprite(c,'cosmos',x,y,39);
      }
      c.restore();
    }
    function riverside(c,edit){
      if(Farm.state.town.bridge)deck(c);
      if(edit||trip)return;
      const {town}=Farm.state;
      if(town.bridge){


        show(c,'stall',1585,166,.38);
        const span=tier('bridge');
        if(span>=3){
          c.save();c.translate(1381,273);c.transform(.94,.52,0,1.26,0,0);arch(c,span);c.restore();
        }
        if(level('bridge')){
          for(const [x,y] of [[1289,313],[1513,207]]){
            sprite(c,'gateLight',x,y,62);
            sprite(c,'flowers',x-10,y+11,55);
          }
          if(Farm.festivalPhase(Farm.state)==='open'||Farm.fairPhase(Farm.state.flowerFair)==='open'){
            garland(c,1289,242,1513,136,21,10);
            for(const [x,y] of [[1358,316],[1418,287],[1479,258],[1541,228]])sprite(c,'pink',x,y,52);
          }
        }
      }
    }
    function bridgeLabel(c){
      const {town,inventory}=Farm.state;
      const bank=center('fish');
      sign(c,bank.x,bank.y,'河钓 ›');
      oval(c,bank.x-75,bank.y,34,33,'#75451c');
      oval(c,bank.x-75,bank.y,31,30,'#fff6cb');
      sprite(c,'fish',bank.x-75,bank.y+18,54);
      const mark=Farm.state.layout.court?center('bridge'):{x:bridge.x,y:154};
      sign(c,mark.x,mark.y,town.bridge?'逛集市 ›':inventory.pancake?'送午餐！':'修旧桥 ›');
    }
    function parade(c,t){
      const elapsed=trip.elapsed+=Math.max(0,Math.min(t-trip.last,80));
      trip.last=t;
      const u=reduced ? .68 : Math.min(1,elapsed/3900);
      const {gate,farBank}=bridge;
      const from={x:gate.x-100,y:gate.y-46},end={x:farBank.x+86,y:farBank.y-39};
      const x=from.x+(end.x-from.x)*u;
      const y=x<1274?from.y+(x-from.x)*.18:298-(x-1274)*.477;
      const step=reduced?0:Math.floor(elapsed/194)%2;
      shade(c,x,y,87,16);
      sprite(c,step?'cartB':'cartA',x,y+5,164);
      if(!reduced)for(let i=0;i<8;i++){
        const age=(i*.125+elapsed/1100)%1;
        glint(c,x-54-age*115,y-23-age*125+Math.sin(i*23)*29,Math.sin(age*Math.PI)*9);
      }
      return elapsed>(reduced?1500:4250);
    }

    function market(c,t,viewW,viewH){
      // 只延展边缘的树冠与花带，保留桥头、广场和建筑原比例。
      const x=Math.min(0,836-viewW/2-1),y=Math.min(0,470-viewH/2-1);
      const a=[0,168,1504,1672],b=[0,135,792,941];
      const d=[x,168,1504,1672-x],e=[y,135,792,941-y];
      for(let j=0;j<3;j++)for(let i=0;i<3;i++)
        c.drawImage(district?images.meadow:images.quay,a[i],b[j],a[i+1]-a[i],b[j+1]-b[j],
          d[i],e[j],d[i+1]-d[i]+.6,e[j+1]-e[j]+.6);
      const town=Farm.state.town;
      if(district)return park.draw(c,t,visitor,x,1672-x);
      const pos=visitor.inspect();
      const drawHero=()=>visitor.draw(c,t,{shade,oval,glint},false);

      const plaza=level('fountain'),stage=Math.max(level('lodging'),level('tailor'),level('stall'),plaza);
      if(plaza){
        c.save();c.translate(835,414);c.scale(1,.51);
        for(const [r,color,line] of [[241,'#9f642f',4],[231,'#ffefb8',13],[220,'#cf8a42',5]]){
          c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=line;c.stroke();
        }
        for(let j=0;j<32;j++){
          c.rotate(Math.PI/16);c.fillStyle=j%2?'#bb7551':'#67ab99';c.fillRect(226,-7,10,14);
        }
        c.restore();
      }
      if(pos.y<430)drawHero();
      for(const o of places){
        const {id,x,width,y}=o;
        if(!o.r)continue;
        c.save();
        if(pos.y<430 && Math.abs(pos.x-x)<width*.64)c.globalAlpha=.38;
        if(id==='fountain'&&!town.fountain){
          sprite(c,'shovel',x,y-15,112);
          sprite(c,'hedge',x-68,y+9,71);
          sprite(c,'daisy',x+65,y+6,68);
        }else{
          show(c,id,x,y);
          if(id==='fountain'&&plaza){
            for(const dx of [-1,1]){
              sprite(c,Farm.square(Farm.state).color?'pink':'flowers',x+dx*129,y-8,98);
              if(plaza===2){
                sprite(c,'gateLight',x+dx*173,y-31,68);
                sprite(c,'flowers',x+dx*176,y-10,63);
              }
            }
          }
          if(id==='fountain'&&!reduced)for(let i=0;i<6;i++){
            const f=(t/1250+i*.36)%1;
            glint(c,x-78+i*29,y-66-Math.sin(f*3.14)*44,Math.sin(f*3.14)*10);
          }
        }
        c.restore();
      }
      if(town.fountain&&Farm.state.flowerFair){
        // 花篮与前排长椅错开，保留中间的通路。
        prop(c,'seat',915,704,90);
        flowerBasket(c,915,682,Farm.state.flowerFair.given,.68);
      }

      const grand=level('tailor')===2;
      if(grand){
        if(tier('tailor')===3)prop(c,'palace',1270,730,435);
        else show(c,'tailor',1270,753);
        TownOutfits.kiosk(c,1166,730);
        prop(c,'rack',1507,730,114);
        const suit=Farm.square(Farm.state).display;
        if(suit){
          TownOutfits.show(display,Farm.state.hero,suit);
          const w=92*display.width/display.height;
          c.drawImage(display,1365-w/2,594,w,92);
        }
      }else{show(c,'tailor',1270,730);TownOutfits.kiosk(c,1270,730)}
      {
        prop(c,'tea',425,750,173);
        prop(c,'seat',818,728,174);

        sprite(c,'flowers',343,764,75);
        sprite(c,'flowers',934,750,73);
        if(stage){
          prop(c,'lamp',717,731,99);

          sprite(c,'pink',712,760,79);
        }
        if(grand){
          prop(c,'lamp',1481,519,108);
          sprite(c,'flowers',1481,539,91);
          prop(c,'lamp',203,628,86);
          sprite(c,'flowers',201,654,72);
          SunbayPets.draw(c,{kind:'dog'},621,775,.53,0,true);
        }
      }
      if(stage)sprite(c,'flowers',211,478,95);
      stroll(c,t,stage);
      if(Farm.sky().phase===3&&stage===2){
        c.save();
        for(const [x,y] of [[308,227],[365,179],[422,165],[481,170],[540,192],[595,229],[1091,250],[1280,248],[1390,259],[1266,599]]){
          c.shadowBlur=10;c.shadowColor='#ffab1f';oval(c,x,y,3,3,'#fffbc5');
        }
        c.restore();
      }
      if(stage===2){
        garland(c,622,158,1000,158,40,18);
        for(const x of [622,1000]){
          c.fillStyle='#854c29';c.fillRect(x-4,158,8,122);
          sprite(c,'gateLight',x,206,50);sprite(c,'flowers',x,296,76);
        }
      }
      SunbayDay.draw(c,t,true,{sprite,shade,glint,reduced},pos);
      if(pos.y>=430)drawHero();
    }
    function labels(c){
      if(district)return park.labels(c);
      const town=Farm.state.town;
      const names={stall:'红棚花摊 ›',lodging:'蓝门小楼 ›',
        fountain:town.fountain?'金鱼喷泉 ›':'修喷泉 ›',return:'‹ 回小院'};
      sign(c,1270,752,'小满 · 服装店 ›');
      for(const o of places)sign(c,o.x,o.id==='lodging'?(tier('tailor')>=4?406:418):o.y+(o.r?27:0),names[o.id]);
    }
    function souvenir(c){
      const s=Farm.state;
      c.drawImage(images.quay,315,155,1040,500,0,0,1040,500);
      show(c,'stall',126,323,.82);show(c,'lodging',913,323,.82);
      show(c,'fountain',520,329,1.22);
      garland(c,134,16,901,16,74,21);
      for(const dx of [-1,1])sprite(c,Farm.square(s).color?'pink':'flowers',520+dx*197,347,120);
      for(const [key,x] of [['vendor',394],['baker',646]]){
        if(s.town[key])sprite(c,key+'Body',x,441,118,184,x>520);
      }
      const hero=document.createElement('canvas');
      TownOutfits.show(hero,s.hero,Farm.outfit(s));
      const w=200*hero.width/hero.height;
      c.drawImage(hero,520-w/2,251,w,200);
      flowerBasket(c,520,494,3,.78);
    }
    return {postcard:park.postcard,souvenir,abroad,riverside,bridgeLabel,labels,parade,market,depart,enter,leave,inside,crossing,hit,visit,center,actor:()=>visitor?.inspect()};
  }
  window.Quay={frames,quay};
})();

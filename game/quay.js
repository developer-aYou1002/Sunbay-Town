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
  const places=[
    {id:'stall',x:435,y:471,width:335,r:103},
    {id:'lodging',x:1224,y:464,width:332,r:104},
    {id:'fountain',x:835,y:468,width:255,r:78},
    {id:'return',x:239,y:710,width:245}
  ];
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
      const paths=yard(pool,[stall,house],724,spawn);
      visitor=TownFarmer(hero,images[hero+'-actions'],images[hero+'-turns'],paths,spawn,reduced,images.back);
      visitor.go({x:580,y:605});
    }
    function depart(){
      if(!Farm.state.town.bridge)return;
      district=false;visitor=null;trip={elapsed:0,last:performance.now()};
    }
    function center(id){
      if(district)return park.center(id);
      if(id==='tailor')return {x:1270,y:646};
      if(id==='fish')return fitTag(bank,80);
      if(id==='bridge')return Farm.state.layout.court?{x:1250,y:302}:{x:bridge.x,y:bridge.y-24};
      const place=places.find(p=>p.id===id);
      if(place)return {x:place.x,y:place.y-(place.r||0)};
    }
    function hit(p){
      if(!visitor){
        if(Math.abs(p.x-center('fish').x)<110 && Math.abs(p.y-bank.y)<51)return 'fish';
        if(Math.abs(p.x-bridge.x)<120 && Math.abs(p.y-154)<46 ||
            YardPaths.crosses(H.bridge,p,p) ||
            Farm.state.town.bridge && p.x>1440&&p.x<1610&&p.y>78&&p.y<229)return 'bridge';
        return;
      }
      if(district)return park.hit(p);
      if(Math.abs(p.x-1270)<125 && Math.abs(p.y-647)<107)return 'tailor';
      const who=SunbayDay.hit(p,true);
      if(who)return who;
      return places.find(o=>Math.abs(o.x-p.x)<o.width*.52 &&
        p.y>=o.y-o.width*.94 && p.y<=o.y+65)?.id;
    }
    function visit(p,id){
      if(district)return park.visit(visitor,p,id);
      if(id==='tailor')return;
      const o=places.find(v=>v.id===id);
      // 点人时停在身侧，不能把对方脚下或脸上的点当作行走终点。
      if(Farm.residents[id])return visitor.go(SunbayDay.approach(id));
      if(o?.r)visitor.go({x:o.x+142,y:o.y+o.r*.5+110});
      else if(!o && p.x>195 && p.x<1476 && p.y>228)visitor.go(p);
    }

    // 原画只铺到河心。沿原桥面的两条长边续铺木板，桥桩、花篮与阴影压住接缝。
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
        shade(c,1570,179,55,15);sprite(c,town.vendor?'flowershop':'stall',1570,188,101);
      }
    }
    function bridgeLabel(c){
      const {town,inventory}=Farm.state;
      const bank=center('fish');
      sign(c,bank.x,bank.y,'河钓 ›');
      oval(c,bank.x-75,bank.y,34,33,'#75451c');
      oval(c,bank.x-75,bank.y,31,30,'#fff6cb');
      sprite(c,'fish',bank.x-75,bank.y+18,54);
      sign(c,bridge.x,154,town.bridge?'逛集市 ›':inventory.pancake?'送午餐！':'修旧桥 ›');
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
      if(pos.y<430)drawHero();
      for(const o of places){
        const {id,x,y,width}=o;
        if(!o.r)continue;
        c.save();
        if(pos.y<430 && Math.abs(pos.x-x)<width*.64)c.globalAlpha=.38;
        if(id==='fountain'&&!town.fountain){
          sprite(c,'shovel',x,y-15,112);
          sprite(c,'hedge',x-68,y+9,71);
          sprite(c,'daisy',x+65,y+6,68);
        }else{
          shade(c,x,y-32,width*.55,width*.17);
          sprite(c,id==='stall'&&town.vendor?'flowershop':id,x,y,width);
          if(id==='lodging'){
            for(const [key,dx] of [['vendor',-117],['baker',108]]){
              if(!town[key])continue;
              oval(c,x+dx,y-52,51,51,'#82471e');
              oval(c,x+dx,y-52,47,47,'#fff3cc');
              sprite(c,key,x+dx,y-9,89);
            }
          }
          if(id==='fountain'&&!reduced)for(let i=0;i<6;i++){
            const f=(t/1250+i*.36)%1;
            glint(c,x-78+i*29,y-66-Math.sin(f*3.14)*44,Math.sin(f*3.14)*10);
          }
        }
        c.restore();
      }
      if(Farm.state.flowerFair)flowerBasket(c,834,658,Farm.state.flowerFair.given,1);
      TownOutfits.kiosk(c,1270,700);
      SunbayDay.draw(c,t,true,{sprite,shade,glint,reduced});
      if(pos.y>=430)drawHero();
    }
    function labels(c){
      if(district)return park.labels(c);
      const town=Farm.state.town;
      const names={stall:'花种摊 ›',lodging:'蓝门小楼 · '+(Number(town.vendor)+Number(town.baker))+'/2',
        fountain:town.fountain?'金鱼喷泉 ›':'修喷泉 ›',return:'‹ 回小院'};
      sign(c,1270,724,'小满 · 服装店 ›');
      for(const o of places)sign(c,o.x,o.y+(o.r?27:0),names[o.id]);
    }
    return {abroad,riverside,bridgeLabel,labels,parade,market,depart,enter,leave,inside,crossing,hit,visit,center,actor:()=>visitor?.inspect()};
  }
  window.Quay={frames,quay};
})();

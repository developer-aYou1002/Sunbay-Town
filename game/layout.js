// 晴湾小镇 0.5 · 公共地标、门前落脚点、占地和存档共用世界坐标。
// 单位是菱形的半高，横向半宽为其两倍。中心为地基中心，不是立绘中心。
(() => {
  'use strict';
  const {hull,diamond,crosses,yard}=window.YardPaths;
  const catalogue={
    home:{name:'住宅',r:132,size:558,gate:[108,110]},
    glass:{name:'玻璃花房',r:62,size:244,gate:[82,54]},
    mill:{name:'水磨坊',r:49,size:192,gate:[68,42]},
    coop:{name:'鸡舍',r:64,size:246,gate:[86,54]},
    stove:{name:'灶台',r:54,size:206,gate:[-80,48]},
    pavilion:{name:'春风亭',r:54,size:205,gate:[70,51],cost:16},
    well:{name:'石井',r:38,size:130,gate:[-48,44],cost:8}
  };
  const decor={
    road:{name:'石板路',cost:1},daisy:{name:'雏菊',cost:2},pink:{name:'绣球',cost:3}
  };
  const publicSites={
    bridge:{name:'旧桥',x:1330,y:274,gate:{x:1180,y:309},farBank:{x:1450,y:212}},
    mailbox:{name:'信箱',x:1100,y:320,gate:{x:1030,y:326}}
  };
  const land=[1050,1350,1650],landCost=[18,32],upgradeCost=36;
  const stations=['mill','coop','stove'];
  const own=(o,k)=>typeof k==='string' && Object.prototype.hasOwnProperty.call(o,k);
  const keys=(o,ks)=>o && typeof o==='object' && !Array.isArray(o)
    && Object.keys(o).length===ks.length && ks.every(k=>own(o,k));
  const point=p=>Number.isSafeInteger(p?.x)&&Number.isSafeInteger(p?.y);
  const distance=(a,b)=>Math.abs(a.x-b.x)/2+Math.abs(a.y-b.y);
  const pos=(x,y)=>({x,y});
  const polygon=list=>hull(list.map(([x,y])=>pos(x,y)));
  const bank=polygon([[970,0],[1700,0],[1700,579],[1300,365],[1250,277],[1050,191]]);
  const bridge=polygon([[1154,244],[1283,212],[1448,213],[1448,318],[1280,337],[1154,318]]);
  const fixed=[bank,diamond(publicSites.mailbox,34),polygon([[695,0],[1030,0],[1040,218],[935,240],[731,218]])];
  function initial(modern=false){
    return {revision:0,land:0,level:modern?2:1,
      sites:{home:pos(420,270),glass:pos(180,520),mill:pos(1240,400),coop:pos(300,740),
        stove:pos(1480,640),pavilion:null,well:null},tiles:[]};
  }
  const tiers=['','红瓦小院','现代庭院','晴湾庄园'];
  const price=l=>l.level===1?upgradeCost:72;
  const look=l=>l.skin||l.level;
  const limit=(l,i=l.land)=>l.court?[1430,1540,1650][i]:land[i];
  function spacious(){
    return {...initial(),court:true,sites:{home:pos(560,480),glass:pos(240,1030),mill:pos(1280,570),
      coop:pos(360,1340),stove:pos(1480,770),pavilion:null,well:null}};
  }
  const walls=[[50,590,540,345],[540,345,1030,590],[50,590,540,835],[710,750,1030,590]];
  const fences=walls.map(([x,y,X,Y])=>hull([...diamond(pos(x,y),17),...diamond(pos(X,Y),17)]));
  const seats=diamond(pos(810,622),61);
  const coords=[];
  for(let row=0;row<3;row++)for(let col=0;col<4;col++)coords.push([col,row]);
  for(let row=0;row<3;row++)coords.push([4,row]);
  for(let col=0;col<5;col++)coords.push([col,3]);
  for(let row=0;row<4;row++)coords.push([5,row]);
  function grid(n,l){
    if(l?.court)return {x:1120,y:769,r:56,court:true};
    const [x,y,r]=n<=12?[830,280,63]:n<=14?[792,280,58]:n<=20?[816,279,51]:[815,277,46];
    return {x,y,r};
  }
  function tile(i,g){
    const [a,b]=g.court?[coords[i][1],coords[i][0]]:coords[i];
    return pos(g.x+2*g.r*(a-b),g.y+g.r*(a+b+1));
  }
  function field(n,l){
    const g=grid(n,l),r=g.r;
    const rim=hull(coords.slice(0,n).flatMap((_,i)=>diamond(tile(i,g),r+23.5)));
    return {rim,spawn:l?.court?pos(630,902):n<15?pos(377,518):pos(346,527)};
  }
  // 一次性预留所有扩田阶段，避免布置后开田时压住既有建筑或隔断回家路线。
  const fields=Array.from({length:22},(_,i)=>field(i+3));
  const wide=Array.from({length:22},(_,i)=>field(i+3,{court:true}));
  const area=(n,l)=>(l?.court?wide:fields)[n-3];
  const reserve=hull(fields.flatMap(f=>f.rim));
  // 让每一阶段的田心与作物都清晰可见。
  const crops=fields.flatMap((_,i)=>coords.slice(0,3+i).map((_,j)=>tile(j,grid(3+i))));
  const roofRise={home:244,glass:157,mill:141,coop:160,stove:152,pavilion:157,well:107};
  function entry(layout,id){
    if(own(publicSites,id))return {...publicSites[id].gate};
    const p=layout.sites[id];
    if(!p)return null;
    if(layout.court&&id==='home')return pos(p.x-40,p.y+175);
    const [dx,dy]=catalogue[id].gate;
    return pos(p.x+dx,p.y+dy);
  }
  function sites(layout,workshops){
    return Object.entries(layout.sites).filter(([,p])=>p).map(([id,p])=>{
      const item=catalogue[id],built=id==='glass'?!!workshops.glass:!stations.includes(id)||!!workshops[id];
      const art=id==='home'?'house'+look(layout):id;
      const size=id==='home'?[0,316,444,438][look(layout)]:item.size;
      return {...p,...item,id,art,size,built,door:entry(layout,id),base:p.y+item.r};
    });
  }
  function navigation(layout,workshops,n){
    const blocks=fixed.slice();
    if(layout.court)blocks.push(...fences,seats);
    for(const s of sites(layout,workshops))if(!n||s.built)blocks.push(diamond(s,s.r+16));
    for(const p of layout.tiles)if(p.kind!=='road')blocks.push(diamond(p,41));
    const f=area(n,layout);
    return yard(f?f.rim:layout.court?wide.at(-1).rim:reserve,blocks,limit(layout)-9,(f||area(3,layout)).spawn);
  }
  const overlaps=(a,b)=>a.some(p=>crosses(b,p,p))||b.some(p=>crosses(a,p,p))
    ||a.some((p,i)=>crosses(b,p,a[(i+1)%a.length]));
  function snap(kind,p){
    if(!own(decor,kind)&&kind!=='erase')return pos(Math.round(p.x/20)*20,Math.round(p.y/10)*10);
    const u=(p.x-840)/56,v=(p.y-900)/28,a=Math.round((v+u)/2),b=Math.round((v-u)/2);
    return pos(840+56*(a-b),900+28*(a+b));
  }
  function check(l){
    if(!l||!keys(l,['revision','land','level','sites','tiles',...['court','skin','terrace'].filter(k=>own(l,k))])
       ||(own(l,'court')&&l.court!==true)||(own(l,'skin')&&(![1,2,3].includes(l.skin)||l.skin>l.level))
       ||(own(l,'terrace')&&(l.level!==3||![0,1,2].includes(l.terrace)))||!Number.isSafeInteger(l.revision)
       ||l.revision<0||![0,1,2].includes(l.land)||![1,2,3].includes(l.level)
       ||!keys(l.sites,Object.keys(catalogue))||!Array.isArray(l.tiles)||l.tiles.length>240)
      return '家园布局无效';
    const spawn=area(3,l).spawn;
    const reserved=l.court?wide.at(-1).rim:reserve;
    const occupied=[],doors=[publicSites.bridge.gate,publicSites.mailbox.gate,spawn,area(15,l).spawn];
    function place(p,r,name){
      if(p.x-2*r<48||p.x+2*r>1624||p.y-r<128||p.y+r>land[2])return name+'超出小院边界';
      if(p.y+r>limit(l))return '请先向南扩地';
      const polygon=diamond(p,r);
      if(overlaps(polygon,bridge))return '这里是固定桥位';
      if(fixed.some(f=>overlaps(polygon,f)))return '请避开河岸、信箱和树荫';
      if(overlaps(polygon,reserved))return '请留出农田和扩田空间';
      if(l.court){
        if(name==='住宅'&&(p.x<440||p.x>640||p.y<430||p.y>540))return '请在院内北侧安放住宅';
        if([...(name==='住宅'?fences.slice(2):fences),seats].some(f=>overlaps(polygon,f)))return '请避开庭院围栏和茶座';
        if(name!=='住宅'&&name!=='石井'&&name!=='春风亭'&&r>28&&distance(p,pos(540,590))<245+r)return '请将工坊放在院外';
        if(r>28&&Math.abs(p.x/2+p.y-1217)<r+35&&p.x>360&&p.x<1190)return '请留出院外主路';
      }
      for(const other of occupied)if(distance(p,other.p)<r+other.r)return '与'+other.name+'重叠';
      occupied.push({p,r,name});
    }
    for(const [id,item] of Object.entries(catalogue)){
      const p=l.sites[id];
      if(p===null&&item.cost)continue;
      if(!keys(p,['x','y'])||!point(p)||distance(p,snap(id,p)))return '建筑坐标无效';
      const error=place(p,item.r,item.name);
      if(error)return error;
      if((l.court?coords.map((_,j)=>tile(j,grid(24,l))):crops).some(t=>p.y>t.y&&Math.abs(p.x-t.x)<item.size*.42&&p.y-t.y<roofRise[id]+18))
        return '屋顶会遮住农田，请向外移动';
      doors.push(entry(l,id));
    }
    let count=0;
    for(const p of l.tiles){
      if(!keys(p,['x','y','kind'])||!point(p)||!own(decor,p.kind)||distance(p,snap(p.kind,p)))return '铺设位置无效';
      if(p.kind!=='road'&&++count>40)return '花丛已达 40 簇';
      const error=place(p,28,decor[p.kind].name);
      if(error)return error;
    }
    // 连不通的门即使脚下完全空闲也拒绝。以最不利情形同时保留未建工坊与最大田界。
    const paths=navigation(l,{});
    for(const door of doors){
      if(!paths.walkable(door))return '请勿堵住门口、桥头或落脚点';
      if(!paths.path(spawn,door))return '入口无法到达，请留一条通路';
    }
    return '';
  }
  function plan(state,cmd){
    const l=state.layout,fail=error=>({error});
    if(!cmd||cmd.revision!==l.revision)return fail('布置已变化，请重新选择');
    const {kind,id}=cmd;
    const next={...l,revision:l.revision+1};
    let cost=0;
    if(kind==='upgrade'){
      if(l.level>=3)return fail('住宅已满级');
      next.level++;delete next.skin;cost=price(l);
    }else if(kind==='skin'){
      if(![1,2,3].includes(id)||id>l.level||id===look(l))return fail('请选择已解锁的其他外观');
      next.skin=id;
    }else if(kind==='terrace'){
      if(l.level!==3||![0,1,2].includes(id)||id===(l.terrace||0))return fail('请选择其他露台布置');
      next.terrace=id;
    }else if(kind==='relocate'){
      if(l.court)return fail('已迁入庭院');
      next.court=true;next.sites=spacious().sites;
      if(l.sites.well)next.sites.well=pos(280,610);
      if(l.sites.pavilion)next.sites.pavilion=pos(1380,1240);
      for(const t of l.tiles)cost-=decor[t.kind].cost;
      next.tiles=[];
    }else if(kind==='expand'){
      if(l.land>=land.length-1)return fail('南坡已全部开垦');
      cost=landCost[l.land];next.land++;
    }else if(kind==='place'){
      if(!own(catalogue,id)||!point(cmd))return fail('请选择建筑和位置');
      if(stations.includes(id)&&!state.workshops[id])return fail('请先在木牌处建造');
      if(l.sites[id]&&!distance(l.sites[id],cmd))return fail('请选择新的位置');
      cost=l.sites[id]?0:catalogue[id].cost;
      next.sites={...l.sites,[id]:pos(cmd.x,cmd.y)};
    }else if(kind==='paint'&&(own(decor,id)||id==='erase')){
      if(!Array.isArray(cmd.cells)||!cmd.cells.length||cmd.cells.length>240)return fail('请点选地面');
      next.tiles=l.tiles.slice();
      for(const p of cmd.cells){
        if(!point(p))return fail('铺设位置无效');
        const i=next.tiles.findIndex(t=>distance(t,p)===0);
        if(id==='erase'){
          if(i<0)return fail('只能收回已铺的路和花');
          cost-=decor[next.tiles.splice(i,1)[0].kind].cost;
        }else{
          if(i>=0)return fail('这里已经铺设过了');
          next.tiles.push({...pos(p.x,p.y),kind:id});
          cost+=decor[id].cost;
        }
      }
    }else return fail('请选择布置项目');
    const error=check(next);
    if(error)return fail(error);
    if(cost>state.coins)return fail('还差 '+(cost-state.coins)+' 金币');
    return {layout:next,cost};
  }
  // 五级地基预留只参与选址提示，不能用未来边界否决已经有效的存档。
  // Centerlines are recomputed only on layout changes. Keep the future field clear too.
  function links(l){
    const paths=navigation(l,{}),spawn=area(3,l).spawn;
    const gate=paths.stand(pos(622,794)),fork=paths.stand(pos(1008,711));
    const result=[];
    function connect(id,from,to,r){
      let route=paths.path(from,to);
      if(!route)return;
      result.push({id,points:[from,...route],r});
    }
    connect('home',gate,entry(l,'home'),22);
    connect('gate',gate,spawn,20);
    connect('main',spawn,fork,29);
    connect('bridge',fork,entry(l,'bridge'),14);
    const east=paths.stand(pos(1130,670)),south=paths.stand(pos(442,1000));
    connect('east',fork,east,20);
    connect('mill',east,entry(l,'mill'),15);
    connect('stove',east,entry(l,'stove'),14);
    connect('south',spawn,south,22);
    connect('glass',south,entry(l,'glass'),14);
    connect('coop',south,entry(l,'coop'),13);
    connect('tea',entry(l,'home'),paths.stand(pos(734,657)),12);
    return result;
  }
  const market=[
    {id:'stall',x:435,y:471,width:335,r:103},
    {id:'lodging',x:1224,y:395,width:332,r:104},
    {id:'fountain',x:835,y:468,width:255,r:78},
    {id:'return',x:239,y:710,width:245}
  ];
  function survey(layout,cmd){
    const l=cmd&&Number.isFinite(cmd.x)?{...layout,sites:{...layout.sites,[cmd.id]:pos(cmd.x,cmd.y)}}:layout;
    const lots=sites(l,{}).map(s=>{
      const reserve=s.r+({home:16,mill:11,coop:12,stove:9,glass:11}[s.id]||0);
      return {...s,reserve,foot:diamond(s,s.r),outline:diamond(s,reserve),activity:diamond(s.door,14)};
    });
    const fields=l.court?wide.at(-1).rim:reserve;
    for(const a of lots){
      const other=lots.find(b=>b!==a&&(distance(a,b)<a.reserve+b.reserve||distance(a,b.door)<a.reserve+12));
      a.conflict=other?other.name:overlaps(a.outline,fields)?'扩田区':
        overlaps(a.outline,bridge)||fixed.some(f=>overlaps(a.outline,f))?'公共区':
        a.x-2*a.reserve<48||a.x+2*a.reserve>1624||a.y+a.reserve>limit(l)||a.y-a.reserve<128?'地界':
        l.tiles.some(t=>distance(t,a)<a.reserve+28)?'装饰':'';
    }
    return {lots,fields,bank,bridge,market};
  }
  window.Homestead=Object.freeze({links,survey,market,initial,check,plan,entry,sites,field:area,spacious,tiers,price,limit,look,walls,coords,grid,tile,land,
    landCost,upgradeCost,catalogue,decor,publicSites,stations,snap,navigation,reserve,bridge,fixed,distance});
})();

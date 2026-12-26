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
  const coords=[];
  for(let row=0;row<3;row++)for(let col=0;col<4;col++)coords.push([col,row]);
  for(let row=0;row<3;row++)coords.push([4,row]);
  for(let col=0;col<5;col++)coords.push([col,3]);
  for(let row=0;row<4;row++)coords.push([5,row]);
  function grid(n){
    const [x,y,r]=n<=12?[830,280,63]:n<=14?[792,280,58]:n<=20?[816,279,51]:[815,277,46];
    return {x,y,r};
  }
  function tile(i,g){
    const [a,b]=coords[i];
    return pos(g.x+2*g.r*(a-b),g.y+g.r*(a+b+1));
  }
  function field(n){
    const g=grid(n),r=g.r,rows=n>=15?4:3,cols=n>20?6:n>12?5:4;
    const flowers=Array.from({length:cols*3},(_,i)=>({
      x:g.x-2*rows*r+2*r*(i+.5)/3-18, y:g.y+rows*r+r*(i+.5)/3+45,size:55+(i*17)%18
    }));
    const rim=hull(coords.slice(0,n).flatMap((_,i)=>diamond(tile(i,g),r+23.5))
      .concat(flowers.map(({x,y})=>pos(x-14,y+8))));
    return {rim,flowers,spawn:rows===3?pos(377,518):pos(346,527)};
  }
  // 一次性预留所有扩田阶段，避免布置后开田时压住既有建筑或隔断回家路线。
  const fields=Array.from({length:13},(_,i)=>field(i+12));
  const reserve=hull(fields.flatMap(f=>f.rim));
  // 屋檐可以盖住田边花带，但要让每一阶段的田心与作物都清晰可见。
  const crops=fields.flatMap((_,i)=>coords.slice(0,12+i).map((_,j)=>tile(j,grid(12+i))));
  const roofRise={home:244,glass:157,mill:141,coop:160,stove:152,pavilion:157,well:107};
  function entry(layout,id){
    if(own(publicSites,id))return {...publicSites[id].gate};
    const p=layout.sites[id];
    if(!p)return null;
    const [dx,dy]=catalogue[id].gate;
    return pos(p.x+dx,p.y+dy);
  }
  function sites(layout,workshops){
    return Object.entries(layout.sites).filter(([,p])=>p).map(([id,p])=>{
      const item=catalogue[id],built=!stations.includes(id)||!!workshops[id];
      const art=id==='home'&&layout.level===1?'cottage':id;
      const size=art==='cottage'?464:item.size;
      return {...p,...item,id,art,size,built,door:entry(layout,id),base:p.y+item.r};
    });
  }
  function navigation(layout,workshops,n){
    const blocks=fixed.slice();
    for(const s of sites(layout,workshops))if(!n||s.built)blocks.push(diamond(s,s.r+16));
    for(const p of layout.tiles)if(p.kind!=='road')blocks.push(diamond(p,41));
    const area=fields[n-12];
    return yard(area?area.rim:reserve,blocks,land[layout.land]-9,area?.spawn||fields[0].spawn);
  }
  const overlaps=(a,b)=>a.some(p=>crosses(b,p,p))||b.some(p=>crosses(a,p,p))
    ||a.some((p,i)=>crosses(b,p,a[(i+1)%a.length]));
  function snap(kind,p){
    if(!own(decor,kind)&&kind!=='erase')return pos(Math.round(p.x/20)*20,Math.round(p.y/10)*10);
    const u=(p.x-840)/56,v=(p.y-900)/28,a=Math.round((v+u)/2),b=Math.round((v-u)/2);
    return pos(840+56*(a-b),900+28*(a+b));
  }
  function check(l){
    if(!keys(l,['revision','land','level','sites','tiles'])||!Number.isSafeInteger(l.revision)
       ||l.revision<0||![0,1,2].includes(l.land)||![1,2].includes(l.level)
       ||!keys(l.sites,Object.keys(catalogue))||!Array.isArray(l.tiles)||l.tiles.length>240)
      return '家园布局无效';
    const occupied=[],doors=[publicSites.bridge.gate,publicSites.mailbox.gate,fields[0].spawn,fields[3].spawn];
    function place(p,r,name){
      if(p.x-2*r<48||p.x+2*r>1624||p.y-r<128||p.y+r>land[2])return name+'超出小院边界';
      if(p.y+r>land[l.land])return '请先向南扩地';
      const polygon=diamond(p,r);
      if(overlaps(polygon,bridge))return '这里是固定桥位';
      if(fixed.some(f=>overlaps(polygon,f)))return '请避开河岸、信箱和树荫';
      if(overlaps(polygon,reserve))return '请留出农田和扩田空间';
      for(const other of occupied)if(distance(p,other.p)<r+other.r)return '与'+other.name+'重叠';
      occupied.push({p,r,name});
    }
    for(const [id,item] of Object.entries(catalogue)){
      const p=l.sites[id];
      if(p===null&&item.cost)continue;
      if(!keys(p,['x','y'])||!point(p)||distance(p,snap(id,p)))return '建筑坐标无效';
      const error=place(p,item.r,item.name);
      if(error)return error;
      if(crops.some(t=>p.y>t.y&&Math.abs(p.x-t.x)<item.size*.42&&p.y-t.y<roofRise[id]+18))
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
      if(!paths.path(fields[0].spawn,door))return '入口无法到达，请留一条通路';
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
      if(l.level>=2)return fail('住宅已是现代庭院');
      next.level++;cost=upgradeCost;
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
  window.Homestead=Object.freeze({initial,check,plan,entry,sites,field:n=>fields[n-12],coords,grid,tile,land,
    landCost,upgradeCost,catalogue,decor,publicSites,stations,snap,navigation,reserve,bridge,fixed,distance});
})();

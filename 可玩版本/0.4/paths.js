// 脚底在世界坐标中寻路。障碍已为角色留出余量，允许沿边走，不穿过内部。
(() => {
  'use strict';
  const cross = (a,b,p) => (b.x-a.x)*(p.y-a.y)-(b.y-a.y)*(p.x-a.x);
  const distance = (a,b) => Math.hypot(a.x-b.x,a.y-b.y);
  function hull(points){
    const sorted = points.slice().sort((a,b)=>a.x-b.x||a.y-b.y);
    function half(list){
      const side=[];
      for(const p of list){
        while(side.length>1 && cross(side.at(-2),side.at(-1),p)<=0) side.pop();
        side.push(p);
      }
      side.pop();
      return side;
    }
    return half(sorted).concat(half(sorted.reverse()));
  }
  // 依次裁掉各条边以外的部分。只剩下一个接触点时仍然可以通行。
  function crosses(poly,a,b){
    let lo=0,hi=1;
    for(let i=0;i<poly.length;i++){
      const p=poly[i],q=poly[(i+1)%poly.length];
      const from=cross(p,q,a)-.001,to=cross(p,q,b)-.001;
      if(from<=0 && to<=0)return false;
      if(from<=0)lo=Math.max(lo,from/(from-to));
      if(to<=0)hi=Math.min(hi,from/(from-to));
      if(lo>=hi)return false;
    }
    return true;
  }
  function yard(tiles,r,flowers,buildings={}){
    // 庭院、温室、鸡舍、信箱、灶台、围栏与河岸（水磨坊）。扩田后按实际田块和花带重建轮廓。
    const polygons=[
      [[55,110],[710,110],[710,255],[395,430],[115,326]],
      [[0,405],[178,365],[282,425],[282,544],[150,607],[0,550]],
      buildings.coop && [[146,705],[302,610],[457,690],[530,847],[310,902],[146,832]],
      [[1068,294],[1196,294],[1196,361],[1087,361]],
      buildings.stove && [[1380,570],[1490,511],[1610,572],[1610,683],[1492,745],[1380,707]],
      [[1355,792],[1610,657],[1672,657],[1672,815],[1450,883],[1355,865]],
      [[1110,0],[1672,0],[1672,600],[1470,510],[1305,432],[1280,337]]
    ].filter(Boolean).map(list=>hull(list.map(([x,y])=>({x,y}))));
    const rim=hull(tiles.flatMap(({x,y})=>[
      {x:x-2*r-47,y},{x,y:y-r-23.5},{x:x+2*r+47,y},{x,y:y+r+23.5}
    ]).concat(flowers.map(({x,y})=>({x:x-14,y:y+8}))));
    polygons.push(rim);
    const walkable=p=>p.x>=66 && p.x<=1580 && p.y>=221 && p.y<=839
      && !polygons.some(poly=>crosses(poly,p,p));
    const clear=(a,b)=>!polygons.some(poly=>crosses(poly,a,b));
    // 在固定的障碍顶点间预计算可直行的边，每次只补上起点和终点。
    const corners=polygons.flat().filter(walkable);
    const links=corners.map(a=>corners.map(b=>clear(a,b)?distance(a,b):Infinity));
    function path(start,end){
      if(!walkable(start)||!walkable(end))return null;
      if(clear(start,end))return [end];
      const nodes=[...corners,end],last=corners.length;
      const cost=nodes.map(p=>clear(start,p)?distance(start,p):Infinity);
      const prev=nodes.map(()=>-1),visited=new Set();
      while(true){
        let i=-1;
        for(let j=0;j<nodes.length;j++){
          if(!visited.has(j) && cost[j]<(i<0?Infinity:cost[i]))i=j;
        }
        if(i===-1)return null;
        if(i===last){
          const out=[];
          for(;i!==-1;i=prev[i])out.unshift(nodes[i]);
          return out;
        }
        visited.add(i);
        for(let j=0;j<nodes.length;j++){
          if(visited.has(j))continue;
          const d=j===last?(clear(nodes[i],end)?distance(nodes[i],end):Infinity):links[i][j];
          if(cost[i]+d<cost[j]){cost[j]=cost[i]+d;prev[j]=i;}
        }
      }
    }
    // 同一笔取一个田边落脚点。尽量站在作物后方，避免挡住倒计时。
    const stops=[];
    rim.forEach((a,i)=>{
      const b=rim[(i+1)%rim.length],n=Math.ceil(distance(a,b)/32);
      for(let j=0;j<n;j++){
        const p={x:a.x+(b.x-a.x)*j/n,y:a.y+(b.y-a.y)*j/n};
        if(walkable(p))stops.push(p);
      }
    });
    function approach(start,target){
      // 人物朝斜前方俯身，不能站在作物前面背对目标。给伸手和壶嘴留出横向距离。
      const score=p=>distance(p,target)+distance(p,start)*.2
        +Math.max(0,p.y-target.y+12)*10+Math.max(0,56-Math.abs(p.x-target.x))*2;
      for(const p of stops.slice().sort((a,b)=>score(a)-score(b))){
        const route=path(start,p);
        if(route)return route;
      }
      return null;
    }
    // 扩田或建造后仍站在原地。脚下被占时，沿新边界找最近的可走点。
    function stand(p){
      if(walkable(p))return {x:p.x,y:p.y};
      let best=null;
      function consider(q){
        if(walkable(q) && (!best||distance(q,p)<distance(best,p)))best=q;
      }
      for(const poly of polygons)poly.forEach((a,i)=>{
        const b=poly[(i+1)%poly.length],dx=b.x-a.x,dy=b.y-a.y;
        const u=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy)));
        consider({x:a.x+u*dx,y:a.y+u*dy});
      });
      corners.forEach(consider);
      return best;
    }
    return {walkable,clear,path,approach,stand};
  }
  window.YardPaths=yard;
})();

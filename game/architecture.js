// 纯表现层。方案图和试景级别不进入存档、配方、碰撞或升级判断。
window.TownArt=(()=>{
  'use strict';
  const definitions=[
    ['home','住宅','红瓦小屋 现代庭院 双翼花园 光伏别墅 云顶花园','室内布置','庭院灌溉'],
    ['mill','水磨坊','溪畔木轮 石砌磨房 双仓磨坊 智能输料 水力智造','磨粉与饲料','按订单补粉'],
    ['coop','鸡舍','草棚 木屋 双巢舍 恒温育雏 生态牧场','喂养产蛋','按余粮投喂'],
    ['stove','灶台','柴火灶 砖砌厨房 双炉坊 恒温烤炉 智慧厨房','翻饼烹饪','智能控温'],
    ['stall','早餐摊','手推车 雨棚摊 早餐铺 自取橱窗 云端餐车','早餐售卖','自动补柜'],
    ['glass','玻璃花房','暖苗棚 玻璃花屋 双跨温室 水培长廊 晴光花园','种花交花','感应喷灌'],
    ['warehouse','仓库','木箱棚 谷仓 双仓 分拣库 立体仓库','整理库存','分类出库'],
    ['tailor','服装店','裁缝屋 成衣店 时装馆 光影展厅 云裳中心','试穿换装','智能搭配'],
    ['flowers','花摊','花车 花亭 花艺铺 保鲜展台 花艺工坊','鲜花委托','订单配花'],
    ['lodging','居民楼','村舍 双层公寓 连廊公寓 屋顶花园 生态社区','居民来访','访客调度'],
    ['fountain','广场喷泉','石泉 花池 叠水喷泉 音律水幕 星环喷泉','广场庆典','感应灯光'],
    ['bridge','花桥','木桥 花桥 廊桥 光带桥 星门桥','两岸通行','智能照明'],
    ...Farm.projects.map(p=>[p.id,p.name,({
      nursery:'育苗床 小苗房 育苗温室 控温苗圃 智能育苗中心',cafe:'烤箱屋 面包房 面包商街 自助烘焙 智能烘焙街',
      coach:'车亭 候车室 客运站 电能总站 智慧枢纽',depot:'货棚 货场 跨镇货栈 传送站 自动货港',
      tram:'站台 雨棚站 轻轨站 充电站 磁轨枢纽',solar:'电池板 集电棚 光伏站 储能站 追光电站'
    })[p.id],p.benefit,({nursery:'按需育苗',cafe:'智能配货',coach:'自动排班',depot:'货物调度',tram:'自动转运',solar:'负载调节'})[p.id]])
  ];
  const layers=['shadow','base','body','machine','front','fx'];
  const anchors={foot:[0,0],door:[0,-6],badge:[0,10],machine:[32,-33],hit:[0,-40]};
  const plans=definitions.map(([id,name,titles,service,auto])=>({id,name,service,auto,
    levels:titles.split(' ').map((title,i)=>({title,rank:i+1,anchors,
      parts:Object.fromEntries(layers.map(layer=>[layer,id+'/'+(i+1)+'/'+layer])),
      cost:i<3?'沿用原解锁条件、消耗和用时':'仅试景，不消耗材料或时间',
      purpose:i<3?service:(i===3?'设备辅助':'自动化候选')+' · '+auto
    }))}));
  const fixed=['信箱','茶座','围栏','路灯','花木','石井','春风亭','河钓牌','广场座椅'];
  const painters=new Map(),trial=new Map();
  function rank(id,fallback){return trial.get(id)||fallback}
  function blueprint(c,id,l){
    c.save();c.translate(0,-3);c.fillStyle='#fff1bf';c.strokeStyle='#845636';c.lineWidth=2;
    const towers=[[0,1],[-34,.59],[36,.78],[-14,1.28],[20,1.47]];
    for(const [x,k] of towers.slice(0,l)){
      const h=k*40;c.fillRect(x-19,-h,38,h);c.strokeRect(x-19,-h,38,h);
      c.beginPath();c.moveTo(x-25,-h);c.lineTo(x,-h-18);c.lineTo(x+25,-h);c.closePath();
      c.fillStyle=l<4?'#e5794d':'#3aa7ab';c.fill();c.stroke();
      c.fillStyle='#55848b';c.fillRect(x-9,-h+6,18,12);c.fillStyle='#fff1bf';
    }
    c.restore();
  }
  function paint(c,id,l,x,y,w,t=0,state={}){
    const fn=painters.get(id);
    c.save();c.translate(x,y);c.scale(w/120,w/120);
    c.fillStyle='#58452640';c.beginPath();c.ellipse(0,-1,55,10,0,0,Math.PI*2);c.fill();
    if(fn)fn(c,l,t,state);else blueprint(c,id,l);
    c.restore();
  }
  let current=0,chosen=1;
  function book(modal,close){
    modal('晴湾建筑图鉴','<div id="plans"><div id="tabs"></div><canvas id="compare" width="1220" height="253"></canvas><div id="ranks"></div><p id="note"></p><div class="actions"><button id="tryArt">试景</button><button class="sub" id="clearArt">恢复原貌</button></div></div>');
    const el=id=>document.getElementById(id);
    function refresh(){
      const p=plans[current],l=p.levels[chosen-1];
      el('tabs').innerHTML=plans.map((r,i)=>'<button class="cream" id="plan-'+r.id+'" aria-pressed="'+(current===i)+'">'+r.name+'</button>').join('');
      el('ranks').innerHTML=p.levels.map(r=>'<button class="cream" id="rank-'+r.rank+'" aria-pressed="'+(r.rank===chosen)+'">'+r.title+'</button>').join('');
      el('note').textContent=p.name+' · '+chosen+' 级 · '+(painters.has(p.id)?'外观试景':'轮廓草案')+' · '+l.purpose+' · '+l.cost;
      el('tryArt').textContent='仅试外观';el('tryArt').disabled=!painters.has(p.id);
      const c=el('compare').getContext('2d');c.clearRect(0,0,1220,253);
      for(let i=0;i<5;i++)paint(c,p.id,i+1,122+i*244,226,205);
    }
    el('tabs').onclick=e=>{const i=plans.findIndex(r=>'plan-'+r.id===e.target.id);if(i>=0){current=i;refresh()}};
    el('ranks').onclick=e=>{if(e.target.id.startsWith('rank-')){chosen=+e.target.id.slice(5);refresh()}};
    el('tryArt').onclick=()=>{trial.set(plans[current].id,chosen);close();Qingwan.rebuild()};
    el('clearArt').onclick=()=>{trial.clear();close();Qingwan.rebuild()};
    refresh();
  }
  return {plans,fixed,rank,book,paint,register:(id,fn)=>painters.set(id,fn),reset:()=>trial.clear()};
})();

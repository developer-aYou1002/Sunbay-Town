// 家园草案只驻留在界面中。确认时重新核价、检查整张地图和存档版本。
(() => {
  'use strict';
  const H=window.Homestead,$=id=>document.getElementById(id);
  const names={...H.catalogue,...H.decor,erase:{name:'收回花路'},expand:{name:'扩建南坡'},upgrade:{name:'现代庭院'}};
  function editor({modal,close,art,toast,success,workshop}){
    let draft=null,south=false;
    function menu(){
      const s=Farm.state,l=s.layout;
      const cards=[];
      function card(id,picture,label,disabled=false){
        cards.push('<button class="designCard" id="design-'+id+'"'+(disabled?' disabled':'')+'>'+
          art(picture)+'<span>'+names[id].name+'<small>'+label+'</small></span></button>');
      }
      for(const [id,item] of Object.entries(H.catalogue)){
        const label=id==='glass'&&Farm.garden(s).stage!==2?'预留地 · 查看':H.stations.includes(id)&&!s.workshops[id]?'查看建造 ›':l.sites[id]?'移动 · 免费':item.cost+' 金币';
        card(id,id==='home'&&l.level===1?'cottage':id,label);
      }
      card('upgrade','home',l.level===2?'已升级':H.upgradeCost+' 金币',l.level===2);
      for(const [id,item] of Object.entries(H.decor))card(id,id,item.cost+' 金币 / 格');
      card('erase','basket','按原价退回');
      const max=l.land===H.land.length-1;
      modal('家园布置','<div class="yardSummary">'+art('coin')+s.coins+' 金币<span>住宅 '+l.level+' 级</span>南坡 '+l.land+' / 2</div>'+
        '<div class="designGrid">'+cards.join('')+'</div><div class="yardFoot">先选物件，再点地图。确认后才收取金币。'+
        '<button class="primary" id="design-expand"'+(max?' disabled':'')+'>'+art('shovel')+
        (max?'南坡已开满':'扩地 · '+H.landCost[l.land]+' 金币')+'</button></div>');
      $('panel').className='yardPanel';
      for(const id of Object.keys(names))$('design-'+id).onclick=()=>{
        if(id==='glass'&&Farm.garden(s).stage!==2)return workshop(id);
        if(H.stations.includes(id)&&!s.workshops[id])return workshop(id);
        begin(id);
      };
    }
    function begin(id){
      close();
      $('hud').hidden=true;$('editor').hidden=false;
      const l=Farm.state.layout,paint=id==='erase'||H.decor[id];
      const kind=id==='expand'||id==='upgrade'?id:paint?'paint':'place';
      const cmd={id:kind==='upgrade'?'home':id,kind,revision:l.revision};
      const old=l.sites[cmd.id];
      if(paint)cmd.cells=[];
      else if(old)Object.assign(cmd,old);
      draft={cmd,quote:{},old,view:Qingwan.camera()};
      const target=kind==='expand'?{x:836,y:H.land[l.land]+135}:old||{x:836,y:H.land[l.land]-180};
      focus(target);
      $('tool').textContent=names[id].name;
      $('applyEdit').textContent=({upgrade:'确认升级',expand:'确认扩地',paint:id==='erase'?'确认收回':'确认铺设',place:old?'确认搬迁':'确认购买'})[kind];
      $('undoEdit').hidden=!paint;
      refresh();
    }
    function focus(p){
      south=p.y>800;
      $('visit').textContent=south?'农田 ↑':'南坡 ↓';
      Qingwan.focus(p,1.03);
    }
    function refresh(){
      const {cmd,old}=draft,{kind,id}=cmd;
      const blank=kind==='place'&&(!Number.isFinite(cmd.x)||(old&&!H.distance(cmd,old)))||
        kind==='paint'&&!cmd.cells.length;
      const quote=draft.quote=blank?{}:H.plan(Farm.state,cmd);
      const help=kind==='place'?'点空地选址，拖建筑微调，圆点是入口':kind==='paint'?
        (cmd.cells.length?(id==='erase'?'拖已选格连收，拖空地平移':'拖已选格连铺，拖空地平移'):'点格子选起点，拖空地平移'):kind==='expand'?'浅绿区域是新增土地，可摆放建筑和花路':'红瓦小院换成两层住宅，保留原有位置';
      $('advice').textContent=quote.error||help;
      $('guidance').classList.toggle('invalid',!!quote.error);
      const cost=quote.cost??(kind==='place'?(old?0:H.catalogue[id].cost):kind==='expand'?H.landCost[Farm.state.layout.land]:
        kind==='upgrade'?H.upgradeCost:(H.decor[id]?.cost||0)*cmd.cells.length);
      $('quote').textContent=(kind==='paint'?cmd.cells.length+' 格 · ':'')+(cost<0?'退 '+(-cost):'花 '+cost)+' / 持有 '+Farm.state.coins;
      if(!blank&&!quote.error){
        const amount=cost===0?'免费':cost<0?'退 '+(-cost):'花 '+cost;
        $('quote').textContent=(kind==='paint'?cmd.cells.length+' 格 · ':'')+amount+' · 余 '+(Farm.state.coins-cost);
      }
      $('applyEdit').disabled=blank||!!quote.error;
      $('undoEdit').disabled=!cmd.cells?.length;
    }
    function handle(p){
      const c=draft.cmd;
      if(c.kind==='paint'&&c.cells.length){
        const start=H.snap(c.id,p);
        if(c.cells.some(t=>!H.distance(t,start))){
          const original=c.cells.slice();
          return {start,original,rollback(){
            if(draft?.cmd===c){c.cells=original;refresh();}
          }};
        }
      }
      if(c.kind==='place'&&Number.isFinite(c.x)&&Math.abs(p.x-c.x)<H.catalogue[c.id].size*.48
         &&p.y<c.y+H.catalogue[c.id].r&&p.y>c.y-H.catalogue[c.id].size*.63)
        return {x:p.x-c.x,y:p.y-c.y};
    }
    function place(p,offset){
      const cmd=draft.cmd;
      if(cmd.kind==='paint'&&offset?.start){
        // 从选中格沿最近的菱形轴画直线。每次由起点重算，往回拖就能收短。
        const {start,original}=offset;
        const dx=(p.x-start.x)/56,dy=(p.y-start.y)/28;
        const axis=dx*dy>=0?1:-1;
        const n=Math.round((dx+axis*dy)/2);
        if(offset.n===n&&offset.axis===axis)return;
        offset.n=n;offset.axis=axis;
        cmd.cells=original.slice();
        for(let i=1;i<=Math.abs(n);i++){
          const step=i*Math.sign(n);
          const cell={x:start.x+56*step,y:start.y+28*axis*step};
          if(!cmd.cells.some(t=>!H.distance(t,cell)))cmd.cells.push(cell);
        }
      }else if(cmd.kind==='paint'){
        const cell=H.snap(cmd.id,p),i=cmd.cells.findIndex(t=>!H.distance(cell,t));
        if(i>=0)cmd.cells.splice(i,1);
        else cmd.cells.push(cell);
      }else if(cmd.kind==='place'){
        Object.assign(cmd,H.snap(cmd.id,offset?{x:p.x-offset.x,y:p.y-offset.y}:p));
      }
      refresh();
    }
    function finish(){
      draft=null;Qingwan.cancel();$('hud').hidden=false;$('editor').hidden=true;
    }
    function cancel(){
      const view=draft.view;
      finish();Qingwan.focus(view,view.z);
    }
    $('cancelEdit').onclick=cancel;
    $('visit').onclick=()=>focus(south?{x:836,y:470}:{x:836,y:H.land[Farm.state.layout.land]-85});
    $('undoEdit').onclick=()=>{draft.cmd.cells.pop();refresh();};
    $('applyEdit').onclick=()=>{
      if(!draft||$('applyEdit').disabled)return;
      const {cmd,quote}=draft;
      if(!success(Farm.arrange(cmd)))return;
      finish();Qingwan.rebuild();
      const p=cmd.cells?.at(-1)||cmd;
      if(Number.isFinite(p.x))Qingwan.focus(p);
      toast(({place:'已安放'+names[cmd.id].name,paint:cmd.id==='erase'?'花路已收回':'花路已铺好',expand:'南坡扩建完成',upgrade:'搬进现代庭院啦'})[cmd.kind]+
        (quote.cost?'　'+(quote.cost<0?'+':'−')+Math.abs(quote.cost)+' 金币':'　免费'));
    };
    $('design').onclick=menu;
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&draft)cancel();});
    return {edit:()=>draft,place,handle};
  }
  window.YardEditor=editor;
})();

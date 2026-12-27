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
        card(id,id==='home'?'house'+H.look(l):id,label);
      }
      names.upgrade.name=l.level===3?'住宅满级':H.tiers[l.level+1];
      card('upgrade','house'+Math.min(l.level+1,3),l.level===3?'外观与露台':H.price(l)+' 金币',false);
      for(const [id,item] of Object.entries(H.decor))card(id,id,item.cost+' 金币 / 格');
      card('erase','basket','按原价退回');
      const max=l.land===H.land.length-1;
      modal('家园布置','<div class="yardSummary">'+art('coin')+s.coins+' 金币<span>住宅 '+l.level+' 级</span>南坡 '+l.land+' / 2<button class="cream" id="looks">外观与露台</button>'+
        (l.court?'':'<button class="cream" id="moveCourt">迁入庭院</button>')+'</div>'+
        '<div class="designGrid">'+cards.join('')+'</div><div class="yardFoot">先选物件，再点地图。确认后才收取金币。'+
        '<button class="primary" id="design-expand"'+(max?' disabled':'')+'>'+art('shovel')+
        (max?'南坡已开满':'扩地 · '+H.landCost[l.land]+' 金币')+'</button></div>');
      $('panel').className='yardPanel';
      $('looks').onclick=looks;
      if(!l.court)$('moveCourt').onclick=relocate;
      for(const id of Object.keys(names))$('design-'+id).onclick=()=>{
        if(id==='glass'&&Farm.garden(s).stage!==2)return workshop(id);
        if(H.stations.includes(id)&&!s.workshops[id])return workshop(id);
        if(id==='upgrade'&&l.level===3)return looks();
        begin(id);
      };
    }
    function commit(cmd,message){
      if(!success(Farm.arrange(cmd)))return;
      close();Qingwan.rebuild();Qingwan.focus({x:Farm.state.layout.sites.home.x,y:Farm.state.layout.sites.home.y+78},1.08);
      toast(message);
    }
    function relocate(){
      const s=Farm.state,cmd={kind:'relocate',revision:s.layout.revision},q=H.plan(s,cmd);
      if(q.error)return toast(q.error);
      modal('免费迁入宽庭院','<p>住宅、工坊和已购井亭移到新址，保留住宅等级、室内陈设和生产进度。田格数量不变。</p>'+
        '<p>原有花路按原价退回 '+(-q.cost)+' 金币，迁入后余额 '+(s.coins-q.cost)+'。不能直接切回旧地图，建议先在存档簿备份。</p>'+
        '<div class="actions"><button id="stayHere" class="sub">保留原址</button><button id="acceptMove" class="primary">确认迁入</button></div>');
      $('stayHere').onclick=menu;
      $('acceptMove').onclick=()=>commit(cmd,'搬进宽庭院了，点右上角定位可切换到农田');
    }
    function looks(){
      const l=Farm.state.layout;
      const controls=(kind,entries,current)=>entries.map(([id,image,title])=>
        '<button class="homeChoice cream" id="'+kind+id+'" '+(current===id?'disabled':'')+'>'+art(image)+
        '<span>'+title+(current===id?' · 使用中':'')+'</span></button>').join('');
      const skins=[1,2,3].slice(0,l.level).map(i=>[i,'house'+i,H.tiers[i]]);
      const garden=[[0,'house3','原木茶席'],[1,'flowers','绣球花廊'],[2,'gateLight','双灯暖夜']];
      modal('我的住宅 · '+l.level+' 级','<p>换外观免费，保留等级、家具和布置方案。</p><div class="homeRow">'+controls('skin',skins,H.look(l))+'</div>'+
        (l.level===3?'<p>露台布置 · 换回庄园外观可见</p><div class="homeRow">'+controls('terrace',garden,l.terrace||0)+'</div>':'<p>二级可切换两套室内方案，三级可布置露台。</p>')+
        '<button id="backDesign" class="sub">返回布置</button>');
      $('panel').className='looksPanel';
      $('backDesign').onclick=menu;
      for(const kind of ['skin','terrace'])for(const [id,,title] of kind==='skin'?skins:garden){
        const b=$(kind+id);if(b)b.onclick=()=>commit({kind,id,revision:l.revision},'已选择'+title);
      }
    }
    function landmark(id){
      const s=Farm.state,l=s.layout;
      if(id==='well'){
        const empty=s.plots.filter(p=>!p).length;
        modal('石井 · 播种预算','<p>当前有 '+empty+' 块空田，持有 '+s.coins+' 金币</p><div class="homeRow">'+
          ['wheat','carrot','tomato'].map(k=>'<div class="homeChoice">'+art(k)+'<span>'+Farm.crops[k].name+' · '+empty*Farm.crops[k].cost+' 金币</span></div>').join('')+
          '</div><p>按空田全部播同一种作物估算。点田照常播种，无需取水。</p>');
        $('panel').className='looksPanel';return;
      }
      const prev=Qingwan.camera();
      if(!Qingwan.poseAt(id))return toast('亭前道路不通');
      $('toast').hidden=true;
      $('hud').hidden=true;
      const exit=document.createElement('button');exit.id='endPhoto';exit.className='cream';exit.textContent='‹ 结束合影';
      $('ui').append(exit);
      function follow(){
        if(!exit.isConnected)return;
        const actor=Qingwan.actor(),site=l.sites.pavilion;
        if(actor.phase==='idle'){Qingwan.faceCamera();Qingwan.focus({x:site.x,y:site.y-35},1.42)}
        else {Qingwan.focus(actor,1.12);requestAnimationFrame(follow)}
      }
      follow();
      function done(){exit.remove();$('hud').hidden=false;Qingwan.focus(prev,prev.z);document.removeEventListener('keydown',escape,true)}
      function escape(e){if(e.key==='Escape'){e.stopImmediatePropagation();done()}}
      document.addEventListener('keydown',escape,true);exit.onclick=done;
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
      if(kind==='place'&&!old&&l.court&&(id==='well'||id==='pavilion'))Object.assign(cmd,id==='well'?{x:280,y:610}:{x:1380,y:1240});
      draft={cmd,quote:{},history:[],old,view:Qingwan.camera()};
      if(kind==='upgrade'){
        const row=document.createElement('div');row.id='compareHome';
        row.innerHTML=art('house'+H.look(l))+'<span>›</span>'+art('house'+(l.level+1))+
          '<b>'+(l.level===1?'二级 · 两套客厅布置':'三级 · 露台布置')+'</b>';
        $('editor').append(row);Qingwan.icons(row);
      }
      const target=kind==='expand'?{x:836,y:H.limit(l)+80}:old||(Number.isFinite(cmd.x)?cmd:{x:836,y:H.limit(l)-180});
      focus(target);
      $('tool').textContent=names[id].name;
      $('applyEdit').textContent=({upgrade:'确认升级',expand:'确认扩地',paint:id==='erase'?'确认收回':'确认铺设',place:old?'确认搬迁':'确认购买'})[kind];
      $('survey').hidden=kind!=='place';
      $('survey').textContent='五级规划';
      $('undoEdit').textContent=paint?'撤一格':'撤一步';
      $('undoEdit').hidden=!paint&&!(kind==='place'&&old);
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
        (cmd.cells.length?(id==='erase'?'拖已选格连收，拖空地平移':'拖已选格连铺，拖空地平移'):'点格子选起点，拖空地平移'):kind==='expand'?'浅绿区域是新增土地，可摆放建筑和花路':'保留家具和原址，旧外观随时换回';
      draft.map=draft.survey?H.survey(Farm.state.layout,cmd):null;
      const plot=draft.map?.lots.find(p=>p.id===id);
      const note=plot?.conflict?'五级预留与'+plot.conflict+'相交': '虚线为五级地界，圆点为入口';
      $('advice').textContent=quote.error||(draft.survey?note:help);
      $('guidance').classList.toggle('invalid',!!quote.error);
      const cost=quote.cost??(kind==='place'?(old?0:H.catalogue[id].cost):kind==='expand'?H.landCost[Farm.state.layout.land]:
        kind==='upgrade'?H.price(Farm.state.layout):(H.decor[id]?.cost||0)*cmd.cells.length);
      $('quote').textContent=(kind==='paint'?cmd.cells.length+' 格 · ':'')+(cost<0?'退 '+(-cost):'花 '+cost)+' / 持有 '+Farm.state.coins;
      if(!blank&&!quote.error){
        const amount=cost===0?'免费':cost<0?'退 '+(-cost):'花 '+cost;
        $('quote').textContent=(kind==='paint'?cmd.cells.length+' 格 · ':'')+amount+' · 余 '+(Farm.state.coins-cost);
      }
      $('applyEdit').disabled=blank||!!quote.error;
      $('undoEdit').disabled=kind==='place'?!draft.history.length:!cmd.cells?.length;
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
        return {x:p.x-c.x,y:p.y-c.y,origin:{x:c.x,y:c.y},rollback(){
          if(draft?.cmd!==c||!this.recorded)return;
          draft.history.pop();
          Object.assign(c,this.origin);this.recorded=false;refresh();
        }};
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
        const to=H.snap(cmd.id,offset?{x:p.x-offset.x,y:p.y-offset.y}:p);
        if(cmd.x===to.x&&cmd.y===to.y)return;
        if(draft.old&&(!offset||!offset.recorded)){
          if(draft.history.length>=64)draft.history.shift();
          draft.history.push({x:cmd.x,y:cmd.y});
          if(offset)offset.recorded=true;
        }
        Object.assign(cmd,to);
      }
      refresh();
    }
    function finish(){
      $('compareHome')?.remove();draft=null;Qingwan.cancel();$('hud').hidden=false;$('editor').hidden=true;
    }
    function cancel(){
      const view=draft.view;
      finish();Qingwan.focus(view,view.z);
    }
    $('survey').onclick=()=>{
      draft.survey=!draft.survey;
      $('survey').textContent=draft.survey?'关闭规划':'五级规划';
      refresh();Qingwan.cancel();
    };
    $('cancelEdit').onclick=cancel;
    $('visit').onclick=()=>focus(south?{x:836,y:470}:{x:836,y:H.limit(Farm.state.layout)-85});
    $('undoEdit').onclick=()=>{
      if(draft.cmd.kind==='place'){const prev=draft.history.pop();Object.assign(draft.cmd,prev);focus(prev)}
      else draft.cmd.cells.pop();
      refresh();
    };
    $('applyEdit').onclick=()=>{
      if(!draft||$('applyEdit').disabled)return;
      const {cmd,quote}=draft;
      if(!success(Farm.arrange(cmd)))return;
      finish();Qingwan.rebuild();
      const p=cmd.cells?.at(-1)||cmd;
      if(Number.isFinite(p.x))Qingwan.focus(p);
      toast(({place:'已安放'+names[cmd.id].name,paint:cmd.id==='erase'?'花路已收回':'花路已铺好',expand:'南坡扩建完成',upgrade:'已升级为'+H.tiers[Farm.state.layout.level]})[cmd.kind]+
        (quote.cost?'　'+(quote.cost<0?'+':'−')+Math.abs(quote.cost)+' 金币':'　免费'));
    };
    $('design').onclick=menu;
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&draft)cancel();});
    return {edit:()=>draft,place,handle,landmark};
  }
  window.YardEditor=editor;
})();

// 独立试验台。仅读取建档瞬间的快照，不调用正式档交易和存储接口。
window.SunbayLab=(()=>{
  'use strict';
  const key='sunbay.lab.1';
  const machines={
    field:{name:'农田',choices:Object.keys(Farm.crops)},
    garden:{name:'花房',choices:Farm.blooms.map((b,i)=>'stem'+i)},
    mill:{name:'磨坊',choices:['flour','feed']},
    coop:{name:'鸡舍',choices:['egg']},
    stove:{name:'灶台',choices:['pancake']},
    bench:{name:'练习机',choices:['sample']}
  };
  const products={
    coins:{name:'金币'},packet:{name:'花种包'},gift:{name:'赠种'},
    ...Farm.recipes,...Farm.crops,...Object.fromEntries(Farm.blooms.map((b,i)=>['stem'+i,b])),
    sample:{name:'样品',seconds:5,inputs:{part:2}},
    part:{name:'零件'}
  };
  const label=k=>products[k].name;
  const clone=x=>JSON.parse(JSON.stringify(x));
  function create(s,now){
    const stock={...s.inventory,part:8,sample:0};
    const g=Farm.garden(s);
    Object.assign(stock,{coins:s.coins,packet:Farm.packets(s),gift:g.gifts||0});
    Farm.blooms.forEach((b,i)=>stock['stem'+i]=g.stems?.[i]||0);
    const beds={
      field:s.plots.map(t=>t&&{item:t.crop,due:now+Farm.remaining(t,now)}),
      garden:g.stage===2?g.pots.map(t=>t&&{item:'stem'+t.kind,due:Farm.ripens(t)}):[]
    };
    const locked={stove:!s.workshops.stove,mill:!s.workshops.mill,coop:!s.workshops.coop};
    const order={...s.order?.items};
    const lab={beds,locked,order,v:4,rev:0,seq:0,wall:now,time:now,stock,devices:{},log:[],capacity:20};
    for(const [id,{choices}] of Object.entries(machines)){
      const item=choices[0];
      lab.devices[id]={id,slot:0,item,target:stock[item]+3,reserve:id==='bench'?1:0,limit:3,count:0,run:false,job:null};
    }
    return lab;
  }
  function record(l,id,serial,text){
    l.log.unshift({time:l.time,id,serial,text});l.log.length=Math.min(64,l.log.length);
  }
  const keep=(l,d,k)=>Math.max(d.reserve,l.order[k]||0);
  const prepare=(l,d)=>d.id==='coop'&&l.stock.feed<=keep(l,d,'feed')&&!l.locked.mill;
  function inputs(l,d){
    if(prepare(l,d))return Farm.recipes.feed.inputs;
    const p=products[d.item];
    if(d.id==='field')return d.item==='cosmos'?{packet:1}:p.cost?{coins:p.cost}:{};
    if(d.id==='garden')return l.stock.gift?{gift:1}:{coins:p.price};
    return p.inputs;
  }
  function blocked(l,d,manual){
    const beds=l.beds[d.id];
    if(l.locked[d.id]||beds&&d.slot>=beds.length)return '尚未解锁';
    if(d.job)return '加工中';
    if(!manual&&d.count>=d.limit)return '已到次数上限';
    const have=l.stock[d.item];
    if(have>=l.capacity)return '该货位已满';
    if(!manual&&have>=d.target)return '目标已达成';
    const plant=beds?.[d.slot];
    if(plant)return plant.item===d.item?'':'已有'+label(plant.item)+'，请切换品种';
    if(prepare(l,d)&&l.devices.mill.job||d.id==='mill'&&l.devices.coop.job?.milling>l.time)return '等磨坊腾空';
    for(const [k,n] of Object.entries(inputs(l,d))){
      if(l.stock[k]<n+keep(l,d,k))return label(k)+'不足 · 需 '+n+' 留 '+keep(l,d,k);
    }
    return '';
  }
  function begin(l,id,manual=false){
    const d=l.devices[id],why=blocked(l,d,manual);
    if(why)return why;
    const p=products[d.item],cost=[];
    const extra=prepare(l,d)?Farm.recipes.feed.seconds*1000:0;
    const beds=l.beds[id],plant=beds?.[d.slot];
    for(const [k,n] of Object.entries(plant?{}:inputs(l,d))){
      l.stock[k]-=n;cost.push(label(k)+' −'+n);
    }
    if(beds){
      cost.push(plant?'接续原株':'播种与灌溉');
      beds[d.slot]=null;
    }
    if(extra)cost.push('磨料后喂养');
    d.job={milling:extra?l.time+extra:0,serial:++l.seq,item:d.item,due:plant?Math.max(l.time,plant.due):l.time+extra+p.seconds*1000};
    record(l,id,l.seq,(manual?'手动':'自动')+' · '+cost.join('、'));
    return '';
  }
  // 先收齐同一时刻所有产物，再按固定顺序投料。每次开工占用独立货位。
  function advance(l,to){
    for(;;){
      let next=Infinity;
      for(const [id,d] of Object.entries(l.devices)){
        const j=d.job;
        if(!j||j.due>l.time)continue;
        l.stock[j.item]++;d.count++;d.job=null;
        record(l,id,j.serial,label(j.item)+' +1 → '+l.stock[j.item]);
      }
      for(const [id,d] of Object.entries(l.devices)){
        if(d.run&&!d.job)begin(l,id);
        if(d.job?.milling>l.time)next=Math.min(next,d.job.milling);
        if(d.job)next=Math.min(next,d.job.due);
      }
      if(next>to){l.time=to;return}
      l.time=next;
    }
  }
  function change(l,now,id,cmd){
    const d=l.devices[id];
    if(!l.off)advance(l,l.time+Math.max(0,now-l.wall));
    l.wall=Math.max(l.wall,now);
    if(cmd==='power'){
      l.off=!l.off;
      record(l,id,0,l.off?'断电，冻结剩余时间':'复电，继续原批次');
    }
    if(l.off&&cmd!=='stopAll')return '';
    if(cmd==='stopAll'){
      for(const device of Object.values(l.devices))device.run=false;
      record(l,id,0,'全部停机，在途批次保留');
    }
    if(cmd==='step')advance(l,l.time+10000);
    if(!d.run&&!d.job){
      const choices=machines[id].choices;
      if(cmd==='variety'){
        d.item=choices[(choices.indexOf(d.item)+1)%choices.length];
        d.target=l.stock[d.item]+3;
      }
      if(cmd==='plot'&&l.beds[id]?.length)d.slot=(d.slot+1)%l.beds[id].length;
    }
    if((l.locked[id]||l.beds[id]?.length===0)&&['run','manual'].includes(cmd))return '先在小院解锁，再重建试验档';
    if(cmd==='run')d.run=!d.run;
    if(cmd==='manual'){
      d.run=false;
      if(!d.job){const error=begin(l,id,true);if(error)return error}
    }
    for(const [k,max] of [['target',99],['limit',12],['reserve',20]]){
      if(cmd===k+'Up'||cmd===k+'Down')d[k]=Math.max(k==='reserve'?0:1,Math.min(max,d[k]+(cmd===k+'Up'?1:-1)));
    }
    if(!l.off)advance(l,l.time);return '';
  }
  function open({modal,act,on,toast,close,home=false}){
    let raw,l,id='bench',overview=home;
    const load=()=>{
      raw=localStorage.getItem(key);l=raw?JSON.parse(raw):null;
    };
    function dispatch(cmd){
      try{
        if(localStorage.getItem(key)!==raw)return toast('试验档已变化，请重新进入');
        const draft=cmd==='new'?create(Farm.state,Date.now()):clone(l);
        const msg=change(draft,Date.now(),id,cmd);
        draft.rev++;
        const data=JSON.stringify(draft);
        localStorage.setItem(key,data);l=draft;raw=data;
        render();if(msg)toast(msg);
      }catch{toast('试验档不可用，未改动正式档')}
    }
    function start(){
      modal('自动化试验台','<p>建立独立测试档，复制当前库存做练习。<br>每种成品最多存 20 份，结算不会写回小院。<br>退出后继续计时，回来按记录补算。</p><div class="actions">'+
        act('labExit','返回','sub')+act('labNew',l?'覆盖旧试验档':'建立试验档')+'</div>');
      on('labExit',l?.v===4?render:close);on('labNew',()=>dispatch('new'));
    }
    // 倒数不重绘按钮，避免按住时焦点丢失。离开面板后由下一次读档补算。
    function clock(){
      if(l.off)return;
      const status=document.getElementById('labStatus');
      function refresh(){
        if(!status.isConnected)return;
        const left=Math.max(0,Date.now()-l.wall);
        const jobs=Object.values(l.devices).map(x=>x.job).filter(Boolean);
        if(!jobs.length)return;
        if(jobs.some(j=>j.due<=l.time+left)&&!document.querySelector('.lab button:active'))return dispatch('syncLab');
        const j=l.devices[id].job;
        if(j)status.textContent=status.textContent.replace(/还需 \d+ 秒/,'还需 '+Math.max(0,Math.ceil((j.due-l.time-left)/1000))+' 秒');
        setTimeout(refresh,250);
      }
      setTimeout(refresh,250);
    }
    function dashboard(){
      const goods=['wheat','feed','flour','egg','pancake'];
      const inventory=goods.map(k=>label(k)+' '+l.stock[k]).join('　');
      const devices=Object.values(l.devices);
      const running=devices.filter(d=>d.run).length,finishing=devices.filter(d=>!d.run&&d.job).length;
      const status=l.off?'已断电，离线时间不计入生产。':running?running+' 台已开启，停机后在途批次仍会入库。':
        finishing?finishing+' 台正在收尾，不再自动投料。':'自动化已停，点设备可手动操作。';
      const cards=Object.entries(l.devices).map(([k,d])=>{
        const state=l.off&&d.job?'冻结 · 剩 '+Math.ceil((d.job.due-l.time)/1000)+' 秒':d.job?(d.run?'生产中':'收尾中'):blocked(l,d,false)||(d.run?'待命':'已暂停');
        return act('control-'+k,machines[k].name+' · '+label(d.item)+'<br><small>'+state+'</small>',d.job&&!l.off?'primary':'cream');
      });
      modal('住宅设备 · 测试档','<div class="lab"><strong>仓库　'+inventory+'</strong>'+
        '<div class="labBoard">'+cards.join('')+'</div><p id="labStatus">'+status+'</p>'+
        '<div class="actions">'+act('resetLab','重建','small')+act('power',l.off?'复电':'断电试验','sub')+act('stopAll','全部停机','sub')+act('step','+10 秒','sub')+act('labExit',home?'回房间':'回小院')+'</div></div>');
      for(const k of Object.keys(machines))on('control-'+k,()=>{if(l.off)return toast('请先复电');id=k;overview=false;dispatch('syncLab')});
      for(const k of ['step','stopAll','power'])on(k,()=>dispatch(k));
      document.getElementById('step').disabled=!!l.off;
      document.getElementById('stopAll').disabled=!running;
      on('resetLab',start);on('labExit',close);clock();
    }
    function render(){
      if(l.off)overview=true;
      if(overview)return dashboard();
      const d=l.devices[id],p=products[d.item];
      const reason=d.job?label(d.item)+' · 还需 '+Math.ceil((d.job.due-l.time)/1000)+' 秒':blocked(l,d,false)||'待命';
      const recipe=inputs(l,d),beds=l.beds[id];
      const entries=Object.keys(recipe).map(k=>label(k)+' '+l.stock[k]+'（用 '+recipe[k]+(l.order[k]?' 订单保留 '+l.order[k]:'')+'）');
      if(l.locked[id]||beds?.length===0)entries.splice(0,entries.length,'先在小院解锁，再重建');
      else if(beds?.[d.slot])entries.splice(0,entries.length,'接续'+label(beds[d.slot].item));
      else if(!entries.length)entries.push('免费');
      const shortage=Object.entries(recipe).find(([k,n])=>l.stock[k]<n+keep(l,d,k));
      const source=!d.job&&shortage&&({wheat:'field',feed:'mill',flour:'mill',egg:'coop'})[shortage[0]];
      const help=source?act('labSource','去'+machines[source].name,'sub'):'';
      const tabs=Object.keys(machines).map(k=>act('lab-'+k,machines[k].name,k===id?'primary':'cream')).join('');
      const choose=machines[id].choices.length>1?act('variety','换品种','sub'):'';
      const slot=beds?.length?act('plot','第 '+(d.slot+1)+' / '+beds.length+' 格','cream'):'';
      modal('自动化 · 独立测试档','<div class="lab"><div class="labTabs">'+tabs+slot+choose+'</div><strong>'+machines[id].name+'　'+entries.join('、')+' → '+p.name+' '+l.stock[d.item]+' / '+l.capacity+'</strong>'+
        '<p id="labStatus">'+(d.run?(d.job?'自动':'自动等待'):d.job?'本批完成后停机':'已停机')+' · '+reason+'　完成 '+d.count+' 次</p>'+
        '<div class="labRules">'+[['target','目标'],['reserve','留料'],['limit','限次']].map(([k,title])=>
          '<div>'+act(k+'Down','−','cream')+title+' '+d[k]+act(k+'Up','+','cream')+'</div>').join('')+'</div>'+
        '<div class="actions">'+act('run',d.run?'暂停':'自动运行')+act('manual',d.job?'接管本批':'手动一次','sub')+act('step','快进 10 秒','sub')+act('history','流水','sub')+'</div>'+
        '<div class="actions">'+act('boardLab','设备总览','sub')+(help||act('syncLab','刷新','sub'))+act('labExit',home?'回房间':'回小院')+'</div></div>');
      for(const k of ['target','reserve','limit'])for(const dir of ['Up','Down'])on(k+dir,()=>dispatch(k+dir));
      if(source)on('labSource',()=>{id=source;dispatch('syncLab')});
      for(const k of ['run','manual','step','syncLab'])if(document.getElementById(k))on(k,()=>dispatch(k));
      for(const k of Object.keys(machines))on('lab-'+k,()=>{id=k;dispatch('syncLab')});
      for(const k of ['plot','variety']){
        const button=document.getElementById(k);
        if(button){button.disabled=d.run||!!d.job;on(k,()=>dispatch(k))}
      }
      if(l.locked[id]||beds?.length===0)for(const k of ['run','manual','variety'])document.getElementById(k).disabled=true;
      clock();
      on('boardLab',()=>{overview=true;dispatch('syncLab')});on('labExit',close);
      on('history',()=>{
        const lines=l.log.map(e=>'#'+e.serial+' · '+machines[e.id].name+'　'+e.text);
        modal('最近流水 · 测试档','<div class="labLog"></div>'+act('labReturn','返回'));
        document.querySelector('.labLog').textContent=lines.join('\n')||'还没有开工记录';
        on('labReturn',()=>dispatch('syncLab'));
      });
    }
    try{load();if(l?.v===4)dispatch('syncLab');else start()}catch{toast('无法读取试验档')}
  }
  return {key,create,change,open};
})();

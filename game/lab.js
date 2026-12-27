// 独立试验台。仅读取建档瞬间的快照，不调用正式档交易和存储接口。
window.SunbayLab=(()=>{
  'use strict';
  const key='sunbay.lab.1';
  const machines={
    bench:{name:'练习机',choices:['sample']}
  };
  const products={
    sample:{name:'样品',seconds:5,inputs:{part:2}},
    part:{name:'零件'}
  };
  const label=k=>products[k].name;
  const clone=x=>JSON.parse(JSON.stringify(x));
  function create(s,now){
    const stock={...s.inventory,part:8,sample:0};
    const lab={v:1,rev:0,seq:0,wall:now,time:now,stock,devices:{},log:[],capacity:20};
    for(const [id,{choices}] of Object.entries(machines)){
      const item=choices[0];
      lab.devices[id]={item,target:stock[item]+3,reserve:1,limit:3,count:0,run:false,job:null};
    }
    return lab;
  }
  function record(l,id,serial,text){
    l.log.unshift({time:l.time,id,serial,text});l.log.length=Math.min(64,l.log.length);
  }
  function blocked(l,d,manual){
    if(d.job)return '加工中';
    if(!manual&&d.count>=d.limit)return '已到次数上限';
    const have=l.stock[d.item];
    if(have>=l.capacity)return '该货位已满';
    if(!manual&&have>=d.target)return '目标已达成';
    for(const [k,n] of Object.entries(products[d.item].inputs)){
      if(l.stock[k]<n+d.reserve)return label(k)+'不足 · 需 '+n+' 留 '+d.reserve;
    }
    return '';
  }
  function begin(l,id,manual=false){
    const d=l.devices[id],why=blocked(l,d,manual);
    if(why)return why;
    const p=products[d.item],cost=[];
    for(const [k,n] of Object.entries(p.inputs)){
      l.stock[k]-=n;cost.push(label(k)+' −'+n);
    }
    d.job={serial:++l.seq,item:d.item,due:l.time+p.seconds*1000};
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
        if(d.job)next=Math.min(next,d.job.due);
      }
      if(next>to){l.time=to;return}
      l.time=next;
    }
  }
  function change(l,now,id,cmd){
    const d=l.devices[id];
    advance(l,l.time+Math.max(0,now-l.wall));
    l.wall=Math.max(l.wall,now);
    if(cmd==='step')advance(l,l.time+10000);
    if(cmd==='run')d.run=!d.run;
    if(cmd==='manual'){
      d.run=false;
      if(!d.job){const error=begin(l,id,true);if(error)return error}
    }
    for(const [k,max] of [['target',99],['limit',12],['reserve',20]]){
      if(cmd===k+'Up'||cmd===k+'Down')d[k]=Math.max(k==='reserve'?0:1,Math.min(max,d[k]+(cmd===k+'Up'?1:-1)));
    }
    advance(l,l.time);return '';
  }
  function open({modal,act,on,toast,close}){
    let raw,l,id='bench';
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
      on('labExit',l?render:close);on('labNew',()=>dispatch('new'));
    }
    // 倒数不重绘按钮，避免按住时焦点丢失。离开面板后由下一次读档补算。
    function clock(){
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
    function render(){
      const d=l.devices[id],p=products[d.item];
      const reason=d.job?label(d.item)+' · 还需 '+Math.ceil((d.job.due-l.time)/1000)+' 秒':blocked(l,d,false)||'待命';
      const entries=Object.keys(p.inputs).map(k=>label(k)+' '+l.stock[k]+'（用 '+p.inputs[k]+'）');
      modal('自动化 · 独立测试档','<div class="lab"><strong>'+machines[id].name+'　'+entries.join('、')+' → '+p.name+' '+l.stock[d.item]+' / '+l.capacity+'</strong>'+
        '<p id="labStatus">'+(d.run?(d.job?'自动':'自动等待'):d.job?'本批完成后停机':'已停机')+' · '+reason+'　完成 '+d.count+' 次</p>'+
        '<div class="labRules">'+[['target','目标'],['reserve','留料'],['limit','限次']].map(([k,title])=>
          '<div>'+act(k+'Down','−','cream')+title+' '+d[k]+act(k+'Up','+','cream')+'</div>').join('')+'</div>'+
        '<div class="actions">'+act('run',d.run?'暂停':'自动运行')+act('manual',d.job?'接管本批':'手动一次','sub')+act('step','快进 10 秒','sub')+act('history','流水','sub')+'</div>'+
        '<div class="actions">'+act('resetLab','重建','small')+act('syncLab','刷新','sub')+act('labExit','回小院')+'</div></div>');
      for(const k of ['target','reserve','limit'])for(const dir of ['Up','Down'])on(k+dir,()=>dispatch(k+dir));
      for(const k of ['run','manual','step','syncLab'])on(k,()=>dispatch(k));
      clock();
      on('resetLab',start);on('labExit',close);
      on('history',()=>{
        const lines=l.log.map(e=>'#'+e.serial+' · '+machines[e.id].name+'　'+e.text);
        modal('最近流水 · 测试档','<div class="labLog"></div>'+act('labReturn','返回'));
        document.querySelector('.labLog').textContent=lines.join('\n')||'还没有开工记录';
        on('labReturn',()=>dispatch('syncLab'));
      });
    }
    try{load();if(l)dispatch('syncLab');else start()}catch{toast('无法读取试验档')}
  }
  return {key,create,change,open};
})();

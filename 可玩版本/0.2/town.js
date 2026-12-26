(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const scene=window.Qingwan, farm=window.Farm;
  const art=(name,cls='')=>'<canvas aria-hidden="true" data-art="'+name+'" class="'+cls+'"></canvas>';
  const seeds=Object.entries(farm.crops);
  const amount=(key,s=farm.state)=>s.inventory[key];
  const ready=(o)=>o && Object.entries(o.items).every(([k,n])=>amount(k)>=n);
  const act=(id,label,css='primary')=>'<button id="'+id+'" class="'+css+'">'+label+'</button>';
  const on=(id,fn)=>{$(id).onclick=fn;};
  const say=(id,value)=>{if($(id).textContent!==value)$(id).textContent=value;};
  let hero='boy',selected='wheat',toastTimer,canClose=true,dialogOpen=false;
  function toast(message,ms=2150,delivery=false){
    clearTimeout(toastTimer);say('toast',message);
    $('toast').classList.toggle('delivery',delivery);
    $('toast').hidden=false;$('toast').classList.toggle('up',dialogOpen);
    toastTimer=setTimeout(()=>$('toast').hidden=true,ms);
  }
  function success(result){
    if(!result.ok){toast(result.error,3600);return false;}
    update();return true;
  }
  function modal(title,body,closable=true){
    scene.cancel();dialogOpen=true;canClose=closable;$('toast').hidden=true;
    $('heading').textContent=title;$('content').innerHTML=body;
    $('close').hidden=!closable;$('shade').hidden=false;
    $('hud').inert=$('welcome').inert=true;
    scene.icons($('content'));
  }
  function close(){
    dialogOpen=false;$('shade').hidden=true;$('content').replaceChildren();
    $('hud').inert=$('welcome').inert=false;
    $('toast').hidden=true;
  }
  function tick(){
    const s=farm.state;
    if(!s)return;
    const ripe=s.plots.filter(t=>t&&!farm.remaining(t)).length;
    let line='';
    const drag=scene.preview();
    if(drag?.length){
      const crop=farm.crops[drag.crop],n=drag.length;
      if(drag.mode==='harvest')line='松手收获 '+n+' 格';
      else if(crop.cost*n>s.coins)line='金币只够种 '+Math.floor(s.coins/crop.cost)+' 格'+crop.name;
      else line='松手种下 '+n+' 格'+crop.name+(crop.cost?' · '+crop.cost*n+' 金币':'');
    }else if(!s.completed){
      const n=4-amount('wheat'),w=s.plots.filter(t=>t?.crop==='wheat');
      const growing=w.filter(t=>farm.remaining(t)>0);
      if(n<=0)line='小麦已备齐，点左侧订单交货';
      else if(ripe)line='划过成熟的作物，收进仓库';
      else if(!s.plots.includes(null))line='田已种满，等成熟后滑动收获';
      else if(w.length>=n)line='小麦生长中 · '+Math.ceil(Math.min(...growing.map(t=>farm.remaining(t)))/1000)+' 秒后收获';
      else if(selected!=='wheat')line='木匠还需要 '+n+' 份小麦';
      else line=w.length||n<4?'再种 '+(n-w.length)+' 格小麦，备齐首单':'在空田上划过 4 格，种下小麦';
    } else if(s.plots.length===12){
      line=s.coins>=40?'点右下角「扩田」，开出第 13 块田':'扩田还差 '+(40-s.coins)+' 金币，去仓库卖些收成';
    } else if(ready(s.order))line='货物已备齐，可以交单啦';
    else if(ripe)line=ripe+' 格已成熟，滑动收获';
    say('hint',line);
  }
  function update(){
    const s=farm.state;if(!s)return;
    const xp=s.level===1?0:(s.xp-10)%30,max=s.level===1?10:30;
    $('money').querySelector('strong').textContent=String(s.coins);
    say('level',String(s.level));$('profile').querySelector('b').textContent=xp+' / '+max;
    $('profile').querySelector('i').style.width=xp/max*100+'%';
    const o=farm.order(s);
    $('order').innerHTML=art('list','pin')+(o?'<strong>'+o.client+'订单</strong>'+
      Object.entries(o.items).map(([k,n])=>'<span class="count">'+art(k)+Math.min(n,amount(k))+' / '+n+'</span>').join('')+
      '<small>'+(ready(o)?'交付订单 ›':'查看订单 ›')+'</small>':
      '<strong>新订单</strong><span class="count">'+art('shovel')+'扩田</span><small>开田后解锁</small>');
    $('order').classList.toggle('ready',!!ready(o));scene.icons($('order'));
    const sum=Object.values(s.inventory).reduce((a,b)=>a+b,0);
    const badge=$('warehouse').querySelector('b');
    badge.textContent=sum>99?'99+':sum;badge.hidden=!sum;
    const canBuy=s.unlocks.expansion && s.plots.length<24 && s.coins>=farm.expandCost(s);
    $('expand').querySelector('b').hidden=!canBuy;
    $('expand').classList.toggle('shine',canBuy&&s.plots.length===12);
    tick();
  }
  function select(key){
    selected=key;
    for(const [k] of seeds)$('seed-'+k).setAttribute('aria-pressed',String(k===key));
    tick();
  }
  function choose(id){
    hero=id;
    for(const k of ['boy','girl'])$(k).setAttribute('aria-pressed',String(k===id));
  }
  function play(){
    close();const s=farm.state;
    $('veil').hidden=$('welcome').hidden=!!s;$('hud').hidden=!s;
    if(s){
      $('portrait').src='assets/'+s.hero+'.png';select('wheat');update();
    }else choose('boy');
    scene.show(s);
  }
  function tend(mode,ids,key,first){
    const s=farm.state;
    if(!ids.length){
      const plant=s.plots[first];
      if(plant){
        scene.celebrate([first],'water');
        toast(farm.crops[plant.crop].name+' · 还需 '+Math.ceil(farm.remaining(plant)/1000)+' 秒',1100);
      }
      return;
    }
    const result=mode==='harvest'?farm.harvest(ids):farm.plant(ids,key);
    if(!success(result))return;
    scene.celebrate(result.ids,mode,s.plots);
    if(mode==='harvest'){
      const warehouse=$('warehouse');
      warehouse.classList.remove('arrive');
      void warehouse.offsetWidth;
      warehouse.classList.add('arrive');
      const harvest=seeds.map(([k,c])=>[c.name,amount(k)-amount(k,s)]).filter(([,n])=>n);
      toast(harvest.map(([name,n])=>name+' +'+n).join('　')+'　已入库',1450,true);
    }else if(ids.length>result.ids.length)toast('金币不足，已种 '+result.ids.length+' 格。小麦免费');
  }
  function order(){
    const s=farm.state,o=s.order;
    if(!o)return expand();
    const full=ready(o);
    const lines=Object.entries(o.items).map(([k,n])=>{
      const short=Math.max(0,n-amount(k));
      return '<div class="line">'+art(k)+'<div class="summary">'+farm.crops[k].name+
        '<small>仓库有 '+amount(k)+' 份</small></div><span class="'+(short?'warn':'good')+'">'+
        (short?'还差 '+short+' 份':'已备齐')+'</span><strong>'+Math.min(n,amount(k))+' / '+n+'</strong></div>';
    });
    modal(o.client+'的订单',(o.id===1?'<p>“修桥的师傅们要吃馒头，帮我备点小麦吧！”</p>':'')+
      lines.join('')+'<div class="reward">交付奖励 '+art('coin')+' +'+o.coins+'<span class="star">★</span> +'+o.xp+' 经验</div>'+
      (full?act('deliver','交付订单'):act('goPlant','去种植')));
    if(!full){
      const [crop]=Object.entries(o.items).find(([k,n])=>amount(k)<n);
      on('goPlant',()=>{close();select(crop);scene.reset();});
    }else on('deliver',()=>{
      if(!success(farm.deliver(o.id)))return;
      close();toast('交单成功　+'+o.coins+' 金币　+'+o.xp+' 经验'+(farm.state.level>s.level?'　升至 '+farm.state.level+' 级！':''));
    });
  }
  function expand(){
    const s=farm.state,n=s.plots.length,cost=farm.expandCost(s);
    let label,fn;
    if(!s.completed){label='查看首单';fn=order;}
    else if(!cost){label='回到小院';fn=close;}
    else if(s.coins<cost){label='去仓库';fn=warehouse;}
    const details=!s.completed?'完成木匠的首单后就能扩田。':!cost?'24 块农田已全部开垦。':
      n===12?'开出新田后，面点师会送来下一张订单。':'新田可以立即播种。';
    modal('开垦农田',art('shovel','big')+'<strong>现有 '+n+' 块田'+(cost?'　→　'+(n+1)+' 块田':'')+'</strong>'+
      '<p>'+details+'</p>'+(cost?'<div class="reward">'+art('coin')+' 需要 '+cost+' 金币　现有 '+s.coins+'</div>':'')+
      (cost&&s.coins<cost&&s.completed?'<p class="warn">还差 '+(cost-s.coins)+' 金币，可以出售收成。</p>':'')+
      (fn?act('go',label):act('buy',art('coin')+cost+'　确认开垦')));
    if(fn)on('go',fn);
    else on('buy',()=>{
      if(!success(farm.expand(n)))return;
      close();scene.reset();scene.celebrate([n],'buy');
      toast('第 '+(n+1)+' 块田已开垦'+(n===12?'，新订单来了！':'！'));
    });
  }
  function warehouse(){
    const total=Object.values(farm.state.inventory).reduce((a,b)=>a+b,0);
    modal('小院仓库',seeds.map(([k,c])=>'<div class="line">'+art(k)+'<div class="summary">'+c.name+' × '+amount(k)+
      '<small>每份 '+c.price+' 金币</small></div><button class="primary" id="sell-'+k+'"'+
      (amount(k)?'':' disabled')+'>出售</button></div>').join('')+
      '<p class="note">'+(total?'订单也会用到这些收成，交单能赚得更多。':'仓库还是空的，成熟后划过田格就能收获。')+'</p>');
    for(const [k,c] of seeds)on('sell-'+k,()=>{
      const n=amount(k);
      modal('出售'+c.name,art(k,'big')+'<strong>库存 '+n+' 份 · 单价 '+c.price+' 金币</strong>'+
        (farm.state.order?.items[k]?'<p class="warn">当前订单需要 '+farm.state.order.items[k]+' 份'+c.name+'</p>':'')+
        '<div class="actions">'+act('sellOne','卖 1 份　+'+c.price,'sub')+(n>1?act('sellAll','全部卖出　+'+c.price*n):'')+'</div>'+act('back','返回仓库','small'));
      const sell=qty=>{
        if(!success(farm.sell(k,qty)))return;
        warehouse();toast('卖出 '+qty+' 份'+c.name+'　+'+(qty*c.price)+' 金币',1300);
      };
      on('sellOne',()=>sell(1));if(n>1)on('sellAll',()=>sell(n));on('back',warehouse);
    });
  }
  function profile(){
    const s=farm.state,next=s.level===1?10:10+(s.level-1)*30;
    modal('河畔小院','<strong>'+s.level+' 级　·　'+s.plots.length+' 块农田</strong>'+
      '<p>已交付 '+s.completed+' 张订单，累计 '+s.xp+' 经验。<br>再得 '+(next-s.xp)+' 经验即可升级。</p>'+act('home','回到小院'));
    on('home',close);
  }
  function settings(){
    modal('小镇设置','<p>选择种子，点按或划过空田播种，自动浇水。<br>点幼苗可浇水查看余时，成熟后划过收获。</p>'+
      '<p>点空地让主角走过去，拖动空地平移。<br>双指或滚轮缩放，点右上角定位键复位。</p>'+
      '<p class="note">进度自动保存在本浏览器，离开后作物继续生长。</p>'+
      '<div class="actions">'+act('again','重新选角','sub')+act('resume','继续游戏')+'</div><p class="note">晴湾小镇 · 0.2</p>');
    on('again',()=>confirmReset(false));on('resume',close);
  }
  function confirmReset(broken){
    modal('清除存档？','<p class="warn">这会永久删除当前小院的本地存档。</p><p>角色、农田、金币和仓库都将重置。</p><div class="actions">'+
      act('erase','确认清除','sub warn')+act('keep','保留存档')+'</div>',false);
    on('keep',broken?load:settings);
    on('erase',()=>{
      const result=farm.reset();
      if(!result.ok)return toast(result.error,3300);
      play();
    });
  }
  function load(){
    const result=farm.load();play();
    if(result.error){
      const broken=result.status==='broken';
      modal('存档提示','<p>'+result.error+'</p><div class="actions">'+
        (broken?act('discard','清档重开','sub'):'')+act('retry','重新读取')+'</div>',false);
      if(broken)on('discard',()=>confirmReset(true));on('retry',load);
    }
  }
  async function boot(){
    $('tray').innerHTML=seeds.map(([k,c])=>act('seed-'+k,art(k)+'<span>'+c.name+'<small>'+
      (c.cost?art('coin')+c.cost:'免费')+' · '+c.seconds+'秒</small></span>','seed')).join('');
    await scene.init({tick,selected:()=>selected,tend,expand,blocked:()=>dialogOpen});
    scene.icons();
    for(const [key] of seeds)on('seed-'+key,()=>{scene.cancel();select(key);});
    on('boy',()=>choose('boy'));on('girl',()=>choose('girl'));
    on('start',()=>{const result=farm.start(hero);if(result.ok)play();else toast(result.error,3800);});
    on('order',order);on('expand',expand);on('warehouse',warehouse);on('profile',profile);
    on('settings',settings);on('focus',()=>{scene.cancel();scene.reset();});
    on('close',close);on('shade',e=>{if(canClose && e.target===$('shade'))close();});
    document.addEventListener('keydown',e=>{if(e.key==='Escape'&&dialogOpen&&canClose)close();});
    document.addEventListener('contextmenu',e=>e.preventDefault());
    load();$('loading').hidden=true;
  }
  boot().catch(error=>{
    console.error(error);
    $('loading').querySelector('span').textContent='小院未能载入，请保留完整目录并刷新。';
  });
})();

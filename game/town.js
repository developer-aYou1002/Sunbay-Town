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
  let refreshPanel=null,retryAt=0,fieldOrder=null,seenBake=false;
  let hero='boy',selected='wheat',toastTimer,canClose=true,dialogOpen=false;
  function toast(message,ms=2150,delivery=false){
    clearTimeout(toastTimer);$('toast').classList.remove('receipt');say('toast',message);
    $('toast').classList.toggle('delivery',delivery);
    $('toast').hidden=false;$('toast').classList.toggle('up',dialogOpen);
    toastTimer=setTimeout(()=>$('toast').hidden=true,ms);
  }
  function success(result){
    if(!result.ok){
      if(result.produced?.length){update();refreshPanel?.();}
      toast(result.error,3600);return false;
    }
    update();return true;
  }
  function modal(title,body,closable=true){
    document.querySelector('.kitchenPrize')?.remove();
    refreshPanel=null;delete $('panel').dataset.ticket;$('panel').className='';
    scene.cancel(true);dialogOpen=true;canClose=closable;$('toast').hidden=true;
    $('heading').textContent=title;$('content').innerHTML=body;
    $('close').hidden=!closable;$('shade').hidden=false;
    $('titleMenu').inert=$('hud').inert=$('welcome').inert=true;
    scene.icons($('content'));
  }
  function close(){
    document.querySelector('.kitchenPrize')?.remove();
    refreshPanel=null;dialogOpen=false;$('shade').hidden=true;$('content').replaceChildren();
    SunbayDay.resume();scene.showFeeding();
    $('titleMenu').inert=$('hud').inert=$('welcome').inert=false;
    $('toast').hidden=true;
  }
  const market=SunbayMarket({claims,remember,prepButton,supplyList,openTailor:()=>fair.tailor(),neighbor:id=>life.visit(id),flowerOrders:()=>nursery.orders(true),scene,farm,art,act,on,modal,close,toast,success,select,update,workshop,expand,order,
    refresh:fn=>refreshPanel=fn});
  const life=SunbayLife({remember,scene,farm,art,act,on,modal,close,toast,success,select,update,workshop,order,market,
    refresh:fn=>refreshPanel=fn});
  const fair=SunbayFestival({remember,scene,farm,art,act,on,modal,close,toast,success,select,workshop,market,
    refresh:fn=>refreshPanel=fn});
  SunbayPets.ui({farm,act,on,modal,close,toast,success});
  const book=SunbayHandbook({success,refresh:fn=>refreshPanel=fn,farm,scene,market,art,act,on,modal,close,toast,order,expand,workshop,warehouse,select,settings,
    play:result=>{seenBake=result.state.baked;play();}});
  function tick(){
    const s=farm.state;
    if(!s)return;
    const now=Date.now();
    life.tick(now);fair.tick(now);
    const gift=$('dailyGift');
    if(gift&&Number(gift.dataset.day)!==farm.today(now))refreshPanel?.();
    const growing=s.plots.filter(Boolean);
    const ripe=growing.filter(t=>!farm.remaining(t,now)).length;
    const nextCrop=()=>{
      const first=Math.min(...growing.map(t=>farm.remaining(t,now)));
      return first?'再等 '+Math.ceil(first/1000)+' 秒可收获':'划过成熟作物收获';
    };
    let line='';
    const drag=scene.preview();
    if(scene.inside()||scene.crossing())line=market.hint(s);
    else if(drag?.length){
      const crop=farm.crops[drag.crop],n=drag.length;
      if(drag.mode==='harvest')line='松手收获 '+n+' 格';
      else if(drag.crop==='cosmos')line='随身 '+farm.packets(s)+' 包 · 可种 '+Math.min(farm.packets(s),n)+' 格波斯菊';
      else if(crop.cost*n>s.coins)line='金币只够种 '+Math.floor(s.coins/crop.cost)+' 格'+crop.name;
      else line='松手种下 '+n+' 格'+crop.name+(crop.cost?' · '+crop.cost*n+' 金币':'');
    }else if(!s.completed){
      const n=s.order.items.wheat-amount('wheat'),w=s.plots.filter(t=>t?.crop==='wheat');
      const waiting=w.filter(t=>farm.remaining(t,now)>0);
      if(n<=0)line='小麦已备齐，点左侧订单交货';
      else if(ripe)line=ripe+' 格已成熟，划过作物收进仓库';
      else if(!s.plots.includes(null))line='田已种满 · '+nextCrop();
      else if(w.length>=n)line='小麦生长中 · '+Math.ceil(Math.min(...waiting.map(t=>farm.remaining(t,now)))/1000)+' 秒后收获';
      else if(selected!=='wheat')line='木匠还需要 '+n+' 份小麦';
      else line=w.length||n<s.order.items.wheat?'再种 '+(n-w.length)+' 格小麦，备齐首单':'在空田上划过 '+n+' 格，种下小麦';
    } else if(!s.unlocks.orders){
      const gap=farm.expandCost(s)-s.coins;
      if(gap<=0)line='点右下角「扩田」，开出第 '+(s.plots.length+1)+' 块田';
      else if(stock())line='扩田还差 '+gap+' 金币，去仓库卖些收成';
      else if(ripe)line='收获后去仓库出售，扩田还差 '+gap+' 金币';
      else if(growing.length)line='扩田还差 '+gap+' 金币 · '+nextCrop();
      else line='扩田还差 '+gap+' 金币，种 '+Math.ceil(gap/farm.crops.wheat.price)+' 格免费小麦去卖';
    } else if(!s.town.bridge&&amount('pancake'))line=market.hint(s);
    else if(!s.town.vendor && !s.inventory.cosmos && growing.some(t=>t.crop==='cosmos')){
      const ms=Math.min(...growing.filter(t=>t.crop==='cosmos').map(t=>farm.remaining(t,now)));
      line=ms?'波斯菊还需 '+Math.ceil(ms/1000)+' 秒 · 收花迎接摊主':'波斯菊开了，滑动收花迎接摊主';
    }
    else if(ready(s.order))line='货物已备齐，可以交单啦';
    else if(s.order?.items.fish)line='摊主还缺 '+(s.order.items.fish-amount('fish'))+' 条鲫鱼 · 点桥边「河钓」';
    else if(ripe)line=ripe+' 格已成熟，滑动收获';
    else if(fieldOrder===s.order.id && s.order.items[selected]>amount(selected)){
      const crop=farm.crops[selected],n=s.order.items[selected]-amount(selected)-pending(selected,s);
      if(n<=0)line=crop.name+'已种够，成熟后滑动收获';
      else if(crop.cost>s.coins)line='种子钱不足，先种免费小麦去卖';
      else if(!s.plots.includes(null))line='田已种满 · '+nextCrop();
      else line=s.order.client+'订单 · 再种 '+n+' 格'+crop.name;
    }
    else if(!s.plots.includes(null))line='田已种满 · '+nextCrop();
    else if(s.coins===0&&!s.inventory.wheat&&!s.plots.some(t=>t?.crop==='wheat')&&!stock()&&!Object.values(s.workshops).some(q=>q?.length))
      line='种免费小麦，去仓库出售赚金币';
    else line=market.hint(s)||productionHint(s)||'点左侧订单，查看缺料和报酬';
    if(sourceSlip&&!drag?.length){
      $('hint').hidden=false;
      const job=sourceSlip.job;
      const gap=job?Math.max(0,job.qty-claims(s,job.item).free):0;
      const status=job?(gap?'还缺 '+gap+' 份'+farm.goods[job.item].name:'已备齐，可交付'):
        s.coins?'核对备料':'小麦免费种';
      const field=fieldOrder!=null&&fieldOrder===s.order?.id;
      say('hint',field?'‹ 回单 · '+line:'‹ 回'+sourceSlip.label+'　·　'+status);
      $('hint').setAttribute('aria-label','返回'+sourceSlip.label);
      return;
    }
    $('hint').hidden=!SunbayComfort.options.tips;
    say('hint',line);
    $('hint').setAttribute('aria-label',line+'，打开新手手册');
  }
  // 首次修桥前保留完整的新手提示，手动选择优先，偏好独立于存档。
  const foldKey='qingwan.yard.compact';
  let foldChoice;
  function syncYard(s){
    if(foldChoice===undefined){try{foldChoice=localStorage.getItem(foldKey)}catch{foldChoice=null}}
    const folded=foldChoice===null?s.town.bridge:foldChoice==='1';
    $('hud').classList.toggle('compact',folded);
    const control=$('foldYard');
    control.title=folded?'展开小院侧栏':'收起小院侧栏';
    control.setAttribute('aria-label',control.title);
    control.setAttribute('aria-pressed',String(folded));
  }
  function update(){
    const s=farm.state;if(!s)return;
    market.hud();syncYard(s);
    $('pets').hidden=!s.town.bridge||scene.crossing();
    TownOutfits.show($('portrait'),s.hero,farm.outfit(s),true);
    if(!seenBake && s.baked)celebrate('pancake','首饼出锅！点亮招牌食谱，去送午餐');
    seenBake=s.baked;
    const xp=s.level===1?0:(s.xp-10)%30,max=s.level===1?10:30;
    $('money').querySelector('strong').textContent=String(s.coins);
    $('gems').hidden=!s.town.bridge;say('gems',String(farm.diamonds(s)));
    say('level',String(s.level));$('profile').querySelector('b').textContent=xp+' / '+max;
    $('profile').querySelector('i').style.width=xp/max*100+'%';
    const o=farm.order(s);
    $('order').innerHTML=(o?art(faces[o.client],'pin neighbor'):art('list','pin'))+(o?'<strong>'+o.client+'订单</strong>'+
      Object.entries(o.items).map(([k,n])=>'<span class="count">'+art(k)+Math.min(n,amount(k))+' / '+n+'</span>').join('')+
      '<small>'+(ready(o)?'交付订单 ›':'查看订单 ›')+'</small>':
      '<strong>新订单</strong><span class="count">'+art('shovel')+'扩田</span><small>开田后解锁</small>');
    $('order').setAttribute('aria-label',o?o.client+'订单，'+(ready(o)?'可以交付':'查看备货'):'扩田解锁新订单');
    $('order').classList.toggle('ready',!!ready(o));scene.icons($('order'));
    const sum=stock();
    const badge=$('warehouse').querySelector('b');
    badge.textContent=sum>99?'99+':sum;badge.hidden=!sum;
    const canBuy=s.unlocks.expansion && s.plots.length<24 && s.coins>=farm.expandCost(s);
    $('expand').querySelector('b').hidden=!canBuy;
    $('expand').classList.toggle('shine',canBuy&&!s.unlocks.orders);
    tick();
  }
  function showFields(){
    if(farm.state.layout.court&&farm.state.plots.length>4)scene.frameFields();
    else scene.reset();
  }
  function select(key,orderId=null){
    selected=key;fieldOrder=orderId;
    for(const [k] of seeds)$('seed-'+k).setAttribute('aria-pressed',String(k===key));
    tick();
  }
  function choose(id){
    hero=id;
    for(const k of ['boy','girl'])$(k).setAttribute('aria-pressed',String(k===id));
  }
  let overwrite=false;
  function title(note=''){
    TownArt.reset();
    slipOffsets.clear();sourceSlip=null;close();farm.leave();overwrite=false;retryAt=Infinity;
    $('welcome').hidden=$('hud').hidden=true;
    $('veil').hidden=$('titleMenu').hidden=false;
    say('titleNote',note);scene.show(null);
    $('continueFarm').disabled=!!note;
    $('continueFarm').className=note?'sub':'primary';
    $('newFarm').className=note?'primary':'sub';
  }
  function newFarm(){
    const plan=farm.prepareStart();
    if(!plan.ok)return toast(plan.error,3600);
    overwrite=plan.overwrite;
    play();
  }
  function moveIn(confirmed=false){
    if(overwrite&&!confirmed){
      modal('重新开始？','<p>新小院有 3 块空田和 20 金币。<br>鸡舍、水磨坊和灶台都要亲手建造。</p>'+
        '<p class="warn">替换前会保留原档，可在存档簿查看。<br>历史试玩存档会保留。</p>'+
        '<div class="actions">'+act('cancelStart','取消','sub')+act('confirmStart','确认重新开始')+'</div>');
      on('cancelStart',close);on('confirmStart',()=>moveIn(true));
      $('cancelStart').focus({preventScroll:true});
      return;
    }
    const result=farm.start(hero,confirmed,true);
    if(!result.ok)return toast(result.error,3600);
    overwrite=false;play();
  }
  function play(pause=false){
    sourceSlip=null;
    if(!farm.state?.baked)seenBake=false;
    $('titleMenu').hidden=true;
    retryAt=pause?Infinity:0;close();const s=farm.state;
    $('veil').hidden=$('welcome').hidden=!!s;$('hud').hidden=!s;
    if(s){
      select('wheat');update();
    }else choose('boy');
    scene.show(s);
  }
  function tend(mode,ids,key,first,drag){
    const s=farm.state;
    if(!ids.length){
      const plant=s.plots[first];
      if(plant){
        if(drag){
          toast('还没成熟，'+Math.ceil(farm.remaining(plant)/1000)+' 秒后再滑收',1350);
          return;
        }
        SunbayComfort.play('water');scene.celebrate([first],'water');
        toast(farm.crops[plant.crop].name+'已浇水 · 还需 '+Math.ceil(farm.remaining(plant)/1000)+' 秒',1100);
      }
      return;
    }
    const result=mode==='harvest'?farm.harvest(ids):farm.plant(ids,key);
    if(!success(result))return;
    SunbayComfort.play(mode==='harvest'?'harvest':'plant');
    scene.celebrate(result.ids,mode,s.plots);
    if(mode==='harvest'){
      const warehouse=$('warehouse');
      warehouse.classList.remove('arrive');
      void warehouse.offsetWidth;
      warehouse.classList.add('arrive');
      const harvest=seeds.map(([k,c])=>[c.name,amount(k)-amount(k,s)]).filter(([,n])=>n);
      toast(harvest.map(([name,n])=>name+' +'+n).join('　')+'　已入库',1450,true);
    }else if(ids.length>result.ids.length)toast(key==='cosmos'?'花种用完了，已种 '+result.ids.length+' 格':'金币不足，已种 '+result.ids.length+' 格。小麦免费');
  }
  const faces={'木匠':'carpenter','摊主':'vendor','面点师':'baker'};
  const portrait=o=>art(faces[o.client],'neighbor');
  function pending(k,s){
    const recipe=farm.recipes[k];
    return recipe?s.workshops[recipe.station].reduce((n,j)=>n+(j.item===k?farm.yieldOf(j):0),0):s.plots.filter(t=>t?.crop===k).length;
  }
  function receipt(o,levelUp){
    toast('',3400);
    const t=$('toast');
    t.classList.add('receipt');
    const count=Object.values(o.items).reduce((a,b)=>a+b,0);
    t.innerHTML=portrait(o)+'<div>'+o.client+' · '+farm.thanks(o)+'<small>交付 '+count+' 件　+'+o.coins+' 金币　+'+o.xp+
      ' 经验　好感 +1　余 '+farm.state.coins+(levelUp?'　升至 '+farm.state.level+' 级！':'')+'</small></div>';
    scene.icons(t);
  }
  function estimate(o){
    const {seconds,status,short}=farm.estimate(o);
    return status+(short?' · 差 '+short+' 金币':seconds?' · 约 '+seconds+' 秒':'');
  }
  function fishing(){
    SunbayGames.open('fish',{modal,update,toast,back:()=>sourceSlip?backToSlip():close(),order:()=>{
      if(sourceSlip)return backToSlip();
      if(farm.state.order?.items.fish)order();
      else board('fish');
    }});
  }
  // 备料只做预估。未入库的成品不参与交付，常用路线也不自动占用库存。
  let sourceSlip=null;
  // 临时视口不进入存档。订单替换可能复用编号，同时校验内容。
  const slipOffsets=new Map();
  const ticketKey=()=>JSON.stringify(farm.state?.order??null);
  function reopenOrder(key){
    const changed=key!==ticketKey();
    if(!changed)return order();
    fieldOrder=null;sourceSlip=null;
    if(farm.state.order)order();else close();
    toast('原订单已更新，请核对当前需求',2300);
  }
  function claims(s,k){
    const main=s.order?.items[k]||0,meal=farm.reserveForCake(s)[k]||0;
    const event=farm.festival(s);
    const fair=farm.festivalPhase(s)==='open'?farm.feast.filter(x=>x.item===k&&!event.served.includes(x.person)).reduce((n,x)=>n+x.qty,0):0;
    const route=farm.services[farm.avenue(s).route];
    const held=main+meal+fair;
    const free=Math.max(0,s.inventory[k]-held);
    const summary=[main&&'街坊 '+main,fair&&'丰收节 '+fair,meal&&'制饼 '+meal].filter(Boolean).join(' · ');
    return {mainHeld:main+fair,held,free,summary,route:route?.item===k?route:null};
  }
  function prepButton(fn){
    const el=$('content');
    $('slipLink')?.remove();
    if(!fn&&!sourceSlip)return;
    el.insertAdjacentHTML('beforeend',act('slipLink',sourceSlip?'‹ 回原单':'备料单','sub'));
    on('slipLink',sourceSlip?backToSlip:fn);
  }
  function backToSlip(){
    const ticket=sourceSlip;
    sourceSlip=null;
    if(!ticket)return;
    const mode=scene.abroad()?'street':scene.inside()?'market':'';
    if(mode!==ticket.mode)market.travel(ticket.mode);
    update();
    if(ticket.key!==undefined)return reopenOrder(ticket.key);
    ticket.open();
  }
  function remember(open,label,job=null){
    sourceSlip={open,label,job,key:open===order?ticketKey():undefined,mode:scene.abroad()?'street':scene.inside()?'market':''};
  }
  function source(k){
    const s=farm.state;
    if(scene.inside())market.travel('');
    if(k==='fish')return fishing();
    if(farm.recipes[k])return workshop(farm.recipes[k].station);
    if(k==='cosmos'&&!farm.packets(s)&&!pending(k,s))return market.destination('restock');
    close();select(k);showFields();
    toast(k==='wheat'?'小麦免费 · 10 秒成熟':'已选'+farm.goods[k].name+'，点空田播种');
  }
  function supplyList(type='home',id){
    const s=farm.state,svc=type==='cargo'?farm.services[id]:null;
    const key=type==='home'?ticketKey():type==='cargo'?farm.street(s).stage:'';
    const scrollKey=[type,id,key].join('|');
    const original=svc?()=>market.service(id):type==='stock'?warehouse:type==='shop'?market.shop:type==='work'?()=>workshop(id):order;
    const label=svc?svc.name:type==='stock'?'仓库':type==='shop'?'花种摊':type==='work'?farm.stations[id].name:'街坊订单';
    const need=svc?{[svc.item]:svc.qty}:type==='work'?farm.recipes[id==='coop'?'egg':id==='stove'?'pancake':'flour'].inputs:s.order?.items||{};
    const items=new Set(Object.keys(need));
    if(type==='shop'){items.clear();items.add('cosmos');}
    if(type==='stock'||type==='home'){
      for(const k of Object.keys(s.inventory))if(claims(s,k).held||claims(s,k).route)items.add(k);
    }
    if(!items.size)items.add('wheat');
    const rows=Array.from(items,k=>{
      const held=claims(s,k),n=amount(k),qty=need[k]||0;
      const wait=farm.recipes[k]&&!s.workshops[farm.recipes[k].station]?0:pending(k,s);
      const short=Math.max(0,qty-(svc?held.free:type==='work'?Math.max(0,n-held.mainHeld):n));
      const other=held.route&&!svc&&type!=='work'?' · '+held.route.name+'需 '+held.route.qty:'';
      const conflict=svc||type==='work'?short:Math.max(0,held.held+(held.route?.qty||0)-n);
      if(type==='shop')return '<div class="line">'+art(k)+'<div class="summary">波斯菊 · 花种 '+farm.packets(s)+' 包'+
        '<small>已收花 '+n+' 束 · 田里 '+wait+' 格</small><small>每包可种一格</small></div>'+
        act('find-cosmos',farm.packets(s)||wait?'去田里':'选花种','sub')+'</div>';
      return '<div class="line">'+art(k)+'<div class="summary">'+farm.goods[k].name+' · 存 '+n+' · 可用 '+held.free+
        (wait?' · 在途 '+wait:'')+'<small>'+(held.summary||'暂无预留')+other+'</small><small class="'+(conflict||short?'warn':'good')+'">'+
        (svc?'运单需 '+qty+'，留足其他用途后':type==='work'?'本次需 '+qty+'，':'合计')+
        (short||conflict?'还缺 '+Math.max(short,conflict)+' 份':'已够')+'</small></div>'+
        act('find-'+k,k==='fish'?'去河钓':farm.recipes[k]?'去'+farm.stations[farm.recipes[k].station].name:'去田里','sub')+'</div>';
    }).join('');
    modal(label+' · 备料单','<div class="supplyList">'+rows+'</div>'+
      (type==='shop'?'<p class="note">花种用来播种，成熟后收获波斯菊。<br>温室花种单独计算。</p>':
        '<p class="note">可用量已扣除街坊、制饼与丰收节用量，未扣常用运单。<br>在途尚未入库。小麦免费种，每份可卖 2 金币。</p>')+
      '<div class="actions">'+act('slipBack','返回','sub')+act('slipWheat','种免费麦','sub')+act('slipStock','去仓库')+'</div>');
    $('panel').classList.add('wide','supplyPanel');
    const list=$('content').querySelector('.supplyList');
    list.scrollTop=slipOffsets.get(scrollKey)||0;
    const keep=()=>{
      if(slipOffsets.size>24)slipOffsets.clear();
      slipOffsets.set(scrollKey,list.scrollTop);
    };
    list.onscroll=keep;
    refreshPanel=()=>{keep();supplyList(type,id)};
    const go=fn=>{
      keep();
      if(type==='home'&&key!==ticketKey())return reopenOrder(key);
      remember(original,label,svc);fn();
    };
    on('slipBack',()=>{keep();if(type==='home')reopenOrder(key);else original()});
    on('slipWheat',()=>go(()=>source('wheat')));
    on('slipStock',()=>go(warehouse));
    for(const k of items)on('find-'+k,()=>{
      if(type==='shop'&&!farm.packets(farm.state)&&!pending(k,farm.state)){keep();original();return}
      go(()=>source(k));
    });
  }
  function order(){
    sourceSlip=null;
    const s=farm.state,o=s.order;
    if(!o)return expand();
    const full=ready(o),base=farm.value(o.items);
    const lines=Object.entries(o.items).map(([k,n])=>{
      const short=n-amount(k),r=farm.recipes[k],waiting=pending(k,s);
      const target=k==='fish'?'去河钓':r?'去'+farm.stations[r.station].name:'去田里';
      const progress=waiting?(r?'在做 ':'田里 ')+waiting+' · '+(waiting>=short?
        (r?'等入库':'收获即可'):(r?'再做 ':'再种 ')+(short-waiting)+(r?' 份':' 格')):'还差 '+short+' 份';
      return '<div class="requirement">'+art(k)+'<div class="summary">'+farm.goods[k].name+
        '　'+amount(k)+' / '+n+'<small class="'+(short>0?'warn':'good')+'">'+
        (short>0?progress:'可交 '+n+' 份')+'</small></div>'+
        (short>0?act('need-'+k,target+' ›','sub'):'<span class="packed">✓ 齐了</span>')+'</div>';
    }).join('');
    const swap=!s.unlocks.orders?'<span class="rule">首单不可替换</span>':s.replaced?
      '<span class="rule">交货后可再换</span>':act('replace','换一单','sub');
    modal(o.client+'的订单','<div class="request"><div class="sender">'+portrait(o)+
      '<p>'+farm.message(o)+'</p></div><div class="slip"><div class="legend">库存 / 所需　·　<span data-eta="current">'+estimate(o)+'</span></div>'+
      lines+'<div class="reward">'+art('coin')+' +'+o.coins+' 金币<span class="star">★</span> +'+o.xp+
      ' 经验</div><div class="compare">直接出售 '+base+' 金币　交单多赚 '+(o.coins-base)+' 金币</div></div></div>'+
      '<div class="actions">'+swap+(full?act('deliver','交付订单'):'<button class="primary" disabled>备货中</button>')+'</div>');
    $('panel').classList.add('wide','orderSheet');
    $('panel').dataset.ticket=String(o.id);
    prepButton(()=>supplyList());refreshPanel=order;
    if($('replace'))on('replace',()=>board());
    for(const [k,n] of Object.entries(o.items)){
      if(!$('need-'+k))continue;
      $('need-'+k).setAttribute('aria-label','去准备'+farm.goods[k].name);
      on('need-'+k,()=>{
        remember(order,'街坊订单');
        const recipe=farm.recipes[k];
        if(k==='fish')return fishing();
        if(recipe)return workshop(recipe.station,k);
        close();select(k,o.id);showFields();
        if(farm.crops[k].cost>s.coins && n>amount(k)+pending(k,s))toast('免费小麦每份能卖 2 金币');
      });
    }
    if(full)on('deliver',()=>{
      if(!success(farm.deliver(o.id)))return;
      SunbayComfort.play('coins');close();receipt(o,farm.state.level>s.level);
    });
  }
  function board(choice){
    const current=farm.state.order,offers=farm.alternatives();
    if(!offers.some(o=>o.code===choice))choice=null;
    const summary=Object.entries(current.items).map(([k,n])=>farm.goods[k].name+' × '+n).join('、');
    const cards=offers.map(o=>{
      const list=Object.entries(o.items).map(([k,n])=>'<span class="'+(amount(k)>=n?'good':'warn')+'">'+art(k)+
        farm.goods[k].name+' '+amount(k)+' / '+n+'</span>').join('');
      return '<button class="offer" id="offer-'+o.code+'" aria-pressed="'+(choice===o.code)+'">'+
        '<span class="kind">'+o.label+'</span><span class="person">'+portrait(o)+'<span>'+o.client+'<small>'+farm.title(o)+'</small></span></span>'+
        '<span class="wants">'+list+'</span><span class="eta" data-eta="'+o.code+'">'+estimate(o)+'</span><span class="pay">'+art('coin')+
        '+'+o.coins+'　★ +'+o.xp+'</span></button>';
    }).join('');
    modal('换一张订单','<div class="original">原单 · '+current.client+'　'+summary+
      '　'+art('coin')+current.coins+'　★ '+current.xp+'</div>'+
      '<div class="offers">'+cards+'</div><div class="caption" id="swapNote">库存 / 所需　·　每单免费换一次，交货才领奖</div>'+
      '<div class="actions">'+act('keepOrder','保留原单','sub')+act('confirmOrder','确认换单')+'</div>');
    $('panel').classList.add('wide','board');
    refreshPanel=()=>board(choice);
    function explain(){
      $('confirmOrder').disabled=!choice;
      if(choice){
        const offer=offers.find(o=>o.code===choice);
        const delta=(next,prior)=>next===prior?'不变':(next>prior?'+':'−')+Math.abs(next-prior);
        say('swapNote','比原单 · 金币 '+delta(offer.coins,current.coins)+'，经验 '+delta(offer.xp,current.xp)+' · 库存保留，交货前不能再换');
      }
    }
    explain();
    for(const o of offers)on('offer-'+o.code,()=>{
      choice=o.code;
      for(const opt of offers)$('offer-'+opt.code).setAttribute('aria-pressed',String(opt.code===choice));
      explain();
    });
    on('keepOrder',order);
    on('confirmOrder',()=>{
      if(!success(farm.replace(current.id,choice)))return;
      order();
      // 连点换单确认时，即使新单已经备齐也先留给玩家核对。
      const button=$('deliver');
      if(button){button.disabled=true;setTimeout(()=>button.disabled=false,400);}
    });
  }
  function expand(){
    const s=farm.state,n=s.plots.length,cost=farm.expandCost(s);
    let label,fn;
    if(!s.completed){label='查看首单';fn=order;}
    else if(!cost){label='回到小院';fn=close;}
    else if(s.coins<cost){label='去仓库';fn=warehouse;}
    const budget=farm.workshopBudget(s),gap=budget.cost+cost-s.coins;
    const keep=Math.max(budget.reserve,s.order?.items.wheat||0);
    const details=!s.completed?'完成木匠的首单后就能扩田。':!cost?'24 块农田已全部开垦。':
      !budget.cost?'新田可以立即播种。':'剩余工坊建造费 '+budget.cost+' 金币。'+(gap>0?
        '合计差 '+gap+' 币。<br>可卖 '+Math.ceil(gap/farm.goods.wheat.price)+' 份免费麦补足。'+(keep?'另留 '+keep+' 份备用。':''):
        '扩田再建完余 '+(-gap)+' 币（另备材料）。');
    modal('开垦农田',art('shovel','big')+'<strong>现有 '+n+' 块田'+(cost?'　→　'+(n+1)+' 块田':'')+'</strong>'+
      '<p>'+details+'</p>'+(cost?'<div class="reward">'+art('coin')+' 需要 '+cost+' 金币　现有 '+s.coins+(s.coins>=cost?'　余 '+(s.coins-cost):'')+'</div>':'')+
      (cost&&s.coins<cost&&s.completed?'<p class="warn">还差 '+(cost-s.coins)+' 金币，可以出售收成。</p>':'')+
      (fn?act('go',label):act('buy',art('coin')+cost+'　确认开垦')));
    if(fn)on('go',fn);
    else on('buy',()=>{
      if(!success(farm.expand(n)))return;
      SunbayComfort.play('build');close();showFields();scene.celebrate([n],'buy');
      toast('第 '+(n+1)+' 块田已开垦'+(!s.unlocks.orders?'，新订单来了！':'！'));
    });
  }
  const goods=Object.entries(farm.goods);
  const stock=()=>Object.values(farm.state.inventory).reduce((a,b)=>a+b,0);
  const recipes=Object.entries(farm.recipes);
  function productionHint(s){
    const {mill,coop,stove}=s.workshops;
    if(s.baked && s.town.bridge)return '点灶台 · '+nextMeal(s);
    if(!mill){
      const {qty,reserve,field,missing}=farm.workshopBudget(s);
      if(qty){
        if(!missing)return '去仓库卖 '+qty+' 份麦，留 '+reserve+' 份做饼';
        if(missing<=field){
          const ms=Math.min(...s.plots.filter(t=>t?.crop==='wheat').map(t=>farm.remaining(t)));
          return '工坊筹款 · '+Math.ceil(ms/1000)+' 秒后收麦，卖 '+qty+' 份';
        }
        if(s.plots.includes(null))return '筹齐三座工坊 · 再种 '+(missing-field)+' 格免费麦';
      }
    }
    const first=!mill?'mill':!coop?'coop':!stove?'stove':null;
    if(first){
      const req=farm.requirement(s,first);
      if(req.hint)return req.error+'，'+req.hint;
      if(req.go==='wheat')return amount('wheat')+pending('wheat',s)>=2?'建磨坊的麦已种够，等成熟后收获':'建磨坊'+req.error+'，先种些小麦';
      if(first==='mill')return '点河边木牌，建一座水磨坊';
      if(first==='coop'){
        if(!req.go)return '点木牌建鸡舍';
        if(mill.some(j=>j.item==='feed'))return s.coins>=12?'饲料装袋后，就能建鸡舍':
          '饲料正在装袋，建鸡舍还差 '+(12-s.coins)+' 金币';
        if(!amount('wheat'))return pending('wheat',s)?'麦熟后收获，去磨坊做饲料':'先种 1 格免费麦，筛成饲料建鸡舍';
        return '去水磨坊筛麦，备 1 份饲料建鸡舍';
      }
      if(!req.error)return '点右侧木牌建灶台，备好的食材会保留';
    }
    if(stove?.length)return '鸡蛋饼快出锅了，做好自动入库';
    const egg=amount('egg')||coop?.length, flour=amount('flour')||mill.some(j=>j.item==='flour');
    const feed=amount('feed')||mill.some(j=>j.item==='feed');
    const need=Number(!egg && !feed)+2*Number(!flour);
    if(amount('wheat')<need){
      const more=need-amount('wheat')-pending('wheat',s);
      return more>0?'做饼再种 '+more+' 格免费麦':'小麦已种够，等成熟后滑收';
    }
    if(!egg && !feed)return '点水磨坊，用 1 份小麦做饲料';
    if(!egg && amount('feed'))return '点鸡舍，给母鸡喂饲料';
    if(!flour)return '点水磨坊，用 2 份小麦磨面粉';
    if(!coop)return '点鸡舍，准备养鸡';

    if(!egg)return '饲料做好后，在鸡舍喂鸡';
    if(!amount('egg')||!amount('flour'))return '等鸡蛋和面粉入库，就能烙饼了';
    return '材料齐了！点灶台做鸡蛋饼';
  }
  function arrival(items){
    if(!items?.length)return;
    scene.delivered(items);
    const names=[...new Set(items)].map(k=>farm.goods[k].name+' +'+items.filter(i=>i===k).length);
    toast(names.join('　')+'　已入库',1900,!dialogOpen);
  }
  function clock(){
    if(!farm.state)return;
    const now=Date.now();
    const expired=farm.state.festival && !farm.state.festival.closed && farm.festivalPhase(farm.state,now)==='missed';
    if(now>=retryAt && (expired||Object.values(farm.state.workshops).some(q=>q?.length && farm.finish(q[0])<=now))){
      const result=farm.settle();
      if(!result.ok){
        retryAt=now+4200;
        toast(result.error,4000);
      }else{
        update();refreshPanel?.();arrival(result.produced);
      }
    }
    if($('pot-0'))nursery.tick();
    const forecasts=$('content').querySelectorAll('[data-eta]');
    if(forecasts.length){
      const offers=farm.alternatives();
      for(const el of forecasts){
        const o=el.dataset.eta==='current'?farm.state.order:offers.find(o=>o.code===el.dataset.eta);
        if(o){
          const text=estimate(o);
          if(el.textContent!==text)el.textContent=text;
        }
      }
    }
    for(const el of $('content').querySelectorAll('[data-until]')){
      const left=Math.max(0,+el.dataset.until-now);
      el.textContent=jobTime(left,el.hasAttribute('data-queued'));
      if(el.dataset.duration)el.parentElement.style.setProperty('--progress',Math.max(0,100-left/+el.dataset.duration*100)+'%');
    }
    tick();
  }
  function project(id){
    const s=farm.state,site=farm.stations[id],req=farm.requirement(s,id);
    const prev=site.requires,unlocked=prev?!!s.workshops[prev]:s.unlocks.orders;
    const title=prev?'建成'+farm.stations[prev].name:'完成首次扩田';
    const row=(ok,text)=>'<p class="'+(ok?'good':'warn')+'">'+(ok?'✓':'○')+' '+text+'</p>';
    const parts=Object.entries(site.stock||site.parts).map(([k,n])=>
      row(amount(k)>=n,art(k)+farm.goods[k].name+'　'+amount(k)+' / '+n+(site.stock?'<small>仅查验</small>':''))).join('');
    const action=({wheat:'去种麦',expand:'去扩田',warehouse:'去出售',mill:'去磨坊',coop:'去鸡舍'})[req.go];
    return '<div class="project">'+art(id)+'<section>'+row(unlocked,title)+
      row(s.coins>=site.cost,art('coin')+'金币　'+s.coins+' / '+site.cost)+parts+'</section></div>'+
      '<div class="caption">'+({mill:'建好后可以筛麦做饲料，也能转磨制粉。',coop:'用一份饲料安顿母鸡，再喂食就能玩 30 秒接蛋。',stove:'建成只扣金币，鸡蛋和面粉留给第一张饼。'})[id]+'</div>'+
      '<div class="build">'+(req.error?'<span class="warn">'+req.error+(req.hint?'，'+req.hint:'')+'</span>'+act('fund',action,'sub'):act('build','建造'+site.name))+'</div>';
  }
  function goSource(k,needed=null){
    if(k==='wheat'){close();select('wheat');showFields();toast('小麦免费，种下后 10 秒成熟');}
    else if(k==='expand')expand();
    else if(k==='warehouse')warehouse();
    else workshop(k,needed);
  }
  function jobTime(left,queued){
    if(left<=0)return '待入库';
    const seconds=Math.ceil(left/1000);
    return queued?seconds+'秒入库':seconds+' 秒';
  }
  const nursery=GlassGarden({remember,prepButton,scene,market,farm,art,act,on,modal,close,toast,success});
  function glasshouse(){
    const s=farm.state,g=farm.garden(s);
    if(g.stage===2)return nursery.open();
    const price=g.coupon?0:30;
    modal('玻璃花房',art('glass','big')+'<strong>'+(g.stage?'图纸已备好 · 三盆花架':'花房图纸')+'</strong><p>'+
      (!s.town.bridge?'先给修桥队送一张鸡蛋饼，再去集市花摊领图纸。':!g.stage?'到集市花摊免费领取图纸。':
      (g.coupon?'老街坊建设券抵扣 30 金币':'建造需要 30 金币')+' · 现有 '+s.coins+' 金币'+(s.coins>=price?'，建好余 '+(s.coins-price):''))+'</p>'+
      (g.stage&&s.coins<price?'<p class="warn">还差 '+(price-s.coins)+' 金币，卖些收成再来。</p>':'')+
      '<div class="actions">'+act('laterGlass','稍后','sub')+act('buildGlass',!s.town.bridge?'查看旧桥':!g.stage?'去花摊':s.coins<price?'去仓库':'确认建造 · '+price+' 金币')+'</div>');
    on('laterGlass',close);
    on('buildGlass',()=>{
      if(!g.stage)return market.destination(s.town.bridge?'restock':'bridge');
      if(s.coins<price)return warehouse();
      if(!success(farm.gardening(g.rev,'build')))return;
      close();scene.rebuild();SunbayComfort.play('build');toast('玻璃花房建好了，点花房进入');
    });
  }
  const skills={
    mill:['增加第 4 个排队位，单次最多加工 3 份','保存常用面粉与饲料组合，按原料和时间排产'],
    coop:['更多金蛋，显示饲料余量','10 秒练习，或用 1 份饲料直接收 1 枚蛋'],
    stove:['备菜台按目标份数计算缺料','用一张现成的饼搭配当季蔬菜出售'],
    stall:['批量卖早餐，先核对饼的品质','用两张饼、萝卜和番茄做街坊拼盘']
  };
  const baseBenefit={mill:'三格队列',coop:'喂养接蛋',stove:'逐锅烙饼',stall:'单份早餐'};
  const shortBenefit={mill:['四格批量','常用组合'],coop:['金蛋加成','练习与收蛋'],stove:['备菜清单','时蔬配饼'],stall:['批量早餐','街坊拼盘']};
  function facility(id,qty=1,food='carrot'){
    const s=farm.state,n=farm.tiersOf(s,id),w=farm.works(s),v=s.inventory;
    const title=id==='stall'?'河畔早餐摊':farm.stations[id].name;
    const cost=farm.pricesBySite[id][n-1],back=()=>id==='stall'?breakfast():workshop(id);
    const button=(key,text)=>act(key,text,'sub');
    const counter=()=>button('minusPortion','−')+'<b>'+qty+' 份</b>'+button('plusPortion','＋');
    const veggie=farm.sideOf(Date.now());
    let extra='',pay='',cmd,units;
    if(id==='mill'&&n===3){
      extra='<p>常用组合 · 面粉 '+w.mix+' ＋ 饲料 '+(3-w.mix)+'　需小麦 '+(3+w.mix)+' / 持有 '+v.wheat+'</p>'+
        button('swapMix','换成面粉 '+(3-w.mix)+' ＋ 饲料 '+w.mix+' 并保存')+
        act('runMix','排入 3 份');
    }
    if(id==='coop'){
      extra='<p>饲料 '+v.feed+' 份 · '+(v.feed?'下轮可接 1–3 枚，成功扣 1 份':'下轮还缺 1 份，去磨坊筛麦')+'</p>';
      if(n===3)extra+=button('practice','练习 10 秒')+act('collect','饲料 −1　鸡蛋 +1');
    }
    if(id==='stove'&&n>=2){
      const missing=k=>Math.max(0,qty-v[k]-pending(k,s));
      extra='<div class="portion">'+counter()+'</div><p>按每锅 1 张估算，含在制品。还缺面粉 '+missing('flour')+' 份、鸡蛋 '+missing('egg')+' 枚</p>';
      if(n===3){
        cmd='side';units=1;
        pay='时蔬配饼 · '+farm.goods[veggie].name+' ×1';
      }
    }
    if(id==='stall'&&n>=2){
      extra='<div class="portion">'+counter()+'</div>'+['carrot','tomato',...(n===3?['plate']:[])].map(k=>act('dish-'+k,
        k==='plate'?'街坊拼盘':farm.menu[k].name,food===k?'primary':'sub')).join('');
      cmd=food;units=qty*(food==='plate'?2:1);
      pay=food==='plate'?'胡萝卜、番茄各 '+qty+' 份':farm.goods[food].name+' ×'+qty;
    }
    if(cmd){
      const lots=farm.cakeLots(s,Math.min(units,v.pancake));
      const enough=v.pancake>=units&&(cmd==='side'?v[veggie]:cmd==='plate'?Math.min(v.carrot,v.tomato):v[cmd])>=(cmd==='side'?1:qty);
      const gain=cmd==='side'?farm.quote(s,'pancake',1)+farm.goods[veggie].price+farm.sideBonus:(cmd==='plate'?farm.platePrice:farm.menu[food].price)*qty;
      extra+='<p>'+pay+' · 用饼 '+units+' 张（普通 '+lots[0]+'、优秀 '+lots[1]+'、完美 '+lots[2]+'）</p>'+
        (enough?act('cash','确认出售　+'+gain+' 金币'):'<b class="warn">食材不足</b>')+
        (s.order?.items.pancake||s.order?.items.carrot||s.order?.items.tomato?'　注意预留订单食材':'');
    }
    const premium=id==='stall'?farm.platePrice-farm.menu.carrot.price-farm.menu.tomato.price:
      id==='stove'?farm.sideBonus:0;
    const comparison=n===2&&premium>0?'<br>'+(id==='stall'?'比两份单点':'比仓库分卖')+'多 '+premium+' 币，'+Math.ceil(cost/premium)+' 份回本':'';
    const gap=cost-s.coins;
    const budget=n===3?'':gap>0?'<b class="warn">还差 '+gap+' 金币</b><br>可免费种麦，直售 '+Math.ceil(gap/farm.goods.wheat.price)+' 份补足':
      '升级后余 '+(-gap)+' 金币<br>'+act('upgradeSite','升到 '+(n+1)+' 级 · '+cost+' 金币');
    const current=n===1?baseBenefit[id]:shortBenefit[id][n-2];
    const preview=n===3?'<div class="tierNote"><b>当前满级 · '+current+'</b>　四、五级仅供图鉴试映</div>':
      '<div class="upgradeArt"><div><canvas id="oldSite"></canvas><small>'+n+' 级 · '+current+'</small></div> → '+
      '<div><canvas id="newSite"></canvas><small>'+(n+1)+' 级 · '+shortBenefit[id][n-1]+'</small></div><span>'+
      skills[id][n-1]+comparison+'<br>现有 '+s.coins+' 金币　'+budget+'</span></div>';
    modal(title+' · '+n+' 级',preview+'<div class="stationTools">'+extra+'</div>'+button('returnSite','返回'));
    $('panel').classList.add('wide','facility');
    if(n<3){scene.portrait($('oldSite'),id,n);scene.portrait($('newSite'),id,n+1)}
    const refresh=()=>facility(id,qty,food);
    refreshPanel=refresh;on('returnSite',back);
    function apply(action,value,message,leave=false){
      const before=farm.state.coins,eggs=farm.state.inventory.egg;
      if(!success(farm.produce(w.rev,id,action,value)))return;
      if(id==='stall'&&action!=='upgrade')DistrictArt.served();
      if(action==='collect')scene.delivered(['egg'],farm.state.inventory.egg-eggs);
      if(farm.state.coins>before)message='已售出 · 金币 +'+(farm.state.coins-before);
      if(action==='upgrade')scene.rebuild();
      if(leave)back();else refresh();
      // 重绘后下一次升级或收蛋仍在原位。挡住同一手势的第二击。
      const repeat=$(({upgrade:'upgradeSite',collect:'collect',queue:'runMix'})[action]||'cash');
      if(repeat&&!repeat.disabled&&action!=='mix'){
        repeat.disabled=true;
        setTimeout(()=>{if(repeat.isConnected)repeat.disabled=false},420);
      }
      toast(message);
    }
    if($('upgradeSite'))on('upgradeSite',()=>apply('upgrade',n,title+'已升到 '+(n+1)+' 级'));
    if($('swapMix')){
      on('swapMix',()=>apply('mix',3-w.mix,'已保存常用组合'));
      on('runMix',()=>apply('queue',w.mix,'已加入磨坊队列',true));
    }
    if($('collect')){
      on('collect',()=>apply('collect',1,'鸡蛋 +1'));
      on('practice',()=>SunbayGames.open('egg',{practice:true,modal,update,toast,back:refresh}));
    }
    if($('minusPortion')){
      on('minusPortion',()=>facility(id,Math.max(1,qty-1),food));
      on('plusPortion',()=>facility(id,Math.min(id==='stall'?3:9,qty+1),food));
    }
    for(const key of ['carrot','tomato','plate'])if($('dish-'+key))on('dish-'+key,()=>facility(id,qty,key));
    if($('cash'))on('cash',()=>apply(cmd,cmd==='side'?veggie:qty,'已售出，金币已入账'));
  }
  function workshop(id,target=null){
    const level=farm.tiersOf(farm.state,id);
    if(id==='glass')return glasshouse();
    const special=target && typeof target==='object';
    const s=farm.state, site=farm.stations[id], jobs=s.workshops[id];
    const needed=special?target.item:s.order?.items[target]?target:null;
    const tabs=Object.entries(farm.stations).map(([key,station])=>{
      const q=s.workshops[key],status=!q?'建造 · '+station.cost+' 金币':q.length?'制作中 · '+q.length:'空闲';
      return '<button class="station" id="tab-'+key+'" aria-pressed="'+(key===id)+'">'+art(key)+
        '<span>'+station.name+'<small>'+status+'</small></span></button>';
    }).join('');
    const list=recipes.filter(([,r])=>r.station===id);
    const cards=list.map(([item,r])=>{
      const missing=Object.keys(r.inputs).find(k=>amount(k)<r.inputs[k]);
      const chips=Object.entries(r.inputs).map(([k,n])=>{
        const held=claims(s,k).mainHeld,usable=Math.max(0,amount(k)-held);
        return '<span class="'+(usable<n?'warn':'good')+'">'+art(k)+farm.goods[k].name+' '+amount(k)+' / '+n+
          (amount(k)<n?' · 缺'+(n-amount(k)):held?' · 可用'+usable:'')+'</span>';
      }).join('');
      const batch=farm.batchLimit(s,item);
      const queue=missing&&farm.recipes[missing]&&s.workshops[farm.recipes[missing].station]?.find(j=>j.item===missing);
      const wait=queue?'<button class="sub" disabled>'+farm.goods[missing].name+' <span data-until="'+farm.finish(queue)+'">'+
        jobTime(Math.max(0,farm.finish(queue)-Date.now()),false)+'</span></button>':'';
      const button=!jobs?'':jobs.length>=farm.slots(s,id)?'<button class="sub" disabled>队列已满</button>':
        wait|| (missing?act('source-'+item,missing==='wheat'?'去种小麦':'去'+farm.stations[farm.recipes[missing].station].name,'sub'):
        act('make-'+item,({feed:'筛麦',flour:'转磨',egg:'喂鸡接蛋',pancake:'控火烙饼'})[item])+(batch>1?act('batch-'+item,'×'+batch,'sub'): ''));
      return '<div class="recipe'+(item===needed?' targeted':'')+'">'+art(item)+'<div class="product">'+r.name+
        '<small>'+(item==='egg'?'30 秒':({feed:'装袋',flour:'过筛',pancake:'焖香'})[item]+r.seconds+'秒')+' · 存 '+amount(item)+'</small></div><div class="chips">'+chips+'</div>'+button+'</div>';
    }).join('');
    let controls;
    if(!jobs){
      controls=project(id);
    }else if(id==='coop'){
      controls='<div class="egg-bonus">'+art('basket')+'接蛋 30 秒　·　满 3 / 7 / 12 分，得 1 / 2 / 3 枚鸡蛋</div>'+
        '<div class="caption">成功才扣料　·　亲密 '+farm.kitchen(s).love+'　'+act('poultry','养鸡与升级 ›','sub')+'</div>';
    }else{
      const slots=Array.from({length:farm.slots(s,id)},(_,i)=>{
        const job=jobs[i];
        if(!job)return '<div class="slot empty">'+(i?'空位 '+(i+1):'等待开工')+'</div>';
        const recipe=farm.recipes[job.item];
        return '<div class="slot '+(i?'waiting':'working')+'">'+art(job.item)+'<div>'+(job.double?'完美饼 × 2':recipe.name)+
          '<small data-until="'+farm.finish(job)+'" '+(i?'data-queued':'data-duration="'+recipe.seconds*1000+'"')+'>'+
            jobTime(farm.finish(job)-Date.now(),i)+'</small></div>'+
          (i?act('cancel-'+job.id,'退料','refund'):'')+'</div>';
      }).join('');
      controls='<div class="queue">'+slots+'</div><div class="caption">'+(id==='mill'?(farm.kitchen(s).milled>=3?'原料和空位充足时，点 ×2 或 ×3 批量加工':'磨坊入库 '+farm.kitchen(s).milled+' / 3 份可批量加工')+'　·　排队中可退料':
        s.baked?nextMeal(s)+'　'+act('breakfast',!s.town.bridge?'修桥午餐 ›':farm.kitchen(s).stall?'早餐摊 ›':'街坊早餐 ›','sub'):'完成自动入库，第一张饼解锁修桥午餐')+'</div>';
    }
    const guide=needed?'<div class="trail tracker">'+art(needed)+(special?'丰收节':s.order.client)+'要'+farm.goods[needed].name+
      '　库存 '+amount(needed)+' / '+(special?target.qty:s.order.items[needed])+'　制作中 '+pending(needed,s)+act('returnOrder',special?'回丰收节 ›':'回订单 ›','return')+'</div>':
      '<div class="trail">'+art('wheat')+'<span>1 麦 → 饲料 → 鸡蛋<br>2 麦 → 面粉</span> → '+art('pancake')+'鸡蛋饼</div>';
    const access=jobs&&(id!=='coop'||level>=2)?act('facility',level+' 级 · '+(id==='coop'?(level===3?'练习与收蛋':'管理与升级'):id==='stove'&&level>1?(level===3?'备菜与配菜':'备菜与升级'):level===3?'常用组合':'升级预览'),'sub'):'';
    modal(site.name,'<div class="tabs">'+tabs+'</div>'+(access?'<div class="toolsBar">'+guide+access+'</div>':guide)+
      (jobs?'<div class="book"><div class="legend">过关才消耗原料　·　库存 / 所需</div>'+cards+'</div>':'')+controls);
    $('panel').classList.add('wide','workshop');
    if(access)on('facility',()=>facility(id));
    prepButton(()=>supplyList('work',id));refreshPanel=()=>workshop(id,target);
    if(needed)on('returnOrder',special?()=>{sourceSlip=null;fair.board()}:sourceSlip?backToSlip:order);
    for(const key of Object.keys(farm.stations))on('tab-'+key,()=>workshop(key,target));
    function run(result,message){
      if(!success(result))return;
      if(message && !jobs){SunbayComfort.play('build');scene.rebuild();}
      workshop(id,target);
      if(message && !jobs)celebrate(id,message);
      else if(message)toast(message,1400);
      else arrival(result.produced);
    }
    if($('poultry'))on('poultry',poultry);
    if($('breakfast'))on('breakfast',breakfast);
    if($('build'))on('build',()=>run(farm.build(id),site.name+'建好了！'));
    if($('fund'))on('fund',()=>goSource(farm.requirement(farm.state,id).go||id));
    for(const [item,r] of list){
      if($('make-'+item))on('make-'+item,()=>SunbayGames.open(item,{modal,update,toast,back:()=>workshop(id,target)}));
      if($('batch-'+item))on('batch-'+item,()=>SunbayGames.open(item,{modal,update,toast,back:()=>workshop(id,target)},farm.batchLimit(s,item)));
      if($('source-'+item))on('source-'+item,()=>{
        const k=Object.keys(r.inputs).find(k=>amount(k)<r.inputs[k]);
        goSource(k==='wheat'?k:k?farm.recipes[k].station:id,target);
      });
    }
    for(const job of jobs?.slice(1)||[]){
      const refund=Object.entries(farm.recipes[job.item].inputs).map(([k,n])=>farm.goods[k].name+' × '+n).join('、');
      on('cancel-'+job.id,()=>run(farm.cancelJob(job.id),'已退回 '+refund));
    }
  }
  function cookbook(){
    const s=farm.state,v=s.inventory,k=farm.kitchen(s);
    const label=s.baked?'★ 首份招牌 · 鸡蛋饼':'从麦田到鸡蛋饼';
    const line=(icon,title,detail,id,button)=>'<div class="recipe">'+art(icon)+'<div class="product">'+title+
      '<small>'+detail+'</small></div>'+act(id,button,'sub')+'</div>';
    modal('小院食谱','<div class="nest">'+art('pancake')+'<div><strong>'+label+'</strong><p>'+
      (s.baked?'普通 15 · 优秀 19 · 完美 24 金币':'从空地起步共需 32 金币、6 份小麦。')+
      '<br>面粉、蛋各 1 份，完美出锅得 2 张</p></div></div><div class="menuBoard">'+
      line('wheat','小麦 × '+v.wheat,'盖磨坊用 2 份，再用 2 份磨出面粉。','book-mill','去磨坊')+
      line('feed','饲料 × '+v.feed+'　鸡蛋 × '+v.egg,'1 麦筛 1 袋，建鸡舍和接蛋各用 1 袋。','book-coop','去鸡舍')+
      line('flour','面粉 × '+v.flour+'　鸡蛋饼 × '+v.pancake,'灶台建造只查验食材，烙饼时才使用。','book-stove','去灶台')+
      '</div><div class="caption">'+(!s.baked?'第一次出锅，点亮招牌食谱。':
        k.stall?'招牌升级 · 萝卜脆饼和番茄蛋卷已解锁':'招牌已点亮 · '+nextMeal(s))+'</div>');
    $('panel').classList.add('wide','poultry');refreshPanel=cookbook;
    for(const id of ['mill','coop','stove'])on('book-'+id,()=>workshop(id));
  }

  function warehouse(){
    const opened=farm.state.town.bridge;
    const items=goods.filter(([k])=>k!=='cosmos'||opened);
    const recipe=act('cookbook',art('pancake')+'鸡蛋饼食谱 ›','sub');
    modal('小院仓库','<div class="stock">'+items.map(([k,c])=>'<div class="line">'+art(k)+'<div class="summary">'+c.name+' × '+amount(k)+
      '<small>'+(k==='pancake'?'每份 15–24 金币':'每份 '+c.price+' 金币')+(claims(farm.state,k).held?'<b class="reserved">'+(farm.state.order?.items[k]?'订单 × '+farm.state.order.items[k]+' · ':'')+'可用 '+claims(farm.state,k).free+'</b>':'')+'</small></div><button class="primary" id="sell-'+k+'"'+
      (amount(k)?'':' disabled')+'>出售</button></div>').join('')+
      (opened?recipe:'')+'</div>'+(opened?'<div class="quayFoot">波斯菊花种 × '+farm.packets(farm.state)+'</div>':
        '<div class="quayFoot">'+recipe+'　小麦免费，点空田种下，成熟后划过收获。</div>'));
    $('panel').classList.add('wide');
    prepButton(()=>supplyList('stock'));refreshPanel=warehouse;
    on('cookbook',cookbook);
    for(const [k] of items)on('sell-'+k,()=>sale(k));
  }
  function nextMeal(s){
    const k=farm.kitchen(s);
    if(!s.town.bridge)return '给修桥队送一张热饼';
    if(k.breakfast<3)return '面点师的早餐 · '+k.breakfast+' / 3 张';
    if(!k.breed)return '去鸡舍挑一只小鸡';
    if(k.growth<2)return '喂鸡接蛋，让小鸡长大';
    if(k.coopLevel<2)return '攒 '+farm.upgradePrice(s)+' 金币升级鸡舍';
    if(!k.stall)return '攒 40 金币开早餐摊';
    return '早餐摊已开张 · 已卖 '+k.sold+' 份';
  }
  // 小鸡插画随毛色和成长阶段改变，轮廓与巢箱使用同一暖色系。
  function chick(k){
    const snow=k.breed==='snow',adult=k.growth===2;
    const light=snow?'#fffef6':'#fff8a2',dark=snow?'#b2c8d3':'#ed861c';
    return '<svg class="chick" viewBox="0 0 210 190" aria-hidden="true">'+
      '<defs><radialGradient id="down" cx=".42" cy=".2" r=".85"><stop stop-color="'+light+'"/><stop offset=".57" stop-color="'+(snow?'#fff9e9':'#ffda57')+'"/><stop offset="1" stop-color="'+dark+'"/></radialGradient></defs>'+
      '<ellipse cx="105" cy="168" rx="75" ry="12" fill="#954903" opacity=".17"/>'+
      '<g stroke-linecap="round" stroke-linejoin="round" stroke="#8b421c" stroke-width="4" fill="url(#down)">'+
      '<path d="M75 154v10l-13 6m13-6 6 7m42-17v10l-12 6m12-6 7 7" fill="none" stroke="#d46a19" stroke-width="8"/>'+
      '<g class="chirp">'+(k.growth?'<path d="M133 120Q148 82 180 71Q195 66 182 94Q213 84 194 113Q209 116 189 129L140 142Z"/>':'')+
      '<path d="M67 82C48 102 34 153 83 158C141 169 184 148 163 111Q153 88 123 73Z"/>'+
      '<path d="M116 111Q145 99 158 124Q166 137 152 136Q152 145 141 142Q114 145 109 127" fill="'+dark+'"/>'+
      '<path d="M39 82C28 38 65 19 95 26Q150 29 144 80C153 111 125 121 91 117C47 121 22 102 39 82Z"/>'+
      (adult?'<path d="M70 35C40 24 60 2 78 18Q92 -8 104 19Q126 8 123 37Q95 48 70 35Z" fill="#ed4d2a"/>':
        '<path d="M79 34Q46 12 82 21Q87 2 105 29"/>')+
      '<g fill="#4a291d" stroke="none"><ellipse cx="61" cy="77" rx="7" ry="10"/><ellipse cx="111" cy="77" rx="7" ry="10"/>'+
      '<g fill="white"><circle cx="59" cy="74" r="3"/><circle cx="109" cy="74" r="3"/></g>'+
      '<g fill="#ef8050" opacity=".52"><ellipse cx="54" cy="92" rx="12" ry="6"/><ellipse cx="120" cy="92" rx="12" ry="6"/></g></g>'+
      '<path d="M72 89Q86 78 99 89L85 99Z" stroke-width="3" fill="#fa8724"/></g></g></svg>';
  }

  function poultry(){
    const s=farm.state,k=farm.kitchen(s),hen=farm.hens[k.breed];
    const buttons=Object.entries(farm.hens).map(([key,b])=>act('adopt-'+key,b.name+' · 8 金币','sub')).join('');
    const status=hen?hen.name+' · '+(k.growth===2?'成年':k.growth?'长羽中':'幼雏'):'领养一只小鸡';
    const benefit=hen?(k.growth===2?hen.benefit:'再成功喂鸡 '+(2-k.growth)+' 次，成年后'+hen.benefit):
      '琥珀鸡让金蛋多加 1 分，雪羽鸡能挡住首枚炸弹。';
    modal('鸡舍 · '+farm.tiersOf(s,'coop')+' 级','<div class="nest">'+(hen?chick(k):art('coop'))+'<div><strong>'+status+'</strong>'+
      '<p>亲密 '+k.love+' / 100　·　金币 '+s.coins+'</p>'+
      '<div class="heartTrack"><i style="width:'+k.love+'%"></i></div></div></div>'+
      '<p>'+benefit+'<br>成功接蛋增加亲密，连击 6 次、满 20 分各加 1 点。<br>亲密满 6 点后，升级费减 4 金币。二级鸡舍有更多金蛋。</p>'+
      '<div class="actions">'+(!hen?buttons:k.growth<2?'':k.coopLevel<2?act('raiseHouse','升级鸡舍 · '+farm.upgradePrice(s)+' 金币'):'')+
      act('backCoop','去喂鸡',hen?'primary':'sub')+'</div>');
    $('panel').classList.add('wide','poultry');
    refreshPanel=poultry;
    on('backCoop',()=>workshop('coop'));
    for(const key of Object.keys(farm.hens)){
      if($('adopt-'+key))on('adopt-'+key,()=>{
        if(success(farm.kitchenTask(key))){poultry();toast(farm.hens[key].name+'住进小院了！');}
      });
    }
    if($('raiseHouse'))on('raiseHouse',()=>{
      if(success(farm.kitchenTask('upgrade'))){scene.rebuild();poultry();celebrate('coop','二级鸡舍落成！');}
    });
  }
  function breakfast(){
    const s=farm.state,k=farm.kitchen(s),stage=k.breakfast,stock=s.inventory;
    const goal=nextMeal(s),menu=Object.entries(farm.menu);
    let body,actions;
    if(!s.town.bridge)return market.destination('bridge');
    if(stage<3){
      const pay=stage===2?40:30;
      body='<div class="nest">'+art('baker')+'<div><strong>'+goal+'</strong><p>每次送 1 张，第三张额外奖 10 金币。</p></div></div>'+
        '<p>库存 '+stock.pancake+' 张　·　本次得 '+pay+' 金币'+
        (s.order?.items.pancake?'　·　交出后会减少订单备货':'')+'</p>';
      actions=stock.pancake?act('sendCake','送 1 张　+'+pay):'';
    }else if(!k.stall){
      body='<div class="nest">'+art('stove')+'<div><strong>'+goal+'</strong><p>升级鸡舍后，在灶台旁开自己的早餐摊。</p></div></div>'+
        '<p>备好新鲜蔬菜和鸡蛋饼，就能做两种特色早餐。<br>现有 '+s.coins+' 金币</p>';
      actions=k.coopLevel===2?act('makeStall','开早餐摊 · 40 金币'):act('visitNest','去鸡舍');
    }else{
      body='<div class="menuBoard">'+menu.map(([id,r])=>'<div class="recipe">'+art(id)+'<div class="product">'+r.name+
        '<small>鸡蛋饼 '+stock.pancake+'/1　'+farm.goods[id].name+' '+stock[id]+'/1'+(s.order?.items[id]?' · 订单':'')+'</small></div>'+
        act('serve-'+id,!stock.pancake?'去烙饼':!stock[id]?'去种菜':'现做现卖 +'+r.price)+'</div>').join('')+
        '</div><p>已售 '+k.sold+' 份　·　先用普通饼，按菜单定价'+(s.order?.items.pancake?'，注意订单备货':'')+'</p>';
      actions=act('stallTools',farm.tiersOf(s,'stall')+(farm.tiersOf(s,'stall')===3?' 级 · 批量与拼盘':' 级 · 批量与升级'));
    }
    modal(k.stall?'河畔早餐摊':'街坊早餐',body+'<div class="actions">'+actions+act('backStove','回灶台','sub')+'</div>');
    $('panel').classList.add('wide','poultry');
    refreshPanel=breakfast;
    if(k.stall)on('stallTools',()=>facility('stall'));
    on('backStove',()=>workshop('stove'));
    function serve(action,stamp,msg,confirmed=false){
      const ingredients=action==='stall'?[]:action==='breakfast'?['pancake']:['pancake',action];
      const atRisk=ingredients.filter(id=>s.order?.items[id]>=stock[id] && stock[id]>0);
      if(!confirmed && atRisk.length){
        const missing=atRisk.map(id=>farm.goods[id].name+' × '+(s.order.items[id]+1-stock[id])).join('、');
        modal('会用到订单备货',portrait(s.order)+'<p>送出这份早餐后，'+s.order.client+'的订单还缺<br><b class="warn">'+missing+'</b>。</p>'+
          '<div class="actions">'+act('serveAnyway','仍然送出','sub')+act('keepMeal','留给订单')+'</div>');
        on('keepMeal',breakfast);on('serveAnyway',()=>serve(action,stamp,msg,true));
        refreshPanel=breakfast;return;
      }
      if(success(farm.kitchenTask(action,stamp))){
        if(farm.menu[action])DistrictArt.served();
        breakfast();
        if(action==='stall')celebrate('stove',msg);
        else toast(msg);
      }
    }
    if($('sendCake'))on('sendCake',()=>serve('breakfast',stage,stage===2?'早餐送齐啦！获得 40 金币':'热饼送到！获得 30 金币'));
    if($('visitNest'))on('visitNest',poultry);
    if($('makeStall'))on('makeStall',()=>serve('stall',0,'早餐摊开张啦！'));
    for(const [id,r] of menu)if($('serve-'+id))on('serve-'+id,()=>{
      if(!stock.pancake)return workshop('stove');
      if(!stock[id]){close();select(id);showFields();return;}
      serve(id,k.sold,r.name+'卖出，获得 '+r.price+' 金币');
    });
  }
  function celebrate(artKey,msg){
    document.querySelector('.kitchenPrize')?.remove();
    const badge=document.createElement('div');
    badge.className='kitchenPrize';
    badge.setAttribute('role','status');
    badge.innerHTML='<div>'+(artKey==='pancake'?'':'<span class="builder">'+art('shovel')+'</span>')+art(artKey)+'<b>'+msg+'</b></div>';
    // 施工效果放在标题位置，随面板退出，绝不遮挡下一步的工坊按钮。
    if(dialogOpen && artKey!=='pancake')$('heading').appendChild(badge);
    else $('ui').appendChild(badge);
    scene.icons(badge);
    setTimeout(()=>badge.remove(),2400);
  }
  function sale(k){
    const s=farm.state,n=amount(k),c=farm.goods[k],current=s.order;
    const active=!!current?.items[k],price=qty=>farm.quote(s,k,qty);
    const offer=active?current:farm.alternatives().find(o=>o.items[k]&&ready(o));
    const premium=offer?offer.coins-farm.value(offer.items):0;
    const note=offer?'<div class="saleOffer">'+portrait(offer)+'<div>'+
      (active?'当前订单需要 '+offer.items[k]+' 份'+c.name:offer.client+'的货已备齐')+
      '<small>'+(k==='pancake'?'按约定结算 '+offer.coins+' 金币':'整单比直售多赚 '+premium+' 金币')+'</small></div>'+
      act('inspectOffer',active?'看订单 ›':'看换单 ›','return')+'</div>':'';
    const info=claims(s,k),reserve=info.mainHeld,spare=Math.max(0,n-reserve);
    const cook=farm.reserveForCake(s)[k]||0;
    const extra=reserve&&spare?act('sellExtra','只卖多余 '+spare+' 份　+'+price(spare),'sub'):'';
    const lots=k==='pancake'?farm.cakeLots(s,n).map((num,i)=>num?farm.grades[i].name+' × '+num+'（'+farm.grades[i].price+'）':'').filter(Boolean).join('　'):'';
    const keep=cook?'<div class="cookKeep">制饼需 '+cook+' 份'+(reserve?'，订单另需 '+reserve+' 份':'')+
      (n>cook?act('sellCook','留 '+cook+' 卖 '+(n-cook)+'　+'+price(n-cook),'sub'):'')+'</div>':'';
    modal('出售'+c.name,'<div class="saleTitle">'+art(k)+'<span>库存 '+n+' 份'+(lots?' · 优先卖普通饼':' · 单价 '+c.price+' 金币')+
      (lots?'<small>'+lots+'</small>':'')+'</span></div>'+note+keep+
      (n>1?'<div class="chooseQty">'+act('minus','−','sub')+'<input id="quantity" aria-label="出售份数" type="range" min="1" max="'+n+'">'+act('plus','＋','sub')+
        act('half','一半','sub')+act('sellQty','卖出')+'</div>':'')+
      '<div class="actions">'+act('sellOne','卖 1 份　+'+price(1),n===1?'primary':'sub')+extra+
      (n>1?act('sellAll','全部卖出　+'+price(n),'sub'):'')+'</div>'+act('back','返回仓库','small'));
    $('panel').classList.add('sale','wide');
    prepButton();
    if(offer)on('inspectOffer',()=>active?order():board(offer.code));
    const sell=qty=>{
      if(!success(farm.sell(k,qty)))return;
      SunbayComfort.play('coins');warehouse();toast('卖出 '+qty+' 份'+c.name+'　+'+price(qty)+' 金币',1400);
    };
    const chooseSale=qty=>{
      if(n-qty>=reserve+cook)return sell(qty);
      const orderRisk=n-qty<reserve;
      modal(orderRisk?'会用到订单备货':'会用到制饼备料',(orderRisk&&current?portrait(current):art('pancake','big'))+
        '<p>卖出 '+qty+' 份后，'+(orderRisk?info.summary+'<br>合计还差 <b class="warn">'+(reserve-n+qty)+' 份'+c.name+'</b>。':'')+
        (cook?'<br>留足订单后，制饼还差 '+(cook-Math.max(0,n-qty-reserve))+' 份'+c.name+'。':'')+'</p>'+
        '<div class="actions">'+act('confirmSale','仍然卖出　+'+price(qty),'sub')+act('cancelSale',orderRisk?'留给订单':'留给制饼')+'</div>');
      $('panel').classList.add('saleConfirm');
      on('confirmSale',()=>sell(qty));on('cancelSale',()=>sale(k));
      refreshPanel=()=>sale(k);
    };
    refreshPanel=()=>sale(k);
    if(extra)on('sellExtra',()=>chooseSale(spare));
    if($('sellCook'))on('sellCook',()=>cook>=reserve?sell(n-cook):chooseSale(n-cook));
    if(n>1){
      const range=$('quantity');
      const set=q=>{
        range.value=String(Math.max(1,Math.min(n,q)));
        const v=Number(range.value);
        say('sellQty','卖 '+v+' 份　+'+price(v));
      };
      const budget=farm.workshopBudget(s);
      const suggested=k==='wheat'&&s.unlocks.orders&&!budget.missing&&budget.qty>0;
      set(suggested?budget.qty:n-reserve-cook);
      range.oninput=()=>set(+range.value);
      on('minus',()=>set(+range.value-1));on('plus',()=>set(+range.value+1));
      on('half',()=>set(Math.floor(n/2)));on('sellQty',()=>chooseSale(+range.value));
      on('sellAll',()=>chooseSale(n));
    }
    on('sellOne',()=>chooseSale(1));on('back',warehouse);
  }
  function profile(){
    const s=farm.state,next=s.level===1?10:10+(s.level-1)*30;
    modal('河畔小院','<strong>'+s.level+' 级　·　'+s.plots.length+' 块农田</strong>'+
      '<p>已交付 '+s.completed+' 张订单，累计 '+s.xp+' 经验。<br>再得 '+(next-s.xp)+' 经验即可升级。</p><div class="actions">'+act('home','回到小院','sub')+act('myDiary','小镇日记')+'</div>');
    on('home',close);on('myDiary',()=>book.journal());
  }
  function settings(){
    const {options,forced,toggle}=SunbayComfort;
    const switches={sound:'操作音效',quiet:'减弱动效',tips:'新手提示',lite:'省电画质'};
    const buttons=Object.entries(switches).map(([id,name])=>{
      const system=id==='quiet'&&forced,enabled=options[id]||system;
      return '<button class="cream" id="'+id+'" aria-pressed="'+enabled+'" '+(system?'disabled':'')+'>'+name+
        '<b>'+(system?'系统已开启':enabled?'已开启':'已关闭')+'</b></button>';
    }).join('');
    modal('小镇设置','<div class="switches">'+buttons+'</div>'+
      '<p>拖动平移，双指或滚轮缩放。省电时降低分辨率和帧率。<br>小院自动保存在'+(SunbayDevice.android?'此应用':'本浏览器')+'，离开后种植与加工继续。</p>'+
      '<div class="actions">'+act('buildBook','建筑图鉴','sub')+act('guideBook','新手手册','sub')+act('saves','存档簿','sub')+act('resume','继续游戏')+'</div>'+
      '<div class="actions">'+act('openLab','试验台','sub')+act('again','清档重开','small')+act('goTitle','返回首页','small')+'</div><p class="note">晴湾小镇 · 3.0.0-alpha.43 · '+(SunbayDevice.android?'Android':'浏览器')+'</p>');
    $('panel').classList.add('options');
    for(const id of Object.keys(switches))on(id,()=>{
      const saved=toggle(id);
      tick();settings();
      if(!saved)toast('偏好无法保存，仅本页生效');
    });
    on('openLab',()=>SunbayLab.open({modal,act,on,toast,close}));
    on('buildBook',()=>TownArt.book(modal,close));on('guideBook',book.guide);on('saves',book.saves);
    on('again',()=>confirmReset(false));on('resume',close);on('goTitle',()=>title());
  }
  function confirmReset(broken){
    modal('清除存档？','<p class="warn">清除主线进度前会保留一份自动备份。</p><p>本版角色、农田、金币、仓库、工坊、街坊、车站、衣橱与节庆都将重置。</p><div class="actions">'+
      act('erase','确认清除','sub warn')+act('keep','保留存档')+'</div>',false);
    on('keep',broken?load:settings);
    on('erase',()=>{
      const result=farm.reset();
      if(!result.ok)return toast(result.error,3300);
      play();
    });
  }
  function load(){
    const result=farm.load();
    if(result.status==='new')return title('暂无存档，请选择「重新开始」');
    seenBake=!!result.state?.baked&&!result.produced?.includes('pancake');
    play(result.error);
    if(result.error){
      const broken=result.status==='broken';
      modal('存档提示','<p>'+result.error+'</p><div class="actions">'+
        (broken?act('rescue','打开存档簿'):'')+act('retry','重新读取','sub')+'</div>'+act('goTitle','返回首页','small')+(broken?act('discard','清档重开','small'):''),false);
      on('goTitle',()=>title());
      if(broken){
        on('rescue',()=>{title();book.saves()});
        on('discard',()=>confirmReset(true));
      }
      on('retry',load);
    }else if(result.returned)toast('旧鸡舍已退回饲料 × '+result.returned+'，去鸡舍接蛋吧',3500);
    else arrival(result.produced);
  }
  async function boot(){
    $('tray').innerHTML=seeds.map(([k,c])=>act('seed-'+k,art(k)+'<span>'+c.name+'<small>'+
      (k==='cosmos'?'<b id="packets"></b>':c.cost?art('coin')+c.cost:'免费')+' · '+c.seconds+'秒</small></span>','seed')).join('');
    const editor=YardEditor({modal,close,art,toast,success,workshop});
    await scene.init({...editor,warehouse,breakfast,tick:clock,workshop,selected:()=>selected,tend,expand,visit:life.visit,
      destination:id=>id==='tailor'?fair.tailor():id==='fish'?fishing():farm.residents[id]?life.visit(id):market.destination(id),
      blocked:()=>dialogOpen||scene.crossing()||!$('room').hidden});
    scene.icons();
    for(const [key] of seeds)on('seed-'+key,()=>{
      scene.cancel();
      if(key==='cosmos'&&!farm.packets(farm.state))return market.destination('restock');
      select(key);
    });
    on('boy',()=>choose('boy'));on('girl',()=>choose('girl'));
    on('titleSaves',book.saves);on('hint',()=>sourceSlip?backToSlip():book.guide());
    on('continueFarm',load);on('newFarm',newFarm);
    on('backTitle',()=>title());on('start',()=>moveIn());
    on('foldYard',()=>{
      scene.cancel();
      foldChoice=$('hud').classList.contains('compact')?'0':'1';
      syncYard(farm.state);
      try{localStorage.setItem(foldKey,foldChoice)}catch{toast('偏好无法保存，仅本页生效')}
    });
    on('order',order);on('expand',expand);on('warehouse',warehouse);on('profile',profile);
    on('settings',settings);on('focus',()=>{
      scene.cancel();
      if(!farm.state.layout.court)return scene.reset();
      const c=scene.camera();
      if(c.y>=990)scene.focus({x:836,y:640});else scene.frameFields();
    });
    const dismiss=()=>{
      const cancel=$('slipBack')||$('flowerReturn');
      if(cancel)cancel.click();else close();
    };
    on('close',dismiss);on('shade',e=>{if(canClose && e.target===$('shade'))dismiss();});
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      if(dialogOpen){if(canClose)dismiss();}
      else if(!$('room').hidden)life.back();
      else if(!$('welcome').hidden)title();
    });
    // 系统返回键先处理当前界面。首页和小院交回 Android 退到后台。
    if(SunbayDevice.android)window.sunbayBack=()=>{
      if(dialogOpen){
        const back=$('cancelFile')||$('backSave')||$('keep')||$('finishGame')||
          ($('retry')&&$('goTitle'))||(!$('pauseGame')&&!$('retrySave')&&$('leaveGame'));
        if(back){back.click();return true;}
      }else if(!$('hud').hidden){
        if(!scene.inside()||scene.crossing())return false;
        $('returnYard').click();return true;
      }else if(!$('titleMenu').hidden)return false;
      document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape'}));
      return true;
    };
    window.addEventListener('storage',e=>{
      if(!$('titleMenu').hidden && $('continueFarm').disabled &&
         farm.saveKeys.includes(e.key))title();
    });
    document.addEventListener('contextmenu',e=>e.preventDefault());
    title();$('loading').hidden=true;
  }
  boot().catch(error=>{
    console.error(error);
    $('loading').querySelector('span').textContent=SunbayDevice.android?
      '小院未能载入，请重试或检查系统 WebView。':'小院未能载入，请保留完整目录并重试。';
    $('loading').insertAdjacentHTML('beforeend',act('retryLoad','重新载入'));
    on('retryLoad',()=>location.reload());
  });
})();

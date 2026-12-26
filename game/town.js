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
  let refreshPanel=null,retryAt=0,fieldOrder=null;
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
    refreshPanel=null;$('panel').className='';
    scene.cancel();dialogOpen=true;canClose=closable;$('toast').hidden=true;
    $('heading').textContent=title;$('content').innerHTML=body;
    $('close').hidden=!closable;$('shade').hidden=false;
    $('titleMenu').inert=$('hud').inert=$('welcome').inert=true;
    scene.icons($('content'));
  }
  function close(){
    refreshPanel=null;dialogOpen=false;$('shade').hidden=true;$('content').replaceChildren();
    $('titleMenu').inert=$('hud').inert=$('welcome').inert=false;
    $('toast').hidden=true;
  }
  const market=SunbayMarket({scene,farm,art,act,on,modal,close,toast,success,select,update,workshop,expand,order,
    refresh:fn=>refreshPanel=fn});
  function tick(){
    const s=farm.state;
    if(!s)return;
    const now=Date.now();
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
      const n=4-amount('wheat'),w=s.plots.filter(t=>t?.crop==='wheat');
      const waiting=w.filter(t=>farm.remaining(t,now)>0);
      if(n<=0)line='小麦已备齐，点左侧订单交货';
      else if(ripe)line=ripe+' 格已成熟，划过作物收进仓库';
      else if(!s.plots.includes(null))line='田已种满 · '+nextCrop();
      else if(w.length>=n)line='小麦生长中 · '+Math.ceil(Math.min(...waiting.map(t=>farm.remaining(t,now)))/1000)+' 秒后收获';
      else if(selected!=='wheat')line='木匠还需要 '+n+' 份小麦';
      else line=w.length||n<4?'再种 '+(n-w.length)+' 格小麦，备齐首单':'在空田上划过 4 格，种下小麦';
    } else if(s.plots.length===12){
      const gap=40-s.coins;
      if(gap<=0)line='点右下角「扩田」，开出第 13 块田';
      else if(stock())line='扩田还差 '+gap+' 金币，去仓库卖些收成';
      else if(ripe)line='收获后去仓库出售，扩田还差 '+gap+' 金币';
      else if(growing.length)line='扩田还差 '+gap+' 金币 · '+nextCrop();
      else line='扩田还差 '+gap+' 金币，种 '+Math.ceil(gap/farm.crops.wheat.price)+' 格免费小麦去卖';
    } else if(!s.town.bridge&&amount('pancake'))line=market.hint(s);
    else if(ready(s.order))line='货物已备齐，可以交单啦';
    else if(ripe)line=ripe+' 格已成熟，滑动收获';
    else if(fieldOrder===s.order.id && s.order.items[selected]>amount(selected)){
      const crop=farm.crops[selected],n=s.order.items[selected]-amount(selected)-pending(selected,s);
      if(n<=0)line=crop.name+'已种够，成熟后滑动收获';
      else if(crop.cost>s.coins)line='种子钱不足，先种免费小麦去卖';
      else if(!s.plots.includes(null))line='田已种满 · '+nextCrop();
      else line=s.order.client+'订单 · 再种 '+n+' 格'+crop.name;
    }
    else if(s.coins===0&&!s.inventory.wheat&&!s.plots.some(t=>t?.crop==='wheat')&&!stock()&&!Object.values(s.workshops).some(q=>q?.length))
      line='种免费小麦，去仓库出售赚金币';
    else line=market.hint(s)||productionHint(s)||'点左侧订单，查看缺料和报酬';
    say('hint',line);
  }
  function update(){
    const s=farm.state;if(!s)return;
    market.hud();
    const xp=s.level===1?0:(s.xp-10)%30,max=s.level===1?10:30;
    $('money').querySelector('strong').textContent=String(s.coins);
    say('level',String(s.level));$('profile').querySelector('b').textContent=xp+' / '+max;
    $('profile').querySelector('i').style.width=xp/max*100+'%';
    const o=farm.order(s);
    $('order').innerHTML=(o?art(faces[o.client],'pin neighbor'):art('list','pin'))+(o?'<strong>'+o.client+'订单</strong>'+
      Object.entries(o.items).map(([k,n])=>'<span class="count">'+art(k)+Math.min(n,amount(k))+' / '+n+'</span>').join('')+
      '<small>'+(ready(o)?'交付订单 ›':'查看订单 ›')+'</small>':
      '<strong>新订单</strong><span class="count">'+art('shovel')+'扩田</span><small>开田后解锁</small>');
    $('order').classList.toggle('ready',!!ready(o));scene.icons($('order'));
    const sum=stock();
    const badge=$('warehouse').querySelector('b');
    badge.textContent=sum>99?'99+':sum;badge.hidden=!sum;
    const canBuy=s.unlocks.expansion && s.plots.length<24 && s.coins>=farm.expandCost(s);
    $('expand').querySelector('b').hidden=!canBuy;
    $('expand').classList.toggle('shine',canBuy&&s.plots.length===12);
    tick();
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
    close();farm.leave();overwrite=false;retryAt=Infinity;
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
      modal('重新开始？','<p>新小院有 12 块空田和 20 金币。<br>鸡舍、水磨坊和灶台都要亲手建造。</p>'+
        '<p class="warn">确认后会替换主线的现有进度，无法撤销。<br>历史试玩存档会保留。</p>'+
        '<div class="actions">'+act('cancelStart','取消','sub')+act('confirmStart','确认重新开始')+'</div>');
      on('cancelStart',close);on('confirmStart',()=>moveIn(true));
      $('cancelStart').focus({preventScroll:true});
      return;
    }
    const result=farm.start(hero,confirmed);
    if(!result.ok)return toast(result.error,3600);
    overwrite=false;play();
  }
  function play(pause=false){
    $('titleMenu').hidden=true;
    retryAt=pause?Infinity:0;close();const s=farm.state;
    $('veil').hidden=$('welcome').hidden=!!s;$('hud').hidden=!s;
    if(s){
      $('portrait').src='assets/'+s.hero+'.png';select('wheat');update();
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
    }else if(ids.length>result.ids.length)toast(key==='cosmos'?'花种用完了，已种 '+result.ids.length+' 格':'金币不足，已种 '+result.ids.length+' 格。小麦免费');
  }
  const faces={'木匠':'carpenter','摊主':'vendor','面点师':'baker'};
  const portrait=o=>art(faces[o.client],'neighbor');
  function pending(k,s){
    const recipe=farm.recipes[k];
    return recipe?s.workshops[recipe.station].filter(j=>j.item===k).length:s.plots.filter(t=>t?.crop===k).length;
  }
  function receipt(o,levelUp){
    toast('',3400);
    const t=$('toast');
    t.classList.add('receipt');
    t.innerHTML=portrait(o)+'<div>'+o.client+' · '+farm.thanks(o)+'<small>+'+o.coins+' 金币　+'+o.xp+
      ' 经验'+(levelUp?'　升至 '+farm.state.level+' 级！':'')+'</small></div>';
    scene.icons(t);
  }
  function estimate(o){
    const {seconds,status,short}=farm.estimate(o);
    return status+(short?' · 差 '+short+' 金币':seconds?' · 约 '+seconds+' 秒':'');
  }
  function order(){
    const s=farm.state,o=s.order;
    if(!o)return expand();
    const full=ready(o),base=farm.value(o.items);
    const lines=Object.entries(o.items).map(([k,n])=>{
      const short=n-amount(k),r=farm.recipes[k],waiting=pending(k,s);
      const target=r?'去'+farm.stations[r.station].name:'去田里';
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
    refreshPanel=order;
    if($('replace'))on('replace',()=>board());
    for(const [k,n] of Object.entries(o.items)){
      if(!$('need-'+k))continue;
      $('need-'+k).setAttribute('aria-label','去准备'+farm.goods[k].name);
      on('need-'+k,()=>{
        const recipe=farm.recipes[k];
        if(recipe)return workshop(recipe.station,k);
        close();select(k,o.id);scene.reset();
        if(farm.crops[k].cost>s.coins && n>amount(k)+pending(k,s))toast('免费小麦每份能卖 2 金币');
      });
    }
    if(full)on('deliver',()=>{
      if(!success(farm.deliver(o.id)))return;
      close();receipt(o,farm.state.level>s.level);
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
  const goods=Object.entries(farm.goods);
  const stock=()=>Object.values(farm.state.inventory).reduce((a,b)=>a+b,0);
  const recipes=Object.entries(farm.recipes);
  function productionHint(s){
    const {mill,coop,stove}=s.workshops;
    if(s.baked)return '';
    const first=!mill?'mill':!coop?'coop':!stove?'stove':null;
    if(first){
      const req=farm.requirement(s,first);
      if(req.go==='warehouse')return req.error+'，去仓库卖些小麦';
      if(req.go==='wheat')return '建磨坊'+req.error+'，先种些小麦';
      if(first==='mill')return '点河边木牌，建一座水磨坊';
      if(first==='coop')return req.go?(mill.some(j=>j.item==='feed')?'饲料装袋后，就能去建鸡舍':'去水磨坊筛麦，备 1 份饲料建鸡舍'):'点左下木牌建鸡舍';
      if(!req.error)return '点右侧木牌建灶台，备好的食材会保留';
    }
    if(stove?.length)return '鸡蛋饼快出锅了，做好自动入库';
    const egg=amount('egg')||coop?.length, flour=amount('flour')||mill.some(j=>j.item==='flour');
    const feed=amount('feed')||mill.some(j=>j.item==='feed');
    const need=Number(!egg && !feed)+2*Number(!flour);
    if(amount('wheat')<need)return '做饼还差 '+(need-amount('wheat'))+' 份小麦，种麦免费';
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
    const names=[...new Set(items)].map(k=>farm.goods[k].name+' +'+items.filter(i=>i===k).length);
    toast(names.join('　')+'　已入库',1900,!dialogOpen);
  }
  function clock(){
    if(!farm.state)return;
    const now=Date.now();
    if(now>=retryAt && Object.values(farm.state.workshops).some(q=>q?.length && farm.finish(q[0])<=now)){
      const result=farm.settle();
      if(!result.ok){
        retryAt=now+4200;
        toast(result.error,4000);
      }else{
        update();refreshPanel?.();arrival(result.produced);
      }
    }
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
    const prev=site.requires,unlocked=prev?!!s.workshops[prev]:s.plots.length>=13;
    const title=prev?'建成'+farm.stations[prev].name:'开出第 13 格田';
    const row=(ok,text)=>'<p class="'+(ok?'good':'warn')+'">'+(ok?'✓':'○')+' '+text+'</p>';
    const parts=Object.entries(site.stock||site.parts).map(([k,n])=>
      row(amount(k)>=n,art(k)+farm.goods[k].name+'　'+amount(k)+' / '+n+(site.stock?'<small>仅查验</small>':''))).join('');
    const action=({wheat:'去种麦',expand:'去扩田',warehouse:'去出售',mill:'去磨坊',coop:'去鸡舍'})[req.go];
    return '<div class="project">'+art(id)+'<section>'+row(unlocked,title)+
      row(s.coins>=site.cost,art('coin')+'金币　'+s.coins+' / '+site.cost)+parts+'</section></div>'+
      '<div class="caption">'+({mill:'建好后可以筛麦做饲料，也能转磨制粉。',coop:'用一份饲料安顿母鸡，再喂食就能玩 30 秒接蛋。',stove:'建成只扣金币，鸡蛋和面粉留给第一张饼。'})[id]+'</div>'+
      '<div class="build">'+(req.error?'<span class="warn">'+req.error+'</span>'+act('fund',action,'sub'):act('build','建造'+site.name))+'</div>';
  }
  function goSource(k,needed=null){
    if(k==='wheat'){close();select('wheat');scene.reset();toast('小麦免费，种下后 10 秒成熟');}
    else if(k==='expand')expand();
    else if(k==='warehouse')warehouse();
    else workshop(k,needed);
  }
  function jobTime(left,queued){
    if(left<=0)return '待入库';
    const seconds=Math.ceil(left/1000);
    return queued?seconds+'秒入库':seconds+' 秒';
  }
  function workshop(id,needed=null){
    const s=farm.state, site=farm.stations[id], jobs=s.workshops[id];
    const tabs=Object.entries(farm.stations).map(([key,station])=>{
      const q=s.workshops[key],status=!q?'建造 · '+station.cost+' 金币':q.length?'制作中 · '+q.length:'空闲';
      return '<button class="station" id="tab-'+key+'" aria-pressed="'+(key===id)+'">'+art(key)+
        '<span>'+station.name+'<small>'+status+'</small></span></button>';
    }).join('');
    const list=recipes.filter(([,r])=>r.station===id);
    const cards=list.map(([item,r])=>{
      const missing=Object.keys(r.inputs).find(k=>amount(k)<r.inputs[k]);
      const chips=Object.entries(r.inputs).map(([k,n])=>
        '<span class="'+(amount(k)<n?'warn':'good')+'">'+art(k)+farm.goods[k].name+' '+amount(k)+' / '+n+'</span>').join('');
      const button=!jobs?'':jobs.length>=farm.capacity?'<button class="sub" disabled>队列已满</button>':
        missing?act('source-'+item,missing==='wheat'?'去种小麦':'去'+farm.stations[farm.recipes[missing].station].name,'sub'):
        act('make-'+item,({feed:'筛麦',flour:'转磨',egg:'喂鸡接蛋',pancake:'控火烙饼'})[item]);
      return '<div class="recipe'+(item===needed?' targeted':'')+'">'+art(item)+'<div class="product">'+r.name+
        '<small>'+(item==='egg'?'30 秒':({feed:'装袋',flour:'过筛',pancake:'焖香'})[item]+r.seconds+'秒')+' · 存 '+amount(item)+'</small></div><div class="chips">'+chips+'</div>'+button+'</div>';
    }).join('');
    let controls;
    if(!jobs){
      controls=project(id);
    }else if(id==='coop'){
      controls='<div class="egg-bonus">'+art('basket')+'接蛋 30 秒　·　满 3 / 7 / 12 分，得 1 / 2 / 3 枚鸡蛋</div>'+
        '<div class="caption">拖动篮子接蛋，躲开炸弹。失败或退出不扣饲料。</div>';
    }else{
      const slots=Array.from({length:farm.capacity},(_,i)=>{
        const job=jobs[i];
        if(!job)return '<div class="slot empty">'+(i?'空位':'等待开工')+'</div>';
        const recipe=farm.recipes[job.item];
        return '<div class="slot '+(i?'waiting':'working')+'">'+art(job.item)+'<div>'+recipe.name+
          '<small data-until="'+farm.finish(job)+'" '+(i?'data-queued':'data-duration="'+recipe.seconds*1000+'"')+'>'+
            jobTime(farm.finish(job)-Date.now(),i)+'</small></div>'+
          (i?act('cancel-'+job.id,'退料','refund'):'')+'</div>';
      }).join('');
      controls='<div class="queue">'+slots+'</div><div class="caption">完成自动入库 · 点「退料」取消等待中的配方</div>';
    }
    const guide=needed?'<div class="trail tracker">'+art(needed)+s.order.client+'要'+farm.goods[needed].name+
      '　库存 '+amount(needed)+' / '+s.order.items[needed]+'　制作中 '+pending(needed,s)+act('returnOrder','回订单 ›','return')+'</div>':
      '<div class="trail">'+art('wheat')+'1 小麦 → 饲料 → 鸡蛋　＋　2 小麦 → 面粉　＝'+art('pancake')+'鸡蛋饼</div>';
    modal(site.name,'<div class="tabs">'+tabs+'</div>'+guide+
      (jobs?'<div class="book"><div class="legend">过关才消耗原料　·　库存 / 所需</div>'+cards+'</div>':'')+controls);
    $('panel').classList.add('wide','workshop');
    refreshPanel=()=>workshop(id,needed);
    if(needed)on('returnOrder',order);
    for(const key of Object.keys(farm.stations))on('tab-'+key,()=>workshop(key,needed));
    function run(result,message){
      if(!success(result))return;
      if(message && !jobs)scene.rebuild();
      workshop(id,needed);
      if(message)toast(message,1400);
      else arrival(result.produced);
    }
    if($('build'))on('build',()=>run(farm.build(id),site.name+'建好了！'));
    if($('fund'))on('fund',()=>goSource(farm.requirement(farm.state,id).go||id));
    for(const [item,r] of list){
      if($('make-'+item))on('make-'+item,()=>SunbayGames.open(item,{modal,update,toast,back:()=>workshop(id,needed)}));
      if($('source-'+item))on('source-'+item,()=>{
        const k=Object.keys(r.inputs).find(k=>amount(k)<r.inputs[k]);
        goSource(k==='wheat'?k:k?farm.recipes[k].station:id,needed);
      });
    }
    for(const job of jobs?.slice(1)||[]){
      const refund=Object.entries(farm.recipes[job.item].inputs).map(([k,n])=>farm.goods[k].name+' × '+n).join('、');
      on('cancel-'+job.id,()=>run(farm.cancelJob(job.id),'已退回 '+refund));
    }
  }
  function warehouse(){
    const opened=farm.state.town.bridge;
    const items=goods.filter(([k])=>k!=='cosmos'||opened);
    const recipe=act('cookbook',art('pancake')+'鸡蛋饼食谱 ›','sub');
    modal('小院仓库','<div class="stock">'+items.map(([k,c])=>'<div class="line">'+art(k)+'<div class="summary">'+c.name+' × '+amount(k)+
      '<small>每份 '+c.price+' 金币'+(farm.state.order?.items[k]?'<b class="reserved">订单 × '+farm.state.order.items[k]+'</b>':'')+'</small></div><button class="primary" id="sell-'+k+'"'+
      (amount(k)?'':' disabled')+'>出售</button></div>').join('')+
      (opened?'':recipe)+'</div>'+
      (opened?'<div class="quayFoot">'+recipe+'　波斯菊花种 × '+farm.packets(farm.state)+'</div>':
      '<p class="note">'+(stock()?'小麦能交单、做饲料或磨粉，卖出后会减少库存。':'小麦免费，点空田种下，成熟后划过收获。')+'</p>'));
    $('panel').classList.add('wide');
    refreshPanel=warehouse;
    on('cookbook',()=>workshop('mill'));
    for(const [k] of items)on('sell-'+k,()=>sale(k));
  }
  function sale(k){
    const n=amount(k),c=farm.goods[k],current=farm.state.order;
    const active=!!current?.items[k];
    // 展示整单相对同批货物直售的增收。查看可换单时仍需玩家明确确认。
    const offer=active?current:farm.alternatives().find(o=>o.items[k]&&ready(o));
    const note=offer?'<div class="saleOffer">'+portrait(offer)+'<div>'+
      (active?'当前订单需要 '+offer.items[k]+' 份'+c.name:offer.client+'的货已备齐')+
      '<small>整单比直售多赚 '+(offer.coins-farm.value(offer.items))+' 金币</small></div>'+
      act('inspectOffer',active?'看订单 ›':'看换单 ›','return')+'</div>':'';
    const reserve=current?.items[k]||0,spare=Math.max(0,n-reserve);
    const extra=reserve && spare ? act('sellExtra','只卖多余 '+spare+' 份　+'+c.price*spare) : '';
    modal('出售'+c.name,art(k,'big')+'<strong>库存 '+n+' 份 · 单价 '+c.price+' 金币</strong>'+note+extra+
      '<div class="actions">'+act('sellOne','卖 1 份　+'+c.price,'sub')+(n>1?act('sellAll','全部卖出　+'+c.price*n,extra?'sub':'primary'):'')+'</div>'+act('back','返回仓库','small'));
    $('panel').classList.add('sale');
    if(offer)on('inspectOffer',()=>active?order():board(offer.code));
    const sell=qty=>{
      if(!success(farm.sell(k,qty)))return;
      warehouse();toast('卖出 '+qty+' 份'+c.name+'　+'+qty*c.price+' 金币',1400);
    };
    const chooseSale=qty=>{
      if(n-qty>=reserve)return sell(qty);
      modal('会用到订单备货',portrait(current)+'<p>'+current.client+'需要 '+reserve+' 份'+c.name+
        '。卖出 '+qty+' 份后，<br>这张订单还差 <b class="warn">'+(reserve-n+qty)+' 份'+c.name+'</b>。</p>'+
        '<div class="actions">'+act('confirmSale','仍然卖出　+'+qty*c.price,'sub')+act('cancelSale','留给订单')+'</div>');
      $('panel').classList.add('saleConfirm');
      on('confirmSale',()=>sell(qty));on('cancelSale',()=>sale(k));
      refreshPanel=()=>sale(k);
    };
    refreshPanel=()=>sale(k);
    if(extra)on('sellExtra',()=>sell(spare));
    on('sellOne',()=>chooseSale(1));if(n>1)on('sellAll',()=>chooseSale(n));on('back',warehouse);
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
      '<p class="note">点木牌建造，点建筑玩小游戏，仓库可查食谱。<br>扩田后可换单。送饼修桥，去集市买花种。<br>进度保存在本浏览器，离开后种植与加工继续。</p>'+
      '<div class="actions">'+act('again','清档重开','sub')+act('resume','继续游戏')+'</div>'+act('goTitle','返回首页','small')+'<p class="note">晴湾小镇 · 主线 0.6</p>');
    on('again',()=>confirmReset(false));on('resume',close);on('goTitle',()=>title());
  }
  function confirmReset(broken){
    modal('清除存档？','<p class="warn">这会永久删除当前小院的本地存档。</p><p>本版角色、农田、金币、仓库、工坊、布局与集市都将重置。</p><div class="actions">'+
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
    play(result.error);
    if(result.error){
      const broken=result.status==='broken';
      modal('存档提示','<p>'+result.error+'</p><div class="actions">'+
        (broken?act('discard','清档重开','sub'):'')+act('retry','重新读取')+'</div>'+act('goTitle','返回首页','small'),false);
      on('goTitle',()=>title());
      if(broken)on('discard',()=>confirmReset(true));on('retry',load);
    }else if(result.returned)toast('旧鸡舍已退回饲料 × '+result.returned+'，去鸡舍接蛋吧',3500);
    else arrival(result.produced);
  }
  async function boot(){
    $('tray').innerHTML=seeds.map(([k,c])=>act('seed-'+k,art(k)+'<span>'+c.name+'<small>'+
      (k==='cosmos'?'<b id="packets"></b>':c.cost?art('coin')+c.cost:'免费')+' · '+c.seconds+'秒</small></span>','seed')).join('');
    const editor=YardEditor({modal,close,art,toast,success,workshop});
    await scene.init({...editor,tick:clock,workshop,selected:()=>selected,tend,expand,destination:market.destination,blocked:()=>dialogOpen||scene.crossing()});
    scene.icons();
    for(const [key] of seeds)on('seed-'+key,()=>{
      scene.cancel();
      if(key==='cosmos'&&!farm.packets(farm.state))return market.destination('restock');
      select(key);
    });
    on('boy',()=>choose('boy'));on('girl',()=>choose('girl'));
    on('continueFarm',load);on('newFarm',newFarm);
    on('backTitle',()=>title());on('start',()=>moveIn());
    on('order',order);on('expand',expand);on('warehouse',warehouse);on('profile',profile);
    on('settings',settings);on('focus',()=>{scene.cancel();scene.reset();});
    on('close',close);on('shade',e=>{if(canClose && e.target===$('shade'))close();});
    document.addEventListener('keydown',e=>{
      if(e.key!=='Escape')return;
      if(dialogOpen){if(canClose)close();}
      else if(!$('welcome').hidden)title();
    });
    window.addEventListener('storage',e=>{
      if(!$('titleMenu').hidden && $('continueFarm').disabled &&
         farm.saveKeys.includes(e.key))title();
    });
    document.addEventListener('contextmenu',e=>e.preventDefault());
    title();$('loading').hidden=true;
  }
  boot().catch(error=>{
    console.error(error);
    $('loading').querySelector('span').textContent='小院未能载入，请保留完整目录并刷新。';
  });
})();

'use strict';
// 花盆只在播种和采摘时写入，成熟时间由播种时刻计算。
window.GlassGarden=({remember,prepButton,farm,art,act,on,modal,close,toast,success,market,scene})=>{
  const $=id=>document.getElementById(id);
  let seed=0,second=-1;
  const petals=(color,n,r)=>Array.from({length:n},(_,i)=>
    '<ellipse cy="-'+r+'" rx="'+(r*.55)+'" ry="'+(r*.83)+'" fill="'+color+'" transform="rotate('+(360*i/n)+')"/>').join('');
  const heads=[
    '<g stroke="#ce4f69" stroke-width="1">'+petals('#ff98a6',8,12)+'</g><circle r="7" fill="#ffce42"/>',
    '<path fill="#ec6048" d="M-18-20L-6-11 0-24 8-10 18-20Q23 14 0 15Q-22 14-18-20"/><path fill="#ffab5b" d="M-18-20Q-5-17 5 14Q-21 18-18-20"/>',
    [[0,-12],[12,-4],[-12,-4],[10,9],[-9,9],[0,0]].map(([x,y],i)=>'<g transform="translate('+x+' '+y+')">'+petals(i%2?'#8e91ee':'#c8b9ff',5,6)+'<circle r="2" fill="#ffed95"/></g>').join('')
  ];
  const flower=k=>'<svg viewBox="-26 -26 52 52" aria-hidden="true">'+heads[k]+'</svg>';
  function plant(k,bloom){
    return '<svg viewBox="0 0 100 112" aria-hidden="true"><path d="M50 84V31" stroke="#4e8638" stroke-width="5"/>'+
      '<path fill="#6ba531" d="M50 78Q20 79 11 48Q49 49 50 78M50 70Q50 40 88 42Q74 71 50 70"/>'+
      '<g transform="translate(50 29)">'+(bloom?heads[k]:'<ellipse rx="8" ry="12" fill="#83b947"/>')+'</g>'+
      '<path fill="#cd6441" d="M24 84H76L70 109H30Z"/><rect x="19" y="77" width="62" height="13" rx="5" fill="#fa9c56"/></svg>';
  }
  function open(){seed=0;render()}
  function use(g,message,...args){
    if(!success(farm.gardening(g.rev,...args)))return;
    if(args[0]==='rack')scene.rebuild();
    render();toast(message,1050);
  }
  function tick(){
    const now=Date.now(),t=Math.floor(now/250);
    if(t===second)return;
    second=t;
    const g=farm.garden(farm.state);
    g.pots.forEach((p,i)=>{
      const el=$('pot-'+i);
      if(!p||!el)return;
      const left=Math.max(0,Math.ceil((farm.ripens(p)-now)/1000));
      if(el.dataset.left===String(left))return;
      el.dataset.left=left;
      el.classList.toggle('ripe',!left);
      if(!left||!el.querySelector('svg'))el.innerHTML=plant(p.kind,!left)+'<span></span>';
      el.lastChild.textContent=(left?farm.blooms[p.kind].name+' '+left+'秒':'采摘 '+farm.blooms[p.kind].name);
    });
  }
  function batches(zone=0,choice=seed){
    const s=farm.state,g=farm.garden(s),size=g.pots.length,now=Date.now();
    const rows=size===9?['全部','左翼','中央','右翼']:['全部'];
    const options=farm.blooms.map(b=>b.name).concat(size>=6?['三色轮种','晨光为主']:[]);
    const cells=g.pots.map((p,i)=>({p,i})).filter(({i})=>!zone||Math.floor(i/3)===zone-1);
    const ripe=cells.filter(({p})=>p&&farm.ripens(p)<=now).length;
    const counts=[0,0,0];let free=g.gifts,cost=0;
    for(const {p,i} of cells)if(!p){
      const k=farm.mixSeed(choice,i);counts[k]++;
      if(free)free--;else cost+=farm.blooms[k].price;
    }
    const group=(list,v,key)=>list.map((label,i)=>act(key+i,label,i===v?'primary':'sub')).join('');
    modal('花架管理 · '+size+' 盆',
      '<div class="stationTools">'+(size===9?'<div>'+group(rows,zone,'zone')+'</div>':'')+
      '<p>补种空盆，保留生长中的花</p>'+group(options,choice,'mixSeed')+
      '<p>'+counts.map((n,i)=>farm.blooms[i].name+' ×'+n).join('　')+'　赠种 '+(g.gifts-free)+' 次</p>'+
      act('pickAll','采摘成熟花 · '+ripe,'sub')+act('fillAll','补种 · '+cost+' 金币')+'</div>'+
      '<div class="actions">'+act('rackBack','返回','sub')+(size===6?act('wing','扩到 9 盆 · 50 金币'):'')+'</div>');
    $('panel').classList.add('wide','facility');
    $('pickAll').disabled=!ripe;
    $('fillAll').disabled=!counts.some(Boolean)||s.coins<cost;
    if(s.coins<cost)$('fillAll').textContent='还差 '+(cost-s.coins)+' 金币';
    if(size===9)rows.forEach((_,i)=>on('zone'+i,()=>batches(i,choice)));
    options.forEach((_,i)=>on('mixSeed'+i,()=>batches(zone,i)));
    on('rackBack',render);
    function go(action){
      if(!success(farm.tendRack(g.rev,action,zone,choice)))return;
      if(action==='wing')scene.rebuild();
      render();toast(action==='wing'?'花房两翼开放了':action==='pick'?'鲜花已放入花篮':'空盆已补种');
    }
    on('pickAll',()=>go('pick'));on('fillAll',()=>go('fill'));
    if(size===6)on('wing',()=>{
      modal('花房 · 双侧花廊','<canvas id="wingArt"></canvas><p>保留原有 6 盆，开放三个种植区。现有 '+s.coins+' 金币。</p>'+
        '<div class="actions">'+act('wingBack','返回','sub')+act('buyWing','确认 · 50 金币')+'</div>');
      scene.portrait($('wingArt'),'glass',3);
      on('wingBack',()=>batches());on('buyWing',()=>go('wing'));
    });
  }
  function harvest(){
    const s=farm.state,g=farm.garden(s),at=Date.now(),plan=farm.cutPlan(s,at);
    if(!plan.total)return toast('还没有成熟的花');
    modal('收花与连种','<div class="ingredients">'+plan.picked.map((n,k)=>n?flower(k)+farm.blooms[k].name+' × '+n:'').join('')+'</div>'+
      '<p>收 '+plan.total+' 盆，按原花种可补 '+plan.filled+' 盆'+(plan.total>plan.filled?'<br>按花盆顺序补种，余额不足，留空 '+(plan.total-plan.filled)+' 盆':'')+'<br>用赠种 '+(g.gifts-plan.gifts)+' 次 · 花费 '+(s.coins-plan.coins)+' 金币 · 余 '+plan.coins+'</p>'+
      '<div class="actions">'+act('cancelCut','取消','sub')+act('cutOnly','只收花','sub')+act('repeatCut','收花并补种')+'</div>');
    $('repeatCut').disabled=!plan.filled;
    on('cancelCut',render);
    for(const key of ['cutOnly','repeatCut'])on(key,()=>{
      if(success(farm.gardening(g.rev,'cut',at,key==='repeatCut')))orders(false);
    });
  }
  function deliver(i,n,atShop){
    const s=farm.state,g=farm.garden(s),b=farm.bouquets[i],coins=b.reward*n,gems=farm.gemGain(s,n);
    modal('确认送到花摊','<strong>'+b.name+' × '+n+' 束</strong><p>金币 +'+coins+'　钻石 +'+gems+(n>1&&!farm.jobs(s)?'<br>首束 30 钻，其余每束 5 钻':'')+'</p>'+
      '<div class="actions">'+act('cancelSend','取消','sub')+act('confirmSend','确认交付')+'</div>');
    on('cancelSend',()=>orders(atShop));
    on('confirmSend',()=>{
      if(!success(farm.gardening(g.rev,'deliver',i,n)))return;
      if(!atShop)market.travel('market');
      orders(true);toast('交付 '+n+' 束 · 金币 +'+coins+' · 钻石 +'+gems);
    });
  }
  function render(){
    const s=farm.state,g=farm.garden(s);
    const seeds=farm.blooms.map((b,k)=>'<button aria-pressed="'+(seed===k)+'" id="bloom-'+k+'">'+flower(k)+
      '<span>'+b.name+' · 存'+g.stems[k]+'<small>'+b.seconds+'秒 · '+(g.gifts?'赠种':b.price+'金币')+'</small></span></button>').join('');
    const shelf=g.pots.map((p,i)=>'<button id="pot-'+i+'">'+(p?'':'<b>＋</b><span>种'+farm.blooms[seed].name+'</span>')+'</button>').join('');
    modal('玻璃花房 · '+(g.pots.length===3?'初级':g.pots.length===6?'双层花架':'双侧花廊'),
      '<div class="glassView"><div class="glassSeeds">'+seeds+'</div><div class="glassRack">'+shelf+'</div></div>'+
      '<div class="glassTools"><span>'+s.coins+' 金币 · '+(g.gifts?'赠种余 '+g.gifts+' 次':g.pots.every(Boolean)?'花盆已满':'选花种，点空盆')+'</span>'+
      act('quickCut','收花连种')+act('batchGarden',g.pots.length===6?'批量与扩建':'批量种收','sub')+act('tieFlowers','扎花与订单')+(g.pots.length===3?act('addRack','加花架','sub'):'')+act('leaveGlass','回小院','sub')+'</div>');
    $('panel').classList.add('wide','greenhouse');
    prepButton(()=>materials(false));on('quickCut',harvest);on('batchGarden',()=>batches());
    second=-1;tick();on('leaveGlass',close);
    farm.blooms.forEach((_,k)=>on('bloom-'+k,()=>{seed=k;render()}));
    g.pots.forEach((p,i)=>on('pot-'+i,()=>{
      if(!p&&g.gifts===0&&farm.state.coins<farm.blooms[seed].price)return toast('金币不足，回院种免费麦出售，或交花赚金币');
      if(!p)return use(g,'已种下'+farm.blooms[seed].name,'sow',i,seed);
      if(farm.ripens(p)>Date.now())return toast('还要 '+Math.ceil((farm.ripens(p)-Date.now())/1000)+' 秒，离开后也会生长');
      use(g,farm.blooms[p.kind].name+' +1 · 已放入花篮','pick',i);
    }));
    on('tieFlowers',()=>orders(false));
    if($('addRack'))on('addRack',()=>{
      if(!farm.made(g))return toast('先点「扎花与订单」做出第一束花');
      modal('添置花架','<strong>3 盆 → 6 盆</strong><p>原来的花继续生长。需要 20 金币，现有 '+s.coins+'。</p>'+
        '<div class="actions">'+act('backRack','返回','sub')+act('buyRack','确认升级')+'</div>');
      on('backRack',render);on('buyRack',()=>use(g,'双层花架已装好','rack'));
    });
  }
  function ledger(atShop){
    const s=farm.state,n=farm.jobs(s);
    modal('小满的花饰委托','<strong>钻石余额　💎 '+farm.diamonds(s)+'</strong>'+
      '<p>在花摊交任意花束，金币和钻石一起入账。<br>首次送花 +30 钻，之后每束 +5 钻。</p>'+
      '<div class="gemBill">'+(n?'首次花饰　+30':'等待第一束花')+(n>1?'<br>日常委托 × '+(n-1)+'　+'+(n-1)*5:'')+farm.wallet(s).purchases.map(k=>'<br>'+farm.suits[k]+'　−'+farm.prices[k]).join('')+'</div>'+
      act('billBack','回到订单'));
    on('billBack',()=>orders(atShop));
  }
  function materials(atShop){
    const g=farm.garden(farm.state);
    const rows=farm.bouquets.map((b,i)=>{
      const needed=b.recipe.map((n,k)=>n?flower(k)+farm.blooms[k].name+' '+g.stems[k]+'/'+n:'').join('');
      const short=b.recipe.findIndex((n,k)=>n>g.stems[k]);
      return '<div class="bouquetCard"><strong>'+b.name+' · 可扎 '+farm.bundleLimit(g,i)+' 束</strong>'+
        '<div class="ingredients">'+needed+'</div>'+act('grow-'+i,short<0?'去扎花':'补'+farm.blooms[short].name,'sub')+'</div>';
    });
    const conflict=g.stems[0]===3&&g.stems[1]&&g.stems[2];
    modal('花摊备料 · 现有 / 每束所需','<div class="bouquetList">'+rows.join('')+'</div>'+
      '<p class="note">'+(conflict?'两种花束共用波斯菊，同时各扎一束还差 1 枝。':'两种花束共用波斯菊，最多可扎数不能相加。')+
      '<br>花房的鲜花和田里收获的波斯菊分开存放。</p>'+act('flowerReturn','回订单','sub'));
    $('panel').classList.add('wide','greenhouse');
    on('flowerReturn',()=>orders(atShop));
    farm.bouquets.forEach((b,i)=>on('grow-'+i,()=>{
      remember(()=>orders(atShop),atShop?'花摊订单':'扎花台');
      if(atShop)market.travel('');
      const short=b.recipe.findIndex((n,k)=>n>g.stems[k]);
      if(short<0)return orders(false);
      seed=short;render();toast('选好'+farm.blooms[short].name+'了，点空盆种植');
    }));
  }
  function orders(atShop){
    const s=farm.state,g=farm.garden(s);
    const a=farm.square(s);
    const cards=farm.bouquets.map((b,i)=>{
      const need=b.recipe.map((n,k)=>n?flower(k)+farm.blooms[k].name+(n>g.stems[k]?' 缺'+(n-g.stems[k])+'枝':' '+g.stems[k]+'/'+n):'').filter(Boolean);
      const short=b.recipe.findIndex((n,k)=>n>g.stems[k]);
      const label=atShop?(g.wraps[i]?'交付 +'+b.reward+' 金币':'去花房'):short<0?'扎一束':'去种'+farm.blooms[short].name;
      const max=farm.bundleLimit(g,i);
      const more=(!atShop&&max>1?act('wrapAll-'+i,'全扎 '+max+' 束'):'')+
        (g.wraps[i]&&(!atShop||g.wraps[i]>1)?act('sendAll-'+i,'送 '+g.wraps[i]+' 束'):'');
      return '<div class="bouquetCard"><strong>'+b.name+' · 已扎 '+g.wraps[i]+' 束</strong><div class="ingredients">'+need.join('')+
        '</div><div class="bouquetOps">'+more+act('bundle-'+i,label,more||atShop&&!g.wraps[i]||!atShop&&short>=0?'sub':'primary')+'</div></div>';
    });
    if(a.pin)cards.reverse();
    modal(atShop?'花摊 · 常驻订单':'花房 · 扎花台',
      '<div class="bouquetList">'+cards.join('')+'</div><p class="note">'+(g.delivered>=3?'花廊 · '+farm.bouquets[a.last].name:'库存 / 所需')+'　｜　累计交付 '+g.delivered+' 束<br>晨光小束 14 金币 · 晴湾花礼 28 金币 · 另奖 '+(farm.jobs(s)?5:30)+' 钻</p>'+
      '<div class="actions">'+act('pinBundle','置顶'+farm.bouquets[1-a.pin].name,'sub')+act('gemBill','💎 '+farm.diamonds(s)+' · 明细','sub')+act('flowersBack',atShop?'回花摊':'回花架','sub')+
      (!atShop?act('sendFlowers','去花摊交花'):'')+'</div>');
    $('panel').classList.add('wide','greenhouse');
    prepButton(()=>materials(atShop));on('gemBill',()=>ledger(atShop));
    on('flowersBack',atShop?()=>market.destination('stall'):render);
    if(!atShop)on('sendFlowers',()=>{market.travel('market');orders(true)});
    on('pinBundle',()=>{if(success(farm.setSquare('pin',1-a.pin)))orders(atShop)});
    farm.bouquets.forEach((b,i)=>{
      if($('wrapAll-'+i))on('wrapAll-'+i,()=>{
        const n=farm.bundleLimit(g,i);
        if(success(farm.gardening(g.rev,'wrap',i,n)))orders(false);
      });
      if($('sendAll-'+i))on('sendAll-'+i,()=>deliver(i,g.wraps[i],atShop));
    });
    farm.bouquets.forEach((b,i)=>on('bundle-'+i,()=>{
      if(atShop&&!g.wraps[i]){
        remember(()=>orders(true),'花摊订单');
        market.travel('');scene.focus(s.layout.sites.glass,1.08);return orders(false);
      }
      const k=b.recipe.findIndex((n,j)=>n>g.stems[j]);
      if(!atShop&&k>=0){seed=k;render();return toast('已选'+farm.blooms[k].name+'，点空盆种植');}
      if(!success(farm.gardening(g.rev,atShop?'deliver':'wrap',i)))return;
      orders(atShop);toast(atShop?'交花成功 · 金币 +'+b.reward+' · 钻石 +'+(farm.jobs(s)?5:30):!farm.made(g)?'第一束花完成 · 可添花架':'已扎好'+b.name);
      const button=$('bundle-'+i);button.disabled=true;setTimeout(()=>button.disabled=false,450);
    }));
  }
  return {open,tick,orders};
};

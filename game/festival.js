'use strict';
// 衣橱只在确认时换装。丰收节按场次和街坊交单，所有弹窗均可关掉继续经营。
window.SunbayFestival=({remember,scene,farm,art,act,on,modal,close,toast,success,select,workshop,market,refresh})=>{
  const $=id=>document.getElementById(id);
  const {suits,feast,bonus}=farm;
  const row=actions=>'<div class="actions">'+actions+'</div>';
  const group={farmer:'work',daily:'day',sport:'day',knit:'day',petal:'work',breeze:'day',gala:'party',
    morning:'day',sage:'work',baking:'work',rain:'day',weekend:'day',star:'party'};
  const unlock={morning:'完成首单',baking:'完成三份街坊早餐',weekend:'首次接待旅客'};
  function fitting(selected,back,label,tasks=false){
      const {hero}=farm.state,current=farm.outfit(farm.state);
      const views=tasks?[[4,'播种'],[5,'浇水'],[6,'采收'],[7,'提篮']]:
        [[8,'正面'],[11,'侧面'],[16,'背面'],[0,'斜俯视']];
      modal('穿搭对照','<div class="rack pairing">'+[current,selected].map((k,i)=>
        '<div><canvas id="pair-'+i+'"></canvas><strong>'+(i?'试穿':'当前')+' · '+suits[k]+'</strong></div>').join('')+'</div>'+row(views.map(([f,label])=>act('view-'+f,label,'sub')).join('')+act('togglePose',tasks?'看转身':'试动作','sub')+act('backRack',label)));
      $('panel').classList.add('wide');
      function turn(frame){
        for(const [f] of views)$('view-'+f).setAttribute('aria-pressed',String(f===frame));
        [current,selected].forEach((k,i)=>TownOutfits.pose($('pair-'+i),hero,k,frame));
      }
      for(const [f] of views)on('view-'+f,()=>turn(f));
      turn(tasks?4:0);
      on('togglePose',()=>fitting(selected,back,label,!tasks));
      on('backRack',back);
  }
  function closet(selected=farm.outfit(farm.state),tab='all'){
    const s=farm.state,{hero}=s,current=farm.outfit(s),stars=s.favorites||[];
    const keys=Object.keys(suits).filter(k=>farm.closet(s,k)&&(tab==='all'||(tab==='liked'?stars.includes(k):group[k]===tab)));
    if(!keys.includes(selected))selected=keys[0];
    const same=current===selected,pinned=stars.includes(selected);
    const tabs=Object.entries({all:'全部',day:'日常',work:'工作',party:'节庆',liked:'★ 收藏'}).map(([k,label])=>
      act('group-'+k,label,k===tab?'gold':'sub')).join('');
    const cards=keys.map(k=>'<button id="try-'+k+'" aria-pressed="'+(selected===k)+'"><canvas></canvas><strong>'+
      (stars.includes(k)?'★':'')+suits[k]+'</strong>'+(k===current?'<span class="worn">穿着中</span>':k===selected?'<span class="worn preview">试穿</span>':'')+'</button>').join('');
    const hint=Object.keys(unlock).filter(k=>!farm.closet(s,k)).map(k=>suits[k]+' · '+unlock[k]).join('　');
    modal('衣橱 · 已拥有 '+Object.keys(suits).filter(k=>farm.closet(s,k)).length+'/13',
      '<div class="wardTabs">'+tabs+'</div><div class="rack outfits">'+(cards||'<p class="note">'+
        (tab==='liked'?'选中衣服后，点收藏留在这里。':'暂无节庆装，可到小满店试穿。')+'</p>')+'</div>'+
      (hint&&tab==='all'?'<small class="unlockHint">'+hint+'</small>':'')+
      row((s.town.bridge?act('toTailor','服装店','sub'):'')+(selected?act('favorite',pinned?'取消收藏':'☆ 收藏','sub')+act('compare','对照','sub'):'')+
        act('keepSuit',same?'返回':'保留原装','sub')+(selected?act('wear',same?'穿着中':'穿上') :'')));
    $('panel').classList.add('closet','organized');
    for(const id of ['all','day','work','party','liked'])on('group-'+id,()=>closet(selected,id));
    for(const k of keys){
      TownOutfits.show($('try-'+k).querySelector('canvas'),hero,k);
      on('try-'+k,()=>closet(k,tab));
    }
    if($('toTailor'))on('toTailor',()=>tailor());
    on('keepSuit',close);
    if(!selected)return;
    on('favorite',()=>{if(success(farm.favorite(selected,pinned)))closet(selected,tab)});
    on('compare',()=>fitting(selected,()=>closet(selected,tab),'回衣橱'));
    $('wear').disabled=same;
    on('wear',()=>{
      if(!success(farm.wear(selected)))return;
      close();toast('换好啦 · '+suits[selected],1200);
    });
  }
  const time=(s,now=Date.now())=>{
    const seconds=Math.max(0,Math.ceil((farm.festival(s).start+farm.festivalTime-now)/1000));
    return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');
  };
  function sheet(title,body,phase){
    modal(title,body);
    $('panel').classList.add('feast');
    $('content').firstElementChild.dataset.phase=phase;
  }
  function cheer(label){
    const banner=$('content').querySelector('.banner');
    if(!banner)return;
    const receipt=document.createElement('b');
    receipt.className='festivalReceipt';receipt.textContent=label;
    banner.querySelector('.festivalReceipt')?.remove();
    banner.append(receipt);
    setTimeout(()=>receipt.remove(),2200);
  }
  function flowerBoard(){
    const s=farm.state,g=farm.garden(s),a=s.flowerFair,phase=farm.fairPhase(a);
    const open=phase==='open',ready=g.stage===2,prize=phase==='prize';
    const status={invite:'三枝鲜花，点亮广场',closed:'已散集，可重新参加',prize:'花开满摊，奖励已留好',done:'纪念花篮已摆在信箱左侧',
      open:'第 '+a?.round+' 轮 · 已交 '+a?.given+'/3 · 剩余 <b id="flowerClock"></b>'};
    const choices=farm.blooms.map(({name},i)=>act('give-'+i,name+' × '+(g.stems?.[i]||0),g.stems?.[i]?'primary':'sub')).join('');
    modal('晴湾花集 · 纪念花篮 '+(a?.won||0)+' 个',
      '<div class="banner" id="fairBanner"><canvas width="400" height="180"></canvas><span>'+status[phase]+'</span></div>'+
      '<p class="note">'+(!ready?'先去集市找花摊，领取图纸并建好玻璃花房。':
      open?'点一次交一枝花房鲜花，可混搭。散集时已交的花不退回。':
      prize?'集齐三枝！领取纪念花篮和 15 金币。':'每轮 5 分钟，交任意三枝花房鲜花，得花篮和 15 金币。')+'</p>'+
      (open?row(choices):'')+row(act('leaveFair','返回','sub')+(open||!ready?'':act('nextFair',prize?'领取奖励':a?'再开一轮':'开启花集'))));
    $('panel').classList.add('wide');
    $('fairBanner').dataset.phase=phase;
    window.flowerBasket($('fairBanner').firstChild.getContext('2d'),200,162,a?.given||0,1.32);
    function doFair(cmd,k){
      if(success(farm.flowers(a?.rev??0,cmd,k))){
        flowerBoard();
        if(cmd==='claim')cheer('花篮 +1 · 金币 +15');
        if(cmd==='give')cheer('已交 '+farm.state.flowerFair.given+' / 3');
      }
    }
    on('leaveFair',board);
    if(open)farm.blooms.forEach((_,i)=>on('give-'+i,()=>doFair('give',i)));
    else if(ready)on('nextFair',()=>doFair(prize?'claim':'open'));
    flowerTick(Date.now());
  }
  function flowerTick(now){
    const b=$('fairBanner');if(!b||b.dataset.phase!=='open')return;
    const a=farm.state.flowerFair;
    if(farm.fairPhase(a,now)!=='open')return flowerBoard();
    $('flowerClock').textContent=Math.ceil((a.start+farm.flowerTime-now)/1000)+' 秒';
  }
  function board(){
    const s=farm.state,a=farm.festival(s),phase=farm.festivalPhase(s);
    const open=phase==='open',done=phase==='done',invite=phase==='invite';
    const earned=feast.reduce((sum,o)=>sum+(a.served.includes(o.person)?o.pay:0),done?bonus:0);
    const tag=invite?'河畔长桌 · 三位街坊邀你一起开席':open?'第 '+a.round+' 场　剩余 <b class="clock">'+time(s)+'</b>':
      (done?'长桌开席！全席奖 +'+bonus+' 已到账':'本场已散席')+'　合计 +'+earned+' 金币';
    const cards=feast.map(o=>{
      const {person,item,qty,pay,task}=o,stock=s.inventory[item],served=a.served.includes(person);
      const ready=stock>=qty;
      return '<button id="feast-'+person+'" class="'+(served?'served':'')+'">'+art(person)+
        '<strong>'+farm.residents[person].name+' · '+task+'</strong><span>'+art(item)+farm.goods[item].name+
        ' '+(served?'× '+qty:stock+' / '+qty)+'</span><b class="'+(!served&&open&&ready?'packedUp':'')+'">'+
        (served?'✓ 已交':open?(ready?'去交货':'去备料'):'看订单')+' · +'+pay+' 金币</b></button>';
    }).join('');
    const subtitle=open?'每单好感 +1，交齐再得 '+bonus+' 金币':invite?'开场后限时 5 分钟，离线也计时':
      '已交 '+a.served.length+' / 3 单 · 奖励已保留';
    const note=open?'不占换单次数，交货时才扣材料。':invite?'每单好感 +1，交齐再得 '+bonus+' 金币。':'普通订单照常，可以重新备料开席。';
    sheet('晴湾丰收节','<div class="banner">'+(s.town.bridge?act('flowerFair','花集 ›','cream'):'')+'<span>'+tag+'</span></div><div class="feastList">'+cards+'</div>'+
      '<div class="hem"><span>'+subtitle+'<small>'+note+'</small></span>'+
      row(open?act('endFeast','提前散席','sub')+act('laterFeast','继续备料'):
        act('laterFeast',invite?'稍后再来':'返回日常','sub')+act('startFeast',invite?'参加丰收节':'再办一场'))+'</div>',phase);
    if(s.town.bridge)on('flowerFair',flowerBoard);
    on('laterFeast',close);
    if(open)on('endFeast',()=>{
      sheet('提前散席？','<p>已交 '+a.served.length+' / 3 单，金币与好感会保留。<br>剩余订单将结束，下场从头开始。</p>'+
        row(act('stayFeast','继续参加','sub')+act('finishFeast','确认散席')),phase);
      on('stayFeast',board);
      on('finishFeast',()=>{success(farm.gather('end',a.round));});
    });
    else on('startFeast',()=>{success(farm.gather('start',a.round));});
    for(const o of feast)on('feast-'+o.person,()=>request(o));
    refresh(board);
  }
  function prepare(item){
    if(scene.inside())market.destination('return');
    if(item==='flour')return workshop('mill',feast.find(o=>o.item===item));
    close();select(item);scene.reset();
    toast('备好'+farm.goods[item].name+'，点「丰收节」交货');
  }
  function request(o){
    const s=farm.state,a=farm.festival(s),phase=farm.festivalPhase(s);
    const {person,item,qty,pay,task,reply}=o,name=farm.goods[item].name;
    const sent=a.served.includes(person),stock=s.inventory[item],enough=stock>=qty;
    const open=phase==='open',last=a.served.length===feast.length-1;
    const reserved=s.order?.items[item]||0,risk=enough&&stock-qty<reserved;
    const need={items:{[item]:qty}};
    const eta=farm.estimate(need);
    const pending=item==='flour'&&s.workshops.mill.find(j=>j.item===item);
    const action=item==='flour'?(pending?'查看磨坊':s.inventory.wheat<2?'去种小麦':'去磨粉'):
      s.plots.some(p=>p?.crop===item)?'回田查看':'去种'+name;
    const millingRisk=item==='flour' && !pending && stock<qty && s.inventory.wheat>=2 && s.inventory.wheat-2<s.order.items.wheat;
    const prompt=sent?'“'+reply+'”':!open?'开场后交货，顺序随你。':
      !enough?'还差 '+(qty-stock)+' 份'+name+' · <span id="feastETA"></span>'+
      (millingRisk?'<br><span class="warn">磨粉会用到普通订单的小麦。</span>':''):
      risk?'会用到'+s.order.client+'订单的备货，送出后还缺 '+(reserved-stock+qty)+' 份'+name+'。':'材料已备齐，送去河边吧！';
    const button=sent||!open?'':act('sendFeast',!enough?action:risk?'仍然交货':'确认交货');
    sheet(farm.residents[person].name+' · '+task,'<div class="conversation">'+art(person)+'<div><strong>'+
      (sent?'已收到 '+name+' × '+qty:'需要'+name+' × '+qty+'　现有 '+stock)+'</strong><p class="'+(open&&!sent&&risk?'warn':'')+'">'+prompt+
      '</p><small>'+(open?'剩余 <b class="clock">'+time(s)+'</b>':'丰收节专单')+' · 不替换街坊订单</small></div></div>'+
      '<div class="feastBill">'+art(item)+(sent?'已结算':'交货得')+' '+pay+' 金币　好感 +1'+(open&&last&&!sent?'　全席奖 +'+bonus:'')+'</div>'+
      row(act('backFeast',open&&!sent&&risk?'留给订单':'‹ 丰收节','sub')+button),phase);
    if($('feastETA')){
      const el=$('feastETA');
      el.dataset.item=item;
      el.dataset.qty=qty;
      forecast(el,eta);
    }
    on('backFeast',board);
    if(button)on('sendFeast',()=>{
      if(!enough)remember(()=>request(o),'丰收节');
      if(!enough)return prepare(item==='flour'&&!pending&&s.inventory.wheat<2?'wheat':item);
      if(!success(farm.gather(person,a.round)))return;
      if(!last)board();
      else{
        // 防止连点最后一单时误触再办一场。
        const again=$('startFeast');
        again.disabled=true;setTimeout(()=>again.disabled=false,500);
      }
      cheer(last?'全席完成 · 奖励已入账':'已上桌 · '+farm.state.festival.served.length+' / '+feast.length);
      toast(reply+'　金币 +'+(pay+(last?bonus:0))+'　好感 +1',1900);
    });
    refresh(()=>request(o));
  }
  function forecast(el,eta){
    const label=eta.status+(eta.seconds?'，约 '+eta.seconds+' 秒':'');
    if(label!==el.textContent)el.textContent=label;
  }
  function tick(now){
    flowerTick(now);
    const s=farm.state,button=$('festival'),phase=farm.festivalPhase(s,now);
    button.hidden=!s.workshops.mill;
    if(button.hidden)return;
    const open=phase==='open';
    button.classList.toggle('active',open);
    const label='丰收节'+(open?'<small>'+farm.festival(s).served.length+'/3 · '+time(s,now)+'</small>':'');
    if(button.lastElementChild.innerHTML!==label)button.lastElementChild.innerHTML=label;
    if(!$('panel').classList.contains('feast')||!$('content').firstElementChild)return;
    if($('content').firstElementChild.dataset.phase!==phase)return board();
    const eta=$('feastETA');
    if(eta)forecast(eta,farm.estimate({items:{[eta.dataset.item]:Number(eta.dataset.qty)}},now));
    if(open)for(const el of $('content').querySelectorAll('.clock'))el.textContent=time(s,now);
  }
  on('wardrobe',()=>closet());
  on('festival',board);
  function tailor(k=farm.square(farm.state).wish||'petal',confirm=false){
    const s=farm.state,have=farm.closet(s,k),balance=farm.diamonds(s),price=farm.prices[k],short=price-balance;
    const a=farm.square(s),n=farm.collection(s);
    const wish=a.wish===k,display=a.display===k;
    const option=confirm?'':!have?act('wish',wish?'取消心愿':'♡ 心愿','sub'):
      n>=3?act('display',display?'撤下展示':'展示此款','sub'):'';
    const cards=Object.keys(farm.prices).map(id=>'<button id="fit-'+id+'" aria-pressed="'+(k===id)+'"><canvas></canvas><strong>'+(a.wish===id?'♡ ':a.display===id?'★ ':'')+suits[id]+'</strong><small>'+
      (farm.outfit(s)===id?'穿着中':farm.closet(s,id)?'已拥有':(id===k?'试穿 · ':'')+farm.prices[id]+' 钻')+'</small></button>').join('');
    const advice=confirm?'购买'+suits[k]+'？余额 '+balance+' − '+price+' ＝ '+(balance-price)+' 钻。确认后收入衣橱。':
      have?(n>=3?'双窗店 · 可展示一套新装。':'穿过或收藏 3 套新装可开双窗店 · '+n+'/3，免费装也算。'):short>0?'还差 '+short+' 钻，再交 '+farm.bundlesNeeded(s,k)+' 束花就够了。'+(farm.jobs(s)?'每束 5 钻。':'首束 30 钻，以后每束 5 钻。'):'点衣服试穿，离店时保留原来的穿搭。';
    modal('小满的裁缝铺 · '+balance+' 钻','<div class="rack">'+cards+'</div><p class="note">'+advice+'</p>'+
      row(option+(confirm?'':act('shopFit','试动作','sub'))+act('leaveShop',confirm?'取消购买':'离开','sub')+act('buySuit',have?'去衣橱':short>0?'去接委托':confirm?'确认购买':'购买 · '+price+' 钻')));
    $('panel').classList.add('closet','boutique');
    for(const id of Object.keys(farm.prices)){
      TownOutfits.show($('fit-'+id).querySelector('canvas'),s.hero,id);
      if(confirm)$('fit-'+id).disabled=true;
      else on('fit-'+id,()=>tailor(id));
    }
    if(!confirm)on('shopFit',()=>fitting(k,()=>tailor(k),'回店里',true));
    if(confirm){
      const pay=$('buySuit');pay.disabled=true;setTimeout(()=>pay.disabled=false,400);
    }
    if(option)on(have?'display':'wish',()=>{
      if(success(farm.setSquare(have?'display':'wish',(have?display:wish)?'':k)))tailor(k);
    });
    on('leaveShop',confirm?()=>tailor(k):close);
    on('buySuit',()=>{
      if(have)return closet(k);
      if(short>0){
        market.travel('market');
        if(farm.garden(s).stage===2)return market.flowerOrders();
        market.destination('stall');return toast('领图建花房，扎花交给摊主');
      }
      if(!confirm)return tailor(k,true);
      if(farm.diamonds(farm.state)!==balance||farm.closet(farm.state,k)){
        tailor(k);return toast('余额或衣橱已变化，请重新核对');
      }
      if(!success(farm.purchase(k)))return;
      closet(k);toast(suits[k]+'已入衣橱 · 余 '+farm.diamonds(farm.state)+' 钻');
    });
  }
  return {tick,board,tailor};
};

// 摊位和信箱旁共用一只手编花篮，每次交花点亮一朵。
window.flowerBasket=(c,x,y,count,scale)=>{
  c.save();c.translate(x,y);c.scale(scale,scale);
  function oval(x,y,a,b,color,r=0){
    c.fillStyle=color;c.beginPath();c.ellipse(x,y,a,b,r,0,Math.PI*2);c.fill();
  }
  oval(0,0,74,13,'#7b422845');
  oval(0,-24,58,26,'#99451c');oval(0,-26,54,23,'#efa54a');
  for(let i=-3;i<=3;i++)oval(i*13,-23,4,15,'#c46a2b',i*.08);
  oval(0,-39,63,15,'#8a4418');oval(0,-41,62,13,'#ffd17a');
  for(let k=-4;k<=4;k++)oval(k*12,-53,11,23,k%2?'#549537':'#92bc47',k*.26);
  for(let i=0;i<count;i++){
    c.save();c.translate([-36,36,0][i],i===2?-86:-65);
    for(let j=0;j<6;j++){
      c.rotate(Math.PI/3);oval(0,14,10,13,'#a75535');oval(0,14,9,11,['#ff98a0','#fffce7','#ffcf3b'][i]);
    }
    oval(0,0,10,10,'#ec8627');oval(-2,-2,7,7,'#ffed7c');c.restore();
  }
  c.restore();
};

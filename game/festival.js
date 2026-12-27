'use strict';
// 衣橱只在确认时换装。丰收节按场次和街坊交单，所有弹窗均可关掉继续经营。
window.SunbayFestival=({scene,farm,art,act,on,modal,close,toast,success,select,workshop,market,refresh})=>{
  const $=id=>document.getElementById(id);
  const {suits,feast,bonus}=farm;
  const clothes={
    boy:['牛仔背带裤 · 胡萝卜胸袋','橄榄绿衬衫 · 金黄领巾','双杠红夹克 · 跑鞋','木扣绞花衫 · 苔绿围巾'],
    girl:['背带裙 · 雏菊草帽','蓝格棉裙 · 蝴蝶结发带','网球裙 · 透气遮阳帽','绞花毛衣 · 绒球帽']
  };
  const row=actions=>'<div class="actions">'+actions+'</div>';
  function closet(selected=farm.outfit(farm.state)){
    const {hero}=farm.state,current=farm.outfit(farm.state);
    const keys=Object.keys(suits).filter(k=>farm.closet(farm.state,k)),picked=keys.indexOf(selected),same=selected===current;
    modal('我的衣橱','<div class="rack">'+keys.map(k=>
      '<button id="try-'+k+'" aria-pressed="'+(selected===k)+'"><canvas></canvas><strong>'+suits[k]+
      '</strong>'+(k===current?'<span class="worn">穿着中</span>':'')+'</button>').join('')+'</div>'+
      '<div class="hem"><span>'+(farm.prices[selected]?'小满裁缝铺 · '+suits[selected]:clothes[hero][picked])+'<small>已拥有的衣服可以随时更换</small></span>'+
      row((farm.state.town.bridge?act('toTailor','服装店','sub'):'')+act('keepSuit','取消','sub')+act('wear',same?'穿着中':'穿上'+suits[selected]))+'</div>');
    $('panel').classList.add('closet');
    for(const k of keys){
      TownOutfits.show($('try-'+k).querySelector('canvas'),hero,k);
      on('try-'+k,()=>closet(k));
    }
    if($('toTailor'))on('toTailor',()=>tailor());
    $('wear').disabled=same;
    on('keepSuit',close);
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
    sheet('晴湾丰收节','<div class="banner"><span>'+tag+'</span></div><div class="feastList">'+cards+'</div>'+
      '<div class="hem"><span>'+subtitle+'<small>'+note+'</small></span>'+
      row(open?act('endFeast','提前散席','sub')+act('laterFeast','继续备料'):
        act('laterFeast',invite?'稍后再来':'返回日常','sub')+act('startFeast',invite?'参加丰收节':'再办一场'))+'</div>',phase);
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
      if(!enough)return prepare(item==='flour'&&!pending&&s.inventory.wheat<2?'wheat':item);
      if(!success(farm.gather(person,a.round)))return;
      if(!last)board();
      else{
        // 防止连点最后一单时误触再办一场。
        const again=$('startFeast');
        again.disabled=true;setTimeout(()=>again.disabled=false,500);
      }
      toast(reply+'　+'+pay+' 金币　好感 +1',1900);
    });
    refresh(()=>request(o));
  }
  function forecast(el,eta){
    const label=eta.status+(eta.seconds?'，约 '+eta.seconds+' 秒':'');
    if(label!==el.textContent)el.textContent=label;
  }
  function tick(now){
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
  function tailor(k='petal',confirm=false){
    const s=farm.state,have=farm.closet(s,k),balance=farm.diamonds(s),price=farm.prices[k],short=price-balance;
    const cards=Object.keys(farm.prices).map(id=>'<button id="fit-'+id+'" aria-pressed="'+(k===id)+'"><canvas></canvas><strong>'+suits[id]+'</strong><small>'+
      (farm.closet(s,id)?'已入衣橱':'💎 '+farm.prices[id])+'</small></button>').join('');
    const advice=confirm?'花 '+price+' 钻购买'+suits[k]+'？购买后余 '+(balance-price)+' 钻。':
      have?'已经收进衣橱啦。':short>0?'还差 '+short+' 钻。去花摊交花，首单 30 钻，以后每单 5 钻。':'点衣服试穿，离店时保留原来的穿搭。';
    modal('小满的裁缝铺 · 💎 '+balance,'<div class="rack">'+cards+'</div><p class="note">'+advice+'</p>'+
      row(act('leaveShop',confirm?'取消购买':'离开','sub')+act('buySuit',have?'去衣橱':short>0?'去接委托':confirm?'确认购买':'购买 · '+price+' 钻')));
    $('panel').classList.add('closet','boutique');
    for(const id of Object.keys(farm.prices)){
      TownOutfits.show($('fit-'+id).querySelector('canvas'),s.hero,id);
      on('fit-'+id,()=>tailor(id));
    }
    if(confirm){
      const pay=$('buySuit');pay.disabled=true;setTimeout(()=>pay.disabled=false,400);
    }
    on('leaveShop',confirm?()=>tailor(k):close);
    on('buySuit',()=>{
      if(have)return closet(k);
      if(short>0){
        market.travel('market');
        if(farm.garden(s).stage===2)return market.flowerOrders();
        market.destination('stall');return toast('领图建花房，扎花交给摊主');
      }
      if(!confirm)return tailor(k,true);
      if(!success(farm.purchase(k)))return;
      closet(k);toast(suits[k]+'已入衣橱');
    });
  }
  return {tick,board,tailor};
};

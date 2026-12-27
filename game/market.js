'use strict';
// 从旧桥、摊位和公共建筑进入。仅在确认时提交，跨场景和重看花车均不发奖。
window.SunbayMarket=({claims,remember,prepButton,supplyList,openTailor,neighbor,flowerOrders,scene,farm,art,act,on,modal,close,toast,success,select,update,workshop,expand,order,refresh})=>{
  const byId=id=>document.getElementById(id);
  const {fair}=farm;
  const street=StationStreet({claims,remember,prepButton,supplyList,scene,farm,art,act,on,modal,close,toast,success,travel,refresh,shop,pool,residents,workshop});
  function hud(){
    const market=scene.inside(),parade=scene.crossing();
    byId('hud').classList.toggle('away',market||parade);
    byId('hud').classList.toggle('crossing',parade);
    byId('returnYard').hidden=byId('street').hidden=!market;
    byId('replayCart').hidden=!market||scene.abroad();
    byId('streetBook').hidden=!scene.abroad();
    byId('focus').setAttribute('aria-label',market?'地图复位':'回到农田');
    byId('street').textContent=scene.abroad()?'‹ 花桥集市':'站前街 ›';
    byId('skipCart').hidden=!parade;
    const s=farm.state;
    if(!s)return;
    byId('seed-cosmos').hidden=!s.town.bridge;
    byId('tray').classList.toggle('flowers',s.town.bridge);
    const qty=farm.packets(s);
    byId('packets').textContent=qty?qty+' 包':'去买';
    byId('seed-cosmos').setAttribute('aria-label',qty?'波斯菊，剩 '+qty+' 包':'去花摊买波斯菊花种');
  }
  function hint(s){
    if(scene.crossing())return '花桥通了！跟着摊主去赶集';
    const {town,inventory}=s;
    if(scene.abroad())return street.hint(s);
    if(scene.inside()){
      if(!farm.garden(s).stage)return '点红棚花摊，免费领花房图纸';
      if(!town.bought)return '点红棚花摊，买包波斯菊种子';
      if(!town.vendor)return inventory.cosmos?'带花去蓝门小楼，迎接摊主':farm.packets(s)?'花种在手，回小院种花吧':'蓝门小楼入住需要一束波斯菊';
      if(!town.fountain)return '点广场中央，帮摊主修好喷泉';
      if(!town.baker)return '带一份面粉去小楼，邀请面点师';
      return farm.street(s).stage>=5?'站前街轻轨通车，跨镇每单多赚 6 金币':'点下方站前街，建设河畔轻轨';
    }
    if(!town.bridge)return inventory.pancake?'点右上旧桥，给修桥队送午餐':'';
    if(farm.garden(s).stage===1)return '图纸到手，点小院木牌建玻璃花房';
    if(!town.bought)return '点花桥去集市，带包花种回家';
    if(!town.vendor && inventory.cosmos)return '带花过桥，邀请摊主入住';
    if(!town.vendor && farm.packets(s))return '选波斯菊，点空田种下花种';
    if(!town.vendor){
      const flowers=s.plots.filter(t=>t?.crop==='cosmos');
      if(flowers.length)return '波斯菊还需 '+Math.ceil(Math.min(...flowers.map(t=>farm.remaining(t)))/1000)+' 秒 · 收花迎接摊主';
      return '点波斯菊补种，带花过桥迎接摊主';
    }
    if(town.vendor&&!town.fountain)return '去集市修喷泉，花种就能半价买';
    if(town.fountain&&!town.baker)return '准备一份面粉，邀请面点师入住';
    return farm.street(s).stage<6?'过花桥去站前街，建设生态小镇':'';
  }
  function travel(mode){
    if(!mode&&scene.inside()&&!farm.district(farm.state,'bridge'))success(farm.setSquare('back',true));
    close();scene.travel(mode);hud();
    if(!mode && farm.packets(farm.state))select('cosmos');
    update();
  }
  function panel(title,image,body,buttons){
    modal(title,'<div class="quayStory">'+art(image)+'<div>'+body+'</div></div><div class="actions">'+buttons+'</div>');
    byId('panel').classList.add('wide','fairPanel');
  }
  function lunch(){
    const s=farm.state,qty=s.inventory.pancake;
    const missing=Object.keys(farm.stations).find(k=>!s.workshops[k]);
    const ready=s.unlocks.orders&&!missing&&s.baked&&qty;
    const job=!qty&&s.workshops.stove?.[0];
    const help=!s.completed?'看木匠首单':!s.unlocks.orders?'去扩田':missing?'去建'+farm.stations[missing].name:'去烙饼';
    const guide=!s.completed?'先交 '+s.order.items.wheat+' 份小麦，再扩田建工坊。':
      !s.unlocks.orders?'首次扩田，就能造水磨坊。':
      missing?'依次建好水磨坊、鸡舍、灶台，亲手烙饼。':
      job?'灶台正在焖香，做好就能交付。':ready?'只收一张饼，保留当前街坊订单。':'备好鸡蛋、面粉各 1 份，在灶台控火烙饼。';
    const action=ready?act('repair','交午餐，修桥'):job?
      '<button class="primary" disabled>焖香中 <span data-until="'+farm.finish(job)+'" data-duration="6000">'+
      Math.ceil(Math.max(0,farm.finish(job)-Date.now())/1000)+' 秒</span></button>':act('prepareMeal',help);
    const warn=s.order?.items.pancake && qty===1?'<p class="warn">这张饼也是订单备货，送出后要再烙一张。</p>':'';
    panel('修桥队的午餐','carpenter',
      '<strong>还差最后一段桥面！</strong><p>师傅们等着吃热饼。桥一通，红头巾阿姨就能推花车去对岸开张了。</p>'+
      '<div class="fairBill">'+art('pancake')+'鸡蛋饼 '+qty+' / 1　'+art('coin')+'谢礼 +'+fair.reward+'</div>'+warn+
      '<p class="note">'+guide+'</p>',act('later','稍后再来','sub')+action);
    on('later',close);
    if(ready)on('repair',()=>{
      if(!success(farm.repair()))return;
      SunbayComfort.play('build');travel('parade');
      toast('修桥队收下了热饼　+'+fair.reward+' 金币',1850,true);
    });
    else if(!job)on('prepareMeal',()=>!s.completed?order():s.unlocks.orders?workshop(missing||'stove'):expand());
    refresh(lunch);
  }
  function shop(){
    const s=farm.state,seeds=farm.packets(s);
    const offer=n=>act('pack'+n,n+' 包 '+art('coin')+farm.packetCost(s,n),n===2&&!s.town.bought?'primary':'sub');
    panel('花桥集市 · 花种摊',s.town.vendor?'flowershop':'stall',
      '<strong>波斯菊花种</strong><p>一包种一格，'+farm.crops.cosmos.seconds+' 秒开花。<br>一束迎摊主，一束接游客，还能赠礼。</p>'+
      '<div class="fairBill">'+art('cosmos')+'随身 '+seeds+' 包　'+art('coin')+'余额 '+s.coins+'</div>'+
      '<p class="note">'+(!s.town.bought?'开集礼 · 首次买两包省 2 金币':s.town.fountain?'喷泉已通水，花种半价。':'广场喷泉修好后，花种半价。')+'</p>',
      offer(1)+offer(2)+offer(3)+act('glassPlan',farm.garden(s).stage===2?'花束订单':farm.garden(s).stage?'回地基':'领花房图纸','sub')+act('takeHome','回院种花','sub'));
    for(const n of [1,2,3])on('pack'+n,()=>{
      if(!success(farm.buySeeds(s.town.bought,n)))return;
      shop();
      for(const id of ['pack1','pack2','pack3']){
        const el=byId(id);el.disabled=true;setTimeout(()=>el.disabled=false,450);
      }
      toast('波斯菊花种 +'+n+' 包',1200);
    });
    on('glassPlan',()=>{
      const g=farm.garden(s);
      if(g.stage===2)return flowerOrders();
      if(!g.stage && !success(farm.gardening(g.rev,'plan')))return;
      travel('');scene.rebuild();scene.focus(s.layout.sites.glass,1.08);
      toast('已定位花房地基 · 点木牌查看建造费用');
    });
    prepButton(()=>supplyList('shop'));
    on('takeHome',()=>travel(''));
  }
  function residents(){
    const s=farm.state,{vendor,baker,fountain}=s.town;
    const who=vendor?'baker':'vendor',item=vendor?'flour':'cosmos';
    const enabled=!vendor||fountain;
    const need=s.inventory[item];
    const planted=s.plots.some(t=>t?.crop==='cosmos');
    panel('蓝门小楼 · '+(Number(vendor)+Number(baker))+'/2 户',baker?'lodging':who,
      '<strong>'+(baker?'邻居到齐了！':vendor?'二楼 · 面点师':'一楼 · 花摊摊主')+'</strong>'+
      (baker?'<p>楼下，摊主在窗边晾花种。楼上飘来了刚出锅的饼香。</p>':
      '<p>'+(!vendor?'“我想把第一束波斯菊，摆在新家的窗台。”':!fountain?'“广场有了清水，我就能搬过来和面啦。”':'“带份面粉来吧，我烙一张热饼请你尝。”')+'</p>'+
      '<div class="fairBill">'+art(item)+farm.goods[item].name+' '+need+' / 1</div>'+
      '<p class="note">'+(!enabled?'先去广场修复喷泉。':vendor?'交 1 份面粉，收下 1 张乔迁饼。':'送 1 束花，解锁广场喷泉修复。')+'</p>'),
      act('leaveHouse','回广场','sub')+(baker?'':!enabled?act('toPool','去看喷泉'):need?act('invite','确认入住'):act('bring',vendor?'回院磨粉':planted?'回院收花':'回院种花')));
    if(vendor){
      const sky=farm.sky(),line=id=>farm.residents[id].name+' · '+SunbayDay.schedule[id][sky.phase][0];
      byId('panel').querySelector('.quayStory strong').textContent+=
        '　'+sky.period+' · '+line('vendor')+(baker?'，'+line('baker'):'')+
        '（'+Math.ceil((sky.next-Date.now())/1000)+' 秒后换班）';
      if(baker){
        byId('panel').querySelector('.actions').insertAdjacentHTML('beforeend',act('lounge','会客厅'));
        on('lounge',()=>{
          panel('蓝门小楼 · 会客厅','lodging','点街坊聊聊。完成邀约后，可在对话中回看故事。',
            act('houseBack','返回','sub')+act('host','找摊主')+act('cook','找面点师'));
          on('houseBack',residents);on('host',()=>neighbor('vendor'));on('cook',()=>neighbor('baker'));
        });
      }
    }
    on('leaveHouse',close);
    if(baker)return;
    if(!enabled)on('toPool',pool);
    else if(!need)on('bring',()=>travel(''));
    else on('invite',()=>{
      if(!success(farm.invite(who)))return;
      close();toast(vendor?'面点师入住了！鸡蛋饼 +1':'摊主搬来了！去广场修喷泉吧');
    });
  }
  function pool(){
    const {coins,town}=farm.state;
    panel('广场 · 金鱼喷泉','fountain',
      '<strong>'+(town.fountain?'清水又流起来了！':'让老喷泉重新通水')+'</strong>'+
      '<p>'+(town.fountain?'摊主能就近浇花了，花种常年半价。':'修好喷泉，花种从每包 '+fair.price+' 金币降到 '+fair.discount+' 金币，面点师也愿意搬来。')+'</p>'+
      (town.fountain?'':'<div class="fairBill">'+art('coin')+'修复 '+fair.fountainCost+'　余额 '+coins+'</div>')+
      (!town.vendor?'<p class="warn">先去蓝门小楼邀请摊主入住。</p>':''),
      act('leavePool','回广场','sub')+(town.fountain?act('toShop','去花摊'):town.vendor?act('restore','确认修复'):act('toHouse','去蓝门小楼')));
    if(town.fountain){
      const level=farm.district(farm.state,'fountain'),color=farm.square(farm.state).color;
      byId('panel').querySelector('.quayStory p').textContent+=level===2?'':level?'再领一次花篮，解锁合影。':'花集领一次花篮换花色，两次可合影。';
      if(level){
        byId('panel').querySelector('.actions').insertAdjacentHTML('beforeend',
          act('replant',color?'换彩花':'换粉花','sub')+(level===2?act('photo','纪念合影'):''));
        on('replant',()=>{if(success(farm.setSquare('color',1-color)))close()});
        if(level===2)on('photo',()=>{
          modal('晴湾花集 · 第 '+farm.state.flowerFair.won+' 枚纪念花篮',
            '<canvas id="souvenir" width="1040" height="500" style="display:block;width:100%;height:auto;object-fit:contain;image-rendering:auto"></canvas><div class="actions">'+act('photoBack','返回广场')+'</div>');
          byId('panel').classList.add('wide');
          scene.souvenir(byId('souvenir').getContext('2d'));
          on('photoBack',close);
        });
      }
    }
    on('leavePool',close);
    if(town.fountain)on('toShop',shop);
    else if(!town.vendor)on('toHouse',residents);
    else on('restore',()=>{
      if(!success(farm.restoreFountain()))return;
      close();toast('喷泉通水啦！花种半价');
    });
  }
  function destination(id){
    if(id==='bridge'){
      scene.goBridge();
      return farm.state.town.bridge?travel('market'):lunch();
    }
    if(!farm.state.town.bridge)return;
    if(id==='market')return travel('market');
    if(id==='restock'){scene.goBridge();travel('market');return shop();}
    if(!scene.inside())return;
    if(id==='return')return travel('');
    if(scene.abroad())return street.open(id);
    if(id==='owner'){
      const s=farm.state,n=farm.collection(s);
      const current=farm.outfit(s),shown=farm.square(s).display===current;
      panel('小满 · 裁缝铺','lodging','<strong>“给你留了靠窗的位置！”</strong><p>'+
        (n>=3?'双窗店开张啦！当前穿搭也可以放到橱窗里。':
          '穿过或购入 1 套新装点亮橱窗，3 套扩建双窗店。免费穿搭也算，已集齐 '+n+'/3 套。')+'</p>',
        act('leaveOwner','回广场','sub')+(n>=3?act('windowLook',shown?'撤下展示':'展示身上这套','sub'):'')+act('seeRack','去试穿'));
      TownOutfits.owner(byId('panel').querySelector('.quayStory canvas'));
      if(n>=3)on('windowLook',()=>{if(success(farm.setSquare('display',shown?'':current)))close()});
      on('leaveOwner',close);on('seeRack',openTailor);
    }
    if(id==='stall')shop();
    if(id==='lodging')residents();
    if(id==='fountain')pool();
  }
  on('street',()=>travel(scene.abroad()?'market':'street'));
  on('streetBook',street.book);
  on('returnYard',()=>travel(''));
  on('replayCart',()=>travel('parade'));
  on('skipCart',()=>travel('market'));
  return {shop,service:street.service,hud,hint,destination,travel,flowerOrders,book:street.book};
};

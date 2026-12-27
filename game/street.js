'use strict';
// 站前街的建筑、建设册和指引共用同一份进度。确认时沿用打开详情时的凭单。
window.StationStreet=({claims,remember,prepButton,supplyList,scene,farm,art,act,on,modal,close,toast,success,travel,refresh,shop,pool,residents,workshop})=>{
  const {projects,services,street,prosperity,receipt,freight}=farm;
  const byId=id=>document.getElementById(id);
  const bill=html=>'<div class="fairBill">'+html+'</div>';
  const note=html=>'<p class="note">'+html+'</p>';
  const fair=fn=>()=>{travel('market');fn();};
  function goal(s){
    const {stage,trips,shipments}=street(s);
    const next=projects[stage];
    if(!next)return ['轻轨通车 · 温室已供电',()=>open('depot')];
    if(prosperity(s)>=next.need)return ['建'+next.name,()=>open(next.id)];
    if(!s.town.vendor&&!s.inventory.cosmos){
      if(s.plots.some(p=>p?.crop==='cosmos'))return ['回院收花',()=>travel('')];
      if(!farm.packets(s))return ['去花摊买花种',fair(shop)];
      return ['回院种花',()=>travel('')];
    }
    if(!s.town.vendor)return ['请摊主入住',fair(residents)];
    if(!s.town.fountain)return ['修复金鱼喷泉',fair(pool)];
    if(!s.town.baker&&!s.inventory.flour)return ['回院磨粉',()=>{travel('');workshop('mill');}];
    if(!s.town.baker)return ['请面点师入住',fair(residents)];
    if(!trips)return ['接待首班旅客',()=>open('coach')];
    if(!shipments)return ['完成首笔跨镇交易',depot];
  }
  function hint(s){
    const a=street(s);
    if(a.readyAt&&a.readyAt<=Date.now())return '春芽温室 · 小麦成熟了，点温室收麦';
    return '繁荣 '+prosperity(s)+' / 13　'+(a.stage===6?'轻轨送货 · 温室供电':goal(s)[0]);
  }
  function show(title,body,buttons){
    modal(title,body+'<div class="actions">'+buttons+'</div>');
    byId('panel').classList.add('wide','fairPanel','streetPanel');
  }
  function card(title,image,html,label,go,back=close,cancel='再想想'){
    show(title,'<div class="quayStory">'+art(image)+'<div>'+html+'</div></div>',
      act('streetBack',cancel,'sub')+act('streetGo',label));
    on('streetBack',back);on('streetGo',go);
  }
  function extra(id,label,fn){
    byId('panel').querySelector('.actions').insertAdjacentHTML('afterbegin',act(id,label,'sub'));
    on(id,fn);
  }
  function book(){
    const s=farm.state,{stage}=street(s);
    const list=projects.map(({id,need,name},i)=>act('plan-'+id,art(id)+'<strong>'+name+
      '</strong><small>'+(i<stage?'已建成':need+' 繁荣')+'</small>',i===stage?'gold':'cream')).join('');
    show('站前街 · 繁荣 '+prosperity(s)+' / 13',
      '<div class="plans">'+list+'</div>'+note('修桥 +2　两户入住、喷泉、首班客运、首笔贸易和每项建设各 +1'),
      act('streetBack','回街上','sub')+act('streetGo',stage===6?'去发货':goal(s)[0]));
    for(const {id} of projects)on('plan-'+id,()=>open(id));
    on('streetBack',close);on('streetGo',goal(s)[1]);
  }
  function submit(s,id,msg){
    if(!success(farm.operate(id,receipt(s))))return;
    SunbayComfort.play(services[id]?'coins':id==='sow'?'plant':id==='reap'?'harvest':'build');
    if(id==='tram')scene.reset();
    close();toast(msg,2150);
  }
  function build(s,o){
    const {stage}=street(s),current=projects[stage];
    const ready=o===current&&prosperity(s)>=o.need;
    const short=Math.max(0,o.cost-s.coins);
    const help=stage>=2?['去面包房',()=>open('cafe')]:['回院卖麦',()=>travel('')];
    const reason=!s.town.vendor?'送花请摊主入住':!s.town.baker&&s.town.fountain?'给面点师一份面粉':'';
    const [label,go]=!ready?goal(s):short?help:[o.id==='tram'?'开通轻轨':'确认建设',()=>{
      submit(s,o.id,o.id==='tram'?'首班轻轨进站！跨镇货款每单 +6':o.name+'建好了！繁荣 +1');
    }];
    card(o.name,o.id,'<strong>繁荣 '+prosperity(s)+' / '+o.need+'</strong><p>'+o.benefit+'</p>'+
      bill(art('coin')+'建造 '+o.cost+'　余额 '+s.coins)+note(!ready?'下一步 · '+(o===current&&reason?reason:label):
        short?'还缺 '+short+' 金币，卖些收成再来。':'建好后余 '+(s.coins-o.cost)+' 金币 · 繁荣 +1'),label,go);
  }
  function nursery(s){
    const a=street(s),seconds=farm.nurseryTime(s);
    const left=Math.max(0,Math.ceil((a.readyAt-Date.now())/1000));
    card('春芽温室','nursery','<strong>'+(left?'麦苗正在抽穗':a.readyAt?'麦穗金黄，收成啦！':'育一盘小麦')+
      '</strong><p>一盘收 4 份。离开后继续生长，成熟了回来收麦。</p>'+
      bill(art('wheat')+'库存 '+s.inventory.wheat+'　已收 '+a.trays+' 盘')+
      note((a.stage===6?'向阳电站供电':'日光育苗')+' · 新一盘 '+seconds+' 秒'),
      left?'还需 '+left+' 秒':a.readyAt?'收麦 × 4':'免费育苗',
      ()=>submit(s,a.readyAt?'reap':'sow',a.readyAt?'小麦 +4 · 已入库':seconds+' 秒后回温室收麦'),close,'回街上');
    const next=farm.avenue(s).next;
    if(a.readyAt&&!next)extra('trayNext',left?'加一盘候补':'收麦并再育',()=>submit(s,left?'queueTray':'again',left?'候补已排好，到点自动接续':'小麦 +4 · 新盘已播'));
    if(next){
      const caption=byId('panel').querySelector('.note');
      const countdown=()=>{
        if(!caption.isConnected)return;
        const seconds=Math.ceil((next-Date.now())/1000);
        caption.textContent=seconds>0?'第二盘还需 '+seconds+' 秒 · 首盘可以单独收取':'两盘已成熟 · 分两次收麦';
        if(seconds>0)setTimeout(countdown,500);
      };
      countdown();
    }
    if(left){
      const button=byId('streetGo');
      button.disabled=true;
      const tick=()=>{
        if(!button.isConnected)return;
        const n=Math.ceil((a.readyAt-Date.now())/1000);
        if(n<=0)return nursery(farm.state);
        button.textContent='还需 '+n+' 秒';
        setTimeout(tick,250);
      };
      tick();
    }
  }
  function depot(){
    const s=farm.state,a=street(s);
    const pin=farm.avenue(s).route;
    const routes=['grain','fresh','snack'].sort((x,y)=>Number(y===pin)-Number(x===pin)).map(id=>{
      const {item,qty,name}=services[id];
      const n=s.inventory[item],held=claims(s,item).held;
      const status=n<qty?'<span class="warn">还缺 '+(qty-n)+' 份</span>':
        n-qty<held?'<span class="warn">含订单备货</span>':'直售 '+farm.quote(s,item,qty)+' 金币';
      return '<div class="line">'+art(item)+'<div class="summary">'+(id===pin?'★ ':'')+name+' · '+farm.goods[item].name+' × '+qty+
        '<small>'+(n>=qty?'发后余 '+(n-qty):'库存 '+n)+'　'+status+'</small></div>'+
        '<span class="good">+'+freight(s,id)+' 金币</span>'+act('route-'+id,'看运单')+'</div>';
    }).join('');
    show('跨镇货栈 · 已发 '+a.shipments+' 单',routes,
      act('streetBack','回街上','sub')+act('railInfo',a.stage>=5?'轻轨加价中 +6':'看轻轨规划'));
    for(const id of ['grain','fresh','snack'])on('route-'+id,()=>service(s,id));
    on('streetBack',close);on('railInfo',()=>open('tram'));
    refresh(depot);
  }
  function service(s,id){
    const {item,qty,name,at}=services[id],a=street(s),pay=freight(s,id);
    const cargo=at===4,coach=at===3;
    const n=s.inventory[item],lack=Math.max(0,qty-n),held=claims(s,item).held;
    const reserve=held&&n-qty<held;
    const image=cargo?(a.stage>=5?'tram':'depot'):coach?'tourists':'cafe';
    const title=cargo?'晴湾镇 → '+name:coach?'晴湾客运站':'面包商街';
    const desc=id==='pastry'?'橱窗烘焙 · 面粉来自水磨坊。':cargo?(a.stage>=5?'轻轨快运 · 已含加价 6 金币':'公路货运 · 通车后每单多 6 金币'):
      coach?(a.trips?'老朋友回访 · ':'')+'迎接第 '+(a.trips+1)+' 班赏花客，送他们一束花。':'给街角面包房送麦，已送 '+a.supplied+' 趟。';
    const planted=s.plots.some(p=>p?.crop==='cosmos');
    const [help,go]=item==='cosmos'&&!farm.packets(s)&&!planted?
      ['去花摊',fair(shop)]:item==='flour'?['回院磨粉',()=>{travel('');workshop('mill')}]:item==='wheat'?['去温室',()=>open('nursery')]:
      [item==='fish'?'回院河钓':item==='pancake'?'回院烙饼':planted?'回院收花':'回院种花',()=>{
        travel('');if(item==='pancake')workshop('stove');
      }];
    const action=cargo?(reserve?'发货':'确认发货'):coach?'接待旅客':id==='pastry'?'送面粉':'送麦';
    const gain=cargo?'第 '+(a.shipments+1)+' 单已送达'+name:coach?'旅客到站了！':'面包房收到了小麦';
    card(title,image,'<strong>'+farm.goods[item].name+' × '+qty+'　+'+pay+' 金币</strong>'+
      '<p>'+desc+'</p>'+bill(art(item)+'库存 '+n+' · 可用 '+claims(s,item).free+'　'+art('coin')+'余额 '+s.coins)+
      (lack?'<p class="warn">还缺 '+lack+' 份'+farm.goods[item].name+'。</p>':
        reserve?'<p class="warn">将用到备货 · '+claims(s,item).summary+'<br>发货后还差 '+(held+qty-n)+' 份。</p>':
        note('交付后库存 '+(n-qty)+'，余额 '+(s.coins+pay)+' 金币。')),
      lack?help:reserve?'仍要'+action:action,lack?go:()=>submit(s,id,gain+'　+'+pay+' 金币'),
      cargo?depot:close,reserve&&!lack?'留给订单':cargo?'返回货栈':'再想想');
    if(cargo)extra('pinRoute',farm.avenue(s).route===id?'取消常用':'设为常用',()=>{
      if(success(farm.operate('pin-'+id,receipt(s))))depot();
    });
    if(id==='supply'){
      const batches=Math.min(5,Math.floor((n-held)/2));
      if(batches>=2)extra('supplyAll','送 '+batches*2+' 麦 +'+batches*9,()=>{
        card('面包商街 · 合并送麦','cafe','<strong>'+batches+' 趟 · +'+batches*9+' 金币</strong>'+
          bill('小麦 '+n+' → '+(n-batches*2))+note('已为其他用途留出 '+held+' 份。'),
          '确认送麦',()=>submit(s,'batchSupply','送麦 +'+batches*9+' 金币'),()=>service(s,id),'返回');
      });
      if(a.supplied)extra('pastry','面粉单',()=>service(s,'pastry'));
    }
    if(coach&&a.trips)extra('postcard','纪念照',()=>{
      modal('晴湾站 · 第 '+a.trips+' 班','<canvas id="stationPic" width="860" height="440" style="width:100%"></canvas>'+act('toCoach','返回车站'));
      byId('panel').classList.add('wide');
      scene.stationPhoto(byId('stationPic').getContext('2d'));on('toCoach',()=>service(s,id));
    });
    prepButton(()=>supplyList('cargo',id));
    if(lack)on('streetGo',()=>{
      remember(()=>service(farm.state,id),name,services[id]);
      go();
    });
    refresh(()=>service(farm.state,id));
  }
  function open(id){
    const s=farm.state,i=projects.findIndex(p=>p.id===id);
    if(i<0)return;
    if(i>=street(s).stage)return build(s,projects[i]);
    if(id==='nursery')return nursery(s);
    if(id==='depot')return depot();
    if(id==='coach'||id==='cafe')return service(s,id==='coach'?'welcome':'supply');
    const rail=id==='tram';
    const supply=['grain','fresh','snack'].map(key=>{
      const {item,qty}=services[key],lack=qty-s.inventory[item];
      return farm.goods[item].name+(lack>0?'缺 '+lack:'充足');
    }).join(' · ');
    card(projects[i].name,id,'<strong>'+(rail?'晴湾线 · 已通车':'向阳电站 · 供电中')+'</strong><p>'+
      projects[i].benefit+'</p>'+note(rail?supply:'下盘 6 秒。选一座工坊，新任务缩短 1 秒，再点取消。'),
      rail?'去货栈':'去温室',()=>open(rail?'depot':'nursery'),close,'回街上');
    if(!rail)for(const [k,label] of [['stove','灶台'],['mill','磨坊']]){
      extra('grid-'+k,(farm.avenue(s).power===k?'✓ ':'')+label,()=>{
        if(success(farm.operate('grid-'+k,receipt(s))))open('solar');
      });
    }
  }
  return {book,hint,open,service:id=>service(farm.state,id)};
};

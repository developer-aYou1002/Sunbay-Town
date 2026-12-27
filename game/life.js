'use strict';
// 见面、送礼与进屋共用两岸入口。弹窗中的确认保留当时的委托序号与游戏日。
window.SunbayLife=({remember,farm,scene,art,act,on,modal,close,toast,success,select,update,workshop,order,market,refresh})=>{
  const $=id=>document.getElementById(id);
  const people=Object.keys(farm.residents),{schedule}=SunbayDay;
  const items=['sofa','tea','shelf','rocker','vase','pastry'];
  const names=['春芽沙发','茶几','橡木书柜',...people.map(k=>farm.residents[k].reward)];
  const stories={
    carpenter:{
      title:'摇椅上的船',
      opening:'木匠把两块弯木并在一起。“小时候，我坐在爷爷的摇椅上，假装自己在开船。你听，这声音像什么？”',
      answers:['河水拍船底','小鸟敲窗棂'],
      endings:['“跟爷爷说的一样！”他在椅背下刻了一艘小船。','他眯起眼，又在扶手上添了一对小小的翅膀。']
    },
    vendor:{
      title:'一朵花的远行',
      opening:'摊主从旧围裙里翻出一朵干花。“桥还没通的时候，我总想把这抹粉色带到对岸。你说，花该放在哪儿？”',
      answers:['朝河的窗前','客人坐的地方'],
      endings:['她挑了枝最长的花。“让过桥的人也看得见。”','她扎好一大捧，特意留下空隙。“还可以添上朋友送的花。”']
    },
    baker:{
      title:'留给你的那一口',
      opening:'面点师推来一辆小车。“第一回开摊，我紧张得忘了留自己的早饭。今天，咱俩先尝！”你掰开了哪一块？',
      answers:['金黄的脆边','松软的饼心'],
      endings:['“咔嚓！”你们相视一笑，车里还藏着一盘刚烤好的酥饼。','“一人一半。”她把热腾腾的另一半包在了纸袋里。']
    }
  };
  const giftThanks={carpenter:'这穗麦，正好夹进我的图纸本。',vendor:'瞧，多像你送我乔迁的那一束！',baker:'这根甜，今晚拿它做花卷！'};
  function sheet(title,body){
    modal(title,body);$('panel').classList.add('wide','lifePanel');
  }
  const row=buttons=>'<div class="actions">'+buttons+'</div>';
  const heart=f=>'<span class="heart">♥ 好感 '+f.points+'</span>';
  const locked=id=>id==='carpenter'?'先交木匠首单':!farm.state.town.bridge?'先送饼修桥':
    id==='vendor'?'小楼送花入住':!farm.state.town.vendor?'先迎接摊主':!farm.state.town.fountain?'先修复喷泉':'小楼送面粉入住';
  const where=(id,phase)=>(id==='carpenter'?'小院':'集市')+' · '+schedule[id][phase][0];
  const status=f=>f.choice?'回看故事':farm.canVisit(f)?'有故事！':f.step===2?'还差 '+(5-f.points)+' 点好感':'委托 '+f.step+' / 2';
  function directory(){
    const s=farm.state,sky=farm.sky();
    sheet('晴湾街坊手册','<div class="folks">'+people.map(id=>{
      const open=farm.met(s,id),f=s.life.friends[id];
      return act('meet-'+id,art(id)+'<strong>'+farm.residents[id].name+'</strong>'+heart(f)+
        '<small>'+(open?where(id,sky.phase):'尚未结识')+'</small><b>'+(open?status(f):locked(id))+' ›</b>','folk');
    }).join('')+'</div><div class="almanac"><div>'+sky.period+' · '+sky.weather+'　<span id="changeAt"></span>'+
      '<p class="note">每 5 分钟过一天，天气不影响收成。点头像联系街坊。</p></div>'+act('enterHome','进屋布置','sub')+'</div>');
    for(const id of people)on('meet-'+id,()=>visit(id));
    on('enterHome',()=>enter());
    tick();
  }
  function visit(id){
    if(id==='home')return enter();
    const s=farm.state;
    if(farm.met(s,id))return chat(id);
    if(id==='carpenter')return order();
    if(!s.town.bridge)return market.destination('bridge');
    if(!scene.inside()||scene.abroad())market.destination('market');
    market.destination(s.town.vendor&&!s.town.fountain?'fountain':'lodging');
  }
  function chat(id,message=''){
    if(!scene.abroad())SunbayDay.listen(id,scene.inside());
    const s=farm.state,{life}=s,f=life.friends[id],p=farm.residents[id];
    const {day,phase,period}=farm.sky();
    const line=message||(f.choice?'“上次送你的'+p.reward+'，找到喜欢的位置了吗？”':'“'+schedule[id][phase][1]+'”');
    const tasks=p.tasks[f.step],event=f.choice||farm.canVisit(f);
    const call=event?(f.choice?'回看':'赴约')+' · '+stories[id].title:tasks?'委托 '+(f.step+1)+'/2 · '+tasks[0]:'好感满 5 点后赴约';
    const title=period+' · '+where(id,phase);
    const goal=f.choice?'已收到 '+p.reward:event?'好感故事已开启':tasks?
      farm.goods[tasks[1]].name+' × '+tasks[2]+'　现有 '+s.inventory[tasks[1]]:'已完成两件委托';
    sheet(p.name+'的日常','<div class="conversation">'+art(id)+'<div><strong>'+title+'</strong>'+heart(f)+
      '<p class="speech">'+line+'</p><small>接下来 · '+schedule[id][(phase+1)%4][0]+'　喜欢'+farm.goods[p.gift].name+'</small></div></div>'+
      '<div class="storyLine"><span>'+goal+(!event?'<small>完成两件委托，满 5 好感赴约</small>':'')+'</span>'+
      act('story',call,event?'primary':'sub')+'</div>'+
      row(act('friends','‹ 手册','sub')+act('talk',f.talk>=day?'再聊聊':'闲聊 +1','sub')+act('gift',f.gift>=day?'今日已送':'赠礼 +2')));
    $('friends').dataset.person=id;
    on('friends',directory);
    on('talk',()=>{
      if(f.talk>=day)return chat(id,'“'+schedule[id][phase][1]+'” 今天聊过啦，明早再来。');
      if(success(farm.visit(id,'talk',life.revision,day)))chat(id,'“'+schedule[id][phase][1]+'”　好感 +1');
    });
    $('gift').disabled=f.gift>=day;
    on('gift',()=>offer(id,'gift'));
    $('story').disabled=!tasks&&!event;
    on('story',()=>event?story(id):offer(id,'task'));
  }
  function offer(id,action){
    const s=farm.state,f=s.life.friends[id],p=farm.residents[id],gift=action==='gift';
    const [label,item,n]=gift?['最喜欢的礼物',p.gift,1]:p.tasks[f.step];
    const day=farm.sky().day,stock=s.inventory[item],enough=stock>=n;
    const name=farm.goods[item].name;
    const reserved=s.order?.items[item]||0;
    const risk=enough && stock-n<reserved;
    const guidance=item==='flour'?'去磨粉':item==='cosmos'&&!farm.packets(s)&&!s.plots.some(t=>t?.crop===item)?'去买花种':'去田里';
    const note=risk?'送出后，'+s.order.client+'订单还缺 '+(reserved-stock+n)+' 份'+name+'。':
      enough?(gift?'每位街坊每天收一份礼物。':f.step?'第二件完成后，满 5 点好感就能赴约。':'送出后会接到下一件委托。'):'还差 '+(n-stock)+' 份'+name+'。备好后再从手册找我吧。';
    sheet(p.name+' · '+(gift?'赠礼':'连续委托 '+(f.step+1)+'/2'),'<div class="conversation">'+art(item)+
      '<div><strong>'+label+'</strong><p>需要'+name+' × '+n+'　现有 '+stock+heart({points:'+'+(gift?2:1)})+'</p>'+
      '<p class="'+(risk?'warn':'note')+'">'+note+'</p></div></div>'+
      row(act('hold',risk?'留给订单':'取消','sub')+act('give',enough?(risk?'仍然送出':gift?'确认赠礼':'交付委托'):guidance)));
    if(gift)$('hold').dataset.gift=id;
    on('hold',()=>chat(id));
    on('give',()=>{
      if(!enough){
        remember(()=>offer(id,action),'街坊委托');
        if(guidance==='去买花种')return market.destination('restock');
        if(scene.inside())market.destination('return');
        if(item==='flour')return workshop('mill','flour');
        close();select(item);scene.reset();toast('备好'+name+'，点左侧「街坊」再来');return;
      }
      if(!success(farm.visit(id,action,s.life.revision,gift?day:f.step)))return;
      chat(id,gift?'“'+giftThanks[id]+'”　好感 +2':'交付'+name+' × '+n+'，余 '+farm.state.inventory[item]+'　好感 +1');
    });
    refresh(()=>offer(id,action));
  }
  function story(id){
    const s=farm.state,f=s.life.friends[id],p=farm.residents[id],ev=stories[id];
    const done=!!f.choice,i=people.indexOf(id)+3;
    sheet(ev.title,'<div class="conversation scene">'+art(done?items[i]:id+'Body')+'<div><strong>'+p.name+
      (done?'送你 · '+p.reward:'的邀请')+'</strong><p>'+(done?ev.endings[f.choice-1]:ev.opening)+'</p>'+
      '<small>'+(done?'已收进家具箱':'答应邀请，获得'+p.reward)+'</small></div></div>'+
      row(act('later',done?'回到街坊':'稍后再来','sub')+(done?act('decorate',s.life.room[i]===-1?'进屋摆放':'进屋看看'):act('one',ev.answers[0])+act('two',ev.answers[1]))));
    on('later',()=>chat(id));
    if(done)on('decorate',()=>enter(s.life.room[i]===-1?i:null));
    else ['one','two'].forEach((key,n)=>on(key,()=>{
      if(success(farm.visit(id,'event',s.life.revision,n+1)))story(id);
    }));
  }

  // 屋里有十个位置。选物、试摆只改预览，确认时再次校验所有权和占位。
  let picked=null,draft=null,periodKey='',zone=0;
  function enter(i=null){
    close();scene.enterHouse();$('hud').hidden=true;$('room').hidden=false;
    $('play').classList.add('atHome');
    zone=0;picked=i;draft=null;room();
  }
  function back(){
    if(picked!==null){picked=draft=null;room();return;}
    $('room').hidden=true;$('room').replaceChildren();$('play').classList.remove('atHome');
    $('hud').hidden=false;$('toast').hidden=true;scene.exitHouse();update();
  }
  function room(){
    $('toast').hidden=true;
    const s=farm.state,{life}=s,spots=life.room.slice(),editing=picked!==null;
    const source=spots[picked],offset=10*zone;
    $('play').dataset.zone=zone;
    $('room').setAttribute('aria-label',farm.rooms[zone][0]);
    const tabs=farm.rooms.map(([name,level],i)=>act('zone-'+i,name+(s.layout.level<level?' · '+level+'级':''),i===zone?'primary':'cream')).join('');
    if(draft!==null)spots[picked]=draft;
    const tip=!editing?'点家具移动，或从下方挑一件':draft===-1?'收回家具箱，随时可以再摆':
      draft!==null?'满意就确认摆放':'点空地试摆 · 确认后保存';
    $('room').innerHTML='<div class="roomTop">'+act('leaveRoom',editing?'取消':'‹ '+(scene.abroad()?'回站前街':scene.inside()?'回集市':'回院子'),'cream')+
      '<span>'+(editing?names[picked]:Homestead.tiers[s.layout.level])+' · '+tip+'</span>'+
      (!editing&&s.layout.level>=2?act('changePlan','方案 '+(life.active===2?'乙 ⇄ 甲':'甲 ⇄ 乙'),'cream'):'')+
      (editing?act('saveRoom',draft===-1?'确认收回':'确认摆放'):act('roomBook','街坊手册','cream'))+'</div>'+
      '<nav class="roomZones" aria-label="房间">'+tabs+'</nav>'+
      '<div class="floor"><canvas class="roomActor" aria-label="主角"></canvas>'+
      Array.from({length:10},(_,n)=>{
        const i=spots.indexOf(n+offset);
        return '<button class="space '+(i<0?'empty':items[i])+(i===picked?' chosen':'')+'" id="space-'+n+'" aria-label="'+
          (i<0?'空位 '+(n+1):names[i])+'"'+(!editing&&i<0?' disabled':'')+'>'+(i<0?(editing?'＋':''):art(items[i]))+'</button>';
      }).join('')+'</div><div class="roomTray">'+items.map((item,i)=>{
        const have=farm.owned(life,i);
        return act('piece-'+i,art(item)+'<span>'+names[i]+'<small>'+(have?(life.room[i]===-1?'可摆放':farm.rooms[Math.floor(life.room[i]/10)][0]):farm.residents[people[i-3]].name+'赠礼')+'</small></span>',
          'piece'+(have?'':' locked')+(picked===i?' active':''));
      }).join('')+(editing&&source!==-1?act('storePiece','收回','sub'):'')+'</div>';
    $('room').classList.toggle('editing',editing);scene.icons($('room'));
    TownOutfits.show($('room').querySelector('.roomActor'),s.hero,farm.outfit(s));
    on('leaveRoom',back);
    farm.rooms.forEach(([name,level],i)=>{
      $('zone-'+i).setAttribute('aria-pressed',String(i===zone));
      on('zone-'+i,()=>{
        if(s.layout.level<level)return toast('住宅升至 '+level+' 级开放'+name,1800);
        if(i===zone)return;
        zone=i;draft=null;room();
      });
    });
    if(!editing&&s.layout.level>=2)on('changePlan',()=>{
      if(success(farm.swapRooms(life.revision))){room();toast('已保留原布置，切换至方案'+(farm.state.life.active===2?'乙':'甲'));}
    });
    if(editing){
      $('saveRoom').disabled=draft===null;
      on('saveRoom',()=>{
        if(draft===null||!success(farm.furnish(life.revision,picked,draft)))return;
        const message=names[picked]+(draft===-1?'已收回':'已放在'+farm.rooms[zone][0]);
        picked=draft=null;room();toast(message,1250);
      });
      if(source!==-1)on('storePiece',()=>{draft=-1;room();});
    }else on('roomBook',()=>{back();directory();});
    for(let n=0;n<10;n++)on('space-'+n,()=>{
      const i=spots.indexOf(n+offset);
      if(!editing)picked=i;
      else if(i!==-1)return toast('这里已有'+names[i]+'，请点空位',1200);
      draft=editing && n+offset!==source?n+offset:null;room();
    });
    items.forEach((_,i)=>on('piece-'+i,()=>{
      if(!farm.owned(life,i))return toast('完成'+farm.residents[people[i-3]].name+'的好感故事后获得',1700);
      picked=i;draft=null;room();
    }));
    tick();
  }
  function tick(now){
    const {period,weather,next,phase,day}=farm.sky(now);
    const value=period+' · '+weather;
    const changed=day+value!==periodKey;
    if(changed){
      periodKey=day+value;$('weather').textContent=value;
      $('play').dataset.phase=phase;
    }
    $('neighbors').classList.toggle('news',Object.values(farm.state.life.friends).some(farm.canVisit));
    if(changed && $('friends')?.dataset.person)return chat($('friends').dataset.person);
    if(changed && $('hold')?.dataset.gift)return offer($('hold').dataset.gift,'gift');
    if($('changeAt')){
      if(changed)return directory();
      $('changeAt').textContent=Math.max(1,Math.ceil((next-Date.now())/1000))+' 秒后到'+['午后','黄昏','夜晚','清晨'][phase];
    }
  }
  on('neighbors',directory);
  return {tick,visit,back};
};

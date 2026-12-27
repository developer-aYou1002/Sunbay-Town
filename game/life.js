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
  let picked=null,draft=null,periodKey='',zone=0,rotation=null,previous=null;
  function enter(i=null){
    close();scene.enterHouse();$('hud').hidden=true;$('room').hidden=false;
    $('play').classList.add('atHome');
    zone=0;previous=rotation=null;picked=i;draft=null;room();
  }
  function back(){
    if(picked!==null){rotation=picked=draft=null;room();return;}
    $('room').hidden=true;$('room').replaceChildren();$('play').classList.remove('atHome');
    $('hud').hidden=false;$('toast').hidden=true;scene.exitHouse();update();
  }
  // 坐标跟随家具所在的格子。睡眠和落座只改变当前姿势，离开时即结束。
  function atmosphere(s,editing){
    const rank=TownArt.rank('home',s.layout.level),mask=s.life.lighting||0;
    const options=[[1,'隐私帘',1,'curtain'],[2,'暖灯',4,'lamp'],[4,'天窗',5,'skylight'],[8,'换气',4,'fan']];
    const layer=document.createElement('div');
    layer.className='atmosphere';layer.setAttribute('aria-hidden','true');
    for(const [bit,,level,css] of options)if((mask&bit)&&rank>=level){
      const effect=document.createElement('i');effect.className=css;layer.append(effect);
      if(css==='curtain'&&zone===0)layer.append(effect.cloneNode());
    }
    $('room').prepend(layer);
    if(editing)return;
    const controls=$('room').querySelector('.roomZones');
    controls.insertAdjacentHTML('beforeend',act('lightSettings','室内设置','cream'));
    on('lightSettings',()=>{
      const panel=()=>{
        const {life}=farm.state;
        modal('室内设置','<p class="note">'+(rank>3?'图鉴试映 · 仅改变画面，偏好随本档保存':'隐私帘随本档保存。可在建筑图鉴试映四、五级住宅。')+'</p>'+
          '<div class="lampPanel">'+options.map(([bit,label,level])=>{
            const on=rank>=level&&((life.lighting||0)&bit);
            return act('device-'+bit,label+' · '+(rank<level?level+'级':on?'开':'关'),on?'primary':'sub');
          }).join('')+'</div>'+row(act('houseLab','设备试验台','sub')+act('indoorDone','返回房间')));
        for(const [bit,,level] of options){
          const b=$('device-'+bit);b.disabled=rank<level;
          b.setAttribute('aria-pressed',String(!!((life.lighting||0)&bit)&&rank>=level));
          on(b.id,()=>{
            if(rank<level||!success(farm.lights(life.revision,bit)))return;
            room();panel();
          });
        }
        on('houseLab',()=>SunbayLab.open({modal,act,on,toast,close,home:true}));
        on('indoorDone',close);
      };
      panel();
    });
  }
  function dailyRoom(s,zone,offset){
    const floor=$('room').querySelector('.floor'),actor=floor.querySelector('.roomActor');
    const seat=[0,3].map(i=>s.life.room[i]-offset).find(n=>n>=0&&n<10);
    let mode='';
    function pose(action,n){
      if(mode===action)return room();
      mode=action;
      if(action==='cooking')TownOutfits.pose(actor,s.hero,farm.outfit(s),4);
      else{
        // 取本套衣服上身，坐姿画屈膝与鞋底，休息时用床上的薄被盖住肩下。
        const base=document.createElement('canvas');
        TownOutfits.show(base,s.hero,farm.outfit(s));
        actor.width=240;actor.height=320;
        const c=actor.getContext('2d'),w=360*base.width/base.height;
        const oval=(x,y,w,h,color)=>{
          c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fill();
        };
        if(action==='sit'){
          c.drawImage(base,0,0,base.width,base.height*.75,120-w/2,0,w,270);
          for(const dx of [-29,29]){
            oval(120+dx,265,23,31,'#704c41');oval(120+dx,264,20,27,'#617b8a');
            oval(120+dx,294,26,19,'#794932');oval(120+dx,293,22,15,'#dd9a61');
            oval(120+dx,299,21,9,'#ffecc6');
          }
        }else{
          oval(118,150,117,95,'#faf3dc');
          c.drawImage(base,0,0,base.width,base.height*.57,120-w/2,20,w,205);
          c.beginPath();c.roundRect(6,192,228,101,24);
          const quilt=c.createLinearGradient(0,195,0,290);
          quilt.addColorStop(0,'#a5cef6');quilt.addColorStop(.55,'#6a98d0');quilt.addColorStop(1,'#3a6095');
          c.fillStyle=quilt;c.fill();c.strokeStyle='#344975';c.lineWidth=4;c.stroke();c.clip();
          c.strokeStyle='#d9f6ff88';c.lineWidth=2;
          for(let x=-100;x<360;x+=46)for(const sign of [-1,1]){
            c.beginPath();c.moveTo(x,190);c.lineTo(x+sign*102,292);c.stroke();
          }
          c.fillStyle='#cce5ff';c.fillRect(0,190,240,19);
        }
      }
      const anchor=n===undefined?null:$('space-'+n);
      if(anchor)anchor.append(actor);
      else floor.append(actor);
      actor.className='roomActor '+action;
      if(action==='sit'||action==='rest')$(action).textContent=action==='sit'?'起身':'醒来';
      actor.dataset.anchor=anchor?.id||action;
      $('room').querySelectorAll('.living button').forEach(b=>b.setAttribute('aria-pressed',String(b.id===action)));
    }
    const controls=document.createElement('div');
    controls.className='living';
    controls.innerHTML=(seat!==undefined?act('sit','坐一会','cream'):'')+
      (zone===2?act('rest','休息','cream'):'')+(zone===1?act('cookHere','做蛋饼','cream'):'')+
      (s.pet?act('patHere','摸摸','cream')+act('petDoor',s.pet.follow?'回窝':'叫进屋','cream'):'');
    $('room').append(controls);
    if(seat!==undefined)on('sit',()=>pose('sit',seat));
    if(zone===2)on('rest',()=>pose('rest'));
    if(zone===1)on('cookHere',()=>{
      // 进屋时磨坊可能仍在加工，按点击瞬间的库存核对原料。
      const current=farm.state;
      if(!current.workshops.stove)return toast('请先在院子里建好灶台');
      if(!current.inventory.flour||!current.inventory.egg)return toast('需要面粉和鸡蛋各一份');
      pose('cooking');
      SunbayGames.open('pancake',{modal,toast,update,returnLabel:'回厨房',back:()=>{close();room()}});
    });
    if(!s.pet)return;
    const pet=document.createElement('canvas');pet.width=200;pet.height=145;pet.className='insidePet';
    pet.setAttribute('aria-label',s.pet.name);floor.append(pet);
    const paint=()=>SunbayPets.draw(pet.getContext('2d'),s.pet,100,125,1);
    if(s.pet.follow)paint();else $('patHere').hidden=true;
    on('patHere',()=>{
      if(!success(farm.petAction(s.pet.rev,'pat')))return;
      room();toast(s.pet.name+' 蹭了蹭你，亲密 +1');
    });
    on('petDoor',()=>{
      if(success(farm.petAction(s.pet.rev,'follow'))){room();toast(s.pet.name+(s.pet.follow?' 回院子休息了':' 来啦'))}
    });
  }
  function room(){
    $('toast').hidden=true;
    const s=farm.state,{life}=s,spots=life.room.slice(),editing=picked!==null;
    const source=spots[picked],offset=10*zone;
    const angle=i=>life.turns?.[i+(life.active===2?6:0)]||0;
    const facing=rotation??angle(picked),canUndo=previous?.rev===life.revision;
    const destination=draft??source;
    const changed=editing&&destination!==undefined&&
      (destination!==source||destination!==-1&&facing!==angle(picked));
    $('play').dataset.zone=zone;
    $('room').setAttribute('aria-label',farm.rooms[zone][0]);
    const tabs=farm.rooms.map(([name,level],i)=>act('zone-'+i,name+(s.layout.level<level?' · '+level+'级':''),i===zone?'primary':'cream')).join('');
    if(draft!==null)spots[picked]=draft;
    const tip=!editing?'拖动家具，或点选后摆放':draft===-1?'收回家具箱，随时可以再摆':
      draft!==null?'满意就确认摆放':'点空地试摆 · 确认后保存';
    $('room').innerHTML='<div class="roomTop">'+act('leaveRoom',editing?'取消':'‹ '+(scene.abroad()?'回站前街':scene.inside()?'回集市':'回院子'),'cream')+
      '<span>'+(editing?names[picked]:Homestead.tiers[s.layout.level])+' · '+tip+'</span>'+
      (!editing&&s.layout.level>=2?act('changePlan','方案 '+(life.active===2?'乙 ⇄ 甲':'甲 ⇄ 乙'),'cream'):'')+
      (editing?act('saveRoom',draft===-1?'确认收回':'确认摆放'):act('roomBook','街坊手册','cream'))+'</div>'+
      '<nav class="roomZones" aria-label="房间">'+tabs+
      (editing?act('rotatePiece','转向 · '+['正','左','右'][facing],'cream')+act('resetPiece','复原','cream'):
        canUndo?act('undoPiece','撤销','cream'):'')+'</nav>'+
      '<div class="floor"><canvas class="roomActor" aria-label="主角"></canvas>'+
      Array.from({length:10},(_,n)=>{
        const i=spots.indexOf(n+offset);
        return '<button data-angle="'+(i===picked?facing:angle(i))+'" class="space '+(i<0?'empty':items[i])+(i===picked?' chosen':'')+'" id="space-'+n+'" aria-label="'+
          (i<0?'空位 '+(n+1):names[i])+'"'+(!editing&&i<0?' disabled':'')+'>'+(i<0?(editing?'＋':''):art(items[i]))+'</button>';
      }).join('')+'</div><div class="roomTray">'+items.map((item,i)=>{
        const have=farm.owned(life,i);
        return act('piece-'+i,art(item)+'<span>'+names[i]+'<small>'+(have?(life.room[i]===-1?'可摆放':farm.rooms[Math.floor(life.room[i]/10)][0]):farm.residents[people[i-3]].name+'赠礼')+'</small></span>',
          'piece'+(have?'':' locked')+(picked===i?' active':''));
      }).join('')+(editing&&source!==-1?act('storePiece','收回','sub'):'')+'</div>';
    $('room').classList.toggle('editing',editing);scene.icons($('room'));
    TownOutfits.show($('room').querySelector('.roomActor'),s.hero,farm.outfit(s));
    atmosphere(s,editing);
    if(!editing)dailyRoom(s,zone,offset);
    on('leaveRoom',back);
    farm.rooms.forEach(([name,level],i)=>{
      $('zone-'+i).setAttribute('aria-pressed',String(i===zone));
      on('zone-'+i,()=>{
        if(s.layout.level<level)return toast('住宅升至 '+level+' 级开放'+name,1800);
        if(i===zone)return;
        zone=i;draft=rotation=null;room();
      });
    });
    if(!editing&&s.layout.level>=2)on('changePlan',()=>{
      if(success(farm.swapRooms(life.revision))){room();toast('已保留原布置，切换至方案'+(farm.state.life.active===2?'乙':'甲'));}
    });
    if(editing){
      $('saveRoom').disabled=!changed;
      $('resetPiece').disabled=!changed&&rotation===null;
      on('resetPiece',()=>{draft=rotation=null;room()});
      on('rotatePiece',()=>{rotation=(facing+1)%3;room()});
      on('saveRoom',()=>{
        if(!changed||!success(farm.furnish(life.revision,picked,destination,facing)))return;
        previous={rev:life.revision+1,index:picked,place:source,angle:angle(picked)};
        const message=names[picked]+(draft===-1?'已收回':'已放在'+farm.rooms[zone][0]);
        rotation=picked=draft=null;room();toast(message,1250);
      });
      if(source!==-1)on('storePiece',()=>{draft=-1;room();});
    }else on('roomBook',()=>{back();directory();});
    if(!editing&&canUndo)on('undoPiece',()=>{
      if(!success(farm.furnish(previous.rev,previous.index,previous.place,previous.angle)))return;
      if(previous.place>=0)zone=Math.floor(previous.place/10);
      previous=null;room();toast('已撤销上次摆放');
    });
    function preview(n,index){
      const i=spots.indexOf(n+offset);
      if(i!==-1&&i!==index)return toast('这里已有'+names[i]+'，请点空位',1200);
      picked=index;draft=n+offset===life.room[index]?null:n+offset;room();
    }
    const floor=$('room').querySelector('.floor');
    for(let n=0;n<10;n++){
      const button=$('space-'+n),i=spots.indexOf(n+offset);
      on(button.id,()=>{
        if(editing)return preview(n,picked);
        if(i>=0){picked=i;draft=rotation=null;room()}
      });
      if(i>=0&&(!editing||i===picked))button.onpointerdown=e=>{
        if(!e.isPrimary||e.button!==0)return;
        const id=e.pointerId;
        button.setPointerCapture(id);
        const bounds=floor.getBoundingClientRect();
        let over=null;
        const clear=()=>{over?.classList.remove('freeSpot','takenSpot');over=null};
        button.onpointermove=ev=>{
          if(ev.pointerId!==id)return;
          const scale=bounds.width/floor.offsetWidth;
          button.style.translate=(ev.clientX-e.clientX)/scale+'px '+(ev.clientY-e.clientY)/scale+'px';
          clear();
          const x=Math.floor((ev.clientX-bounds.x)*5/bounds.width);
          const y=Math.floor((ev.clientY-bounds.y)*2/bounds.height);
          if(x<0||x>=5||y<0||y>=2||5*y+x===n)return;
          over=$('space-'+(5*y+x));
          over.classList.add(over.classList.contains('empty')?'freeSpot':'takenSpot');
        };
        button.onpointercancel=()=>{clear();button.style.translate='';button.onpointermove=null};
        button.onpointerup=ev=>{
          if(ev.pointerId!==id)return;
          button.onpointercancel();
          if(Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<7)return;
          const r=floor.getBoundingClientRect();
          const x=(ev.clientX-r.x)/r.width,y=(ev.clientY-r.y)/r.height;
          room();
          if(x<0)return toast('请留出门口通道');
          if(x>=1||y<0||y>=1)return toast('请放在房间地板内');
          preview(Math.floor(x*5)+5*Math.floor(y*2),i);
        };
      };
    }
    items.forEach((_,i)=>on('piece-'+i,()=>{
      if(!farm.owned(life,i))return toast('完成'+farm.residents[people[i-3]].name+'的好感故事后获得',1700);
      picked=i;draft=rotation=null;room();
    }));
    tick();
  }
  function tick(now=Date.now()){
    const {period,weather,next,phase,day}=farm.sky(now);
    if($('cookHere')){
      const job=farm.state.workshops.stove?.[0];
      const full=farm.state.workshops.stove?.length>=farm.slots(farm.state,'stove');
      $('cookHere').disabled=!!full;
      const label=job?(full?'排满':'做蛋饼')+' · '+Math.max(0,Math.ceil((farm.finish(job)-now)/1000))+' 秒':'做蛋饼';
      if($('cookHere').textContent!==label)$('cookHere').textContent=label;
    }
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

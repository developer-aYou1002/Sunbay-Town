// 独立的小游戏面板。关卡判定在 craft.js，界面只负责输入、绘图和显示结果。
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const icon=(k,cls='')=>'<canvas class="'+cls+'" data-art="'+k+'" aria-hidden="true"></canvas>';
  const sprite=window.Qingwan.sprite;
  const info={
    feed:['水磨坊 · 筛麦','wheat','找出 5 束金色麦穗','别碰青苗，点错两次就要重来。','开始筛麦'],
    flour:['水磨坊 · 转磨','stone','顺时针转动石磨 3 圈','沿着磨盘画圈，也可依次轻点亮起的方向。','开始转磨'],
    egg:['鸡舍 · 接鸡蛋','basket','左右拖动篮子，接蛋 30 秒','鸡蛋 +1，金蛋 +2，炸弹 −2。\n满 3 / 7 / 12 分，收获 1 / 2 / 3 枚鸡蛋。','喂鸡开局'],
    fish:['桥边 · 河钓','fish','浮漂下沉时，点「收线」','等鱼咬钩，分两次收线。\n提早收线或等太久，鱼会游走。','抛竿'],
    pancake:['灶台 · 烙饼','pan','下糊、翻面、出锅','绿区过关，三次正中得 2 张完美饼。\n累计错过 3 次就要重来。','开始烹饪']
  };
  const button=(id,text,cls='primary')=>'<button id="'+id+'" class="'+cls+'">'+text+'</button>';
  const say=(el,s)=>{if(el.textContent!==s)el.textContent=s;};
  function open(item,ui,qty=1){
    const practice=item==='egg'&&ui.practice;
    const [title,art,goal,baseRule,start]=practice?['接蛋练习','basket','练习 10 秒','接蛋加分，避开炸弹。','开始练习']:info[item];
    const rule=item==='feed'?(qty>1?'限时 12 秒，':'')+'避开青苗和石子，错两次重来。':
      item==='egg'&&Farm.kitchen(Farm.state).growth===2&&Farm.kitchen(Farm.state).breed==='amber'
        ?baseRule.replace('金蛋 +2','金蛋 +3'):baseRule;
    const fishing=item==='fish', recipe=Farm.recipes[item];
    const maxQty=qty;
    const costText=()=>fishing?'':Object.entries(recipe.inputs).map(([k,n])=>Farm.goods[k].name+' × '+n*qty).join('、');
    let game,frame,controller,cost=costText();
    function panel(body,mode){
      ui.modal(title,body,false);
      $('panel').className='minigame '+mode;
    }
    function back(){
      cleanup();game?.abort();ui.back();
    }
    function cleanup(){
      if(item==="egg")DistrictArt.feeding=false;
      cancelAnimationFrame(frame);
      controller?.abort();
    }
    function intro(){
      cost=costText();
      const choose=maxQty===3?button('switchQty','改做 '+(qty===3?2:3)+' 份','sub'):'';
      panel('<div class="intro-art">'+icon(art)+'</div><strong>'+goal+'</strong><p>'+rule+'</p>'+
        '<p class="note">'+(practice?'不耗饲料，不发奖励':fishing?'每竿 1 条 · 免费 · 鲫鱼可交单或直售':
          (item==='pancake'?'每锅 1–2 张': '过关制作 '+(item==='egg'?'1–3 枚蛋':qty+' 份'))+'，消耗 '+cost+'，失败或退出不扣料。')+'</p><div class="actions">'+
        button('leaveGame','返回','sub')+choose+button('startGame',start)+'</div>','brief');
      $('leaveGame').onclick=back;
      if(choose)$('switchQty').onclick=()=>{qty=qty===3?2:3;intro();};
      $('startGame').onclick=begin;
    }
    function finish(s){
      cleanup();
      if(practice){
        panel('<strong>练习结束 · '+s.score+' 分</strong><p>接到 '+s.caught+' 枚蛋，最高连击 '+s.best+'。不耗饲料，不计奖励。</p>'+button('finishGame','回鸡舍'),'brief');
        $('finishGame').onclick=back;return;
      }
      if(!s.reward){
        game.abort();
        const msg=fishing?(s.effect.late?'鱼已经松口啦，浮漂一沉就收线。':'收得太早啦！等浮漂沉下去，看到「收线」再点。'):
          item==='egg'?'接到 '+s.caught+' 枚蛋，碰到 '+s.bombs+' 个炸弹，共 '+s.score+' 分。满 3 分可得鸡蛋。':
          item==='pancake'?'火候还差一点，在指针进入绿色区域时出手。':s.timed&&s.elapsed>=12000?'时间到了，再试一轮吧。':'混进了杂物，再仔细挑一遍吧。';
        panel(icon(art,'big')+'<strong>再试一次吧</strong><p>'+msg+'</p><p class="note">'+(fishing?'可免费再抛一竿':'原料已保留')+'</p>'+
          '<div class="actions">'+button('leaveGame','返回','sub')+button('retryGame','再来一次')+'</div>','brief');
        $('leaveGame').onclick=back;$('retryGame').onclick=begin;
        return;
      }
      const result=game.claim();
      if(!result.ok){
        panel(icon(item,'big')+'<strong>本局尚未入账</strong><p class="warn">'+result.error+'</p>'+
          '<div class="actions">'+button('leaveGame','放弃本局','sub')+button('retrySave','重新保存')+'</div>','brief');
        $('leaveGame').onclick=back;$('retrySave').onclick=()=>finish(s);
        return;
      }
      if(item==='egg')Qingwan.delivered(['egg']);
      SunbayComfort.play(fishing?'water':'done');
      ui.update();
      if(fishing){
        const {order,inventory,unlocks,replaced}=Farm.state;
        const showOrder=unlocks.orders && (!replaced||order.items.fish);
        const detail=order?.items.fish?'摊主订单 · '+Math.min(inventory.fish,2)+' / 2 条':
          !unlocks.orders?'首次扩田后可换鱼单':replaced?'交完手上的单就能换鱼单':'摊主收两条，付 11 金币';
        panel('<div class="intro-art prize">'+icon(item)+'</div><strong class="good">鲫鱼 +1　已入库</strong>'+
          '<p>仓库共 '+inventory.fish+' 条，直售每条 4 金币。<br>'+detail+'</p><div class="actions">'+
          button('finishGame','回小院','sub')+(showOrder?button('fishOrder',replaced?'看订单':'看鱼单','sub'):'')+
          button('castAgain','再抛一竿')+'</div>','brief');
        $('finishGame').onclick=back;
        if(showOrder)$('fishOrder').onclick=ui.order;
        $('castAgain').onclick=begin;
        return;
      }
      const msg=item==='egg'?'接到 '+s.caught+' 枚蛋，碰到 '+s.bombs+' 个炸弹，共 '+s.score+' 分。最高连击 '+s.best+'，亲密 +'+s.hearts+'。':
        item==='pancake'?Farm.grades[s.grade].name+'鸡蛋饼 × '+(s.grade===2?2:1)+' · 每张直售 '+Farm.grades[s.grade].price+' 金币，焖香后入库。':
        recipe.name+' × '+qty+' 已进入'+Farm.stations[recipe.station].name+'队列，完成后自动入库。';
      panel('<div class="intro-art prize">'+icon(item)+'</div><strong class="good">'+
        (item==='egg'?'鸡蛋 × '+s.reward+' 已入库':({feed:'麦粒筛好了',flour:'小麦磨好了',pancake:s.grade===2?'完美翻饼！多做了 1 张':'火候正好！'})[item])+
        '</strong><p>'+msg+'</p><p class="note">已使用 '+cost+'</p>'+button('finishGame',ui.returnLabel||'回到'+Farm.stations[recipe.station].name),'brief');
      $('finishGame').onclick=back;
    }
    function begin(){
      const result=practice?{ok:true,game:{practice:true,...SunbayRound(item,Farm.kitchen(Farm.state),1,true),abort(){}}}:Farm.beginGame(item,qty);
      if(!result.ok){back();ui.toast(result.error);return;}
      ui.update();
      game=result.game;
      if(item==="egg"&&!practice)DistrictArt.feeding=true;
      controller=new AbortController();
      const listen=(node,type,fn)=>node.addEventListener(type,fn,{signal:controller.signal});
      const stage=fishing?'<canvas id="pool" width="2000" height="832"></canvas>'+button('reel','等鱼咬钩','sub'):
        item==='egg'?'<canvas id="catch" width="2000" height="832" aria-label="拖动或点按移动竹篮，也可用左右方向键"></canvas>':
        '<div class="bench"><div id="board"></div><div id="guide"><strong>'+goal+'</strong><p>'+rule+'</p><div id="tools"></div></div></div>';
      panel('<div class="game-info"><span id="score"></span><span id="meter"></span>'+button('pauseGame','暂停','sub')+'</div>'+
        '<div class="game-stage">'+stage+'<div id="breakGame" hidden><strong>休息一下</strong><p>现在退出不会消耗原料，本局进度不保留。</p>'+
        '<div class="actions">'+button('leaveGame','退出本局','sub')+button('continueGame','继续')+'</div></div></div>'+
        '<div class="game-note" id="gameTip">'+(fishing?'等浮漂下沉再收线':item==='egg'?'拖动篮子接蛋　·　鸡蛋 +1　炸弹 −2　·　3 / 7 / 12 分换 1 / 2 / 3 枚蛋':'成功才会使用 '+cost)+'</div>','playing-game');
      const paint=({fish:river,egg:eggs,feed:sieve,flour:mill,pancake:cook})[item](game,listen);
      function pause(value){
        game.pause(value);$('breakGame').hidden=!value;
        $('pauseGame').disabled=value;
        if(value)$('continueGame').focus({preventScroll:true});
        else $('pauseGame').blur();
      }
      $('pauseGame').onclick=()=>pause(true);
      $('leaveGame').onclick=back;$('continueGame').onclick=()=>pause(false);
      listen(document,'visibilitychange',()=>{if(document.hidden)pause(true);});
      listen(window,'blur',()=>pause(true));
      listen(document,'keydown',e=>{if(e.key==='Escape'){e.preventDefault();pause(true);}});
      function loop(){
        const s=game.read();
        if(s.done){finish(s);return;}
        if(!s.paused)paint(s);
        frame=requestAnimationFrame(loop);
      }
      loop();
    }
    intro();
  }
  function river(game,listen){
    const cv=$('pool'), c=cv.getContext('2d'), btn=$('reel');
    c.scale(2,2);
    const pull=()=>{
      game.input('reel');
      const s=game.read();
      if(!s.done && !s.paused)paint(s);
    };
    listen(btn,'click',pull);
    listen(cv,'click',pull);
    const oval=(x,y,a,b,fill,stroke,width=3)=>{
      c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);
      if(fill){c.fillStyle=fill;c.fill();}
      if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke();}
    };
    return paint;
    function paint(s){
      const bite=s.biteIn<=0, t=SunbayComfort.reduced?0:s.elapsed, age=s.elapsed-(s.effect?.at??0);
      say($('score'),'收线 '+s.step+' / 2 次');
      say($('meter'),bite?'鱼咬钩了！':s.step?'鱼在挣扎':'留意浮漂');
      say($('gameTip'),bite?'现在点一下收线！':s.step?'稳住，等它再把浮漂拉下去':'浮漂下沉时，点一次收线');
      say(btn,bite?'收线！':s.step&&age<650?'收住了！':'等鱼咬钩');
      const mode=bite?'primary':'sub';
      if(btn.className!==mode)btn.className=mode;
      sprite(c,'pool',500,417,1002);
      const cast=SunbayComfort.reduced||s.step?1:Math.min(1,age/450);
      const shift=!s.step?0:SunbayComfort.reduced?1:Math.min(1,age/420);
      const x=500-128*shift+Math.sin(t/490)*13, y=221+26*shift;
      const away=Math.min(1,Math.max(0,s.biteIn/1700));
      const dart=s.step?Math.min(1,age/520):1;
      // 鱼身和尾鳍分开摆动。咬钩前探向浮漂，提竿后向岸边移。
      c.save();c.translate(x+70+away*340*dart,y+Math.sin(t/340)*17);
      c.rotate(.1*Math.sin(t/210));c.fillStyle='#04587188';
      c.beginPath();c.moveTo(-77,0);c.bezierCurveTo(-45,-47,15,-26,57,-6);
      const wave=18*Math.sin(t/(bite?60:130));
      c.lineTo(96,wave-22);c.lineTo(88,wave);c.lineTo(96,wave+22);c.lineTo(57,6);
      c.bezierCurveTo(15,26,-45,47,-77,0);c.fill();c.restore();
      if(cast===1)for(let i=0;i<3;i++){
        const u=(t/(bite?705:1630)+i/3)%1;
        c.globalAlpha=(1-u)*.92;
        const r=26+u*(bite?142:78);
        oval(x,y,r,r*.31,null,'#efffff',bite?6:3);
      }
      c.globalAlpha=1;
      const fx=x*cast,fy=y+(1-cast)*170-Math.sin(Math.PI*cast)*225;
      const sink=bite?39:Math.sin(t/240)*4;
      // 竹竿由近及远收细，张线时竿尖弯向水面。
      const tip=76+(bite?27:0)+5*Math.sin(t/300);
      c.lineCap='round';
      for(const [w,col] of [[13,'#733512'],[8,'#dc8732'],[3,'#ffdf78']]){
        c.beginPath();c.moveTo(-10,394);c.quadraticCurveTo(162,96,281,tip);
        c.lineWidth=w;c.strokeStyle=col;c.stroke();
      }
      c.beginPath();c.moveTo(281,tip);c.quadraticCurveTo(fx-65,fy-(bite?101:68),fx,fy-79+sink);
      c.lineWidth=2.5;c.strokeStyle='#fffdeb';c.stroke();
      c.save();c.translate(fx,fy);c.beginPath();c.rect(-50,-160,100,167);c.clip();
      c.translate(0,sink);
      c.fillStyle='#80341b';c.fillRect(-5,-80,10,59);c.fillStyle='#ffc548';c.fillRect(-3,-78,6,52);
      oval(0,-81,8,9,'#ff4222','#853a1f');
      oval(0,-14,23,31,'#fff9d6','#7f3c21',4);
      c.clip();c.fillStyle='#ef4819';c.fillRect(-25,-50,50,30);
      oval(-9,-30,7,5,'#fffbd8');c.restore();
      oval(fx,fy+5,26,5,null,'#e7ffff',3);
      if(bite){
        c.beginPath();c.arc(x,y-25,75,-Math.PI/2,Math.PI*(2*s.remaining-.5));
        c.lineWidth=10;c.strokeStyle='#ffeb57';c.stroke();
        c.font='1000 76px system-ui';c.textAlign='center';c.lineWidth=10;c.strokeStyle='#963e11';
        c.strokeText('!',x+28,y-28);c.fillStyle='#fff987';c.fillText('!',x+28,y-28);
      }
    }
  }
  function eggs(game,listen){
    const cv=$('catch'),c=cv.getContext('2d');
    c.scale(2,2);
    let finger;
    function move(e){
      const r=cv.getBoundingClientRect();
      game.input('move',(e.clientX-r.x)*1000/r.width);
    }
    listen(cv,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      e.preventDefault();finger=e.pointerId;cv.setPointerCapture(finger);move(e);
    });
    listen(cv,'pointermove',e=>{if(e.pointerId===finger)move(e);});
    listen(cv,'lostpointercapture',()=>{finger=null;});
    listen(document,'keydown',e=>{
      if(!['ArrowLeft','ArrowRight'].includes(e.key))return;
      e.preventDefault();game.input('move',game.read().basket+(e.key==='ArrowLeft'?-94:94));
    });
    return s=>{
      say($('score'),'得分 '+s.score+'　炸弹 '+s.bombs+'　可得 '+s.earned+' 枚');
      const next=[3,7,12][s.earned];
      say($('gameTip'),'连击 '+s.combo+'　·　'+(next?'再得 '+(next-s.score)+' 分多拿 1 枚蛋':
        s.score<20?'冲到 20 分加亲密':'20 分达成，守住奖励')+(s.shield?'　·　护盾就绪':'　·　红色预警躲炸弹'));
      say($('meter'),'剩余 '+Math.ceil(((game.practice?10000:30000)-s.elapsed)/1000)+' 秒');
      sprite(c,'henhouse',500,416,1000);
      c.save();c.shadowColor='#6735079c';c.shadowBlur=7;c.shadowOffsetY=4;
      if(s.warning){
        c.save();c.translate(s.warning,88);c.fillStyle='#b42515';c.strokeStyle='#fff3ab';c.lineWidth=4;
        c.beginPath();c.arc(0,0,27,0,Math.PI*2);c.fill();c.stroke();
        c.font='1000 42px system-ui';c.textAlign='center';c.fillStyle='white';c.fillText('!',0,15);c.restore();
      }
      for(const d of s.falling){
        c.save();c.translate(d.x,d.y);
        if(!SunbayComfort.reduced)c.rotate(Math.sin(d.y*.037)*.16);
        if(d.gold){c.shadowColor='#ffd322';c.shadowBlur=32;
          c.fillStyle='#ffdb37';c.beginPath();c.ellipse(0,0,33,39,0,0,Math.PI*2);c.fill();
          c.filter='sepia(1) saturate(5) brightness(1.2)';}
        sprite(c,d.bomb?'bomb':'egg',0,d.bomb?33:28,d.bomb?76:54,76);c.restore();
      }
      sprite(c,'basket',s.basket,414,164,100);c.restore();
      if(s.effect){
        const u=(s.elapsed-s.effect.at)/590;
        if(u<1){
          c.save();c.globalAlpha=1-u*u;c.textAlign='center';c.lineWidth=7;c.lineJoin='round';
          c.font='1000 50px system-ui';c.strokeStyle='#58280f';c.fillStyle=s.effect.bomb?'#ff826a':'#fff482';
          const text=s.effect.points<0?'−2':s.effect.points?'+'+s.effect.points:'挡住！',y=316-(SunbayComfort.reduced?0:u*64);
          c.strokeText(text,s.effect.x,y);c.fillText(text,s.effect.x,y);c.restore();
        }
      }
    };
  }
  function sieve(game,listen){
    const grains=game.read().grain;
    $('board').className='sieve';
    $('board').innerHTML=grains.map((k,i)=>'<button class="kernel" aria-label="'+(k==='wheat'?'金色麦穗':k==='shoot'?'青苗':'小石子')+'" id="grain-'+i+'">'+(k==='pebble'?'<i class="pebble"></i>':icon(k))+'</button>').join('');
    Qingwan.icons($('board'));
    for(let i=0;i<grains.length;i++){
      const b=$('grain-'+i);
      listen(b,'click',()=>{
        if(game.read().paused)return;
        game.input('pick',i);b.disabled=true;b.textContent=grains[i]==='wheat'?'✓':'×';
      });
    }
    $('tools').innerHTML=icon('wheat')+' → '+icon('feed');
    Qingwan.icons($('tools'));
    return s=>{say($('score'),'已拣 '+s.step+' / 5 束');say($('meter'),(s.timed?Math.ceil((12000-s.elapsed)/1000)+' 秒　':'')+'误选 '+s.miss+' / 2');};
  }
  function mill(game,listen){
    const board=$('board');
    board.className='millwheel';
    board.innerHTML=icon('stone')+['右','下','左','上'].map((d,i)=>'<button aria-label="向'+d+'" id="quarter-'+i+'" class="quarter">●</button>').join('');
    Qingwan.icons(board);
    $('tools').innerHTML='<div class="turn-track"><i></i></div><b></b>';
    board.insertAdjacentHTML('beforeend','<span class="grainFlow"><i></i><i></i><i></i></span>');
    $('tools').insertAdjacentHTML('beforeend','<span class="mealBag">'+icon('flour')+'</span>');
    Qingwan.icons($('tools'));
    const disk=board.querySelector('canvas');
    let finger;
    function turn(e){
      const r=disk.parentNode.getBoundingClientRect(),x=e.clientX-r.x-r.width/2,y=e.clientY-r.y-r.height/2;
      if(Math.hypot(x,y)<r.width*.09)game.input('release');
      else game.input('turn',Math.atan2(y,x));
    }
    listen(board,'pointerdown',e=>{
      if(!e.isPrimary||e.button!==0)return;
      finger=e.pointerId;board.setPointerCapture(finger);
      const b=e.target.closest('button');
      if(b)game.input('quarter',Number(b.id.slice(-1)));
      turn(e);paintMill(game.read());
    });
    listen(board,'pointermove',e=>{if(finger===e.pointerId)turn(e);});
    listen(board,'lostpointercapture',()=>{finger=null;game.input('release');});
    listen(board,'click',e=>{
      if(e.detail===0 && e.target.matches('button'))game.input('quarter',Number(e.target.id.slice(-1)));
    });
    return paintMill;
    function paintMill(s){
      const q=Math.floor(s.angle/(Math.PI/2)+1e-6);
      say($('score'),'转磨 '+Math.floor(q/4)+' / 3 圈');say($('meter'),Math.floor(s.angle/(6*Math.PI)*100)+' %');
      board.style.setProperty('--meal',Math.min(1,s.angle/(6*Math.PI)));
      $('tools').style.setProperty('--fill',Math.round(s.angle/(6*Math.PI)*100)+'%');
      disk.style.transform='rotate('+s.angle+'rad)';
      for(let i=0;i<4;i++)$('quarter-'+i).classList.toggle('next-turn',i===(q+1)%4);
      $('tools').querySelector('i').style.width=s.angle/(6*Math.PI)*100+'%';
      say($('tools').querySelector('b'),'下一步向'+['右','下','左','上'][(q+1)%4]+'转');
    };
  }
  function cook(game,listen){
    $('board').innerHTML='<canvas id="skillet" width="1100" height="860"></canvas>';
    const c=$('skillet').getContext('2d');c.scale(2,2);
    $('tools').innerHTML='<div id="heat"><i></i><b></b></div>'+button('hitHeat','下糊');
    const btn=$('hitHeat'),zone=$('heat').querySelector('i'),needle=$('heat').querySelector('b');
    listen(btn,'click',()=>game.input('heat'));
    return s=>{
      const step=s.step,age=s.elapsed-(s.effect?.at??-1000);
      say($('score'),'火候 '+step+' / 3 步　正中 '+s.precise+' 次');say($('meter'),'失手 '+s.miss+' / 3');
      say(btn,['下糊','翻面','出锅'][step]);
      const canDouble=!s.miss && s.precise===step;
      say($('guide').querySelector('p'),canDouble?'三次正中深绿，得 2 张完美饼。\n浅绿也能过关。':'本锅可做 1 张'+(s.miss?'普通':'优秀')+'饼。\n累计失手 3 次要重来。');
      say($('gameTip'),age<470?(s.effect.good?'这步完成！':'偏离绿区，再试试'):
        (canDouble?'瞄准深绿色，点「':'指针到绿色区域时点「')+btn.textContent+'」');
      zone.style.left=100*(s.target-s.radius)+'%';zone.style.width=200*s.radius+'%';
      needle.style.left=100*s.pointer+'%';
      c.clearRect(0,0,550,430);sprite(c,'pan',275,420,550,413);
      if(step===0){
        c.save();c.globalAlpha=.4;sprite(c,'egg',168,270,88);sprite(c,'flour',265,264,102);c.restore();return;
      }
      if(step===1 && age<400 && !SunbayComfort.reduced){
        c.save();c.strokeStyle='#f6bb47';c.lineWidth=22;c.lineCap='round';
        c.beginPath();c.moveTo(150,36);c.quadraticCurveTo(183,105,188,202);c.stroke();
        c.translate(127,78);c.rotate(.42);sprite(c,'flour',0,0,110);c.restore();
      }
      const flip=!SunbayComfort.reduced&&step===2&&s.effect?.good&&age<420?Math.PI*age/420:0;
      c.save();c.translate(189,219-Math.sin(flip)*68);c.scale(1,Math.max(.14,Math.abs(Math.cos(flip))));
      if(step===1 && !SunbayComfort.reduced){
        const pour=Math.min(1,.35+age/500);c.scale(pour,pour);
      }
      const g=c.createRadialGradient(-36,-40,5,0,0,147);
      g.addColorStop(0,'#fff6bc');g.addColorStop(.84,step===1?'#ffd866':'#ffb028');g.addColorStop(1,'#c4611c');
      c.beginPath();c.arc(0,0,146,0,Math.PI*2);c.fillStyle=g;c.fill();c.clip();
      for(let j=0;j<95;j++){
        c.save();c.rotate(j*2.39996);c.translate(135*Math.sqrt(j/95),0);
        if(j%4===0){c.fillStyle='#518633';c.fillRect(-6,-4,15,9);}
        else{c.beginPath();c.ellipse(0,0,3+j%8,3+j%4,0,0,2*Math.PI);c.fillStyle=step===1?'#fff5ae':'#b957128c';c.fill();}
        c.restore();
      }
      if(!SunbayComfort.reduced)for(let i=0;i<12;i++){
        const f=(s.elapsed/850+i*.29)%1;
        c.strokeStyle='rgba(255,253,205,'+(1-f)+')';c.lineWidth=2.6;
        c.beginPath();c.arc(Math.cos(i*2)*109,Math.sin(i*2)*109,2+f*8,0,Math.PI*2);c.stroke();
      }
      c.restore();
    };
  }
  window.SunbayGames=Object.freeze({open});
})();

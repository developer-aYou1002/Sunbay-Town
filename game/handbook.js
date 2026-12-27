// 提示按当前进度计算，手册只负责带路，交易仍在原界面确认。
'use strict';
window.SunbayHandbook=({refresh,success,farm,scene,market,art,act,on,modal,close,toast,order,expand,workshop,warehouse,select,play,settings})=>{

  const $=id=>document.getElementById(id);
  const chapters=[['wheat','木匠首单'],['shovel','扩田'],['mill','做热饼'],['cosmos','修桥开集'],['tram','轻轨通车']];
  function stage(s){
    return !s.completed?0:!s.unlocks.orders?1:!s.town.bridge&&!s.inventory.pancake?2:
      !s.town.baker?3:farm.street(s).stage<5?4:5;
  }
  function journal(message=''){
    const s=farm.state,day=farm.today(),got=(s.life.giftDay??-1)>=day;
    const goals=[['交出首单',s.completed],['首次扩田',s.plots.length>3],['修好旧桥',s.town.bridge],
      ['首束鲜花',farm.garden(s).delivered],['轻轨通车',farm.street(s).stage>=5]];
    modal('小镇日记','<div class="milestones">'+goals.map(([name,done])=>
      '<span class="'+(done?'good':'')+'">'+(done?'✓ ':'○ ')+name+'</span>').join('')+'</div>'+
      '<p class="note" role="status">'+(message||'每日礼按本地日期更新，首单后每天可领 1 金币。')+'</p>'+
      '<div class="actions">'+act('taskBack','回任务','sub')+(!$('festival').hidden?act('fairJump','丰收节','sub'):'')+
      act('dailyGift',!s.completed?'首单后开启':got?'今天已领':'领取 1 金币')+'</div>');
    $('dailyGift').disabled=got||!s.completed;
    $('dailyGift').dataset.day=day;
    on('dailyGift',()=>{
      if(success(farm.collectDaily(day)))journal('每日礼 · 金币 +1　余额 '+farm.state.coins);
    });
    on('taskBack',guide);
    if($('fairJump'))on('fairJump',()=>$('festival').click());
    refresh(()=>journal());
  }
  function guide(){
    const s=farm.state,i=stage(s),stock=s.inventory;
    const field=(crop='wheat')=>{if(scene.inside())market.destination('return');close();scene.reset();select(crop);};
    const marketSite=id=>()=>{market.destination('market');market.destination(id);};
    const build=()=>{market.travel('street');market.book();};
    const target=()=>{
      if(!i){
        const n=Math.max(0,s.order.items.wheat-stock.wheat);
        const growing=s.plots.filter(t=>t?.crop==='wheat');
        if(n&&growing.length>=n)return ['收麦交给木匠','麦子种够了。等穗子变成金黄色再滑收，轻点幼苗只能浇水。','去收麦',()=>field()];
        return ['给木匠送 '+s.order.items.wheat+' 份麦，赚 30 金币',n?'还差 '+n+' 份。沿菱形田滑种免费麦，10 秒后再滑一次收获。多种的麦能建磨坊。':'麦子齐了！点左边的订单，核对货物再交给木匠。',
          n?'去麦田':'看首单',n?()=>field():order];
      }
      if(i===1)return ['开出第 '+(s.plots.length+1)+' 格，解锁工坊',s.coins>=farm.expandCost(s)?'右下角点「扩田」。花 '+farm.expandCost(s)+' 金币开田，剩 '+(s.coins-farm.expandCost(s))+' 金币。':
        '还差 '+(farm.expandCost(s)-s.coins)+' 金币。种免费麦，收进仓库卖，每份 2 金币。','看扩田',expand];
      if(i===2){
        const {mill,coop,stove}=s.workshops;
        const feed=stock.feed||mill?.some(job=>job.item==='feed');
        const station=!mill?'mill':!coop||!stock.egg?(feed?'coop':'mill'):!stock.flour?'mill':'stove';
        const {cost,reserve,qty,field:planted,missing}=farm.workshopBudget(s);
        const extra=missing>planted?'再种 '+(missing-planted)+' 格。':missing?'田里够了，等收麦。':'';
        const help=qty?'建造还差 '+(cost-s.coins)+' 金币。留 '+reserve+' 份麦，卖 '+qty+' 份。'+extra:
          '磨坊筛两份饲料，一份建鸡舍，一份接蛋。再磨一份面粉，去灶台烙饼。';
        if(stove?.length)return ['等热饼焖香','焖好自动进仓库，再去桥头交午餐。','去桥头',()=>market.destination('bridge')];
        if(qty)return ['筹齐工坊建造费',help,missing?'去麦田':'去仓库',missing?()=>field():warehouse];
        if(missing)return ['备好鸡蛋和面粉','还需要 '+missing+' 份小麦。'+extra,'去麦田',()=>field()];
        return ['备好鸡蛋和面粉',help,'去'+farm.stations[station].name,()=>workshop(station)];
      }
      if(!s.town.bridge)return ['把热饼送到旧桥','给修桥队一张鸡蛋饼，收 30 金币。跟花车过桥，集市就开张了。','去桥头',()=>market.destination('bridge')];
      if(!s.town.vendor&&!stock.cosmos){
        const planted=s.plots.some(p=>p?.crop==='cosmos');
        return ['种花迎接新邻居','两包波斯菊够迎接摊主和第一班游客。回院种下，15 秒后收花。',
          planted?'回院收花':farm.packets(s)?'去种花':'看花摊',planted||farm.packets(s)?()=>field('cosmos'):marketSite('stall')];
      }
      if(!s.town.vendor)return ['欢迎摊主入住','去集市的蓝门小楼送一束花。之后修复喷泉，花种就半价了。','去小楼',marketSite('lodging')];
      if(!s.town.fountain)return ['让广场喷泉通水','准备 12 金币。修好后再给面点师送一份面粉。','去喷泉',marketSite('fountain')];
      if(!s.town.baker)return ['请面点师搬来','带一份面粉去蓝门小楼，收下乔迁饼。两户到齐后去站前街。',stock.flour?'去小楼':'去磨坊',
        stock.flour?marketSite('lodging'):()=>{if(scene.inside())market.destination('return');workshop('mill');}];
      if(farm.street(s).stage===6)return ['轻轨通车，温室通电！','跨镇每单多赚 6 金币。温室育麦只需 6 秒，去办丰收节吧！','看建设册',build];
      return [i===5?'两岸通车了！':'把轻轨开到晴湾',i===5?'跨镇每单多赚 6 金币。还可以建电站、交街坊委托、开丰收节。':
        '温室免费育麦，商街收麦。用一束花迎客，再从货栈发一单，就能开通轻轨。','看建设册',build];
    };
    const [name,desc,label,go]=target();
    const g=farm.garden(s);
    const flowerTask=!g.stage?'领花房图纸':g.stage===1?'建玻璃花房':g.wraps.some(Boolean)?'去交花':g.delivered?'花束订单':farm.made(g)?'交首束花':'种花与扎花';
    modal('小镇手册 · '+i+' / 5','<div class="trailMap">'+chapters.map(([img,text],j)=>
      '<div class="'+(j<i?'past':j===i?'here':'')+'">'+art(img)+(j<i?'✓ ':'')+text+'</div>').join('')+'</div>'+
      '<div class="task"><strong>'+name+'</strong><p>'+desc+'</p></div>'+
      '<p class="note">拖空地平移，双指缩放。右上角复位，'+(SunbayComfort.options.tips?'点顶部提示看手册。':'设置里可重开提示。')+'</p>'+
      '<div class="actions">'+act('wander',s.completed?'自己逛逛':'暂时收起','sub')+(!s.completed?act('skipIntro',SunbayComfort.options.tips?'跳过引导':'恢复引导','sub'):'')+act('journal',s.completed&&(s.life.giftDay??-1)<farm.today()?'日记 · 可领':'日记','sub')+(s.town.bridge?act('flowerTask',flowerTask,'sub'):'')+act('nextTask',label)+'</div>');
    $('panel').classList.add('wide','handbook');
    if(s.town.bridge)on('flowerTask',()=>{
      if(!g.stage)return market.destination('restock');
      if(g.stage===2&&g.wraps.some(Boolean)){
        market.travel('market');return market.flowerOrders();
      }
      if(scene.inside())market.travel('');
      scene.focus(s.layout.sites.glass,1.08);workshop('glass');
    });
    refresh(guide);
    if(!s.completed)on('skipIntro',()=>{
      const saved=SunbayComfort.toggle('tips');
      close();
      $('hint').hidden=!SunbayComfort.options.tips;
      toast(!saved?'偏好仅本页生效':SunbayComfort.options.tips?'已恢复引导':'已跳过，设置 → 新手提示可恢复');
    });
    on('journal',()=>journal());on('wander',close);on('nextTask',()=>{if(farm.state!==s)return guide();go();});
  }
  const summary=s=>s?(s.hero==='girl'?'女':'男')+'主角 · '+s.level+' 级 · '+s.plots.length+' 格 · '+s.coins+' 金币':'格式异常，保留原文';
  const stock=s=>'仓库 '+Object.values(s.inventory).reduce((a,b)=>a+b,0)+' 件 · 田里 '+s.plots.filter(Boolean).length+' 格';
  function download(text,kind){
    if(SunbayDevice.android)return SunbayDevice.file({action:'export',text,kind},result=>{
      if(result.error)toast(result.error,3600);
      else if(result.saved)toast('已导出'+kind+'文件');
      else if(result.cancel)toast('已取消导出');
    });
    const a=document.createElement('a');
    const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    a.href=url;a.download='晴湾小镇-'+kind+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.json';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),60000);
  }
  function saves(){
    const ledger=farm.ledger();
    if(!ledger.ok)return toast(ledger.error,3400);
    const {entries}=ledger,cur=entries.current;
    const row=(id,name)=>{
      const entry=entries[id];
      return '<div class="line saveLine"><div>'+name+'<small>'+(!entry?'空位':summary(entry.data))+'</small></div>'+
        (entry?act('export-'+id,entry.data?'导出':'下载原文','sub'):'')+
        (id==='current'?(entry?.data?act('pin','备份'):''):entry?.data?act('restore-'+id,'恢复'):'')+'</div>';
    };
    modal('晴湾存档簿',row('current','当前进度')+row('manual','手动备份')+row('auto','替换前自动备份')+
      (entries.damaged?row('damaged','异常原档'):'')+
      '<p class="note">'+(SunbayDevice.android?'应用与浏览器':'浏览器与应用')+'各自保存。换端时先导出，再到另一端导入。<br>支持 v1 至 v9 原始 JSON，限 512 KB。导入前可预览。</p>'+
      '<input hidden type="file" accept=".json,application/json" id="saveFile">'+
      '<div class="actions">'+act('backSave','返回','sub')+act('importFile','导入文件')+(cur?.data?act('bundle','导出合集','sub'):'')+'</div>');
    $('panel').classList.add('wide','saves');
    on('backSave',farm.state?settings:close);
    if($('bundle'))on('bundle',()=>{
      const result=ledger.bundle();
      if(!result.ok)return toast(result.error,3200);
      download(result.text,'存档合集');
    });
    for(const [id,entry] of Object.entries(entries)){
      on('export-'+id,()=>download(entry.raw,entry.data?'存档':'异常原文'));
      if($('restore-'+id))on('restore-'+id,()=>preview(entry.raw,'恢复'));
    }
    function confirm(title,info,action,label){
      modal(title,info+'<div class="actions">'+act('cancelFile','取消','sub')+act('acceptFile',label)+'</div>');
      $('panel').classList.add('wide','saves');
      on('cancelFile',saves);on('acceptFile',action);
      $('cancelFile').focus({preventScroll:true});
    }
    if(cur?.data)on('pin',()=>confirm('建立手动备份','<strong>'+summary(cur.data)+'</strong><p>'+
      (entries.manual?'会替换手动备份。原备份可先返回导出。':'可随时从标题页恢复。')+'</p>',()=>{
        const result=ledger.pin();
        if(!result.ok)return toast(result.error,3400);
        saves();toast('手动备份已保存');
      },'确认备份'));
    function preview(text,verb){
      const all=ledger.unpack(text);
      if(all){
        if(!all.ok)return toast(all.error,3200);
        const names=['当前进度','手动备份','自动备份'];
        modal('选择一份进度',all.plans.map((p,i)=>p?
          '<div class="line saveLine"><div>'+names[i]+' · v'+p.source+'<small>'+summary(p.data)+' · 在田 '+p.data.plots.filter(Boolean).length+' · 订单 '+p.data.completed+'</small></div>'+act('slot-'+i,'预览','sub')+'</div>':'').join('')+
          '<p>只恢复选中进度，保留本机手动备份。</p>'+act('cancelFile','取消','sub'));
        $('panel').classList.add('wide','saves');
        on('cancelFile',saves);
        all.plans.forEach((p,i)=>{if(p)on('slot-'+i,()=>preview(all.slots[i],verb))});
        return;
      }
      const plan=ledger.preview(text);
      if(!plan.ok)return toast(plan.error,3600);
      const s=plan.data;
      confirm(verb+'存档 · v'+plan.source+(plan.source<9?' → v9':''),
        '<strong>'+summary(s)+'</strong><p>'+farm.suits[farm.outfit(s)]+' · 已交 '+s.completed+' 单 · '+(s.town.bridge?'已开集':'未修桥')+
        ' · 站前街 '+farm.street(s).stage+' / 6<br>'+stock(s)+'</p>'+
        '<p class="note">'+(cur?'现有进度　'+summary(cur.data)+(cur.data?'<br>'+stock(cur.data):'')+'<br>':'')+
        (cur?.data?'替换前会更新自动备份，手动备份保留。':cur?'确认后会单独保留异常原档。':'确认后搬入小院。')+'</p>',()=>{
          const result=plan.apply();
          if(!result.ok)return toast(result.error,3600);
          play(result);toast(verb+'成功 · '+result.state.coins+' 金币');
        },'确认'+verb);
    }
    const file=$('saveFile');
    on('importFile',()=>{
      if(!SunbayDevice.android)return file.click();
      SunbayDevice.file({action:'import'},result=>{
        if(!file.isConnected)return;
        if(result.error)toast(result.error,3600);
        else if(result.cancel)toast('已取消导入，进度未变');
        else if(typeof result.text==='string')preview(result.text,'导入');
      });
    });
    file.onchange=async()=>{
      const item=file.files[0];file.value='';
      if(!item)return;
      if(item.size>524288)return toast('文件超过 512 KB，请选择晴湾小镇存档。');
      try{
        const text=await item.text();
        if(file.isConnected)preview(text,'导入');
      }catch{if(file.isConnected)toast('文件读取失败，请重新选择。');}
    };
  }
  return {guide,saves,journal};
};

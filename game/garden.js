'use strict';
// 花盆只在播种和采摘时写入，成熟时间由播种时刻计算。
window.GlassGarden=({farm,art,act,on,modal,close,toast,success})=>{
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
  function render(){
    const s=farm.state,g=farm.garden(s);
    const seeds=farm.blooms.map((b,k)=>'<button aria-pressed="'+(seed===k)+'" id="bloom-'+k+'">'+flower(k)+
      '<span>'+b.name+' · 存'+g.stems[k]+'<small>'+b.seconds+'秒 · '+(g.gifts?'赠种':b.price+'金币')+'</small></span></button>').join('');
    const shelf=g.pots.map((p,i)=>'<button id="pot-'+i+'">'+(p?'':'<b>＋</b><span>种'+farm.blooms[seed].name+'</span>')+'</button>').join('');
    modal('玻璃花房 · '+(g.pots.length===3?'初级':'双层花架'),
      '<div class="glassView"><div class="glassSeeds">'+seeds+'</div><div class="glassRack">'+shelf+'</div></div>'+
      '<div class="glassTools"><span>'+s.coins+' 金币 · '+(g.gifts?'赠种余 '+g.gifts+' 次':g.pots.every(Boolean)?'花盆已满':'选花种，点空盆')+'</span>'+
      (g.pots.length===3?act('addRack','加花架','sub'):'')+act('leaveGlass','回小院','sub')+'</div>');
    $('panel').classList.add('wide','greenhouse');
    second=-1;tick();on('leaveGlass',close);
    farm.blooms.forEach((_,k)=>on('bloom-'+k,()=>{seed=k;render()}));
    g.pots.forEach((p,i)=>on('pot-'+i,()=>{
      if(!p)return use(g,'已种下'+farm.blooms[seed].name,'sow',i,seed);
      if(farm.ripens(p)>Date.now())return toast('还要 '+Math.ceil((farm.ripens(p)-Date.now())/1000)+' 秒，离开后也会生长');
      use(g,farm.blooms[p.kind].name+' +1 · 已放入花篮','pick',i);
    }));
    if($('addRack'))on('addRack',()=>{
      modal('添置花架','<strong>3 盆 → 6 盆</strong><p>原来的花继续生长。需要 20 金币，现有 '+s.coins+'。</p>'+
        '<div class="actions">'+act('backRack','返回','sub')+act('buyRack','确认升级')+'</div>');
      on('backRack',render);on('buyRack',()=>use(g,'双层花架已装好','rack'));
    });
  }
  return {open,tick};
};

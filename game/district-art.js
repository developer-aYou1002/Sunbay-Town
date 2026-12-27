// 晴湾新生：原画底部中心对应世界坐标的承重点，画布内每 120 单位为一幅原画。
window.DistrictArt=(()=>{
  const art=TownArt;
  const images={};
  const atlases=['coop','mill','home'];
  const files=["bakery.webp","flora.webp","plaza.webp","foundations.webp","stops.webp","transit.webp"].concat(atlases.flatMap(id=>[1,2,3,4,5].map(n=>id+n+'.webp')));
  function init(all){Object.assign(images,all);for(const name of files)images[name.slice(0,-5)]=all[name]}
  function band(c,img,lo,hi,alpha){
    const h=120*img.height/img.width;
    c.save();c.globalAlpha*=alpha;
    c.drawImage(img,0,img.height*lo,img.width,img.height*(hi-lo),-60,-h*(1-lo),120,h*(hi-lo));c.restore();
  }
  function light(c,x,y,r,power,color='#fff392'){
    c.save();c.globalAlpha*=power;
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color);g.addColorStop(1,'transparent');
    c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);c.restore();
  }
  const steps=[.353,.43,.335,.35,.4];
  art.register('home',(c,l,t,{behind=false,reduced=false})=>{
    const img=images['home'+l],h=120*img.height/img.width;
    band(c,img,0,.46,behind?.26:1);
    band(c,img,.46,.84,behind?.39:1);
    band(c,img,.84,1,behind?.74:1);
    if(behind)return;
    const door=120*(steps[l-1]-.5);
    if(Farm.sky().phase>=2)light(c,door,-h*.28,11,.42);
    if(l>=4){
      const pulse=reduced?.42:.46+.28*Math.sin(t/560);
      light(c,l===5?0:9,-h*(l===5?.84:.88),7,pulse,'#79ffff');
    }
  });
  function home(s,layout,force){
    const l=force||art.rank('home',Homestead.look(layout)),img=images['home'+l];
    s.rank=l;s.size=(layout.court?[318,394,429,448,466]:[290,336,380,397,415])[l-1];
    s.height=s.size*img.height/img.width;
    s.offset=layout.court?-40+(.5-steps[l-1])*s.size:0;
  }
  function drawHome(c,s,t,fade,reduced){
    c.save();c.globalAlpha=fade===.32?1:fade;
    art.paint(c,'home',s.rank,s.offset,6,s.size,t,{behind:fade===.32,reduced});
    const l=Farm.state.layout;
    if(l.terrace&&s.rank>=3)for(const dx of [-65,68])Qingwan.sprite(c,l.terrace===1?'flowers':'gateLight',dx,-s.height*.42,38);
    c.restore();
  }
  function oval(c,x,y,w,h,color){
    c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);c.fillStyle=color;c.fill();
  }
  function bar(c,x,y,w,h,color,r=2){
    c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill();
  }
  function line(c,x,y,X,Y,w,color){
    c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function conveyor(c,x,y,w,t,active){
    bar(c,x,y,w,5,'#693d27');bar(c,x+1,y+1,w-2,3,'#385a66');
    for(let i=0;i<w-3;i+=4)bar(c,x+1+i+(active?t/140%3:0),y+1,1,3,'#eab260');
  }
  function arm(c,x,y,t,active){
    const a=active?Math.sin(t/470):0;
    const X=x+7+a*3,Y=y-11;
    for(const [w,col] of [[5,'#803d14'],[3.6,'#ffbb32']]){
      line(c,x,y,X,Y,w,col);line(c,X,Y,X+8,Y+5+a*3,w,col)
    }
    oval(c,X,Y,2.5,2.5,'#285266');oval(c,X,Y,1.2,1.2,'#66fff9');
    line(c,X+8,Y+5+a*3,X+8,Y+8+a*3,2,'#356279');
  }
  // 轮心、椭圆半轴，按各张原画单独标定。
  const hubs=[[41,-29,16,20],[43,-24,15,21],[42,-18,12,15],[46,-22,12,19],[44,-23,12,19]];
  art.register('mill',(c,l,t,{job,reduced,done})=>{
    const active=!!job&&!reduced;
    band(c,images['mill'+l],0,1,1);
    const [x,y,rx,ry]=hubs[l-1],rim=l>=4?'#509aa2':'#a25b24';
    c.save();c.translate(x,y);c.scale(rx,ry);
    const metal=c.createLinearGradient(-1,-1,.9,1);
    [l>=4?'#38eaf0':'#ffd363','#633315','#ffdc89','#944514','#fbc157'].forEach((col,i)=>metal.addColorStop(i/4,col));
    oval(c,0,0,1,1,metal);oval(c,0,0,.88,.88,l>=4?'#174351':'#612e10');
    c.rotate(active?t/760:0);
    for(let i=0;i<10;i++){
      c.rotate(Math.PI/5);
      line(c,0,.03,.92,.03,.19,'#381f13');line(c,0,0,.92,0,.145,rim);line(c,.28,-.025,.88,-.025,.047,l>=4?'#8affff':'#ffd06a');
      line(c,.99,-.085,.99,.085,.135,'#efab46');
    }
    c.restore();
    oval(c,x-1,y,5,6,'#6c351e');oval(c,x,y,4,5,'#7c3918');oval(c,x,y,3,4,'#ffb634');oval(c,x,y,1.5,2,'#695035');
    if(l>1){
      bar(c,-44,-15,12,11,'#965023');bar(c,-46,-17,16,4,'#ffca73');
      for(let i=0;i<4;i++)oval(c,-43+i*3,-17-(active?((t/145+i)%3):0),1.6,1.2,'#ffe883');
    }
    if(l>=3)conveyor(c,-49,-7,22,t,active);
    if(l===5)arm(c,-51,-9,t,active);
    if(job||done){
      bar(c,-19,-9,12,5,'#553516');
      bar(c,-18,-8,10,3,done&&!job?'#84f8a4':'#ffc847');
      if(active)for(let i=0;i<4;i++)oval(c,x+rx+Math.sin(i+t/449)*3,y+ry-8+(i*3+t/65)%11,1,1.5,'#bdfaff');
    }
  });
  function fence(c,x,y,X,Y,white){
    const color=white?'#fff0bf':'#e9a24b';
    for(const lift of [3,7]){
      line(c,x,y-lift,X,Y-lift,3,'#9a5b28');
      line(c,x,y-lift-1,X,Y-lift-1,1.7,color);
    }
    for(let i=0;i<=4;i++){
      const a=x+(X-x)*i/4,b=y+(Y-y)*i/4;
      bar(c,a-2,b-12,4,13,'#9f5b2d');bar(c,a-1.6,b-12,3,11,color);
      oval(c,a,b-11,2.1,1.8,'#ffca55');
    }
  }
  // 每只鸡占一条活动带。远景只降低采样频率，拉近时仍用同一个时钟。
  function flock(l,t,{job,reduced,far,night}={}){
    const time=reduced?0:far?Math.floor(t/200)*200:t;
    return Array.from({length:Math.min(l+1,5)},(_,i)=>{
      const u=(time/(9500+i*470)+i*.23)%1;
      const rest=night&&!job,drink=!job&&u>.52&&u<.81;
      const action=rest?'roost':drink?'drink':'forage';
      const step=rest?0:Math.sin(2*Math.PI*u);
      const x=[-21,-6,6,18,29][i]+step*1.5;
      const bank=Math.min(1,Math.max(0,Math.min(u-.32,1-u)*4.4));
      const y=rest?-30:-24+bank*6+Math.cos(2*Math.PI*u)*1.4;
      return {i,x,y,action,d:i===0?1:drink||i===4?-1:step>0?-1:1,
        peck:rest?0:Math.max(0,Math.sin(time/(job?105:180)+i)),
        walk:rest||reduced||drink?0:Math.sin(time/110+i)};
    });
  }
  art.register('coop',(c,l,t,{job,done,reduced,far,night})=>{
    const img=images['coop'+l],h=120*img.height/img.width;
    job=job||DistrictArt.feeding;
    const cut=[.56,.53,.50,.54,.52][l-1],y=-h*(1-cut);
    // 截止到原画的房体底缘。整块活动草地和前栏独立，旧图中的鸡群和投影都不参与绘制。
    oval(c,0,-22,57,23,'#85572d');oval(c,0,-24,57,23,'#699634');
    const grass=c.createLinearGradient(0,-39,0,-6);grass.addColorStop(0,'#81ab36');grass.addColorStop(1,'#c1e757');
    oval(c,0,-25,55,22,grass);
    for(let i=0;i<56;i++){
      const a=i*2.4,r=Math.sqrt(i/56);
      oval(c,52*r*Math.cos(a),-24+19*r*Math.sin(a),1.3,.56,i%2?'#d9f26f':'#70a831');
    }
    c.save();c.translate(0,-35-y);band(c,img,0,cut,1);c.restore();
    bar(c,-39,-36,78,3,'#9c5423');bar(c,-38,-36,76,1.4,'#ffcd7f');
    for(let i=0;i<3;i++)bar(c,-17-i,-35+i*2,15+i*2,2.5,i%2?'#c67d33':'#ffcd6a');
    const active=job&&!reduced;
    if(l>1){fence(c,-54,-23,-35,-36,l>=3);fence(c,54,-23,35,-36,l>=3)}
    bar(c,-42,-29,12,10,'#a25b2d');oval(c,-36,-29,6.2,2.5,'#713617');
    oval(c,-36,-29,5,1.9,job?'#ffe677':'#cf953a');
    for(const j of [-27,-22])bar(c,-42,j,12,1.5,'#59787d');
    for(let i=0;i<Math.min(l,3);i++){
      const x=13+i*10;
      bar(c,x,-42,10,11,'#995128');bar(c,x+1,-41,8,9,'#5b3821');
      if(job||done)oval(c,x+5,-35,2.5,3.3,'#fff6d7');
    }
    if(l>=4)conveyor(c,13,-31,32,t,active);
    if(l===5)arm(c,26,-32,t,active);
    if(done){
      oval(c,1,-10,8,3.6,'#875023');oval(c,1,-11,7,3,'#ffbf69');
      for(const dx of [-3,2])oval(c,dx,-14,2.6,3.8,'#fff6d9');
    }
    const birds=flock(l,t,{job,reduced,far,night});
    // 固定水槽，饮水时走到槽边，水纹跟随喙尖。
    bar(c,-15,-16,44,3.6,'#994822');bar(c,-14,-16,42,2.3,'#5fbfcf');
    bar(c,-13,-16,40,.7,'#c7fcff');
    for(const {i,x,y,d,peck,walk,action} of birds.sort((a,b)=>a.y-b.y)){
      if(action==='drink'){
        oval(c,x+d*(i?6:10),-15,1.4+peck,.52,'#e4ffff');
      }else if(action==='forage')oval(c,x+d*6,y-1,1.2,.8,'#ffdd62');
      c.save();c.translate(x,y);c.scale(.235,action==='roost'?.155:.235);
      ProductionArt.bird(c,0,0,d,i>0,peck,walk,i%2,action==='roost');c.restore();
    }
    if(l>=2){fence(c,-54,-23,-14,-5,l>=3);fence(c,54,-23,14,-5,l>=3)}
  });
  let receiptUntil=0;
  function served(){receiptUntil=performance.now()+3400}
  for(const id of ['stove','stall']){
    art.register(id,(c,l,t,st)=>{
      const oven=id==='stove';
      if(l<4){
        const [a,b,w,h]=ProductionArt.frames[id][l-1];
        c.drawImage(images[oven?'production':'flock'],a,b,w,h,-59,-118*h/w,118,118*h/w);
      }else{
        const [a,b,w,h]=(oven?[[0,0,621,598],[625,0,629,581]]:[[12,660,596,522],[623,624,631,581]])[l-4];
        c.drawImage(images.bakery,a,b,w,h,-60,-120*h/w,120,120*h/w);
      }
      const pulse=st.reduced?0:Math.sin(t/140);
      if(oven&&st.job){
        light(c,0,-29,16,.65+pulse*.16,'#ff8b12');
        oval(c,0,-28,3,5+pulse,'#fff399');
      }
      if(oven?st.done:performance.now()<receiptUntil){
        const y=-68+pulse*1.4;
        light(c,0,y,18,.93);
        oval(c,0,y,10,6,'#fff8da');oval(c,0,y-2,8,4,'#cd6423');oval(c,0,y-3,8,4,'#ffce59');
        oval(c,2,y-3,2,1,'#ffffb0');
      }
    });
  }
  function frame(c,atlas,[a,b,w,h],size=120){
    c.drawImage(images[atlas],a,b,w,h,-size/2,-size*h/w,size,size*h/w);
  }
  const stores=[[46,76,310,282],[424,27,387,342],[846,3,408,374],[0,427,414,340],[418,397,420,387]];
  art.register('warehouse',(c,l,t,{reduced})=>{
    frame(c,'flora',stores[l-1]);
    if(l<4)return;
    c.fillStyle='#445764';c.fillRect(-24,-12,48,7);
    for(let i=0;i<3;i++){
      const x=((reduced?0:t/140)+16*i)%48-24;
      c.fillStyle=['#ffa94f','#78ecbd','#7fd8ff'][i];c.fillRect(x,-16,7,8);
      c.fillStyle='#fff5ad';c.fillRect(x+2,-16,2,5);
    }
  });
  art.register('glass',(c,l,t,{reduced,pots=[]})=>{
    if(l<=3)frame(c,'production',ProductionArt.frames.glass[l-1]);
    else frame(c,'flora',l===4?[5,841,410,355]:[419,796,423,416]);
    if(l>3){
      c.fillStyle='#258886';c.fillRect(-39,-12,78,7);
      c.fillStyle='#8cffff';c.fillRect(-39,-11,78,2);
    }
    pots.forEach((p,i)=>{
      const x=16*(i-(pots.length-1)/2);
      c.fillStyle='#a75439';c.fillRect(x-4,-10,8,7);
      oval(c,x,-10,6,2,'#ffb97b');
      if(!p)return;
      oval(c,x,-14,5,3,'#77ba27');
      if(Farm.ripens(p)<=Date.now())oval(c,x,-17,4,4,'#ff8293');
      else if(l>=4)oval(c,x,-24+(reduced?4:t/130%8),1.2,2,'#acfdff');
    });
  });
  const route={
    nursery:[[18,25,388,368],[9,34,387,359],[0,838,417,376],[2,60,413,332]],
    cafe:[[438,2,379,403],[430,20,386,364],[423,30,406,366],[837,1,416,402]],
    coach:[[836,36,409,367],[845,52,398,332],[1,451,412,351],[417,415,412,393]],
    depot:[[10,437,407,341],[5,465,402,315],[833,443,421,363],[0,842,415,391]],
    tram:[[425,434,407,379],[422,461,406,296],[424,852,405,375],[835,826,419,409]],
    solar:[[898,475,300,299],[838,428,416,362],[832,822,422,391],[837,830,417,420]]
  };
  for(const [id,[one,two,four,five]] of Object.entries(route)){
    art.register(id,(c,l,t,{reduced})=>{
      if(l===1)frame(c,'foundations',one);
      if(l===2)frame(c,'stops',two);
      if(l===3){
        if(id==='tram')frame(c,'stops',[0,830,414,400]);
        else frame(c,'station',Boulevard.frames[id]);
      }
      if(l===4)frame(c,['nursery','solar','tram'].includes(id)?'foundations':'transit',four);
      if(l===5)frame(c,id==='tram'?'stops':'transit',five);
      if(l>=4)light(c,0,-23,8,reduced?.6:.6+.24*Math.sin(t/400),'#92fffb');
    });
  }
  return {flock,served,files,init,home,drawHome};
})();

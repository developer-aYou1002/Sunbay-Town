// 晴湾新生：原画底部中心对应世界坐标的承重点，画布内每 120 单位为一幅原画。
window.DistrictArt=(()=>{
  const art=TownArt;
  const images={};
  const atlases=['mill','home'];
  const files=atlases.flatMap(id=>[1,2,3,4,5].map(n=>id+n+'.webp'));
  function init(all){for(const name of files)images[name.slice(0,-5)]=all[name]}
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
  return {files,init,home,drawHome};
})();

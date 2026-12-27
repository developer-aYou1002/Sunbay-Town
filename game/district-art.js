// 晴湾新生：原画底部中心对应世界坐标的承重点，画布内每 120 单位为一幅原画。
window.DistrictArt=(()=>{
  const art=TownArt;
  const images={};
  const atlases=['home'];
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
  return {files,init,home,drawHome};
})();

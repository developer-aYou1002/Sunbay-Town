// 空鸡舍和鸡群分层。路线以各级图集内的像素为单位，与农场相机同步。
window.ProductionArt=(()=>{
  const frames={
    mill:[[44,110,254,243,170],[369,52,294,303,210],[703,7,361,359,252]],
    coop:[[32,158,337,323,199],[403,102,466,400,252],[913,0,616,506,315]],
    stove:[[53,834,197,181,161],[330,747,269,278,202],[634,723,440,328,286]],
    glass:[[24,1147,240,265,182],[298,1099,301,319,227],[620,1052,458,381,282]],
    stall:[[36,600,370,396,94],[463,571,420,424,120],[939,518,553,494,154]]
  };
  const paths=[
    [[157,341],[134,374],[102,423],[169,439],[224,427],[199,453],[155,437],[102,423],[134,374],[157,341]],
    [[603,300],[570,347],[549,387],[621,405],[679,385],[746,357],[664,375],[618,397],[549,387],[603,300]],
    [[1161,314],[1161,347],[1111,370],[1197,384],[1288,392],[1342,368],[1266,360],[1213,373],[1164,350],[1161,314]]
  ];
  function bird(c,x,y,d,baby,peck,walk,amber,sleep=false){
    c.save();c.translate(x,y);c.scale(d*(baby?.58:1),baby?.58:1);
    function dot(a,b,u,v,color,stroke=true){
      c.beginPath();c.ellipse(a,b,u,v,0,0,Math.PI*2);c.fillStyle=color;c.fill();
      if(stroke){c.strokeStyle='#95461b';c.lineWidth=2;c.stroke()}
    }
    const plumage=baby?'#ffdc35':amber?'#ffb351':'#fff6dc';
    dot(0,0,27,6,'#52320b50',false);
    for(const sign of [-1,1])dot(sign*(10+walk*5),-3-Math.max(sign*walk*5,0),7,3,'#ff8b17');
    c.translate(0,-Math.abs(walk)*4);
    dot(-22,-28,9,13,plumage);dot(0,-23,26,21,plumage);
    dot(-5,-21,14,10,baby?'#ffb519':amber?'#e48531':'#ffe1b6');
    c.translate(16+peck*13,-40+peck*26);
    if(!baby)for(let i=-1;i<=1;i++)dot(i*8,-17+Math.abs(i)*4,6,8,'#ef3424');
    dot(0,0,19,18,plumage);dot(6,-2,3,sleep?1:4,'#3e2215',false);
    dot(0,6,5,3,'#ff9980',false);dot(19,4+peck*6,7,4,'#ff9418');c.restore();
  }
  // 每次出窝换一组停留点，幼雏按路程跟随。停下啄食时保留间距。
  let run;
  function flock(c,t,n,still){
    const cycle=Math.floor(t/21000);
    if(!run||run.cycle!==cycle||run.level!==n||run.still!==still){
      let length=0;
      const path=paths[n].map(([x,y],j)=>{
        if(!still&&j>=3&&j<=6){x+=Math.random()*24-12;y+=Math.random()*12-6}
        return {x,y};
      });
      for(let j=0;j<path.length;j++){
        if(j)length+=Math.hypot(path[j].x-path[j-1].x,path[j].y-path[j-1].y);
        path[j].at=length;
      }
      run={path,length,cycle,level:n,still};
    }
    const {path,length}=run,young=n===0?0:n+1;
    const phase=(t%21000)/3000,part=Math.floor(phase),f=phase-part;
    const progress=still?.48:(part+Math.min(1,f*1.5))/7;
    const lead=progress*(length+young*37);
    for(let i=young;i>=0;i--){
      const dist=lead-i*37;
      if(dist<=0||dist>=length)continue;
      const j=path.findIndex(p=>p.at>=dist);
      const a=path[j-1],b=path[j],r=(dist-a.at)/(b.at-a.at);
      const walk=!still&&f<2/3;
      c.save();
      c.translate(a.x+(b.x-a.x)*r,a.y+(b.y-a.y)*r+(i%2)*6);
      const size=Math.min(1,dist/24,(length-dist)/24);
      c.scale(size,size);
      bird(c,0,0,b.x>=a.x?1:-1,i>0,still||walk||j<3||j>7?0:Math.max(0,Math.sin((f-.67)*16-i*.6)),walk?Math.sin(t/79-i):0,Farm.kitchen(Farm.state).breed==='amber');
      c.restore();
    }
    if(n)bird(c,n===1?781:1391,n===1?332:356,-1,false,still?.7:Math.max(0,Math.sin(t/410)),0,false);
  }
  function draw(c,images,id,n,t,still,dx=0,dy=0){
    const [a,b,w,h,width]=frames[id][n-1],k=width/w;
    c.save();c.translate(dx-width/2,dy-h*k);c.scale(k,k);
    c.drawImage(images[id==='stall'||id==='coop'?'flock':'production'],a,b,w,h,0,0,w,h);
    if(id==='coop'){c.translate(-a,-b);flock(c,t,n-1,still)}
    c.restore();
  }
  return {frames,draw,bird};
})();

// 庭院静态层按场景缓存。路面跟随门前落脚点，屏幕和触点共用 world 的变换。
window.SunbayCourt=({sprite,shade,oval,offscreen})=>{
  let layers,key,stage;
  function rail(c,[x,y,X,Y]){
    const m=Math.ceil(Math.abs(X-x)/22),dx=(X-x)/m,dy=(Y-y)/m;
    c.save();c.lineCap='round';
    for(const [off,w,col] of [[4,19,'#45680c50'],[-12,8,'#8d542f'],[-14,5,'#ffe0ad'],[-27,9,'#88512b'],[-29,6,'#fff5da']]){
      c.beginPath();c.moveTo(x,y+off);c.lineTo(X,Y+off);c.strokeStyle=col;c.lineWidth=w;c.stroke();
    }
    for(let i=0;i<=m;i++){
      const a=x+i*dx,b=y+i*dy,post=!(i%4),w=post?8:6,h=post?47:39;
      const g=c.createLinearGradient(a-w,b,a+w,b);
      for(const [v,col] of [[0,'#efbe8a'],[.2,'#fffbe1'],[.7,'#ffedcd'],[.74,'#d39961'],[1,'#b87740']])g.addColorStop(v,col);
      c.fillStyle=g;c.strokeStyle='#885029';c.lineWidth=1.5;
      c.beginPath();c.moveTo(a-w,b);c.lineTo(a-w,b-h+5);c.lineTo(a,b-h);c.lineTo(a+w,b-h+5);c.lineTo(a+w,b);c.closePath();c.fill();c.stroke();
      if(post){oval(c,a,b-h+3,10,5,'#b87740');oval(c,a,b-h,10,5,'#fff7da')}
      oval(c,a-2,b-27,1.3,1.3,'#b58551');
    }
    c.restore();
  }
  function road(c,x,y,X,Y,r){
    const len=Math.hypot((X-x)/2,Y-y),steps=Math.ceil(len/24),a=Math.atan2(Y-y,(X-x)/2);
    c.save();c.translate(x,y);c.scale(2,1);c.rotate(a);
    for(const [w,col] of [[r+4,'#7b833d66'],[r+2,'#ad8046'],[r,'#d2a267']]){
      c.fillStyle=col;c.beginPath();c.roundRect(-5,-w,len+10,w*2,9);c.fill();
    }
    const rows=r>25?5:r<17?2:3,h=r*2/rows;
    for(let j=0;j<rows;j++)for(let i=0;i<=steps;i++){
      const x0=(i-(j%2)*.5)*len/steps,u=Math.max(0,x0),v=Math.min(len,x0+len/steps),b=-r+j*h;
      if(u>=v)continue;
      const g=c.createLinearGradient(0,b,0,b+h);
      g.addColorStop(0,'#fff6ce');g.addColorStop(.28,['#ffe1ae','#ffdca2','#fbd098','#ffe9bb'][(i*13+j*7)%4]);g.addColorStop(1,'#ebb977');
      c.beginPath();c.roundRect(u+.5,b+.55,v-u-1,h-1,3);c.fillStyle=g;c.fill();
      oval(c,u+4,b+4,2,.9,'#fffadb99');
      if((i+j)%3===0)oval(c,v-5,b+h-4,1.3,.9,'#ae703333');
    }
    c.restore();
  }
  function stream(c,mill){
    if(!mill?.built)return;
    const x=mill.x+mill.size*.32,y=mill.base-mill.size*.25;
    const channel=new Path2D();
    channel.moveTo(1495,316);
    channel.bezierCurveTo(1572,438,Math.min(x+176,1594),y-32,x,y);
    c.save();c.lineCap='round';
    for(const [w,color] of [[64,'#5a71374f'],[55,'#936944'],[48,'#dfbd81'],[39,'#308e8e'],[32,'#62c8ba']]){
      c.strokeStyle=color;c.lineWidth=w;c.stroke(channel);
    }
    // Vary the length and depth of the ripples instead of painting a center stripe.
    for(const [dy,dash] of [[-10,[32,36,9,47]],[7,[12,68,23,44]]]){
      c.save();c.translate(0,dy);c.setLineDash(dash);c.strokeStyle='#bbfff0a6';c.lineWidth=2;c.stroke(channel);c.restore();
    }
    const bx=Math.min(x+176,1594);
    for(let i=1;i<18;i++){
      const t=i/19,u=1-t,a=u*u*u*1495+3*u*u*t*1572+3*u*t*t*bx+t*t*t*x;
      const b=u*u*u*316+3*u*u*t*438+3*u*t*t*(y-32)+t*t*t*y;
      const side=i%3?-1:1,dx=3*u*u*77+6*u*t*(bx-1572)+3*t*t*(x-bx),dy=3*u*u*122+6*u*t*(y-470)+3*t*t*32;
      const k=side*26/Math.max(1,Math.hypot(dx,dy)),X=a+k*dy,Y=b-k*dx;
      oval(c,X,Y,11,7,'#725e3d');oval(c,X,Y-3,10,6,i%3?'#cfb88a':'#eee2ba');
      if(i%4===2)for(let j=-1;j<2;j++)oval(c,X+4*j,Y-7,3,6+2*j,'#6eab4a');
    }
    c.setLineDash([]);
    for(let i=0;i<8;i++){
      const a=i*.77;
      oval(c,x+Math.cos(a)*23,y+Math.sin(a)*9,7+i%3,3,'#ebfff1d0');
    }
    c.restore();
  }
  function junction(c,p,r){
    c.save();c.translate(p.x,p.y);c.scale(2,1);
    for(const [a,col] of [[r+2,'#bd8653'],[r,'#f8dea8'],[r-5,'#eab377'],[r-7,'#ffe9b9']])oval(c,0,0,a,a,col);
    if(r<30){
      c.strokeStyle='#d99e64';c.lineWidth=.9;
      for(let i=0;i<6;i++){
        c.rotate(Math.PI/3);c.beginPath();c.moveTo(0,-r+6);c.lineTo(0,-6);c.stroke();
      }
      oval(c,0,0,7,7,'#e7b579');oval(c,0,0,6,6,'#fbe2ab');c.restore();return;
    }
    for(let i=0;i<8;i++){
      c.rotate(Math.PI/4);c.beginPath();c.moveTo(0,-r+7);c.lineTo(3,0);c.lineTo(-3,0);c.closePath();
      c.fillStyle=i%2?'#cf935e':'#e1b373';c.fill();
    }
    oval(c,0,0,5,5,'#b16b39');oval(c,0,-1,4,4,'#ffe39c');c.restore();
  }
  function paving(c,l){
    const sites=Homestead.sites(l,{});
    c.save();
    // A path may graze a corner, but the paving itself must stop at the base.
    c.beginPath();c.rect(0,0,1660,1430);
    for(const s of sites){
      const p=YardPaths.diamond(s,s.r);
      c.moveTo(p[0].x,p[0].y);for(const q of p.slice(1))c.lineTo(q.x,q.y);c.closePath();
    }
    c.clip('evenodd');
    const links=Homestead.links(l);
    for(const {points,r,id} of links){
      for(let i=1;i<points.length;i++){
        const a=points[i-1],b=points[i];
        const length=Math.hypot((a.x-b.x)/2,a.y-b.y);
        if(length<4)continue;
        if(id==='bridge'||id==='tea'){
          const n=Math.ceil(length/21);
          for(let j=0;j<=n;j++){
            const x=a.x+(b.x-a.x)*j/n+Math.sin(j*2)*4,y=a.y+(b.y-a.y)*j/n;
            if(j%3===1){
              const side=j%2?1:-1;
              for(let k=0;k<4;k++){
                oval(c,x+side*(31+k*4),y+k%2*3,4,2.5,k%2?'#92ad43':'#bbce59');
              }
            }
            oval(c,x,y+2,29,13,'#8c784166');oval(c,x,y,26,12,'#c7935f');
            oval(c,x,y-2,25,11,j%2?'#ffe5b7':'#f5d29e');
            oval(c,x-6,y-6,12,2,'#fff3c2');
          }
        }else road(c,a.x,a.y,b.x,b.y,r);
      }
    }
    for(const link of links){
      if(['main','south','east','gate'].includes(link.id))junction(c,link.points.at(-1),link.id==='main'?34:24);
    }
    const home=l.sites.home;
    road(c,home.x-40,home.y+110,home.x-40,home.y+175,22);
    c.restore();
    // Tea terrace stones, edge and contact shade sit below the furniture.
    oval(c,810,625,113,49,'#60442642');
    oval(c,810,619,109,48,'#aa8259');
    oval(c,810,617,106,46,'#edca89');
    for(let i=-4;i<=4;i++){
      const w=Math.sqrt(1-i*i/25)*95;
      c.fillStyle=i%2?'#f8dda7':'#ffe5b1';
      c.fillRect(810-w,614+i*9,w*2,8);
    }
  }
  function render(l,mill){
    const back=offscreen(1660,1430),front=offscreen(1050,858),c=back.getContext('2d'),f=front.getContext('2d');
    stream(c,mill);paving(c,l);
    // Small tufts at the edge, leaving the west side of the field clear.
    for(let i=0;i<16;i++){
      const x=700+18*i,y=925-(x-630)/2+Math.sin(i*17)*3+19;
      oval(c,x,y,8,3,'#77933357');
      for(let k=-1;k<2;k++){
        c.save();c.translate(x+k*4,y);c.rotate(.5*k);oval(c,0,-4,2,5+i%4,k?'#9abb4a':'#648f36');c.restore();
      }
    }
    const walls=Homestead.walls;
    for(const wall of walls.slice(0,2))rail(c,wall);
    const crowns=[];
    for(const [x,y,w,id] of [[156,410,210,'cherry'],[35,482,164,'apple'],[230,408,120,'hedge'],[1030,482,110,'hedge'],[1160,475,100,'hedge'],[1410,625,122,'hedge'],[1550,620,167,'cherry'],[152,863,160,'orange'],[102,903,125,'hedge'],[118,1200,155,'cherry'],[1200,1410,190,'cherry'],[890,562,173,'orange']]){
      if(Object.values(l.sites).some(p=>p&&Math.abs(p.x-x)<140&&Math.abs(p.y-y)<130))continue;
      shade(c,x,y-8,w*.5,w*.11);
      if(['apple','cherry','orange'].includes(id))crowns.push({kind:'canopy',art:id,x,y,w});
      else sprite(c,id,x,y,w);
    }
    for(const [x,y] of [[202,428],[268,411],[118,894],[1430,636],[115,1214],[1565,652],[870,708],[180,569],[914,586]])sprite(c,'daisy',x,y,64);
    for(const wall of walls.slice(2)){
      rail(f,wall);
      const [a,b,X,Y]=wall;
      for(let i=1;i<10;i++){
        const x=a+(X-a)*i/10,y=b+(Y-b)*i/10;
        if(i%3===1)sprite(f,'flowers',x,y+20,60);
        else sprite(f,'daisy',x,y+14,40);
      }
    }
    for(const [x,y] of [[540,835],[710,750]]){
      shade(f,x,y,41,13);sprite(f,'gateLight',x,y+10,78);
    }
    return {back,front,crowns};
  }
  return {
    back(c,l,mill){
      const size=mill?.built?mill.size:0;
      if(key!==l||stage!==size){layers=render(l,mill);key=l;stage=size}
      c.drawImage(layers.back,0,0);
    },
    crowns:()=>layers.crowns,
    front(c){c.drawImage(layers.front,0,0)}
  };
};

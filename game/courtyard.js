// 庭院静态层按场景缓存。路面跟随门前落脚点，屏幕和触点共用 world 的变换。
window.SunbayCourt=({sprite,shade,oval,offscreen})=>{
  let layers,key;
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
    const rows=r>30?5:3,h=r*2/rows;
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
  function render(l){
    const back=offscreen(1660,1430),front=offscreen(1050,858),c=back.getContext('2d'),f=front.getContext('2d');
    const home=l.sites.home;
    road(c,316,1059,1330,552,39);road(c,1210,612,1440,727,24);road(c,320,1057,357,1300,22);
    road(c,home.x-40,home.y+118,620,801,28);road(c,620,795,638,900,30);
    road(c,586,716,282,640,17);road(c,586,716,801,618,19);
    const walls=Homestead.walls;
    for(const wall of walls.slice(0,2))rail(c,wall);
    for(const [x,y,w,id] of [[156,410,210,'cherry'],[35,482,164,'apple'],[230,408,120,'hedge'],[1030,482,110,'hedge'],[1110,482,175,'orange'],[1158,511,87,'flowers'],[1410,625,122,'hedge'],[1550,620,167,'cherry'],[152,863,160,'orange'],[102,903,125,'hedge'],[118,1200,155,'cherry'],[1200,1410,190,'cherry'],[890,562,173,'orange']]){
      if(Object.values(l.sites).some(p=>p&&Math.abs(p.x-x)<140&&Math.abs(p.y-y)<130))continue;
      shade(c,x,y-8,w*.5,w*.11);sprite(c,id,x,y,w);
    }
    for(const [x,y] of [[202,428],[268,411],[1053,501],[118,894],[1430,636],[115,1214],[1565,652],[870,708],[180,569],[914,586]])sprite(c,'daisy',x,y,64);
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
    return {back,front};
  }
  return {
    back(c,l){
      if(key!==l){layers=render(l);key=l}
      c.drawImage(layers.back,0,0);
    },
    front(c){c.drawImage(layers.front,0,0)}
  };
};

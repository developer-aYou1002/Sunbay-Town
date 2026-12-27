// WORK-064 隔离场景。所有绘制点均为世界坐标。
function rail(c,x,y,X,Y){
 const n=Math.ceil(Math.abs(X-x)/21),dx=(X-x)/n,dy=(Y-y)/n;
 c.save();c.lineCap='round';
 for(const [offset,width,col] of [[4,15,'#4f601e50'],[-12,7,'#885528'],[-14,4,'#ffdfaa'],[-26,8,'#905030'],[-28,5,'#fff5d8']]){
  c.beginPath();c.moveTo(x,y+offset);c.lineTo(X,Y+offset);c.strokeStyle=col;c.lineWidth=width;c.stroke();
 }
 for(let j=0;j<=n;j++){
  const u=x+j*dx,v=y+j*dy,h=j%4===0?46:37,w=j%4===0?15:11;
  c.fillStyle='#9b572f';c.beginPath();c.roundRect(u-w/2,v-h,w,h,3);c.fill();
  c.fillStyle='#ffedc7';c.fillRect(u-w/2+1,v-h+2,w-4,h-6);
  oval(c,u,v-h+2,w*.49,3,'#ffffef');
 }
 c.restore();
}
function avenue(c,x,y,X,Y,r){
 const len=Math.hypot((X-x)/2,Y-y),steps=Math.ceil(len/21),a=Math.atan2(Y-y,(X-x)/2);
 c.save();c.translate(x,y);c.scale(2,1);c.rotate(a);
 for(const [w,col] of [[r+4,'#a19a48'],[r+2,'#b7915d'],[r,'#e5b379']]){
  c.fillStyle=col;c.beginPath();c.roundRect(-5,-w,len+10,w*2,9);c.fill();
 }
 for(let j=0;j<4;j++)for(let i=0;i<=steps;i++){
  const x0=(i-(j%2)*.5)*len/steps,u=Math.max(0,x0),v=Math.min(len,x0+len/steps);
  if(u>=v)continue;
  c.beginPath();c.roundRect(u+.5,-r+j*r/2+1,v-u-1,r/2-1,2);
  c.fillStyle=['#ffe5af','#ffdfab','#ffdda0','#ffebbf'][(i*13+j*7)%4];c.fill();
 }
 c.restore();
}
function courtyard(c){
 colorArea(c,YardPaths.diamond({x:540,y:590},245),'#88bd3430');
 avenue(c,316,1059,1330,552,39);
 avenue(c,1210,612,1440,727,24);avenue(c,320,1057,357,1300,22);
 for(const [x,y,w,id] of [[156,410,210,'cherry'],[35,482,164,'apple'],[230,408,120,'hedge'],[1030,482,110,'hedge'],[1110,482,175,'apple'],[1158,511,87,'pink'],[1410,625,122,'hedge'],[1550,620,167,'cherry'],[152,863,160,'apple'],[102,903,125,'hedge'],[118,1200,155,'cherry'],[100,1470,164,'apple'],[1210,1410,190,'cherry']])sprite(c,id,x,y,w);
 for(const [x,y] of [[202,428],[268,411],[1053,501],[118,894],[1430,636],[115,1214],[1565,652],[870,708]])sprite(c,'daisy',x,y,65);
 avenue(c,520,620,638,896,31);
 avenue(c,543,665,275,635,18);avenue(c,549,694,805,598,18);
 rail(c,50,590,540,345);rail(c,540,345,1030,590);
 for(const [x,y] of [[170,570],[202,550],[834,539],[923,592],[378,723],[435,752]])sprite(c,'pink',x,y,76);
 sprite(c,'apple',865,590,154);sprite(c,'daisy',866,596,64);
}
function tea(c){
 c.save();c.translate(30,42);
 shade(c,780,588,95,34);
 for(const x of [720,837]){
  c.fillStyle='#8d5329';for(const dx of [-13,10])c.fillRect(x+dx,597,5,20);
  oval(c,x,600,22,9,'#784218');oval(c,x,595,21,9,'#fac77b');
  c.fillStyle='#aa5c26';c.beginPath();c.roundRect(x-19,557,38,25,6);c.fill();
  c.fillStyle='#ffd581';c.fillRect(x-15,561,30,14);
 }
 c.fillStyle='#804520';c.fillRect(774,580,13,38);oval(c,780,615,21,7,'#a36030');
 oval(c,780,583,46,20,'#8e491a');oval(c,780,578,46,20,'#ffd58c');
 c.fillStyle='#975228';c.fillRect(777,493,7,87);
 for(let i=0;i<12;i++){
  const a=i*Math.PI/6,b=a+Math.PI/6;c.beginPath();c.moveTo(780,470);
  c.ellipse(780,510,72,32,0,a,b);c.closePath();
  c.fillStyle=['#47a987','#87d5a4','#eaf8c6','#68bf94'][i%4];c.fill();
  c.strokeStyle='#fff1cf';c.lineWidth=1.6;c.stroke();
 }
 oval(c,780,469,6,5,'#ffa72d');c.restore();
}
function frontFence(c){
 tea(c);
 rail(c,50,590,540,835);rail(c,710,750,1030,590);
 for(const [x,y] of [[540,835],[710,750]]){
  shade(c,x,y,34,12);
  for(const [w,h,z,col] of [[30,60,0,'#b67b4e'],[24,56,3,'#ffe4af'],[36,9,55,'#996039'],[36,6,60,'#fff5d7'],[17,24,66,'#8d4719'],[12,15,69,'#ffea77']]){
   c.fillStyle=col;c.fillRect(x-w/2,y-z-h,w,h);
  }
  oval(c,x,y-89,14,5,'#ab5525');oval(c,x,y-95,4,5,'#ffca49');
  sprite(c,'pink',x+(x===540?-35:35),y+9,59);
 }
}
function measureCourt(c){
 // 两格宽度沿田格的正轴，从东南院墙到田边。
 c.save();c.lineJoin='round';
 const g=Homestead.grid(Farm.state.plots.length);
 const a={x:g.x-3*g.r,y:g.y+1.5*g.r},b={x:a.x-4*g.r,y:a.y-2*g.r};
 for(let i=0;i<2;i++){
  diamond(c,b.x+(2*i+1)*g.r,b.y+(i+.5)*g.r,g.r);
  c.fillStyle='#0b796e77';c.fill();c.lineWidth=4;c.strokeStyle='#ffffcc';c.stroke();
 }
 c.strokeStyle='#163e33';c.lineWidth=7;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);c.stroke();
 c.strokeStyle='#fff6b5';c.lineWidth=3;c.stroke();
 for(const p of [a,b])oval(c,p.x,p.y,8,8,'#ffffdd');
 const x=(a.x+b.x)/2,y=(a.y+b.y)/2;
 c.fillStyle='#125957';c.beginPath();c.roundRect(x-62,y-23,124,46,18);c.fill();
 c.font='bold 25px system-ui';c.textAlign='center';c.fillStyle='white';c.fillText('2 格',x,y+9);
 c.restore();
}

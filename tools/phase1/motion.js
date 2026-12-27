'use strict';
const $=id=>document.getElementById(id),c=$('stage').getContext('2d');
let frame=0,mode='turn',suit='bay',still=matchMedia('(prefers-reduced-motion: reduce)').matches,angle=0,last=0,ready=false,raf=0;
function schedule(){if(ready&&!raf)raf=requestAnimationFrame(draw)}
const atlas=new Image();atlas.src=boySheet;
const sheets={},bay=document.createElement('canvas');
// The olive shirt has a smaller red/green gap than skin. Keep highlights and sleeve shading.
function dye(){
  bay.width=atlas.width;bay.height=atlas.height;
  const g=bay.getContext('2d');g.drawImage(atlas,0,0);
  const img=g.getImageData(0,0,bay.width,bay.height),a=img.data;
  for(let i=0;i<a.length;i+=4){
    const r=a[i],v=a[i+1],b=a[i+2];
    if(a[i+3]<8||v-b<9||r-v>v*.32||r>204)continue;
    const weight=Math.min(1,(v-b)/24,Math.max(0,(.32-(r-v)/v)*9));
    a[i]=r*(1-weight)+v*.35*weight;
    a[i+1]=v*(1+.26*weight);a[i+2]=b*(1-weight)+v*1.24*weight;
  }
  g.putImageData(img,0,0);
}
const sequences={turn:[0,8,9,10,11,12,13,14,13,12,11,10,9,8],bend:[0,14,15,6,15,14,0]};
function wheel(){
  c.save();c.translate(729,169);c.rotate(angle);
  for(let i=0;i<12;i++){
    c.rotate(Math.PI/6);
    c.fillStyle='#854420';c.fillRect(-5,-100,10,100);
    c.fillStyle='#dc9040';c.fillRect(-16,-104,32,18);
  }
  for(const [r,w,ink] of [[85,18,'#854420'],[85,9,'#e4a853'],[14,12,'#874327'],[7,10,'#ffc75c']]){
    c.strokeStyle=ink;c.lineWidth=w;c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.stroke();
  }
  c.restore();
}
function draw(t){
  raf=0;
  if(!still)angle+=Math.min(50,t-last)*.0007;
  last=t;
  const seq=sequences[mode];
  frame=still?(mode==='turn'?12:6):seq[Math.floor(t/230)%seq.length];
  c.fillStyle='#dceeb5';c.fillRect(0,0,900,340);
  c.fillStyle='#74c4bd';c.fillRect(598,228,265,58);
  wheel();
  for(const [i,key] of ['daily',suit].entries()){
    c.save();c.translate(150+260*i,270);
    c.fillStyle='#95b96a';c.beginPath();c.ellipse(0,0,78,12,0,0,Math.PI*2);c.fill();
    sheets['boy-daily']=key==='bay'?bay:atlas;
    c.scale(1.25,1.25);TownOutfits.draw(c,'boy','daily',frame,t,false,true);c.restore();
  }
  c.font='bold 20px system-ui';c.fillStyle='#254843';c.textAlign='center';
  ['日常 · 原帧',suit==='bay'?'湾风 · 新衣':'日常 · 同步','独立水轮'].forEach((v,i)=>c.fillText(v,[150,410,729][i],316));
  const label=(mode==='bend'?'弯腰':'转身')+' · '+(still?'静态反馈':'逐帧播放')+' · Spine 未接入';
  if($('report').textContent!==label)$('report').textContent=label;
  if(!still)schedule();
}
$('swap').onclick=()=>suit=suit==='bay'?'daily':'bay';
$('turn').onclick=()=>mode='turn';
$('bend').onclick=()=>mode='bend';
$('reduce').onclick=()=>still=!still;
atlas.decode().then(()=>{
  dye();sheets['boy-daily']=atlas;sheets['girl-knit']=document.createElement('canvas');
  TownOutfits.init(sheets);ready=true;schedule();
  document.addEventListener('click',schedule);
}).catch(()=>{$('report').textContent='角色图集读取失败，请重新加载'});

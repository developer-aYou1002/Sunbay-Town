'use strict';
const $=id=>document.getElementById(id);
const surface=$('GameCanvas'),ctx=surface.getContext('2d');
const slot='sunbay.phase1.mill';
let trial=createSession(boot,seed),offline=0,raw,status='点磨坊查看库存';
try{
  raw=sessionStorage.getItem(slot);
  if(raw){
    const prev=JSON.parse(raw),next=createSession(boot,seed);
    if(!Number.isSafeInteger(prev.at)||!Number.isSafeInteger(prev.wall)||prev.at<epoch||
       !Array.isArray(prev.inputs)||prev.inputs.some(i=>i.at>prev.at||i.at<epoch))throw Error('时钟异常');
    for(const input of prev.inputs)if(!next.dispatch(input).ok)throw Error('输入异常');
    const delta=prev.at-epoch+Math.max(0,Date.now()-prev.wall);
    if(!Number.isSafeInteger(epoch+delta))throw Error('越界');
    trial=next;offline=delta;
  }
}catch{
  status='记录不可用，已回到初始样本';
  if(raw)try{
    sessionStorage.setItem(slot+'.damaged',raw);
    sessionStorage.removeItem(slot);
  }catch{status='存储不可用，当前仅临时试玩'}
}
const mill=new Image();mill.src='production.png';
let graph,candidate=false,x=450,y=256,z=1,offset=offline,start=performance.now(),last='';
function fallback(){
  graph=null;candidate=false;$('mode').disabled=true;$('mode').textContent='Canvas';
  status='节点不可用，已保留进度';
}
try{graph=window.ccm&&nodeCamera(window.ccm.Node)}catch{fallback()}
const clock=()=>epoch+offset+Math.round(performance.now()-start);
function matrix(){
  if(candidate)try{
    const m=graph.set(x,y,z);
    if(m.length===6&&m.every(Number.isFinite))return m;
    fallback();
  }catch{fallback()}
  return [z,0,0,z,x,y];
}
function draw(){
  const now=clock(),q=trial.read().workshops.mill;
  if(q.length&&q[0].start+6000<=now)perform('resume');
  const s=trial.read(),queue=s.workshops.mill;
  ctx.setTransform(1,0,0,1,0,0);
  ctx.clearRect(0,0,900,500);
  ctx.setTransform(...matrix());
  ctx.fillStyle='#aaca65';
  for(let i=1;i<240;i++){
    const a=(i*157)%1800-900,b=(i*83)%1000-500;
    ctx.fillRect(a,b,4,3);ctx.fillRect(a+5,b-2,3,3);
  }
  ctx.fillStyle='#aae2c6';ctx.fillRect(30,-900,195,1800);
  ctx.fillStyle='#67bfce';ctx.fillRect(47,-900,160,1800);
  ctx.fillStyle='#e7ce86';ctx.fillRect(-69,60,87,880);
  ctx.fillStyle='#45693252';ctx.beginPath();ctx.ellipse(0,112,175,42,0,0,Math.PI*2);ctx.fill();
  if(mill.naturalWidth)ctx.drawImage(mill,369,52,294,303,-147,-168,294,303);
  const text='麦 '+s.inventory.wheat+'　粉 '+s.inventory.flour+'　排队 '+queue.length+' / 3';
  if(last!==text){$('stock').textContent=last=text;$('cancel').disabled=queue.length<2;$('make').disabled=queue.length>=3||s.inventory.wheat<2}
  const label=queue.length?'过筛中 '+Math.max(0,Math.ceil((queue[0].start+6000-now)/1000))+' 秒':status;
  if($('label').textContent!==label)$('label').textContent=label;
  requestAnimationFrame(draw);
}
function perform(type,value){
 const e=trial.dispatch({at:clock(),type,value});
 if(e.ok)try{
   sessionStorage.setItem(slot,JSON.stringify({at:e.at,wall:Date.now(),inputs:trial.record()}));
 }catch{status='暂不能保存试验进度';return}
 status=e.ok?(e.produced.length?'入库 '+e.produced.length+' 份':'已保存'):'条件不足';
}
$('make').onclick=()=>perform('flour');
$('cancel').onclick=()=>perform('cancel',trial.read().workshops.mill.at(-1)?.id);
$('away').onclick=()=>{offset+=15000;perform('resume')};
$('mode').disabled=!graph;
$('mode').onclick=()=>{candidate=!candidate;$('mode').textContent=candidate?'Cocos 节点':'Canvas'};
$('home').onclick=()=>{x=450;y=256;z=1};
const zoom=k=>z=Math.max(.65,Math.min(1.5,z*k));
$('more').onclick=()=>zoom(1.15);
$('less').onclick=()=>zoom(1/1.15);
let drag;
function point(e){const r=surface.getBoundingClientRect();return [(e.clientX-r.left)*900/r.width,(e.clientY-r.top)*500/r.height]}
surface.onpointerdown=e=>{surface.setPointerCapture(e.pointerId);drag=[...point(e),x,y]};
surface.onpointermove=e=>{
 if(!drag)return;
 const [a,b]=point(e);x=Math.max(170,Math.min(730,drag[2]+a-drag[0]));y=Math.max(165,Math.min(330,drag[3]+b-drag[1]));
};
surface.onpointerup=e=>{
 if(!drag)return;
 const [a,b]=point(e);
 if(Math.hypot(a-drag[0],b-drag[1])<6&&Math.abs(a-x)<147*z&&Math.abs(b-y)<140*z)
   status='水磨坊 · 每份消耗 2 小麦';
 drag=null;
};
surface.onpointercancel=()=>drag=null;
draw();

$('reset').onclick=()=>{
  try{sessionStorage.removeItem(slot)}catch{}
  location.reload();
};

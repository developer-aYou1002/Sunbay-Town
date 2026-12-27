const $=id=>document.getElementById(id);
const cache=new Map();
const groups={
  yard:['production',369,52,294,303,'小院'],
  market:['fair',1014,0,520,489,'集市'],
  detail:['square',622,1044,451,376,'喷泉']
};
let active='',target='',revision=0;
function load(id,missing=false){
  const name=groups[id][0];
  if(missing)cache.delete(name);
  if(!cache.has(name)){
    const img=new Image();
    img.src=(missing?'missing':name)+'.png';
    const pending=img.decode().then(()=>img).catch(e=>{
      if(cache.get(name)===pending)cache.delete(name);
      throw e;
    });
    cache.set(name,pending);
  }
  return cache.get(name);
}
async function enter(id,missing=false){
  const request=++revision;
  target=id;$('retry').hidden=true;
  $('status').textContent='载入中…';
  const [,x,y,w,h,title]=groups[id];
  try{
    const img=await load(id,missing);
    if(request!==revision)return;
    const c=$('stage').getContext('2d');
    c.fillStyle='#dcebb6';c.fillRect(0,0,720,330);
    c.drawImage(img,x,y,w,h,360-140*w/h,24,280*w/h,280);
    active=id;$('status').textContent=title+' · 已就绪';$('retry').hidden=true;
    if(id!=='detail')load(id==='yard'?'market':'yard').catch(()=>{});
  }catch{
    if(request!==revision)return;
    $('status').textContent=title+' · 缺图，保留原画面';$('retry').hidden=false;
  }
}
for(const id of Object.keys(groups))$(id).onclick=()=>enter(id);
$('miss').onclick=()=>enter(active==='yard'?'market':'yard',true);
$('retry').onclick=()=>enter(target);
enter(location.hash==='#market'?'market':'yard');

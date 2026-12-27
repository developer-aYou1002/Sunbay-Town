// node tools/art-preview.cjs <空白临时目录>，只在临时副本替换绘制逻辑。
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url');
const manor=process.argv.includes('--manor');
const homes=manor||process.argv.includes('--homes');
const second=homes||process.argv.includes('--v2');
const dir=path.resolve(process.argv[2]),out=path.join(__dirname,'../docs/WORK-063',second?'第二版':'');
fs.mkdirSync(dir);
fs.cpSync(path.join(__dirname,'../game'),dir,{recursive:true});
function edit(file,from,to){
 const f=path.join(dir,file+'.js'),s=fs.readFileSync(f,'utf8');
 if(!s.includes(from))throw Error(from);
 fs.writeFileSync(f,s.replace(from,to));
}
edit('world','shade(c,0,-s.r*.65,size*.56,size*.19);sprite(c,s.art,0,0,size);',`
 if(window.proof&&(id==='home'||id==='mill')){
  if(window.spring&&id==='home'){const level=window.houseLevel;
   shade(c,0,-22,level===1?132:182,30);
   if(level===1)c.drawImage(window.houses,20,245,680,610,-156,-209,302,226);
   else if(window.manor)c.drawImage(window.manor,-229,-307,438,316);
   else if(level===3){
    const h=window.raised?310:282;
    c.drawImage(window.houses,722,14,1035,842,-221,14-h,426,h);
   }else c.drawImage(window.spring,0,120,813,780,window.houseLevel?-184:-165,-290,407,307)}else{
  const w=id==='home'?388:224;shade(c,0,-22,w*.46,27);
  c.drawImage(window.proof,id==='home'?0:512,0,512,506,-w/2,-w*.91,w,w*.988);}
 }else{$&}`);
edit('world','if(quay.inside())quay.labels(ctx);','if(window.clean){}else $&');
if(second)edit('world','function hero(){farmer.draw(c,t,{shade,oval,glint},dim);painted=true;}','function hero(){c.save();c.translate(0,82);farmer.draw(c,t,{shade,oval,glint},dim);c.restore();painted=true;}');
edit('farmer','c.translate(x,y-bounce);',`$&
 if(window.spring){c.drawImage(window.spring,window.boy?814:1151,176,window.boy?335:360,690,-52,-187,104,191);c.restore();return}
 if(window.proof){c.drawImage(window.proof,window.boy?1056:1280,20,210,470,-45,-195,90,200);c.restore();return}`);
edit('quay','o.y+(o.r?27:0)','o.y+(o.id==="lodging"?-23:o.r?27:0)');
edit('outfits','function kiosk(c,x,y){',`$&
 if(window.proof){const i=window.shop||0,w=[210,236,247][i];
 c.drawImage(window.proof,i*512,512,512,512,x-w/2,y-w*.925,w,w);
 c.drawImage(tailor,x-w*.69,y-105,85,112);return;}`);
(async()=>{
 const browser=await require('playwright-core').chromium.launch();
 try{
 for(const [width,height] of [[1280,720],[667,375]]){
 const page=await browser.newPage({viewport:{width,height},isMobile:true,hasTouch:true,offline:true});
 page.on('pageerror',e=>console.error(e.message));page.setDefaultTimeout(7000);
 const tap=id=>page.locator('#'+id).tap();
 await page.addInitScript(()=>{const t=Date.now();Date.now=()=>Math.floor(t/600000)*600000+80000+Math.round(performance.now())});
 await page.goto(pathToFileURL(path.join(dir,'index.html')).href);
 await tap('newFarm');await tap('girl');await tap('start');
 await page.evaluate(()=>{
 const s=structuredClone(Farm.state);
 Object.assign(s,{coins:80,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
 unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
 s.plots=Array.from({length:13},(_,i)=>i>=10?null:{crop:["wheat","carrot","tomato"][Math.floor(i/4)],plantedAt:Date.now()-42000});s.town.bridge=true;s.layout.level=2;
 s.garden={stage:2,rev:2,coupon:false,pots:Array(3).fill(null),gifts:3,stems:[0,0,0],delivered:0,wraps:[0,0]};
 localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await page.reload();
 await page.evaluate(async data=>{window.atlas=new Image();atlas.src=data;await atlas.decode()},
 'data:image/png;base64,'+fs.readFileSync(path.join(__dirname,'../docs/WORK-063/晴湾焕新样板.png')).toString('base64'));
 if(second)await page.evaluate(async data=>{window.spring=new Image();spring.src=data;await spring.decode()},
 'data:image/png;base64,'+fs.readFileSync(path.join(out,'晴湾春日.png')).toString('base64'));
 await tap('continueFarm');await page.locator('#foldYard').waitFor();await page.waitForTimeout(1200);
 async function shot(name,clean=false,boy=false,shop=0){
 await page.evaluate(({name,clean,boy,shop})=>{
 Object.assign(window,{proof:name==='原貌'?null:atlas,clean,boy,shop});
 document.querySelector('#hud').style.visibility=clean?'hidden':'';
 Qingwan.cancel();
 },{name,clean,boy,shop});
 await page.waitForTimeout(450);
 await page.screenshot({path:path.join(out,width+'-'+name+'.png')});
 }
 if(homes){
  const folder=path.join(__dirname,'../docs/WORK-064');
  await page.evaluate(async data=>{window.houses=new Image();houses.src=data;await houses.decode()},
    'data:image/png;base64,'+fs.readFileSync(path.join(folder,'红瓦与花廊.png')).toString('base64'));
  if(manor)await page.evaluate(async data=>{window.manor=new Image();window.manor.src=data;await window.manor.decode()},
    'data:image/png;base64,'+fs.readFileSync(path.join(folder,'晴湾庄园.png')).toString('base64'));
  for(const clean of [false,true])for(const stage of (manor?[3]:[1,2,3,4])){
   await page.evaluate(({stage,clean})=>{
    Object.assign(window,{proof:atlas,boy:false,houseLevel:Math.min(stage,3),raised:stage===4,clean});
    document.querySelector('#hud').style.visibility=clean?'hidden':'';
    Qingwan.cancel();
   },{stage,clean});
   await page.waitForTimeout(300);
   await page.screenshot({path:path.join(folder,width+'-'+(manor?'3庄园':stage===4?'3高':stage)+(clean?'-净景':'')+'.png')});
  }
  await page.close();continue;
 }
 if(!second)await shot('原貌');await shot('小院');await shot('净景',true,true);
 await page.evaluate(()=>{window.clean=false;document.querySelector('#hud').style.visibility='';Qingwan.cancel()}); const p=await page.evaluate(()=>Qingwan.site('bridge'));await page.touchscreen.tap(p.x,p.y);await page.locator('#returnYard').waitFor();await page.waitForTimeout(1900);
 for(let i=0;i<3;i++)await shot('集市'+(i+1),false,false,i);
 await shot('街景',true,false,2);
 await page.close();
 }
 }finally{await browser.close()}
})();

// 用 2.0.2 的隔离副本绘制 WORK-065，不向玩家存档写入建筑等级。
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const coopV2=process.argv.includes('--coop-v2');
const root=path.resolve(__dirname,'..'),first=path.join(root,'docs/WORK-065'),out=coopV2?path.join(first,'coop-v2'):first,dir=path.resolve(process.argv[2]);
fs.mkdirSync(dir);fs.cpSync(path.join(root,'game'),dir,{recursive:true});
fs.copyFileSync(path.join(first,'atlas.png'),path.join(dir,'atlas.png'));
if(coopV2)fs.copyFileSync(path.join(out,'atlas.png'),path.join(dir,'coop.png'));
const world=path.join(dir,'world.js'),src=fs.readFileSync(world,'utf8');
const start='    shade(c,0,-s.r*.65,size*.56,size*.19);';
assert(src.includes(start));
fs.writeFileSync(world,src.replace(start,`    if(window.sample?.[id]){
      const [a,b,w,h,width]=sample[id][tier],height=width*h/w;
      shade(c,0,-s.r*.65,width*.5,width*.16);
      c.drawImage(id==='coop'&&window.coopSheet||sheet,a,b,w,h,-width/2,-height,width,height);
      c.restore();return;
    }
`+start));
const sample={
 mill:[[44,110,254,243,170],[369,52,294,303,210],[703,7,361,359,252]],
 coop:[[54,467,207,237,173],[337,420,308,292,231],[673,367,398,353,289]],
 stove:[[53,834,197,181,161],[330,747,269,278,202],[634,723,440,328,286]],
 glass:[[24,1147,240,265,182],[298,1099,301,319,227],[620,1052,458,381,282]]
};
const shots={mill:[1280,530,2.12],coop:[360,1275,1.96],stove:[1480,718,1.96],glass:[240,958,1.96]};
if(coopV2)sample.coop=[[55,230,473,440,199],[594,145,663,558,252],[1285,0,857,709,315]];
(async()=>{
 const b=await require('playwright-core').chromium.launch();
 try{
 const p=await b.newPage({viewport:{width:1280,height:720},hasTouch:true,isMobile:true,offline:true});
 const errors=[];p.on('pageerror',e=>errors.push(e.message));
 const tap=async id=>p.locator('#'+id).tap();
 await p.addInitScript(()=>{const dawn=Math.floor(Date.now()/600000)*600000+80000;Date.now=()=>dawn+Math.round(performance.now())});
 await p.goto(pathToFileURL(path.join(dir,'index.html')).href);
 await tap('newFarm');await tap('girl');await tap('start');
 await p.evaluate(()=>{
   const s=structuredClone(Farm.state);
   Object.assign(s,{coins:200,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
    unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
   s.plots=Array.from({length:13},(_,i)=>i%6===5?null:{crop:['wheat','carrot','tomato'][Math.floor(i/4)%3],plantedAt:Date.now()-90000});
   s.town.bridge=true;s.garden={stage:2,rev:2,coupon:false,pots:Array(3).fill(null),gifts:3,stems:[0,0,0],delivered:0,wraps:[0,0]};
   localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await p.reload();await tap('continueFarm');await p.locator('#tray').waitFor();
 await p.evaluate(async ([data,v2])=>{
   if(v2){window.coopSheet=new Image();coopSheet.src='coop.png';await coopSheet.decode()}
   window.sheet=new Image();sheet.src='atlas.png';await sheet.decode();
   window.sample=data;window.tier=0;
 },[sample,coopV2]);
 for(const [width,height] of [[1280,720],[667,375]]){
  await p.setViewportSize({width,height});
  for(const [id,view] of Object.entries(coopV2?{coop:shots.coop}:shots))for(let tier=0;tier<3;tier++){
   await p.evaluate(([tier,x,y,z])=>{window.tier=tier;Qingwan.focus({x,y},z)},[tier,...view]);
   await p.waitForTimeout(220);
   const q=await p.evaluate(id=>{const q=Qingwan.site(id);return document.elementFromPoint(q.x,q.y)?.id},id);
   assert.equal(q,'world',id);
   await p.screenshot({path:path.join(out,width+'-'+id+'-'+(tier+1)+'.png')});
  }
 }
 assert.deepEqual(errors,[]);
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

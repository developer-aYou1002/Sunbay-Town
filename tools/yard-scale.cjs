// node tools/yard-scale.cjs <新建临时目录>。仅在隔离副本中替换布局。
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),dir=path.resolve(process.argv[2]),out=path.join(root,'docs/WORK-064/地图定标');
fs.mkdirSync(dir);fs.cpSync(path.join(root,'game'),dir,{recursive:true});
function change(name,fn){
 const p=path.join(dir,name+'.js');fs.writeFileSync(p,fn(fs.readFileSync(p,'utf8')));
}
change('layout',s=>s.replace('land:0','land:2').replace('gate:[108,110]','gate:[-40,175]')
 .replace('420,270','560,480').replace('180,520','240,1030').replace('1240,400','1280,570')
 .replace('300,740','360,1340').replace('1480,640','1480,770').replace('well:null','well:pos(280,610)')
 .replace(/const \[x,y,r\]=n<=12.*;/,'const [x,y,r]=[1120,769,56];')
 .replace('function grid(n){','for(const pair of coords)pair.reverse();function grid(n){')
 .replace('n<15?pos(377,518):pos(346,527)','pos(630,902)')
 .replace('const blocks=fixed.slice();',`const blocks=fixed.slice();
 const walls=[[50,590,540,345],[540,345,1030,590],[50,590,540,835],[710,750,1030,590]];
 for(const [x,y,X,Y] of walls)blocks.push(hull([...diamond(pos(x,y),17),...diamond(pos(X,Y),17)]));
 blocks.push(diamond(pos(810,622),61));`));
change('world',s=>s.replace('far=.91','far=.81').replace('function reset(){Object.assign(cam,{x:836,y:470','function reset(){Object.assign(cam,{x:836,y:640')
 .replace('shade(c,0,-s.r*.65,size*.56,size*.19);sprite(c,s.art,0,0,size);',`
 if(id==='home'&&window.villa){
  shade(c,0,-45,221,57);c.drawImage(window.villa,0,120,813,780,-216,-357,444,373);
 }else{shade(c,0,-s.r*.65,size*.56,size*.19);sprite(c,s.art,0,0,size);}`)
 .replace('function town(c,t){',fs.readFileSync(path.join(__dirname,'yard-layers.js'),'utf8')+'\nfunction town(c,t){')
 .replace('plotLand(c,edit);','plotLand(c,edit);if(window.villa)courtyard(c);')
 .replace('if(!painted&&s.y>pos.y)hero();','if(!painted&&s.y>pos.y&&pos.y<750)hero();')
 .replace('if(!painted)hero();','if(window.villa)frontFence(c);if(!painted)hero();')
 .replace('effects(c,t);petals(c,t);','effects(c,t);petals(c,t);if(window.dimension)measureCourt(c);')
 .replace('if(quay.inside())quay.labels(ctx);','if(window.hideLabels){}else if(quay.inside())quay.labels(ctx);'));
change('farmer',s=>s.replace('c.translate(x,y-bounce);',`$&
 if(window.villa){c.drawImage(window.villa,1151,176,360,690,-52,-187,104,191);c.restore();return;}`));
(async()=>{
 const browser=await require('playwright-core').chromium.launch();
 try{
 const p=await browser.newPage({viewport:{width:1440,height:810},isMobile:true,hasTouch:true,offline:true});
 p.setDefaultTimeout(5000);p.on('pageerror',e=>console.error(e.message));
 const tap=id=>p.locator('#'+id).tap();
 await p.addInitScript(()=>{const t=Date.now();Date.now=()=>Math.floor(t/600000)*600000+80000+Math.round(performance.now())});
 await p.goto(require('node:url').pathToFileURL(path.join(dir,'index.html')).href);
 const validation=await p.evaluate(()=>{
  const H=Homestead,l=H.initial(true),result={check:H.check(l),layout:l,tests:[]};
  for(let n=3;n<=24;n++){
   const paths=H.navigation(l,{mill:[],coop:[],stove:[],glass:true},n),spawn=H.field(n).spawn;
   const doors=['home','well','mill','coop','stove','glass','bridge','mailbox'];
   const blocked=doors.filter(id=>!paths.path(spawn,H.entry(l,id)));
   const visits=Array.from({length:n},(_,i)=>paths.approach(spawn,H.tile(i,H.grid(n)))).filter(Boolean).length;
   result.tests.push({n,blocked,visits,home:paths.path(spawn,H.entry(l,'home'))});
  }
  return result;
 });
 console.log(validation.check,validation.tests.at(-1));
 assert.equal(validation.check,'');
 assert(validation.tests.every(r=>r.blocked.length===0&&r.visits===r.n));
 await tap('newFarm');await tap('girl');await tap('start');
 const data='data:image/png;base64,'+fs.readFileSync(path.join(root,'docs/WORK-063/第二版/晴湾春日.png')).toString('base64');
 for(const n of [13,24]){
  await p.evaluate(n=>{
   const s=structuredClone(Farm.state);
   Object.assign(s,{coins:80,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
    unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
   s.plots=Array.from({length:n},(_,i)=>i%6===5?null:{crop:['wheat','carrot','tomato'][Math.floor(i/4)%3],plantedAt:Date.now()-90000});
   s.town.bridge=true;s.layout=Homestead.initial(true);
   s.garden={stage:2,rev:2,coupon:false,pots:Array(3).fill(null),gifts:3,stems:[0,0,0],delivered:0,wraps:[0,0]};
   localStorage.setItem(Farm.key,JSON.stringify(s));
  },n);
  await p.reload();
  await p.evaluate(async data=>{window.villa=new Image();villa.src=data;await villa.decode()},data);
  await tap('continueFarm');await p.locator('#foldYard').waitFor();
  async function shot(name,x,y,z,hide=false){
   const cam=await p.evaluate(({x,y,z,hide})=>{
    document.querySelector('#hud').style.visibility=hide?'hidden':'';
    window.hideLabels=hide;Qingwan.focus({x,y},z);return Qingwan.camera();
   },{x,y,z,hide});
   console.log(name,cam);await p.waitForTimeout(400);
   await p.screenshot({path:path.join(out,name+'.png')});
  }
  if(n===13){
   await shot('默认中景',836,640,1);
   await shot('农场中景',836,722,.84,true);
   await p.evaluate(()=>window.dimension=true);
   await shot('间距',836,722,.84,true);
   await p.evaluate(()=>window.dimension=false);
   await p.setViewportSize({width:667,height:375});await shot('手机中景',836,640,1);
   await p.setViewportSize({width:1440,height:810});
   await shot('庭院',570,555,1.22,true);
  }else{
   await p.setViewportSize({width:1440,height:1080});await shot('满田全景',836,800,.815,true);await p.setViewportSize({width:1440,height:810});
   await shot('田边',836,1095,1);
   for(const i of [0,23]){
    const q=await p.evaluate(i=>Qingwan.center(i),i);
    assert.equal(await p.evaluate(({x,y})=>document.elementFromPoint(x,y).id,q),'world');
    await p.touchscreen.tap(q.x,q.y);await p.waitForTimeout(300);
    assert.equal(await p.evaluate(i=>!!Farm.state.plots[i],i),i===23);
   }
  }
 }
 fs.writeFileSync(path.join(out,'routes.json'),JSON.stringify(validation,null,2));
 }finally{await browser.close()}
})();

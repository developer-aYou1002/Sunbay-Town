// WORK-066：在不存在的临时目录生成 2.0.3 独立预览，禁止写入正式存档。
const fs=require('node:fs'),path=require('node:path'),{pathToFileURL}=require('node:url'),assert=require('node:assert/strict');
const dir=path.resolve(process.argv[2]),base=path.join(__dirname,'../docs/WORK-066');
const v2=process.argv.includes('--v2'),out=v2?path.join(base,'v2'):base;
fs.mkdirSync(dir);fs.cpSync(path.join(__dirname,'../game'),dir,{recursive:true});
fs.copyFileSync(path.join(base,'atlas.png'),path.join(dir,'atlas.png'));
if(v2)fs.copyFileSync(path.join(out,'atlas.png'),path.join(dir,'spring.png'));
function edit(file,from,to){
 const f=path.join(dir,file+'.js'),s=fs.readFileSync(f,'utf8');
 assert(s.includes(from),from);fs.writeFileSync(f,s.replace(from,to));
}
// 摊主已在花摊内出镜，街面保留面点师。
edit('daily',"market?['vendor','baker']","market?['baker']");
edit('quay','    function deck(c){',`
    const stages={
      tailor:[[34,106,252,257,199],[315,68,332,296,232],[672,0,397,364,268]],
      stall:[[16,430,262,269,244],[293,419,335,281,311],[640,373,442,329,379]],
      lodging:[[8,780,290,254,259],[301,704,329,331,297],[635,709,443,326,368]],
      fountain:[[10,1174,259,218,192],[292,1104,319,297,233],[622,1044,451,376,283]]
    };
    const decor={
      palace:[20,0,1216,643],tea:[22,644,298,278],rack:[346,665,271,254],
      seat:[626,710,339,200],lamp:[1014,640,207,278],
      shopper:[77,924,254,326],coffee:[371,919,190,329],bouquet:[656,918,232,336],guest:[982,924,158,327]
    };
    function prop(c,key,x,y,w,flip=false){
      const [a,b,u,v]=decor[key],h=v*w/u;
      c.save();c.translate(x,y);if(flip)c.scale(-1,1);
      shade(c,0,-w*.048,w*.47,w*.11);
      c.drawImage(window.spring,a,b,u,v,-w/2,-h,w,h);c.restore();
    }
    function show(c,id,x,y,scale=1){
      const [a,b,w,h,width]=stages[id][window.tier||0],d=width*scale;
      shade(c,x,y-d*.072,d*.47,d*.107);
      c.drawImage(window.marketArt,a,b,w,h,x-d/2,y-d*h/w,d,d*h/w);
    }
    function garland(c,x,y,X,Y,drop,count){
      c.save();c.strokeStyle='#85501e';c.lineWidth=3;c.beginPath();c.moveTo(x,y);
      c.quadraticCurveTo((x+X)/2,(y+Y)/2+2*drop,X,Y);c.stroke();
      for(let j=1;j<count;j++){
        const f=j/count;
        c.save();c.translate(x+(X-x)*f,y+(Y-y)*f+4*drop*f*(1-f));c.rotate(Math.atan2(Y-y+4*drop*(1-2*f),X-x));
        c.fillStyle=['#db583c','#ffcc54','#4cb491','#fc9464'][j%4];c.strokeStyle='#8f511f';c.lineWidth=1.4;
        c.beginPath();c.moveTo(-9,0);c.lineTo(9,0);c.lineTo(0,22);c.closePath();c.fill();c.stroke();
        oval(c,0,6,2.5,2.5,'#ffffdc');c.restore();
      }
      c.restore();
    }
    function deck(c){`);

edit('quay',"shade(c,1570,179,55,15);sprite(c,town.vendor?'flowershop':'stall',1570,188,101);",`
        if(!window.marketArt)return;
        show(c,'stall',1585,166,.38);
        if(window.tier){
          for(const [x,y] of [[1289,313],[1513,207]]){
            sprite(c,'gateLight',x,y,62);
            sprite(c,'flowers',x-10,y+11,55);
          }
          if(window.tier===2){
            garland(c,1289,242,1513,136,21,10);
            for(const [x,y] of [[1358,316],[1418,287],[1479,258],[1541,228]])sprite(c,'pink',x,y,52);
          }
        }`);
edit('quay',"const {id,x,y,width}=o;", "const {id,x,width}=o,y=id==='lodging'?395:o.y;");
const q=fs.readFileSync(path.join(dir,'quay.js'),'utf8');
edit('quay',q.slice(q.indexOf("        if(id==='fountain'&&!town.fountain)"),q.indexOf("          if(id==='fountain'&&!reduced)")),`        {
          show(c,id,x,y);
          if(id==='fountain'&&window.tier){
            for(const dx of [-1,1]){
              sprite(c,window.tier===1?'flowers':'pink',x+dx*129,y-8,98);
              if(window.tier===2){
                sprite(c,'gateLight',x+dx*173,y-31,68);
                sprite(c,'flowers',x+dx*176,y-10,63);
              }
            }
          }
`);
edit('quay','TownOutfits.kiosk(c,1270,700);',`
      const grand=window.spring&&window.tier===2;
      if(grand){
        prop(c,'palace',1270,730,435);
        TownOutfits.kiosk(c,1166,730);
        prop(c,'rack',1507,730,114);
        prop(c,'guest',1425,759,48);
      }else{show(c,'tailor',1270,730);TownOutfits.kiosk(c,1270,730)}
      if(window.spring){
        prop(c,'tea',425,750,173);
        prop(c,'seat',818,728,174);
        prop(c,'coffee',637,672,65);
        sprite(c,'flowers',343,764,75);
        sprite(c,'flowers',917,750,84);
        if(window.tier){
          prop(c,'lamp',717,731,99);
          prop(c,'shopper',570,759,89);
          prop(c,'bouquet',365,615,73,true);
          sprite(c,'pink',712,760,79);
        }
        if(grand){
          prop(c,'lamp',1481,519,108);
          sprite(c,'flowers',1481,539,91);
          prop(c,'lamp',203,628,86);
          sprite(c,'flowers',201,654,72);
          SunbayPets.draw(c,{kind:'dog'},621,775,.53,0,true);
        }
      }
      if(window.tier)for(const [x,y] of (window.spring?[[211,478]]:[[211,478],[1501,505],[1023,740],[450,748]]))sprite(c,'flowers',x,y,95);
      if(window.view==='night'){
        c.save();
        for(const [x,y] of [[308,227],[365,179],[422,165],[481,170],[540,192],[595,229],[1091,250],[1280,248],[1390,259],[1266,599]]){
          c.shadowBlur=10;c.shadowColor='#ffab1f';oval(c,x,y,3,3,'#fffbc5');
        }
        c.restore();
      }
      if(window.tier===2){
        garland(c,622,158,1000,158,40,18);
        for(const x of [622,1000]){
          c.fillStyle='#854c29';c.fillRect(x-4,158,8,122);
          sprite(c,'gateLight',x,206,50);sprite(c,'flowers',x,296,76);
        }
      }`);
edit('outfits','  function kiosk(c,x,y){',`  function kiosk(c,x,y){
    if(window.marketArt){
      c.save();c.translate(x-154,y-3);
      function bar(a,b,w,h,color){
        c.fillStyle=color;c.strokeStyle='#853d19';c.lineWidth=2;
        c.beginPath();c.roundRect(a,b,w,h,5);c.fill();c.stroke();
      }
      c.drawImage(tailor,-47,-173,94,128);
      bar(-56,-42,112,43,'#c76f38');bar(-51,-33,102,26,'#f49a69');
      bar(-61,-49,122,13,'#ffca83');
      for(let i=0;i<3;i++)bar(-51+i*3,-57-i*7,42,8,['#85c9ac','#ffe2a2','#ff8c98'][i]);
      for(let i=0;i<3;i++)bar(7+i*14,-66,12,18,['#94cdd4','#f5cf5a','#f6867e'][i]);
      for(let i=0;i<3;i++){
        bar(7+i*14,-68,12,4,'#ffda89');
        bar(7+i*14,-54,12,4,'#ffda89');
      }
      for(const a of [-44,44]){
        c.fillStyle='#ffdc83';c.beginPath();c.arc(a,-21,3,0,Math.PI*2);c.fill();
      }
      c.strokeStyle='#ffdb94';c.setLineDash([3,3]);c.lineWidth=1.7;c.strokeRect(-47,-29,94,19);
      c.fillStyle='#fff7c9';c.font='bold 21px sans-serif';c.textAlign='center';c.fillText('✂',0,-13);
      c.restore();return;
    }`);
edit('quay',"sign(c,1270,724,","sign(c,1270,752,");
edit('quay','o.y+(o.r?27:0)',"o.id==='lodging'?418:o.y+(o.r?27:0)");
edit('quay',"stall:'花种摊 ›',lodging:'蓝门小楼 · '+(Number(town.vendor)+Number(town.baker))+'/2'","stall:'红棚花摊 ›',lodging:'蓝门小楼 ›'");
edit('quay',"sign(c,1270,752,","if(window.view==='market'||window.view==='tailor')sign(c,1270,752,");
edit('quay','for(const o of places)sign(c,','for(const o of places)if(window.view==="market"||window.view===o.id)sign(c,');
edit('quay',"if(pos.y<430)drawHero();",`
      if(window.tier){
        c.save();c.translate(835,414);c.scale(1,.51);
        for(const [r,color,line] of [[241,'#9f642f',4],[231,'#ffefb8',13],[220,'#cf8a42',5]]){
          c.beginPath();c.arc(0,0,r,0,Math.PI*2);c.strokeStyle=color;c.lineWidth=line;c.stroke();
        }
        for(let j=0;j<32;j++){
          c.rotate(Math.PI/16);c.fillStyle=j%2?'#bb7551':'#67ab99';c.fillRect(226,-7,10,14);
        }
        c.restore();
      }
      if(pos.y<430)drawHero();`);
if(v2){
 edit('daily',"const r=h*.18;","const r=h*.127;");
 edit('daily',"#ffdf83af","#ffdf8364");
 edit('daily',"#ffb73540","#ffb73528");
 edit('daily','const {phase}=Farm.sky(),home=',"const phase=market?1:Farm.sky().phase,home=");
 edit('world','SunbayDay.light(ctx,t,w,h,pixel,reduced,lamps.map(screen));',`
   if(window.view==='night'){
     lamps.push({x:417,y:390},{x:425,y:672},{x:1250,y:655},{x:1400,y:658},{x:1172,y:339},{x:1290,y:339},{x:835,y:388});
     if(window.tier)lamps.push({x:717,y:618});
     if(window.tier===2)lamps.push({x:203,y:528},{x:1481,y:392});
   }
   SunbayDay.light(ctx,t,w,h,pixel,reduced,lamps.map(screen));`);
}
const shots={market:[836,470,1],tailor:[1244,610,1.87],stall:[435,368,1.7],lodging:[1224,270,1.68],fountain:[835,354,1.86],bridge:[1398,213,1.85]};
(async()=>{
 const browser=await require('playwright-core').chromium.launch();
 try{
 const page=await browser.newPage({viewport:{width:1280,height:720},isMobile:true,hasTouch:true,offline:true});
 const errors=[];page.on('pageerror',e=>errors.push(e.message));page.setDefaultTimeout(12000);
 const tap=id=>page.locator('#'+id).tap();
 await page.addInitScript(()=>{Date.now=()=>1800000080000});
 await page.goto(pathToFileURL(path.join(dir,'index.html')).href);
 await tap('newFarm');await tap('girl');await tap('start');
 await page.evaluate(()=>{
 const s=structuredClone(Farm.state);
 Object.assign(s,{coins:80,completed:1,xp:10,level:2,baked:true,workshops:{mill:[],coop:[],stove:[]},
 unlocks:{orders:true,expansion:true},order:{id:2,client:'面点师',items:{wheat:2,carrot:2},coins:24,xp:5}});
 s.plots.push(null);s.layout.level=2;
 s.town={bridge:true,vendor:true,baker:true,bought:1,sown:1,fountain:true};
 localStorage.setItem(Farm.key,JSON.stringify(s));
 });
 await page.reload();await tap('continueFarm');await page.locator('#foldYard').waitFor();
 await page.evaluate(async()=>{window.marketArt=new Image();marketArt.src='atlas.png';await marketArt.decode()});
 if(v2)await page.evaluate(async()=>{window.spring=new Image();spring.src='spring.png';await spring.decode()});
 async function shoot(id){
   for(const [width,height] of [[1280,720],[667,375]]){
    await page.setViewportSize({width,height});
    for(let i=0;i<3;i++){
      await page.evaluate(([i,[x,y,z],id])=>{window.view=id;window.tier=i;Qingwan.focus({x,y},z)},[i,shots[id],id]);
      await page.waitForTimeout(170);
      await page.screenshot({path:path.join(out,width+'-'+id+'-'+(i+1)+'.png')});
    }
   }
   console.log(id);
 }
 if(!v2)await shoot('bridge');else await page.evaluate(()=>Qingwan.focus({x:1398,y:213},1.85));
 const pt=await page.evaluate(()=>Qingwan.site('bridge'));
 await page.touchscreen.tap(pt.x,pt.y);await page.locator('#returnYard').waitFor();await page.waitForTimeout(2000);
 if(v2){
   Object.assign(shots,{cafe:[593,638,1.66],square:[836,470,1],night:[836,470,1]});
   for(const id of ['market','tailor','cafe','square','night']){
     if(id==='square')await page.evaluate(()=>{document.querySelector('#hud').style.visibility='hidden'});
     if(id==='night')await page.evaluate(()=>{Date.now=()=>1800000530000});
     await shoot(id);
   }
 }else for(const id of Object.keys(shots))if(id!=='bridge')await shoot(id);
 assert.deepEqual(errors,[]);
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});

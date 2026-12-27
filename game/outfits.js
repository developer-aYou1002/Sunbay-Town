// 图集依次为斜前站立和步态、农活、转向、背面和俯身、斜后步态。
// 每帧记录取图框和头部中线，脚底对齐世界坐标，弯腰时重心向脚跟回移。
window.TownOutfits=(()=>{
  'use strict';
  const frames={
    'boy-daily':[
      [79,6,122,296,60],[312,6,163,297,79],[587,6,126,296,60],[811,6,168,297,77],
      [44,313,182,299,86],[303,312,182,300,80],[546,356,172,256,102],[819,312,167,300,63],
      [73,620,121,288,61],[325,620,123,288,60],[584,620,121,288,60],[836,621,124,286,62],
      [61,919,129,293,62],[322,920,121,293,61],[573,920,132,293,67],[806,944,160,269,95],
      [67,1230,125,295,61],[297,1230,160,299,80],[561,1230,135,294,70],[810,1232,156,297,82],
    ],
    'boy-sport':[
      [55,9,134,314,68],[278,9,172,315,80],[526,9,134,313,67],[746,9,176,315,81],
      [39,335,193,310,84],[283,335,182,310,77],[512,382,164,263,92],[754,332,180,313,68],
      [55,655,134,310,68],[284,656,134,309,68],[525,656,138,309,69],[766,657,131,308,66],
      [52,974,130,309,65],[292,977,131,305,65],[520,978,137,305,70],[749,991,163,292,93],
      [56,1298,131,310,65],[269,1298,164,314,87],[517,1298,142,311,76],[744,1298,167,314,89],
    ],
    'boy-knit':[
      [60,7,125,303,62],[280,7,165,304,72],[532,8,132,302,61],[753,7,169,303,74],
      [39,333,180,302,85],[282,329,182,307,72],[513,380,157,257,88],[761,329,168,307,64],
      [57,654,129,302,65],[291,654,130,302,64],[527,655,130,301,65],[769,655,128,301,64],
      [53,974,131,308,65],[295,974,128,308,63],[528,975,132,308,68],[757,995,158,285,89],
      [54,1302,127,307,63],[272,1305,162,307,87],[523,1306,137,306,72],[757,1306,166,305,88],
    ],
    'girl-daily':[
      [51,5,141,311,75],[291,5,151,310,77],[541,5,142,313,70],[762,4,177,310,90],
      [28,328,192,307,89],[277,329,196,306,87],[505,376,176,254,108],[762,327,183,308,77],
      [58,651,133,309,66],[296,647,139,316,69],[537,647,142,313,72],[781,647,136,311,68],
      [54,970,132,314,68],[296,976,138,305,71],[518,974,160,311,91],[747,1010,180,272,107],
      [46,1298,135,310,71],[275,1298,162,312,88],[527,1299,142,308,78],[765,1298,159,313,86],
    ],
    'girl-sport':[
      [61,6,142,296,70],[311,6,148,295,75],[572,8,142,294,69],[818,7,171,294,79],
      [48,317,188,289,79],[304,316,189,290,79],[541,362,177,241,100],[814,316,172,290,76],
      [60,619,133,293,66],[313,620,140,292,67],[568,620,143,292,68],[825,621,143,291,67],
      [58,928,132,294,65],[313,930,128,291,65],[552,929,163,293,85],[799,950,179,270,99],
      [62,1235,124,295,63],[298,1235,155,295,83],[560,1236,143,290,77],[812,1236,157,294,80],
    ],
    'girl-knit':[
      [55,1,138,320,71],[288,3,164,317,75],[538,6,130,316,61],[759,6,174,313,78],
      [40,326,178,309,77],[279,327,191,308,76],[512,369,158,263,90],[764,327,166,308,59],
      [59,647,136,321,67],[300,648,130,318,62],[545,648,121,317,55],[771,650,134,313,64],
      [63,982,120,306,61],[296,972,130,316,66],[530,972,146,316,77],[758,993,166,290,94],
      [58,1299,123,313,63],[276,1298,163,317,83],[531,1297,133,314,71],[765,1302,159,313,82],
    ],
  };
  const assets=Object.keys(frames);
  let images,tailor;
  function init(source){
    images=source;
    // 毛线图里的半透明纸纹在浅色天空上会形成方块。绘制时收紧透明边缘，缓存复用。
    const wool=source['girl-knit'],layer=document.createElement('canvas');
    layer.width=wool.width;layer.height=wool.height;
    const c=layer.getContext('2d');
    c.drawImage(wool,0,0);c.globalCompositeOperation='destination-in';
    c.drawImage(wool,0,0);c.drawImage(wool,0,0);
    layer.dataset.sheet='girl-knit';images['girl-knit']=layer;
    tailor=document.createElement('canvas');tailor.width=136;tailor.height=179;
    tailor.getContext('2d').drawImage(layer,59,647,136,179,0,0,136,179);
  }
  // 复用原角色的骨架和遮挡。新衣按朝向绘制布料、领子和缝线。
  const patterns={
    morning:['daily','#65b8ba','#1d6469'],sage:['knit','#a5c576','#507545'],
    baking:['daily','#f6edcb','#ae5b32'],rain:['sport','#ffc735','#e2771d'],
    weekend:['knit','#d0915f','#683d36'],star:['daily','#345487','#142952'],
    petal:['daily','#df536e','#8d3550'],gala:['knit','#8666c1','#523378'],breeze:['sport','#1685ad','#164877']};
  // 旧存档以套装 ID 持有权利。原画的发型、鞋、裤脚与身体共用骨架；
  // 装饰和外衣可复用同一骨架的版型。整套原画不切分，防止转身露出另一套的轮廓。
  function fit(hero,suit,i=0){
    if(!['girl','boy'].includes(hero)||!Object.hasOwn(Farm.suits,suit)||
      !Number.isInteger(i)||i<0||i>=20)throw new RangeError('未知穿搭或动作');
    const base=patterns[suit]?.[0]||suit,body=hero+'-'+base;
    const sheet=hero+'-'+suit,work=i>=4&&i<=7;
    const gear=work?['seeds','can','shears','basket'][i-4]:null;
    return {body,hair:body,shoes:body,trousers:body,coat:sheet,
      accessory:hero==='girl'&&base==='farmer'?'straw':sheet,
      frame:i,gear,whole:base===suit,back:i>=16||i>=12&&i<=13};
  }
  const cloth=new Map();
  function garment(hero,id){
    const key=hero+'-'+id;
    if(cloth.has(key))return;
    const [base,color,dark]=patterns[id],src=hero+'-'+base;
    frames[key]=frames[src];eyes[key]=eyes[src];
    const sheet=document.createElement('canvas');
    sheet.width=images[src].width;sheet.height=images[src].height;sheet.dataset.sheet=key;
    const c=sheet.getContext('2d');
    c.drawImage(images[src],0,0);
    frames[key].forEach(([x,y,w,h,axis],i)=>{
      const side=[10,11,13,14].includes(i),back=fit(hero,id,i).back,bent=i===6||i===15;
      const front=i===8,angle=i===13||i===14?-1:1;
      const mid=axis+(front||back?0:side?14:bent?-22:10);
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      c.translate(x+mid,y+h*(bent?.54:.425));c.scale((side?.63:1)*angle,h/305);
      // 工作帧把手臂、壶身和篮口留在前景。坐标相对衣领，按每套原画的肩线修正。
      const gear=fit(hero,id,i).gear;
      if(gear){
        const inset=base==='sport'?4:base==='knit'?-3:0;
        const edge={
          seeds:[[25,4],[14,13],[-27,19],[-26,37],[6,50],[1,102]],
          can:[[27,1],[20,11],[-28,14],[-27,35],[-7,42],[-14,88]],
          shears:[[16,3],[6,16],[-2,54],[-3,87]],
          basket:[[17,1],[12,8],[-31,13],[-27,42],[-12,62],[-7,71],[12,85],[18,120]]
        }[gear];
        c.beginPath();c.moveTo(-70,-10);c.lineTo(36,-10);
        for(const [u,v] of edge)c.lineTo(u+inset,v);
        c.lineTo(-70,125);c.closePath();c.clip();
      }
      c.globalCompositeOperation='source-atop';
      const apron=id==='petal',len=bent?60:apron?98:hero==='boy'?65:75;
      const fabric=c.createLinearGradient(-39,0,38,0);
      fabric.addColorStop(0,dark);fabric.addColorStop(.55,color);fabric.addColorStop(1,dark);
      c.fillStyle=fabric;c.strokeStyle=dark;c.lineWidth=2;
      c.beginPath();c.moveTo(-26,4);c.quadraticCurveTo(0,14,26,4);
      c.lineTo(31,40);c.lineTo(42,len);c.quadraticCurveTo(0,len+13,-42,len);c.lineTo(-31,40);c.closePath();c.fill();c.stroke();
      c.strokeStyle='#ffe7b7';c.lineWidth=5;c.beginPath();c.moveTo(-29,4);c.lineTo(0,24);c.lineTo(28,4);c.stroke();
      if(['morning','sage','baking','rain','weekend','star'].includes(id)){
        // 衣摆、背带、门襟和贴花随身体缩短或侧转，保留原帧的手与提篮轮廓。
        const girl=hero==='girl',hem=bent?55:girl?100:76;
        const ink=girl&&id==='star'?'#f7efd9':color;
        const line=(points,width,tint)=>{
          c.strokeStyle=tint;c.lineWidth=width;c.beginPath();
          points.forEach(([u,v])=>c.lineTo(u,v));c.stroke();
        };
        const dot=(u,v,r,tint)=>{c.fillStyle=tint;c.beginPath();c.arc(u,v,r,0,7);c.fill()};
        const panel=(u,v,w,h,tint)=>{c.fillStyle=tint;c.fillRect(u,v,w,h)};
        const coat=(top,bottom,w,shade)=>{
          c.fillStyle=shade;c.beginPath();c.moveTo(-29,top);c.lineTo(29,top);
          c.lineTo(w,bottom);c.quadraticCurveTo(0,bottom+10,-w,bottom);c.closePath();c.fill();
        };
        const check=(y,h,tint)=>{
          c.save();c.globalAlpha=.48;
          for(let x=-30;x<36;x+=15)panel(x,y,6,h,tint);
          for(let v=y;v<y+h;v+=13)panel(-34,v,68,5,tint);
          c.restore();
        };
        if(id==='morning'){
          coat(35,hem,40,girl?'#275d79':'#33536b');
          if(!girl&&!bent)line([[0,59],[0,77]],3,'#18324b');
          panel(-20,22,40,30,'#36637a');
          for(const u of [-15,15]){
            line([[u*1.3,7],[u,29]],8,'#23445b');dot(u,27,3,'#ffce60');
          }
          if(!back)line([[-11,34],[-10,43],[0,47],[10,43],[11,34]],2,'#fff1c3');
        }else if(id==='sage'){
          coat(24,hem,girl?51:32,fabric);
          line([[-32,43],[0,47],[32,43]],7,'#ffe4a9');
          for(let j=0;j<(girl?7:3);j++){
            const x=(j%4-1.5)*16,y=55+Math.floor(j/4)*21;
            if(y>hem)break;
            for(let n=0;n<5;n++)dot(x+4*Math.cos(n*1.257),y+4*Math.sin(n*1.257),3,'#fff5dd');
            dot(x,y,2.7,'#ec9a2d');
          }
        }else if(id==='baking'){
          coat(39,hem,girl?49:36,'#c5513c');check(42,hem-40,'#fff1cb');
          if(!back){
            panel(-19,33,38,hem-37,'#fff5de');
            line([[-13,45],[-12,54],[0,57],[12,54],[13,45]],2,'#b0653d');
            dot(0,49,4,'#e2923a');
          }
          line([[-31,9],[0,26],[30,9]],11,'#a43122');
          if(!back)line([[0,23],[-7,43]],9,'#de4930');
        }else if(id==='rain'){
          coat(9,hem,49,fabric);
          line([[-33,hem-9],[0,hem-5],[33,hem-9]],6,'#fff3bd');
          line([[-31,8],[0,23],[31,8]],9,'#ffdb74');
          if(back)line([[-25,9],[0,29],[25,9]],12,'#e88322');
          else{
            line([[0,18],[0,hem-8]],3,'#b75323');
            for(let j=26;j<hem-10;j+=17)dot(6,j,3,'#fff4ce');
            panel(-28,42,18,13,'#287e96');
          }
        }else if(id==='weekend'){
          coat(27,hem,42,fabric);
          if(!back){
            line([[-24,6],[0,41],[24,6]],9,'#ffe1a2');
            for(const u of [-9,9])for(let y=42;y<hem;y+=14)dot(u,y,3,'#54323d');
          }
          if(girl)for(let j=-3;j<=3;j++)line([[j*8,53],[j*12,hem]],2,'#89523b');
        }else{
          coat(10,hem,girl?53:36,girl?ink:fabric);
          line([[-28,8],[0,28],[28,8]],5,'#ffce58');
          line([[-32,45],[0,47],[32,45]],6,girl?'#5d7bbb':'#e9aa4c');
          if(!back)dot(0,27,5,'#74dce0');
          for(const [u,v] of [[-14,28],[19,52],[-20,73],[3,86]]){
            if(v>hem)continue;
            for(let i=0;i<4;i++)line([[u,v],[u+7*Math.cos(i*1.57),v+9*Math.sin(i*1.57)]],3,'#f0ae32');
            dot(u,v,3,'#ffffe1');
          }
        }
      }else if(id==='gala'){
        const skirt=hero==='girl'&&!bent;
        c.fillStyle=fabric;
        c.beginPath();c.moveTo(-29,42);c.lineTo(29,42);
        c.lineTo(skirt?55:36,skirt?106:82);c.lineTo(0,skirt?115:71);c.lineTo(skirt?-55:-36,skirt?106:82);c.fill();
        c.fillStyle='#efc274';c.fillRect(-31,40,62,6);
        c.fillStyle='#fff4d5';
        for(let j=0;j<5;j++){c.beginPath();c.arc((j-2)*13,skirt?98:55,3,0,7);c.fill()}
        if(!back){
          c.fillStyle='#ffac94';c.beginPath();c.moveTo(-17,9);c.lineTo(17,25);c.lineTo(17,9);c.lineTo(-17,25);c.fill();
          c.fillStyle='#ffe9aa';c.beginPath();c.arc(0,16,5,0,7);c.fill();
        }
      }else if(apron){
        c.fillStyle='#ffcf8a';c.fillRect(-32,42,64,6);
        if(!back&&!bent){
          c.fillStyle='#a43251';c.beginPath();c.roundRect(-19,57,38,27,8);c.fill();
          c.fillStyle='#fff4d7';
          for(let j=0;j<6;j++){c.beginPath();c.arc(8*Math.sin(j*1.047),70+8*Math.cos(j*1.047),5,0,7);c.fill()}
          c.fillStyle='#f6b632';c.beginPath();c.arc(0,70,5,0,7);c.fill();
        }
      }else{
        c.fillStyle='#fffae9';for(let j=35;j<len;j+=13)c.fillRect(-31,j,62,5);
        if(!back){c.fillStyle='#ff7652';c.beginPath();c.moveTo(-9,17);c.lineTo(12,17);c.lineTo(3,41);c.fill()}
      }
      c.restore();
    });
    images[key]=sheet;cloth.set(key,true);
  }
  function kiosk(c,x,y){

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
      c.restore();
  }
  function show(canvas,hero,suit,portrait=false){
    if(patterns[suit])garment(hero,suit);
    const key=hero+'-'+suit;
    if(canvas.dataset.suit===key)return;
    canvas.dataset.suit=key;
    const initial=suit==='farmer',img=images[initial?hero:key];
    const [x,y,w,h]=initial?[0,0,img.width,img.height]:frames[key][8];
    const height=portrait?Math.ceil(h*.54):h;
    const z=Math.min(1,(portrait?108:340)/height);
    canvas.width=Math.round((portrait?height:w)*z);canvas.height=Math.round(height*z);
    const c=canvas.getContext('2d');
    c.imageSmoothingQuality='high';
    c.drawImage(img,x,y,w,height,(canvas.width-w*z)/2,0,w*z,height*z);
  }

  // 停步眨眼和提篮后的笑眼，各套立绘按眼角重新定位。
  const eyes={
    'boy-daily':[153,85,174,85],'boy-sport':[139,94,162,93],'boy-knit':[136,86,159,86],
    'girl-daily':[137,91,164,91],'girl-sport':[142,80,167,79],'girl-knit':[138,94,164,94]
  };
  function blink(c,key,age,finished){
    const ms=age%7850,happy=finished&&age>85&&age<390;
    if(!happy&&!(ms>1690&&ms<1800||ms>5120&&ms<5230))return;
    const points=eyes[key];
    for(let i=0;i<4;i+=2){
      const x=points[i],y=points[i+1],w=i?5:key==='girl-sport'?12:10;
      c.beginPath();c.ellipse(x,y,w,9,0,0,Math.PI*2);
      c.fillStyle='#ffc29a';c.fill();
      c.beginPath();c.moveTo(x-w,y);c.quadraticCurveTo(x,y+(happy?-8:6),x+w,y);
      c.lineWidth=2.4;c.strokeStyle='#51220d';c.stroke();
    }
  }
  function draw(c,hero,suit,i,age,finished,reduced){
    if(patterns[suit])garment(hero,suit);
    const {coat:key}=fit(hero,suit,i),[x,y,w,h,axis]=frames[key][i];
    const height=FarmerRig(hero,i).h;
    const shift=({4:18,5:17,6:44,14:13,15:34}[i]||0);
    const z=height/h;
    c.scale(z,z);c.translate(shift-axis,3-h);
    c.drawImage(images[key],x,y,w,h,0,0,w,h);
    if(!i&&!reduced&&c.globalAlpha===1){
      c.translate(-x,-y);blink(c,patterns[suit]?hero+'-'+patterns[suit][0]:key,age,finished);
    }
  }
  function pose(canvas,hero,suit,frame){
    const look=fit(hero,suit,frame);
    canvas.dataset.suit=look.coat;
    canvas.dataset.pose=String(look.frame);
    canvas.width=260;canvas.height=224;
    const c=canvas.getContext('2d');
    c.translate(130,205);
    c.fillStyle='#7d562531';c.beginPath();c.ellipse(0,-2,49,10,0,0,Math.PI*2);c.fill();
    if(suit!=='farmer')return draw(c,hero,suit,frame,0,false,true);
    const {ax,ay,scale}=FarmerRig(hero,frame);
    const name=frame>=16?'back':hero+(frame>=8?'-turns':'-actions');
    const row=frame>=16?Number(hero==='girl'):Math.floor(frame%8/4);
    c.scale(scale,scale);
    c.drawImage(images[name],frame%4*384,row*512,384,512,-ax,-ay,384,512);
  }
  function owner(canvas){
    canvas.width=canvas.height=200;
    canvas.getContext('2d').drawImage(tailor,32,15);
  }
  return {assets,init,show,draw,fit,pose,kiosk,owner};
})();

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
  const patterns={petal:['daily','#df536e','#8d3550'],gala:['knit','#8666c1','#523378'],breeze:['sport','#1685ad','#164877']};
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
      const side=[10,11,13,14].includes(i),back=i>=12&&i!==15,bent=i===6||i===15;
      const front=i===8,angle=i===13||i===14?-1:1;
      const mid=axis+(front||back?0:side?14:bent?-22:10);
      c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
      c.translate(x+mid,y+h*(bent?.54:.425));c.scale((side?.63:1)*angle,h/305);
      c.globalCompositeOperation='source-atop';
      const apron=id==='petal',len=bent?60:apron?98:hero==='boy'?65:75;
      const fabric=c.createLinearGradient(-39,0,38,0);
      fabric.addColorStop(0,dark);fabric.addColorStop(.55,color);fabric.addColorStop(1,dark);
      c.fillStyle=fabric;c.strokeStyle=dark;c.lineWidth=2;
      c.beginPath();c.moveTo(-26,4);c.quadraticCurveTo(0,14,26,4);
      c.lineTo(31,40);c.lineTo(42,len);c.quadraticCurveTo(0,len+13,-42,len);c.lineTo(-31,40);c.closePath();c.fill();c.stroke();
      c.strokeStyle='#ffe7b7';c.lineWidth=5;c.beginPath();c.moveTo(-29,4);c.lineTo(0,24);c.lineTo(28,4);c.stroke();
      if(id==='gala'){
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
    c.save();c.translate(x,y);
    const box=(x,y,w,h,r,color)=>{c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()};
    const dot=(x,y,r,color)=>{c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()};
    box(-110,-23,220,32,16,'#85421e55');
    box(-100,-136,200,130,12,'#98522c');box(-88,-129,176,98,8,'#ffdda1');
    box(-82,-120,162,80,6,'#934532');
    for(let i=0;i<3;i++)box(-78+i*25,-97,21,49,6,['#75cfc4','#ffc05b','#f38191'][i]);
    c.drawImage(tailor,0,-148,85,112);
    dot(11,-105,9,'#ff748e');dot(16,-109,7,'#ffbe68');dot(12,-107,4,'#fff4cb');
    for(let i=0;i<3;i++)box(-75+i*25,-91,14,3,1,'#fbe8ca');
    box(-106,-53,212,50,10,'#b8603b');box(-110,-56,220,12,5,'#ffbd72');
    box(-98,-39,196,28,6,'#df8063');
    for(let j=0;j<7;j++)box(-112+j*32,-167,33,48,10,j%2?'#ffedc2':'#cf536c');
    box(-105,-171,210,10,5,'#853e31');
    for(let i=0;i<6;i++)box(-110+i*32,-166,29,4,2,'#fff7');
    for(let i=0;i<3;i++)box(-76-i*5,-69-i*12,67,13,6,['#9cbf80','#fff0ad','#eea5b7'][i]);
    for(const x of [-96,95]){dot(x,-111,10,'#f7bd52');dot(x,-111,6,'#fff5b3')}
    box(-96,-38,192,4,2,'#ffc685');
    for(const x of [-84,84])dot(x,-24,4,'#ffd98b');
    c.fillStyle='#fff2c9';c.font='bold 22px sans-serif';c.textAlign='center';c.fillText('✂  裁 缝 铺',0,-16);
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
    const key=hero+'-'+suit,[x,y,w,h,axis]=frames[key][i];
    const height=(hero==='girl'&&(suit==='knit'||suit==='gala')?185:178)*({6:.83,14:.98,15:.91}[i]||1);
    const shift=({4:18,5:17,6:44,14:13,15:34}[i]||0);
    const z=height/h;
    c.scale(z,z);c.translate(shift-axis,3-h);
    c.drawImage(images[key],x,y,w,h,0,0,w,h);
    if(!i&&!reduced&&c.globalAlpha===1){
      c.translate(-x,-y);blink(c,patterns[suit]?hero+'-'+patterns[suit][0]:key,age,finished);
    }
  }
  return {assets,init,show,draw,kiosk};
})();

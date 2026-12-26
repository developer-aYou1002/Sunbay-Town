// 从定稿三视图读取正面、斜俯视两帧，以暖白底色作为透明色键。运行游戏无需 Node。
const path = require('node:path');
const sharp = require('sharp');
const source = path.resolve(__dirname, '../角色概念图/D-田园手绘');
async function importSheet(id, filename, poses) {
  for (const [pose, [left, top, width, height]] of Object.entries(poses)) {
    const buffer = await sharp(path.join(source, filename)).extract({left,top,width,height})
      .ensureAlpha().raw().toBuffer();
    for (let i=0; i<buffer.length; i+=4) {
      const [r,g,b] = [buffer[i],buffer[i+1],buffer[i+2]];
      // 原图无轮廓外投影，皮肤、衣物和高光比底纸暖。
      const paper = Math.min((Math.min(r,g,b)-221)/15,(24-Math.abs(r-b))/12);
      buffer[i+3] = Math.round(255*(1-Math.max(0,Math.min(1,paper))));
    }
    await sharp(buffer,{raw:{width,height,channels:4}}).png().toFile(path.join(__dirname,'../game/assets',id+pose+'.png'));
  }
}
(async () => {
  await importSheet('boy','男主角三视角-无帽无背篓.png',{'':[114,22,326,982],'-field':[1056,146,352,810]});
  await importSheet('girl','女主角三视角.png',{'':[72,9,380,994],'-field':[1054,134,389,802]});
})();

// main 永远使用 game/ 或指定的解压目录。旧目录仅用于复测历史行为和生成迁移输入。
'use strict';
const path = require('node:path');
const archive = path.resolve(__dirname, '../可玩版本');
const main = path.resolve(process.env.SUNBAY_GAME || path.join(__dirname, '../game'));
function dir(version, history = archive) {
  if (version === 'main') return main;
  if (!/^0\.[1-5]$/.test(version)) throw Error('未知的历史快照 ' + version);
  return path.join(history, version);
}
function route(pathname, history) {
  const [, version, ...files] = pathname.split('/');
  return path.join(dir(version, history), ...files);
}
const entry = (version, history) => path.join(dir(version, history), 'index.html');
const yard = v => v === 'main' || v === '0.5';
// 旧档升级的新增内容，完整比较此前字段。
function withTown(old,version=process.env.SUNBAY_VERSION) {
  if(version!=='main')return old;
  const friends=Object.fromEntries(['carpenter','vendor','baker'].map(id=>[id,{points:0,talk:-1,gift:-1,step:0,choice:0}]));
  return {...old,version:7,life:{revision:0,room:[1,6,3,-1,-1,-1],friends},inventory:{...old.inventory,cosmos:0,fish:0},
    town:{bridge:false,bought:0,sown:0,vendor:false,baker:false,fountain:false}};
}
module.exports = {dir, route, entry, yard, withTown};

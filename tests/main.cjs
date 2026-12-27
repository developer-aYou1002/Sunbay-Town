// node tests/main.cjs [--unit | --full] [--engine chromium|webkit] [--game 解压目录] [--out 结果目录]
'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
let engine = 'both', mode = 'core', game = path.join(root, 'game'), out;
while (args.length) {
  const flag = args.shift();
  if (flag === '--game') game = path.resolve(args.shift());
  else if (flag === '--engine') engine=args.shift();
  else if (flag === '--out') out = path.resolve(args.shift());
  else if (flag === '--unit' || flag === '--full') mode = flag.slice(2);
  else throw Error('无法识别的选项 ' + flag);
}
if (!['chromium','webkit','both'].includes(engine)) throw Error('未知浏览器');
if (mode==='unit' && engine!=='both') throw Error('单测无需指定浏览器');
if (!fs.existsSync(path.join(game, 'index.html'))) throw Error('找不到主线入口');
out ||= fs.mkdtempSync(path.join(os.tmpdir(), 'sunbay-'));
fs.mkdirSync(out, {recursive:true});
const env = {...process.env, SUNBAY_VERSION:'main', SUNBAY_GAME:game};
const results = [];
const report = {entry:path.relative(root,game),mode,engine,pass:false,results};
console.log('主线', game, '结果', out);
function run(name, ...params) {
  const dir = path.join(out,name);
  const script = params.shift();
  const cmd = script === '--test' ? [script,...params] : ['tests/'+script+'.cjs',...params,dir];
  const t = Date.now();
  console.log('开始', name);
  const log = fs.openSync(dir+'.log','w');
  const r = spawnSync(process.execPath,cmd,{cwd:root,env,stdio:['ignore',log,log],timeout:300000});
  fs.closeSync(log);
  results.push({name,pass:r.status===0,ms:Date.now()-t});
  if (r.status!==0) {
    console.error(name, r.error || '未通过',fs.readFileSync(dir+'.log','utf8').slice(-1800));
  }
  fs.writeFileSync(path.join(out,'main.json'),JSON.stringify(report,null,2)+'\n');
}
run('unit','--test','tests/land.cjs','tests/replay.cjs','tests/farm-unit.cjs','tests/order-unit-0.4.cjs','tests/yard-unit-0.5.cjs','tests/main-save.cjs','tests/bridge-unit.cjs','tests/kitchen-unit.cjs','tests/life-unit.cjs','tests/street-unit.cjs','tests/festival-unit.cjs');
if (mode!=='unit' && engine!=='webkit') {
  run('mobile-yard','mobile-yard','--check');
  run('title','title-screen','chromium');
  run('first','acceptance','main');
  run('field-play','field-play','chromium');
  for(const [name,script] of [['touch','touch-0.2'],['facing','facing-0.2'],['motion','motion-0.2'],['rest','rest-0.3']])
    run(name,script,'.');
  run('yard','yard-0.5','chromium');
  run('compat','orders-compat-0.4');
  run('errors','production-errors-0.3');
  run('kitchen','kitchen-main','chromium');
  run('safe-area','safe-area-0.5');
}
if (engine==='webkit' || (mode==='full' && engine==='both')) {
  run('webkit-first','webkit-0.2');
  run('webkit-title','title-screen','webkit');
  run('webkit-yard','yard-0.5','webkit');
  run('webkit-kitchen','kitchen-main','webkit');
}
if (mode==='full') {
  for (const browser of engine==='both'?['chromium','webkit']:[engine])
    run('orders-'+browser,'orders-0.4',browser);
}
if(mode!=='unit'){
  for(const browser of engine==='both'?(mode==='full'?['chromium','webkit']:['chromium']):[engine]){
    run('buildings-'+browser,'buildings',browser);
    run('scene2-'+browser,'scene2',browser);
    run('supply-'+browser,'supply',browser);
    run('bloom-'+browser,'bloom',browser);
    run('balance-'+browser,'balance',browser);
    run('gesture-'+browser,'gesture',browser);
    run('style-'+browser,'style',browser);
    run('square-'+browser,'square',browser);
    run('production-'+browser,'production',browser);
    run('court-'+browser,'court',browser);
    run('pets-'+browser,'pets',browser);
    run('townlife-'+browser,'townlife',browser);
    run('glass-'+browser,'glass',browser);
    run('market-'+browser,'market',browser,mode);
    run('life-'+browser,'life',browser);
    run('river-'+browser,'river',browser);
    run('street-'+browser,'street',browser);
    run('festival-'+browser,'festival',browser);
    run('handbook-'+browser,'handbook',browser);
    run('delivery-'+browser,'delivery',browser);
    run('dual-'+browser,'dual',browser);
  }
}
report.pass=results.every(r=>r.pass);
fs.writeFileSync(path.join(out,'main.json'),JSON.stringify(report,null,2)+'\n');
console.table(results);
if(!report.pass)process.exitCode=1;

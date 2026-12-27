'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..'),game=path.join(root,'game');
const {factory,source}=require('./factory.cjs');
const {sample}=require(path.join(root,'tests/baseline.cjs'));
const out=process.argv[2],cc=process.argv[3];
if(!out||path.resolve(out).startsWith(root+path.sep))throw Error('请在仓库外指定空输出目录');
fs.mkdirSync(out,{recursive:true});
if(fs.readdirSync(out).length)throw Error('请使用空目录');
const store=new Map(),farm=factory(game)({localStorage:{getItem:k=>store.get(k)??null,setItem:(k,v)=>store.set(k,v)}},Date,performance);
farm.load();
if(!farm.start('boy').ok)throw Error('启动失败');
const epoch=1800000000000,seed=sample(farm.state,'mature',epoch);
fs.writeFileSync(path.join(out,'logic.js'),[source(game),fs.readFileSync(path.join(__dirname,'node-camera.js'),'utf8'),fs.readFileSync(path.join(__dirname,'session.js'),'utf8'),
  'const epoch='+epoch+',seed='+JSON.stringify(seed)+';'].join('\n'));
for(const f of ['scene.html','scene.js'])fs.copyFileSync(path.join(__dirname,f),path.join(out,f));
fs.copyFileSync(path.join(game,'assets/production.png'),path.join(out,'production.png'));
if(cc)fs.copyFileSync(cc,path.join(out,'cc.js'));
else fs.writeFileSync(path.join(out,'cc.js'),'// Canvas only');
// Isolated animation sample uses the existing tailor and one atlas.
for(const f of ['motion.html','motion.js'])fs.copyFileSync(path.join(__dirname,f),path.join(out,f));
const atlas=fs.readFileSync(path.join(game,'assets/boy-daily.png')).toString('base64');
const tailor=fs.readFileSync(path.join(game,'outfits.js'),'utf8');
fs.writeFileSync(path.join(out,'outfits.js'),tailor+"\nconst boySheet='data:image/png;base64,"+atlas+"';");
for(const f of ['regions.html','regions.js'])fs.copyFileSync(path.join(__dirname,f),path.join(out,f));
fs.copyFileSync(path.join(game,'assets/fair.png'),path.join(out,'fair.png'));
fs.copyFileSync(path.join(game,'assets/square.png'),path.join(out,'square.png'));
fs.copyFileSync(path.join(__dirname,'index.html'),path.join(out,'index.html'));

const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const window={};
for(const file of ['paths','layout'])vm.runInNewContext(fs.readFileSync(path.join(require('./target.cjs').dir('main'),file+'.js'),'utf8'),{window});
const H=window.Homestead;
test('085 旧院和宽庭院从三格到满田均可进门，规划不修改旧档',()=>{
 for(const l of [H.initial(),H.spacious()]){
   const before=JSON.stringify(l);
   const {lots,market}=H.survey(l);
   assert.equal(market.length,4);
   for(const n of [3,12,13,24]){
     const paths=H.navigation(l,{mill:[],coop:[],stove:[],glass:true},n);
     for(const s of lots){
       assert.ok(s.reserve>s.r);
       assert.ok(paths.path(H.field(n,l).spawn,s.door),s.id);
     }
   }
   assert.ok(H.survey(l,{id:'mill',...l.sites.home}).lots.find(x=>x.id==='mill').conflict);
   assert.equal(JSON.stringify(l),before);
 }
});
test('087 台阶、院门、田边、工坊与桥头连接，铺路不穿地基',()=>{
 for(const l of [H.spacious(),{...H.spacious(),sites:{...H.spacious().sites,home:{x:520,y:490}}}]){
   const links=H.links(l),paths=H.navigation(l,{});
   for(const id of ['home','bridge','mill','stove','glass','coop']){
     assert.deepEqual(links.find(p=>p.id===id).points.at(-1),H.entry(l,id));
   }
   for(const {points} of links)for(let i=1;i<points.length;i++)assert.ok(paths.clear(points[i-1],points[i]));
 }
});

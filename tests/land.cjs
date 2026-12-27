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

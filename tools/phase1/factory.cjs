const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
// Only source files from game/, no save data is parsed as code.
const source=dir=>'function boot(window,Date,performance){\n'+['paths','layout','craft','farm']
  .map(id=>fs.readFileSync(path.join(dir,id+'.js'),'utf8')).join('\n')+'\nreturn window.Farm;\n}';
const factory=dir=>vm.runInNewContext('('+source(dir)+')');
module.exports={source,factory};

'use strict';
const path=require('node:path'),{execFileSync}=require('node:child_process');
const dir=path.resolve(process.argv[2]),nodes=process.argv.includes('--nodes');
for(const [name,entry,...options] of [
  ['phase1','scene',...(nodes?['--nodes']:[])],
  ['motion82','motion'],['regions83','regions'],['migrate83'],
  ...(nodes?[['rollback84','scene']]:[])
]){
  const args=[path.resolve(__dirname,'../../tests/'+name+'.cjs')];
  if(entry)args.push(path.join(dir,entry+'.html'),...options);
  execFileSync(process.execPath,args,{stdio:'inherit',timeout:90000});
}

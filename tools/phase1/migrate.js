// Consume an immutable snapshot. Publish only after validating every record.
function trialMigration(preview,source,disk,checkpoint=()=>{}){
  const staged={};
  for(const id of ['current','manual','auto']){
    const raw=source[id];
    if(raw==null){staged[id]=null;continue}
    const result=preview(raw);
    if(!result.ok)throw Error('无法读取 '+id);
    const text=JSON.stringify(result.data);
    if(JSON.stringify(preview(text).data)!==text)throw Error('复核失败 '+id);
    staged[id]=text;checkpoint(id);
  }
  disk.set('candidate-v9',JSON.stringify(staged));
  return staged;
}
if(typeof module!=='undefined')module.exports={trialMigration};

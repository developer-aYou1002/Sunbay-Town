// 复现 1.0.1 开局，保证旧经济、长滑动和晚期生产回归仍覆盖十二格存档。
function legacy(f=window.Farm){
  if(f.state.plots.length!==3)return {ok:true,state:f.state};
  const old=JSON.parse(JSON.stringify(f.state));
  if(old.layout?.court)old.layout=window.Homestead.initial(false);
  old.plots=Array(12).fill(null);
  old.order.items.wheat=4;
  const preview=f.ledger().preview(JSON.stringify(old));
  if(!preview.ok)throw Error(preview.error);
  return preview.apply();
}
async function resume(page){
  if(await page.evaluate(()=>Farm.state.plots.length!==3))return;
  const result=await page.evaluate(legacy,undefined);
  if(!result.ok)throw Error(result.error);
  await page.reload();
  await page.locator('#continueFarm').click();
  await page.locator('#tray').waitFor();
}
module.exports={legacy,resume};

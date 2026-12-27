// 仅 APK 的本地页面会收到 Android 交付的专用消息端口。
// 浏览器仍用原生下载和文件选择。两端共用同一个存档簿预览与提交逻辑。
window.SunbayDevice=(()=>{
  'use strict';
  const android=location.origin==='https://appassets.androidplatform.net';
  let port,pending;
  if(android)window.addEventListener('message',event=>{
    if(port||event.data!=='sunbay-files'||!event.ports[0]||event.source)return;
    port=event.ports[0];
    port.onmessage=({data})=>{
      const done=pending;
      pending=null;
      if(done)done(JSON.parse(data));
    };
  });
  function file(request,done){
    if(!port)return done({error:'文件选择器尚未就绪，请稍后重试。'});
    if(pending)return;
    pending=done;
    port.postMessage(JSON.stringify(request));
  }
  return {android,file};
})();

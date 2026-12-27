// 首次选择后才读偏好。声音在用户手势内解锁，静音切断已经发出的余响。
window.SunbayComfort=(()=>{
  'use strict';
  const key='qingwan.preferences',system=matchMedia('(prefers-reduced-motion: reduce)');
  let started=false,context,output;
  const options={sound:true,quiet:false,tips:true,lite:false};
  function refresh(){
    const reduced=options.quiet||system.matches;
    document.documentElement.classList.toggle('quiet',reduced);
    window.Qingwan?.motion(reduced);
    window.Qingwan?.quality(options.lite);
    if(output)output.gain.value=options.sound&&!document.hidden?1:0;
  }
  system.addEventListener('change',refresh);
  document.addEventListener('visibilitychange',refresh);
  function unlock(){
    if(!started){
      started=true;
      try{
        const saved=JSON.parse(localStorage.getItem(key));
        for(const k of Object.keys(options))if(typeof saved?.[k]==='boolean')options[k]=saved[k];
      }catch{/* 无存储权限时本页仍可使用默认设置。 */}
      refresh();
    }
    if(!options.sound)return;
    try{
      if(!context){
        context=new (window.AudioContext||window.webkitAudioContext)();
        output=context.createGain();
        output.connect(context.destination);
      }
      if(context.state!=='running')context.resume().catch(()=>{});
    }catch{/* 不支持音频时保留画面反馈。 */}
  }
  // 用短促的共鸣和滤过的噪声做木扣、落籽、麦秆、钱币与施工音效。
  const effects={
    tap:[[520,295,.06,.065]], plant:[[270,110,.095,.15],[1700,560,.115,.10,.016,true]],
    harvest:[[3100,800,.15,.13,0,true],[730,1220,.10,.07,.06]],
    coins:[[1770,1750,.23,.082],[2565,2540,.16,.038],[1980,1930,.19,.064,.067]],
    build:[[233,111,.10,.14],[1050,340,.11,.19,.008,true],[314,146,.13,.12,.11]],
    done:[[725,980,.12,.09],[1470,1520,.19,.05,.034]],
    water:[[590,1170,.11,.067],[930,1580,.095,.058,.08]]
  };
  let noise;
  function play(name){
    if(!output||!options.sound||document.hidden)return;
    try{
      const t=context.currentTime;
      for(const [from,to,duration,volume,delay=0,rustle] of effects[name]){
        const start=t+delay,end=start+duration,amp=context.createGain();
        let src,voice;
        if(rustle){
          if(!noise){
            noise=context.createBuffer(1,Math.ceil(context.sampleRate*.2),context.sampleRate);
            const data=noise.getChannelData(0);
            for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
          }
          src=context.createBufferSource();src.buffer=noise;
          voice=context.createBiquadFilter();voice.type='bandpass';src.connect(voice);
        }else src=voice=context.createOscillator();
        voice.frequency.setValueAtTime(from,start);
        voice.frequency.exponentialRampToValueAtTime(to,end);
        amp.gain.setValueAtTime(0,start);
        amp.gain.linearRampToValueAtTime(volume,start+.005);
        amp.gain.exponentialRampToValueAtTime(.0001,end);
        voice.connect(amp);amp.connect(output);src.start(start);src.stop(end);
      }
    }catch{/* 音频设备中断不能影响交易。 */}
  }
  document.addEventListener('click',e=>{
    const btn=e.target.closest('button');
    if(!btn||btn.disabled)return;
    unlock();
    if(btn.id!=='sound')play('tap');
  },true);
  function toggle(k){
    if(k==='quiet'&&system.matches)return;
    options[k]=!options[k];
    unlock();refresh();
    if(k==='sound')play('done');
    try{localStorage.setItem(key,JSON.stringify(options));return true;}catch{return false;}
  }
  return {play,toggle,options,get reduced(){return system.matches||options.quiet;},get forced(){return system.matches;}};
})();

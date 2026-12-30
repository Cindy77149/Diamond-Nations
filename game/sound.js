/* ============================================================
   Diamond Nations — sound.js
   比賽音效與震動。聲音全部即時合成，不需要下載音檔。
   ============================================================ */
(function(){
  const KEYS={sound:'dn_sound',vibrate:'dn_vibrate'};
  const enabled=key=>{try{return localStorage.getItem(KEYS[key])!=='off';}catch(e){return true;}};
  let ac=null,master=null,noise=null,claps=null;

  // 手機要在使用者點擊時才准出聲，切到別的 App 再回來也要重新啟動
  function unlock(){
    const Ctx=window.AudioContext||window.webkitAudioContext;
    if(!Ctx||!enabled('sound'))return;
    try{
      if(!ac){ac=new Ctx();master=output(ac);}
      if(ac.state!=='running')ac.resume?.()?.catch?.(()=>{});
    }catch(e){ac=null;}
  }
  function output(ctx){
    const gain=ctx.createGain(),limit=ctx.createDynamicsCompressor();
    gain.gain.value=.9;
    limit.threshold.value=-10;limit.ratio.value=12;limit.attack.value=.002;limit.release.value=.15;
    gain.connect(limit);limit.connect(ctx.destination);
    return gain;
  }
  function noiseBuffer(ctx){
    if(noise&&noise.sampleRate===ctx.sampleRate)return noise;
    noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
    const data=noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
    return noise;
  }
  // 音量：attack 秒內到 peak，再用 length 秒收掉
  function shape(ctx,out,at,attack,length,peak,hold=0){
    const gain=ctx.createGain();
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(peak,at+attack);
    if(hold)gain.gain.setValueAtTime(peak,at+attack+hold);
    gain.gain.exponentialRampToValueAtTime(.0001,at+attack+hold+length);
    gain.connect(out);
    return gain;
  }
  function tone(ctx,out,at,freq,length,peak,type='triangle',to=freq){
    const osc=ctx.createOscillator();
    osc.type=type;
    osc.frequency.setValueAtTime(freq,at);
    if(to!==freq)osc.frequency.exponentialRampToValueAtTime(to,at+length);
    osc.connect(shape(ctx,out,at,.008,length,peak));
    osc.start(at);osc.stop(at+length+.05);
  }
  function hiss(ctx,out,at,{freq,q=1,attack=.002,length,peak,type='bandpass',to=freq}){
    const src=ctx.createBufferSource(),filter=ctx.createBiquadFilter();
    src.buffer=noiseBuffer(ctx);src.loop=true;
    filter.type=type;filter.Q.value=q;
    filter.frequency.setValueAtTime(freq,at);
    if(to!==freq)filter.frequency.exponentialRampToValueAtTime(to,at+attack+length);
    src.connect(filter);filter.connect(shape(ctx,out,at,attack,length,peak));
    src.start(at,Math.random());src.stop(at+attack+length+.05);
  }
  // 木棒擊球、手套接球、觀眾
  const bat=(c,o,t,k=1)=>{hiss(c,o,t,{freq:2600,q:.8,length:.05,peak:.9*k});tone(c,o,t,1150,.07,.5*k,'square',520);tone(c,o,t,240,.09,.5*k,'sine',120);};
  const glove=(c,o,t,k=1)=>{hiss(c,o,t,{freq:700,q:.7,length:.07,peak:.9*k});tone(c,o,t,170,.1,.7*k,'sine',75);};
  // 掌聲：很多下短促的拍手疊起來。連續雜音聽起來會像風，不要用。
  function clapBuffer(ctx){
    if(claps&&claps.sampleRate===ctx.sampleRate)return claps;
    const rate=ctx.sampleRate,seconds=4,data=new Float32Array(rate*seconds);
    for(let n=0;n<seconds*42;n++){
      const start=Math.floor(Math.random()*(data.length-rate*.06));
      const w=2*Math.PI*(850+Math.random()*1500)/rate,decay=Math.exp(-1/(rate*(.0035+Math.random()*.004)));
      const loud=.25+Math.random()*.75;
      let y1=0,y2=0;
      for(let i=0;i<rate*.05;i++){
        const x=i<rate*.0025?Math.random()*2-1:0;
        const y=x+2*decay*Math.cos(w)*y1-decay*decay*y2;
        data[start+i]+=y*loud;y2=y1;y1=y;
      }
    }
    let peak=0;for(const v of data)peak=Math.max(peak,Math.abs(v));
    claps=ctx.createBuffer(1,data.length,rate);
    claps.getChannelData(0).set(data.map(v=>v/peak));
    return claps;
  }
  const crowd=(c,o,t,length,k=1)=>{
    const src=c.createBufferSource();
    src.buffer=clapBuffer(c);src.loop=true;
    src.connect(shape(c,o,t,.12,length*.7,.75*k,length*.5));
    src.start(t,Math.random()*2);src.stop(t+length*1.2+.2);
  };
  const sigh=(c,o,t,k=1)=>{tone(c,o,t,262,.42,.26*k,'triangle',185);tone(c,o,t,208,.42,.18*k,'triangle',147);};
  const notes=(c,o,t,list,step,length,peak=.26)=>list.forEach((f,i)=>tone(c,o,t+i*step,f,length,peak));

  // good：這個結果對我方好不好
  const SOUNDS={
    beat:(c,o,t)=>{for(const at of [0,.36,.72]){tone(c,o,t+at,95,.16,.5,'sine',52);tone(c,o,t+at+.12,80,.12,.3,'sine',48);}},
    hr:(c,o,t,good)=>{bat(c,o,t,1.15);if(good){crowd(c,o,t+.18,2.1,1.25);notes(c,o,t+.3,[523,659,784,1047],.1,.32);}else sigh(c,o,t+.25,1.2);},
    hit:(c,o,t,good)=>{bat(c,o,t);if(good)crowd(c,o,t+.12,.75,.75);},
    run:(c,o,t,good)=>{bat(c,o,t);if(good){crowd(c,o,t+.12,1.2,1);notes(c,o,t+.25,[659,880],.1,.26);}else sigh(c,o,t+.2);},
    k:(c,o,t,good)=>{glove(c,o,t,1.1);if(good){crowd(c,o,t+.12,.6,.65);tone(c,o,t+.14,880,.16,.2);}else tone(c,o,t+.14,220,.2,.24,'triangle',165);},
    out:(c,o,t)=>{bat(c,o,t,.5);glove(c,o,t+.2,.7);},
    steal:(c,o,t,good)=>{for(const [i,at] of [0,.09,.17,.24].entries())tone(c,o,t+at,150+i*12,.05,.55,'sine',70);if(good)crowd(c,o,t+.3,.6,.65);else glove(c,o,t+.33,.9);},
    walk:(c,o,t)=>{glove(c,o,t,.5);notes(c,o,t+.14,[523,587],.09,.12,.16);},
    win:(c,o,t)=>{notes(c,o,t,[523,659,784],.13,.24);notes(c,o,t+.42,[1047,784,659],0,.8,.2);crowd(c,o,t+.2,1.5,.9);},
    champ:(c,o,t)=>{notes(c,o,t,[523,523,659,784,1047],.15,.28);notes(c,o,t+.8,[1319,1047,784,523],0,1.6,.2);crowd(c,o,t+.2,2.9,1.35);},
    loss:(c,o,t)=>{notes(c,o,t,[392,349,294],.2,.36,.2);},
  };
  const BUZZ={hr:[40,50,140],run:[60],k:[35],win:[60,60,60,60,160],champ:[80,60,80,60,80,60,300]};
  const NEGATIVE_BUZZ=new Set(['hr','run','k']); // 這幾種只在對我方有利時震動

  function play(name,{good=true,delay=0}={}){
    const sound=SOUNDS[name];
    if(!sound)return;
    if(BUZZ[name]&&(good||!NEGATIVE_BUZZ.has(name))&&enabled('vibrate')){
      const buzz=()=>{try{navigator.vibrate?.(BUZZ[name]);}catch(e){}};
      if(delay)setTimeout(buzz,delay*1000);else buzz();
    }
    if(!ac||ac.state!=='running'||!enabled('sound'))return;
    try{sound(ac,master,ac.currentTime+.01+delay,good);}catch(e){}
  }
  // 打席結果代號轉成聲音
  function playResult(code,{good,scored}){
    const name=code==='hr'?'hr':scored>0?'run':['h1','h2','h3'].includes(code)?'hit':['k','steal'].includes(code)?code:code==='bb'?'walk':'out';
    play(name,{good});
  }
  function syncControls(){
    for(const key of Object.keys(KEYS)){
      const on=enabled(key);
      for(const value of ['on','off']){
        const btn=document.getElementById(`${key}-opt-${value}`);
        if(!btn)continue;
        btn.setAttribute('aria-pressed',String(on===(value==='on')));
      }
    }
    const row=document.getElementById('vibrate-row');
    if(row)row.hidden=!navigator.vibrate; // iPhone 的瀏覽器不支援震動
  }
  function set(key,on){
    try{localStorage.setItem(KEYS[key],on?'on':'off');}catch(e){}
    if(key==='sound'&&on)unlock();
    if(key==='sound'&&!on)ac?.suspend?.()?.catch?.(()=>{});
    syncControls();
    if(!on)return;
    if(key==='sound')setTimeout(()=>play('hit'),60); // 開啟時試聽一聲
    else try{navigator.vibrate?.(60);}catch(e){}
  }
  for(const type of ['pointerup','click','keydown'])document.addEventListener(type,unlock,{capture:true,passive:true});
  window.Sfx={play,playResult,set,syncControls,enabled,SOUNDS,output};
})();

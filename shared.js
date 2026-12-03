// One persistent audio element per satellite; neither interface owns or replaces it.
(() => {
 const urls=['https://icecast.projects.cavi.au.dk/lydsata','https://icecast.projects.cavi.au.dk/lydsatb','https://icecast.projects.cavi.au.dk/lydsatc'];
 const notify=()=>{document.querySelectorAll('iframe').forEach(f=>f.contentWindow.renderSharedState?.());window.renderAdminState?.();};
 const players=urls.map((url,i)=>{
  const audio=document.createElement('audio');audio.preload='none';audio.crossOrigin='anonymous';audio.setAttribute('playsinline','');audio.id='shared-audio-'+i;document.body.appendChild(audio);
  return {audio,url,volume:1,inputGain:1,gain:null,source:null,active:false,generation:0,state:'stopped'};
 });
 // iOS may echo a volume assignment synchronously, then revert it in a queued
 // task. A write/read probe alone cannot establish audible volume support.
 // Include iPadOS desktop-style identification without affecting desktop Macs.
 const isIOS=/iPad|iPhone|iPod/.test(navigator.userAgent) ||
  (navigator.platform==='MacIntel' && navigator.maxTouchPoints>1);
 const probe=players[0].audio;
 probe.volume=.5;
 const needsGain=isIOS || Math.abs(probe.volume-.5)>.01 || new URLSearchParams(location.search).get('audio')==='pcm';
 probe.volume=1;
 let audioContext=null;
 let settingsReady=!window.inputLevels;
 const levelsReady=window.inputLevels?.ready.then(result=>{
  players.forEach((p,i)=>{p.inputGain=result.settings.gains[['a','b','c'][i]]/100;});
  settingsReady=true;
  players.forEach(p=>applyVolume(p,p.volume));
  notify();
 });
 function prepareAudio() {
  if(!needsGain)return;
  if(!audioContext){
   const AudioContextClass=window.AudioContext||window.webkitAudioContext;
   if(AudioContextClass){
    audioContext=new AudioContextClass();
    players.forEach(p=>{
     p.gain=audioContext.createGain();
     p.gain.gain.value=p.volume*p.inputGain;
     p.gain.connect(audioContext.destination);
    });
   }
  }
  // Called directly during a tap, so Safari can unlock the audio context.
  if(audioContext && audioContext.state!=='running') audioContext.resume().catch(()=>{});
 }
 function applyVolume(p,value){
  if(!Number.isFinite(value))return;
  p.volume=Math.max(0,Math.min(1,value));
  const output=p.volume*p.inputGain;
  if(p.gain){
   const param=p.gain.gain, now=audioContext.currentTime;
   param.cancelScheduledValues(now);
   param.setValueAtTime(param.value,now);
   param.linearRampToValueAtTime(output,now+.02);
  }else if(!needsGain){
   p.audio.volume=output;
  }
 }
 function stop(i){const p=players[i];p.active=false;p.state='stopped';p.generation++;p.pcm?.stop();p.pcm=null;p.audio.pause();p.audio.removeAttribute('src');p.audio.load();notify();}
 function start(i){
  const p=players[i];if(p.active)return;
  try{prepareAudio();}catch{p.state='unavailable';notify();return;}
  const generation=++p.generation;p.active=true;p.state='connecting';mixer.lastSelected=i;notify();
  const begin=()=>{
   if(!p.active||p.generation!==generation)return;
  if(needsGain){
   if(!audioContext||!window.SatellitePCMStream){stop(i);return;}
   p.pcm=new window.SatellitePCMStream(audioContext,p.gain,p.url,
    ()=>{if(p.active&&p.generation===generation){p.state='playing';notify();}},
    ()=>{if(p.active&&p.generation===generation)stop(i);});
   p.pcm.play();
  }else{
   p.audio.volume=p.volume*p.inputGain;p.audio.src=p.url;p.audio.load();
   p.audio.play().catch(()=>{if(p.active&&p.generation===generation)stop(i);});
  }
  };
  // Unlock iOS during the tap above, but do not sound a stream before calibration loads.
  if(settingsReady)begin();else levelsReady.then(begin);
 }
 const mixer=window.soundMixer={players,lastSelected:0,
  ready:levelsReady||Promise.resolve(),
  // Admin preview only: never changes listener faders or writes shared settings.
  setInputGains(values){
   if(!Array.isArray(values)||values.length!==3||values.some(v=>!Number.isFinite(v)||v<0||v>1))return false;
   players.forEach((p,i)=>{p.inputGain=values[i];applyVolume(p,p.volume);});notify();return true;
  },
  toggle(i){players[i].active?stop(i):start(i);},stop,
  stopAll(){players.forEach((p,i)=>{if(p.active)stop(i);});},
  toggleAll(){if(players.some(p=>p.active))this.stopAll();else players.forEach((p,i)=>start(i));},
  setVolume(i,value){if(audioContext)prepareAudio();applyVolume(players[i],value);notify();},
  setBalance(weights){
   if(audioContext)prepareAudio();
   // Each weight is the distance from the opposite edge, scaled to 0..1.
   // Only the vertex reaches full volume; the centre gives one third each.
   players.forEach((p,i)=>applyVolume(p,weights[i]));
   notify();
  }
 };
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&audioContext&&players.some(p=>p.active))prepareAudio();});
 players.forEach((p,i)=>{
  p.audio.addEventListener('playing',()=>{if(p.active){p.state='playing';notify();}});
  p.audio.addEventListener('waiting',()=>{if(p.active){p.state='buffering';notify();}});
  p.audio.addEventListener('error',()=>{if(p.active)stop(i);});
  p.audio.addEventListener('ended',()=>{if(p.active)stop(i);});

 });
})();

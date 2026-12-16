// One persistent audio element per satellite; neither interface owns or replaces it.
(() => {
 const urls=['https://icecast.projects.cavi.au.dk/lydsata','https://icecast.projects.cavi.au.dk/lydsatb','https://icecast.projects.cavi.au.dk/lydsatc'];
 const notify=()=>{document.querySelectorAll('iframe').forEach(f=>f.contentWindow.renderSharedState?.());window.renderAdminState?.();};
 const players=urls.map((url,i)=>{
  const audio=document.createElement('audio');audio.preload='none';audio.crossOrigin='anonymous';audio.setAttribute('playsinline','');audio.id='shared-audio-'+i;document.body.appendChild(audio);
  return {audio,url,volume:1,inputGain:1,localGain:1,gain:null,source:null,active:false,generation:0,state:'stopped'};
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
 // Safari may play a live stream outside its MediaElementAudioSource graph.
 // Keep its native default, but use decoded PCM once filtering is requested.
 const isDesktopSafari=!isIOS && /Macintosh|MacIntel/.test(navigator.userAgent+' '+navigator.platform) &&
  /AppleWebKit/.test(navigator.userAgent) && /Safari/.test(navigator.userAgent) &&
  !/Chrome|Chromium|Edg|OPR|Firefox/.test(navigator.userAgent);
 let usePCM=needsGain;
 // An unmuted media element containing digital silence keeps iOS in its
 // media-playback category. Web Audio alone can still obey the silent switch.
 // It never carries a satellite: those stay in the gain-controlled PCM graph.
 let iosPlaybackAudio=null, iosPlaybackPending=false, iosPlaybackAttempt=0;
 function keepIOSPlayback(){
  if(!isIOS || !players.some(p=>p.active))return;
  try{
   if(!iosPlaybackAudio){
    iosPlaybackAudio=document.createElement('audio');
    iosPlaybackAudio.id='ios-playback-session';
    iosPlaybackAudio.preload='none';iosPlaybackAudio.loop=true;
    iosPlaybackAudio.muted=false;iosPlaybackAudio.volume=1;
    iosPlaybackAudio.setAttribute('playsinline','');
    iosPlaybackAudio.setAttribute('aria-hidden','true');
    iosPlaybackAudio.hidden=true;
    iosPlaybackAudio.src='ios-playback-silence.wav';
    document.body.appendChild(iosPlaybackAudio);
   }
   if(iosPlaybackPending || !iosPlaybackAudio.paused)return;
   const attempt=++iosPlaybackAttempt;
   iosPlaybackPending=true;
   // Start synchronously in the same tap as Start mix / the satellite button.
   Promise.resolve(iosPlaybackAudio.play()).then(()=>{
    if(attempt!==iosPlaybackAttempt)return;
    iosPlaybackPending=false;
    if(!players.some(p=>p.active))iosPlaybackAudio.pause();
   },()=>{if(attempt===iosPlaybackAttempt)iosPlaybackPending=false;});
  }catch{iosPlaybackPending=false;}
 }
 function stopIOSPlayback(){
  if(!iosPlaybackAudio)return;
  ++iosPlaybackAttempt;iosPlaybackPending=false;iosPlaybackAudio.pause();
 }
 let audioContext=null, highFrequencyStage=null;
 let settingsReady=!window.inputLevels;
 const levelsReady=window.inputLevels?.ready.then(result=>{
  players.forEach((p,i)=>{p.inputGain=result.settings.gains[['a','b','c'][i]]/100;});
  settingsReady=true;
  players.forEach(p=>applyVolume(p,p.volume));
  notify();
 });
 function prepareAudio() {
  if(!usePCM&&!audioContext)return;
  // Treat the streams as media playback, not ambient Web Audio (iPhone silent mode).
  if(isIOS){try{if(navigator.audioSession)navigator.audioSession.type='playback';}catch{}}
  if(!audioContext){
   const AudioContextClass=window.AudioContext||window.webkitAudioContext;
   if(AudioContextClass){
    audioContext=new AudioContextClass();

   }
  }
  if(usePCM&&audioContext)players.forEach(p=>{
   if(p.gain)return;
   p.gain=audioContext.createGain();
   p.gain.gain.value=p.inputGain*p.localGain*p.volume;
   p.gain.connect(audioContext.destination);
  });
  // Called directly during a tap, so Safari can unlock the audio context.
  if(audioContext && audioContext.state!=='running') audioContext.resume().catch(()=>{});
 }
 // Attach only when attenuation is requested; default desktop playback stays native.
 function setHighFrequency(hz){
  if(hz!==null&&(!Number.isFinite(hz)||hz<200||hz>20000))return false;
  if(hz===null&&!highFrequencyStage){mixer.highFrequencyCutoff=null;return true;}
  const switchToPCM=isDesktopSafari&&!usePCM;
  const activeBefore=players.map((p,i)=>p.active?i:-1).filter(i=>i>=0);
  try{
   if(switchToPCM){
    if(!window.SatellitePCMStream)throw new Error('PCM decoder unavailable');
    usePCM=true;
    prepareAudio();
   }
   if(!highFrequencyStage){
    if(usePCM)prepareAudio();
    else if(!audioContext){
     const Context=window.AudioContext||window.webkitAudioContext;
     audioContext=new Context();
    }
    highFrequencyStage=new window.SharedLowPass(audioContext);
   }
   players.forEach(p=>{
    if(p.filterConnected)return;
    if(usePCM){
     p.gain.disconnect(audioContext.destination);
     p.gain.connect(highFrequencyStage.input);
    }else{
     // A media element can have only one source node, even after stop/restart.
     p.source=p.source||audioContext.createMediaElementSource(p.audio);
     p.source.connect(highFrequencyStage.input);
    }
    p.filterConnected=true;
   });
   prepareAudio();
   highFrequencyStage.setCutoff(hz);
   mixer.highFrequencyCutoff=hz;
   if(switchToPCM){
    // Stop the native elements before starting decoded streams: never double-play.
    // Only restart satellites that the listener already had switched on.
    activeBefore.forEach(stop);
    activeBefore.forEach(start);
   }
   window.dispatchEvent(new Event('highfrequencychange'));
   return true;
  }catch(error){
   // Any already-routed streams remain audible through the stage's dry path.
   highFrequencyStage?.setCutoff(null);
   if(switchToPCM){
    usePCM=false;
    players.forEach(p=>{p.gain?.disconnect();p.gain=null;p.filterConnected=false;});
   }
   mixer.highFrequencyCutoff=null;
   console.warn('High frequency attenuation unavailable',error);
   return false;
  }
 }
 function applyVolume(p,value){
  if(!Number.isFinite(value))return;
  p.volume=Math.max(0,Math.min(1,value));
  // Signal order: global calibration → local trim → listener fader.
  const calibrated=p.inputGain*p.localGain;
  const output=calibrated*p.volume;
  if(p.gain){
   const param=p.gain.gain, now=audioContext.currentTime;
   param.cancelScheduledValues(now);
   param.setValueAtTime(param.value,now);
   param.linearRampToValueAtTime(output,now+.02);
  }else if(!usePCM){
   p.audio.volume=output;
  }
 }
 function stop(i){const p=players[i];p.active=false;p.state='stopped';p.generation++;p.pcm?.stop();p.pcm=null;p.audio.pause();p.audio.removeAttribute('src');p.audio.load();if(!players.some(p=>p.active))stopIOSPlayback();notify();}
 function start(i){
  const p=players[i];if(p.active||!settingsReady)return;
  try{prepareAudio();}catch{p.state='unavailable';notify();return;}
  const generation=++p.generation;p.active=true;p.state='connecting';mixer.lastSelected=i;notify();
  if(usePCM){
   if(!audioContext||!window.SatellitePCMStream){stop(i);return;}
   keepIOSPlayback();
   p.pcm=new window.SatellitePCMStream(audioContext,p.gain,p.url,
    ()=>{if(p.active&&p.generation===generation){p.state='playing';notify();}},
    ()=>{if(p.active&&p.generation===generation)stop(i);});
   p.pcm.play();
  }else{
   p.audio.volume=p.inputGain*p.localGain*p.volume;p.audio.src=p.url;p.audio.load();
   p.audio.play().catch(()=>{if(p.active&&p.generation===generation)stop(i);});
  }
 }
 const mixer=window.soundMixer={players,lastSelected:0,
  highFrequencyCutoff:null,setHighFrequency,
  ready:levelsReady||Promise.resolve(),
  // Admin preview only: never changes listener faders or writes shared settings.
  setInputGains(values){
   if(!Array.isArray(values)||values.length!==3||values.some(v=>!Number.isFinite(v)||v<0||v>1))return false;
   players.forEach((p,i)=>{p.inputGain=values[i];applyVolume(p,p.volume);});notify();return true;
  },
  // Temporary local trim only; no storage, autoplay or listener-fader changes.
  setLocalGains(values){
   if(!Array.isArray(values)||values.length!==3||values.some(v=>!Number.isFinite(v)||v<0||v>1))return false;
   players.forEach((p,i)=>{p.localGain=values[i];applyVolume(p,p.volume);});return true;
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
 document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&audioContext&&players.some(p=>p.active)){prepareAudio();keepIOSPlayback();}
 });
 players.forEach((p,i)=>{
  p.audio.addEventListener('playing',()=>{if(p.active){p.state='playing';notify();}});
  p.audio.addEventListener('waiting',()=>{if(p.active){p.state='buffering';notify();}});
  p.audio.addEventListener('error',()=>{if(p.active)stop(i);});
  p.audio.addEventListener('ended',()=>{if(p.active)stop(i);});

 });
})();

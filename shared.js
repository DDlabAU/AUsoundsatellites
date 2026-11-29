// One persistent audio element per satellite; neither interface owns or replaces it.
(() => {
 const urls=['https://icecast.projects.cavi.au.dk/lydsata','https://icecast.projects.cavi.au.dk/lydsatb','https://icecast.projects.cavi.au.dk/lydsatc'];
 const notify=()=>document.querySelectorAll('iframe').forEach(f=>f.contentWindow.renderSharedState?.());
 const players=urls.map((url,i)=>{
  const audio=document.createElement('audio');audio.preload='none';audio.id='shared-audio-'+i;document.body.appendChild(audio);
  return {audio,url,active:false,generation:0,state:'stopped'};
 });
 function stop(i){const p=players[i];p.active=false;p.state='stopped';p.generation++;p.audio.pause();p.audio.removeAttribute('src');p.audio.load();notify();}
 function start(i){const p=players[i];if(p.active)return;const generation=++p.generation;p.active=true;p.state='connecting';mixer.lastSelected=i;p.audio.src=p.url;p.audio.load();notify();p.audio.play().catch(()=>{if(p.active&&p.generation===generation)stop(i);});}
 const mixer=window.soundMixer={players,lastSelected:0,
  toggle(i){players[i].active?stop(i):start(i);},stop,
  stopAll(){players.forEach((p,i)=>{if(p.active)stop(i);});},
  toggleAll(){if(players.some(p=>p.active))this.stopAll();else players.forEach((p,i)=>start(i));},
  setVolume(i,value){players[i].audio.volume=Math.max(0,Math.min(1,value));notify();},
  setBalance(weights){
   // Position describes ratios; preserve the loudest level from the linear mixer.
   const peak=Math.max(...players.map(p=>p.audio.volume))||1;
   const maxWeight=Math.max(...weights);
   if(maxWeight<=0)return;
   players.forEach((p,i)=>p.audio.volume=Math.max(0,Math.min(1,peak*weights[i]/maxWeight)));
   notify();
  }
 };
 players.forEach((p,i)=>{
  p.audio.addEventListener('playing',()=>{if(p.active){p.state='playing';notify();}});
  p.audio.addEventListener('waiting',()=>{if(p.active){p.state='buffering';notify();}});
  p.audio.addEventListener('error',()=>{if(p.active)stop(i);});
  p.audio.addEventListener('ended',()=>{if(p.active)stop(i);});
  p.audio.addEventListener('volumechange',notify);
 });
})();

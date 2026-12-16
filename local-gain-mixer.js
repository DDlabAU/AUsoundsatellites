// This bridge is loaded by the listening station only, never by global admin.
// BroadcastChannel stays within this site and browser; nothing is stored/sent online.
(() => {
 if(!window.BroadcastChannel || location.protocol==='file:')return;
 const base=new URL('.',document.currentScript.src).pathname;
 let channel;
 try{channel=new window.BroadcastChannel('au-local-gain-v1:'+base);}catch{return;}
 const id=window.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();
 let ready=false;
 const send=message=>{try{channel.postMessage(message);}catch{}};
 function report(requestId){
  if(!ready)return;
  const view=location.hash.slice(1);
  send({type:'state',id,requestId,view:view==='automata'?'2D & Automata Mixing':view==='triangle'?'2D Mixing':'Linear Mixing',gains:window.soundMixer.players.map(p=>p.localGain)});
 }
 channel.onmessage=({data})=>{
  if(!data || typeof data!=='object' || !ready)return;
  if(data.type==='request')report();
  if(data.type==='set' && data.target===id && window.soundMixer.setLocalGains(data.gains))report(data.requestId);
 };
 window.soundMixer.ready.then(()=>{ready=true;report();});
 window.addEventListener('pagehide',()=>send({type:'bye',id}));
 window.addEventListener('pageshow',()=>report());
})();

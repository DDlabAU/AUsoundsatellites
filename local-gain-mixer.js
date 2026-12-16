// Local-only controls: automatic discovery plus a direct linked-window fallback.
(() => {
 if(location.protocol==='file:')return;
 const base=new URL('.',document.currentScript.src).pathname;
 const scope='au-local-gain-v1:'+base;
 let channel;
 try{if(window.BroadcastChannel)channel=new window.BroadcastChannel(scope);}catch{}
 const peers=new Set();
 const id=window.crypto?.randomUUID?.()||Date.now()+'-'+Math.random();
 let ready=false;
 function send(message){
  try{channel?.postMessage(message);}catch{}
  for(const peer of peers){
   try{if(peer.closed){peers.delete(peer);continue;}peer.postMessage({...message,scope},location.origin);}catch{peers.delete(peer);}
  }
 }
 function report(requestId){
  if(!ready)return;
  const view=location.hash.slice(1);
  send({type:'state',id,requestId,view:view==='automata'?'2D & Automata Mixing':view==='triangle'?'2D Mixing':'Linear Mixing',gains:window.soundMixer.players.map(p=>p.localGain)});
 }
 function receive(data){
  if(!data || typeof data!=='object' || !ready)return;
  if(data.type==='request')report();
  if(data.type==='set' && data.target===id && window.soundMixer.setLocalGains(data.gains))report(data.requestId);
 }
 if(channel)channel.onmessage=({data})=>receive(data);
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin || !event.source || event.data?.scope!==scope)return;
  if(event.data.type!=='request' && event.data.type!=='set')return;
  peers.add(event.source);receive(event.data);
 });
 // The controller can talk to its own newly opened mixer even without BroadcastChannel.
 try{if(window.opener && !window.opener.closed)peers.add(window.opener);}catch{}
 window.soundMixer.ready.then(()=>{ready=true;report();});
 window.addEventListener('pagehide',()=>send({type:'bye',id}));
 window.addEventListener('pageshow',()=>report());
})();

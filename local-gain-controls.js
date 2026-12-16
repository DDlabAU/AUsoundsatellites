(() => {
 const controls=document.getElementById('local-gain-controls');
 const status=document.getElementById('connection-status');
 const chooser=document.getElementById('mixer-choice');
 const chooserRow=document.getElementById('mixer-choice-row');
 const openMixer=document.querySelector('header a');
 const base=new URL('.',document.currentScript.src);
 const scope='au-local-gain-v1:'+base.pathname;
 let linkedMixer=null,preferLinked=false,connectionHint='Open connected mixer to link this page directly to a mixer tab.';
 openMixer.textContent='Open connected mixer ↗';
 const keys=['a','b','c'];
 const inputs=keys.map(k=>document.getElementById('gain-'+k));
 const outputs=keys.map(k=>document.getElementById('value-'+k));
 const valid=g=>Array.isArray(g)&&g.length===3&&g.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
 const mixers=new Map();let selected='',pending='',serial=0,number=0;
 let channel;
 if(location.protocol!=='file:' && window.BroadcastChannel){
  try{channel=new window.BroadcastChannel(scope);}catch{}
 }
 function send(message){
  const target=message.target&&mixers.get(message.target);
  // Prefer a confirmed direct link; automatic discovery still handles ordinary tabs.
  const peer=target?.peer||(!message.target?linkedMixer:null);
  if(peer){try{if(!peer.closed){peer.postMessage({...message,scope},location.origin);if(message.target)return;}}catch{}}
  try{channel?.postMessage(message);}catch{}
 }
 openMixer.addEventListener('click',event=>{
  if(location.protocol==='file:')return;
  event.preventDefault();
  const url=new URL(base);url.searchParams.set('localGain','safari-20261216');url.hash='linear';
  // A named window avoids duplicate linked mixers on repeated clicks.
  if(linkedMixer && !linkedMixer.closed){linkedMixer.focus();send({type:'request'});return;}
  linkedMixer=window.open('','au-local-gain-mixer');
  preferLinked=!!linkedMixer;
  if(linkedMixer){
   try{if(linkedMixer.location.origin!==location.origin || linkedMixer.location.pathname!==base.pathname)linkedMixer.location.href=url.href;}catch{linkedMixer.location.href=url.href;}
  }
  connectionHint=linkedMixer?'Connecting to the mixer tab…':'Safari blocked the new tab. Allow this page to open the mixer, then try again.';
  render();send({type:'request'});
 });
 function showLevels(gains){gains.forEach((value,i)=>{inputs[i].value=Math.round(value*100);outputs[i].textContent=inputs[i].value;});}
 function render(){
  if(!mixers.has(selected)){selected=mixers.keys().next().value||'';pending='';}
  controls.disabled=!selected;
  chooserRow.hidden=mixers.size<2;
  const options=Array.from(mixers,([id,m])=>({id,label:m.view+' · window '+m.number}));
  // Rebuild only when the available windows or their interface labels change.
  const signature=JSON.stringify(options);
  if(chooser.dataset.options!==signature){
   chooser.replaceChildren(...options.map(({id,label})=>{const o=document.createElement('option');o.value=id;o.textContent=label;return o;}));
   chooser.dataset.options=signature;
  }
  chooser.value=selected;
  const mixer=mixers.get(selected);
  const text=mixer?'Connected to '+mixer.view+' in this browser. Changes apply immediately.':connectionHint;
  if(status.textContent!==text)status.textContent=text;
  if(mixer&&!pending)showLevels(mixer.gains);
 }
 function receive(data,peer){
  if(!data||typeof data.id!=='string')return;
  if(data.type==='bye'){mixers.delete(data.id);render();return;}
  if(data.type!=='state'||!valid(data.gains))return;
  const old=mixers.get(data.id);
  const view=['Linear Mixing','2D Mixing','2D & Automata Mixing'].includes(data.view)?data.view:'Mixer';
  mixers.set(data.id,{gains:data.gains,view,seen:Date.now(),number:old?.number||++number,peer:peer||old?.peer});
  if(peer && peer===linkedMixer && preferLinked){selected=data.id;pending='';preferLinked=false;}
  if(data.id===selected && data.requestId===pending)pending='';
  render();
 }
 if(channel)channel.onmessage=({data})=>receive(data);
 window.addEventListener('message',event=>{
  if(event.origin!==location.origin || !linkedMixer || event.source!==linkedMixer || event.data?.scope!==scope)return;
  receive(event.data,event.source);
 });
 function apply(){
  if(!selected)return;
  const gains=inputs.map((input,i)=>{outputs[i].textContent=input.value;return Number(input.value)/100;});
  pending='local-'+(++serial)+'-'+Date.now();
  send({type:'set',target:selected,requestId:pending,gains});
 }
 inputs.forEach(input=>input.addEventListener('input',apply));
 chooser.addEventListener('change',()=>{selected=chooser.value;pending='';render();});
 document.getElementById('reset-local').addEventListener('click',()=>{showLevels([1,1,1]);apply();});
 function discover(){
  const now=Date.now();
  for(const [id,m] of mixers)if(now-m.seen>15000)mixers.delete(id);
  render();send({type:'request'});
 }
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)discover();});
 window.addEventListener('pageshow',discover);
 setInterval(discover,3000);discover();
})();

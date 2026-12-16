(() => {
 const controls=document.getElementById('local-gain-controls');
 const status=document.getElementById('connection-status');
 const chooser=document.getElementById('mixer-choice');
 const chooserRow=document.getElementById('mixer-choice-row');
 const keys=['a','b','c'];
 const inputs=keys.map(k=>document.getElementById('gain-'+k));
 const outputs=keys.map(k=>document.getElementById('value-'+k));
 const valid=g=>Array.isArray(g)&&g.length===3&&g.every(v=>Number.isFinite(v)&&v>=0&&v<=1);
 const mixers=new Map();let selected='',pending='',serial=0,number=0;
 let channel;
 if(location.protocol!=='file:' && window.BroadcastChannel){
  try{channel=new window.BroadcastChannel('au-local-gain-v1:'+new URL('.',document.currentScript.src).pathname);}catch{}
 }
 if(!channel){status.textContent='Open this page and the mixer on the website in the same browser. This browser cannot connect the local controls.';return;}
 function send(message){try{channel.postMessage(message);}catch{}}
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
  const text=mixer?'Connected to '+mixer.view+' in this browser. Changes apply immediately.':'Open the mixer in another tab in this browser, then return here.';
  if(status.textContent!==text)status.textContent=text;
  if(mixer&&!pending)showLevels(mixer.gains);
 }
 channel.onmessage=({data})=>{
  if(!data||typeof data.id!=='string')return;
  if(data.type==='bye'){mixers.delete(data.id);render();return;}
  if(data.type!=='state'||!valid(data.gains))return;
  const old=mixers.get(data.id);
  const view=['Linear Mixing','2D Mixing','2D & Automata Mixing'].includes(data.view)?data.view:'Mixer';
  mixers.set(data.id,{gains:data.gains,view,seen:Date.now(),number:old?.number||++number});
  if(data.id===selected && data.requestId===pending)pending='';
  render();
 };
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

(() => {
 const dial=document.getElementById('path-speed-dial'),toggle=document.getElementById('path-toggle');
 const path=window.automataPath, state=document.getElementById('path-state');
 const config=window.automataSettings={direction:Math.random()<.5?'forward':'backward',secondsPerTrace:60,start:path.centre};
 const radios=[...document.querySelectorAll('input[name="path-direction"]')];
 let running=false,phase=0,lastTime=null,request=0,drag=null,explicitDirection=false;
 const palindromeSign=Math.random()<.5?1:-1;
 function position(){
  const f=config.direction==='palindrome'?(phase%2<=1?phase%2:2-phase%2):phase%1;
  return path.pointAt((config.direction==='backward'||config.direction==='palindrome'&&palindromeSign<0)?1-f:f);
 }
 function renderDirection(){radios.forEach(radio=>{radio.checked=radio.value===config.direction;});}
 radios.forEach(radio=>radio.addEventListener('change',()=>{
  if(!radio.checked)return;
  stopMotion();config.direction=radio.value;explicitDirection=true;
 }));
 function setSeconds(next){
  config.secondsPerTrace=Math.max(1,Math.min(120,Math.round(next)));
  const seconds=config.secondsPerTrace,text=seconds+(seconds===1?' second':' seconds')+' per trace';
  dial.style.setProperty('--dial-angle',(-135+(seconds-1)/119*270)+'deg');
  dial.setAttribute('aria-valuenow',String(seconds));dial.setAttribute('aria-valuetext',text);
  document.getElementById('path-duration').textContent=text;
 }
 dial.addEventListener('pointerdown',event=>{
  if(drag||(event.pointerType==='mouse'&&event.button!==0))return;
  drag={id:event.pointerId,x:event.clientX,seconds:config.secondsPerTrace};
  dial.setPointerCapture(event.pointerId);dial.focus({preventScroll:true});
 });
 dial.addEventListener('pointermove',event=>{if(drag?.id===event.pointerId)setSeconds(drag.seconds+(event.clientX-drag.x)/2);});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(name,()=>{drag=null;});
 dial.addEventListener('keydown',event=>{
  const step={ArrowUp:1,ArrowRight:1,ArrowDown:-1,ArrowLeft:-1,PageUp:10,PageDown:-10}[event.key];
  if(step!==undefined){event.preventDefault();setSeconds(config.secondsPerTrace+step);}
  if(event.key==='Home'){event.preventDefault();setSeconds(1);}
  if(event.key==='End'){event.preventDefault();setSeconds(120);}
 });
 dial.addEventListener('dblclick',()=>setSeconds(60));
 function updateButton(){toggle.textContent=running?'Stop':'Start';toggle.setAttribute('aria-pressed',String(running));}
 function stopMotion(){
  running=false;cancelAnimationFrame(request);lastTime=null;updateButton();state.textContent='Trace 1 · Stopped';
 }
 function tick(now){
  if(!running)return;
  if(lastTime!==null)phase+=(now-lastTime)/(config.secondsPerTrace*1000);
  lastTime=now;window.setMix(position());request=requestAnimationFrame(tick);
 }
 toggle.addEventListener('click',()=>{
  if(running){stopMotion();return;}
  if(!explicitDirection){config.direction=Math.random()<.5?'forward':'backward';renderDirection();}
  phase=0;lastTime=performance.now();window.setMix(path.centre);running=true;
  updateButton();state.textContent='Trace 1 · Running';request=requestAnimationFrame(tick);
 });
 // Manual mixing takes control immediately; audio start/stop remains independent.
 const pad=document.getElementById('mix-pad');
 pad.addEventListener('pointerdown',()=>{if(running)stopMotion();},{capture:true});
 pad.addEventListener('keydown',event=>{if(running&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home'].includes(event.key))stopMotion();},{capture:true});
 document.getElementById('centre-mix').addEventListener('click',()=>{if(running)stopMotion();});
 parent.addEventListener('hashchange',()=>{if(parent.location.hash!=='#automata')stopMotion();});
 document.addEventListener('visibilitychange',()=>{lastTime=null;});
 const guide=document.getElementById('automata-trace');
 guide.setAttribute('d',path.points.map((p,i)=>(i?'L':'M')+p.x.toFixed(2)+' '+p.y.toFixed(2)).join(' ')+'Z');
 renderDirection();setSeconds(60);toggle.disabled=false;updateButton();state.textContent='Trace 1';
})();

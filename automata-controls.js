// Movement controls are prepared here; the drawing will supply the path separately.
(() => {
 const dial=document.getElementById('path-speed-dial');
 const config=window.automataSettings={direction:Math.random()<.5?'forward':'backward',secondsPerTrace:60,start:{x:400,y:422}};
 const radios=[...document.querySelectorAll('input[name="path-direction"]')];
 radios.forEach(radio=>{radio.checked=radio.value===config.direction;radio.addEventListener('change',()=>{if(radio.checked)config.direction=radio.value;});});
 let power=0,drag=null;
 function setPower(next){
  power=Math.max(-2,Math.min(2,next));
  const speed=2**power;
  config.secondsPerTrace=60/speed;
  const text=Math.round(config.secondsPerTrace)+' seconds per trace';
  dial.style.setProperty('--dial-angle',(power*67.5)+'deg');
  dial.setAttribute('aria-valuenow',speed.toFixed(2));dial.setAttribute('aria-valuetext',text);
  document.getElementById('path-duration').textContent=text;
 }
 dial.addEventListener('pointerdown',event=>{
  if(drag||(event.pointerType==='mouse'&&event.button!==0))return;
  drag={id:event.pointerId,y:event.clientY,power};dial.setPointerCapture(event.pointerId);dial.focus({preventScroll:true});
 });
 dial.addEventListener('pointermove',event=>{if(drag?.id===event.pointerId)setPower(drag.power+(drag.y-event.clientY)/60);});
 for(const name of ['pointerup','pointercancel','lostpointercapture'])dial.addEventListener(name,()=>{drag=null;});
 dial.addEventListener('keydown',event=>{
  const step={ArrowUp:.1,ArrowRight:.1,ArrowDown:-.1,ArrowLeft:-.1,PageUp:.5,PageDown:-.5}[event.key];
  if(step!==undefined){event.preventDefault();setPower(power+step);}
  if(event.key==='Home'){event.preventDefault();setPower(-2);}
  if(event.key==='End'){event.preventDefault();setPower(2);}
 });
 dial.addEventListener('dblclick',()=>setPower(0));
 setPower(0);
})();

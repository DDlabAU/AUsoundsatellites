(() => {
 const mixer=parent.soundMixer;
 if(!mixer?.setHighFrequency)return;
 const isAutomata=!!document.querySelector('.mixer-layout');
 document.body.classList.add(isAutomata?'hf-automata':'hf-linear');
 const control=document.createElement('div');control.className='hf-access';
 control.innerHTML='<span id="hf-caption">Click to access High Frequency Attenuation</span><button type="button" class="hf-open" aria-describedby="hf-caption" aria-expanded="false" aria-controls="hf-panel">Adjust · Off</button>';
 if(isAutomata)document.querySelector('main > .description').after(control);
 else document.querySelector('.header-actions').append(control);
 const panel=document.createElement('section');
 panel.id='hf-panel';panel.className='hf-panel';panel.hidden=true;
 panel.setAttribute('role','dialog');panel.setAttribute('aria-labelledby','hf-title');
 panel.innerHTML=`<div class="hf-panel-heading"><h2 id="hf-title">High Frequency Attenuation</h2><button type="button" class="hf-close" aria-label="Close frequency controls">×</button></div>
 <label for="hf-cutoff">Cutoff frequency</label><output id="hf-value" for="hf-cutoff">Off — full bandwidth</output>
 <input id="hf-cutoff" type="range" min="0" max="1000" step="1" value="1000" aria-valuetext="Off — full bandwidth">
 <div class="hf-scale"><span>200 Hz</span><span>Off</span></div><p class="hf-error" role="status"></p>`;
 document.body.append(panel);
 const opener=control.querySelector('button'),slider=panel.querySelector('input'),readout=panel.querySelector('output'),error=panel.querySelector('.hf-error');
 const format=hz=>hz===null?'Off — full bandwidth':hz<1000?`${Math.round(hz)} Hz`:`${(hz/1000).toFixed(hz<10000?2:1)} kHz`;
 function render(){
  const hz=mixer.highFrequencyCutoff;
  readout.textContent=format(hz);slider.setAttribute('aria-valuetext',format(hz));
  slider.value=hz===null?1000:Math.round(Math.log(hz/200)/Math.log(100)*999);
  opener.textContent='Adjust · '+(hz===null?'Off':format(hz));
 }
 function place(){
  const box=opener.getBoundingClientRect();
  panel.style.left=Math.max(12,Math.min(box.right-panel.offsetWidth,innerWidth-panel.offsetWidth-12))+'px';
  panel.style.top=Math.max(12,Math.min(box.bottom+10,innerHeight-panel.offsetHeight-12))+'px';
 }
 function close(restoreFocus=false){panel.hidden=true;opener.setAttribute('aria-expanded','false');if(restoreFocus)opener.focus({preventScroll:true});}
 opener.addEventListener('click',()=>{
  if(!panel.hidden){close();return;}
  render();panel.hidden=false;opener.setAttribute('aria-expanded','true');place();slider.focus({preventScroll:true});
 });
 slider.addEventListener('input',()=>{
  const hz=+slider.value===1000?null:200*Math.pow(100,+slider.value/999);
  const ok=mixer.setHighFrequency(hz);
  error.textContent=ok?'':'The filter could not be enabled. Please reload and try again.';
  render();place();
 });
 panel.querySelector('.hf-close').addEventListener('click',()=>close(true));
 document.addEventListener('pointerdown',event=>{if(!panel.hidden&&!panel.contains(event.target)&&!control.contains(event.target))close();});
 document.addEventListener('keydown',event=>{if(event.key==='Escape'&&!panel.hidden){event.preventDefault();close(true);}});
 document.addEventListener('focusin',event=>{if(!panel.hidden&&!panel.contains(event.target)&&!control.contains(event.target))close();});
 addEventListener('resize',()=>{if(!panel.hidden)place();});
 addEventListener('scroll',()=>{if(!panel.hidden)place();},{passive:true});
 parent.addEventListener('highfrequencychange',render);
 render();
})();

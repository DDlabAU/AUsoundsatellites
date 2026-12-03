(() => {
 const keys=['a','b','c'], $=id=>document.getElementById(id), mixer=window.soundMixer;
 let published=null, draft=null, proposed=null, dirty=false;
 const equal=(a,b)=>a&&b&&keys.every(k=>a.gains[k]===b.gains[k]);
 function render(){
  if(!draft)return;
  for(const key of keys){$('gain-'+key).value=draft.gains[key];$('value-'+key).value=draft.gains[key];}
  dirty=!equal(draft,published);
  $('save').disabled=!dirty;
  $('edit-status').textContent=dirty?'Preview only — these levels have not been saved for listeners.':'These are the saved input levels.';
 }
 function preview(){mixer.setInputGains(keys.map(k=>draft.gains[k]/100));render();}
 window.renderAdminState=()=>{
  mixer.players.forEach((p,i)=>{
   const button=document.querySelector('[data-index="'+i+'"]');
   button.setAttribute('aria-pressed',String(p.active));
   button.textContent=(p.active?'Stop Satellite ':'Listen to Satellite ')+(i+1);
   $('state-'+keys[i]).textContent=({stopped:'Stopped',connecting:'Connecting…',playing:'Playing',buffering:'Buffering…',unavailable:'Unavailable'})[p.state]||p.state;
  });
  $('listen-all').textContent=mixer.players.some(p=>p.active)?'Stop all':'Listen to all';
 };
 window.inputLevels.ready.then(async result=>{
  await mixer.ready;
  draft=structuredClone(result.settings);
  // Cached/default settings are useful for preview but must not be labelled as freshly published.
  published=result.source==='published'?structuredClone(result.settings):null;
  $('load-status').textContent=result.source==='published'?'Saved levels loaded.':result.source==='cached'?'Could not reach the saved settings. Showing the last known levels.':'Could not load saved settings. Preview starts at the original levels.';
  $('controls').disabled=false;render();window.renderAdminState();
 });
 keys.forEach(key=>$('gain-'+key).addEventListener('input',event=>{draft.gains[key]=Number(event.target.value);preview();}));
 document.querySelectorAll('.listen').forEach(button=>button.addEventListener('click',()=>mixer.toggle(Number(button.dataset.index))));
 $('listen-all').addEventListener('click',()=>mixer.toggleAll());
 $('restore').addEventListener('click',async()=>{
  const result=await window.inputLevels.load();
  if(result.source!=='published'){$('load-status').textContent='Could not reload the saved levels. Your preview has been kept.';return;}
  published=structuredClone(result.settings);draft=structuredClone(published);preview();
  $('load-status').textContent='Saved levels restored.';
 });
 $('save').addEventListener('click',()=>{
  proposed=window.inputLevels.validate(draft);
  $('settings-text').value=JSON.stringify(proposed,null,2)+'\n';
  $('save-summary').textContent=keys.map((k,i)=>'Satellite '+(i+1)+': '+proposed.gains[k]+'%').join(' · ');
  $('copy-status').textContent='';$('verify-status').textContent='';
  $('save-dialog').showModal();
 });
 $('copy').addEventListener('click',async()=>{
  try{await navigator.clipboard.writeText($('settings-text').value);$('copy-status').textContent='Copied. Open GitHub and replace the file’s contents with these settings.';}
  catch{$('settings-text').closest('details').open=true;$('settings-text').focus();$('settings-text').select();$('copy-status').textContent='Copy the selected settings manually, then open GitHub.';}
 });
 $('close-dialog').addEventListener('click',()=>$('save-dialog').close());
 $('verify').addEventListener('click',async()=>{
  $('verify').disabled=true;$('verify-status').textContent='Checking the published website…';
  try{
   const result=await window.inputLevels.load();
   if(result.source==='published'&&equal(result.settings,proposed)){
    published=structuredClone(result.settings);render();
    $('verify-status').textContent='Confirmed: these levels are live. Listeners receive them when they open or reload the mixer.';
   }else{$('verify-status').textContent='These levels are not confirmed live yet. Complete the save on GitHub, allow about a minute, then check again.';}
  }finally{$('verify').disabled=false;}
 });
 window.addEventListener('beforeunload',event=>{if(dirty){event.preventDefault();event.returnValue='';}});
})();

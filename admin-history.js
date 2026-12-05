// Read-only log viewer. No dependency on, or changes to, audio playback or saved gains.
(() => {
 const url='https://raw.githubusercontent.com/DDlabAU/AUsoundsatellites/monitor-data/status.json';
 const $=id=>document.getElementById(id);
 const clock=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Copenhagen',day:'2-digit',month:'short',year:'numeric',hour:'2-digit',minute:'2-digit',second:'2-digit',hour12:false});
 const keys=['a','b','c'];
 let data=null, limit=100, busy=false, fetchFailed=false;
 const date=value=>value?clock.format(new Date(value)):'Not yet verified';
 function duration(seconds){
  if(seconds===null || seconds===undefined)return 'Start unknown';
  const minutes=Math.floor(seconds/60),days=Math.floor(minutes/1440),hours=Math.floor(minutes%1440/60),rest=minutes%60;
  return [days?days+'d':'',hours?hours+'h':'',rest?rest+'m':''].filter(Boolean).join(' ')||'Less than 1m';
 }
 function validate(value){
  const validDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v));
  if(!value||value.version!==1||!validDate(value.last_checked_at)||!validDate(value.started_at)||
   (value.last_successful_check_at!==null&&!validDate(value.last_successful_check_at))||
   !keys.every(k=>value.satellites?.[k]&&[null,true,false].includes(value.satellites[k].online))||
   !Array.isArray(value.events)||!value.events.every(e=>keys.includes(e.satellite)&&typeof e.online==='boolean'&&validDate(e.detected_at)&&
   (e.outage_seconds===null||(Number.isFinite(e.outage_seconds)&&e.outage_seconds>=0))))throw Error('Invalid log');
  return value;
 }
 function freshness(){
  if(!data)return;
  const warnings=[];
  if(fetchFailed)warnings.push('Could not refresh the log. Showing the last loaded record.');
  if(data.check_error)warnings.push('The latest check could not verify the stream server. Satellite states below are the last known states. Last attempt: '+date(data.last_checked_at)+' (Copenhagen).');
  if(Date.now()-Date.parse(data.last_checked_at)>2*60*60*1000)warnings.push('No new check has been recorded for over two hours. Monitoring may be delayed or stopped.');
  $('monitor-warning').hidden=!warnings.length;
  $('monitor-warning').textContent=warnings.join(' ');
 }
 function render(){
  $('monitor-checked').textContent='Last checked successfully: '+date(data.last_successful_check_at)+(data.last_successful_check_at?' (Copenhagen)':'');
  $('monitor-started').textContent='Log started: '+date(data.started_at)+' (Copenhagen) · '+data.events.length+' recorded changes · Newest first';
  $('monitor-current').replaceChildren();
  keys.forEach((key,i)=>{
   const p=document.createElement('p'),name=document.createElement('strong'),state=document.createElement('span');
   name.textContent='Satellite No. '+(i+1);
   state.textContent=data.satellites[key].online===null?'Not yet verified':data.satellites[key].online?'Online':'Offline';
   p.append(name,state);$('monitor-current').append(p);
  });
  const rows=document.createDocumentFragment();
  data.events.slice(0,limit).forEach(event=>{
   const row=document.createElement('tr');
   [date(event.detected_at),'No. '+(keys.indexOf(event.satellite)+1),event.online?'Back online':'Went offline',event.online?duration(event.outage_seconds):'—'].forEach((text,i)=>{
    const cell=document.createElement('td');cell.textContent=text;
    if(i===2)cell.className=event.online?'event-online':'event-offline';
    row.append(cell);
   });rows.append(row);
  });
  $('history-rows').replaceChildren(rows);
  $('history-empty').hidden=!!data.events.length;
  $('history-more').hidden=data.events.length<=limit;
  freshness();
 }
 async function refresh(){
  if(busy)return;
  busy=true;$('refresh-history').disabled=true;
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),15000);
  try{
   const response=await fetch(url+'?check='+Date.now(),{cache:'no-store',signal:controller.signal});
   if(!response.ok)throw Error('Log unavailable');
   data=validate(await response.json());fetchFailed=false;render();
  }catch{
   fetchFailed=true;
   if(data)freshness();
   else{
    $('monitor-checked').textContent='The monitoring log is not available yet.';
    $('monitor-warning').hidden=false;
    $('monitor-warning').textContent='The first check may still be running, or the log could not be reached. Try Refresh log shortly.';
   }
  }finally{clearTimeout(timeout);busy=false;$('refresh-history').disabled=false;}
 }
 $('refresh-history').addEventListener('click',refresh);
 $('history-more').addEventListener('click',()=>{limit+=100;render();});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();});
 setInterval(()=>{if(!document.hidden)refresh();},5*60*1000);
 setInterval(freshness,60*1000);
 refresh();
})();

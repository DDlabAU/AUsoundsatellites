// Shared calibration; values are percentages of each original stream (never boost).
(() => {
 const keys=['a','b','c'];
 const url=location.protocol==='file:'
  ? 'https://ddlabau.github.io/AUsoundsatellites/input-gains.json'
  : new URL('input-gains.json',location.href).href;
 const cacheKey='au-input-levels-v1:'+url;
 function validate(value){
  if(!value || value.version!==1 || !value.gains)throw new Error('Unsupported settings');
  const gains={};
  for(const key of keys){
   const n=value.gains[key];
   if(!Number.isFinite(n)||n<0||n>100)throw new Error('Input levels must be between 0 and 100');
   gains[key]=n;
  }
  return {version:1,gains};
 }
 function cached(){try{return validate(JSON.parse(localStorage.getItem(cacheKey)));}catch{return null;}}
 async function load(){
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),6000);
  try{
   const response=await fetch(url,{cache:'no-store',signal:controller.signal});
   if(!response.ok)throw new Error('Settings unavailable');
   const settings=validate(await response.json());
   try{localStorage.setItem(cacheKey,JSON.stringify(settings));}catch{}
   return {settings,source:'published'};
  }catch{
   const settings=cached();
   return {settings:settings||{version:1,gains:{a:100,b:100,c:100}},source:settings?'cached':'default'};
  }finally{clearTimeout(timeout);}
 }
 window.inputLevels={validate,load,ready:load()};
})();

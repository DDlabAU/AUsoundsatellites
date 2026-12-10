// Trace 1: a smooth three-petal curve, interpreted from the supplied drawing.
// Coordinates use the mixer's SVG space; paper grid and pen jitter are omitted.
(function(root){
 const centre={x:400,y:422}, samples=2400;
 function weights(p){const a=(578-p.y)/468,c=(p.x-130-270*a)/540;return[a,1-a-c,c];}
 const unit=Array.from({length:samples+1},(_,i)=>{
  const t=-Math.PI/6+Math.PI*i/samples,r=Math.cos(3*t);
  return{x:r*Math.sin(t),y:-r*Math.cos(t)};
 });
 let radius=Infinity;
 for(const p of unit){
  const w=weights({x:centre.x+p.x,y:centre.y+p.y});
  for(const v of w)if(v<1/3)radius=Math.min(radius,(1/3)/(1/3-v));
 }
 const points=unit.map(p=>({x:centre.x+radius*p.x,y:centre.y+radius*p.y}));
 points[0]={...centre};points[samples]={...centre};
 function makePath(name,points,closed=true){
  const distances=[0];
  for(let i=1;i<points.length;i++)distances[i]=distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
  const length=distances[distances.length-1];
  function pointAt(fraction){
   const target=Math.max(0,Math.min(1,fraction))*length;
   let lo=0,hi=points.length-1;
   while(lo+1<hi){const mid=(lo+hi)>>1;if(distances[mid]<target)lo=mid;else hi=mid;}
   const span=distances[hi]-distances[lo],t=span?(target-distances[lo])/span:0;
   return{x:points[lo].x+(points[hi].x-points[lo].x)*t,y:points[lo].y+(points[hi].y-points[lo].y)*t};
  }
  return{name,centre,points,length,pointAt,weights,closed};
 }
 const path=makePath('3Petal',points);
 // Seven evenly spaced outward turns, centred in the triangle's incircle.
 const singleSpiral=Array.from({length:4201},(_,i)=>{
  const f=i/4200,angle=Math.PI/2+14*Math.PI*f,r=156*f;
  return{x:centre.x+r*Math.cos(angle),y:centre.y+r*Math.sin(angle)};
 });
 singleSpiral[0]={...centre};
 // The supplied 3Spiral motif is a continuous line winding into and out of
 // three spiral centres. Smooth connectors pass through the mixer centre.
 const triple=[];
 const spiralCentre={x:400,y:308},R=97.5,entryAngle=2*Math.PI/3;
 const coil=Array.from({length:2401},(_,i)=>{
  const t=i/2400,r=R*(1-2*t);
  const angle=t<=.5?entryAngle+10*Math.PI*t:
   entryAngle+5*Math.PI+(2*Math.PI/3-5*Math.PI)*(2*t-1);
  return{x:spiralCentre.x+r*Math.cos(angle),y:spiralCentre.y+r*Math.sin(angle)};
 });
 const norm=(a,b)=>{const d=Math.hypot(b.x-a.x,b.y-a.y);return{x:(b.x-a.x)/d,y:(b.y-a.y)/d};};
 const first=coil[0],last=coil[coil.length-1],incoming=norm(coil[0],coil[1]),outgoing=norm(coil[coil.length-2],last);
 function bezier(a,b,c,d){return Array.from({length:81},(_,i)=>{
  const t=i/80,v=1-t;return{x:v*v*v*a.x+3*v*v*t*b.x+3*v*t*t*c.x+t*t*t*d.x,y:v*v*v*a.y+3*v*v*t*b.y+3*v*t*t*c.y+t*t*t*d.y};
 });}
 const into=bezier(centre,{x:390,y:422-10*Math.sqrt(3)},{x:first.x-incoming.x*12,y:first.y-incoming.y*12},first);
 const out=bezier(last,{x:last.x+outgoing.x*12,y:last.y+outgoing.y*12},{x:410,y:422-10*Math.sqrt(3)},centre);
 const lobe=[...into,...coil.slice(1),...out.slice(1)];
 for(let k=0;k<3;k++){
  const angle=-k*2*Math.PI/3,c=Math.cos(angle),s=Math.sin(angle);
  for(const p of (k?lobe.slice(1):lobe)){const x=p.x-centre.x,y=p.y-centre.y;triple.push({x:centre.x+c*x-s*y,y:centre.y+s*x+c*y});}
 }
 triple[0]={...centre};triple[triple.length-1]={...centre};
 const triangle=makePath('Triangle',[{x:400,y:578},{x:670,y:578},{x:400,y:110},{x:130,y:578},{x:400,y:578}]);
 triangle.start=triangle.points[0];
 const paths={trace1:path,spiral1:makePath('1Spiral',singleSpiral,false),spiral3:makePath('3Spiral',triple),triangle};
 path.paths=paths;
 if(typeof module==='object'&&module.exports)module.exports=path;else {root.automataPath=path;root.automataPaths=paths;}
})(typeof window==='object'?window:this);

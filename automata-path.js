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
 const distances=[0];
 for(let i=1;i<points.length;i++)distances[i]=distances[i-1]+Math.hypot(points[i].x-points[i-1].x,points[i].y-points[i-1].y);
 const length=distances[samples];
 function pointAt(fraction){
  const target=Math.max(0,Math.min(1,fraction))*length;
  let lo=0,hi=samples;
  while(lo+1<hi){const mid=(lo+hi)>>1;if(distances[mid]<target)lo=mid;else hi=mid;}
  const t=(target-distances[lo])/(distances[hi]-distances[lo]);
  return{x:points[lo].x+(points[hi].x-points[lo].x)*t,y:points[lo].y+(points[hi].y-points[lo].y)*t};
 }
 const path={centre,points,length,pointAt,weights};
 if(typeof module==='object'&&module.exports)module.exports=path;else root.automataPath=path;
})(typeof window==='object'?window:this);

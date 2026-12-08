/* Deterministic host movement request: 60Hz input damping and integrated displacement. */
export const capsule=Object.freeze({radius:.28,height:1.75,eye:1.65,step:.20,maxUngradedDelta:.24});
export function createWalkMotion(){
 let acc=0,forward=0,strafe=0;
 const fixed=1/60,approach=1-Math.exp(-fixed*14);
 return {advance(dt,{f=0,s=0,speed=1.8,enabled=true}={}){
  if(!enabled){acc=forward=strafe=0;return {forward:0,strafe:0,moving:false};}
  acc=Math.min(.125,acc+Math.max(0,Math.min(.1,Number(dt)||0)));
  const l=Math.max(1,Math.hypot(f,s));f*=speed/l;s*=speed/l;let a=0,b=0;
  while(acc>=fixed-1e-9){acc=Math.max(0,acc-fixed);forward+=(f-forward)*approach;strafe+=(s-strafe)*approach;a+=forward*fixed;b+=strafe*fixed;}
  return {forward:a,strafe:b,moving:Math.hypot(forward,strafe)>.022||f!==0||s!==0};
 },reset(){acc=forward=strafe=0;}};
}
export function groundStep(current,next){if(!Number.isFinite(next))return null;return next-current>.24?null:Math.max(next,current-.27);}


// The existing radius-expanded per-asset walk query remains authoritative. This is sampled movement, not analytic CCD. Every accepted
// segment is sampled, including slide candidates; no endpoint teleport.
export const traversalPolicy=Object.freeze({sample:.04,maxRequest:.50,maxRise:.205,maxDrop:.225,bisections:5,maxSlopeDegrees:42});
export function resolveTraversal(walk,start,dx,dz,{height=capsule.height,allow=()=>true,policy=traversalPolicy,trace=false}={}){
 const valid=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
 if(typeof walk!=='function'||!valid(start)||![dx,dz,height].every(Number.isFinite)||height<=0)throw Error('Invalid traversal request');
 const length=Math.hypot(dx,dz),scale=length>policy.maxRequest?policy.maxRequest/length:1;
 dx*=scale;dz*=scale;const count=Math.max(1,Math.ceil(Math.hypot(dx,dz)/policy.sample)),sx=dx/count,sz=dz/count;
 let p=start,queries=0,blocked=0,slides=0,clipped=0,lastRejected=null;const samples=trace?[]:null;
 function probe(from,x,z){
  queries++;const q=walk(from,x,z,height);
  if(!valid(q)||Math.abs(q[0]-x)>1e-6||Math.abs(q[2]-z)>1e-6||q[1]-from[1]>policy.maxRise+1e-7||from[1]-q[1]>policy.maxDrop+1e-7||!allow(q,from)){
   lastRejected=[x,from[1],z];return null;
  }return q;
 }
 for(let i=0;i<count;i++){
  if(Math.hypot(sx,sz)<1e-9)break;
  const from=p;let q=probe(p,p[0]+sx,p[2]+sz);
  if(!q){blocked++;let best=p,lo=0,hi=1;
   for(let j=0;j<policy.bisections;j++){const t=(lo+hi)/2,test=probe(from,from[0]+sx*t,from[2]+sz*t);if(test){best=test;lo=t;}else hi=t;}
   if(lo>0){p=best;clipped++;}
   // Try both axes from the clipped point, select progress along the request.
   // No extra distance beyond the unresolved subsegment.
   const rx=sx*(1-lo),rz=sz*(1-lo),a=Math.abs(rx)>1e-9?probe(p,p[0]+rx,p[2]):null,b=Math.abs(rz)>1e-9?probe(p,p[0],p[2]+rz):null;
   if(a||b){q=a&&b?(Math.abs(rx)>=Math.abs(rz)?a:b):a??b;slides++;}
  }
  if(q)p=q;
  if(samples)samples.push({from:[...from],to:[...p],blocked:!q});
 }
 const stuck=blocked>0&&Math.hypot(p[0]-start[0],p[2]-start[2])<1e-7;const startBlocked=stuck&&!valid(walk(start,start[0],start[2],height));if(stuck)queries++;return {position:p,queries,blocked,slides,clipped,clamped:scale<1,lastRejected,samples,startBlocked};
}
// Only for continuous outdoor terrain. Authored stair and curb support uses
// its own discrete elevation schedule, never a finite-difference slope test.
export function terrainGradeAllowed(sample,p,x,z,maxDegrees=traversalPolicy.maxSlopeDegrees){
 const distance=Math.hypot(x-p[0],z-p[2]);if(distance<1e-7)return true;
 const a=sample(p[0],-p[2]),b=sample(x,-z);return Number.isFinite(a)&&Number.isFinite(b)&&Math.abs(b-a)<=Math.tan(maxDegrees*Math.PI/180)*distance+.008;
}

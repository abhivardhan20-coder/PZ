export function resolutionRatio(w,h,dpr,scale,capW=1920,capH=1080){
 return Math.min(Math.max(.2,Math.min(2,Number(dpr)||1))*scale,capW/Math.max(1,w),capH/Math.max(1,h));
}
export function createPropIndex(obstacles,{cell=5,radius=.28}={}){
 const map=new Map();let maxBucket=0;
 const at=(i,j)=>i+':'+j;
 for(const o of obstacles){
  const [x,y,z]=o.position,[w,h,d]=o.size;
  const x0=Math.floor((x-w*.5-radius)/cell),x1=Math.floor((x+w*.5+radius)/cell),z0=Math.floor((z-d*.5-radius)/cell),z1=Math.floor((z+d*.5+radius)/cell);
  for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
   const k=at(i,j);if(!map.has(k))map.set(k,[]);
   const list=map.get(k);list.push(o);maxBucket=Math.max(maxBucket,list.length);
  }
 }
 function walk(p,height=Infinity){
  const [x,y,z]=p,a=map.get(at(Math.floor(x/cell),Math.floor(z/cell)));if(!a)return true;
  for(const o of a){const [u,v,w]=o.position,[l,h,d]=o.size;
   if(v+h*.5<=y+.04||v-h*.5>=y+height-.02)continue;const dx=Math.max(0,Math.abs(x-u)-l*.5),dz=Math.max(0,Math.abs(z-w)-d*.5);
   if(dx*dx+dz*dz<radius*radius)return false;
  }return true;
 }
 return {walk,maxBucket,buckets:map.size};
}
const round=n=>Math.round(n*100)/100;
function percentile(x,t){if(!x.length)return null;const a=x.slice().sort((a,b)=>a-b);return round(a[Math.max(0,Math.ceil(a.length*t)-1)]);}
export function frameSummary(intervals,cpu,calls,tris){
 const slowest=intervals.slice().sort((a,b)=>b-a).slice(0,Math.ceil(intervals.length*.01));
 return {frames:intervals.length,onePercentLowFps:slowest.length?round(1000*slowest.length/slowest.reduce((a,b)=>a+b,0)):null,meanCadenceFps:intervals.length?round(1000*intervals.length/intervals.reduce((a,b)=>a+b,0)):null,
  medianFrameMs:percentile(intervals,.5),p95FrameMs:percentile(intervals,.95),p99FrameMs:percentile(intervals,.99),p95CpuSubmissionMs:percentile(cpu,.95),
  p95DrawCalls:percentile(calls,.95),maxSubmittedTriangles:tris.length?Math.max(...tris):null};
}
export function makeSkyPixels(m,w,h){
 const p=new Float32Array(w*h*4),rad=Math.PI/180,a=m.alt*rad,z=m.az*rad,sun=[Math.cos(a)*Math.sin(z),Math.sin(a),-Math.cos(a)*Math.cos(z)];
 const dot=new Float64Array(w);
 for(let i=0;i<w;i++){const phi=(i+.5)*Math.PI*2/w;dot[i]=-Math.cos(phi)*sun[0]-Math.sin(phi)*sun[2];}
 for(let j=0,k=0;j<h;j++){
  const a=(j+.5)*Math.PI/h,y=-Math.cos(a),r=Math.sin(a),blend=y>=0?Math.pow(y,.55):Math.min(1,-y*4),hi=y>=0?m.top:m.ground;
  const red=(m.horizon[0]+(hi[0]-m.horizon[0])*blend)**2.2,green=(m.horizon[1]+(hi[1]-m.horizon[1])*blend)**2.2,blue=(m.horizon[2]+(hi[2]-m.horizon[2])*blend)**2.2;
  for(let i=0;i<w;i++){const glow=Math.exp((dot[i]*r+y*sun[1]-1)*24)*.15;p[k++]=red+glow*m.sun[0];p[k++]=green+glow*m.sun[1];p[k++]=blue+glow*m.sun[2];p[k++]=1;}
 }
 return {p,sun};
}

// Presentation-only frame-time governor; no simulation changes.
export function createFrameGovernor({minSamples=24,windowMs=1500,maxSamples=120}={}){
 let samples=[],since=null,decisions=0,p75=null,p95=null,slowWindows=0,fastWindows=0;
 function reset(){samples=[];since=null;p75=p95=null;slowWindows=fastWindows=0;}
 return {reset,update({now,gap,scale,minimum=.65,active,enabled=true}){
  if(!enabled||!active||!Number.isFinite(gap)||gap<=0||gap>500){if(samples.length||since!==null)reset();return scale;}
  if(since===null)since=now;
  samples.push(Math.min(150,gap));if(samples.length>maxSamples)samples.shift();
  if(samples.length<minSamples||now-since<windowMs)return scale;
  const sorted=samples.slice().sort((a,b)=>a-b);p75=sorted[Math.min(sorted.length-1,Math.floor(sorted.length*.75))];
  p95=sorted[Math.max(0,Math.ceil(sorted.length*.95)-1)];
  const slow=p75>23||(p75>18&&p95>30),fast=p75<17&&p95<=21;
  slowWindows=slow?slowWindows+1:0;fastWindows=fast?fastWindows+1:0;
  const next=slow?Math.max(minimum,scale-.08):fastWindows>=2?Math.min(1,scale+.04):scale;
  if(next!==scale)decisions++;
  samples=[];since=now;return next;
 },stats:()=>({samples:samples.length,p75FrameMs:p75,p95FrameMs:p95,slowWindows,fastWindows,decisions})};
}

 // Presentation-only tier hysteresis; promote immediately on entry to a
 // higher-quality range or a critical event, delay demotion by a small margin.
 export function chooseAnimationTier(distance,previous,thresholds,critical=false,margin=2){
  if(critical||!Number.isFinite(distance)||distance<0)return 0;
  let ideal=0;while(ideal<thresholds.length&&distance>=thresholds[ideal])ideal++;
  if(!Number.isInteger(previous)||previous<0||previous>thresholds.length||ideal<=previous)return ideal;
  let tier=previous;while(tier<ideal&&distance>=thresholds[tier]+margin)tier++;return tier;
 }
 export const infectedAnimationThresholds=Object.freeze([15,25]);
 export const infectedAnimationIntervals=Object.freeze([0,1/20,1/12]);
 export const wildlifeAnimationThresholds=Object.freeze([8,15,28]);
 export const wildlifeAnimationIntervals=Object.freeze([1/60,1/30,1/15,1/7.5]);

 // Numerical camera-sweep criteria, not production acceptance. The browser
 // cannot attest to physical laptop model, thermals, gameplay or VRAM residency.
 export function evaluateFrameTargets(scenes){
  const targets={medianFrameMs:16.67,p95FrameMs:20,p99FrameMs:25,onePercentLowFps:40};
  const rows=scenes.map(s=>({name:s.name,complete:s.frames>=60&&Object.keys(targets).every(k=>Number.isFinite(s[k])&&s[k]>0),checks:Object.fromEntries(Object.entries(targets).map(([k,t])=>[k,Number.isFinite(s[k])&&(k==='onePercentLowFps'?s[k]>=t:s[k]<=t)]))}));
  return {targets,scenes:rows,numericalPass:rows.length>0&&rows.every(r=>r.complete&&Object.values(r.checks).every(Boolean)),productionAcceptance:'UNVERIFIED',limitations:'Camera sweep only; requires physical target-device gameplay, restart/save checks and sustained thermal test.'};
 }

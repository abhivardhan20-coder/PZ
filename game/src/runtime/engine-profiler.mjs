// One bounded frame diagnostic recorder, opt-in only. Inclusive phase timings
// are disjoint CPU wall times, not GPU elapsed time or physics-specific measurements.
export const phases=Object.freeze(['player','vehicles','environment','agents','presentation','render']);
export function createEngineProfiler({capacity=240,clock=()=>performance.now()}={}){
 if(!Number.isInteger(capacity)||capacity<1||capacity>4096)throw Error('Invalid capacity');
 const stride=phases.length+5,buf=new Float64Array(capacity*stride),scratch=new Float64Array(phases.length);let head=0,count=0,active=false,last=0,start=0,phase=0,gap=0;
 function begin(g){start=last=clock();phase=0;gap=Number.isFinite(g)&&g>0&&g<2000?g:0;active=true;}
 function mark(name){if(!active)return;if(phases[phase]!==name)throw Error('Unexpected phase '+name);const now=clock();scratch[phase++]=now-last;last=now;}
 function end({calls=0,triangles=0,shadow=false}={}){if(!active)return;if(phase!==phases.length)throw Error('Incomplete frame profile');const at=head*stride;buf[at]=gap;buf[at+1]=last-start;buf[at+2]=calls;buf[at+3]=triangles;buf[at+4]=Number(shadow);buf.set(scratch,at+5);head=(head+1)%capacity;count=Math.min(capacity,count+1);active=false;}
 const pct=(a,p)=>{if(!a.length)return null;a.sort((x,y)=>x-y);return Math.round(a[Math.max(0,Math.ceil(a.length*p)-1)]*100)/100;};
 function report(){const rows=Array.from({length:count},(_,i)=>((head-count+i+capacity)%capacity)*stride),col=k=>rows.map(i=>buf[i+k]);const cadence=col(0).filter(x=>x>0),worst=cadence.slice().sort((a,b)=>b-a).slice(0,Math.ceil(cadence.length*.01)),onePercentLowFps=worst.length?Math.round(100000*worst.length/worst.reduce((a,b)=>a+b,0))/100:null;return {sampleCount:count,capacity,onePercentLowFps,intervalP50:pct(cadence.slice(),.5),intervalP95:pct(cadence.slice(),.95),intervalP99:pct(cadence.slice(),.99),longFrames:cadence.filter(x=>x>50).length,cpuP95:pct(col(1),.95),drawP95:pct(col(2),.95),trianglesP95:pct(col(3),.95),shadowRefreshFrames:col(4).reduce((a,b)=>a+b,0),phaseP95:Object.fromEntries(phases.map((p,i)=>[p,pct(col(i+5),.95)])),limits:'CPU inclusive phase timings; no exact GPU VRAM or shadow-pass triangle measurement'};}
 return {begin,mark,end,report,reset(){head=count=0;active=false;}};
}

 // Live, opt-in acceptance recorder. Only consecutive active, visible frames
 // count. No synthetic gameplay or inferred hardware acceptance.
 export function createGameplayAcceptance({capacity=300000,targetSeconds=1800}={}){
  if(!Number.isInteger(capacity)||capacity<1||capacity>1000000||!Number.isFinite(targetSeconds)||targetSeconds<=0)throw Error('Invalid gameplay evidence capacity');
  const intervals=new Float32Array(capacity);let count=0,totalFrames=0,activeMs=0,movingMs=0,active=false,longFrames=0,maxGap=0,nonMedium=0,non1080=0,peakDraws=0,peakTriangles=0,segments=0;
  function observe({gap,active:playing,moving=false,quality,width,height,calls=0,triangles=0}){
   if(!playing){active=false;return;}
   if(!active){active=true;segments++;return;}
   if(!Number.isFinite(gap)||gap<=0)return;
   activeMs+=gap;totalFrames++;if(moving)movingMs+=gap;if(gap>50)longFrames++;maxGap=Math.max(maxGap,gap);
   if(quality!=='medium')nonMedium++;if(width!==1920||height!==1080)non1080++;peakDraws=Math.max(peakDraws,calls);peakTriangles=Math.max(peakTriangles,triangles);
   if(count<capacity)intervals[count++]=gap;
  }
  function report(){
   const sorted=Array.from(intervals.subarray(0,count)).sort((a,b)=>a-b),pct=p=>sorted.length?sorted[Math.max(0,Math.ceil(sorted.length*p)-1)]:null,worst=sorted.slice(-Math.ceil(sorted.length*.01)),one=worst.length?1000*worst.length/worst.reduce((a,b)=>a+b,0):null;
   const metrics={medianFrameMs:pct(.5),p95FrameMs:pct(.95),p99FrameMs:pct(.99),onePercentLowFps:one},checks={duration:activeMs>=targetSeconds*1000,allSamplesRetained:totalFrames===count,quality:totalFrames>0&&nonMedium===0,resolution:totalFrames>0&&non1080===0,median:metrics.medianFrameMs!==null&&metrics.medianFrameMs<=16.67,p95:metrics.p95FrameMs!==null&&metrics.p95FrameMs<=20,p99:metrics.p99FrameMs!==null&&metrics.p99FrameMs<=25,onePercentLow:one!==null&&one>=40};
   return {scope:'live active gameplay frame cadence',activeSeconds:activeMs/1000,movingSeconds:movingMs/1000,targetSeconds,segments,frames:totalFrames,retainedFrames:count,capacity,...metrics,longFrames,maxGapMs:maxGap,nonMediumFrames:nonMedium,non1080Frames:non1080,peakDraws,peakTriangles,checks,numericalPass:Object.values(checks).every(Boolean),productionAcceptance:'UNVERIFIED',limits:'Requires separately reviewed gameplay coverage, physical hardware identity, save/restart evidence and thermal conditions.'};
  }
  return {observe,pause(){active=false;},elapsed:()=>activeMs/1000,report};
 }

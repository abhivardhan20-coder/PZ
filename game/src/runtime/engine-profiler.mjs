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

/* A12 fit-out of the active A01 park route; dimensions proposed by HZ100-01. */
const min=Math.min,max=Math.max,clamp=(x,a,b)=>min(b,max(a,x));
const rect=(x,n,a,b,c,d)=>max(a-x,x-c,b-n,n-d);
const ellipse=(x,n)=>{const X=x-78,N=n-23,r=Math.hypot(X/12,N/10);return Math.abs(r-1)*(r>1e-7?Math.hypot(X,N)/r:10)-.95;};
const sq=(x,n,a,b,r)=>Math.hypot(x-a,n-b)-r;
export function buildPark(ground,seed=840112){
 const connectors=[{id:'WEST',at:[55.8,23],joint:[66.58,23],width:1.9},{id:'NORTH',at:[78,44.2],joint:[78,32.6],width:1.9}];
 const benchSpec=[{x:73.0,n:34.9,yaw:Math.PI*.26},{x:91.5,n:26.9,yaw:-Math.PI*.42}];
 const boxes=[],benchLaybys=benchSpec.map(p=>[p.x,p.n,1.31]);
 const benches=benchSpec.map((b,i)=>({...b,y:ground(b.x,b.n)+.03,id:'VIS_A12_BENCH_'+(i+1)}));
 const paving=(x,n)=>rect(x,n,75.95,34.1,80.05,37.05);
 const distance=(x,n)=>min(ellipse(x,n),rect(x,n,55.8,22.05,66.58,23.95),rect(x,n,77.05,32.6,78.95,44.2),paving(x,n),...benchLaybys.map(([a,b,r])=>sq(x,n,a,b,r)),rect(x,n,73.4,33.0,76.25,34.95),rect(x,n,89.35,25.98,91.6,27.2));
 const lift=(x,n)=>.012+.020*clamp(min(x-55.8,44.2-n)/.95,0,1);
 const berm={x:90.90,n:12.2,rX:2.78,rN:3.0,height:.39,sample(x,n){const q=max(0,1-((x-this.x)/this.rX)**2-((n-this.n)/this.rN)**2);return this.height*q*q;}};
 function support(x,n){return ground(x,n)+(distance(x,n)<=1e-6?lift(x,n):0)+berm.sample(x,n);}
 const loop=Array.from({length:192},(_,k)=>{const a=k/192*Math.PI*2,c=Math.cos(a),s=Math.sin(a),nx=c/12,nz=s/10,h=Math.hypot(nx,nz),p=[78+12*c,23+10*s],u=nx*.95/h,v=nz*.95/h;return {center:p,lo:[p[0]-u,p[1]-v],hi:[p[0]+u,p[1]+v]};});
 // One union mesh instead of intersecting path strips. Split the stone entry and golden compacted-gravel material within the same triangulation.
 const layers=Object.fromEntries(['aggregate','paving','grass'].map(k=>[k,{positions:[],indices:[],uv:[],lookup:new Map()}]));
 const gCache=new Map();
 const yFor=(x,n)=>{const k=x.toFixed(7)+','+n.toFixed(7);if(!gCache.has(k))gCache.set(k,ground(x,n));return gCache.get(k);};
 function emit(name,arr,upper){
  const l=layers[name];
  for(let i=1;i<arr.length-1;i++){
   const tri=[arr[0],arr[i],arr[i+1]], [a,b,c]=tri;
   if(Math.abs((b.x-a.x)*(c.n-a.n)-(b.n-a.n)*(c.x-a.x))<1e-8)continue;
   for(const p of tri){
    const k=p.x.toFixed(7)+','+p.n.toFixed(7);let j=l.lookup.get(k);
    if(j===undefined){j=l.positions.length/3;l.lookup.set(k,j);l.positions.push(p.x,yFor(p.x,p.n)+upper(p.x,p.n),-p.n);l.uv.push(p.x/(name==='paving'?1.6:2.2),p.n/(name==='paving'?1.6:2.2));}
    l.indices.push(j);
   }
  }
 }
 function clip(a,fn){
  const out=[];for(let i=0;i<a.length;i++){
   const p=a[i],q=a[(i+1)%a.length],dp=fn(p),dq=fn(q),j=dp<=0,k=dq<=0;
   if(j)out.push(p);if(j!==k){const t=dp/(dp-dq);out.push({x:p.x+(q.x-p.x)*t,n:p.n+(q.n-p.n)*t});}
  }return out;
 }
 function grid(x0,n0,x1,n1,step,fn){
  const xN=Math.ceil((x1-x0)/step),nN=Math.ceil((n1-n0)/step);
  for(let j=0;j<nN;j++)for(let i=0;i<xN;i++){
   const a=x0+(x1-x0)*i/xN,b=x0+(x1-x0)*(i+1)/xN,c=n0+(n1-n0)*j/nN,d=n0+(n1-n0)*(j+1)/nN;
   const p={x:a,n:c},q={x:b,n:c},r={x:a,n:d},s={x:b,n:d};
   fn([p,q,r]);fn([q,s,r]);
  }
 }
 grid(55.8,11,93.45,44.2,.28,a=>{
  const p=clip(a,p=>distance(p.x,p.n));if(p.length<3)return;
  emit('aggregate',clip(p,q=>-paving(q.x,q.n)),lift);
  emit('paving',clip(p,q=>paving(q.x,q.n)),lift);
 });
 grid(berm.x-berm.rX,berm.n-berm.rN,berm.x+berm.rX,berm.n+berm.rN,.22,a=>{
  const c=clip(a,p=>((p.x-berm.x)/berm.rX)**2+((p.n-berm.n)/berm.rN)**2-1);
  emit('grass',c,(x,n)=>.010+berm.sample(x,n));
 });
 const sockets={};for(const a of connectors){const [x,n]=a.at;sockets['SOCKET_A12_'+a.id]={position:[x,support(x,n),-n],width:a.width};}
 for(const b of benches)sockets['SOCKET_A12_'+b.id.slice(8)]={position:[b.x,b.y,-b.n],yaw:b.yaw};
 for(const l of Object.values(layers))delete l.lookup;
 return {id:'HZ100-A12',variant:'Hillview-Pocket-Park',seed,loop,connectors,benches,berm,layers,sockets,distance,support};
}

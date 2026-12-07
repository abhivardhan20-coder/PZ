/* HZ250-T001 | deterministic phase-one terrain shell around existing HZ100.
 * Geometry coordinates: metres, +Y up, north = -Z. Original core is read only. */
export const MACRO_AXIS=Object.freeze([-75,-25,25,75,125,175]);
const MIN=-75,MAX=175,F=Math.fround,step=5;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t;
const inside=(x,n)=>x>=0&&x<=100&&n>=0&&n<=100;
const search=(a,x)=>{let l=0,h=a.length-1;while(h-l>1){let m=(l+h)>>1;if(a[m]<=x)l=m;else h=m;}return l;};
// Worker-safe exact noise arithmetic from the existing authored A01 sampler.
function hash(x,z,s=2026){let t=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(s,1597334677);t=Math.imul(t^(t>>>13),1274126177);return((t^(t>>>16))>>>0)/4294967295}
function noise(x,z,s=2026){let a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return mix(mix(hash(a,b,s),hash(a+1,b,s),u),mix(hash(a,b+1,s),hash(a+1,b+1,s),u),v)}
function fbm(x,z,s=2026){let v=0,a=.55;for(let i=0;i<5;i++){v+=a*noise(x,z,s+i*29);x=x*2.03+11;z=z*2.03-7;a*=.48}return v}
const workerCore={H:(x,n)=>.005*x+.03*n,fbm};
export function captureEnvelopeEdges(tiles) {
 if(tiles?.length!==16)throw Error('HZ250-T001 requires the unchanged 16-tile A01 source');
 const names=['W','E','S','N'],edges=Object.fromEntries(names.map(s=>[s,new Map()]));
 for(const t of tiles)for(let i=0;i<t.positions.length;i+=3){
  const [x,y,z]=t.positions.subarray(i,i+3),n=-z,normal=Array.from(t.normals.subarray(i,i+3)),shade=t.colors[i];
  const v=[y,...normal,shade];
  if(x===0)edges.W.set(n,v);if(x===100)edges.E.set(n,v);if(n===0)edges.S.set(x,v);if(n===100)edges.N.set(x,v);
 }
 return Object.fromEntries(names.map(s=>[s,[...edges[s]].sort((a,b)=>a[0]-b[0])]));
}
export function createEnvelopePlan({core=workerCore,edgeRows,seed=840250,cacheLimit=4096}){
 const names=['W','E','S','N'];if(!Number.isInteger(seed)||!Number.isInteger(cacheLimit)||cacheLimit<1||cacheLimit>65536||!edgeRows||names.some(s=>!Array.isArray(edgeRows[s])||edgeRows[s].length<2||edgeRows[s].length>4096||edgeRows[s].some(([u,v],i,a)=>!Number.isFinite(u)||i&&u<=a[i-1][0]||!Array.isArray(v)||v.length!==5||!v.every(Number.isFinite))))throw Error('Invalid envelope edges');
 const edges=Object.fromEntries(names.map(s=>[s,new Map(edgeRows[s])]));
 const rows=Object.fromEntries(names.map(s=>[s,[...edges[s].keys()].sort((a,b)=>a-b)]));
 const edge=(s,u)=>{let r=rows[s];if(edges[s].has(u))return edges[s].get(u);let j=search(r,u);return edges[s].get(r[j]).map((v,i)=>mix(v,edges[s].get(r[j+1])[i],(u-r[j])/(r[j+1]-r[j])));};
 const nearest=(x,n)=>{let a=clamp(x,0,100),b=clamp(n,0,100),s=x<=0?'W':x>=100?'E':n<=0?'S':'N';return [a,b,edge(s,s==='W'||s==='E'?b:a)];};
 const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
 function shape(x,n){
  const [a,b,p]=nearest(x,n),d=Math.hypot(x-a,n-b),w=smooth(d/18);
  const edgeGrade=p[0]-(p[1]*(x-a)-p[3]*(n-b))/Math.max(.65,p[2]);
  const meadow=core.H(x,n)+(core.fbm(x/38,n/38,seed)-.43)*3.8+(core.fbm(x/16,n/16,seed+67)-.43)*.62;
  return mix(edgeGrade,meadow,w);
 }
 function vertex(x,n){
  const [a,b,p]=nearest(x,n),d=Math.hypot(x-a,n-b);
  if(d===0)return p;
  const e=.2,dx=(shape(x+e,n)-shape(x-e,n))/(2*e),dn=(shape(x,n+e)-shape(x,n-e))/(2*e),l=Math.hypot(dx,1,dn);
  const s=smooth(d/9);let N=[mix(p[1],-dx/l,s),mix(p[2],1/l,s),mix(p[3],dn/l,s)];const len=Math.hypot(...N);N=N.map(j=>j/len);
  return [shape(x,n),...N,mix(p[4],.76+.41*core.fbm(x/7,n/7,seed+129),smooth(d/12))];
 }
 const coarse=Array.from({length:250/step+1},(_,i)=>MIN+i*step).filter(x=>x<0||x>100);
 const axis=(a,b)=>[...new Set([...MACRO_AXIS,...coarse,0,100,...rows[a],...rows[b]].map(F))].sort((x,y)=>x-y);
 const X=axis('S','N'),N=axis('W','E'),cache=new Map(),heights=new Map();
 const packed=(x,n)=>{const k=x+','+n;if(!cache.has(k)){if(cache.size>=cacheLimit)cache.delete(cache.keys().next().value);cache.set(k,vertex(x,n).map(F));}return cache.get(k);};
 function heightAt(x,n){const key=x+','+n;if(cache.has(key))return cache.get(key)[0];if(heights.has(key))return heights.get(key);const [a,b,p]=nearest(x,n),h=F(x===a&&n===b?p[0]:shape(x,n));if(heights.size>=cacheLimit)heights.delete(heights.keys().next().value);heights.set(key,h);return h;}
 function tileGrid(i,j){if(!Number.isInteger(i)||!Number.isInteger(j)||i<0||j<0||i>=5||j>=5)throw Error('Invalid envelope tile');const bounds=[MACRO_AXIS[i],MACRO_AXIS[j],MACRO_AXIS[i+1],MACRO_AXIS[j+1]],xs=X.filter(x=>x>=bounds[0]&&x<=bounds[2]),ns=N.filter(n=>n>=bounds[1]&&n<=bounds[3]);return {bounds,xs,ns};}
 // Bounds and exact topology counts without allocating normals, colors or index buffers.
 function describeTile(i,j){const {bounds,xs,ns}=tileGrid(i,j),used=new Set(),min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];let indices=0;
  function vertex(a,b){const k=b*xs.length+a;if(used.has(k))return;used.add(k);const x=xs[a],n=ns[b],y=heightAt(x,n);min[0]=Math.min(min[0],x);max[0]=Math.max(max[0],x);min[1]=Math.min(min[1],y);max[1]=Math.max(max[1],y);min[2]=Math.min(min[2],-n);max[2]=Math.max(max[2],-n);}
  for(let b=0;b<ns.length-1;b++)for(let a=0;a<xs.length-1;a++){if(inside((xs[a]+xs[a+1])*.5,(ns[b]+ns[b+1])*.5))continue;vertex(a,b);vertex(a+1,b);vertex(a,b+1);vertex(a+1,b+1);indices+=6;}
  return {id:'HZ250_T001_'+i+'_'+j,bounds,min:indices?min:null,max:indices?max:null,vertices:used.size,indices};
 }
 function buildTile(i,j){const {bounds,xs,ns}=tileGrid(i,j);
  const positions=[],normals=[],uv=[],colors=[],indices=[],used=new Map();
  const id=(a,b)=>{const k=b*xs.length+a;if(used.has(k))return used.get(k);
   const x=xs[a],n=ns[b],v=packed(x,n),p=positions.length/3;used.set(k,p);
   positions.push(x,v[0],-n);normals.push(v[1],v[2],v[3]);uv.push(x/4,n/4);colors.push(v[4],v[4],v[4]);return p;
  };
  for(let b=0;b<ns.length-1;b++)for(let a=0;a<xs.length-1;a++){
   if(inside((xs[a]+xs[a+1])*.5,(ns[b]+ns[b+1])*.5))continue;
   let p=id(a,b),q=id(a+1,b),r=id(a,b+1),s=id(a+1,b+1);indices.push(p,q,r,q,s,r);
  }
  return {id:'HZ250_T001_'+i+'_'+j,bounds,positions:new Float32Array(positions),normals:new Float32Array(normals),uv:new Float32Array(uv),colors:new Float32Array(colors),indices:new Uint32Array(indices)};
 }
 function sample(x,n){
  x=clamp(x,MIN,MAX);n=clamp(n,MIN,MAX);if(inside(x,n))return core.sample(x,n);
  const i=search(X,x),j=search(N,n),u=(x-X[i])/(X[i+1]-X[i]),v=(n-N[j])/(N[j+1]-N[j]),a=heightAt(X[i],N[j]),b=heightAt(X[i+1],N[j]),c=heightAt(X[i],N[j+1]),d=heightAt(X[i+1],N[j+1]);
  return u+v<=1?a+u*(b-a)+v*(c-a):d+(1-u)*(c-d)+(1-v)*(b-d);
 }
 return {buildTile,describeTile,seed,sample,northXs:X,extent:[MIN,MIN,MAX,MAX],cacheSize:()=>cache.size,heightCacheSize:()=>heights.size};
}

export function makeEnvelope({core,tiles,seed=840250}){if(!core?.sample||!core?.fbm)throw Error('Missing authoritative core');const edgeRows=captureEnvelopeEdges(tiles),plan=createEnvelopePlan({core,edgeRows,seed});return {...plan,tiles:Array.from({length:25},(_,k)=>plan.buildTile(k%5,Math.floor(k/5)))};}
export function buildEnvelopeWorkerTile({edgeRows,seed,i,j}){return createEnvelopePlan({edgeRows,seed}).buildTile(i,j);}

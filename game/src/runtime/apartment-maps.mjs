// V2 seamless, metre-scaled material synthesis. No trigonometric checkerboard noise.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
function rng(seed){return ()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return ((t^t>>>14)>>>0)/4294967296}}
function field(k,r,n){
 const a=Float32Array.from({length:k*k},r),wrap=i=>(i%k+k)%k;
 // Regular texture samples share the same axis coordinates for every row.
 // Float64 weights and the original interpolation order preserve exact pixels.
 const lo=new Int32Array(n),hi=new Int32Array(n),w=new Float64Array(n);
 for(let x=0;x<n;x++){const q=x/n*k,i=Math.floor(q),s=q-i;lo[x]=wrap(i);hi[x]=wrap(i+1);w[x]=s*s*(3-2*s);}
 const sample=(i,I,j,J,s,t)=>(a[j*k+i]*(1-s)+a[j*k+I]*s)*(1-t)+(a[J*k+i]*(1-s)+a[J*k+I]*s)*t;
 const fn=(u,v)=>{const x=u*k,y=v*k,i=Math.floor(x),j=Math.floor(y);let s=x-i,t=y-j;s=s*s*(3-2*s);t=t*t*(3-2*t);return sample(wrap(i),wrap(i+1),wrap(j),wrap(j+1),s,t);};
 fn.grid=(x,y)=>sample(lo[x],hi[x],lo[y],hi[y],w[x],w[y]);return fn;
}
// Cache source pixels, never mutable Three.js textures or GPU resources.
const PIXEL_LIMIT=64*1024*1024;
const mapSize=kind=>['stucco','stone','roof'].includes(kind)?1024:512;
export function createMapPixelCache(limit=PIXEL_LIMIT,validate=(kind,seed,p)=>typeof kind==='string'&&Number.isFinite(seed)&&Array.isArray(p)&&p.length===3&&p.every(a=>a instanceof Uint8ClampedArray&&a.byteLength===mapSize(kind)**2*4)){
 const entries=new Map();let bytes=0,dirty=false;
 const stats={hits:0,misses:0,invalid:0,skipped:0,loadedBytes:0,generatedBytes:0};
 const key=(kind,seed)=>JSON.stringify([kind,seed]);
 const valid=validate;
 function insert(kind,seed,p){const k=key(kind,seed),size=p.reduce((n,a)=>n+a.byteLength,0);if(entries.has(k))return false;if(bytes+size>limit){stats.skipped++;return false;}entries.set(k,{kind,seed,p});bytes+=size;return true;}
 return {stats,get(kind,seed){const p=entries.get(key(kind,seed))?.p;if(p)stats.hits++;else stats.misses++;return p;},
  put(kind,seed,p){if(!valid(kind,seed,p))return false;if(!insert(kind,seed,p))return false;dirty=true;stats.generatedBytes+=p.reduce((n,a)=>n+a.byteLength,0);return true;},
  hydrate(rows){if(!Array.isArray(rows))return;for(const row of rows){if(!row||!valid(row.kind,row.seed,row.p)){stats.invalid++;continue;}if(insert(row.kind,row.seed,row.p))stats.loadedBytes+=row.p.reduce((n,a)=>n+a.byteLength,0);}},
  snapshot:()=>[...entries.values()],get dirty(){return dirty;},get bytes(){return bytes;},release(){entries.clear();bytes=0;dirty=false;}
 };
}
// Separate budget ensures apartment textures cannot starve authored finishes.
export function createFinishPixelCache(limit=32*1024*1024){
 const cache=createMapPixelCache(limit,(key,n,p)=>typeof key==='string'&&(n===256||n===512)&&Array.isArray(p)&&p.length===3&&p.every(a=>a instanceof Uint8Array&&a.byteLength===n*n*4));
 return {stats:cache.stats,get(key,n){return cache.get(key,n)?.map(a=>a.slice());},put(key,n,p){return cache.put(key,n,p.map(a=>a.slice()));},hydrate:cache.hydrate,snapshot:cache.snapshot,release:cache.release,get dirty(){return cache.dirty;},get bytes(){return cache.bytes;}};
}
let activePixelCache=null,activeFinishCache=null,pixelDB=null,pixelState='disabled',lastPixelStats={},lastFinishStats={},finishCacheVersion=null,pixelRead={};
export const finishPixelSource={get:(key,n)=>activeFinishCache?.get(key,n),put:(key,n,p)=>activeFinishCache?.put(key,n,p)};
const pixelVersion=()=>import.meta.url;
export async function prepareMapPixelCache({enabled=true,timeoutMs=3000,finishVersion=null}={}){
 if(!enabled||typeof indexedDB==='undefined')return false;
 const started=performance.now();pixelRead={readDeadlineMs:timeoutMs,readFailure:null,readMs:0};
 const cache=createMapPixelCache(),finishes=finishVersion?createFinishPixelCache():null;activePixelCache=cache;activeFinishCache=finishes;finishCacheVersion=finishVersion;pixelState='reading';
 // Deadline is bounded; late reads never change the live generation cache.
 let abandoned=false,timeout;const fail=(reason,resolve)=>{pixelRead.readFailure=reason;abandoned=true;resolve(null);};
 const read=new Promise(resolve=>{try{
  const req=indexedDB.open('pz-procedural-materials-v1',1);
  req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('maps'))req.result.createObjectStore('maps');};
  req.onerror=()=>fail('open-error',resolve);req.onblocked=()=>fail('open-blocked',resolve);
  req.onsuccess=()=>{const db=req.result;if(abandoned){db.close();return;}try{const q=db.transaction('maps','readonly').objectStore('maps').get('current');q.onsuccess=()=>{if(abandoned){db.close();return;}resolve({db,row:q.result});};q.onerror=()=>{db.close();fail('read-error',resolve);};}catch{db.close();fail('transaction-error',resolve);}};
 }catch{fail('open-exception',resolve);}});
 const result=await Promise.race([read,new Promise(resolve=>{timeout=setTimeout(()=>fail('deadline',resolve),timeoutMs);})]);clearTimeout(timeout);pixelRead.readMs=performance.now()-started;
 if(result){pixelDB=result.db;if(result.row?.version===pixelVersion())cache.hydrate(result.row.rows);if(finishes&&result.row?.finishVersion===finishVersion)finishes.hydrate(result.row.finishes);pixelState='ready';return true;}
 // Do not collect tens of MiB that cannot be persisted after a failed read.
 cache.release();finishes?.release();activePixelCache=null;activeFinishCache=null;pixelState='fallback';return false;
}
export function mapPixelStats(){return {state:pixelState,...pixelRead,...(activePixelCache?.stats??lastPixelStats),retainedBytes:activePixelCache?.bytes??0,finish:{...(activeFinishCache?.stats??lastFinishStats),retainedBytes:activeFinishCache?.bytes??0}};}
export async function flushMapPixelCache(){
 const cache=activePixelCache,finishes=activeFinishCache,db=pixelDB;if(!cache)return false;
 // End startup-only collection before an asynchronous write begins. Later room
 // loads must not accumulate unpersisted pixel buffers.
 lastPixelStats={...cache.stats};lastFinishStats={...finishes?.stats};activePixelCache=null;activeFinishCache=null;pixelDB=null;
 // Drop the CPU cache after writing. Live canvases own independent pixel copies.
 if(!db||(!cache.dirty&&!finishes?.dirty)){cache.release();finishes?.release();pixelState=db?'clean':'fallback';db?.close();pixelDB=null;return !!db;}
 pixelState='writing';let ok=false;
 try{ok=await new Promise(resolve=>{const tx=db.transaction('maps','readwrite');tx.oncomplete=()=>resolve(true);tx.onerror=tx.onabort=()=>resolve(false);tx.objectStore('maps').put({version:pixelVersion(),rows:cache.snapshot(),finishVersion:finishCacheVersion,finishes:finishes?.snapshot()??[]},'current');});}catch{}
 cache.release();finishes?.release();db.close();pixelDB=null;pixelState=ok?'saved':'write-failed';return ok;
}
function mapsFromCanvases(T,canvases){const tex=(c,srgb)=>{let t=new T.CanvasTexture(c);t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=8;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;return t};return {map:tex(canvases[0],true),normalMap:tex(canvases[1],false),roughnessMap:tex(canvases[2],false)};}
function mapsFromPixels(T,n,p){return mapsFromCanvases(T,p.map(bytes=>{const c=document.createElement('canvas');c.width=c.height=n;const ctx=c.getContext('2d'),im=ctx.createImageData(n,n);im.data.set(bytes);ctx.putImageData(im,0,0);return c;}));}
export function makeMaps(T,kind,seed,pixelCache=activePixelCache){const n=mapSize(kind),cached=pixelCache?.get(kind,seed);if(cached)return mapsFromPixels(T,n,cached);const r=rng(seed),base=({stucco:[206,188,159],pale:[218,202,177],stone:[171,155,134],roof:[66,72,79],concrete:[168,163,151],wood:[124,87,55],tile:[185,174,157],plaster:[224,218,205],fabric:[240,237,231],rugweave:[238,230,218],backsplash:[215,211,202],oak:[170,126,81],veneer:[139,99,64],worktop:[180,174,160],art:[176,161,137]})[kind]||[150,150,150],cv=document.createElement('canvas');cv.width=cv.height=n;const ctx=cv.getContext('2d'),im=ctx.createImageData(n,n),height=new Float32Array(n*n),rough=new Float32Array(n*n),f=[4,13,47,139].map(k=>field(k,r,n));let masonry=kind==='stone'||kind==='roof'||kind==='tile'||kind==='backsplash',rows=kind==='stone'?8:kind==='roof'?12:kind==='backsplash'?8:4,cols=kind==='stone'?5:kind==='roof'?8:kind==='backsplash'?4:4,cells=Array.from({length:rows*cols},()=>r());
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){let u=x/n,v=y/n,i=y*n+x,off=i*4,f0=f[0].grid(x,y),f1=f[1].grid(x,y),a=f0-.5,b=f1-.5,c=f[2].grid(x,y)-.5,d=f[3].grid(x,y)-.5,grain=r()-.5,k=a*9+b*9+c*8+d*5+grain*4,relief=128+c*8+d*9+grain*4,rv=kind==='roof'?.70:kind==='tile'?.58:kind==='wood'?.71:.85;let rgb=base;
 if(masonry){let yy=v*rows, row=Math.floor(yy),xx=u*cols+(row%2)*.5, col=Math.floor(xx),fy=yy-row,fx=xx-col,hash=cells[(row%rows)*cols+(col%cols+cols)%cols]-.5;let irregular=kind==='stone'?c*.025:0,edge=Math.min(fx,1-fx,fy,1-fy)+irregular, joint=kind==='stone'?.033:kind==='roof'?.018:.014,blend=clamp((edge-joint)/.025,0,1);let mortar=kind==='stone'?[119,111,99]:kind==='roof'?[43,48,54]:kind==='backsplash'?[178,173,163]:[133,127,117];rgb=base.map((q,j)=>mortar[j]*(1-blend)+q*blend);k+=hash*(kind==='stone'?32:16)*blend+(kind==='stone'?c*18+d*11:0)*blend;relief=110+blend*29+c*7+d*8+grain*3;rv+=.10*(1-blend)-hash*.045;}
 else if(kind==='stucco'||kind==='pale'||kind==='plaster'){k=a*6+b*5+c*5+d*5+grain*3;relief=128+c*3+d*7+grain*2;rv+=c*.035;}
 else if(kind==='veneer'||kind==='oak'){ // long, continuous timber fibers, never floorboard seams on doors/cabinets
 let w=u+(.008*Math.sin(v*Math.PI*2)+.014*Math.sin(v*Math.PI*4+f0*3)),g=f[2](w*2,v*.16)-.5,g2=f[3](w*3,v*.24)-.5,rings=Math.sin(w*Math.PI*2*19+4*f[1](w,v*.22)+2*Math.sin(v*6.283));k=a*5+g*22+g2*8+rings*2.7+grain*1.5;relief=128+g*4+g2*2+rings*1.2;rv=.55+g*.07;}
 else if(kind==='wood'){ // 180mm wide, staggered 1.2m oak boards in a repeating 2.4 x 2.4m tile
 let row=Math.floor(v*14),fy=v*14-row,shift=(row%4)*.25,xx=u*2+shift,fx=xx-Math.floor(xx),seedv=f[1]((Math.floor(xx)+.5)/2,(row+.5)/14)-.5;let grain2=f[2](u*.28,v*2)-.5,grain3=Math.sin(v*650+f1*3)*1.8;let side=Math.min(fy,1-fy),end=Math.min(fx,1-fx),j=clamp(1-Math.min(side/.022,end/.004),0,1);k=seedv*26+grain2*16+grain3+a*4-j*25;relief=128+grain2*5-j*10;rv=.62+seedv*.07+j*.07;rgb=[161,132,99];}
 else if(kind==='fabric'||kind==='rugweave'){let nThread=kind==='rugweave'?64:92,warp=Math.cos(u*Math.PI*2*nThread),weft=Math.cos(v*Math.PI*2*nThread);let twill=Math.sin((u+v)*Math.PI*2*nThread*.5);k=warp*3+weft*3+warp*weft*2+twill*2+grain*3+b*3;relief=128+warp*6+weft*6+warp*weft*4;rv=.96;if(kind==='rugweave'){k+=a*6+c*4;relief+=c*4;}}
 else if(kind==='worktop'){let vein=Math.exp(-Math.pow(Math.sin((u+v*.32)*Math.PI*6+f1*2.1)*9,2));k=a*5+c*7+d*4-vein*13;relief=128+c*1.5;rv=.42;}
 else if(kind==='art'){let h=.43+.13*Math.sin(u*8)+.07*Math.cos(u*19);rgb=v<h?[174,188,185]:v<h+.08?[108,126,121]:[136,120,92];k=a*12+b*5;relief=128+c*2;rv=.90;}
 for(let j=0;j<3;j++)im.data[off+j]=clamp(rgb[j]+k,0,255);im.data[off+3]=255;height[i]=relief;rough[i]=clamp(rv+c*.04+d*.035,.38,.99);
 }ctx.putImageData(im,0,0);
 const nc=document.createElement('canvas'),rc=document.createElement('canvas');nc.width=nc.height=rc.width=rc.height=n;const nx=nc.getContext('2d'),rx=rc.getContext('2d'),ni=nx.createImageData(n,n),ri=rx.createImageData(n,n);let at=(x,y)=>height[((y+n)%n)*n+(x+n)%n];for(let y=0;y<n;y++)for(let x=0;x<n;x++){let i=(y*n+x)*4,dx=(at(x-1,y)-at(x+1,y))*.018,dy=(at(x,y+1)-at(x,y-1))*.018,l=Math.hypot(dx,dy,1);ni.data[i]=127.5*(1+dx/l);ni.data[i+1]=127.5*(1+dy/l);ni.data[i+2]=127.5*(1+1/l);ni.data[i+3]=255;ri.data[i]=ri.data[i+1]=ri.data[i+2]=rough[y*n+x]*255;ri.data[i+3]=255;}nx.putImageData(ni,0,0);rx.putImageData(ri,0,0);
 pixelCache?.put(kind,seed,[im.data,ni.data,ri.data]);return mapsFromCanvases(T,[cv,nc,rc]);
}

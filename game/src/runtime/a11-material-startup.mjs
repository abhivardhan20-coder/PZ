import {acceptA11MaterialSource,A11_PIXEL_BYTES} from 'pz/a11-materials.mjs';
// One versioned 48 MiB maximum source cache, independent of the other map stores.
// A cache miss starts a dedicated worker; offline/full/unsupported paths use the
// original synchronous painter. No late result mutates any live material.
const seed=840111,version=()=>typeof import.meta.resolve==='function'?import.meta.resolve('pz/a11-materials.mjs'):null;
let db=null,write=null,stats={state:'disabled',source:'local',bytes:0,readMs:0,workerMs:0};
export const a11StartupStats=()=>({...stats});
async function readCache(timeoutMs){
 if(typeof indexedDB==='undefined')return null;let abandoned=false,timer;
 const read=new Promise(resolve=>{try{const q=indexedDB.open('pz-a11-source-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('pixels');q.onblocked=q.onerror=()=>{abandoned=true;resolve(null);};q.onsuccess=()=>{const d=q.result;if(abandoned){d.close();return;}try{const r=d.transaction('pixels','readonly').objectStore('pixels').get('current');r.onsuccess=()=>{if(abandoned){d.close();return;}resolve({db:d,row:r.result});};r.onerror=()=>{d.close();resolve(null);};}catch{d.close();resolve(null);}};}catch{resolve(null);}});
 const result=await Promise.race([read,new Promise(resolve=>{timer=setTimeout(()=>{abandoned=true;resolve(null);},timeoutMs);})]);clearTimeout(timer);return result;
}
export async function prepareA11MaterialSource({enabled=true,cacheEnabled=true,workerEnabled=true,timeoutMs=15000}={}){
 if(!enabled||!version()||A11_PIXEL_BYTES>48*1024*1024)return null;
 stats.state='reading';const start=performance.now(),stored=cacheEnabled?await readCache(900):null;stats.readMs=performance.now()-start;db=stored?.db??null;
 const cached=stored?.row?.version===version()?acceptA11MaterialSource(stored.row.source,seed):null;
 if(cached){stats={...stats,state:'hit',source:'indexeddb',bytes:A11_PIXEL_BYTES};return cached;}
 if(!workerEnabled||typeof Worker!=='function'||typeof OffscreenCanvas!=='function'){db?.close();db=null;stats.state='fallback';return null;}
 let w,timer;const at=performance.now();stats.state='worker';
 try{
  const value=await new Promise((resolve,reject)=>{w=new Worker(new URL(import.meta.resolve('pz/a11-material-worker.mjs'),document.baseURI),{type:'module'});w.onmessage=({data})=>data?.error?reject(Error(data.error)):resolve(data?.source);w.onerror=()=>reject(Error('A11 material worker error'));w.onmessageerror=()=>reject(Error('A11 material transfer error'));timer=setTimeout(()=>reject(Error('A11 material deadline')),timeoutMs);w.postMessage({kind:'a11-materials',seed,sourceURL:import.meta.resolve('pz/a11-materials.mjs'),threeURL:import.meta.resolve('three')});});
  if(!acceptA11MaterialSource(value,seed))throw Error('Invalid A11 source data');
  if(db)write={version:version(),source:value};stats={...stats,state:'ready',source:'worker',bytes:A11_PIXEL_BYTES};return value;
 }catch(e){db?.close();db=null;stats.state='fallback';stats.error=String(e);return null;}finally{clearTimeout(timer);w?.terminate();stats.workerMs=performance.now()-at;}
}
export async function flushA11MaterialSource(){
 const d=db,row=write;db=null;write=null;if(!d)return false;if(!row){d.close();return true;}
 stats.state='writing';let ok=false;try{ok=await new Promise(resolve=>{const tx=d.transaction('pixels','readwrite');tx.oncomplete=()=>resolve(true);tx.onabort=tx.onerror=()=>resolve(false);tx.objectStore('pixels').put(row,'current');});}catch{}d.close();stats.state=ok?'saved':'write-failed';return ok;
}

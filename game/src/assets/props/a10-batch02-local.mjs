import {v6Packs} from 'pz/a10-v6-catalog.mjs';
import {batch05Packs} from 'pz/a10-batch05-catalog.mjs';
// Local-only delivery fallback. Only exact SHA256-pinned source payloads are accepted.
const batch02Packs=Object.freeze([{"key":"a10-b02-25","bytes":1211511,"sha":"4ce7d416c322be327273231bd627ba530d6dba17f301c98886ea520d3e04e50e"},{"key":"a10-b02-29","bytes":12094824,"sha":"b2a618512c34a8c95bb2a20fe6248d1b6383727e8039c38f40dd599c7990b5f5"},{"key":"a10-b02-44","bytes":1854805,"sha":"288d0ad41f9058123df1bf95f6c0f5b6bc74204f0074f38914a6ed6968ead726"},{"key":"a10-b02-46","bytes":5453260,"sha":"5dbdec3cc2187a3c3424ec22f4d612806f79278b96cfe9860517a09bbe1d7656"},{"key":"a10-b02-73","bytes":7934612,"sha":"b0534fa7d8e7fa8c970864e7c6e89c2df0209a0dbfd58073ec63db0a97c50dad"},{"key":"a10-b02-74","bytes":745686,"sha":"c4fa881dbc6f46fe43a094304c2b754826d5cfb498acf9e20062a6ab95c10b85"}].map(Object.freeze));
export const PACKS=Object.freeze([...batch02Packs,...batch05Packs,...v6Packs]);
const prefix='game/assets/props/a10-b02/',dbName='ProjectZ-Batch02-exact-v1';
const hash=async b=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',b)),x=>x.toString(16).padStart(2,'0')).join('');
export async function verifyPayload(row,b){if(b.byteLength!==row.bytes||await hash(b)!==row.sha)throw Error('Integrity mismatch '+row.key);return b;}
async function inflateBounded(bytes,expected){
 const r=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader(),out=new Uint8Array(expected);let n=0;
 try{for(;;){const {value,done}=await r.read();if(done)break;if(n+value.length>expected)throw Error('ZIP entry exceeds pinned size');out.set(value,n);n+=value.length;}}finally{await r.cancel().catch(()=>{});}
 if(n!==expected)throw Error('ZIP entry length mismatch');return out;
}
export async function unpackBundle(input,rows=batch02Packs){
 const b=input instanceof Uint8Array?input:new Uint8Array(input);if(b.length<22||b.length>40*1024*1024)throw Error('Unsupported bundle size');
 const v=new DataView(b.buffer,b.byteOffset,b.byteLength),u16=p=>v.getUint16(p,true),u32=p=>v.getUint32(p,true),txt=new TextDecoder('utf-8',{fatal:true});let end=-1;
 for(let p=b.length-22;p>=Math.max(0,b.length-65557);p--)if(u32(p)===0x06054b50&&p+22+u16(p+20)===b.length){end=p;break;}
 if(end<0||u16(end+4)||u16(end+6)||u16(end+8)!==u16(end+10))throw Error('Unsupported multi-disk or invalid ZIP');
 const count=u16(end+10),central=u32(end+16),length=u32(end+12);if(count>256||central+length!==end)throw Error('Invalid central directory');
 const wanted=new Map(rows.map(r=>[r.path??prefix+r.key+'.gz',r])),found=new Map();let p=central;
 for(let i=0;i<count;i++){if(p+46>end||u32(p)!==0x02014b50)throw Error('Invalid ZIP directory entry');const flags=u16(p+8),method=u16(p+10),compressed=u32(p+20),plain=u32(p+24),nl=u16(p+28),el=u16(p+30),cl=u16(p+32),offset=u32(p+42),next=p+46+nl+el+cl;if(next>end)throw Error('Truncated ZIP directory');const name=txt.decode(b.subarray(p+46,p+46+nl));p=next;const row=wanted.get(name);if(!row)continue;
 if(found.has(row.key)||flags&1||![0,8].includes(method)||plain!==row.bytes||compressed>row.bytes+65536||offset+30>central||u32(offset)!==0x04034b50)throw Error('Invalid selected entry '+name);
 const ln=u16(offset+26),le=u16(offset+28),start=offset+30+ln+le;if(start+compressed>central||u16(offset+8)!==method||txt.decode(b.subarray(offset+30,offset+30+ln))!==name)throw Error('ZIP local header mismatch');
 const raw=method===0?b.slice(start,start+compressed):await inflateBounded(b.subarray(start,start+compressed),row.bytes);await verifyPayload(row,raw);found.set(row.key,raw);
 }
 if(p!==end||found.size!==rows.length)throw Error('Bundle must contain all exact payloads for its batch');return found;
}
function openDB(){return new Promise((resolve,reject)=>{if(!globalThis.indexedDB){reject(Error('Browser storage unavailable'));return;}const r=indexedDB.open(dbName,1);r.onupgradeneeded=()=>r.result.createObjectStore('payloads');r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);r.onblocked=()=>reject(Error('Browser storage blocked'));});}
async function dbRequest(mode,fn){const db=await openDB();try{return await new Promise((resolve,reject)=>{const tx=db.transaction('payloads',mode),s=tx.objectStore('payloads');let value;tx.oncomplete=()=>resolve(value);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error??Error('Storage transaction aborted'));try{const r=fn(s);if(r)r.onsuccess=()=>value=r.result;}catch(e){tx.abort();reject(e);}});}finally{db.close();}}
export async function storedKeys(){try{return new Set(await dbRequest('readonly',s=>s.getAllKeys()));}catch{return new Set();}}
export async function readStored(key){const row=PACKS.find(r=>r.key===key);if(!row)throw Error('Unknown payload');const b=await dbRequest('readonly',s=>s.get(key));if(!b)throw Error('Missing local payload '+key);return verifyPayload(row,new Uint8Array(b));}
export async function installBundle(file){if(file.size>40*1024*1024)throw Error('Bundle exceeds limit');const bytes=await file.arrayBuffer();let rows,errors=[];for(const set of [v6Packs,batch02Packs,batch05Packs]){try{rows=await unpackBundle(bytes,set);break;}catch(e){errors.push(String(e));}}if(!rows)throw Error('No verified bundle matched: '+errors.join('; '));await dbRequest('readwrite',s=>{for(const [key,b] of rows)s.put(b,key);});return rows.size;}
export async function clearBundle(){await dbRequest('readwrite',s=>s.clear());}
export function bindBundleUI(){const el=document.getElementById('batch02File'),msg=document.getElementById('batch02ImportStatus'),clear=document.getElementById('batch02Clear');if(!el||!msg)return;storedKeys().then(s=>{msg.textContent=s.size+' / 36 supported local payloads installed; V6 '+v6Packs.filter(p=>s.has(p.key)).length+'/18. Files stay in this browser.';});el.onchange=async()=>{const file=el.files?.[0];if(!file)return;el.disabled=true;try{msg.textContent='Verifying exact source payloads…';const n=await installBundle(file);msg.textContent=n+' verified. Reloading game…';location.reload();}catch(e){msg.textContent=String(e);el.disabled=false;el.value='';}};if(clear)clear.onclick=async()=>{try{await clearBundle();location.reload();}catch(e){msg.textContent=String(e);}};}

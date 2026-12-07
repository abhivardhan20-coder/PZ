// Generic reference-counted cache for immutable shared render resources.
// Existing owners retain the same release semantics: immediate last-reference
// disposal, never evict a live lease. Capacity is a fail-closed invariant.
export function createResourceOwner({limit=256}={}){
 if(!Number.isInteger(limit)||limit<1)throw Error('Invalid resource limit');
 const entries=new Map();let hits=0,misses=0,releases=0,bytes=0,peak=0;
 function acquire(key,factory){if(typeof key!=='string'||!key)throw Error('Invalid resource key');let e=entries.get(key);
  if(e){hits++;}else{if(entries.size>=limit)throw Error('Resource capacity exhausted');const r=factory();if(!r||!Number.isFinite(r.bytes)||r.bytes<0||typeof r.dispose!=='function')throw Error('Invalid resource factory result');e={...r,refs:0};entries.set(key,e);misses++;bytes+=e.bytes;peak=Math.max(peak,bytes);}
  e.refs++;let closed=false;return {value:e.value,release(){if(closed)return;closed=true;releases++;if(--e.refs===0){entries.delete(key);bytes-=e.bytes;e.dispose();}}};
 }
 return {acquire,stats:()=>({entries:entries.size,refs:[...entries.values()].reduce((n,e)=>n+e.refs,0),hits,misses,releases,estimatedBytes:bytes,peakEstimatedBytes:peak,capacity:limit})};
}

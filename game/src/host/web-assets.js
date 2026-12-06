// Web-only transport. Offline readers remain independent of fetch.
(()=>{
 const index=globalThis.__pzAssetIndex,pending=new Map();
 globalThis.__pzReadAsset=function(id){
  if(!Object.hasOwn(index,id))return Promise.reject(new Error('Unknown Project Z asset '+id));
  if(pending.has(id))return pending.get(id);
  const entry=index[id];
  const job=(async()=>{
   const response=await fetch(entry.url,{cache:'default',credentials:'same-origin'});
   if(!response.ok)throw Error('Asset '+id+' HTTP '+response.status);
   const bytes=new Uint8Array(await response.arrayBuffer());
   if(bytes.byteLength!==entry.bytes)throw Error('Asset '+id+' size mismatch: '+bytes.byteLength+' != '+entry.bytes);
   return bytes;
  })();
  pending.set(id,job);
  const clear=()=>{if(pending.get(id)===job)pending.delete(id);};
  job.then(clear,clear);
  return job;
 };
})();

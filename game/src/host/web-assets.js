// Web-only transport. Offline readers remain independent of fetch.
(()=>{
 const index=globalThis.__pzAssetIndex,pending=new Map(),prefetched=new Map();
 const limit=16*1024*1024;let retained=0;const prefetchStats={started:0,hits:0,bytes:0,failures:0,peakBytes:0};
 function fetchAsset(id){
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
 }
 function forget(id,job){if(prefetched.get(id)!==job)return;prefetched.delete(id);retained-=index[id].bytes;}
 globalThis.__pzReadAsset=function(id){const job=prefetched.get(id);if(job){forget(id,job);prefetchStats.hits++;return job;}return fetchAsset(id);};
 // One-shot compressed buffers only; no duplicate retained GPU/decoded assets.
 globalThis.__pzPrefetchAsset=function(id){if(!Object.hasOwn(index,id)||prefetched.has(id)||pending.has(id)||retained+index[id].bytes>limit)return false;const job=fetchAsset(id);prefetched.set(id,job);retained+=index[id].bytes;prefetchStats.started++;prefetchStats.bytes+=index[id].bytes;prefetchStats.peakBytes=Math.max(prefetchStats.peakBytes,retained);job.catch(()=>{prefetchStats.failures++;forget(id,job);});return true;};
 globalThis.__pzClearPrefetch=()=>{prefetched.clear();retained=0;};
 globalThis.__pzPrefetchStats=()=>({...prefetchStats,retainedBytes:retained});
})();

// One bounded decode worker. Copy source before transferring so fallback remains valid.
(()=>{
 let worker=null,active=null,queue=[],serial=0,disabled=false;
 const stats={completed:0,fallbacks:0,failed:0,queued:0};
 function stop(reason){disabled=true;worker?.terminate();worker=null;const jobs=active?[active,...queue]:queue;active=null;queue=[];for(const j of jobs){clearTimeout(j.timer);j.reject(Error(reason));}stats.queued=0;}
 function pump(){
  if(active||!queue.length||disabled)return;
  const j=active=queue.shift();stats.queued=queue.length;
  try{
   if(!worker){worker=new Worker(new URL(globalThis.__pzAssetWorker,document.baseURI),{type:'module'});worker.onmessage=({data:m})=>{if(!active||m.id!==active.id)return;const a=active;active=null;clearTimeout(a.timer);if(m.error){stats.failed++;a.reject(Error(m.error));}else{stats.completed++;a.resolve(m.result);}pump();};worker.onerror=()=>stop('Asset worker failed');worker.onmessageerror=()=>stop('Asset worker message failed');}
   const copy=new Uint8Array(j.bytes instanceof ArrayBuffer?new Uint8Array(j.bytes):j.bytes).buffer;
   j.timer=setTimeout(()=>stop('Asset worker timed out'),30000);
   worker.postMessage({...j.params,id:j.id,bytes:copy},[copy]);
  }catch(e){stop(String(e));}
 }
 function submit(bytes,params){if(disabled||typeof Worker!=='function'||!globalThis.__pzAssetWorker||queue.length>=8)return Promise.reject(Error('Worker unavailable or saturated'));return new Promise((resolve,reject)=>{queue.push({id:++serial,bytes,params,resolve,reject});stats.queued=queue.length;pump();});}
 globalThis.__pzInflate=async bytes=>{try{return await submit(bytes,{kind:'gzip'});}catch{stats.fallbacks++;return new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}};
 globalThis.__pzMeshoptDecode=async (decoder,count,size,source,mode,filter)=>{
  // Tiny streams are cheaper to decode locally, and the same decoder is the fallback.
  if(count*size<65536)return decoder.decodeGltfBufferAsync(count,size,source,mode,filter);
  try{const b=await submit(source,{kind:'meshopt',decoder:new URL(globalThis.__pzMeshoptURL,document.baseURI).href,count,size,mode,filter});if(b.byteLength!==count*size)throw Error('Decoded byte count mismatch');return new Uint8Array(b);}catch{stats.fallbacks++;return decoder.decodeGltfBufferAsync(count,size,source,mode,filter);}
 };
 globalThis.__pzSpatialPlan=(bytes,spec,moduleURL)=>submit(bytes,{kind:'spatial-plan',spec,moduleURL});
 globalThis.__pzEnvelopeTile=(spec,moduleURL)=>submit(new ArrayBuffer(0),{kind:'envelope-tile',spec,moduleURL});
 globalThis.__pzCoreTerrainTile=(spec,moduleURL)=>submit(new ArrayBuffer(0),{kind:'core-terrain-render',spec,moduleURL});
 globalThis.__pzApartmentBatch=(spec,moduleURL,threeURL,spatialURL)=>submit(new ArrayBuffer(0),{kind:'apartment-render',spec,moduleURL,threeURL,spatialURL});
 globalThis.__pzA10Batch=(spec,moduleURL,threeURL,spatialURL,primitiveURL)=>submit(new ArrayBuffer(0),{kind:'a10-static-render',spec,moduleURL,threeURL,spatialURL,primitiveURL});
 globalThis.__pzRetailBatch=(spec,moduleURL,threeURL,spatialURL,primitiveURL,a10URL)=>submit(new ArrayBuffer(0),{kind:'retail-render',spec,moduleURL,threeURL,spatialURL,primitiveURL,a10URL});
 globalThis.__pzWorkerStats=()=>({...stats,active:!!active,disabled});
 globalThis.__pzStopAssetWorker=()=>stop('Asset worker closed');
})();


// One bounded procedural source worker, separate from the latency-sensitive decode queue.
(()=>{
 let job=null,closed=false;
 function cancel(reason='Backdrop worker closed'){closed=true;job?.finish(Error(reason));}
 globalThis.__pzStopBackdropWorker=cancel;
 globalThis.__pzPrepareBackdrop=(spec,samples,seed,moduleURL)=>{
  if(closed||job||typeof Worker!=='function'||!globalThis.__pzAssetWorker)return Promise.reject(Error('Backdrop worker unavailable'));
  return new Promise((resolve,reject)=>{
   let worker,timer,done=false;
   const finish=(err,result)=>{if(done)return;done=true;clearTimeout(timer);worker?.terminate();job=null;err?reject(err):resolve(result);};
   job={finish};
   try{worker=new Worker(new URL(globalThis.__pzAssetWorker,document.baseURI),{type:'module'});
    worker.onmessage=({data:m})=>{if(m.id!==1)return;m.error?finish(Error(m.error)):finish(null,m.result);};
    worker.onerror=()=>finish(Error('Backdrop source worker failed'));
    worker.onmessageerror=()=>finish(Error('Backdrop source worker message failed'));
    timer=setTimeout(()=>finish(Error('Backdrop source worker timed out')),30000);
    worker.postMessage({kind:'backdrop-source',id:1,spec,samples,seed,moduleURL});
   }catch(e){finish(e);}
  });
 };
 globalThis.addEventListener?.('pagehide',e=>{if(!e.persisted)cancel();});
})();

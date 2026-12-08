// Worker receives only transferable binary copies, never scene or save state.
let decoder;
self.onmessage=async ({data:m})=>{
 try{
  let result;
  if(m.kind==='gzip')result=await new Response(new Blob([m.bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  else if(m.kind==='meshopt'){
   decoder??=import(m.decoder).then(x=>x.MeshoptDecoder);
   const d=await decoder;await d.ready;
   const out=await d.decodeGltfBufferAsync(m.count,m.size,new Uint8Array(m.bytes),m.mode,m.filter);
   result=out.buffer.slice(out.byteOffset,out.byteOffset+out.byteLength);
  }else if(m.kind==='spatial-plan'){
   const mod=await import(m.moduleURL);result=mod.buildPackedSpatialPlan(m.bytes,m.spec);
   self.postMessage({id:m.id,result},result.flatMap(([,rows])=>rows.map(([,a])=>a.buffer)));return;
  }else if(m.kind==='envelope-tile'){
   const mod=await import(m.moduleURL);result=mod.buildEnvelopeWorkerTile(m.spec);
   self.postMessage({id:m.id,result},['positions','normals','uv','colors','indices'].map(k=>result[k].buffer));return;
  }else if(m.kind==='backdrop-source'){
   if(![100,250].includes(m.spec?.blockSize)||!Number.isInteger(m.seed)||!Array.isArray(m.samples)||m.samples.length>10000||m.samples.some(r=>!Array.isArray(r)||r.length!==2||!r.every(Number.isFinite)))throw Error('Invalid backdrop source job');
   await import(m.moduleURL);const table=new Map(m.samples),edgeHeight=x=>{if(!table.has(x))throw Error('Uncaptured backdrop edge sample '+x);return table.get(x);};
   const raw=globalThis.HZBackdrop.build({...m.spec,edgeHeight},m.seed);
   const layers=raw.layers.map(l=>({...l,p:Float64Array.from(l.p),norm:Float64Array.from(l.norm),co:Float64Array.from(l.co),idx:(l.p.length/3<=65536?Uint16Array:Uint32Array).from(l.idx)}));
   result={size:raw.size,seed:raw.seed,edge:raw.edge,cx:raw.cx,layers,city:raw.city,trees:raw.trees,sockets:raw.sockets,stats:raw.stats};
   self.postMessage({id:m.id,result},layers.flatMap(l=>[l.p.buffer,l.norm.buffer,l.co.buffer,l.idx.buffer]));return;
  }else if(m.kind==='road-source'){
   if(!Array.isArray(m.modules)||m.modules.length!==6||!Number.isInteger(m.seed)||![m.textureSize,m.maskSize].every(n=>Number.isInteger(n)&&n>0)||3*m.textureSize**2*4+m.maskSize**2*4>32*1024*1024)throw Error('Invalid road source job');
   for(const url of m.modules)await import(url);
   const R=globalThis.HZ100A03;result={raw:R.maps(m.seed,m.textureSize),atlas:R.atlas(m.seed,m.maskSize)};
   self.postMessage({id:m.id,result},[result.raw.base.buffer,result.raw.normal.buffer,result.raw.rough.buffer,result.atlas.data.buffer]);return;
  }else if(m.kind==='core-terrain-source'){
   // Import classic global-registering modules in the exact host order.
   if(!Array.isArray(m.modules)||m.modules.length!==5||!Number.isInteger(m.seed))throw Error('Invalid terrain source job');
   for(const url of m.modules)await import(url);
   result=globalThis.HZ100A01.build(m.seed);
   self.postMessage({id:m.id,result},result.flatMap(t=>['positions','normals','uv','colors','indices'].map(k=>t[k].buffer)));return;
  }else if(m.kind==='core-terrain-render'){
   const mod=await import(m.moduleURL);result=mod.createRenderTile(m.spec);
   self.postMessage({id:m.id,result},['positions','normals','uv','colors','indices'].map(k=>result[k].buffer));return;
  }else if(m.kind==='apartment-render'){
   const [T,mod,spatial]=await Promise.all([import(m.threeURL),import(m.moduleURL),import(m.spatialURL)]);result=mod.packApartmentBatch(T,spatial.compactStaticGeometry,m.spec);
   self.postMessage({id:m.id,result},[...result.attributes.map(a=>a.array.buffer),...(result.index?[result.index.buffer]:[])]);return;
  }else if(m.kind==='a10-static-render'){
   const [T,mod,spatial,primitive]=await Promise.all([import(m.threeURL),import(m.moduleURL),import(m.spatialURL),import(m.primitiveURL)]);result=mod.packA10Static(T,primitive.createInteriorPrimitive,spatial.compactStaticGeometry,m.spec);
   self.postMessage({id:m.id,result},[...result.attributes.map(a=>a.array.buffer),...(result.index?[result.index.buffer]:[])]);return;
  }else if(m.kind==='retail-render'){
   const [T,mod,spatial,primitive,a10]=await Promise.all([import(m.threeURL),import(m.moduleURL),import(m.spatialURL),import(m.primitiveURL),import(m.a10URL)]);result=mod.packRetail(T,primitive.beveledBox,a10.mergeA10Static,spatial.compactStaticGeometry,m.spec);
   self.postMessage({id:m.id,result},[...result.attributes.map(a=>a.array.buffer),...(result.index?[result.index.buffer]:[])]);return;
  }else throw Error('Unknown asset operation');
  self.postMessage({id:m.id,result},[result]);
 }catch(e){self.postMessage({id:m.id,error:String(e?.message??e)});}
};

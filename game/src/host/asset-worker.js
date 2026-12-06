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
  }else throw Error('Unknown asset operation');
  self.postMessage({id:m.id,result},[result]);
 }catch(e){self.postMessage({id:m.id,error:String(e?.message??e)});}
};

const test=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),zlib=require('node:zlib');
const source=fs.readFileSync('game/src/host/web-assets.js','utf8'),workerSource=fs.readFileSync('game/src/host/asset-worker.js','utf8');
test('worker gzip handler returns exact payload',async()=>{let answer;const self={postMessage(m){answer=m;}};vm.runInNewContext(workerSource,{self,Response,Blob,DecompressionStream});const data=Buffer.from('Project Z worker binary fixture'.repeat(1000));const gz=zlib.gzipSync(data);await self.onmessage({data:{id:1,kind:'gzip',bytes:gz}});assert.deepEqual(Buffer.from(answer.result),data);});
test('worker transport fallback handles constructor failure and preserves input',async()=>{const ctx=vm.createContext({__pzAssetIndex:{},__pzAssetWorker:'./worker.js',Worker:class{constructor(){throw Error('blocked');}},document:{baseURI:'https://example.com/'},URL,Response,Blob,DecompressionStream,Uint8Array,setTimeout,clearTimeout});vm.runInContext(source,ctx);const data=Buffer.from('fallback'.repeat(500));const gz=new Uint8Array(zlib.gzipSync(data));assert.deepEqual(Buffer.from(await ctx.__pzInflate(gz)),data);assert.equal(ctx.__pzWorkerStats().fallbacks,1);assert.equal(ctx.__pzWorkerStats().disabled,true);});

test('real asset meshopt decode matches worker result',async()=>{
 const {Worker}=require('node:worker_threads'),{pathToFileURL}=require('node:url'),path=require('node:path');
 const manifest=JSON.parse(fs.readFileSync('game/manifest.json','utf8'));let sample;
 for(const [id,row] of Object.entries(manifest.assets)){if(!id.startsWith('hvr-')||!id.endsWith('-mesh'))continue;let b=fs.readFileSync(path.join('game',row.path));if(b[0]===31&&b[1]===139)b=zlib.gunzipSync(b);if(b.toString('ascii',0,4)!=='glTF')continue;
 const n=b.readUInt32LE(12),j=JSON.parse(b.toString('utf8',20,20+n)),base=20+n+8;
 for(const v of j.bufferViews??[]){const e=v.extensions?.EXT_meshopt_compression;if(!e||e.buffer!==0||e.count*e.byteStride<65536)continue;sample={count:e.count,size:e.byteStride,mode:e.mode,filter:e.filter,bytes:new Uint8Array(b.subarray(base+(e.byteOffset??0),base+(e.byteOffset??0)+e.byteLength))};break;}if(sample)break;
 }
 assert.ok(sample,'Expected meshopt stream from repository GLB');
 const decoder=pathToFileURL(path.resolve('game/src/vendor/meshopt.mjs')).href,d=(await import(decoder)).MeshoptDecoder;const old=await d.decodeGltfBufferAsync(sample.count,sample.size,sample.bytes,sample.mode,sample.filter);
 const worker=new Worker("const {parentPort}=require('node:worker_threads');global.self={postMessage:(...args)=>parentPort.postMessage(...args)};"+workerSource+";parentPort.on('message',data=>self.onmessage({data}));",{eval:true});
 try{const msg=await new Promise((resolve,reject)=>{worker.once('message',resolve);worker.once('error',reject);worker.postMessage({...sample,bytes:sample.bytes.buffer,decoder,id:1,kind:'meshopt'},[sample.bytes.buffer]);});assert.ok(!msg.error,msg.error);assert.deepEqual(new Uint8Array(msg.result),old);console.log('Verified real meshopt stream bytes:',old.byteLength);}finally{await worker.terminate();}
});

test('existing worker executes the shared packed spatial generation kernel',async()=>{
 const {Worker}=require('node:worker_threads'),{pathToFileURL}=require('node:url'),path=require('node:path');
 const moduleURL=pathToFileURL(path.resolve('game/src/runtime/render-spatial.mjs')).href;
 const {buildPackedSpatialPlan}=await import(moduleURL),spec={pointCount:6,indexCount:6,cell:2,ranges:[{start:0,count:6,materialIndex:0}]};
 const bytes=new ArrayBuffer(6*24+6*4);new Float64Array(bytes,0,18).set([0,0,0,1,0,0,0,0,1,8,0,0,9,0,0,8,0,1]);new Uint32Array(bytes,6*24,6).set([0,1,2,3,4,5]);const expected=buildPackedSpatialPlan(bytes,spec);
 const worker=new Worker("const {parentPort}=require('node:worker_threads');global.self={postMessage:(...args)=>parentPort.postMessage(...args)};"+workerSource+";parentPort.on('message',data=>self.onmessage({data}));",{eval:true});
 try{const msg=await new Promise((resolve,reject)=>{worker.once('message',resolve);worker.once('error',reject);worker.postMessage({id:1,kind:'spatial-plan',moduleURL,spec,bytes},[bytes]);});assert.ok(!msg.error,msg.error);assert.deepEqual(msg.result,expected);assert.equal(expected.length,2);}finally{await worker.terminate();}
});

test('real worker regenerates an envelope tile with transferable arrays',async()=>{const {Worker}=require('node:worker_threads'),{pathToFileURL}=require('node:url'),path=require('node:path');const moduleURL=pathToFileURL(path.resolve('game/src/runtime/terrain-extension-core.mjs')).href;const {buildEnvelopeWorkerTile}=await import(moduleURL);const edgeRows=Object.fromEntries(['W','E','S','N'].map(k=>[k,[[0,[0,0,1,0,1]],[100,[3,0,1,0,1]]]]));const spec={edgeRows,seed:840250,i:0,j:1},expected=buildEnvelopeWorkerTile(spec);const worker=new Worker("const {parentPort}=require('node:worker_threads');global.self={postMessage:(...args)=>parentPort.postMessage(...args)};"+workerSource+";parentPort.on('message',data=>self.onmessage({data}));",{eval:true});try{const m=await new Promise((resolve,reject)=>{worker.once('message',resolve);worker.once('error',reject);worker.postMessage({id:1,kind:'envelope-tile',moduleURL,spec});});assert.ok(!m.error,m.error);assert.deepEqual(m.result,expected);}finally{await worker.terminate();}});

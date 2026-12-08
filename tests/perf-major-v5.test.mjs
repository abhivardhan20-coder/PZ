import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {createScopedBVH,createVisualChunkStream,fullyBehindWall,createGPUResidency} from 'pz/render-spatial.mjs';
import {createRequire} from 'node:module';import {pathToFileURL} from 'node:url';import path from 'node:path';import fs from 'node:fs';
test('wall proof rejects edges, openings and same-side targets',()=>{const b=new T.Box3(new T.Vector3(3,1,-.3),new T.Vector3(4,2,.3));assert.equal(fullyBehindWall([0,1.5,0],b,[0,2,-2,2,0,3]),true);assert.equal(fullyBehindWall([0,1.5,0],b,[0,2,-.1,.1,0,3]),false);assert.equal(fullyBehindWall([5,1.5,0],b,[0,2,-2,2,0,3]),false);});
test('static chunk unload and immediate frustum reattachment',()=>{const parent=new T.Group(),n=new T.Mesh(new T.BoxGeometry(4,4,4),new T.MeshBasicMaterial());n.position.z=300;n.geometry.computeBoundingSphere();parent.add(n);const stream=createVisualChunkStream(T,[{o:parent,nodes:[n]}]);const cam=new T.PerspectiveCamera(60,1,.1,1000);cam.lookAt(0,0,-1);stream.update(cam);assert.equal(n.parent,null);cam.lookAt(0,0,1);stream.update(cam);assert.equal(n.parent,parent);stream.dispose();});
test('GPU eviction preserves CPU arrays and shared hot resources',()=>{const scene=new T.Scene(),g=new T.BoxGeometry(1,1,1);g.computeBoundingSphere();const m=new T.MeshBasicMaterial(),a=new T.Mesh(g,m),b=new T.Mesh(g,m);a.position.z=100;b.position.z=-5;scene.add(a,b);scene.updateMatrixWorld(true);const camera=new T.PerspectiveCamera(60,1,.1,1000),cache=createGPUResidency(T,scene,{interval:0,delay:10,distance:10});let evicted=0;g.addEventListener('dispose',()=>evicted++);cache.update(camera,0);cache.update(camera,20);assert.equal(evicted,0);b.position.z=120;scene.updateMatrixWorld(true);cache.update(camera,30);cache.update(camera,50);assert.equal(evicted,1);assert.ok(g.attributes.position.array.length);camera.lookAt(0,0,1);cache.update(camera,60);assert.equal(cache.stats.reused,1);});
test('scoped BVH preserves hit distance and triangle indices when dependency available',async t=>{const req=createRequire(path.resolve('tools/perf-deps/package.json'));let file;try{file=req.resolve('three-mesh-bvh/package.json');}catch{try{file=path.join(path.dirname(req.resolve('three-mesh-bvh')),'../package.json');if(!fs.existsSync(file))throw Error();}catch{return t.skip('optional BVH package unavailable');}}const api=await import(pathToFileURL(path.join(path.dirname(file),'build/index.module.js')).href);const root=new T.Group(),g=new T.SphereGeometry(1,64,32),o=new T.Mesh(g,new T.MeshBasicMaterial());root.add(o);root.updateMatrixWorld(true);const index=g.index.array.slice(),rays=Array.from({length:40},(_,i)=>new T.Raycaster(new T.Vector3(3*Math.cos(i),.17,3*Math.sin(i)),new T.Vector3(-Math.cos(i),0,-Math.sin(i))));const old=rays.map(r=>r.intersectObject(o)[0]);const bvh=createScopedBVH(root,api);for(let i=0;i<rays.length;i++){const x=rays[i].intersectObject(o)[0];assert.equal(x.faceIndex,old[i].faceIndex);assert.ok(Math.abs(x.distance-old[i].distance)<1e-6);}assert.deepEqual(g.index.array,index);assert.equal(bvh.stats.built,1);bvh.dispose();});

import {createAsset as createStreet} from 'pz/a20-streets.mjs';
import {createHVRDistanceLOD} from 'hvr/runtime';
test('street proximity pilot retains authoritative colliders and swaps only successful visuals',async()=>{
 const services={THREE:T,terrain:{sampleGround:()=>0},grid:{live:()=>true,serialize:()=>({})}};
 let ready=false,loads=0;const fake={libs:new Map(),isDeferred:n=>n===14&&!ready,loadFamily:async()=>{loads++;ready=true;return {};},best:(n)=>n===14&&ready?new T.Group():null};
 const baseline=createStreet({textures:false},840120,services),a=createStreet({textures:false,hvr:fake},840120,services);const cam={position:new T.Vector3(0,2,0)};
 try{assert.equal(a.streamStats.slots,2);assert.deepEqual(a.colliderDescriptors,baseline.colliderDescriptors);assert.equal(a.streamVisuals(cam),null);assert.equal(loads,0);cam.position.set(86,2,-87);const p=a.streamVisuals(cam);assert.ok(p);assert.equal(a.streamVisuals(cam),null);assert.equal(await p,true);assert.equal(loads,1);assert.equal(a.streamStats.loaded,2);assert.equal(a.group.children.some(o=>o.name.startsWith('VIS_STREAM_FALLBACK_')),false);assert.deepEqual(a.colliderDescriptors,baseline.colliderDescriptors);}finally{a.dispose();baseline.dispose();}
});
test('three-tier prop LOD obeys quality and hysteresis and restores original',()=>{
 const template=(seg)=>{const o=new T.Group();o.add(new T.Mesh(new T.SphereGeometry(1,seg,seg),new T.MeshBasicMaterial()));return o;};
 const root=new T.Group(),base=template(16);root.add(base);const low=template(8),hi=template(32);
 const row={id:'A10:test',family:1,part:'fixture',object:root,center:new T.Vector3(),size:new T.Vector3(2,2,2)};
 const lod=createHVRDistanceLOD(T,{template:(n,k,l)=>l===0?hi:low},[row]);
 try{assert.equal(lod.stats.eligible,1);assert.equal(lod.stats.nearEligible,1);const cam=new T.PerspectiveCamera(62,1,.1,1000);cam.position.set(0,0,3);
 lod.update(cam,1080,0,true,'high');assert.equal(lod.stats.nearActive,1);assert.equal(base.visible,false);
 lod.update(cam,1080,1,true,'medium');assert.equal(base.visible,true);
 cam.position.z=100;lod.update(cam,1080,2,true,'medium');assert.equal(lod.stats.farActive,1);assert.equal(base.visible,false);
 }finally{lod.dispose();assert.equal(base.visible,true);}
});

import {batchHVRWorld} from 'hvr/runtime';
test('LOD-aware instancing preserves independent active tiers, exact matrices, bounded uploads and fallback',()=>{const parent=new T.Group(),g0=new T.BoxGeometry(1,1,1),g1=new T.BoxGeometry(1,1,1,2,2,2),mat=new T.MeshBasicMaterial(),rows=[];for(let i=0;i<3;i++){const root=new T.Group(),base=new T.Group(),low=new T.Group();root.position.x=i*.6;root.userData.hvrDistanceLOD=true;root.add(base,low);low.visible=false;for(const [p,g] of [[base,g0],[low,g1]]){const o=new T.Mesh(g,mat);o.updateMatrix();o.matrixAutoUpdate=false;p.add(o);}parent.add(root);rows.push({id:'A10:seat'+i,object:root,base,low});}const batches=batchHVRWorld(T,rows,{includeLOD:true});try{assert.equal(batches.stats.dynamicBatches,2);assert.equal(batches.stats.dynamicSaved,2);assert.ok(batches.batches.every(b=>b.userData.pzDynamicInstanceSet));const near=batches.batches.find(b=>b.geometry===g0),far=batches.batches.find(b=>b.geometry===g1),v=new T.Matrix4();assert.equal(near.count,3);assert.equal(far.count,0);assert.equal(far.visible,false);const uploads=batches.stats.dynamicUploads;assert.equal(batches.updateDynamic(),false);assert.equal(batches.stats.dynamicUploads,uploads);rows[1].base.visible=false;rows[1].low.visible=true;assert.equal(batches.updateDynamic(),true);assert.equal(near.count,2);assert.equal(far.count,1);assert.equal(batches.stats.dynamicSaved,1);far.getMatrixAt(0,v);assert.ok(Math.abs(v.elements[12]-.6)<1e-6);assert.ok(far.boundingBox.max.x>=1.69);assert.equal(rows[1].low.children[0].layers.mask>>>0,0x80000000);rows[0].base.children[0].geometry=g1;assert.equal(batches.updateDynamic(),true);assert.equal(near.visible,false);assert.equal(rows[0].base.children[0].layers.mask,1);assert.equal(batches.stats.dynamicFallbacks,1);}finally{batches.dispose();assert.ok(rows.every(r=>[r.base,r.low].every(o=>o.children[0].layers.mask===1)));g0.dispose();g1.dispose();mat.dispose();}});

import {resolveHVRTexture} from 'hvr/runtime';
test('compressed atlas selection avoids fetching original PNG and retains exact fallback',async()=>{let reads=0,decodes=0,attempts=0;const read=async()=>{reads++;return new Uint8Array([1,2,3]);},decode=async b=>{decodes++;assert.deepEqual([...b],[1,2,3]);return 'png';},compressed=async id=>{attempts++;assert.equal(id,'hvr-08-atlas');return 'ktx';};assert.equal(await resolveHVRTexture('hvr-08-atlas',read,decode,compressed),'ktx');assert.equal(reads,0);assert.equal(decodes,0);assert.equal(attempts,1);assert.equal(await resolveHVRTexture('hvr-08-atlas',read,decode,async()=>null),'png');assert.equal(reads,1);assert.equal(decodes,1);assert.equal(await resolveHVRTexture(null,read,decode,compressed),'png');assert.equal(reads,2);assert.equal(attempts,1);});
test('all standalone HVR color atlas encodings are published when optional encoder succeeds, data map remains exact',t=>{const b=JSON.parse(fs.readFileSync('dist/pz-build.json','utf8'));if(b.perfExtras?.error)return t.skip('optional encoder dependency unavailable');assert.deepEqual(b.perfExtras.atlases.map(a=>a.id).sort(),['hvr-06-atlas','hvr-07-atlas','hvr-08-atlas']);assert.deepEqual(b.perfExtras.exactDataMaps,['hvr-08-pbr']);for(const a of b.perfExtras.atlases){assert.ok(a.width>0&&a.height>0&&a.bytes>0);}});

import {packGLB,readGLB,colorImageCandidates,compressGLBColors} from '../tools/glb-texture-variants.mjs';
test('embedded GLB color-only variant preserves geometry and data-map buffer offsets and original source',async()=>{const j={asset:{version:'2.0'},buffers:[{byteLength:48}],bufferViews:[{buffer:0,byteOffset:0,byteLength:16},{buffer:0,byteOffset:16,byteLength:16},{buffer:0,byteOffset:32,byteLength:16}],accessors:[{bufferView:0}],images:[{bufferView:1,mimeType:'image/png'},{bufferView:2,mimeType:'image/png'}],textures:[{source:0},{source:1}],materials:[{pbrMetallicRoughness:{baseColorTexture:{index:0},metallicRoughnessTexture:{index:1}}}]},bin=Buffer.alloc(48,53),raw=packGLB(j,bin),before=Buffer.from(raw),parsed=readGLB(raw);assert.equal(colorImageCandidates(parsed.json,parsed.bin).length,1);const ktx=Buffer.alloc(80);Buffer.from([0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a]).copy(ktx);ktx.writeUInt32LE(4,20);ktx.writeUInt32LE(4,24);const v=await compressGLBColors(raw,{decode:async()=>({width:4,height:4,data:Buffer.alloc(64,255)}),encode:async()=>ktx});assert.equal(v.status,'variant');assert.deepEqual(raw,before);const out=readGLB(v.bytes);assert.deepEqual(out.bin.subarray(0,16),bin.subarray(0,16));assert.deepEqual(out.bin.subarray(32,48),bin.subarray(32,48));assert.equal(out.json.images[1].mimeType,'image/png');assert.equal(out.json.images[0].mimeType,'image/ktx2');assert.deepEqual(out.json.textures[0].extensions.KHR_texture_basisu,{source:0});assert.deepEqual(out.json.accessors,j.accessors);assert.deepEqual(out.bin.subarray(16,32),Buffer.alloc(16));const mixed=structuredClone(j);mixed.materials[0].normalTexture={index:0};assert.equal(colorImageCandidates(mixed,bin).length,0);});

test('published KTX2 loader includes the complete pinned relative module dependency closure',t=>{const b=JSON.parse(fs.readFileSync('dist/pz-build.json','utf8'));if(b.perfExtras?.error)return t.skip('optional encoder dependency unavailable');const root='dist/pz-modules/three-r170-ktx2',seen=new Set();function scan(rel){if(seen.has(rel))return;seen.add(rel);const s=fs.readFileSync(path.join(root,rel),'utf8');for(const m of s.matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.{1,2}\/[^'"]+)['"]/g)){const next=path.posix.normalize(path.posix.join(path.posix.dirname(rel),m[1]));if(/\.m?js$/.test(next))scan(next);}}scan('loaders/KTX2Loader.js');assert.ok(seen.has('math/ColorSpaces.js'));assert.deepEqual([...seen].sort(),b.perfExtras.ktx2LoaderFiles);});

import {fitVisual,createStaticFitCache,visibleBounds} from 'hvr/runtime';
test('immutable template fit cache preserves exact rotated bounds and all acceptance decisions',()=>{
 const g=new T.Group(),mat=new T.MeshBasicMaterial(),a=new T.Mesh(new T.BoxGeometry(1,.7,.4),mat),b=new T.Mesh(new T.BoxGeometry(.35,.8,.6),mat);
 a.position.set(.32,.6,-.21);a.rotation.y=.3;b.position.set(-.42,.9,.3);g.add(a,b);
 const unused=new T.Mesh(new T.BoxGeometry(100,100,100),mat);unused.visible=false;g.add(unused);
 const cache=createStaticFitCache();let accepted=0,rejected=0;
 for(let i=0;i<1200;i++){
  const size=[.25+(i%17)*.15,.4+(i%11)*.16,.3+(i%13)*.14],center=[i%9-4,2,i%5],options={yaw:[0,Math.PI/2,-Math.PI/4][i%3],align:i%2?'center':'bottom',scalePolicy:i%3?'uniform':'bounded-axis'};
  const old=fitVisual(T,g,size,center,options),next=fitVisual(T,g,size,center,{...options,staticCache:cache});assert.equal(!!next,!!old);
  if(old){accepted++;assert.deepEqual(next.userData.hvrBounds,old.userData.hvrBounds);assert.deepEqual(next.scale.toArray(),old.scale.toArray());assert.deepEqual(next.position.toArray(),old.position.toArray());assert.deepEqual(visibleBounds(T,next).min.toArray(),visibleBounds(T,old).min.toArray());}else rejected++;
 }
 assert.ok(accepted>0&&rejected>0);assert.equal(cache.stats.misses,3);assert.equal(cache.stats.hits,1197);assert.ok(cache.stats.rejectedWithoutClone>0);
 console.log('HVR immutable fit parity',JSON.stringify({accepted,rejected,...cache.stats}));
});

import {makeMaps as optimizedMaps} from 'pz/apartment-maps.mjs';
test('procedural texture synthesis matches fixed baseline pixel checksums',()=>{
 const prior=globalThis.document;globalThis.document={createElement(){const c={width:0,height:0,pixels:null};c.getContext=()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:im=>{c.pixels=im.data;}});return c;}};
 try{const mock={CanvasTexture:class{constructor(c){this.image=c;}}};const expected={"stucco":{"map":704032373,"normalMap":2702378229,"roughnessMap":108782615},"wood":{"map":1110183002,"normalMap":2217722458,"roughnessMap":1569690164},"oak":{"map":2652416622,"normalMap":63496895,"roughnessMap":3273429740},"tile":{"map":2158182145,"normalMap":2890973751,"roughnessMap":104013528},"fabric":{"map":3981928111,"normalMap":1690388549,"roughnessMap":2391828921},"worktop":{"map":1585536999,"normalMap":2458017197,"roughnessMap":3428343265}};
 for(const [kind,hashes] of Object.entries(expected)){const m=optimizedMaps(mock,kind,840119);for(const [key,hash] of Object.entries(hashes)){let h=2166136261;for(const byte of m[key].image.pixels)h=Math.imul(h^byte,16777619);assert.equal(h>>>0,hash,kind+' '+key);}}
 }finally{globalThis.document=prior;}
});

import {createMapPixelCache} from 'pz/apartment-maps.mjs';
test('procedural pixel cache roundtrip, byte budget and independent texture ownership',()=>{
 const prior=globalThis.document;globalThis.document={createElement(){const c={width:0,height:0,pixels:null};c.getContext=()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:im=>{c.pixels=im.data.slice();}});return c;}};
 try{const mock={CanvasTexture:class{constructor(c){this.image=c;}}},cache=createMapPixelCache(3*512*512*4);
 const a=optimizedMaps(mock,'wood',123,cache);assert.equal(cache.stats.misses,1);assert.equal(cache.dirty,true);
 const b=optimizedMaps(mock,'wood',123,cache);assert.equal(cache.stats.hits,1);
 for(const key of Object.keys(a)){assert.notEqual(a[key],b[key]);assert.notEqual(a[key].image,b[key].image);assert.deepEqual(a[key].image.pixels,b[key].image.pixels);}
 const restored=createMapPixelCache(3*512*512*4);restored.hydrate(structuredClone(cache.snapshot()));assert.equal(restored.dirty,false);
 const c=optimizedMaps(mock,'wood',123,restored);assert.deepEqual(c.map.image.pixels,a.map.image.pixels);assert.equal(restored.stats.hits,1);
 restored.hydrate([{kind:'wood',seed:124,p:[new Uint8ClampedArray(4)]}]);assert.equal(restored.stats.invalid,1);
 assert.equal(restored.put('wood',124,cache.snapshot()[0].p),false);assert.equal(restored.stats.skipped,1);
 cache.release();restored.release();assert.equal(cache.bytes,0);assert.equal(restored.bytes,0);
 }finally{globalThis.document=prior;}
});

import {acquireFinish,finish as authoredFinishes} from 'pz/interior-kit.mjs';
test('all authored interior finish pixels preserve pre-grid baseline checksums',()=>{
 const expected={"oakBoard":{"map":2947955086,"normalMap":4153999088,"roughnessMap":3506561909},"mxOakBoard":{"map":3256226894,"normalMap":3164191950,"roughnessMap":818806641},"honeyOak":{"map":2814454271,"normalMap":1698879361,"roughnessMap":1571664853},"walnut":{"map":2188207736,"normalMap":3130392481,"roughnessMap":1567888320},"olive":{"map":783563872,"normalMap":2569938275,"roughnessMap":2645707588},"lichenPaint":{"map":1335644128,"normalMap":1044514155,"roughnessMap":3388959228},"clayPaint":{"map":1280193699,"normalMap":2332904623,"roughnessMap":4049558348},"warmIvory":{"map":2534804518,"normalMap":1955005016,"roughnessMap":473515122},"boneLinen":{"map":2162826459,"normalMap":1994765030,"roughnessMap":3578542324},"mossCloth":{"map":3203504381,"normalMap":1376509051,"roughnessMap":230657833},"pebbleCloth":{"map":3907095114,"normalMap":3432310304,"roughnessMap":326122276},"blueQuilt":{"map":3643876802,"normalMap":1804908993,"roughnessMap":3554792584},"caramelWool":{"map":4155933062,"normalMap":1972363900,"roughnessMap":2112519267},"mxWool":{"map":1883367304,"normalMap":3764024345,"roughnessMap":2749668726},"chalkQuilt":{"map":1720361756,"normalMap":4156993304,"roughnessMap":1069635490},"pearlTile":{"map":3530806313,"normalMap":2225207797,"roughnessMap":520606833},"bathTile":{"map":2707147434,"normalMap":822937049,"roughnessMap":4198701873},"speckledTerrazzo":{"map":206590167,"normalMap":883575492,"roughnessMap":101857611},"bakeryPaver":{"map":3130697370,"normalMap":2577344972,"roughnessMap":2220447789},"limestone":{"map":2135729706,"normalMap":3880713836,"roughnessMap":1020842439},"resilient":{"map":3915291414,"normalMap":362742146,"roughnessMap":3188000470},"mxPharmacyTile":{"map":1752924627,"normalMap":3059430572,"roughnessMap":3989860217},"shopLaminate":{"map":4246090248,"normalMap":2424467472,"roughnessMap":1160118556},"mxShopLaminate":{"map":4184856768,"normalMap":1612047499,"roughnessMap":2647741424},"brushedSteel":{"map":2263857705,"normalMap":2152305432,"roughnessMap":1631305321},"smokedOak":{"map":633139079,"normalMap":299860286,"roughnessMap":3234430326},"ochreCloth":{"map":2099782399,"normalMap":1235987151,"roughnessMap":4277919044}};
 assert.deepEqual(Object.keys(authoredFinishes),Object.keys(expected));
 for(const [key,checks] of Object.entries(expected)){const lease=acquireFinish(T,key);try{for(const [name,hash] of Object.entries(checks)){let h=2166136261;for(const byte of lease.maps[name].image.data)h=Math.imul(h^byte,16777619);assert.equal(h>>>0,hash,key+' '+name);}}finally{lease.release();}}
});

import {createFinishPixelCache} from 'pz/apartment-maps.mjs';
import {makeFinishMaps} from 'pz/interior-kit.mjs';
test('authored finish cache isolates DataTexture owners and survives structured clone',()=>{
 const cache=createFinishPixelCache(3*512*512*4),a=makeFinishMaps(T,'mxOakBoard',cache);
 const original=a.map.image.data[0];a.map.image.data[0]=original^255;
 const b=makeFinishMaps(T,'mxOakBoard',cache);assert.equal(b.map.image.data[0],original);assert.notEqual(a.map.image.data,b.map.image.data);
 const c=createFinishPixelCache(3*512*512*4);c.hydrate(structuredClone(cache.snapshot()));const d=makeFinishMaps(T,'mxOakBoard',c);
 for(const k of Object.keys(b))assert.deepEqual(b[k].image.data,d[k].image.data);
 assert.equal(c.stats.hits,1);assert.equal(c.dirty,false);assert.equal(cache.stats.hits,1);
 cache.release();c.release();assert.equal(cache.bytes,0);assert.equal(c.bytes,0);
 for(const m of [a,b,d])for(const t of Object.values(m))t.dispose();
});

import {prepareMapPixelCache,flushMapPixelCache,mapPixelStats} from 'pz/apartment-maps.mjs';
test('slow IndexedDB reads are bounded, late results close and fallback does not retain pixels',async()=>{
 const prior=globalThis.indexedDB;let closed=0;const fake=(delay)=>({open(){const req={},db={close(){closed++;},transaction(){return {objectStore(){return {get(){const q={};setTimeout(()=>q.onsuccess?.(),delay);return q;}};}};}};setTimeout(()=>{req.result=db;req.onsuccess?.();},0);return req;}});
 try{globalThis.indexedDB=fake(25);assert.equal(await prepareMapPixelCache({timeoutMs:5}),false);assert.equal(mapPixelStats().readFailure,'deadline');assert.equal(mapPixelStats().retainedBytes,0);await new Promise(r=>setTimeout(r,40));assert.equal(closed,1);
 globalThis.indexedDB=fake(15);assert.equal(await prepareMapPixelCache({timeoutMs:500}),true);assert.equal(mapPixelStats().readFailure,null);assert.ok(mapPixelStats().readMs>=10);assert.equal(await flushMapPixelCache(),true);assert.equal(closed,2);
 }finally{if(prior===undefined)delete globalThis.indexedDB;else globalThis.indexedDB=prior;}
});

import {captureA11Canvas,restoreA11Canvas} from 'pz/a11-b007-adapted.mjs';
test('A11 painted canvas cache restores independent exact source bytes and rejects corruption',()=>{
 const prior=globalThis.document;const doc={createElement(){const c={width:0,height:0,data:null};c.getContext=()=>({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),putImageData:im=>{c.data=im.data.slice();},getImageData:()=>({data:c.data.slice()})});return c;}};globalThis.document=doc;
 try{for(const n of [512,1024]){const c=doc.createElement('canvas');c.width=c.height=n;c.data=Uint8ClampedArray.from({length:n*n*4},(_,i)=>i%4===3?255:(i*13)%256);
 const row=captureA11Canvas(c),copy=restoreA11Canvas(row,n);assert.deepEqual(copy.data,c.data);assert.notEqual(copy.data,row.p);copy.data[0]^=1;assert.equal(row.p[0],c.data[0]);assert.equal(restoreA11Canvas(row,256),null);row.p[123]^=1;assert.equal(restoreA11Canvas(row,n),null);}}
 finally{globalThis.document=prior;}
});


test('GPU residency scans shared material once and preserves hot users and live material changes',()=>{
 const scene=new T.Scene(),g=new T.BoxGeometry(1,1,1);g.computeBoundingSphere();
 const tex=new T.Texture({width:8,height:8}),replacement=new T.Texture({width:8,height:8}),m=new T.MeshBasicMaterial({map:tex});
 let reads=0,evicted=0,replacementEvicted=0;Object.defineProperty(m,'pzScanProbe',{enumerable:true,get(){reads++;return null;}});
 tex.addEventListener('dispose',()=>evicted++);replacement.addEventListener('dispose',()=>replacementEvicted++);
 const a=new T.Mesh(g,m),b=new T.Mesh(g,m);a.position.z=120;b.position.z=-5;scene.add(a,b);scene.updateMatrixWorld(true);
 const camera=new T.PerspectiveCamera(60,1,.1,1000),cache=createGPUResidency(T,scene,{interval:0,delay:10,distance:10,maxEvictions:4});
 cache.update(camera,0);cache.update(camera,20);assert.equal(reads,2);assert.equal(cache.stats.materialReferences,2);assert.equal(cache.stats.materialScans,1);assert.equal(evicted,0);
 b.position.z=120;scene.updateMatrixWorld(true);cache.update(camera,30);assert.equal(evicted,1);
 m.map=replacement;cache.update(camera,31);assert.equal(replacementEvicted,0);cache.update(camera,50);assert.equal(replacementEvicted,1);
 assert.equal(reads,5);assert.equal(cache.stats.materialScans,1);g.dispose();m.dispose();
});


test('GPU residency equal-byte eviction keeps first resource encounter order',()=>{
 const scene=new T.Scene(),g1=new T.BufferGeometry(),g2=new T.BufferGeometry();
 for(const g of [g1,g2]){g.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3));g.computeBoundingSphere();}
 const tex=new T.Texture({width:3,height:4});tex.generateMipmaps=false;
 const m1=new T.MeshBasicMaterial({map:tex}),m2=new T.MeshBasicMaterial(),a=new T.Mesh(g1,m1),b=new T.Mesh(g2,m2);
 a.position.z=b.position.z=120;scene.add(a,b);scene.updateMatrixWorld(true);
 const order=[];for(const [label,r] of [['g1',g1],['tex',tex],['g2',g2]])r.addEventListener('dispose',()=>order.push(label));
 const camera=new T.PerspectiveCamera(60,1,.1,1000),cache=createGPUResidency(T,scene,{interval:0,delay:10,maxEvictions:1,distance:10});
 cache.update(camera,0);cache.update(camera,20);cache.update(camera,21);cache.update(camera,22);
 assert.deepEqual(order,['g1','tex','g2']);m1.dispose();m2.dispose();
});


import {captureDrawAttribution} from 'pz/render-spatial.mjs';
test('draw attribution counts real submissions by nearest owner and camera and restores hook',()=>{
 const main={},shadow={},parent={},nested={parent},child={parent:nested},other={};
 const renderer={info:{render:{calls:0,triangles:0}},renderBufferDirect(c,s,g,m,o,group){if(group===false)return;this.info.render.calls++;this.info.render.triangles+=g;}};
 const original=renderer.renderBufferDirect,roots=new Map([[parent,'A10'],[nested,'A15']]);
 const rows=captureDrawAttribution(renderer,main,roots,()=>{renderer.renderBufferDirect(main,null,40,null,child);renderer.renderBufferDirect(shadow,null,20,null,child);renderer.renderBufferDirect(main,null,10,null,other);renderer.renderBufferDirect(main,null,100,null,child,false);renderer.renderBufferDirect(main,null,12,null,parent);});
 assert.deepEqual(rows,[{pass:'main',asset:'A15',calls:1,triangles:40},{pass:'auxiliary',asset:'A15',calls:1,triangles:20},{pass:'main',asset:'A10',calls:1,triangles:12},{pass:'main',asset:'other',calls:1,triangles:10}]);assert.equal(renderer.renderBufferDirect,original);
 assert.throws(()=>captureDrawAttribution(renderer,main,roots,()=>{throw Error('render failure');}),/render failure/);assert.equal(renderer.renderBufferDirect,original);
});


test('A11 furniture LOD is opt-in, envelope checked and independently reversible',()=>{
 const mat=new T.MeshBasicMaterial(),make=n=>{const g=new T.Group();g.add(new T.Mesh(new T.SphereGeometry(1,n,n),mat));return g;};
 const base=make(16),low=make(8),high=make(32),root=new T.Group();root.add(base);
 const row={id:'A11:Bedroom:bed',family:1,part:'fixture',object:root,center:new T.Vector3(),size:new T.Vector3(2,2,2)},h={template:(n,k,l)=>l===0?high:low};
 const disabled=createHVRDistanceLOD(T,h,[row]);assert.equal(disabled.stats.eligible,0);disabled.dispose();
 const lod=createHVRDistanceLOD(T,h,[row],{allowA11:true});const cam=new T.PerspectiveCamera(62,1,.1,1000);cam.position.z=100;
 try{assert.equal(lod.stats.a11Eligible,1);lod.update(cam,1080,0,true,'medium');assert.equal(base.visible,true);assert.equal(lod.stats.a11FarActive,0);
 lod.setA11Enabled(true);lod.update(cam,1080,1,false,'medium');assert.equal(base.visible,false);assert.equal(lod.stats.a11FarActive,1);assert.ok(lod.stats.a11SavedTriangles>0);
 lod.setA11Enabled(false);lod.update(cam,1080,2,false,'medium');assert.equal(base.visible,true);assert.equal(lod.stats.a11SavedTriangles,0);
 }finally{lod.dispose();for(const g of [base,low,high])g.traverse(o=>{if(o.isMesh)o.geometry.dispose();});mat.dispose();}
});


import restartIdentityTools from '../tools/mx-browser-qa/restart-identity.cjs';
test('restart identity ignores only object key order, not changes to persisted state',()=>{
 const {assertRestartIdentity}=restartIdentityTools;
 const before={mode:'story',player:{pos:[30.3,5.613,-76.53],yaw:1.57,pitch:-.08,first:false},survival:{itemState:{items:[{instanceId:'item-b'},{instanceId:'item-a'}]}},infected:[{id:2,hp:100}],world:{slots:{resident:{wildlife:{schema:1,acc:0,noise:[{kind:'noise',position:[30,5,-76],amount:8.4,ttl:.2}],animals:[{id:'dog',position:[52,1.5,-44],timer:1.25,seed:55945252}]}}}}};
 const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v;
 const after=canonical(before);
 assert.notEqual(JSON.stringify(before.world.slots.resident.wildlife),JSON.stringify(after.world.slots.resident.wildlife));
 assert.doesNotThrow(()=>assertRestartIdentity(before,after));
 for(const mutate of [
  v=>{v.player.pos[0]+=.01;},v=>{v.player.yaw+=.01;},v=>{v.player.first=true;},
  v=>{v.survival.itemState.items.pop();},v=>{v.infected[0].hp=99;},
  v=>{v.world.slots.resident.wildlife.animals[0].seed++;},
  v=>{v.world.slots.resident.wildlife.noise[0].ttl+=.1;},
  v=>{delete v.world.slots.resident.wildlife;}
 ]){const changed=structuredClone(after);mutate(changed);assert.throws(()=>assertRestartIdentity(before,changed));}
});


test('complete save checkpoint compares district, clock, item condition and actor positions, allowing only documented AI reset',()=>{
 const {assertSavedCheckpoint}=restartIdentityTools;
 const saved={schema:4,mode:'story',world:{slots:{worldClock:{elapsed:23.5},resident:{wildlife:{animals:[],noise:[]}}}},player:{pos:[1,2,3],yaw:0,pitch:0,first:false},survival:{health:95,itemState:{items:[{instanceId:'a',condition:.75}]}},infected:[{id:1,hp:100,state:'Wander',pos:[2,3,4],yaw:1,home:[0,0,0]},{id:2,hp:90,state:'Dormant',farElapsed:1,pos:[8,9,10]},{id:3,hp:0,state:'Dead',pos:[4,5,6]}],quarantine:{items:[]}};
 const restored=structuredClone(saved);restored.infected[0].state='Idle';
 assert.doesNotThrow(()=>assertSavedCheckpoint(saved,restored));
 for(const change of [
  x=>{x.world.slots.worldClock.elapsed+=.1;},x=>{x.survival.health--;},x=>{x.survival.itemState.items[0].condition-=.1;},x=>{x.infected[0].pos[0]+=.1;},x=>{x.infected[0].state='Wander';},x=>{x.infected[1].farElapsed+=.1;},x=>{x.quarantine.items.push({id:'lost'});}
 ]){const bad=structuredClone(restored);change(bad);assert.throws(()=>assertSavedCheckpoint(saved,bad));}
 assert.equal(saved.infected[0].state,'Wander');
});

test('A11 opt-in instance batches follow independent visibility and never batch action ancestors',()=>{
 const parent=new T.Group(),g=new T.BoxGeometry(.3,.4,.5),mat=new T.MeshBasicMaterial(),rows=[];
 for(let i=0;i<3;i++){const root=new T.Group(),mesh=new T.Mesh(g,mat);root.position.x=i*.5;mesh.updateMatrix();mesh.matrixAutoUpdate=false;root.add(mesh);parent.add(root);if(i===2)root.userData.action={label:'open'};rows.push({id:'A11:fixture'+i,object:root,mesh});}
 const batch=batchHVRWorld(T,rows,{includeA11:true});try{assert.equal(batch.stats.a11Batches,1);assert.equal(batch.stats.a11Candidates,2);assert.equal(batch.batches[0].count,2);assert.equal(rows[2].mesh.layers.mask,1);rows[1].object.visible=false;assert.equal(batch.updateDynamic(),true);assert.equal(batch.batches[0].count,1);rows[0].object.position.x+=1;assert.equal(batch.updateDynamic(),true);assert.equal(batch.batches[0].visible,false);assert.equal(rows[0].mesh.layers.mask,1);}finally{batch.dispose();g.dispose();mat.dispose();}
});

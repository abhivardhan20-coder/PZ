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

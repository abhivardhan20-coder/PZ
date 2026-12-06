import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {createAsset} from 'pz/a10-three.mjs';
import {createActorLibrary} from 'pz/actor-integration.mjs';
test('A10 spatial batches preserve triangle count, bounds and collision',()=>{
 const opts={THREE:T,terrain:{sampleGround:()=>0}};
 const a=createAsset({textures:false,spatialBatches:false},840110,opts),b=createAsset({textures:false},840110,opts);
 try{assert.equal(a.geometryStats.staticTriangles,b.geometryStats.staticTriangles);assert.deepEqual(a.colliderDescriptors,b.colliderDescriptors);
 const x=new T.Box3().setFromObject(a.group),y=new T.Box3().setFromObject(b.group);
 assert.ok(x.min.distanceTo(y.min)<1e-6&&x.max.distanceTo(y.max)<1e-6);assert.ok(b.geometryStats.staticBatches>a.geometryStats.staticBatches&&b.geometryStats.staticBatches<=a.geometryStats.staticBatches+12);
 console.log('A10 spatial batch counts:',a.geometryStats.staticBatches,b.geometryStats.staticBatches);
 // Same visible face intersections for rays from several positions (material and distance).
 for(let i=0;i<20;i++){const origin=new T.Vector3(74+(i%5)-2,2+Math.floor(i/5)*3,-75),dir=new T.Vector3(Math.cos(i),.1,Math.sin(i)).normalize(),ray=new T.Raycaster(origin,dir,0,40);
 const first=o=>ray.intersectObjects(o.group.children.filter(m=>m.isMesh),false)[0];
 const h=first(a),j=first(b);assert.equal(!!h,!!j);if(h)assert.ok(Math.abs(h.distance-j.distance)<1e-5);}
 }finally{a.dispose();b.dispose();}
});
test('actor template eviction is reference counted and reloadable',async()=>{
 let loads=0;const loader={async parseAsync(){loads++;const scene=new T.Group(),bone=new T.Bone(),geo=new T.BoxGeometry(1,2,1);geo.setAttribute('skinIndex',new T.Uint16BufferAttribute(new Uint16Array(geo.attributes.position.count*4),4));const weights=new Float32Array(geo.attributes.position.count*4);for(let i=0;i<weights.length;i+=4)weights[i]=1;geo.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));const mesh=new T.SkinnedMesh(geo,new T.MeshBasicMaterial());mesh.add(bone);mesh.bind(new T.Skeleton([bone]));scene.add(mesh);return {scene,animations:[new T.AnimationClip('Idle',1,[])]};}};
 const lib=createActorLibrary({read:async()=>new ArrayBuffer(0),loader});
 try{await Promise.all([lib.load('dog'),lib.load('dog')]);assert.equal(loads,1);const a=lib.instantiate('dog'),b=lib.instantiate('dog');assert.equal(lib.evict('dog'),false);a.dispose();assert.equal(lib.evict('dog'),false);b.dispose();assert.equal(lib.evict('dog'),true);assert.equal(lib.has('dog'),false);await lib.load('dog');assert.equal(loads,2);assert.equal(lib.status().evictions,1);}finally{lib.dispose();}
});

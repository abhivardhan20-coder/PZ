import fs from 'node:fs';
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

import {compactStaticGeometry,geometryStorage,createMXStaticOcclusion} from 'pz/render-spatial.mjs';
test('exact compaction preserves every indexed attribute bit and original triangle order',()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0,0,0,0,1,0,0,0,1,0,99,99,99],3));g.setAttribute('normal',new T.Float32BufferAttribute(Array.from({length:7},()=>[0,0,1]).flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1,0,0],2));g.setAttribute('uv1',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1,0,0],2));g.setIndex(new T.BufferAttribute(new Uint32Array([0,1,2,3,4,5]),1));const c=compactStaticGeometry(T,g);assert.notEqual(c,g);assert.equal(c.attributes.position.count,3);assert.ok(geometryStorage(c)<geometryStorage(g));for(const [k,a] of Object.entries(g.attributes))for(let i=0;i<g.index.count;i++){const b=c.attributes[k],u=g.index.getX(i),v=c.index.getX(i);assert.deepEqual(Array.from(a.array.slice(u*a.itemSize,(u+1)*a.itemSize)),Array.from(b.array.slice(v*b.itemSize,(v+1)*b.itemSize)));}c.dispose();g.dispose();});
test('A10 compaction reduces actual geometry storage with identical index expansion and collision',()=>{const opts={THREE:T,terrain:{sampleGround:()=>0}},a=createAsset({textures:false,compactStatic:false},840110,opts),b=createAsset({textures:false},840110,opts);try{assert.deepEqual(a.colliderDescriptors,b.colliderDescriptors);assert.equal(a.geometryStats.staticTriangles,b.geometryStats.staticTriangles);assert.ok(b.geometryStats.staticBytesAfter<b.geometryStats.staticBytesBefore);assert.equal(b.geometryStats.staticBatches,a.geometryStats.staticBatches);for(const m of a.group.children.filter(o=>o.isMesh&&o.name.startsWith('VIS_A10_'))){const n=b.group.children.find(o=>o.name===m.name);assert.ok(n);const x=m.geometry,y=n.geometry;for(const [k,u] of Object.entries(x.attributes)){const v=y.attributes[k];if(!x.index||!y.index)continue;assert.equal(x.index.count,y.index.count);for(let i=0;i<x.index.count;i++)for(let j=0;j<u.itemSize;j++)assert.ok(Object.is(u.array[x.index.getX(i)*u.itemSize+j],v.array[y.index.getX(i)*v.itemSize+j]));}}console.log('MX static storage',JSON.stringify(b.geometryStats));}finally{a.dispose();b.dispose();}});
test('MX wall cull only hides proven opaque static leaves and restores on exit',()=>{const root=new T.Group(),make=(x,shadow=false,transparent=false)=>{const o=new T.Mesh(new T.BoxGeometry(.3,.3,.3),new T.MeshBasicMaterial({transparent}));o.position.set(x,1.5,0);o.castShadow=shadow;root.add(o);return o;},hidden=make(3),caster=make(3,true),glass=make(3,false,true),near=make(.5);const mixed={model:{colliders:[{material:'plaster',x:2,y:1.5,z:0,w:.13,h:3,d:4,yaw:0}]},localPoint:(...p)=>p};const c=createMXStaticOcclusion(T,mixed,[root]),camera=new T.PerspectiveCamera();camera.position.set(0,1.5,0);c.update(camera);assert.equal(hidden.visible,false);assert.equal(caster.visible,true);assert.equal(glass.visible,true);assert.equal(near.visible,true);camera.position.x=20;c.update(camera);assert.equal(hidden.visible,true);camera.position.x=0;c.update(camera);c.update(camera,false);assert.equal(hidden.visible,true);c.dispose();});

import {projectedRange,mxOccluders,mxPortalOccluded,createMXPortalCull} from 'pz/render-spatial.mjs';
import {buildShell} from 'pz/a10-core.mjs';
test('portal proof never culls through an opening, a shaft or across the chamfer',()=>{const model=buildShell(),occ=mxOccluders(model),box=(x,y,z,r=.05)=>({min:[x-r,y-r,z-r],max:[x+r,y+r,z+r]});const eye=[0,5.5,-6];const face=occ.walls.find(w=>w.face==='S'),open=face.open.find(o=>o[2]>3.8&&o[2]<5);assert.ok(open);const X=(open[0]+open[1])/2,Y=(open[2]+open[3])/2,ratio=3;const target=box(eye[0]+(X-eye[0])*ratio,eye[1]+(Y-eye[1])*ratio,eye[2]+(face.plane-eye[2])*ratio);assert.equal(mxPortalOccluded(eye,target,{walls:[face],slabs:[],partitions:[]}),false);assert.equal(mxPortalOccluded([0,5,0],box(0,1,0),{walls:[],slabs:occ.slabs,partitions:[]}),true);const hole=occ.slabs.find(s=>s.holes.length).holes[0],hx=(hole[0]+hole[1])/2,hz=(hole[2]+hole[3])/2;assert.equal(mxPortalOccluded([hx,5,hz],box(hx,1,hz),{walls:[],slabs:occ.slabs,partitions:[]}),false);assert.equal(projectedRange([0,1,0],box(0,1,1),2,2,0,1),null);});
test('portal culling preserves shadow casters during refresh and restores visibility after every render',()=>{const root=new T.Group(),m=new T.Mesh(new T.BoxGeometry(.2,.2,.2),new T.MeshBasicMaterial());m.position.set(0,1,0);m.castShadow=true;root.add(m);const mixed={model:buildShell(),localPoint:(...p)=>p},cam=new T.PerspectiveCamera();cam.position.set(0,5,0);const c=createMXPortalCull(T,mixed,[root]);c.begin(cam,true,true);assert.equal(m.visible,true);c.end();c.begin(cam,true,false);assert.equal(m.visible,false);assert.equal(c.stats.hidden,1);c.end();assert.equal(m.visible,true);c.begin(cam,false,false);assert.equal(m.visible,true);c.dispose();});

import {createAsset as createBakery} from 'pz/a15-bakery-three.mjs';
import {createAsset as createPharmacy} from 'pz/a16-pharmacy-three.mjs';
test('fixed hardware merge reduces actual leaf submissions without changing door travel or collision',()=>{const opts={THREE:T,terrain:{sampleGround:()=>0}},a=createAsset({textures:false,hardwareBatches:false},840110,opts),b=createAsset({textures:false},840110,opts),ba=createBakery({textures:false,hardwareBatches:false},840115,{THREE:T,mixed:a}),bb=createBakery({textures:false},840115,{THREE:T,mixed:b}),pa=createPharmacy({textures:false,hardwareBatches:false},840116,{THREE:T,mixed:a}),pb=createPharmacy({textures:false},840116,{THREE:T,mixed:b});try{assert.deepEqual(a.colliderDescriptors,b.colliderDescriptors);assert.deepEqual(ba.colliderDescriptors,bb.colliderDescriptors);assert.deepEqual(pa.colliderDescriptors,pb.colliderDescriptors);const count=o=>{let n=0,tris=0;o.traverse(x=>{if(x.isMesh){n++;tris+=(x.geometry.index?.count??x.geometry.attributes.position.count)/3;}});return {n,tris};};for(const [u,v,saved] of [[a,b,b.geometryStats.hardwareDrawsSaved],[ba,bb,bb.geometryStats.hardware.saved],[pa,pb,pb.geometryStats.hardware.saved]]){assert.ok(saved>0);const x=count(u.group),y=count(v.group);assert.equal(x.n-y.n,saved);assert.equal(x.tris,y.tris);assert.deepEqual(u.serialize(),v.serialize());}for(const asset of [a,b]){asset.toggleDoor('LOBBY');for(let j=0;j<20;j++)asset.update(.05);}assert.deepEqual(a.serialize(),b.serialize());for(const asset of [ba,bb]){asset.toggleDrawer();for(let j=0;j<20;j++)asset.update(.05);}assert.deepEqual(ba.serialize(),bb.serialize());console.log('MX fixed hardware draws saved',JSON.stringify({A10:b.geometryStats.hardwareDrawsSaved,A15:bb.geometryStats.hardware.saved,A16:pb.geometryStats.hardware.saved}));}finally{for(const v of [pa,pb,ba,bb,a,b])v.dispose();}});

test('portal prefilter remains equivalent to original single-partition corner proof',()=>{let seed=314159;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);for(let i=0;i<4000;i++){const axis=i%2?0:2,w=[axis,0,-2,2,0,3],eye=[rnd()*8-4,rnd()*5-1,rnd()*8-4],min=[rnd()*8-4,rnd()*5-1,rnd()*8-4],max=min.map(x=>x+.05+rnd()*2),b={min,max};const old=fullyBehindWall(eye,{min:{x:min[0],y:min[1],z:min[2]},max:{x:max[0],y:max[1],z:max[2]}},w,.12);assert.equal(mxPortalOccluded(eye,b,{walls:[],slabs:[],partitions:[w]}),old);}});

import {fullyBehindWall} from 'pz/render-spatial.mjs';

test('exact non-indexed compaction preserves attribute bits, vertex order and AO UVs and rejects net memory growth',()=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0,0,0,0,1,0,0,0,1,0],3));g.setAttribute('normal',new T.Float32BufferAttribute(Array(6).fill([0,0,1]).flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1,0,0,1,0,0,1],2));g.setAttribute('uv1',new T.Float32BufferAttribute([.1,.1,.9,.1,.1,.9,.1,.1,.9,.1,.1,.9],2));const c=compactStaticGeometry(T,g);try{assert.notEqual(c,g);assert.equal(c.index.count,6);assert.equal(c.attributes.position.count,3);assert.ok(geometryStorage(c)<geometryStorage(g));for(const [k,a] of Object.entries(g.attributes)){const b=c.attributes[k];for(let i=0;i<6;i++)for(let j=0;j<a.itemSize;j++)assert.equal(b.array[c.index.getX(i)*a.itemSize+j],a.array[i*a.itemSize+j]);}const unique=new T.BufferGeometry();unique.setAttribute('position',new T.Float32BufferAttribute([0,0,0,1,0,0,0,1,0],3));try{assert.equal(compactStaticGeometry(T,unique),unique);}finally{unique.dispose();}}finally{c.dispose();g.dispose();}});
test('allocation-free projected corner range matches legacy eight-corner reference',()=>{let seed=789;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);function legacy(eye,b,plane,axis,u,v,margin=.12){const side=Math.sign(eye[axis]-plane);if(Math.abs(eye[axis]-plane)<margin)return null;if(side>0?b.max[axis]>=plane-margin:b.min[axis]<=plane+margin)return null;let loU=Infinity,hiU=-Infinity,loV=Infinity,hiV=-Infinity;for(let i=0;i<8;i++){const p=[i&1?b.max[0]:b.min[0],i&2?b.max[1]:b.min[1],i&4?b.max[2]:b.min[2]];if((p[axis]-plane)*side>=-margin)return null;const t=(plane-eye[axis])/(p[axis]-eye[axis]);if(!(t>0&&t<1))return null;const U=eye[u]+(p[u]-eye[u])*t,V=eye[v]+(p[v]-eye[v])*t;loU=Math.min(loU,U);hiU=Math.max(hiU,U);loV=Math.min(loV,V);hiV=Math.max(hiV,V);}return [loU-margin,hiU+margin,loV-margin,hiV+margin];}for(let i=0;i<5000;i++){const axis=i%3,u=(axis+1)%3,v=(axis+2)%3,eye=Array.from({length:3},()=>rand()*20-10),min=Array.from({length:3},()=>rand()*20-10),max=min.map(x=>x+rand()*2),b={min,max},plane=rand()*8-4;assert.deepEqual(projectedRange(eye,b,plane,axis,u,v),legacy(eye,b,plane,axis,u,v));}});

test('portal proof covers nearby exterior eye but never hides changed geometry or materials',()=>{const root=new T.Group(),mesh=new T.Mesh(new T.BoxGeometry(.12,.12,.12),new T.MeshBasicMaterial());mesh.position.set(-5,1,0);root.add(mesh);const mixed={model:buildShell(),localPoint:(...p)=>p},cam=new T.PerspectiveCamera();cam.position.set(-5,1,-12);const c=createMXPortalCull(T,mixed,[root],{outdoorRange:12});try{const f=mxOccluders(mixed.model).walls.find(x=>x.face==='S');const findSolid=()=>{for(let x=-10;x<6;x+=.15){const b={min:[x-.06,.94,-.06],max:[x+.06,1.06,.06]};const e=[x,1,-12];if(mxPortalOccluded(e,b,{walls:[f],slabs:[],partitions:[]}))return x;}return null;};const x=findSolid();assert.notEqual(x,null);c.dispose();mesh.position.x=x;cam.position.x=x;const live=createMXPortalCull(T,mixed,[root],{outdoorRange:12});try{live.begin(cam,true,false);assert.equal(mesh.visible,false);assert.equal(live.stats.outdoorProofs,1);live.end();const original=mesh.geometry;mesh.geometry=new T.BoxGeometry(20,20,20);live.begin(cam,true,false);assert.equal(mesh.visible,true);assert.equal(live.stats.staleSkipped,1);live.end();mesh.geometry.dispose();mesh.geometry=original;mesh.material.transparent=true;live.begin(cam,true,false);assert.equal(mesh.visible,true);live.end();}finally{live.dispose();}}finally{c.dispose();mesh.geometry.dispose();mesh.material.dispose();}});
test('portal candidates include fixed hidden LOD tiers but only hide the active tier and preserve shadow casters',()=>{const root=new T.Group(),a=new T.Group(),b=new T.Group(),geo=new T.BoxGeometry(.12,.12,.12),mat=new T.MeshBasicMaterial(),x=new T.Mesh(geo,mat),y=new T.Mesh(geo,mat);root.add(a,b);a.add(x);b.add(y);a.position.y=b.position.y=1;b.visible=false;y.castShadow=true;const mixed={model:buildShell(),localPoint:(...p)=>p},cam=new T.PerspectiveCamera();cam.position.set(0,5,0);const c=createMXPortalCull(T,mixed,[root]);try{assert.equal(c.stats.eligible,2);c.begin(cam,true,false);assert.equal(x.visible,false);assert.equal(y.visible,true);c.end();a.visible=false;b.visible=true;c.begin(cam,true,true);assert.equal(y.visible,true);assert.equal(c.stats.shadowDeferred,1);c.end();c.begin(cam,true,false);assert.equal(y.visible,false);c.end();assert.equal(y.visible,true);assert.equal(a.visible,false);}finally{c.dispose();geo.dispose();mat.dispose();}});

import {createPropShadowBudget} from 'pz/render-spatial.mjs';
test('small static prop shadow budget preserves noncasters, quality, hysteresis and immediate teleport restoration',()=>{const root=new T.Group(),g=new T.BoxGeometry(.3,.3,.3),mat=new T.MeshBasicMaterial(),caster=new T.Mesh(g,mat),non=new T.Mesh(g,mat);caster.castShadow=true;non.position.x=.5;root.add(caster,non);const b=createPropShadowBudget(T,[],[],{staticRoots:[root,root],interval:200}),cam=new T.PerspectiveCamera();try{assert.equal(b.stats.eligible,1);assert.equal(b.stats.staticEligible,1);cam.position.set(80,0,0);assert.equal(b.update(cam,'medium',0),true);assert.equal(caster.castShadow,false);assert.equal(non.castShadow,false);assert.equal(b.stats.savedTriangles,12);assert.equal(b.update(cam,'medium',10),false);assert.equal(b.stats.cacheHits,1);cam.position.set(1,0,0);assert.equal(b.update(cam,'medium',11),true);assert.equal(caster.castShadow,true);cam.position.set(80,0,0);b.update(cam,'medium',12);assert.equal(caster.castShadow,false);assert.equal(b.update(cam,'high',13),true);assert.equal(caster.castShadow,true);cam.position.set(80,0,0);b.update(cam,'low',14);root.visible=false;b.update(cam,'low',300);assert.equal(b.stats.savedTriangles,0);}finally{b.dispose();assert.equal(caster.castShadow,true);assert.equal(non.castShadow,false);g.dispose();mat.dispose();}});

test('numeric compaction hash keeps exact raw words and collision-safe identity',()=>{
 const g=new T.BufferGeometry(),p=new Uint32Array([0,0,0,0x80000000,0,0,0x7fc00001,0,0,0,0,0,0x80000000,0,0,0x7fc00001,0,0]);g.setAttribute('position',new T.BufferAttribute(new Float32Array(p.buffer),3));g.setAttribute('normal',new T.Float32BufferAttribute(Array(6).fill([0,0,1]).flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute(Array(6).fill([0,0]).flat(),2));const c=compactStaticGeometry(T,g);try{assert.notEqual(c,g);assert.equal(c.attributes.position.count,3);assert.deepEqual(Array.from(c.index.array),[0,1,2,0,1,2]);assert.deepEqual(Array.from(new Uint32Array(c.attributes.position.array.buffer)),Array.from(p.slice(0,9)));}finally{c.dispose();g.dispose();}
 // Deliberate FNV collision: last word is constructed to equal the target hash.
 const inverse=899433627,step=(h,v)=>Math.imul(h^v,16777619),A=[1,2,3],B=[4,5,0];const target=A.reduce(step,2166136261);B[2]=(Math.imul(target,inverse)^step(step(2166136261,B[0]),B[1]))>>>0;assert.equal(B.reduce(step,2166136261),target);
 const raw=new Uint32Array([...A,...B,...A,...B,...A,...B]),h=new T.BufferGeometry();h.setAttribute('position',new T.BufferAttribute(new Float32Array(raw.buffer),3));const q=compactStaticGeometry(T,h);try{assert.notEqual(q,h);assert.equal(q.attributes.position.count,2);assert.deepEqual(Array.from(q.index.array),[0,1,0,1,0,1]);assert.deepEqual(Array.from(new Uint32Array(q.attributes.position.array.buffer)),[...A,...B]);}finally{q.dispose();h.dispose();}
});

import {emitApartmentStaticBatches} from 'pz/apartment-render-kernel.mjs';
test('A09 direct indexed expansion retains exact baseline box and rod attributes',()=>{
 const model={boxes:[{x:1.25,y:2.5,z:-3.1,w:1.3,h:.91,d:.24,mat:'wood',level:1},{x:-2.5,y:3,z:1,w:.6,h:1.1,d:.81,mat:'wood',level:1,localUV:true}],rods:[{a:[1,.3,-2],b:[3,2.5,1],r:.09,mat:'wood',level:1}],triangles:[]},scales={wood:.9};
 const expected={p:[],n:[],uv:[]};
 function reference(g,m,localUV=false){const source=g.toNonIndexed(),p=source.attributes.position,n=source.attributes.normal,u=source.attributes.uv,v=new T.Vector3(),nn=new T.Vector3(),nm=new T.Matrix3().getNormalMatrix(m);for(let i=0;i<p.count;i++){v.fromBufferAttribute(p,i).applyMatrix4(m);nn.fromBufferAttribute(n,i).applyMatrix3(nm).normalize();expected.p.push(v.x,v.y,v.z);expected.n.push(nn.x,nn.y,nn.z);const ax=Math.abs(nn.x),ay=Math.abs(nn.y),az=Math.abs(nn.z),s=scales.wood;if(localUV)expected.uv.push(u.getX(i),u.getY(i));else if(ay>=ax&&ay>=az)expected.uv.push(v.x/s,v.z/s);else if(ax>=az)expected.uv.push(v.z/s,v.y/s);else expected.uv.push(v.x/s,v.y/s);}source.dispose();g.dispose();}
 for(const b of model.boxes)reference(new T.BoxGeometry(1,1,1),new T.Matrix4().compose(new T.Vector3(b.x,b.y,b.z),new T.Quaternion(),new T.Vector3(b.w,b.h,b.d)),b.localUV);
 for(const r of model.rods){const a=new T.Vector3(...r.a),b=new T.Vector3(...r.b),d=b.clone().sub(a);reference(new T.CylinderGeometry(1,1,1,12,1),new T.Matrix4().compose(a.add(b).multiplyScalar(.5),new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),d.clone().normalize()),new T.Vector3(r.r,d.length(),r.r)));}
 const result=emitApartmentStaticBatches(T,model,scales).get('1|wood');for(const k of ['p','n','uv'])assert.deepEqual(result[k],expected[k]);
 const filtered=emitApartmentStaticBatches(T,model,scales,new Set(),()=>false);assert.equal(filtered.size,0);
});

import {a11LegacyMapRandomCalls,a11TextureSeedSequence} from 'pz/a11-b007-adapted.mjs';
test('A11 discarded legacy texture maps preserve the original seeded sequence',()=>{
 const counts={"paint":262144,"stone":264964,"slate":262225,"wood":265644,"floor":265644,"tile":262144,"fabric":262144};for(const [kind,n] of Object.entries(counts))assert.equal(a11LegacyMapRandomCalls(kind),n);
 const original=(seed)=>()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
 const skips=[...Object.values(counts),16384,262144,16384];for(const seed of [840111,0,-2147483648,2147483647]){const r=original(seed);for(const n of skips)for(let i=0;i<n;i++)r();assert.deepEqual(a11TextureSeedSequence(seed,skips),Array.from({length:16},()=>r()));}
});

test('road texture grid optimization retains exact baseline pixel checksums',()=>{const core=fs.readFileSync('game/src/runtime/deps/terrain-core.js','utf8'),helpers=core.slice(core.indexOf('const clamp='),core.indexOf('const smooth='));const A=new Function(helpers+'\nreturn {rng,hash,noise};')();const context={HZ100A01:A,HZ100A08Layout:{paint:()=>0}};new Function('globalThis',fs.readFileSync('game/src/runtime/deps/road-core.js','utf8'))(context);for(const {seed,size,hashes} of [{"seed":840103,"size":1024,"hashes":{"base":1442878182,"rough":3971197807,"normal":67193242}},{"seed":0,"size":257,"hashes":{"base":4079689853,"rough":1977296715,"normal":1782558109}},{"seed":12345,"size":512,"hashes":{"base":1579101696,"rough":1037254904,"normal":2576602053}}]){const m=context.HZ100A03.maps(seed,size);for(const [k,expected] of Object.entries(hashes)){let h=2166136261;for(const byte of m[k])h=Math.imul(h^byte,16777619);assert.equal(h>>>0,expected,k+' '+size);}}});

test('terrain lattice sample reuse preserves all 16 original tile buffers',()=>{const ctx={};for(const p of ['junction-core','sidewalk-core','access-layout','parking-layout','deps/terrain-core'])new Function('globalThis',fs.readFileSync('game/src/runtime/'+p+'.js','utf8'))(ctx);const tiles=ctx.HZ100A01.build(840100),expected=[{"id":"A01_0_0","hashes":{"positions":4248017709,"normals":2291727533,"uv":1139718811,"colors":2921658897,"indices":4260595150}},{"id":"A01_1_0","hashes":{"positions":4219835708,"normals":2273524152,"uv":1119679641,"colors":2556491516,"indices":1581628490}},{"id":"A01_2_0","hashes":{"positions":1591538480,"normals":758358812,"uv":2279036127,"colors":1378245234,"indices":936697976}},{"id":"A01_3_0","hashes":{"positions":3638156248,"normals":4143453548,"uv":798292411,"colors":792373285,"indices":4225776089}},{"id":"A01_0_1","hashes":{"positions":2171561252,"normals":1498154346,"uv":3751793225,"colors":570083665,"indices":1243876420}},{"id":"A01_1_1","hashes":{"positions":4284998939,"normals":332445865,"uv":4281697464,"colors":4284297720,"indices":3168711411}},{"id":"A01_2_1","hashes":{"positions":2763085430,"normals":2129284945,"uv":1371915882,"colors":1960280142,"indices":3693949286}},{"id":"A01_3_1","hashes":{"positions":454989389,"normals":3688321753,"uv":1953345053,"colors":3038480841,"indices":326035545}},{"id":"A01_0_2","hashes":{"positions":170318592,"normals":2978309541,"uv":3358816784,"colors":2962952394,"indices":3533292231}},{"id":"A01_1_2","hashes":{"positions":740289093,"normals":958908042,"uv":2463167311,"colors":2860898370,"indices":1376530280}},{"id":"A01_2_2","hashes":{"positions":60802004,"normals":796043739,"uv":2401035107,"colors":2240529225,"indices":1233155423}},{"id":"A01_3_2","hashes":{"positions":3052214932,"normals":3310565174,"uv":1648188264,"colors":4129725627,"indices":191066476}},{"id":"A01_0_3","hashes":{"positions":209235371,"normals":292300437,"uv":460493721,"colors":536072723,"indices":994657248}},{"id":"A01_1_3","hashes":{"positions":2676172422,"normals":1758137918,"uv":2289402613,"colors":2509683034,"indices":2451299361}},{"id":"A01_2_3","hashes":{"positions":3840143939,"normals":1687311458,"uv":3335542145,"colors":1529462615,"indices":3277266662}},{"id":"A01_3_3","hashes":{"positions":1344494618,"normals":3877107387,"uv":1062713229,"colors":1429338008,"indices":2716191008}}];assert.equal(tiles.length,expected.length);for(let i=0;i<tiles.length;i++){const t=tiles[i],e=expected[i];assert.equal(t.id,e.id);for(const [k,hash] of Object.entries(e.hashes)){let h=2166136261;for(const byte of new Uint8Array(t[k].buffer))h=Math.imul(h^byte,16777619);assert.equal(h>>>0,hash,t.id+' '+k);}}});

import {packTerrainCache,acceptTerrainCache,buildTerrain} from 'pz/deps/terrain-three.mjs';
test('persistent terrain source cache validates version, seed, tile metadata and raw data',()=>{const a=buildTerrain(840100),row=packTerrainCache(a,840100,'v1'),copy=structuredClone(row);assert.deepEqual(acceptTerrainCache(copy,840100,'v1'),a);assert.equal(acceptTerrainCache(copy,840101,'v1'),null);assert.equal(acceptTerrainCache(copy,840100,'v2'),null);copy.tiles[0].positions[0]+=1;assert.equal(acceptTerrainCache(copy,840100,'v1'),null);copy.tiles[0].positions[0]-=1;copy.tiles[0].ranges[0].count+=3;assert.equal(acceptTerrainCache(copy,840100,'v1'),null);});

test('road atlas skips unneeded mask work while retaining complete 2048 atlas checksum',()=>{const ctx={};for(const p of ['junction-core','sidewalk-core','access-layout','parking-layout','deps/terrain-core','deps/road-core'])new Function('globalThis',fs.readFileSync('game/src/runtime/'+p+'.js','utf8'))(ctx);const a=ctx.HZ100A03.atlas(840103,2048);let h=2166136261;for(const byte of a.data)h=Math.imul(h^byte,16777619);assert.equal(h>>>0,259766826);});

test('road atlas conservative candidate spans preserve authored parking and junction pixels',()=>{const ctx={};for(const p of ['junction-core','sidewalk-core','access-layout','parking-layout','deps/terrain-core','deps/road-core'])new Function('globalThis',fs.readFileSync('game/src/runtime/'+p+'.js','utf8'))(ctx);for(const {seed,size,hash,zoneChecks} of [{"seed":840103,"size":2048,"hash":259766826,"zoneChecks":1516281},{"seed":0,"size":257,"hash":1566769164,"zoneChecks":23732},{"seed":12345,"size":512,"hash":4033829503,"zoneChecks":94388}]){const a=ctx.HZ100A03.atlas(seed,size);let h=2166136261;for(const byte of a.data)h=Math.imul(h^byte,16777619);assert.equal(h>>>0,hash);assert.equal(a.zoneChecks,zoneChecks);assert.ok(a.zoneChecks<size*size*.6);}});

import {mergeTransformedHouse} from 'pz/opt-mesh.mjs';
import {mergeGeometries as mergeHouseGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
test('house direct merged transforms match clone-based Three.js baseline exactly',()=>{for(const indexed of [true,false]){const meshes=Array.from({length:30},(_,i)=>{const raw=new T.BoxGeometry(1+i*.13,.5,2,3,3,3),g=indexed?raw:raw.toNonIndexed();if(g!==raw)raw.dispose();const o=new T.Mesh(g);o.position.set(i*.14,Math.sin(i),-i*.02);o.rotation.set(i*.02,-i*.04,.3);o.scale.set(i%2?-1:1,.5+i%3,1.2);o.updateMatrixWorld(true);return o;});const inv=new T.Matrix4().makeRotationY(.4).setPosition(1,2,3),before=meshes.map(o=>Array.from(o.geometry.attributes.position.array));const a=mergeTransformedHouse(T,mergeHouseGeometries,meshes,inv,{fast:false}),b=mergeTransformedHouse(T,mergeHouseGeometries,meshes,inv);try{for(const k of Object.keys(a.attributes))assert.deepEqual(new Uint8Array(a.attributes[k].array.buffer),new Uint8Array(b.attributes[k].array.buffer));assert.deepEqual(a.index?.array,b.index?.array);assert.deepEqual(meshes.map(o=>Array.from(o.geometry.attributes.position.array)),before);}finally{a.dispose();b.dispose();for(const o of meshes){o.geometry.dispose();o.material.dispose();}}}});

import {buildLegacy as buildHouseForParity} from 'pz/a11-b007-adapted.mjs';
test('A11 primitive template reuse preserves complete textureless house and collider schedule',()=>{const a=buildHouseForParity(false,{textures:false,primitiveReuse:false},840111),b=buildHouseForParity(false,{textures:false,primitiveReuse:true},840111);try{const A=[],B=[];a.group.traverse(o=>A.push(o));b.group.traverse(o=>B.push(o));assert.equal(A.length,B.length);assert.ok(b.textureBuildStats.primitiveHits>0);for(let i=0;i<A.length;i++){const x=A[i],y=B[i];assert.equal(x.name,y.name);assert.deepEqual(x.matrix.elements,y.matrix.elements);if(!x.isMesh)continue;for(const k of Object.keys(x.geometry.attributes)){const p=x.geometry.attributes[k].array,q=y.geometry.attributes[k].array;assert.deepEqual(new Uint8Array(p.buffer,p.byteOffset,p.byteLength),new Uint8Array(q.buffer,q.byteOffset,q.byteLength));}assert.deepEqual(x.geometry.index?.array,y.geometry.index?.array);}assert.deepEqual(a.serialize(),b.serialize());}finally{a.dispose();b.dispose();}});

import {batchStaticHouse} from 'pz/opt-mesh.mjs';
test('whole house batching preserves complete node and collision data versus clone path',()=>{const a=buildHouseForParity(false,{textures:false},840111),b=buildHouseForParity(false,{textures:false},840111);try{assert.deepEqual(batchStaticHouse(T,mergeHouseGeometries,a,{fast:false}),batchStaticHouse(T,mergeHouseGeometries,b));const A=[],B=[];a.group.traverse(o=>A.push(o));b.group.traverse(o=>B.push(o));assert.equal(A.length,B.length);for(let i=0;i<A.length;i++){const x=A[i],y=B[i];assert.equal(x.name,y.name);assert.deepEqual(x.matrix.elements,y.matrix.elements);if(x.isMesh){for(const k of Object.keys(x.geometry.attributes)){const p=x.geometry.attributes[k].array,q=y.geometry.attributes[k].array;assert.deepEqual(new Uint8Array(p.buffer,p.byteOffset,p.byteLength),new Uint8Array(q.buffer,q.byteOffset,q.byteLength));}assert.deepEqual(x.geometry.index?.array,y.geometry.index?.array);}}assert.deepEqual(a.serialize(),b.serialize());}finally{a.dispose();b.dispose();}});

import {prepareActorTemplates} from 'pz/actor-integration.mjs';
test('early actor preparation preserves sequential order, failure fallback and cancellation',async()=>{const calls=[],failures=[];let active=0,peak=0,clock=0;const result=await prepareActorTemplates({async load(id){calls.push(id);active++;peak=Math.max(peak,active);await Promise.resolve();active--;clock+=3;if(id==='infected')throw Error('fixture');}},['adventurer','infected','office'],{now:()=>clock,onFailure:id=>failures.push(id)});assert.deepEqual(calls,['adventurer','infected','office']);assert.equal(peak,1);assert.deepEqual(failures,['infected']);assert.deepEqual(result.loads.map(x=>x.ok),[true,false,true]);assert.equal(result.ms,9);let stop=false;const next=[];const c=await prepareActorTemplates({async load(id){next.push(id);stop=true;throw Error('disposed');}},['adventurer','infected'],{now:()=>0,cancelled:()=>stop,onFailure:()=>assert.fail('cancelled callback')});assert.deepEqual(next,['adventurer']);assert.equal(c.cancelled,true);});

import {auditScene} from 'pz/geometry-audit.mjs';
test('geometry audit validates shared position data even after an optional attribute and reuses index maxima safely',()=>{const scene=new T.Scene(),m=new T.MeshBasicMaterial(),a=new T.BufferGeometry(),b=new T.BufferGeometry(),raw=new Float32Array([0,0,0,NaN,0,0,0,0,0]);a.setAttribute('position',new T.BufferAttribute(new Float32Array(9),3));a.setAttribute('normal',new T.BufferAttribute(raw,3));b.setAttribute('position',new T.BufferAttribute(raw,3));scene.add(new T.Mesh(a,m),new T.Mesh(b,m));assert.throws(()=>auditScene(scene),/non-finite position/);raw[3]=0;const ix=new T.BufferAttribute(new Uint16Array([0,1,2]),1);a.setIndex(ix);b.setIndex(ix);const ok=auditScene(scene);assert.equal(ok.indexScans,1);assert.equal(ok.indexReuses,1);assert.equal(ok.finiteScans,2);a.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3));a.deleteAttribute('normal');ix.array[2]=3;assert.throws(()=>auditScene(scene),/index outside vertex range/);a.dispose();b.dispose();m.dispose();});


import {groupPortalPartitions} from 'pz/render-spatial.mjs';
test('coplanar partition grouping preserves exact portal decisions for authored building and edge cases',()=>{
 const occ=mxOccluders(buildShell()),groups=groupPortalPartitions(occ.partitions);
 assert.equal(groups.reduce((n,g)=>n+g.walls.length,0),occ.partitions.length);
 assert.ok(groups.length<=occ.partitions.length);
 for(const g of groups)for(const w of g.walls){assert.equal(w[0],g.axis);assert.equal(w[1],g.plane);}
 let seed=90210;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const samples=12000;
 for(let i=0;i<samples;i++){
  const eye=[rnd()*40-20,rnd()*20-2,rnd()*40-20],min=[rnd()*40-20,rnd()*20-2,rnd()*40-20],max=min.map(x=>x+rnd()*4);
  const box={min,max};assert.equal(mxPortalOccluded(eye,box,occ,groups),mxPortalOccluded(eye,box,occ));
 }
 const walls=[[0,0,-8,-2,0,4],[0,0,2,8,0,4],[2,0,-8,-2,0,4],[0,.000001,-8,-2,0,4]];
 const synthetic={walls:[],slabs:[],partitions:walls},g=groupPortalPartitions(walls);
 assert.equal(g.length,3);
 for(const z of [-5,0,5])for(const offset of [-.12000001,-.12,-.11999999,0,.11999999,.12,.12000001]){
  const eye=[-2,2,z],box={min:[offset,1.9,z-.05],max:[offset+.1,2.1,z+.05]};
  assert.equal(mxPortalOccluded(eye,box,synthetic,g),mxPortalOccluded(eye,box,synthetic));
 }
 // Do not merge adjoining rectangles into a solid that would cover a gap.
 assert.equal(mxPortalOccluded([-2,2,0],{min:[2,1.9,-.05],max:[2.1,2.1,.05]},synthetic,g),false);
});


test('two-depth portal projection retains every distinct corner result at precision boundaries',()=>{
 function reference(eye,b,plane,axis,u,v,margin=.12){
  const side=Math.sign(eye[axis]-plane);if(Math.abs(eye[axis]-plane)<margin)return null;
  if(side>0?b.max[axis]>=plane-margin:b.min[axis]<=plane+margin)return null;
  let loU=Infinity,hiU=-Infinity,loV=Infinity,hiV=-Infinity;
  for(let i=0;i<8;i++){const A=(i&(1<<axis)?b.max:b.min)[axis],B=(i&(1<<u)?b.max:b.min)[u],C=(i&(1<<v)?b.max:b.min)[v];if((A-plane)*side>=-margin)return null;const t=(plane-eye[axis])/(A-eye[axis]);if(!(t>0&&t<1))return null;const U=eye[u]+(B-eye[u])*t,V=eye[v]+(C-eye[v])*t;loU=Math.min(loU,U);hiU=Math.max(hiU,U);loV=Math.min(loV,V);hiV=Math.max(hiV,V);}
  return [loU-margin,hiU+margin,loV-margin,hiV+margin];
 }
 let seed=34021;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<20000;i++){
  const axis=i%3,u=(axis+1)%3,v=(axis+2)%3,eye=Array.from({length:3},()=>rnd()*30-15),min=Array.from({length:3},()=>rnd()*30-15),max=min.map(x=>x+rnd()*4),plane=rnd()*12-6,b={min,max};
  assert.deepEqual(projectedRange(eye,b,plane,axis,u,v),reference(eye,b,plane,axis,u,v));
 }
 for(const margin of [0,.12,1e-10])for(const d of [-.1200000001,-.12,-.1199999999,0,.1199999999,.12,.1200000001,1,1e150])for(const y of [-0,0,1e-150,1e150]){
  const e=[-2,y,0],b={min:[d,-0,-.1],max:[d,0,.1]};
  for(const [a,u,v] of [[0,1,2],[0,0,2],[0,1,1]])assert.deepEqual(projectedRange(e,b,0,a,u,v,margin),reference(e,b,0,a,u,v,margin));
 }
});


import {partitionIndexBins,buildPackedSpatialPlan} from 'pz/render-spatial.mjs';
test('numeric spatial lookup preserves exact cell, material and triangle encounter order',()=>{
 function reference(p,ix,ranges,cell){
  const bins=new Map();for(const r of ranges)for(let i=r.start;i<r.start+r.count;i+=3){
   const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2),x=Math.floor((p.getX(a)+p.getX(b)+p.getX(c))/(3*cell)),z=Math.floor((p.getZ(a)+p.getZ(b)+p.getZ(c))/(3*cell)),key=x+':'+z;let q=bins.get(key);if(!q)bins.set(key,q=new Map());let v=q.get(r.materialIndex);if(!v)q.set(r.materialIndex,v=[]);v.push(a,b,c);
  }return [...bins].map(([key,m])=>[key,[...m]]);
 }
 let seed=76543;const rnd=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const pointCount=900,indexCount=12000,bytes=new ArrayBuffer(pointCount*24+indexCount*4),p=new Float64Array(bytes,0,pointCount*3),ix=new Uint32Array(bytes,pointCount*24,indexCount);
 for(let i=0;i<p.length;i++)p[i]=(rnd()-.5)*80;
 for(let i=0;i<ix.length;i++)ix[i]=Math.floor(rnd()*pointCount);
 const positions={getX:i=>p[i*3],getZ:i=>p[i*3+2]},indices={getX:i=>ix[i]},ranges=[{start:0,count:3000,materialIndex:2},{start:3000,count:3000,materialIndex:0},{start:6000,count:6000,materialIndex:2}];
 for(const cell of [8,12,32,128]){
  const expected=reference(positions,indices,ranges,cell);
  const actual=[...partitionIndexBins(positions,indices,ranges,cell)].map(([key,m])=>[key,[...m]]);
  assert.deepEqual(actual,expected);
  const packed=buildPackedSpatialPlan(bytes,{pointCount,indexCount,cell,ranges}).map(([key,m])=>[key,m.map(([mat,arr])=>[mat,[...arr]])]);
  assert.deepEqual(packed,expected.length<2||expected.length>256?[]:expected);
 }
});


import {a11PortalOccluders,createA11PortalCull} from 'pz/render-spatial.mjs';
test('A11 portal uses only solid wall segments and preserves gaps, action ancestors and shadow casters',()=>{
 const solid=(z,d)=>({name:'COL_facade',type:'static',center:[0,2,z],halfExtents:[.12,2,d]});
 const descriptors=[solid(-2,1),solid(2,1),{...solid(0,1),name:'COL_door'},{...solid(0,1),type:'dynamic'}];
 const occ=a11PortalOccluders(descriptors);assert.equal(occ.partitions.length,2);
 const group=new T.Group(),interior=new T.Group();group.add(interior);
 const g=new T.BoxGeometry(.12,.12,.12),m=new T.MeshBasicMaterial();
 const put=(parent,z)=>{const o=new T.Mesh(g,m);o.position.set(2,2,z);parent.add(o);return o;};
 const hidden=put(interior,-2),throughDoor=put(interior,0),caster=put(interior,2);caster.castShadow=true;
 const moving=new T.Group();moving.userData.action={};interior.add(moving);const interactive=put(moving,-2);
 const hvr=new T.Group();hvr.userData.hvrVisual=true;interior.add(hvr);const replacement=put(hvr,-2);
 const house={group,local:(...p)=>p,colliderDescriptors:descriptors,model:{zones:{Interior_L0:interior},moves:[],circuits:[]}};
 const camera=new T.PerspectiveCamera();camera.position.set(-2,2,-2);
 // Straight through the negative-z segment; other geometry need not be hidden.
 const c=createA11PortalCull(T,house);
 try{assert.equal(c.stats.eligible,3);c.begin(camera,true,false);assert.equal(hidden.visible,false);assert.equal(interactive.visible,true);assert.equal(replacement.visible,true);c.end();assert.equal(hidden.visible,true);
 camera.position.set(-2,2,0);c.begin(camera,true,false);assert.equal(throughDoor.visible,true);c.end();
 camera.position.set(-2,2,2);c.begin(camera,true,true);assert.equal(caster.visible,true);c.end();c.begin(camera,true,false);assert.equal(caster.visible,false);c.end();assert.equal(caster.visible,true);
 }finally{c.dispose();g.dispose();m.dispose();}
});


test('A11 pair batching preserves transforms, material identity and independently controlled objects',()=>{
 const group=new T.Group(),zone=new T.Group(),moving=new T.Group();group.add(zone);zone.add(moving);moving.userData.action={label:'door'};
 const material=new T.MeshStandardMaterial(),g=new T.BoxGeometry(1,1,1);g.clearGroups();
 const a=new T.Mesh(g,material),b=new T.Mesh(g,material),door=new T.Mesh(g,material),fixture=new T.Mesh(g,material);
 a.position.set(1,0,1);b.position.set(2,0,1);door.position.set(3,0,1);fixture.position.set(4,0,1);zone.add(a,b,fixture);moving.add(door);
 const before=new T.Box3().setFromObject(group),house={group,zones:{Interior_L0:zone},moves:[{root:moving}],circuits:[{fixtures:[fixture]}]};
 const stats=batchStaticHouse(T,mergeHouseGeometries,house);assert.equal(stats.pairBatches,1);assert.equal(stats.savedSubmissions,1);
 const merged=zone.children.find(o=>o.name.startsWith('VIS_OPT_A11_'));assert.ok(merged);assert.equal(merged.material,material);assert.equal(merged.geometry.index.count,g.index.count*2);
 assert.equal(door.parent,moving);assert.equal(fixture.parent,zone);assert.deepEqual(new T.Box3().setFromObject(group),before);
 assert.equal(a.parent,null);assert.equal(b.parent,null);merged.geometry.dispose();g.dispose();material.dispose();
});
test('A11 immutable material variants share identity while light fixtures and actions retain independent materials',()=>{
 const house=buildHouseForParity(false,{textures:false},840111);
 try{
  const legs=[],leaves=[],fixtures=house.circuits.flatMap(c=>c.fixtures);
  house.group.traverse(o=>{if(o.name==='VIS_table_leg')legs.push(o);if(o.isMesh&&o.material.side===T.DoubleSide&&o.geometry.attributes.position&&!o.geometry.attributes.uv&&o.material.name==='leaf')leaves.push(o);});
  assert.ok(legs.length>=4);assert.equal(new Set(legs.map(o=>o.material)).size,1);assert.equal(legs[0].material.roughness,.38);assert.equal(legs[0].material.metalness,.62);
  if(leaves.length>1)assert.equal(new Set(leaves.map(o=>o.material)).size,1);
  assert.equal(new Set(fixtures.map(o=>o.material)).size,fixtures.length);
  const before=house.serialize();const stats=batchStaticHouse(T,mergeHouseGeometries,house);assert.ok(stats.savedSubmissions>0);assert.deepEqual(house.serialize(),before);
 }finally{house.dispose();}
});


test('single-material face groups batch full topology but preserve partial draws and independent material arrays',()=>{
 const root=new T.Group(),zone=new T.Group();root.add(zone);
 const m=new T.MeshStandardMaterial(),g=new T.BoxGeometry(1,1,1),partial=g.clone();partial.setDrawRange(0,6);
 const a=new T.Mesh(g,m),b=new T.Mesh(g,m),c=new T.Mesh(partial,m),d=new T.Mesh(g,Array(6).fill(m));
 a.position.x=1;b.position.x=2;c.position.x=3;d.position.x=4;zone.add(a,b,c,d);
 const house={group:root,zones:{Interior_L0:zone},moves:[],circuits:[]};
 assert.equal(batchStaticHouse(T,mergeHouseGeometries,house,{singleMaterialGroups:false}).removedMeshes,0);
 const stats=batchStaticHouse(T,mergeHouseGeometries,house);assert.equal(stats.groupedSources,2);assert.equal(stats.savedSubmissions,1);
 const merged=zone.children.find(o=>o.name.startsWith('VIS_OPT_A11_'));assert.equal(merged.geometry.index.count,g.index.count*2);
 assert.equal(merged.material,m);assert.equal(merged.geometry.drawRange.start,0);assert.equal(merged.geometry.drawRange.count,Infinity);
 assert.equal(c.parent,zone);assert.equal(d.parent,zone);assert.equal(a.parent,null);assert.equal(b.parent,null);
 merged.geometry.dispose();g.dispose();partial.dispose();m.dispose();
});


test('A11 shared reflected parent preserves batch winding but opposite relative reflections remain excluded',()=>{
 const root=new T.Group(),zone=new T.Group();root.scale.x=-1;root.add(zone);
 const material=new T.MeshStandardMaterial(),g=new T.BoxGeometry(1,1,1);
 const a=new T.Mesh(g,material),b=new T.Mesh(g,material),opposite=new T.Mesh(g,material);
 a.position.x=1;b.position.x=2;opposite.position.x=3;opposite.scale.x=-1;zone.add(a,b,opposite);
 const before=new T.Box3().setFromObject(root),house={group:root,zones:{Interior_L0:zone},moves:[],circuits:[]};
 const stats=batchStaticHouse(T,mergeHouseGeometries,house);assert.equal(stats.savedSubmissions,1);assert.equal(stats.groupedSources,2);
 const merged=zone.children.find(o=>o.name.startsWith('VIS_OPT_A11_'));assert.ok(merged);assert.equal(opposite.parent,zone);
 assert.deepEqual(new T.Box3().setFromObject(root),before);
 assert.equal(merged.geometry.index.count,2*g.index.count);merged.geometry.dispose();g.dispose();material.dispose();
});


test('A11 portal proves distant district views while rejecting out-of-district eyes',()=>{
 const group=new T.Group(),interior=new T.Group();group.add(interior);
 const g=new T.BoxGeometry(.12,.12,.12),m=new T.MeshBasicMaterial(),target=new T.Mesh(g,m);
 target.position.set(2,2,0);interior.add(target);
 const house={group,local:(...p)=>p,colliderDescriptors:[{name:'COL_facade',type:'static',center:[0,2,0],halfExtents:[.12,2,2]}],model:{zones:{Interior_L0:interior},moves:[],circuits:[]}};
 const cam=new T.PerspectiveCamera();cam.position.set(-80,2,0);
 const c=createA11PortalCull(T,house);
 try{c.begin(cam,true,false);assert.equal(c.stats.proofs,1);assert.equal(target.visible,false);c.end();
 cam.position.set(-130,2,0);c.begin(cam,true,false);assert.equal(c.stats.eyeRejected,1);assert.equal(target.visible,true);c.end();}
 finally{c.dispose();g.dispose();m.dispose();}
});


import {a09PortalOccluders,createA09PortalCull} from 'pz/render-spatial.mjs';
test('A09 portal uses solid masonry only and restores visibility in cutaway mode',()=>{
 const group=new T.Group(),level=new T.Group(),upper=new T.Group();level.name='VIS_LEVEL_0';upper.name='VIS_LEVEL_1';group.add(level,upper);
 const root=new T.Group();level.add(root);const g=new T.BoxGeometry(.12,.12,.12),m=new T.MeshBasicMaterial();
 const hidden=new T.Mesh(g,m),gap=new T.Mesh(g,m);hidden.position.set(2,2,-2);gap.position.set(2,2,0);root.add(hidden,gap);
 const model={colliders:[{mat:'stucco',x:0,y:2,z:-2,w:.24,h:4,d:2},{mat:'glass',x:0,y:2,z:0,w:.08,h:4,d:2},{mat:'furniture',x:0,y:2,z:2,w:.2,h:4,d:2}]};
 assert.equal(a09PortalOccluders(model).partitions.length,1);
 const pilot=createA09PortalCull(T,{group,model},[{id:'A09:fixture',object:root}],(...p)=>p),cam=new T.PerspectiveCamera();cam.position.set(-2,2,-2);
 try{pilot.begin(cam,true,false);assert.equal(hidden.visible,false);pilot.end();cam.position.set(-2,2,0);pilot.begin(cam,true,false);assert.equal(gap.visible,true);pilot.end();cam.position.set(-2,2,-2);upper.visible=false;pilot.begin(cam,true,false);assert.equal(hidden.visible,true);assert.equal(pilot.stats.eyeRejected,1);pilot.end();}
 finally{pilot.dispose();g.dispose();m.dispose();}
});

test('frustum deferred portal proof recomputes on rotation and restores stale transforms and shadows',()=>{
 const root=new T.Group(),g=new T.BoxGeometry(.2,.2,.2),m=new T.MeshBasicMaterial(),a=new T.Mesh(g,m);a.position.set(2,2,0);root.add(a);
 const cam=new T.PerspectiveCamera(60,1,.1,100);cam.position.set(-2,2,0);cam.lookAt(-5,2,0);cam.updateMatrixWorld();
 const c=createMXPortalCull(T,{localPoint:(...p)=>p,model:{}},[root],{customOccluders:{walls:[],slabs:[],partitions:[[0,0,-3,3,0,4]]},eyeAllowed:()=>true,frustumProofs:true});
 try{c.begin(cam,true,false);assert.equal(a.visible,true);assert.equal(c.stats.targetProofs,0);assert.equal(c.stats.frustumDeferred,1);cam.lookAt(2,2,0);c.begin(cam,true,false);assert.equal(a.visible,false);assert.equal(c.stats.targetProofs,1);c.end();a.castShadow=true;c.begin(cam,true,true);assert.equal(a.visible,true);assert.equal(c.stats.shadowDeferred,1);c.begin(cam,true,false);assert.equal(a.visible,false);c.end();a.position.z=.5;root.updateMatrixWorld(true);c.begin(cam,true,false);assert.equal(a.visible,true);assert.equal(c.stats.staleSkipped,1);}finally{c.dispose();g.dispose();m.dispose();}
});

import {captureResourceInventory} from 'pz/render-spatial.mjs';
test('resource audit counts shared resources globally once but keeps inclusive ownership',()=>{
 const scene=new T.Scene(),a=new T.Group(),b=new T.Group(),g=new T.BoxGeometry(1,1,1),t=new T.DataTexture(new Uint8Array(16),2,2),m=new T.MeshBasicMaterial({map:t});scene.add(a,b);a.add(new T.Mesh(g,m));b.add(new T.Mesh(g,m));const r=captureResourceInventory(T,scene,new Map([[a,'A09'],[b,'A11']]),{info:{memory:{geometries:1,textures:1},programs:[]}});
 assert.equal(r.global.geometries,1);assert.equal(r.global.materials,1);assert.equal(r.global.textures,1);assert.equal(r.owners.A09.geometryBufferBytes,r.owners.A11.geometryBufferBytes);assert.equal(r.global.geometryBufferBytes,r.owners.A09.geometryBufferBytes);g.dispose();m.dispose();t.dispose();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from '../game/src/vendor/three.mjs';
import {VARIANTS,PRESETS,JOINTS,generateGarment,generateMannequin,createRig,createMaterialPool,createSkinnedAsset,buildOutfit,previewPose,serializeOutfit,restoreOutfit} from '../game/src/assets/characters/clothing/civilian-clothing-r01.mjs';
test('96 deterministic geometry configurations; 288 LOD buffers and normalized skin weights',()=>{
 assert.equal(VARIANTS.length,96);const signatures=new Set();
 for(const v of VARIANTS){let prev=Infinity;for(let lod=0;lod<3;lod++){const g=generateGarment(v.id,{lod});assert.ok(g.triangles<=prev);prev=g.triangles;for(const b of Object.values(g.parts)){const n=b.position.length/3;assert.ok(b.position.every(Number.isFinite));assert.equal(b.uv.length,n*2);assert.equal(b.skinWeight.length,n*4);assert.ok(b.index.every(i=>Number.isInteger(i)&&i>=0&&i<n));assert.ok(b.skinIndex.every(i=>i>=0&&i<JOINTS.length));for(let j=0;j<n;j++)assert.ok(Math.abs(b.skinWeight.slice(j*4,j*4+4).reduce((a,b)=>a+b,0)-1)<1e-5);}if(lod===0){const sig=JSON.stringify(Object.values(g.parts).map(b=>[b.position,b.index]));assert.ok(!signatures.has(sig));signatures.add(sig);assert.deepEqual(g,generateGarment(v.id));}}}
 assert.equal(signatures.size,96);
});
test('actual Three.js r170, shared skinning and disposal',()=>{
 const pool=createMaterialPool(T);try{for(const v of VARIANTS){const r=createRig(T),h=createSkinnedAsset(T,generateGarment(v.id,{lod:1}),r,pool);try{r.group.updateMatrixWorld(true);r.skeleton.update();for(const mesh of h.group.children){assert.ok(mesh.isSkinnedMesh);assert.equal(mesh.skeleton,r.skeleton);const p=mesh.geometry.attributes.position;for(let i=0;i<p.count;i+=Math.max(1,Math.floor(p.count/23))){const q=new T.Vector3().fromBufferAttribute(p,i),d=q.clone();mesh.applyBoneTransform(i,d);assert.ok(d.distanceTo(q)<1e-5);}}previewPose(r,'crouch',.37,1);r.group.updateMatrixWorld(true);r.skeleton.update();for(const mesh of h.group.children){const i=Math.floor(mesh.geometry.attributes.position.count/2),q=new T.Vector3().fromBufferAttribute(mesh.geometry.attributes.position,i);mesh.applyBoneTransform(i,q);assert.ok([q.x,q.y,q.z].every(Number.isFinite));}}finally{h.dispose();r.skeleton.dispose();}}
 const r=createRig(T),o=buildOutfit(PRESETS[2].items,{lod:1}),hs=[generateMannequin(o.garments),...o.garments].map(g=>createSkinnedAsset(T,g,r,pool));try{assert.ok(hs.every(h=>h.group.children.every(o=>o.skeleton===r.skeleton)));}finally{hs.forEach(h=>h.dispose());r.skeleton.dispose();}
 assert.equal(pool.stats().materials,0);}finally{pool.dispose();}
});
test('16 outfit recipes, persistence, duplicate slot rejection, hood conflict',()=>{
 for(const p of PRESETS){const o=buildOutfit(p.items,{lod:1});assert.deepEqual(restoreOutfit(serializeOutfit(o)).items,o.items);}
 assert.throws(()=>buildOutfit(['TF-01','LS-01']),/Duplicate/);
 assert.equal(buildOutfit(['HD-02','CP-01'],{hood:'up'}).garments[0].config.hood,'down');
});

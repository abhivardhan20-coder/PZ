import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {sampleGround} from 'pz/deps/terrain-three.mjs';
import {planAlphaWest,createAlphaWest} from 'pz/alpha-west.mjs';
import {auditScene} from 'pz/geometry-audit.mjs';
import {cameraBox,createVolumeIndex} from 'pz/survival-motion-core.mjs';
const ground=sampleGround,zone=(x,n)=>globalThis.HZ100A01.zone(x,n);
test('Alpha West uses the actual graded northwest site and ten legal woodland placements',()=>{
 const p=planAlphaWest({ground,zone});assert.equal(p.model.position[1],2.405);assert.equal(p.placements.length,10);assert.equal(p.cameraColliders.length,80);assert.equal(p.treeColliders.length,10);
 assert.equal(new Set([...p.cameraColliders,...p.treeColliders].map(c=>c.id)).size,90);
 assert.ok(p.placements.every(q=>q.x<11&&zone(q.x,-q.z)===0&&Math.abs(q.z+50)>6));
 for(const q of p.placements)assert.ok(p.placements.every(r=>r===q||Math.hypot(q.x-r.x,q.z-r.z)>5));
 let foot=[15,ground(15,82),-82];for(let i=0;i<160;i++){const next=p.walk([15,foot[1],foot[2]+.05],ground(15,-foot[2]-.05));assert.ok(next,'front entry blocked at step '+i);foot=next;}
 assert.ok(Math.abs(foot[1]-2.555)<1e-9);assert.ok(Math.abs(foot[2]+74)<1e-9);
 assert.equal(p.walk([10,2.555,-75],ground(10,75)),null);
 const index=createVolumeIndex(p.cameraColliders.map(c=>cameraBox(c.id,c.position,c.size,c.yaw,c.opaque)));
 assert.ok(index.sweep([15,4,-75],[-6,0,0],.02).fraction<1,'wall sweep must hit');
 assert.ok(index.sweep([15,4,-82],[0,0,7],.02).fraction>.95,'open entrance sweep must clear');
 assert.throws(()=>planAlphaWest({ground:()=>0,zone:()=>1}),/verified level/);
});
test('native house and woodland actual Three r170 buffers, bounds, LOD and disposal',()=>{
 const p=createAlphaWest(T,{ground,zone});try{
  const row=p.report();assert.equal(row.house.meshes,28);assert.equal(row.house.triangles,8336);assert.equal(row.woodland.trees,10);assert.ok(row.woodland.triangles>0&&row.woodland.triangles<100000);
  const result=auditScene(p.group,{deep:true});assert.ok(result.meshes>=48);assert.ok(result.instances>=10);
  const bounds=row.house.bounds;assert.ok(bounds[0][0]>9&&bounds[1][0]<21);
  p.update(.016,{x:4,z:-77},{wetness:.4},'low');assert.ok(p.report().woodland.batches>0);
 }finally{p.dispose();p.dispose();}assert.equal(p.group.children.length,0);
});

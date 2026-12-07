import test from 'node:test';
import assert from 'node:assert/strict';
import {buildShell,layout,supportAt,canOccupy,slabHeadroom} from 'pz/a10-core.mjs';
const m=buildShell();
test('A10 stair and landing support, headroom and guard coverage',()=>{
 assert.equal(m.treads.length,72);assert.equal(m.stairLandings.length,6);
 for(const t of m.treads){assert.ok(Math.abs(supportAt(m,t.x,t.z,t.y)-t.y)<1e-8,'tread support');assert.ok(slabHeadroom(m,t.x,t.y,t.z)>=1.75,'tread headroom '+JSON.stringify(t));assert.ok(canOccupy(m,t.x,t.y,t.z),'tread center blocked '+JSON.stringify(t));}
 for(let i=0;i<3;i++){const y=(layout.levels[i]+layout.levels[i+1])/2;for(let x=8.56;x<=10.57;x+=.05){assert.ok(Math.abs(supportAt(m,x,7.16,y)-y)<1e-8);assert.ok(canOccupy(m,x,y,7.16),'half landing blocked '+x);assert.ok(slabHeadroom(m,x,y,7.16)>=1.75);}}
 for(const b of m.boxes.filter(b=>b.material==='stairNose'))assert.ok(m.treads.some(t=>Math.abs(t.x-b.x)<1e-8&&Math.abs(t.y+.002-(b.y+b.h/2))<1e-8&&Math.abs(t.z-b.z)<.16));
});
test('upper passage, furniture, original footprint and room purposes',()=>{
 assert.equal(m.furnishedRooms.length,3);assert.equal(m.roomPrograms.length,3);
 for(const y of layout.levels.slice(2)){assert.ok(canOccupy(m,4.8,y,3.18));assert.ok(!canOccupy(m,3.0,y,3.18));assert.ok(!canOccupy(m,6.65,y,3.18));}
 const bed=m.colliders.find(b=>b.material==='interiorOak'&&Math.abs(b.x-3)<1e-8&&Math.abs(b.z+3.5)<1e-8);assert.ok(bed);assert.equal(bed.yaw,0);assert.ok(!canOccupy(m,3,3.8,-3.5));assert.ok(canOccupy(m,3.9,3.8,-.25));assert.ok(canOccupy(m,-4.4,3.8,-.25));
 const tables=m.hvrSlots.filter(s=>s.kind==='table'),seats=m.hvrSlots.filter(s=>s.kind==='sofa'||s.kind==='chair');assert.equal(tables.length,1);assert.equal(seats.length,7);assert.ok(tables.every(s=>s.procedural&&s.size[1]<.5));assert.ok(seats.every(s=>s.procedural&&Math.abs(s.size[1]-.88)<1e-8&&s.boxIds.length>8));
 for(const b of m.boxes){assert.ok([b.x,b.y,b.z,b.w,b.h,b.d,b.yaw].every(Number.isFinite));assert.ok(Math.min(b.w,b.h,b.d)>0);}
});

import * as THREE from 'three';
import {createAsset} from 'pz/a10-three.mjs';
import {a10StairRoute} from 'pz/procedural-recipes.mjs';
import {beveledBox} from 'pz/interior-kit.mjs';
test('compact bevel retains bounds and reduces tessellation; assembled A10 traversal',()=>{
 const old=beveledBox(THREE,.7,.4,.3,.012),next=beveledBox(THREE,.7,.4,.3,.012,3);
 old.computeBoundingBox();next.computeBoundingBox();assert.ok(old.boundingBox.equals(next.boundingBox));
 assert.equal(old.index.count/3,192);assert.equal(next.index.count/3,108);assert.ok([...next.attributes.normal.array].every(Number.isFinite));old.dispose();next.dispose();
 const asset=createAsset({textures:false},840110,{THREE,terrain:{sampleGround:()=>0}});
 try{
  const route=a10StairRoute(asset.model.navigationTopology);assert.deepEqual(route,[[10.57,2.77],[10.57,7.16],[8.56,7.16],[8.56,2.77],[10.57,2.77],[10.57,7.16],[8.56,7.16],[8.56,2.77],[10.57,2.77],[10.57,7.16],[8.56,7.16],[8.56,2.77]]);
  let p=asset.worldPoint(route[0][0],.02,route[0][1]),samples=0;
  function go(points){for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i],steps=Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/.04);for(let j=1;j<=steps;j++){const t=j/steps,x=a[0]+(b[0]-a[0])*t,z=a[1]+(b[1]-a[1])*t,w=asset.worldPoint(x,p[1],z),q=asset.walk(w,0);assert.ok(q,'blocked at '+[x,p[1],z]);assert.ok(Math.abs(q[1]-p[1])<=.205+1e-8,'discontinuous support');p=q;samples++;}}}
  go(route);assert.ok(Math.abs(p[1]-10.2)<.001);go(route.slice().reverse());assert.ok(p[1]<.21);assert.ok(samples>1000);
  const stats=asset.geometryStats;assert.ok(stats.staticBatches>0&&stats.staticTriangles>0&&stats.boxTemplateHits>stats.boxTemplatesBuilt);console.log('A10 descriptor route samples:',samples,'static geometry:',JSON.stringify(stats));
 }finally{asset.dispose();}
});

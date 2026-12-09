import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../game/src/vendor/three.mjs';
import {WOODLAND_VARIANTS,createWoodlandStructure,buildWoodlandBuffers,createBlueprintWoodlandTree,selectWoodlandLOD,deriveWoodlandStump,sampleWoodlandPlacements,createWoodlandStaticBatch} from '../game/src/assets/vegetation/woodland-blueprint.mjs';

test('60 deterministic graphs with finite indexed geometry through all seasons and LODs',()=>{
 assert.equal(WOODLAND_VARIANTS.length,60);const signatures=new Set();
 for(const v of WOODLAND_VARIANTS){
  const g=createWoodlandStructure(v.id);assert.deepEqual(g,createWoodlandStructure(v.id));signatures.add(JSON.stringify(g.nodes.map(n=>n.points)));let prev=Infinity;
  for(let l=0;l<4;l++){
   const summer=buildWoodlandBuffers(g,l);assert.ok(summer.triangles<=prev);prev=summer.triangles;
   for(const s of ['spring','summer','autumn','winter']){
    const b=buildWoodlandBuffers(g,l,s);for(const a of [b.wood,b.leaf,b.cut]){assert.ok(a.position.every(Number.isFinite));assert.ok(a.index.every(i=>Number.isInteger(i)&&i>=0&&i<a.position.length/3));assert.equal(a.uv.length/2,a.position.length/3);assert.equal(a.color.length,a.position.length);}
    if(s==='winter')assert.equal(b.leaf.index.length,0);
   }
  }
 }
 assert.equal(signatures.size,60);
});
test('native Three.js factory, texture leases, bounds, disposal and LOD hysteresis',()=>{
 for(const id of ['T1-01','T2-01','T3-01','T4-01','T5-01','T6-01']){
  const g=createWoodlandStructure(id),a=createBlueprintWoodlandTree(THREE,{structure:g}),b=createBlueprintWoodlandTree(THREE,{structure:g,lod:1});
  try{
   assert.equal(a.structure,b.structure);assert.ok(a.group.isGroup);
   assert.ok(a.group.children.every(m=>m.isMesh&&m.geometry.isBufferGeometry&&m.geometry.index&&m.geometry.boundingSphere));
   assert.ok(a.group.children.every(m=>Array.from(m.geometry.attributes.normal.array).every(Number.isFinite)));
   assert.equal(a.group.children[0].material.map,b.group.children[0].material.map);
   a.setWind(1,.4);a.update(.016);assert.ok(a.stats.triangles>=b.stats.triangles);
   if(id==='T6-01')assert.ok(a.group.getObjectByName('VIS_Cut_Surface'));
   if(id==='T5-01')assert.equal(a.group.getObjectByName('VIS_Leaf_Crown'),undefined);
  }finally{a.dispose();a.dispose();b.dispose();}
 }
 assert.equal(selectWoodlandLOD(19,0),0);assert.equal(selectWoodlandLOD(21,0),1);assert.equal(selectWoodlandLOD(17,1),1);assert.equal(selectWoodlandLOD(15,1),0);
});

test('matching stump retains tree lineage, dimensions and cut cap',()=>{
 const g=createWoodlandStructure('T1-01'),s=deriveWoodlandStump(g,.55);
 assert.equal(s.seed,g.seed);assert.equal(s.diameter,g.diameter);assert.equal(s.barkSpecies,g.barkSpecies);assert.equal(s.height,.55);assert.ok(buildWoodlandBuffers(s).cut.index.length);
});
test('seeded placement honors exclusion/spacing; batch uses instances, chunk LOD and disposal',()=>{
 const opts={count:100,blocked:(x,z)=>x>45&&x<55},ps=sampleWoodlandPlacements(opts);assert.equal(ps.length,100);assert.deepEqual(ps,sampleWoodlandPlacements(opts));
 for(let i=0;i<ps.length;i++){assert.ok(ps[i].x<=45||ps[i].x>=55);for(let j=0;j<i;j++)assert.ok(Math.hypot(ps[i].x-ps[j].x,ps[i].z-ps[j].z)>=3);}
 const b=createWoodlandStaticBatch(THREE,{placements:ps});try{assert.equal(b.update({x:50,z:50},.016).trees,100);assert.ok(b.group.children.some(m=>m.isInstancedMesh));assert.equal(b.update({x:500,z:500},.016).trees,0);assert.ok(b.group.children.every(m=>!m.visible));}finally{b.dispose();b.dispose();}
});

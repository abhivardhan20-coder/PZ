import test from 'node:test';
import assert from 'node:assert/strict';
import * as api from '../game/src/runtime/hillview-blueprint.mjs';
import * as THREE from '../game/src/vendor/three.mjs';
function checks(api){
  const fail=m=>{throw new Error(m);};
  const yes=(v,m)=>{if(!v)fail(m);};
  const eq=(a,b,m)=>yes(JSON.stringify(a)===JSON.stringify(b),m+': '+JSON.stringify(a));
  const throws=(f,m)=>{let thrown=false;try{f();}catch{thrown=true;}yes(thrown,m);};
  const result=api.validateBlueprint();yes(result.ok,result.errors.join('; '));eq([result.districts,result.plots,result.roads],[9,14,8],'counts');
  eq(api.logicalToWorld(0,0,0,1),[0,0,-100],'NW origin');
  eq(api.logicalToWorld(100,100,0,1),[100,0,0],'SE corner');
  eq(api.worldToLogical(...api.logicalToWorld(21,25,4,2),2),[21,25,4],'coordinate round trip');
  throws(()=>api.logicalToWorld(1,2,0,0),'invalid scale');
  yes(!api.plotFit('B01',[12,16],1).fits,'existing apartment cannot fit 1m logical grid');
  yes(api.plotFit('B01',[12,16],2).fits,'apartment fits at 2m logical grid');
  yes(!api.plotFit('A01',[26.8,17.4],2).fits,'legacy house envelope cannot be silently scaled');
  const frame=api.makePlacementFrame('A01',{scale:2,groundAt:(x,n)=>x+n,quarterTurns:1,size:[8,6],clearance:0.5});
  eq(frame.origin,[42,193,-151],'ground sampler uses north-positive n');
  eq(frame.toLocal(frame.toWorld([2,3,5])),[2,3,5],'rotated round trip');
  eq(frame.direction([1,0,0]),[0,0,-1],'quarter-turn direction');
  eq(frame.worldAabb([-1,0,-2],[1,3,2]),{min:[40,193,-152],max:[44,196,-150]},'collider rotation');
  eq(frame.namespace('door'),'HVA:A01:door','stable new namespace');
  throws(()=>api.makePlacementFrame('A01',{scale:1,groundAt:()=>0,quarterTurns:0,size:[26.8,17.4]}),'reject oversized asset');
  throws(()=>api.makePlacementFrame('A01',{scale:2,groundAt:()=>NaN,size:[1,1]}),'reject invalid terrain');
  for(const size of [10,20]){
    const idx=api.createChunkIndex(size),cells=idx.cells(),owners=cells.flatMap(c=>c.owners);
    eq(owners.length,api.plots.length,'single ownership');
    eq(new Set(owners).size,api.plots.length,'no duplicates');
    for(const p of api.plots){const [a,b,c,d]=p.bounds;const x=(a+c)/2,z=(b+d)/2;yes(idx.queryPlots(x,z).includes(p.id),'center query '+p.id);eq(idx.at(x,z).id,idx.ownerOf(p.id),'owner '+p.id);}
    eq(idx.queryPlots(25,24),[],'half-open edge');
    eq(idx.at(100,10),null,'outside world');
    eq(idx.at(-1,0),null,'negative coordinate');
  }
  throws(()=>api.createChunkIndex(13),'invalid cell size');
}
test('Hillview blueprint: bounds, connectivity, orientation, scale, collider frame and chunks',()=>checks(api));
test('native Three.js source bounds audit is read-only and flags oversized models',()=>{const group=new THREE.Group();const geo=new THREE.BoxGeometry(12,3,16),mat=new THREE.MeshBasicMaterial();group.add(new THREE.Mesh(geo,mat));group.position.set(29,2,-74);const before=group.position.toArray();try{const report=api.auditExistingAssets(THREE,[{plotId:'B01',sourceId:'A09',group}],1);assert.equal(report.rows[0].fits,false);assert.deepEqual(report.rows[0].assetM,[12,16]);assert.deepEqual(group.position.toArray(),before);assert.equal(group.children.length,1);}finally{geo.dispose();mat.dispose();}});

import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {buildShell,layout,canOccupy,supportAt} from 'pz/a10-core.mjs';
import {createAsset as A10} from 'pz/a10-three.mjs';
import {createAsset as A15} from 'pz/a15-bakery-three.mjs';
import {createAsset as A16} from 'pz/a16-pharmacy-three.mjs';
test('reference fitout maintains room functions, circulation, and balcony access',()=>{const m=buildShell();assert.deepEqual(layout.levels,[0,3.8,7,10.2]);assert.equal(m.treads.length,72);for(const y of layout.levels.slice(1))for(let x=-10.5;x<=7;x+=.25)assert.ok(canOccupy(m,x,y,1.88),'hall '+[x,y]);assert.ok(canOccupy(m,-3.0,3.8,-7.85));assert.ok(canOccupy(m,-6.7,3.8,-1.5));assert.ok(m.boxes.some(q=>q.form==='cup'));assert.ok(m.boxes.some(q=>q.form==='leaf'));assert.ok(m.boxes.some(q=>q.form==='shade'));assert.ok(m.boxes.some(q=>q.form==='art'));assert.ok(m.tris.some(q=>q.material==='blueDrape'));assert.ok(m.boxes.some(q=>q.material==='handrailOak'));assert.equal(m.roomPolish[2].zones.includes('Linen store'),true);});
test('assembled A10, bakery and pharmacy geometry, power and save round-trip',()=>{const a=A10({textures:false},840110,{THREE:T,terrain:{sampleGround:()=>0}}),b=A15({textures:false},840115,{THREE:T,mixed:a}),p=A16({textures:false},840116,{THREE:T,mixed:a});
try{for(const asset of [a,b,p]){let meshes=0;asset.group.traverse(o=>{if(!o.isMesh)return;meshes++;assert.ok(o.geometry&&o.material);const pos=o.geometry.attributes.position;for(const x of pos.array)assert.ok(Number.isFinite(x));});assert.ok(meshes>0);}
for(const asset of [b,p]){asset.setPower(true);const s=asset.serialize();asset.setPower(false);asset.restore(s);assert.deepEqual(asset.serialize(),s);}
assert.ok(a.geometryStats.staticBatches<90);assert.ok(a.geometryStats.staticTriangles<135000);console.log('MX reference A10 geometry',JSON.stringify(a.geometryStats));}finally{p.dispose();b.dispose();a.dispose();}});

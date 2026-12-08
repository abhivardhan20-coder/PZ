import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {createGrass} from 'pz/nature-grass.mjs';
import {createPhysicsCore} from 'pz/nature-water-core.mjs';
const clamp=THREE.MathUtils.clamp;
class ReferenceTrail{
 constructor(size=384,extent=FIELD){this.size=size;this.extent=extent;this.data=new Uint8Array(size*size*4);this.active=new Map();this.dirty=false;for(let i=0;i<this.data.length;i+=4){this.data[i]=128;this.data[i+1]=128;this.data[i+3]=255;}this.texture=new THREE.DataTexture(this.data,size,size,THREE.RGBAFormat);this.texture.minFilter=this.texture.magFilter=THREE.LinearFilter;this.texture.needsUpdate=true;}
 stamp(x,z,vx,vz,radius=.72,strength=1){const s=this.size/this.extent,fx=(x+this.extent*.5)*s,fz=(z+this.extent*.5)*s,rr=radius*s;for(let j=Math.max(0,Math.floor(fz-rr));j<=Math.min(this.size-1,Math.ceil(fz+rr));j++)for(let i=Math.max(0,Math.floor(fx-rr));i<=Math.min(this.size-1,Math.ceil(fx+rr));i++){const dx=(i+.5-fx)/s,dz=(j+.5-fz)/s,d=Math.hypot(dx,dz);if(d>=radius)continue;const w=(1-d/radius)**.65*strength,inv=1/Math.max(d,.12),id=j*this.size+i;let a=this.active.get(id);if(!a){a=[0,0,0];this.active.set(id,a);}a[0]=clamp(a[0]*(1-w*.8)+(dx*inv*.85+vx*.15)*w,-1,1);a[1]=clamp(a[1]*(1-w*.8)+(dz*inv*.85+vz*.15)*w,-1,1);a[2]=Math.max(a[2],w);this.dirty=true;}}
 update(dt,recovery){if(!this.active.size&&!this.dirty)return;const decay=Math.exp(-dt*3/Math.max(.1,recovery));for(const [id,a] of this.active){a[0]*=decay;a[1]*=decay;a[2]*=decay;let i=id*4;if(a[2]<.014){this.active.delete(id);this.data[i]=this.data[i+1]=128;this.data[i+2]=0;}else{this.data[i]=Math.round(128+a[0]*127);this.data[i+1]=Math.round(128+a[1]*127);this.data[i+2]=Math.round(a[2]*255);}}this.texture.needsUpdate=true;this.dirty=false;}
 clear(){for(const id of this.active.keys()){let i=id*4;this.data[i]=this.data[i+1]=128;this.data[i+2]=0;}this.active.clear();this.texture.needsUpdate=true;this.dirty=false;}
 dispose(){this.texture.dispose();this.active.clear();}
}

test('grass trail exact byte and active state parity; unchanged texture uploads skipped',()=>{
 const grass=createGrass(THREE,{ground:()=>0,park:{model:{distance:()=>1,berm:{sample:()=>0}}},treeLayout:[]});
 const next=grass.trail,old=new ReferenceTrail(256,100);let seed=235,uploads=0;
 const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 try{for(let i=0;i<180;i++){
  if(i%7===0){const args=[random()*15-7.5,random()*15-7.5,random()*2-1,random()*2-1,.72,.85];old.stamp(...args);next.stamp(...args);}
  const dt=i%3===0?0:.1;old.update(dt,4);next.update(dt,4);
  assert.deepEqual(next.data,old.data);assert.deepEqual([...next.active],[...old.active]);
 }
 next.clear();old.clear();assert.deepEqual(next.data,old.data);
 const args=[0,0,.4,.2,.8,.85];next.stamp(...args);next.update(0,4);
 const version=next.texture.version;for(let i=0;i<30;i++)next.update(0,4);
 assert.equal(next.texture.version,version);uploads=old.texture.version-next.texture.version;
 console.log('Grass texture version delta (reference vs optimized):',uploads);
 }finally{grass.dispose();old.dispose();}
});
test('local wave visual sample remains equal to full sample through impulse, restore, reset',()=>{
 const field=createPhysicsCore().createLocalWaveField({resolution:64,parameters:{depth:.35,speed:1.4,damping:1.2,amp:.009,frequency:1.8}});
 const out=new Float64Array(4);let count=0;
 const check=()=>{for(let x=-2;x<=2;x+=.25)for(let z=-1;z<=1;z+=.25){const a=field.sampleSurface(x,z);field.sampleSurfaceVisual(x,z,out);assert.ok(Math.abs(a.height-out[0])<1e-12);for(let i=0;i<3;i++)assert.ok(Math.abs(a.normal[i]-out[i+1])<1e-12);count++;}};
 check();field.impulse({x:0,z:0,radius:.24,strength:.16,foamGain:.02});field.advance(30);check();const snap=field.snapshot();field.advance(8);field.restore(snap);check();field.reset();check();assert.equal(count,612);
});

test('grass LOD cache exactly retains instance counts and invalidates on horizontal camera or quality changes',()=>{const grass=createGrass(THREE,{ground:()=>0,park:{model:{distance:()=>1,berm:{sample:()=>0}}},treeLayout:[]});try{const camera=new THREE.Vector3(75,2,-25),snapshot=()=>grass.tiles.map(t=>[t.m.visible,t.gs.indexOf(t.m.geometry),t.m.geometry.instanceCount]);const first=grass.update(.016,camera,null,{},null,'low'),before=snapshot(),initial=grass.lodStats();for(let i=0;i<120;i++){camera.y+=.01;assert.deepEqual(grass.update(.016,camera,null,{},null,'low'),first);assert.deepEqual(snapshot(),before);}assert.equal(grass.lodStats().checks,initial.checks);assert.equal(grass.lodStats().hits,120);camera.x+=15;grass.update(.016,camera,null,{},null,'low');assert.equal(grass.lodStats().checks,initial.checks+initial.tiles);grass.update(.016,camera,null,{},null,'high');assert.equal(grass.lodStats().checks,initial.checks+2*initial.tiles);console.log('MX grass stationary checks avoided',initial.tiles*120);}finally{grass.dispose();}});

test('grass threshold safety radius skips movement recomputation without changing any tile LOD decision',()=>{const grass=createGrass(THREE,{ground:()=>0,park:{model:{distance:()=>1,berm:{sample:()=>0}}},treeLayout:[]});try{const camera=new THREE.Vector3(75.123,2,-25.456);for(let i=0;i<500;i++){camera.x+=.013;camera.z-=.009;const q=i<250?'medium':'low',near=q==='low'?11:16,mid=near+17,far=mid+23;const actual=grass.update(.016,camera,null,{},null,q);let drawn=0,tris=0;for(const t of grass.tiles){const d=Math.hypot(camera.x-t.cx,camera.z+t.cn),l=d<near?0:d<mid?1:2,visible=d<far+5;assert.equal(t.m.visible,visible);if(!visible)continue;assert.equal(t.m.geometry,t.gs[l]);const density=(q==='low'?.55:.68)*(l===0?1:l===1?.55:.22),n=Math.max(1,Math.floor(t.n*density));assert.equal(t.m.geometry.instanceCount,n);drawn+=n;tris+=n*t.gs[l].index.count/3;}assert.deepEqual(actual,{drawn,tris});}assert.ok(grass.lodStats().movementHits>0);console.log('Grass movement cache',JSON.stringify(grass.lodStats()));}finally{grass.dispose();}});

import {sampleWindBend,sampleGrassGust} from 'pz/wind-response.mjs';
test('GLSL Studies wind harmonic port: calm, periodic, signed recoil and bounded grass gust',()=>{assert.equal(sampleWindBend(2,5,0),0);assert.equal(sampleWindBend(2,0,1),0);assert.equal(sampleWindBend(NaN,5,1),0);let min=Infinity,max=-Infinity;for(let i=0;i<1000;i++){const t=i*.005,b=sampleWindBend(t,5,1);assert.ok(Number.isFinite(b));assert.ok(Math.abs(b-sampleWindBend(t+5,5,1))<1e-12);assert.ok(Math.abs(b*.4-sampleWindBend(t,5,.4))<1e-12);min=Math.min(min,b);max=Math.max(max,b);assert.equal(sampleGrassGust(t,1,'low'),0);const g=sampleGrassGust(t,1,'medium');assert.ok(g>=-.35&&g<=.65);}assert.ok(min<0&&max>.5);});
test('grass consumes shared gust without new geometry, draw calls or texture allocations',()=>{const g=createGrass(THREE,{ground:()=>0,park:{model:{distance:()=>1,berm:{sample:()=>0}}},treeLayout:[]});try{const cam=new THREE.Vector3(75,2,-25),u=g.tiles[0].m.material.uniforms,texture=u.trail.value,meshCount=g.group.children.length;g.update(.1,cam,null,{wind:1},null,'medium');assert.equal(u.gust.value,sampleGrassGust(.1,1,'medium'));const counts=g.tiles.map(t=>t.m.geometry.instanceCount);g.update(.1,cam,null,{wind:1},null,'medium');assert.equal(u.gust.value,sampleGrassGust(.2,1,'medium'));assert.deepEqual(g.tiles.map(t=>t.m.geometry.instanceCount),counts);assert.equal(u.trail.value,texture);assert.equal(g.group.children.length,meshCount);g.update(.1,cam,null,{wind:1},null,'low');assert.equal(u.gust.value,0);}finally{g.dispose();}});

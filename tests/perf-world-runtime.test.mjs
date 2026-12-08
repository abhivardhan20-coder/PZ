import test from 'node:test';
import assert from 'node:assert/strict';
import {cameraBox,createVolumeIndex} from '../game/src/runtime/survival-motion-core.mjs';
import {createFrameGovernor} from '../game/src/runtime/opt-runtime.mjs';
import {activeCells,createRegistry} from '../game/src/runtime/a35-registry.mjs';
const CELL=2.5;
function referenceIndex(boxes,dynamic=()=>[]){
  const buckets=new Map();
  for(const b of boxes){
    for(let i=Math.floor(b.lowX/CELL);i<=Math.floor(b.highX/CELL);i++){
      for(let j=Math.floor(b.lowZ/CELL);j<=Math.floor(b.highZ/CELL);j++){
        const key=i+','+j;
        let list=buckets.get(key);if(!list){list=[];buckets.set(key,list);}
        list.push(b);
      }
    }
  }
  const seen=new Set();
  function clip(origin,d,box,r,best){
    const x=origin[0]-box.p[0],z=origin[2]-box.p[2],c=box.c,s=box.s;
    const p=[c*x-s*z,origin[1]-box.p[1],s*x+c*z];
    const v=[c*d[0]-s*d[2],d[1],s*d[0]+c*d[2]];
    let near=0,far=best;
    for(let i=0;i<3;i++){
      const h=box.half[i]+r;
      if(Math.abs(v[i])<1e-10){if(Math.abs(p[i])>h)return best;continue;}
      const f=(-h-p[i])/v[i],g=(h-p[i])/v[i];
      near=Math.max(near,Math.min(f,g));far=Math.min(far,Math.max(f,g));
      if(near>far)return best;
    }
    // A player eye can begin within the inflated skin beside a wall. Motion
    // away from the nearest face is safe when the uninflated box is clear.
    if(near<=0&&r>0){
      let axis=-1,gap=0;
      for(let i=0;i<3;i++){
        const outside=Math.abs(p[i])-box.half[i];
        if(outside>gap){gap=outside;axis=i;}
      }
      if(axis!==-1&&p[axis]*v[axis]>0)return best;
    }
    return Math.min(best,near);
  }
  function sweep(origin,d,r=.17,opaqueOnly=false){
    const x=origin[0],z=origin[2],endX=x+d[0],endZ=z+d[2];
    const a=Math.floor((Math.min(x,endX)-r)/CELL),b=Math.floor((Math.max(x,endX)+r)/CELL);
    const f=Math.floor((Math.min(z,endZ)-r)/CELL),g=Math.floor((Math.max(z,endZ)+r)/CELL);
    let fraction=1,checks=0,id=null;
    seen.clear();
    function consider(box){
      if(opaqueOnly&&!box.opaque)return;
      checks++;
      const t=clip(origin,d,box,r,fraction);
      if(t<fraction){fraction=t;id=box.id;}
    }
    for(let i=a;i<=b;i++)for(let j=f;j<=g;j++)for(const box of buckets.get(i+','+j)??[]){
      if(seen.has(box))continue;seen.add(box);consider(box);
    }
    for(const box of dynamic(x,z,Math.hypot(d[0],d[2])+r))consider(box);
    return {fraction,checks,id};
  }
  return {sweep,boxCount:boxes.length};
}

test('volume index matches original fractions, tie order and candidate counts',()=>{
 let seed=123456;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),val=()=>random()*30-15;
 const boxes=Array.from({length:320},(_,i)=>cameraBox('b'+i,[val(),val(),val()],[random()*5+.01,random()*5+.01,random()*5+.01],val(),i%3!==0));
 boxes.push(cameraBox('tie-first',[0,0,0],[1,1,1]),cameraBox('tie-second',[0,0,0],[1,1,1]));
 const dyn=()=>[boxes[4],cameraBox('dynamic',[1,1,1],[.5,.5,.5],.2)];
 const old=referenceIndex(boxes,dyn),next=createVolumeIndex(boxes,dyn);
 for(let i=0;i<12000;i++){
  const p=[val(),val(),val()],d=[val(),val(),val()];if(i%5===0)d[i%3]=0;if(i%7===0)d[i%3]=1e-11;if(i%9===0)p.splice(0,3,...boxes[i%boxes.length].p);
  const r=i%4===0?0:random()*.6;
  assert.deepEqual(next.sweep(p,d,r,i%2===0),old.sweep(p,d,r,i%2===0));
 }
 assert.deepEqual(next.sweep([-1,0,0],[2,0,0],.17),old.sweep([-1,0,0],[2,0,0],.17));
});
test('adaptive governor lowers under load, recovers slowly, preserves explicit quality and ignores idle',()=>{
 const g=createFrameGovernor({minSamples:4,windowMs:100});let scale=1,now=0;
 const run=(gap,n,active=true,enabled=true,minimum=.65)=>{for(let i=0;i<n;i++){now+=gap;scale=g.update({now,gap,scale,active,enabled,minimum});}};
 run(35,50);assert.equal(scale,.65);run(16,120);assert.equal(scale,1);
 run(300,8,false);assert.equal(scale,1);run(1000,8);assert.equal(scale,1);
 run(40,40,true,false);assert.equal(scale,1);run(40,40,true,true,.55);assert.equal(scale,.55);
 assert.ok(g.stats().decisions>0);
});
test('district registry caches cell transitions but never exposes mutable internal list',()=>{
 const r=createRegistry([{group:{isObject3D:true,name:'test'}}]);
 for(let i=-100;i<=200;i+=2.5)for(let j=-100;j<=200;j+=12.5){const a=r.update(i,j);assert.deepEqual(a,activeCells(i,j));a.length=0;assert.deepEqual(r.cells,activeCells(i,j));}
});


import '../game/src/runtime/backdrop-core.js';
test('backdrop peak bins retain all exact influence candidates in original summation order',()=>{
 const {indexPeakInfluence}=globalThis.HZBackdrop;
 let seed=1702;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 const peaks=Array.from({length:150},(_,i)=>({id:i,x:rand()*88000-44000,w:1000+rand()*2100,d:rand()*22000,l:1000+rand()*1900}));
 const bins=indexPeakInfluence(peaks),exact=(p,x,d)=>Math.abs(x-p.x)<=p.w*3&&Math.abs(d-p.d)<=p.l*3;
 const points=Array.from({length:4000},()=>[rand()*120000-60000,rand()*30000]);
 for(const p of peaks)for(const sign of [-1,1])for(const e of [-1e-8,0,1e-8])points.push([p.x+sign*p.w*3+e,p.d]);
 for(let k=-30;k<=30;k++)for(const e of [-1e-8,0,1e-8])points.push([k*2048+e,10000]);
 for(const [x,d] of points)assert.deepEqual((bins.get(Math.floor(x/2048))??[]).filter(p=>exact(p,x,d)),peaks.filter(p=>exact(p,x,d)));
});


import {partitionBackdropGrid,reduceBackdropGrid} from '../game/src/runtime/opt-backdrop.mjs';
test('backdrop chunks preserve every indexed vertex attribute, triangle and edge stitch',()=>{
 const p=[],norm=[],co=[],idx=[],nx=8,rows=6;
 for(let j=0;j<=rows;j++)for(let i=0;i<=nx;i++){p.push((i-4)*1300,Math.sin(i+j)*20,-j*1300);norm.push(.1,1,.2);co.push(i/9,j/7,.5);}
 for(let j=0;j<rows;j++)for(let i=0;i<nx;i++){let a=j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;idx.push(a,b,c,b,d,c);}
 const source={name:'L3_MidMountains',p,norm,co,idx,nx,rows};
 const triangles=l=>Array.from({length:l.idx.length/3},(_,i)=>JSON.stringify(Array.from(l.idx.slice(i*3,i*3+3),v=>[...l.p.slice(v*3,v*3+3),...l.norm.slice(v*3,v*3+3),...l.co.slice(v*3,v*3+3)])));
 for(const layer of [source,{...source,idx:idx.slice(nx*6)},reduceBackdropGrid(source,2)]){
  const chunks=partitionBackdropGrid(layer);assert.ok(chunks.length>1);
  assert.deepEqual(chunks.flatMap(triangles).sort(),triangles(layer).sort());
  assert.ok(chunks.every(c=>c.idx.every(i=>i>=0&&i<c.p.length/3)));
 }
 const stitch={...source,edgeStitch:true};assert.equal(partitionBackdropGrid(stitch)[0],stitch);
});


test('backdrop worker edge table covers source grid, stitch and normal offsets',()=>{
 const B=globalThis.HZBackdrop,config={quality:'medium',blockSize:250,edgeXs:[0,.125,43.25,120,249.875,250],edgeHeight:x=>x*x/1300};
 const samples=B.captureEdgeSamples(config),map=new Map(samples);
 assert.equal(map.size,samples.length);for(const x of [0,25,75,125,175,225,250,...config.edgeXs])for(const q of [x,x-12,x+12])if(q>=0&&q<=250)assert.equal(map.get(q),config.edgeHeight(q));
 assert.ok(samples.every(([x,y])=>Number.isFinite(x)&&Number.isFinite(y)));
});


import {createChunkIndex,chunkDemand,createChunkCoordinator,createResourceLeases} from '../game/src/runtime/a35-registry.mjs';
test('spatial index covers negative coordinates and shared cell boundaries without duplicates',()=>{
 const rows=[{id:'negative',bounds:[-50,-25,0,0]},{id:'positive',bounds:[0,0,50,25]}];for(const cellSize of [25,50,100]){const index=createChunkIndex(rows,{cellSize});assert.deepEqual(index.query([0,0,0,0]).map(x=>x.id).sort(),['negative','positive']);assert.deepEqual(index.query([-49,-24,-1,-1]).map(x=>x.id),['negative']);assert.equal(index.manifest().cellSize,cellSize);assert.equal(index.query([500,500,501,501]).length,0);}
 assert.throws(()=>createChunkIndex([...rows,rows[0]]),/duplicate/);
});
test('predictive collision corridor and hysteresis protect fast traversal',()=>{
 const r={id:'ahead',bounds:[90,-5,115,5]},p={position:[0,0],velocity:[40,0],direction:[1,0]};assert.equal(chunkDemand(r,p).required,true);assert.equal(chunkDemand(r,{...p,velocity:[-40,0]}).required,false);
 const far={id:'far',bounds:[130,0,140,10]};assert.equal(chunkDemand(far,{position:[0,0],retained:true}).wanted,true);assert.equal(chunkDemand(far,{position:[0,0],retained:false}).wanted,false);
});
test('shared geometry/material leases dispose only on final release and preserve borrowed ownership',()=>{
 const l=createResourceLeases(),g={},m={};let disposed=0;const entries=[{resource:g,cpuBytes:12,gpuBytes:24,dispose:()=>disposed++},{resource:m,cpuBytes:0,gpuBytes:0,borrowed:true,dispose:()=>assert.fail('borrowed disposed')}];
 l.acquire('a',entries);l.acquire('b',entries);assert.equal(l.stats().cpuBytes,12);assert.throws(()=>l.acquire('a',entries),/Duplicate/);l.release('a');assert.equal(disposed,0);l.release('b');assert.equal(disposed,1);assert.equal(l.stats().resources,0);assert.equal(l.release('b'),false);
});
test('chunk coordinator respects dependency order, active protection and disposal order',()=>{
 const defs=[{id:'child',bounds:[0,0,25,25],deps:['parent']},{id:'parent',bounds:[0,0,25,25]}],mounts=[],releases=[];
 const c=createChunkCoordinator(defs,{build:d=>d.id,mount:(d,p)=>{mounts.push(p);return {cpuBytes:100,gpuBytes:100};},release:d=>releases.push(d.id),cpuBudget:1,gpuBudget:1});
 c.update([{id:'child',required:true}]);assert.deepEqual(mounts,['parent','child']);assert.equal(c.stats().states.ACTIVE,2);assert.equal(c.stats().overCPUBytes,199);
 c.update([]);assert.deepEqual(releases,['child']);c.update([]);assert.deepEqual(releases,['child','parent']);assert.equal(c.stats().resident,0);c.dispose();
 assert.throws(()=>createChunkCoordinator([{id:'cycle',bounds:[0,0,1,1],deps:['cycle']}],{build(){},mount(){},release(){}}),/cycle/);
});
test('cancelled speculative jobs cannot resurrect chunks; required fallback wins worker race',async()=>{
 const d={id:'a',bounds:[0,0,25,25]},pending=[];let discarded=0,mounted=0,released=0;
 const c=createChunkCoordinator([d],{prepare:(r,signal)=>new Promise(resolve=>pending.push({resolve,signal})),build:()=>({sync:true}),mount:()=>{mounted++;return {cpuBytes:1,gpuBytes:1};},release:()=>released++,discard:()=>discarded++});
 c.update([{id:'a',wanted:true,priority:1}]);assert.equal(c.stats().states.REQUESTED,1);await Promise.resolve();assert.equal(c.stats().states.PREPARING,1);
 c.update([{id:'a',required:true}]);assert.equal(pending[0].signal.aborted,true);pending[0].resolve({stale:true});await new Promise(setImmediate);assert.equal(mounted,1);assert.equal(discarded,1);assert.equal(c.stats().states.ACTIVE,1);
 c.update([]);assert.equal(released,1);c.update([{id:'a',wanted:true}]);await Promise.resolve();c.dispose();pending[1].resolve({stale:true});await new Promise(setImmediate);assert.equal(mounted,1);assert.equal(discarded,2);assert.equal(c.stats().resident,0);
});
test('invalid speculative payload enters FAILED and retries safely on required demand',async()=>{
 const c=createChunkCoordinator([{id:'a',bounds:[0,0,1,1]}],{prepare:async()=>({valid:false}),build:()=>({valid:true}),validate:(r,p)=>{if(!p.valid)throw Error('corrupt');},mount:()=>({cpuBytes:8,gpuBytes:8}),release(){}});
 c.update([{id:'a',wanted:true}]);await new Promise(setImmediate);assert.equal(c.stats().states.FAILED,1);c.update([{id:'a',required:true}]);assert.equal(c.stats().states.ACTIVE,1);c.dispose();
});
test('controlled non-canon 2.56 square km fixture maintains bounded residency through 200 traversal and teleport updates',()=>{
 const defs=Array.from({length:4096},(_,i)=>({id:'fixture:'+i,bounds:[i%64*25,Math.floor(i/64)*25,(i%64+1)*25,(Math.floor(i/64)+1)*25]})),index=createChunkIndex(defs),live=new Set();
 let tick=0;const c=createChunkCoordinator(defs,{build:d=>d.id,mount:(d,p)=>{assert.ok(!live.has(p));live.add(p);return {cpuBytes:1000,gpuBytes:1000};},release:d=>assert.ok(live.delete(d.id)),maxEvictions:100,cpuBudget:1e6,gpuBudget:1e6,now:()=>tick});
 let peak=0;for(let i=0;i<200;i++){tick+=100;const p=[i*31%1600,i*47%1600],ds=index.query([p[0]-260,p[1]-260,p[0]+260,p[1]+260]).map(r=>chunkDemand(r,{position:p,velocity:[31,0],direction:[1,0],retained:c.retained(r.id)}));c.update(ds);for(const d of ds)if(d.required)assert.ok(live.has(d.id));peak=Math.max(peak,live.size);}
 assert.ok(peak<150);assert.equal(c.stats().failures,0);c.dispose();assert.equal(live.size,0);assert.equal(c.stats().cpuBytes,0);console.log('Non-canon fixture regions:',defs.length,'peak resident:',peak);
});

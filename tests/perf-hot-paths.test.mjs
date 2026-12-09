import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from '../game/src/vendor/three.mjs';
import {projectedRange,createMXPortalCull} from '../game/src/runtime/render-spatial.mjs';
import {cameraBox,createDynamicDoorBoxes,createVolumeIndex} from '../game/src/runtime/survival-motion-core.mjs';

function referenceProjectedRange(eye,b,plane,axis,u,v,margin=.12){
 const side=Math.sign(eye[axis]-plane);if(Math.abs(eye[axis]-plane)<margin)return null;
 // Reject the entire non-separating interval before any corner projections.
 if(side>0?b.max[axis]>=plane-margin:b.min[axis]<=plane+margin)return null;
 let loU=Infinity,hiU=-Infinity,loV=Infinity,hiV=-Infinity;
 for(let i=0;i<8;i++){const A=(i&(1<<axis)?b.max:b.min)[axis],B=(i&(1<<u)?b.max:b.min)[u],C=(i&(1<<v)?b.max:b.min)[v];if((A-plane)*side>=-margin)return null;const t=(plane-eye[axis])/(A-eye[axis]);if(!(t>0&&t<1))return null;const U=eye[u]+(B-eye[u])*t,V=eye[v]+(C-eye[v])*t;loU=Math.min(loU,U);hiU=Math.max(hiU,U);loV=Math.min(loV,V);hiV=Math.max(hiV,V);}
 return [loU-margin,hiU+margin,loV-margin,hiV+margin];
}

test('two-plane projection exactly equals eight-corner proof at 50000 seeded samples',()=>{
 let seed=962331;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),value=()=>random()*80-40;
 let visible=0;
 for(let i=0;i<50000;i++){
  const axis=i%3,u=(axis+1)%3,v=(axis+2)%3,eye=[value(),value(),value()],min=[value(),value(),value()],max=min.map(a=>a+random()*8),plane=value(),margin=i%7===0?0:.12;
  if(i%11===0)eye[axis]=plane;if(i%13===0)min[axis]=max[axis]=plane-margin;if(i%17===0)max[u]=min[u];
  const b={min,max},ref=referenceProjectedRange(eye,b,plane,axis,u,v,margin),next=projectedRange(eye,b,plane,axis,u,v,margin);
  if(ref)visible++;assert.deepEqual(next,ref);
 }
 assert.ok(visible>5000);
});
function referenceDoors(T,sources,x,z,reach){
 const point=new T.Vector3(),angles=new T.Euler(0,0,0,'YXZ'),quat=new T.Quaternion(),result=[];
 for(const source of sources){
  if(Math.abs(source.origin.x-x)>reach+3||Math.abs(source.origin.z-z)>reach+3)continue;
  let center=source.center,size=source.size;
  if(source.shutter){const {remaining,bottom,width}=source.shutter();if(remaining<.035)continue;center=[width/2,bottom+remaining/2,.005];size=[width,remaining,.065];}
  const p=source.object.localToWorld(point.set(...center)).toArray();source.object.getWorldQuaternion(quat);angles.setFromQuaternion(quat,'YXZ');
  result.push(cameraBox(source.id,p,size,angles.y,source.opaque));
 }
 return result;
}
test('live door broadphase matches original order, moving hinges, shutter bounds, and sweep results',()=>{
 let seed=41760;const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296),sources=[],parents=[],shutters=[];
 const clusters=[[23,-73],[74,-75],[25,-23]];
 for(let i=0;i<120;i++){
  const [x,z]=clusters[i%3],parent=new THREE.Group(),object=new THREE.Group();
  parent.position.set(x+random()*12-6,(i%4)*3.4,z+random()*12-6);parent.rotation.y=random()*Math.PI*2;parent.scale.set(1.1,.9,1.05);parent.add(object);object.position.set(.2,0,.1);
  const source={id:'door'+i,object,origin:object.getWorldPosition(new THREE.Vector3()),center:[.42,1.05,0],size:[.84,2.1,.075],opaque:i%3!==0};
  if(i%11===0){const s={remaining:1.8,bottom:.3,width:2};source.shutter=()=>s;shutters.push(s);}parents.push(parent);sources.push(source);
 }
 const next=createDynamicDoorBoxes(THREE,sources),old=(x,z,r)=>referenceDoors(THREE,sources,x,z,r),oldIndex=createVolumeIndex([],old),newIndex=createVolumeIndex([],next);
 for(let i=0;i<2400;i++){
  const [cx,cz]=clusters[i%3],x=i%3===0?random()*170-35:cx+random()*26-13,z=i%3===0?random()*170-130:cz+random()*26-13,reach=i%17===0?40:random()*3;
  if(i%31===0){const s=sources[i%sources.length];s.object.rotation.y=random()*Math.PI*2;parents[i%parents.length].rotation.y=random();shutters[i%shutters.length].remaining=i%62===0?.034:1.9;}
  assert.deepEqual(next(x,z,reach),old(x,z,reach));
  if(i%4===0){const p=[x,random()*13,z],d=[random()*4-2,random()*4-2,random()*4-2];assert.deepEqual(newIndex.sweep(p,d,.17,i%8===0),oldIndex.sweep(p,d,.17,i%8===0));}
 }
 for(const s of sources.slice(0,20)){const x=s.origin.x+3,z=s.origin.z;assert.deepEqual(next(x,z,0),old(x,z,0));}
 for(const [x,z,r] of [[0,0,Infinity],[NaN,0,2],[0,NaN,2],[0,0,NaN],[0,0,-5],[1e11,1e11,2]])assert.deepEqual(next(x,z,r),old(x,z,r));
 const total=next.stats.queries*sources.length;
 assert.ok(next.stats.candidates<total*.65,'expected conservative candidate reduction');assert.ok(next.stats.fullScans>0);
 console.log('PZ door candidate checks',JSON.stringify({...next.stats,reference:total,reduction:1-next.stats.candidates/total}));
});
test('portal proof list preserves live visibility, shadow guards and movement invalidation',()=>{
 const root=new THREE.Group(),geometry=new THREE.BoxGeometry(.2,.2,.2),material=new THREE.MeshBasicMaterial(),a=new THREE.Mesh(geometry,material),b=new THREE.Mesh(geometry,material),c=new THREE.Mesh(geometry,material);
 a.position.set(0,1,0);b.position.set(0,5,1);c.position.set(1,1,0);c.castShadow=true;root.add(a,b,c);
 const model={architecture:{layout:{levels:[0,3.8],wallThickness:.25,eave:10},edges:[]},openings:[],floors:[{material:'concrete',h:.2,y:3.7,holes:[]}],colliders:[]};
 const mixed={model,localPoint:(...p)=>p},cam=new THREE.PerspectiveCamera();cam.position.set(0,5,0);
 const portal=createMXPortalCull(THREE,mixed,[root]);
 try{
  portal.begin(cam,true,false);assert.equal(a.visible,false);assert.equal(b.visible,true);assert.equal(c.visible,false);assert.equal(portal.stats.proofCandidates,2);portal.end();
  portal.begin(cam,true,true);assert.equal(c.visible,true);assert.equal(a.visible,false);assert.equal(portal.stats.proofs,1);assert.equal(portal.stats.reusedProofs,1);portal.end();
  a.visible=false;portal.begin(cam,true,false);assert.equal(a.visible,false);portal.end();assert.equal(a.visible,false);a.visible=true;
  portal.begin(cam,false,false);assert.equal(a.visible,true);cam.position.set(0,1,0);portal.begin(cam,true,false);assert.equal(a.visible,true);assert.equal(b.visible,false);assert.equal(portal.stats.proofs,2);portal.end();assert.equal(b.visible,true);
 }finally{portal.dispose();geometry.dispose();material.dispose();}
});

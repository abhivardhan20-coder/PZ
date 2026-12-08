import test from 'node:test';import assert from 'node:assert/strict';import {tableRecipe,emitTable,seededStream,streamSeed} from 'pz/procedural-recipes.mjs';import {createEngineProfiler,phases} from 'pz/engine-profiler.mjs';import {buildShell,layout,auditMXRoutes} from 'pz/a10-core.mjs';
test('table recipe preserves exact old descriptor order, coordinates, sizes and collision flag for all seven authored tables',()=>{for(const [x,z,w,d,h=.745] of [[-6.52,-5.68,1.96,.70,.515],[4.68,-6.50,2.27,.69],[5.83,-2.64,1.62,.59],[-2.25,5.77,1.22,.61,.465],[4.85,8.04,1.79,.60],[-6.59,-4.42,2.76,1.06],[-2.42,5.66,1.35,.63,.455]]){const old=[],next=[],put=(a,solid)=>(mat,x,z,w,h,d,y=h/2)=>a.push([solid,mat,x,z,w,h,d,y]),s=put(old,false),solid=put(old,true);solid('interiorOak',x,z,w,.052,d,h-.026);for(const u of [-1,1])for(const v of [-1,1]){s('darkOak',x+u*(w*.5-.108),z+v*(d*.5-.103),.048,h-.052,.046);s('satinNickel',x+u*(w*.5-.108),z+v*(d*.5-.103),.050,.012,.049,.006);}s('darkOak',x,z-.5*d+.055,w-.16,.076,.051,h-.082);const r=tableRecipe({width:w,depth:d,height:h});emitTable(r,x,z,put(next,true),put(next,false));assert.deepEqual(next,old);assert.equal(new Set(r.parts.map(p=>p.id)).size,10);assert.deepEqual(r.sockets.surface,[0,h,0]);}assert.throws(()=>tableRecipe({width:NaN,depth:1}),/Invalid/);});
test('independent deterministic streams do not shift with unrelated generation',()=>{const a=seededStream(840110,'A10','furniture'),b=seededStream(840110,'A10','furniture'),c=seededStream(840110,'A10','loot');for(let i=0;i<100;i++){c();c();assert.equal(a(),b());}assert.notEqual(streamSeed(840110,'A10','furniture'),streamSeed(840110,'A10','loot'));});
test('bounded profiler records disjoint timings, discards old samples and resets',()=>{let time=0;const p=createEngineProfiler({capacity:3,clock:()=>time});for(let i=1;i<=5;i++){p.begin(i*10);for(const phase of phases){time+=i;p.mark(phase);}p.end({calls:i*10,triangles:i*100,shadow:i===5});}const r=p.report();assert.equal(r.sampleCount,3);assert.equal(r.cpuP95,30);assert.equal(r.intervalP95,50);assert.equal(r.phaseP95.render,5);assert.equal(r.shadowRefreshFrames,1);p.reset();assert.equal(p.report().sampleCount,0);});
test('A10 retains exact four elevations and upper navigation connectivity',()=>{const m=buildShell();assert.deepEqual(layout.levels,[0,3.8,7,10.2]);assert.equal(m.treads.length,72);for(const f of auditMXRoutes(m))assert.equal(f.reachable,f.walkable);});

import * as T from 'three';import {createResourceOwner} from 'pz/resource-owner.mjs';import {acquireFinish,finishResourceStats} from 'pz/interior-kit.mjs';import {emitCabinet} from 'pz/procedural-recipes.mjs';
test('shared resource leases retain live resources and dispose once, capacity and bytes are bounded',()=>{const r=createResourceOwner({limit:1});let disposed=0,created=0;const factory=()=>({value:{n:++created},bytes:128,dispose(){disposed++;}});const a=r.acquire('x',factory),b=r.acquire('x',factory);assert.equal(a.value,b.value);assert.equal(created,1);assert.throws(()=>r.acquire('y',factory),/capacity/);a.release();a.release();assert.equal(disposed,0);assert.equal(r.stats().estimatedBytes,128);b.release();assert.equal(disposed,1);assert.equal(r.stats().estimatedBytes,0);assert.equal(r.stats().refs,0);const c=r.acquire('y',factory);c.release();assert.equal(disposed,2);});
test('actual interior material texture owner shares maps and last release disposes each texture',()=>{const a=acquireFinish(T,'mxOakBoard'),b=acquireFinish(T,'mxOakBoard');let disposals=0;for(const tex of Object.values(a.maps))tex.addEventListener('dispose',()=>disposals++);assert.equal(a.maps,b.maps);assert.equal(finishResourceStats(T).refs,2);assert.ok(finishResourceStats(T).estimatedBytes>0);a.release();assert.equal(disposals,0);b.release();assert.equal(disposals,3);assert.equal(finishResourceStats(T).refs,0);assert.equal(finishResourceStats(T).estimatedBytes,0);});
test('cabinet grammar preserves exact original render parts for all eleven placements',()=>{for(const [x,z,w,d,h,open] of [[-10,.30,2.65,.46,1.87,true],[-11.49,-7.05,1.65,.46,.82,false],[4.95,.24,2.2,.44,.84,false],[-8.65,3.46,2.65,.46,1.78,true],[-9.5,.27,2.5,.42,1.80,true],[5.45,.24,2,.43,1.76,true],[-8.65,3.46,2.65,.46,1.78,true],[-9.45,.27,2.55,.45,.88,false],[4.85,.24,1.8,.45,1.84,true],[1.05,-3.45,.95,.44,1.84,true],[-8.65,3.46,2.65,.46,1.78,true]]){const original=[],actual=[],B=(...a)=>original.push(a);B('darkOak',x,.055,z,w-.08,.11,d-.06);for(const u of [-1,1])B('interiorOak',x+u*(w/2-.024),h/2,z,.048,h,d);B('darkOak',x,h/2,z-d/2+.025,w-.096,h,.05);B('interiorOak',x,h-.022,z,w,.044,d);if(open){for(let j=0;j<4;j++){const Y=.13+j*(h-.23)/4;B('interiorOak',x,Y,z,w-.096,.033,d-.06);for(let a=0;a<Math.floor(w/.13);a++){const hh=.13+(a%5)*.025;if(Y+hh>h-.06)continue;B(['paperEdge','dustyBlue','darkOak','cushion'][a%4],x-w/2+.11+a*.125,Y+.017+hh/2,z+.035,.075+(a%3)*.012,hh,d*.59);}}}else{const N=Math.max(2,Math.round(w/.48));for(let j=0;j<N;j++){const X=x-w/2+(j+.5)*w/N;B('interiorOak',X,h*.52,z+d/2-.018,w/N-.025,h-.16,.036);B('metal',X,h*.72,z+d/2+.014,.105,.022,.027);}}emitCabinet({x,z,width:w,depth:d,height:h,open},(...a)=>actual.push(a));assert.deepEqual(actual,original);}assert.throws(()=>emitCabinet({x:0,z:0,width:0,depth:1,height:1},()=>{}),/Invalid/);});

import {emitUpholsteredSeat} from 'pz/procedural-recipes.mjs';
test('seat grammar preserves seven authored placements, part order, radii, tilt and orientation',()=>{for(const [x,z,w,d,back] of [[-5.25,-5.15,2.45,.91,1],[-2.35,7.02,2.35,.82,1],[-6.54,-7.04,2.38,.81,-1],[-2.35,7.39,2.21,.81,1],[-2.48,7.11,2.67,.87,1],[-1.7,4.61,.84,.71,-1],[4.88,7.14,.74,.69,-1]]){const old=[],next=[],fab='upholstery',put=a=>(...args)=>{const q={args};a.push(q);return q;},B=put(old);
   B('darkOak',x,.16,z,w-.10,.11,d-.062);
   for(const u of [-1,1])for(const v of [-1,1])B('darkOak',x+u*(w*.5-.145),.057,z+v*(d*.5-.13),.068,.114,.074);
   const basePad=B(fab,x,.278,z,w-.018,.18,d);basePad.radius=.025;
   const n=w<1?1:2,a=(w-.27)/n;
   for(let j=0;j<n;j++){
    const cx=x+(j-(n-1)/2)*a;
    const seatPad=B(fab,cx,.420,z-back*d*.095,a-.014,.141,d*.66);seatPad.radius=.026;
    const pad=B(fab,cx,.658,z+back*d*.35,a-.010,.403,.198);pad.tilt=back*.07;pad.radius=.024;
    B('upholsterySeam',cx,.422,z-back*d*.429,a-.078,.010,.009);
   }
   for(const j of [-1,1]){const arm=B(fab,x+j*(w*.5-.084),.479,z,.165,.235,d);arm.radius=.025;B('upholsterySeam',x+j*(w*.5-.084),.598,z,.10,.007,d*.81);}
   B('cushion',x-w*.24,.586,z+back*d*.175,Math.min(.33,w*.30),.251,.167,.12).radius=.035;
   if(n>1)B('dustyBlue',x+w*.25,.591,z+back*d*.206,.300,.252,.166,-.16).radius=.036;
 emitUpholsteredSeat({x,z,width:w,depth:d,back,fabric:fab},put(next));assert.deepEqual(next,old);}assert.throws(()=>emitUpholsteredSeat({x:0,z:0,width:0,depth:1},()=>{}),/Invalid/);});

import {createInteriorPrimitive} from 'pz/interior-kit.mjs';import {createAsset as createProceduralA10} from 'pz/a10-three.mjs';
test('shared interior primitive kernel emits finite independent geometry buffers',()=>{for(const form of ['box','soft','leaf','shade','pot','cylinder','cup','art']){const a=createInteriorPrimitive(T,.6,.4,.7,.02,.85,form),b=createInteriorPrimitive(T,.6,.4,.7,.02,.85,form);try{assert.ok(a.attributes.position.count>0);for(const k of ['position','normal','uv']){assert.deepEqual(a.attributes[k].array,b.attributes[k].array);assert.notEqual(a.attributes[k].array,b.attributes[k].array);assert.ok(a.attributes[k].array.every(Number.isFinite));}a.translate(1,0,0);assert.notDeepEqual(a.attributes.position.array,b.attributes.position.array);}finally{a.dispose();b.dispose();}}assert.throws(()=>createInteriorPrimitive(T,0,1,1),/Invalid/);});
test('A10 shares immutable switch and hardware geometry without changing layout, power or door state',()=>{const opts={THREE:T,terrain:{sampleGround:()=>0}},a=createProceduralA10({textures:false,sharePartGeometry:false},840110,opts),b=createProceduralA10({textures:false},840110,opts);try{assert.deepEqual(a.colliderDescriptors,b.colliderDescriptors);assert.equal(a.geometryStats.staticTriangles,b.geometryStats.staticTriangles);assert.equal(a.geometryStats.staticBatches,b.geometryStats.staticBatches);assert.equal(a.geometryStats.hardwareDrawsSaved,b.geometryStats.hardwareDrawsSaved);assert.ok(b.geometryStats.sharedPartCloneBytesAvoided>0);const x=a.floorSwitches.get(1).plate.geometry,y=b.floorSwitches.get(1).plate.geometry;assert.notEqual(x,a.floorSwitches.get(2).plate.geometry);assert.equal(y,b.floorSwitches.get(2).plate.geometry);assert.deepEqual(x.attributes.position.array,y.attributes.position.array);for(const asset of [a,b]){asset.toggleFloorSwitch(1);asset.toggleDoor('LOBBY');for(let i=0;i<20;i++)asset.update(.05);}assert.deepEqual(a.serialize(),b.serialize());let disposals=0;y.addEventListener('dispose',()=>disposals++);b.dispose();b.dispose();assert.equal(disposals,1);}finally{a.dispose();b.dispose();}});

import {emitGlazedOpening,emitGlazedDoor,emitShutterMount} from 'pz/a13-facade-kit.mjs';
test('facade glazing grammar preserves ordered band descriptors across every authored window and balcony',()=>{const model=buildShell(),faces=['S','SW','W','N','E'];const lengths=layout.footprint.map((a,i)=>{const b=layout.footprint[(i+1)%5];return Math.hypot(b[0]-a[0],b[1]-a[1]);});let count=0;for(const o of model.openings){if(o.kind==='door')continue;count++;const {u,w,sill,level:L,kind}=o,y=layout.levels[L],zTop=!L?2.71:kind==='balcony'?2.44:2.39,a=u-w/2,b=u+w/2,e={len:lengths[faces.indexOf(o.face)]},old=[],next=[],band=(_,...args)=>old.push(args);
     band(e,L?'roomglass':'glass',a+.056,b-.056,y+sill+.06,zTop-sill-.12,.018,.12,true);
     band(e,'metal',u-.029,u+.029,y+sill+.055,zTop-sill-.11,.064,.095);
     band(e,'trim',a-.10,b+.10,y+sill-.047,.05,.32,.03);
     if(L){
      // The upper glazing looks into actual furnished floor plates; no opaque backing plate.
      if(kind==='balcony'){
       const d=1.25,start=Math.max(.10,a-.23),end=Math.min(e.len-.10,b+.23);
       band(e,'trim',start,end,y-.13,.19,d,-d*.5);band(e,'metal',start,end,y+1.04,.048,.055,-d+.07);
       for(let u1=start+.08;u1<end-.03;u1+=.145)band(e,'metal',u1-.013,u1+.013,y+.07,.98,.027,-d+.07);
       for(const h of [start+.07,end-.07])for(let v=-d+.08;v<-.02;v+=.16)band(e,'metal',h-.013,h+.013,y+.07,.98,.027,v);
      }
     }
 emitGlazedOpening({u,width:w,y,sill,top:zTop,level:L,kind,edgeLength:e.len},(...args)=>next.push(args));assert.deepEqual(next,old);}assert.equal(count,56);assert.equal(model.openings.filter(o=>o.kind==='balcony').length,12);assert.throws(()=>emitGlazedOpening({u:1,width:0,y:0,sill:0,top:2,level:0,kind:'window',edgeLength:5},()=>{}),/Invalid/);});
test('facade door and shutter generators preserve all original hardware descriptors',()=>{const model=buildShell();assert.equal(model.doors.length,3);for(const d of model.doors){const old=[],next=[],hinge={},mount={},part=(_,...args)=>old.push(args);
  for(const ax of [.031,d.width-.031])part(hinge,'metal',.062,d.height,.061,ax,d.height*.5,0);
  for(const py of [.083,d.height-.053])part(hinge,'metal',d.width-.12,.100,.069,d.width*.5,py,0);
  part(hinge,'glass',d.width-.13,d.height-.24,.025,d.width*.5,d.height*.515,0);
  const hx=d.width-.16;for(const kz of [-.062,.062])part(hinge,'handle',.042,.29,.043,hx,1.02,kz);

 emitGlazedDoor(d,(...args)=>next.push(args));assert.deepEqual(next,old);if(d.id==='LOBBY')continue;old.length=next.length=0;
  part(mount,'metal',d.width+.13,.13,.19,d.width*.5,d.height+.053,0);
  for(const u of [-.043,d.width+.043])part(mount,'metal',.042,d.height,.066,u,d.height*.5,.01);

 emitShutterMount(d,(...args)=>next.push(args));assert.deepEqual(next,old);}assert.throws(()=>emitGlazedDoor({width:0,height:2},()=>{}),/Invalid/);});

import {emitA10Switchback,emitA10Slabs} from 'pz/procedural-recipes.mjs';
test('A10 switchback grammar preserves all authored tread, rail, guard, landing and plaque descriptors in order',()=>{function fixture(){const boxes=[],treads=[],colliders=[];let guardCounter=0;const box=(material,x,y,z,w,h,d,yaw=0,solid=false,draw=true)=>{if(Math.min(w,h,d)<.00001)return;const b={id:draw?(solid?'COL_':'VIS_')+layout.id+'_'+boxes.length:'COL_A10_STAIR_GUARD_'+guardCounter++,material,x,y,z,w,h,d,yaw};if(draw)boxes.push(b);if(solid)colliders.push(b);return b;};return {boxes,treads,colliders,box};}const a=fixture(),b=fixture();function old({boxes,treads,box}){
 const run=.295,stairRailRuns=[],stairLevels=[],stairLandings=[];
 let land=null,top=null;const landingPosts=new Set();
 function bandInYZ(mat,x,y0,z0,y1,z1,w,h){
  const z=z1-z0,y=y1-y0,b={material:mat,x,y:(y0+y1)/2,z:(z0+z1)/2,w,h,d:Math.hypot(z,y),yaw:0,tilt:Math.atan2(-y*z,z*z)};
  boxes.push({...b,id:'VIS_A10_PITCHED_'+boxes.length});
 }
 function flatGuard(x0,z0,x1,z1,y){
  const w=Math.abs(x1-x0),d=Math.abs(z1-z0),x=(x0+x1)/2,z=(z0+z1)/2,N=Math.max(1,Math.ceil((w+d)/.13));
  box('stairMetal',x,y+1.03,z,Math.max(w+.048*(w>0),.048),.052,Math.max(d+.048*(d>0),.048));
  const cap=box('handrailOak',x,y+1.061,z,Math.max(w+.050*(w>0),.070),.032,Math.max(d+.050*(d>0),.070));cap.radius=.008;
  for(let j=0;j<=N;j++){const end=j===0||j===N,X=x0+(x1-x0)*j/N,Z=z0+(z1-z0)*j/N,key=[X,y,Z].map(v=>Math.round(v*1000)).join(':');if(landingPosts.has(key))continue;landingPosts.add(key);box('stairMetal',X,y+.51,Z,end?.046:.026,1.02,end?.046:.026);}
  box('metal',x,y+.52,z,Math.max(w,.055),1.04,Math.max(d,.055),0,true,false);
 }
 const addLanding=(x,y,z,w,d,role,storey)=>{
  const q={x,y,z,w,d,thickness:.20,role,storey};
  box('step',x,y-q.thickness/2,z,w,q.thickness,d);
  stairLandings.push(q);return q;
 };
 for(let storey=0;storey<layout.levels.length-1;storey++){
  const base=layout.levels[storey],dest=layout.levels[storey+1],half=(dest-base)/2,r=half/12;
  stairLevels.push({from:base,to:dest,risers:24,riser:r,tread:run,insideWidth:1.45});
  const runs=[{x:10.57,z0:3.16,dir:1,base},{x:8.56,z0:6.70,dir:-1,base:base+half}];
  for(const [i,f] of runs.entries()){
   const w=1.45,yAt=j=>f.base+(j+1)*r,zAt=j=>f.z0+f.dir*run*j;
   for(let j=0;j<12;j++){
    const z=zAt(j+.5),y=yAt(j);treads.push({x:f.x,y,z,w,d:run,storey,flight:i,thickness:.21});
    // Separate finish volumes instead of intersecting nosing and concrete.
    const nose=.072,remaining=run-nose;
    box('step',f.x,y-.105,zAt(j)+f.dir*(nose+remaining*.5),w,.21,remaining);
    box('step',f.x,y-.119,zAt(j)+f.dir*nose*.5,w,.182,nose);
    box('stairNose',f.x,y-.012,zAt(j)+f.dir*nose*.5,w,.028,nose);
   }
   for(const side of [-1,1]){
    const x=f.x+side*(w*.5-.058);
    const z0=zAt(0),z1=zAt(12),y0=f.base+1.03,y1=f.base+half+1.03;
    stairRailRuns.push({x,z0,z1,y0,y1,flight:i,side,storey});
    const railY=z=>y0+(y1-y0)*(z-z0)/(z1-z0);
    bandInYZ('stairMetal',x,y0,z0,y1,z1,.058,.052);
    bandInYZ('handrailOak',x,y0+.031,z0,y1+.031,z1,.072,.032);boxes.at(-1).radius=.009;
    bandInYZ('stairStringer',x,f.base-.10,zAt(0),f.base+half-.15,zAt(12),.115,.23);
    for(let j=0;j<12;j++)for(const t of [.24,.73]){
     const z=zAt(j+t),a=yAt(j),b=railY(z);box('stairMetal',x,(a+b)/2,z,.022,b-a,.026);
    }
    for(const j of [0,4,8,11]){
     const z=zAt(j+.5),a=yAt(j),b=railY(z);box('stairMetal',x,(a+b)/2,z,.046,b-a,.05);
     box('stairMetal',x,a+.009,z,.087,.018,.096);
    }
    for(let j=0;j<12;j++)box('metal',x,yAt(j)+.47,zAt(j+.5),.058,1.02,run,0,true,false);
   }
  }
  const upperOnly=storey===layout.levels.length-2;
  const mid=addLanding(9.56,base+half,7.16,3.49,.92,'half-landing',storey);
  const bridge=upperOnly?
   addLanding(8.40,dest,2.755,1.69,.81,'return-only landing',storey):
   addLanding(9.635,dest,2.755,4.17,.81,'arrival and departure bridge',storey);
  if(storey===0){top=bridge;land=mid;}
  // The common bridge touches the stair nosings at z=3.16 and the slab at
  // z=2.35; guard the gap between the two flights without barring either opening.
  // Match the actual flight rail axes exactly at the switchback.
  flatGuard(7.893,7.595,11.237,7.595,base+half);
  flatGuard(7.893,6.70,7.893,7.595,base+half);
  flatGuard(11.237,6.70,11.237,7.595,base+half);
  // Close the central void from the half landing without crossing either flight.
  flatGuard(9.227,6.70,9.903,6.70,base+half);
  // Compact engraved wayfinding plaques fixed to the known front partition.
  const level=storey+1,location=layout.levels[level]+1.72;
  const digits=[[],[1,2],[0,1,6,4,3],[0,1,6,2,3]];
  const bars=[[0,.061,.060,.012],[.033,.033,.012,.050],[.033,-.033,.012,.050],[0,-.061,.060,.012],[-.033,-.033,.012,.050],[-.033,.033,.012,.050],[0,0,.060,.012]];
  for(const x of [4.24,-8.8]){
   box('darkOak',x,location,.696,.219,.197,.024);
   box('mountBoard',x,location,.711,.184,.163,.008);
   for(const n of digits[level]){const [dx,dy,w,h]=bars[n];box('runnerBinding',x+dx,location+dy,.716,w,h,.004);}
  }
  flatGuard(7.505,2.37,7.505,7.66,dest);flatGuard(11.76,2.37,11.76,7.66,dest);
  flatGuard(7.505,7.66,11.76,7.66,dest);
  if(upperOnly){
   flatGuard(9.29,2.33,11.76,2.33,dest);
   flatGuard(9.29,2.37,9.29,3.16,dest);
  }else{
   flatGuard(7.505,3.16,7.893,3.16,dest);
   flatGuard(9.227,3.16,9.903,3.16,dest);
   flatGuard(11.237,3.16,11.76,3.16,dest);
  }
 }
 return {stairRailRuns,stairLevels,stairLandings,land,top};
}const prior=old(a),next=emitA10Switchback({layout:{...layout,stairCoreOffset:0},...b});assert.deepEqual(next,prior);assert.deepEqual(b.boxes,a.boxes);assert.deepEqual(b.colliders,a.colliders);assert.deepEqual(b.treads,a.treads);assert.equal(b.treads.length,72);assert.equal(next.stairRailRuns.length,12);assert.equal(next.stairLandings.length,6);assert.equal(next.stairLandings.at(-1).role,'return-only landing');const m=buildShell();const moved=rows=>rows.map(v=>({...v,x:v.x+layout.stairCoreOffset}));assert.deepEqual(m.treads,moved(b.treads));assert.deepEqual(m.stairLandings,moved(next.stairLandings));assert.deepEqual(m.stairRailRuns,moved(next.stairRailRuns));assert.throws(()=>emitA10Switchback({layout:{levels:[0,3.8,7,10.2,13.4]},...fixture()}),/Invalid/);});
test('A10 slab recipe aligns recessed foundation and preserves three shaft openings and closed roof slab',()=>{const P=layout.footprint,floors=[];
 floors.push({y:-.33,h:.326,material:'concrete',p:P,holes:[]});
 const shaft={x0:7.55+layout.stairCoreOffset,x1:11.72+layout.stairCoreOffset,z0:2.35,z1:7.62};
 for(let i=1;i<4;i++)floors.push({y:layout.levels[i]-.20,h:.20,material:'concrete',p:P,holes:[[[shaft.x0,shaft.z0],[shaft.x1,shaft.z0],[shaft.x1,shaft.z1],[shaft.x0,shaft.z1]]]});
 floors.push({y:13.19,h:.20,material:'concrete',p:P,holes:[]});
const next=[],actualShaft=emitA10Slabs({layout,footprint:P,floors:next});assert.deepEqual(next,floors);assert.deepEqual(actualShaft,shaft);assert.equal(next.length,5);assert.deepEqual(next.map(f=>f.holes.length),[0,1,1,1,0]);const m=buildShell();const finished=floors.map((f,i)=>i>=1&&i<=3?{...f,finish:'boardFloor'}:f);assert.deepEqual(m.floors.slice(0,5),finished);assert.deepEqual(m.shaft,shaft);});

import {emitA10UpperPartitions,A10_UPPER_PORTALS,buildA10RoomTopology} from 'pz/procedural-recipes.mjs';
test('upper structural partition grammar retains authored descriptor ordering and finish assignment',()=>{for(const trimPaint of ['plaster','softLichen','softClay']){const old=[],next=[],put=arr=>(...args)=>{const q={args};arr.push(q);return q;},B=put(old);
  const south=(x,w)=>{B('plaster',x,1.54,.62,w,3.08,.13,0,true).finishOverride=trimPaint;};
  south(-9.6,4.3);south(-2.33,7.4);south(4.75,4.7);
  B('plaster',-.08,1.54,-3.99,.15,3.08,9.02,0,true);
  B('plaster',-8.8,1.54,3.18,5.65,3.08,.13,0,true);
  B('plaster',-3.6675,1.54,3.18,.935,3.08,.13,0,true);
  B('plaster',2.40,1.54,3.18,2.10,3.08,.13,0,true);
  B('plaster',8.975,1.54,3.18,5.55,3.08,.13,0,true);
 emitA10UpperPartitions(put(next),trimPaint);assert.deepEqual(next,old);assert.equal(next.length,8);}});
test('A10 semantic topology tracks actual floor programs and cased opening headers without inventing visibility cells',()=>{const a=buildShell(840110),b=buildShell(840111),t=a.roomTopology;assert.deepEqual(t,b.roomTopology);assert.equal(t.nodes.length,15);assert.equal(t.portals.length,12);assert.equal(t.visibilityCells,false);assert.equal(new Set([...t.nodes,...t.portals].map(n=>n.id)).size,27);assert.deepEqual(A10_UPPER_PORTALS,[['south-west',-7.45,-6.03,.62,2.24],['south-east',1.37,2.40,.62,2.24],['north-west',-5.975,-4.135,3.18,2.28],['north-east',3.45,6.20,3.18,2.32]]);for(const row of a.roomPolish){const nodes=t.nodes.filter(n=>n.level===row.level);assert.deepEqual(nodes.map(n=>n.label),row.zones);assert.equal(nodes[0].kind,'circulation');for(const p of t.portals.filter(p=>p.level===row.level)){assert.equal(p.from,nodes[0].id);assert.ok(nodes.some(n=>n.id===p.to));assert.equal(p.bidirectional,true);const [x,_,z]=p.center;assert.ok(a.colliders.some(q=>q.material==='plaster'&&q.x===x&&q.z===z&&q.w===p.width&&Math.abs(q.y-q.h/2-(layout.levels[row.level]+p.head+(row.level<=2?0:.03)))<1e-8));}}assert.throws(()=>buildA10RoomTopology({layout,roomPolish:[]}),/Invalid/);});

import {createVisualChunkStream} from 'pz/render-spatial.mjs';import {createFrameGovernor} from 'pz/opt-runtime.mjs';import {classifyA10ProgramBounds,assignA10ProgramSlots} from 'pz/procedural-recipes.mjs';
test('cold visual detachment is bounded while all visible chunks reattach in the same frame',()=>{const root=new T.Group(),nodes=[];for(let i=0;i<6;i++){const g=new T.BoxGeometry(2,2,2);g.computeBoundingSphere();const m=new T.Mesh(g,new T.MeshBasicMaterial());m.position.set(i*3,0,300);root.add(m);nodes.push(m);}const camera=new T.PerspectiveCamera(60,1,.1,1000);camera.lookAt(0,0,-1);const stream=createVisualChunkStream(T,[{o:root,nodes}],{maxDetaches:2});try{stream.update(camera);assert.equal(stream.stats.detached,2);assert.equal(stream.stats.deferred,4);stream.update(camera);assert.equal(stream.stats.detached,4);camera.lookAt(0,0,1);stream.update(camera);assert.equal(stream.stats.detached,0);assert.equal(stream.stats.attachedThisFrame,4);stream.dispose();assert.ok(nodes.every(n=>n.parent===root));}finally{stream.dispose();for(const n of nodes){n.geometry.dispose();n.material.dispose();}}});
test('frame governor responds to sustained tail latency and recovers only after two healthy windows',()=>{const g=createFrameGovernor({minSamples:4,windowMs:3,maxSamples:8});let scale=1,now=0;const window=gaps=>{for(const gap of gaps){scale=g.update({now:now++,gap,scale,active:true});}};window([19,19,19,40]);assert.equal(scale,.92);assert.equal(g.stats().p95FrameMs,40);window([12,12,12,12]);assert.equal(scale,.92);window([12,12,12,12]);assert.ok(Math.abs(scale-.96)<1e-9);g.reset();assert.equal(g.stats().fastWindows,0);});
test('profiler reports one-percent-low from worst observed intervals',()=>{let time=0;const p=createEngineProfiler({capacity:100,clock:()=>time});for(let i=0;i<100;i++){p.begin(i===99?40:16);for(const phase of phases){time++;p.mark(phase);}p.end();}assert.equal(p.report().onePercentLowFps,25);});
test('room placement ownership is deterministic and fails closed at ambiguous zone boundaries',()=>{const a=buildShell(),b=buildShell();assert.deepEqual(a.roomPlacementOwnership,b.roomPlacementOwnership);assert.equal(a.roomPlacementOwnership.length,a.hvrSlots.length+a.batch02Slots.length+a.batch05Slots.length);const ids=new Set(a.roomTopology.nodes.map(n=>n.id));assert.ok(a.roomPlacementOwnership.every(r=>r.programId===null||ids.has(r.programId)));assert.equal(classifyA10ProgramBounds(a.roomTopology,[-4,10.2,-5],[-3,11,-4]),'HZ100-A10:L3:south-west');assert.equal(classifyA10ProgramBounds(a.roomTopology,[-1,10.2,-5],[1,11,-4]),null);assert.equal(classifyA10ProgramBounds(a.roomTopology,[1,10.2,4],[2,11,5]),null);assert.throws(()=>assignA10ProgramSlots(a.roomTopology,[{id:'x',position:[0,0,0],size:[0,1,1]}]),/Invalid/);});

import {partitionGeometry,prepareSpatialPlans,buildPackedSpatialPlan} from 'pz/render-spatial.mjs';
test('worker-prepared spatial partition has exact local geometry index and bounds parity and bounded fallback',async()=>{const root=new T.Group(),g=new T.PlaneGeometry(100,100,160,160);g.rotateX(-Math.PI/2);const mesh=new T.Mesh(g,new T.MeshBasicMaterial());root.add(mesh);const entries=[{root,cell:25,minTriangles:15000}];const result=await prepareSpatialPlans(entries,(bytes,spec)=>buildPackedSpatialPlan(bytes,spec));assert.equal(result.stats.completed,1);const a=partitionGeometry(T,g,25),b=partitionGeometry(T,g,25,result.plans.get(g).get(25));try{assert.deepEqual(a.map(x=>x.key),b.map(x=>x.key));for(let i=0;i<a.length;i++){assert.deepEqual(a[i].geometry.index.array,b[i].geometry.index.array);assert.ok(a[i].geometry.boundingBox.equals(b[i].geometry.boundingBox));}}finally{for(const x of [...a,...b])x.geometry.dispose();g.dispose();mesh.material.dispose();}const failed=await prepareSpatialPlans(entries,()=>{throw Error('worker unavailable');});assert.equal(failed.stats.fallbacks,1);assert.equal(failed.plans.size,0);});

import {chooseAnimationTier,infectedAnimationThresholds,infectedAnimationIntervals,wildlifeAnimationThresholds} from 'pz/opt-runtime.mjs';
import {createSaveStore} from 'pz/a34-world-io.mjs';
test('animation tiers retain nearby and critical fidelity with bounded distance hysteresis',()=>{assert.equal(chooseAnimationTier(15.1,0,infectedAnimationThresholds),0);assert.equal(chooseAnimationTier(17,0,infectedAnimationThresholds),1);assert.equal(chooseAnimationTier(14.9,1,infectedAnimationThresholds),0);assert.equal(chooseAnimationTier(40,0,infectedAnimationThresholds),2);assert.equal(chooseAnimationTier(40,2,infectedAnimationThresholds,true),0);assert.equal(infectedAnimationIntervals[0],0);assert.equal(chooseAnimationTier(28.1,2,wildlifeAnimationThresholds),2);assert.equal(chooseAnimationTier(30,2,wildlifeAnimationThresholds),3);assert.equal(chooseAnimationTier(7,3,wildlifeAnimationThresholds),0);});
test('district capture and apply isolate device references and reject invalid writes',()=>{let a={n:1},b={n:2},written=null;const storage={setItem(k,v){written=v;},getItem(){return written;}},devices={a:{serialize:()=>a,restore:v=>{a=v;}},b:{serialize:()=>b,restore:v=>{b=v;}}};const store=createSaveStore(storage,devices,{validate:s=>{if(s.slots.a.n<0)throw Error('invalid state');}});const old=store.capture();old.slots.a.n=5;assert.equal(a.n,1);store.apply(old);old.slots.a.n=9;assert.equal(a.n,5);store.save();const before=written;a.n=-1;assert.throws(()=>store.save(),/invalid state/);assert.equal(written,before);});
test('district rollback keeps original nested snapshot after partial restore mutation',()=>{let a={n:{v:1}},b={n:2};const storage={setItem(){},getItem(){return null;}},devices={a:{serialize:()=>a,restore:v=>{a.n.v=v.n.v;}},b:{serialize:()=>b,restore:v=>{b.n=v.n;if(v.n===8){v.n=999;throw Error('injected restore failure');}}}};const store=createSaveStore(storage,devices),before=store.capture(),candidate={schema:1,slots:{a:{n:{v:7}},b:{n:8}}};assert.throws(()=>store.apply(candidate),/injected restore failure/);assert.deepEqual(store.capture(),before);assert.equal(candidate.slots.b.n,8);});

import {createGPUResidency} from 'pz/render-spatial.mjs';import {frameSummary,evaluateFrameTargets} from 'pz/opt-runtime.mjs';
test('detached visual chunks participate in residency without evicting shared hot geometry',()=>{const scene=new T.Scene(),root=new T.Group();scene.add(root);const g=new T.BoxGeometry(2,2,2),shared=new T.BoxGeometry(2,2,2),mat=new T.MeshBasicMaterial();g.computeBoundingSphere();shared.computeBoundingSphere();const cold=new T.Mesh(g,mat),coldShared=new T.Mesh(shared,mat),hot=new T.Mesh(shared,mat);cold.position.z=300;coldShared.position.z=310;hot.position.z=-4;root.add(cold,coldShared,hot);const camera=new T.PerspectiveCamera(60,1,.1,1000);camera.lookAt(0,0,-1);const stream=createVisualChunkStream(T,[{o:root,nodes:[cold,coldShared]}]);const residency=createGPUResidency(T,scene,{interval:1,delay:1});let a=0,b=0;g.addEventListener('dispose',()=>a++);shared.addEventListener('dispose',()=>b++);try{stream.update(camera);assert.equal(stream.stats.detached,2);residency.update(camera,0,true,stream.visitDetached);residency.update(camera,2,true,stream.visitDetached);assert.equal(residency.stats.detachedRoots,2);assert.equal(a,1);assert.equal(b,0);camera.lookAt(0,0,1);stream.update(camera);residency.update(camera,4,true,stream.visitDetached);assert.equal(stream.stats.detached,0);assert.equal(residency.stats.reused,1);}finally{stream.dispose();g.dispose();shared.dispose();mat.dispose();}});
test('camera benchmark gates tail latency without claiming production acceptance',()=>{const fast={name:'fast',...frameSummary(Array(100).fill(16),[],[],[])},slow={name:'slow',...frameSummary([...Array(99).fill(16),100],[],[],[])};assert.equal(fast.onePercentLowFps,62.5);assert.equal(slow.onePercentLowFps,10);assert.equal(evaluateFrameTargets([fast]).numericalPass,true);assert.equal(evaluateFrameTargets([fast,slow]).numericalPass,false);assert.equal(evaluateFrameTargets([{name:'missing',frames:1}]).numericalPass,false);assert.equal(evaluateFrameTargets([fast]).productionAcceptance,'UNVERIFIED');});

import {createEnvelopePlan,buildEnvelopeWorkerTile} from 'pz/terrain-extension-core.mjs';
test('regenerable terrain tile buffers are deterministic across eviction and worker construction',()=>{const edgeRows=Object.fromEntries(['W','E','S','N'].map(k=>[k,[[0,[0,0,1,0,1]],[100,[3,0,1,0,1]]]]));const plan=createEnvelopePlan({edgeRows,seed:840250,cacheLimit:16});const a=plan.buildTile(0,1),other=plan.buildTile(4,4),b=plan.buildTile(0,1),worker=buildEnvelopeWorkerTile({edgeRows,seed:840250,i:0,j:1});assert.ok(other.indices.length);assert.ok(plan.cacheSize()<=16);for(const k of ['positions','normals','uv','colors','indices']){assert.deepEqual(a[k],b[k]);assert.deepEqual(a[k],worker[k]);assert.notEqual(a[k].buffer,b[k].buffer);}assert.deepEqual(a.bounds,b.bounds);assert.throws(()=>plan.buildTile(5,0),/Invalid/);});

test('A10 navigation topology describes ground exterior doors, shared rear zones and three stair transitions',()=>{const a=buildShell(),b=buildShell(840111),t=a.navigationTopology;assert.deepEqual(t,b.navigationTopology);assert.equal(t.nodes.length,23);assert.equal(t.vertical.length,3);assert.equal(t.vertical.at(-1).arrivalRole,'return-only landing');assert.equal(t.links.filter(l=>l.kind==='operable-door').length,11);assert.equal(t.links.filter(l=>l.kind==='cased-opening').length,10);assert.equal(t.nodes.filter(n=>n.label==='Shared rear program space').length,0);const ids=new Set(t.nodes.map(n=>n.id));assert.equal(ids.size,t.nodes.length);assert.ok(t.links.every(l=>ids.has(l.from)&&ids.has(l.to)&&l.bidirectional));assert.equal(new Set(t.links.map(l=>l.id)).size,t.links.length);for(const n of t.nodes.filter(n=>n.kind==='cell')){assert.ok(n.polygon.length>=3);assert.ok(n.polygon.every(([x,z])=>x>=-11.75-1e-8&&x<=11.75+1e-8&&z>=-8.75-1e-8&&z<=8.75+1e-8&&x-z<=16-.25*Math.SQRT2+1e-8));}assert.equal(t.visibilityCells,false);});

import {createDistrictGeneration,DISTRICT_GENERATORS} from 'pz/a35-registry.mjs';import {advanceDistantInfected} from 'pz/survival-logic.mjs';
test('district generator graph preserves canonical seeds, dependency order and one owner per asset',()=>{const g=createDistrictGeneration();assert.throws(()=>g.generate('A03',()=>null),/dependency/);for(const row of DISTRICT_GENERATORS){const a=g.generate(row.id,(seed,deps)=>{assert.equal(seed,row.seed);assert.deepEqual(Object.keys(deps),row.deps);return {group:new T.Group()};});assert.ok(a.group.isObject3D);}assert.equal(g.manifest().filter(r=>r.generated).length,16);assert.throws(()=>g.generate('A01',()=>null),/dependency/);const chunks=g.chunks(()=>[0,0,100,100],[[[0,50],[70,50]]]);assert.equal(chunks.owners.length,16);assert.equal(chunks.cells.length,4);assert.ok(chunks.cells.every(c=>new Set(c.assets).size===c.assets.length));assert.equal(chunks.cells.filter(c=>c.roads.length).length,2);});
test('distant infected movement is coarse, deterministic, collision bounded and restartable',()=>{const actor={pos:[10,0,0],home:[0,0,0],hp:100,yaw:0,farElapsed:0};const walk=(p,x,z)=>[x,p[1],z];for(let i=0;i<4;i++)assert.equal(advanceDistantInfected(actor,.1,walk),false);const restored=structuredClone(actor);assert.equal(advanceDistantInfected(actor,.1,walk),true);assert.equal(advanceDistantInfected(restored,.1,walk),true);assert.deepEqual(restored,actor);assert.ok(Math.abs(actor.pos[0]-9.86)<1e-8);const before=actor.pos.slice();for(let i=0;i<5;i++)advanceDistantInfected(actor,.1,()=>null);assert.deepEqual(actor.pos,before);for(let i=0;i<5;i++)advanceDistantInfected(actor,.1,walk,{blocked:()=>true});assert.deepEqual(actor.pos,before);});

import {createGameplayAcceptance} from 'pz/engine-profiler.mjs';
test('live acceptance excludes inactive gaps, counts slow frames, reports capacity and never claims production acceptance',()=>{const a=createGameplayAcceptance({capacity:10,targetSeconds:.1}),row={active:true,moving:true,quality:'medium',width:1920,height:1080,calls:42,triangles:100};a.observe({...row,gap:1000});for(let i=0;i<8;i++)a.observe({...row,gap:16});a.pause();a.observe({...row,gap:9000});assert.ok(a.report().activeSeconds<.2);a.observe({...row,gap:100});assert.equal(a.report().longFrames,1);a.observe({...row,gap:16});a.observe({...row,gap:16});const r=a.report();assert.equal(r.frames,11);assert.equal(r.retainedFrames,10);assert.equal(r.checks.allSamplesRetained,false);assert.equal(r.numericalPass,false);assert.equal(r.productionAcceptance,'UNVERIFIED');});

import {estimateTextureBytes} from 'pz/render-spatial.mjs';
test('residency byte estimate, pressure eviction ordering and hot alias protections',()=>{const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,1000);cam.lookAt(0,0,-1);const small=new T.BoxGeometry(1,1,1),big=new T.BoxGeometry(1,1,1,12,12,12),hot=new T.BoxGeometry(1,1,1);const tex=new T.Texture({width:16,height:8}),alias=tex.clone();assert.equal(estimateTextureBytes(T,tex),684);const ms=[new T.MeshBasicMaterial({map:tex}),new T.MeshBasicMaterial({map:alias}),new T.MeshBasicMaterial()];const geo=[small,big,hot],objs=geo.map((g,i)=>{g.computeBoundingSphere();const o=new T.Mesh(g,ms[i]);o.position.z=i===2?-4:300+i;scene.add(o);return o;});scene.updateMatrixWorld(true);let evicted=[];small.addEventListener('dispose',()=>evicted.push('small'));big.addEventListener('dispose',()=>evicted.push('big'));hot.addEventListener('dispose',()=>evicted.push('hot'));tex.addEventListener('dispose',()=>evicted.push('texture'));const r=createGPUResidency(T,scene,{budgetBytes:1,interval:1,pressureDelay:1,delay:100,maxEvictions:1});try{r.update(cam,0);assert.ok(r.stats.overBudgetBytes>0);r.update(cam,2);assert.deepEqual(evicted,['big']);assert.ok(r.stats.estimatedEvictedBytes>0);assert.ok(r.stats.protectedShared>=2);r.update(cam,4);assert.deepEqual(evicted,['big','small']);assert.ok(r.stats.estimatedHotBytes>0);}finally{for(const g of geo)g.dispose();for(const m of ms)m.dispose();tex.dispose();alias.dispose();}});

import {createAsset as createTerrainEnvelope} from 'pz/terrain-extension-three.mjs';
test('all terrain tile descriptors match exact generated bounds and topology counts without full mesh cache allocation',()=>{const edgeRows=Object.fromEntries(['W','E','S','N'].map(k=>[k,[[0,[0,0,1,0,1]],[100,[3,0,1,0,1]]]]));const plan=createEnvelopePlan({edgeRows,seed:840250,cacheLimit:32});const metas=Array.from({length:25},(_,k)=>plan.describeTile(k%5,Math.floor(k/5)));assert.equal(plan.cacheSize(),0);assert.ok(plan.heightCacheSize()<=32);for(let k=0;k<25;k++){const m=metas[k],t=plan.buildTile(k%5,Math.floor(k/5));assert.equal(m.vertices,t.positions.length/3);assert.equal(m.indices,t.indices.length);if(!m.indices){assert.equal(m.min,null);continue;}const box=new T.Box3();for(let i=0;i<t.positions.length;i+=3)box.expandByPoint(new T.Vector3(...t.positions.subarray(i,i+3)));assert.deepEqual(m.min,box.min.toArray());assert.deepEqual(m.max,box.max.toArray());}});
test('streamed envelope starts metadata only, asynchronously prefetches, evicts CPU arrays and restores exact mesh data',async()=>{const previous=globalThis.HZ100A01;globalThis.HZ100A01={H:(x,n)=>.005*x+.03*n,fbm:()=>.43,sample:(x,n)=>.005*x+.03*n};const tiles=[];for(let j=0;j<4;j++)for(let i=0;i<4;i++){const positions=[],normals=[],colors=[];for(const [x,n] of [[i*25,j*25],[(i+1)*25,j*25],[i*25,(j+1)*25],[(i+1)*25,(j+1)*25]]){positions.push(x,Math.fround(.005*x+.03*n),-n);normals.push(0,1,0);colors.push(1,1,1);}tiles.push({positions:new Float32Array(positions),normals:new Float32Array(normals),colors:new Float32Array(colors)});}const group=new T.Group(),geo=new T.BoxGeometry(),mat=new T.MeshBasicMaterial();group.add(new T.Mesh(geo,[mat]));let submits=0;const core=globalThis.HZ100A01;const a=createTerrainEnvelope({streamChunks:true,submitTile:async spec=>{submits++;return createEnvelopePlan({core,edgeRows:spec.edgeRows,seed:spec.seed}).buildTile(spec.i,spec.j);}},840250,{THREE:T,terrain:{group,tiles}});try{assert.equal(a.chunkStats.resident,0);assert.equal(a.chunkStats.generated,0);assert.equal(a.chunkStats.bytes,0);assert.ok(a.chunkStats.descriptors>0);const height=a.sampleGround(-50,10),cam=new T.PerspectiveCamera(60,1,.1,1000);cam.position.set(-130,8,0);cam.lookAt(-200,8,0);a.updateChunks(cam,{prefetch:300,evict:350});await new Promise(resolve=>setImmediate(resolve));assert.ok(submits>0);assert.ok(a.chunkStats.workerCompleted>0);assert.ok(a.chunkStats.peakPending<=2);cam.position.set(1000,8,0);cam.lookAt(1100,8,0);for(let i=0;i<25;i++)a.updateChunks(cam);assert.equal(a.chunkStats.resident,0);assert.equal(a.chunkStats.bytes,0);assert.equal(a.sampleGround(-50,10),height);a.updateChunks(cam,{enabled:false});assert.equal(a.chunkStats.resident,a.chunkStats.descriptors);assert.ok(a.chunkStats.bytes>0);}finally{a.dispose();geo.dispose();mat.dispose();globalThis.HZ100A01=previous;}});

import {createWildlife} from 'pz/actor-integration.mjs';import {validateWildlifeState,advanceQuietDistantAnimal,initAnimal,stepAnimal} from 'pz/wildlife-behavior.mjs';
test('distant quiet wildlife branch exactly matches native simulation and does not suppress nearby stimuli',()=>{const a=initAnimal({id:'dog',position:[52,0,-44],radius:.53},0),b=structuredClone(a),world={walk(p,x,z){return [x,0,z];}};for(let i=0;i<9;i++){assert.equal(advanceQuietDistantAnimal(a,.1,[]),true);stepAnimal(b,.1,world,[b]);assert.deepEqual(a,b);}assert.equal(advanceQuietDistantAnimal(a,.1,[{kind:'infected',position:[53,0,-44]}]),false);});
test('wildlife continues outside view without loading models and resumes deterministic state after fresh runtime restore',()=>{const world={walk(p,x,z){return [x,0,z];}},make=()=>createWildlife({scene:new T.Scene(),world,ground:()=>0,library:{load(){throw Error('Distant model must not load');}},request(){}}),a=make(),b=make(),camera={position:new T.Vector3(175,5,75)},options={animate:false,simulate:true,stimuli:[{kind:'player',position:[175,0,75]}]};try{const first=a.snapshot();for(let i=0;i<303;i++)a.update(.1,camera,options);assert.ok(a.stats().distantSteps>0&&a.stats().quietSteps>0&&a.stats().moves>0);assert.notDeepEqual(a.snapshot(),first);a.hear([50,0,-44],5);const save=a.snapshot();assert.deepEqual(validateWildlifeState(save,first),save);b.restore(save);assert.deepEqual(b.snapshot(),save);for(let i=0;i<500;i++){a.update(.1,camera,options);b.update(.1,camera,options);}assert.deepEqual(a.snapshot(),b.snapshot());const bad=structuredClone(save);bad.animals[1].id=bad.animals[0].id;assert.throws(()=>b.restore(bad),/identity/);assert.deepEqual(a.snapshot(),b.snapshot());assert.ok([...a.entries.values()].every(e=>!e.model));}finally{a.dispose();b.dispose();}});

import {createRecipeResidency} from 'pz/render-spatial.mjs';
import {emitApartmentStaticBatches,buildApartmentBatchGeometry} from 'pz/apartment-three.mjs';
import {build as buildApartment} from 'pz/apartment-core.mjs';
test('apartment selected material recipes reemit the same full-generation attribute and index bytes',()=>{const m=buildApartment(840109),skip=new Set(),all=emitApartmentStaticBatches(T,m,skip);for(const key of ['0|glass','1|wood','2|rug','4|roof']){const b=all.get(key);if(!b)continue;const next=emitApartmentStaticBatches(T,m,skip,(l,k)=>l+'|'+k===key);assert.equal(next.size,1);assert.deepEqual(next.get(key),b);const a=buildApartmentBatchGeometry(T,b),c=buildApartmentBatchGeometry(T,next.get(key));try{for(const k of Object.keys(a.attributes))assert.deepEqual(a.attributes[k].array,c.attributes[k].array);assert.deepEqual(a.index?.array,c.index?.array);}finally{a.dispose();c.dispose();}}});
test('recipe residency evicts render buffers without retaining them and restores before a visible frame',()=>{const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,1000),mat=new T.MeshBasicMaterial(),rebuild=()=>{const g=new T.BoxGeometry(1,1,1);g.computeBoundingSphere();return g;},mesh=new T.Mesh(rebuild(),mat),caster=new T.Mesh(rebuild(),mat);caster.castShadow=true;mesh.position.z=100;scene.add(mesh,caster);let disposed=0;mesh.geometry.addEventListener('dispose',()=>disposed++);const s=createRecipeResidency(T,[{mesh,rebuild},{mesh:caster,rebuild}],{distance:30,prefetch:20,interval:0});try{assert.equal(s.stats.eligible,1);cam.lookAt(0,0,-1);s.update(cam,0);assert.equal(disposed,1);assert.equal(mesh.visible,false);assert.equal(Object.keys(mesh.geometry.attributes).length,0);assert.equal(s.stats.bytes,0);assert.equal(caster.castShadow,true);cam.lookAt(0,0,100);s.update(cam,1);assert.equal(mesh.visible,true);assert.equal(s.stats.restored,1);assert.equal(s.stats.bytes,s.stats.peakBytes);assert.equal(mesh.material,mat);}finally{s.dispose();mesh.geometry.dispose();caster.geometry.dispose();mat.dispose();}});

test('recipe async prefetch is bounded and stale completion after synchronous visible restore is discarded',async()=>{const mat=new T.MeshBasicMaterial(),rebuild=()=>{const g=new T.BoxGeometry();g.computeBoundingSphere();return g;},mesh=new T.Mesh(rebuild(),mat),scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,1000);mesh.position.z=100;scene.add(mesh);let finish;const s=createRecipeResidency(T,[{mesh,rebuild,prepare:()=>new Promise(r=>{finish=r;})}],{distance:65,prefetch:48,prepareDistance:60,maxPending:1,interval:0});try{cam.lookAt(0,0,-1);s.update(cam,0);assert.equal(s.stats.resident,0);cam.position.z=45;cam.lookAt(0,0,0);s.update(cam,1);await Promise.resolve();assert.equal(s.stats.pending,1);cam.position.z=60;cam.lookAt(0,0,0);s.update(cam,2);assert.equal(s.stats.syncRestores,1);const live=mesh.geometry,g=rebuild();let disposed=0;g.addEventListener('dispose',()=>disposed++);finish(g);await new Promise(r=>setImmediate(r));assert.equal(s.stats.pending,0);assert.equal(s.stats.discarded,1);assert.equal(disposed,1);assert.equal(mesh.geometry,live);}finally{s.dispose();mesh.geometry.dispose();mat.dispose();}});

import {apartmentRenderSpec} from 'pz/apartment-three.mjs';import {packApartmentBatch,unpackApartmentBatch} from 'pz/apartment-render-kernel.mjs';import {compactStaticGeometry as compactApartment} from 'pz/render-spatial.mjs';
test('worker-ready apartment recipes preserve every selected authored batch byte and AO UV',()=>{const model=buildApartment(840109),skip=new Set(),all=emitApartmentStaticBatches(T,model,skip);for(const b of all.values()){const spec=apartmentRenderSpec(model,skip,b.level,b.mat),p=packApartmentBatch(T,compactApartment,spec),a=buildApartmentBatchGeometry(T,b),c=unpackApartmentBatch(T,p);try{assert.deepEqual(Object.keys(a.attributes),Object.keys(c.attributes));for(const k of Object.keys(a.attributes))assert.deepEqual(a.attributes[k].array,c.attributes[k].array);assert.deepEqual(a.index?.array,c.index?.array);}finally{a.dispose();c.dispose();}}});

import {createShadowResidencyGuard} from 'pz/render-spatial.mjs';
test('shadow-aware recipe residency protects light-visible casters even outside player frustum, restores before light enters, and fails open for point shadows',()=>{const scene=new T.Scene(),sun=new T.DirectionalLight(),cam=new T.PerspectiveCamera(60,1,.1,1000),mat=new T.MeshBasicMaterial(),rebuild=()=>{const g=new T.BoxGeometry(1,1,1);g.computeBoundingSphere();return g;},mesh=new T.Mesh(rebuild(),mat);mesh.castShadow=true;mesh.position.z=100;scene.add(mesh,sun,sun.target);sun.castShadow=true;sun.position.set(0,20,100);sun.target.position.set(0,0,100);sun.shadow.camera.left=-5;sun.shadow.camera.right=5;sun.shadow.camera.top=5;sun.shadow.camera.bottom=-5;cam.lookAt(0,0,-1);let invalidated=0;const guard=createShadowResidencyGuard(T,scene),r=createRecipeResidency(T,[{mesh,rebuild}],{distance:30,prefetch:20,interval:0,shadowRequired:guard.required,shadowChanged:()=>invalidated++});try{guard.update();r.update(cam,0);assert.equal(r.stats.shadowProtected,1);assert.equal(r.stats.resident,1);sun.position.z=0;sun.target.position.z=0;guard.update();r.update(cam,1);assert.equal(r.stats.resident,0);assert.equal(invalidated,1);const point=new T.PointLight();point.castShadow=true;scene.add(point);guard.update();assert.equal(guard.status().uncertain,true);r.update(cam,2);assert.equal(r.stats.resident,1);assert.equal(invalidated,2);point.castShadow=false;guard.update();r.update(cam,3);assert.equal(r.stats.resident,0);sun.position.z=100;sun.target.position.z=100;guard.update();r.update(cam,4);assert.equal(r.stats.resident,1);assert.equal(invalidated,4);}finally{r.dispose();mesh.geometry.dispose();mat.dispose();sun.dispose();}});

test('all opaque A10 authored render recipes regenerate original exact index and attribute bytes',()=>{const a=createProceduralA10({textures:false},840110,{THREE:T,terrain:{sampleGround:()=>0}});try{assert.ok(a.renderRecipes.length>10);for(const r of a.renderRecipes){const g=r.rebuild();try{assert.deepEqual(Object.keys(g.attributes),Object.keys(r.mesh.geometry.attributes));for(const k of Object.keys(g.attributes))assert.deepEqual(g.attributes[k].array,r.mesh.geometry.attributes[k].array,r.mesh.name+' '+k);assert.deepEqual(g.index?.array,r.mesh.geometry.index?.array,r.mesh.name);}finally{g.dispose();}}}finally{a.dispose();}});
test('recipe owner replaces disposed buffer references rather than retaining CPU data',()=>{const scene=new T.Scene(),cam=new T.PerspectiveCamera(60,1,.1,1000),mat=new T.MeshBasicMaterial(),rebuild=()=>{const g=new T.BoxGeometry();g.computeBoundingSphere();return g;},mesh=new T.Mesh(rebuild(),mat),owned=new Set([mesh.geometry]),old=mesh.geometry;mesh.position.z=100;scene.add(mesh);const r=createRecipeResidency(T,[{mesh,rebuild,replaceGeometry:(a,b)=>{owned.delete(a);owned.add(b);}}],{interval:0});try{cam.lookAt(0,0,-1);r.update(cam,0);assert.ok(!owned.has(old));assert.equal(owned.size,1);cam.lookAt(0,0,100);r.update(cam,1);assert.deepEqual([...owned],[mesh.geometry]);assert.equal(r.stats.restored,1);}finally{r.dispose();for(const g of owned)g.dispose();mat.dispose();}});

import {createAsset as createRetailBakery} from 'pz/a15-bakery-three.mjs';import {createAsset as createRetailPharmacy} from 'pz/a16-pharmacy-three.mjs';
test('all opaque retail fitout and floor recipes preserve exact source buffers and leave moving fixtures outside residency',()=>{for(const factory of [createRetailBakery,createRetailPharmacy]){const a=factory({textures:false},840115,{THREE:T,mixed:{localPoint:(...p)=>p}});try{assert.ok(a.renderRecipes.length>4);for(const r of a.renderRecipes){assert.notEqual(r.mesh.parent,a.drawer);assert.notEqual(r.mesh.parent,a.cabinet);const g=r.rebuild();try{assert.deepEqual(Object.keys(g.attributes),Object.keys(r.mesh.geometry.attributes));for(const k of Object.keys(g.attributes))assert.deepEqual(g.attributes[k].array,r.mesh.geometry.attributes[k].array,r.mesh.name+' '+k);assert.deepEqual(g.index?.array,r.mesh.geometry.index?.array);}finally{g.dispose();}}}finally{a.dispose();}}});


// Compare indexed collision with full original door scans on the actual A09 layout.
test('A09 swept door broadphase preserves closed and animated leaf collision',async()=>{
 const {build,canOccupy,doorLeafHit}=await import('pz/apartment-core.mjs');
 const model=build(),reference={...model,doorIndex:null};let seed=12072026,checked=0,full=0;
 const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<16000;i++){
  const d=model.doors[i%model.doors.length],mid=(d.a+d.b)/2;
  const x=(d.axis==='x'?mid:d.at)+(rand()-.5)*5,z=(d.axis==='x'?d.at:mid)+(rand()-.5)*5,y=d.y+(rand()-.5)*4;
  const r=i%8===0?.42:.28,h=i%2===0?1.75:1.2,angle=rand()*Math.PI/2;
  const open=new Set(model.doors.filter((_,j)=>(j+i)%3===0).map(q=>q.id));
  assert.equal(canOccupy(model,x,y,z,r,h,open),canOccupy(reference,x,y,z,r,h,open));
  const candidates=model.doorIndex.at(x,z);checked+=candidates.length;full+=model.doors.length;
  const all=model.doors.filter(q=>doorLeafHit(q,angle,x,y,z,.28,h)).map(q=>q.id);
  assert.deepEqual(candidates.filter(q=>doorLeafHit(q,angle,x,y,z,.28,h)).map(q=>q.id),all);
 }
 assert.ok(checked<full*.6,'candidate reduction must exceed 40%');
 console.log('A09 swept door candidate checks',JSON.stringify({checked,full,reduction:1-checked/full}));
});

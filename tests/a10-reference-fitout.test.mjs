import test from 'node:test';import assert from 'node:assert/strict';import * as T from 'three';
import {buildShell,layout,canOccupy,supportAt,slabHeadroom,resolveMXView,auditMXRoutes} from 'pz/a10-core.mjs';
import {createAsset as A10} from 'pz/a10-three.mjs';
import {createAsset as A15} from 'pz/a15-bakery-three.mjs';
import {createAsset as A16} from 'pz/a16-pharmacy-three.mjs';
test('reference fitout maintains room functions, circulation, and balcony access',()=>{const m=buildShell();assert.deepEqual(layout.levels,[0,3.8,7,10.2]);assert.equal(m.treads.length,72);for(const y of layout.levels.slice(1))for(let x=-10.5;x<=7;x+=.25)assert.ok(canOccupy(m,x,y,1.88),'hall '+[x,y]);assert.ok(canOccupy(m,-4.4,3.8,-.25));assert.ok(canOccupy(m,3.9,3.8,-.25));assert.ok(m.boxes.some(q=>q.form==='cup'));assert.ok(m.boxes.some(q=>q.form==='leaf'));assert.ok(m.boxes.some(q=>q.form==='shade'));assert.ok(m.boxes.some(q=>q.form==='art'));assert.ok(m.tris.some(q=>q.material==='blueDrape'));assert.ok(m.boxes.some(q=>q.material==='handrailOak'));assert.equal(m.roomPolish[2].zones.includes('Linen Store'),true);});
test('assembled A10, bakery and pharmacy geometry, power and save round-trip',()=>{const a=A10({textures:false},840110,{THREE:T,terrain:{sampleGround:()=>0}}),b=A15({textures:false},840115,{THREE:T,mixed:a}),p=A16({textures:false},840116,{THREE:T,mixed:a});
try{for(const asset of [a,b,p]){let meshes=0;asset.group.traverse(o=>{if(!o.isMesh)return;meshes++;assert.ok(o.geometry&&o.material);const pos=o.geometry.attributes.position;for(const x of pos.array)assert.ok(Number.isFinite(x));});assert.ok(meshes>0);}
for(const asset of [b,p]){asset.setPower(true);const s=asset.serialize();asset.setPower(false);asset.restore(s);assert.deepEqual(asset.serialize(),s);}
assert.ok(a.geometryStats.staticBatches<90);assert.ok(a.geometryStats.staticTriangles<160000);console.log('MX reference A10 geometry',JSON.stringify(a.geometryStats));}finally{p.dispose();b.dispose();a.dispose();}});

test('MX nosing split maintains original top and support',()=>{const m=buildShell(),noses=m.boxes.filter(b=>b.material==='stairNose');assert.equal(noses.length,72);for(const b of noses){const tread=m.treads.find(t=>Math.abs(t.x-b.x)<1e-8&&Math.abs(t.y-(b.y+b.h/2-.002))<1e-8&&Math.abs(t.z-b.z)<.15);assert.ok(tread);const adjacent=m.boxes.filter(q=>q.material==='step'&&Math.abs(q.x-b.x)<1e-8&&Math.abs(q.y+.105-tread.y)<1e-8&&Math.abs(q.z-tread.z)<.1);assert.ok(adjacent.some(q=>Math.abs(q.z-b.z)>=(q.d+b.d)/2-1e-8));assert.ok(Math.abs(supportAt(m,tread.x,tread.z,tread.y)-tread.y)<1e-8);} });
test('MX 23 inspection views and commons fixtures',()=>{const m=buildShell();assert.equal(m.mxViews.length,23);assert.equal(new Set(m.mxViews.map(v=>v.id)).size,23);for(const v of m.mxViews)assert.ok([...v.from,...v.to].every(Number.isFinite));assert.equal(m.stairLandings.length,6);for(const y of [3.8,7,10.2])for(let x=-10.5;x<=7;x+=.2)assert.ok(canOccupy(m,x,y,1.88));assert.ok(m.boxes.filter(b=>b.form==='soft'&&b.y>10.2&&b.z>7.5).length>=16);});

test('MX interior wall faces use floor finishes without altering authoritative exterior collisions',()=>{const m=buildShell();const faces=m.boxes.filter(b=>b.interiorFinish);assert.ok(faces.length>50);assert.ok(faces.every(b=>m.colliders.includes(b)&&['stone','stucco'].includes(b.material)));assert.deepEqual(new Set(faces.map(b=>b.interiorFinish)),new Set(['plaster','softLichen','softClay']));});
test('MX upper-floor route flood fill and validated camera clearance',()=>{const m=buildShell();const routes=auditMXRoutes(m);console.log('MX route audit',JSON.stringify(routes));assert.equal(routes.length,3);for(const r of routes){assert.ok(r.reachable>100);assert.equal(r.reachable,r.walkable,'disconnected '+JSON.stringify(r.disconnected));assert.ok(r.targets.every(t=>t.reachable),'unreachable '+JSON.stringify(r));}const poses=m.mxViews.filter(v=>!['R05','R06','R07','R08'].includes(v.id)).map(v=>resolveMXView(m,v));console.log('MX validated poses',poses.filter(Boolean).length,'of',poses.length);assert.ok(poses.filter(Boolean).length>=17);for(const v of poses.filter(Boolean)){const [x,y,z]=v.from;assert.ok(canOccupy(m,x,y-1.65,z));assert.ok(slabHeadroom(m,x,y-1.65,z)>=1.75);assert.ok(v.offset<=1.45);}});

import {buildBakery,isBakeryClear} from 'pz/a15-bakery-core.mjs';
import {buildPharmacy,isPharmacyClear} from 'pz/a16-pharmacy-core.mjs';
test('MX all 23 inspection positions clear actual shell and ground-floor retail collision',()=>{const m=buildShell(),b=buildBakery(),p=buildPharmacy(),poses=m.mxViews.map(v=>resolveMXView(m,v,(x,y,z)=>y>3.4||isBakeryClear(b,x,z)&&isPharmacyClear(p,x,z)));console.log('MX retail and all poses',JSON.stringify(m.mxViews.map((v,i)=>({id:v.id,pose:poses[i]?.from??null,offset:poses[i]?.offset??null}))));assert.equal(poses.filter(Boolean).length,23);assert.ok(poses.find(v=>v.id==='R06').from[0]<-3.3,'bakery camera must remain on bakery side of lobby wall');});

import {a10Blueprint,auditA10Blueprint,worldPoint,localPoint} from 'pz/a10-core.mjs';
test('independent blueprint schedule matches all 59 exterior openings, exact wall thickness, datums and planar roof',()=>{const m=buildShell(),audit=auditA10Blueprint(m),p=[[-12,-9],[7,-9],[12,-4],[12,9],[-12,9]],e=[[-12.42,-9.42],[7.174,-9.42],[12.42,-4.174],[12.42,9.42],[-12.42,9.42]];
 assert.deepEqual(layout.footprint,p);assert.deepEqual(layout.levels,[0,3.8,7,10.2]);assert.deepEqual(m.roofVertices.slice(0,5),e.map(([x,z])=>[x,13.4,z]));assert.deepEqual(m.roofVertices.slice(5),[[-4.1,16.2,0],[4.1,16.2,0]]);
 const rows={S:[[[1.7,2],[4.7,2.4],[7.55,1.45],[11,1.6],[14.6,2.4],[17.5,1.8]],[[2,2.9],[6,2.35],[9.05,1.4],[12,1.35],[15,1.65],[17.45,1.65]]],SW:[[[Math.sqrt(50)/2,4.2]],[[Math.sqrt(50)/2,2.6]]],W:[[[2.2,2.75],[6.35,1.65],[10.5,1.58]],[[2,2.2],[6.4,1.65],[10.4,2.65]]],N:[[[3,1.5],[8,1.1],[17,1.4],[21,1.55]],[[2.1,1.75],[7.1,1.55],[12,1.35],[17,1.6],[22,1.55]]],E:[[[3,1.35],[8,1.4],[14,1.35]],[[2.5,1.35],[7.5,1.5],[13.6,1.4]]]};
 for(const [face,[gf,upper]] of Object.entries(rows))for(let level=0;level<4;level++){const o=m.openings.filter(o=>o.face===face&&o.level===level);const l1={S:[[4.7,4.8],[9.35,.7],[14.85,5]],SW:[[Math.sqrt(50)/2,4.2]],W:upper,N:[[2,1.5],[8,4.8],[13.2,1.1],[19.5,3.8]],E:upper};assert.deepEqual(o.map(o=>[o.u,o.w]),level===3?{...l1,S:[[4.7,3.6],[9.35,1.1],[14.85,3.6]],N:[[2,1.5],[8,3.6],[13.2,1.1],[19.5,3.6]]}[face]:level?l1[face]:gf);for(const v of o){const [lo,hi]=!level?v.kind==='door'?[.015,2.71]:[.28,2.71]:v.kind==='balcony'?[.12,2.44]:[.86,2.39];assert.ok(Math.abs(v.sill-lo)<1e-9&&Math.abs(v.sill+v.height-hi)<1e-9);}}
 assert.equal(audit.status,'SHELL_SCHEDULE_PASS');assert.equal(audit.openingCount,59);assert.equal(audit.doorCount,3);assert.equal(audit.balconyGlazingCount,12);assert.equal(audit.roof.triangles,7);assert.deepEqual(m.doors.map(x=>x.id),['BAKERY','LOBBY','PHARMACY']);assert.equal(m.signs.find(x=>x.id==='BAKERY').e.id,'S');assert.equal(m.signs.find(x=>x.id==='BAKERY').u,4.7);
 for(const f of a10Blueprint.roofFaces){const points=f.map(i=>new T.Vector3(...m.roofVertices[i])),n=new T.Vector3().subVectors(points[1],points[0]).cross(new T.Vector3().subVectors(points[2],points[0])).normalize();assert.ok(n.length()>.99);for(const q of points)assert.ok(Math.abs(n.dot(q.clone().sub(points[0])))<1e-8);}
 for(const t of m.tris.filter(t=>t.material==='slate')){const [a,b,c]=t.p.map(p=>new T.Vector3(...p));assert.ok(b.sub(a).cross(c.sub(a)).y>0);}
 assert.ok(!m.boxes.some(b=>b.y+b.h/2>16.2+1e-6));assert.ok(localPoint(...worldPoint(2,7,-3,1.2),1.2).every((v,i)=>Math.abs(v-[2,7,-3][i])<1e-9));console.log('A10 blueprint dimensional audit',JSON.stringify(audit));
});
test('adjacent wall mitres meet on the exact inward offset line and retain conservative solid collision',()=>{const m=buildShell(),edges=a10Blueprint.edges,w=layout.wallThickness;const point=(e,u)=>[e.a[0]+u*e.ux-w*e.uz,e.a[1]+u*e.uz+w*e.ux];for(let i=0;i<5;i++)for(let L=0;L<4;L++){const y=layout.levels[L],e=edges[i],next=edges[(i+1)%5],a=m.boxes.find(b=>b.shellWall?.face===e.id&&b.shellWall.bottom===y&&Math.abs(b.shellWall.end-e.len)<1e-9),b=m.boxes.find(b=>b.shellWall?.face===next.id&&b.shellWall.bottom===y&&b.shellWall.start===0);assert.ok(a&&b);const p=point(e,e.len-a.wallMitre.end),q=point(next,b.wallMitre.start);assert.ok(Math.hypot(p[0]-q[0],p[1]-q[1])<1e-8);assert.equal(a.d,.25);assert.equal(b.d,.25);assert.ok(m.colliders.includes(a)&&m.colliders.includes(b));}});

import {balconyPoint} from 'pz/a10-core.mjs';
test('all twelve balcony openings retain dimensions and have real sliding clearance, supported slabs and continuous guards',()=>{const m=buildShell();assert.equal(m.balconies.length,12);for(const d of m.balconies){const u=d.u+d.width/2,[x,z]=balconyPoint(d,u,.14),closed=new Map(),open=new Map([[d.id,d.travel]]);assert.equal(canOccupy(m,x,d.floor+d.sill,z,closed),false,d.id+' closed');assert.equal(canOccupy(m,x,d.floor+d.sill,z,open),true,d.id+' open');for(const v of [.25,.10,-.10,-.35,-.65]){const [X,Z]=balconyPoint(d,u,v),y=supportAt(m,X,Z,d.floor+.12);assert.ok(y>=d.floor&&y<=d.floor+.121,d.id+' support '+v);assert.ok(canOccupy(m,X,y,Z,open),d.id+' clear '+v);}const [gx,gz]=balconyPoint(d,u,-d.depth+.10);assert.equal(canOccupy(m,gx,d.slabY,gz,open),false,d.id+' front guard');for(const u1 of [d.start+.08,d.end-.08]){const [X,Z]=balconyPoint(d,u1,-.60);assert.equal(canOccupy(m,X,d.slabY,Z,open),false,d.id+' side guard');}}});
test('assembled balcony opener uses existing interaction state and legacy saves close new leaves safely',()=>{const a=A10({textures:false},840110,{THREE:T,terrain:{sampleGround:()=>0}});try{assert.equal(a.balconyMeshes.size,12);const d=a.model.balconies[0],legacy=a.serialize();delete legacy.balconies;assert.equal(a.toggleDoor(d.id),true);assert.equal(a.doorOpening(d.id),true);for(let i=0;i<Math.ceil(d.travel/.11)+2;i++)a.update(.1);assert.equal(a.balconyMeshes.get(d.id).angle,d.travel);const saved=a.serialize();a.restore(legacy);assert.equal(a.balconyMeshes.get(d.id).angle,0);a.restore(saved);assert.deepEqual(a.serialize(),saved);}finally{a.dispose();}});

test('finished ground datum and all roof face UV metres match physical geometry',()=>{const m=buildShell();assert.ok(Math.abs(m.floors[0].y+m.floors[0].h+.004)<1e-9);assert.equal(supportAt(m,-5,-7,0),0);const lobby=m.boxes.find(b=>b.material==='lobbyTerrazzo');assert.ok(Math.abs(lobby.y+lobby.h/2)<1e-9);for(const t of m.tris.filter(t=>t.material==='slate')){assert.equal(t.uvMeters.length,3);for(let i=0;i<3;i++){const j=(i+1)%3,d3=Math.hypot(...t.p[i].map((x,k)=>x-t.p[j][k])),d2=Math.hypot(...t.uvMeters[i].map((x,k)=>x-t.uvMeters[j][k]));assert.ok(Math.abs(d3-d2)<1e-8,'roof texel metric distortion');}}const a=A10({textures:false},840110,{THREE:T,terrain:{sampleGround:()=>0}}),b=A15({textures:false},840115,{THREE:T,mixed:a}),p=A16({textures:false},840116,{THREE:T,mixed:a});try{assert.equal(b.group.getObjectByName('VIS_A15_FLOOR_FINISH').position.y,0);assert.equal(p.group.getObjectByName('VIS_A16_FLOOR_FINISH').position.y,0);assert.ok(Math.abs(b.model.boxes.find(q=>q.id==='VIS_A15_entry_mat').y-.007)<1e-8);assert.equal(auditA10Blueprint(a.model).status,'SHELL_SCHEDULE_PASS');}finally{p.dispose();b.dispose();a.dispose();}});


test('ground reference fitout first increment: four gondolas and four round seating clusters, legacy routes retained',()=>{
 const m=buildShell(),b=buildBakery(),p=buildPharmacy();
 assert.equal(p.solids.filter(o=>o.id.endsWith('gondola_base')).length,4);
 assert.equal(b.seating.length,4);assert.equal(b.boxes.filter(o=>/T[1-4]_tabletop$/.test(o.id)&&o.form==='cylinder').length,4);
 assert.equal(b.solids.filter(o=>/T[1-4]_chair_[0-3]_seat$/.test(o.id)).length,16);
 for(const t of b.seating){const q=b.boxes.find(o=>o.id==='VIS_A15_'+t.id+'_tabletop');assert.ok(Math.abs(q.y+q.h/2-.75)<1e-9);for(const o of b.solids.filter(o=>o.id.startsWith('VIS_A15_'+t.id+'_chair'))){assert.ok(Math.abs(o.y-.445)<1e-9);assert.ok(Math.abs(Math.hypot(o.x-t.x,o.z-t.z)-.73)<1e-9);}}
 const overlap=(a,c)=>Math.abs(a.x-c.x)<(a.w+c.w)/2-1e-8&&Math.abs(a.z-c.z)<(a.d+c.d)/2-1e-8;
 for(const a of b.solids.filter(o=>/^VIS_A15_T[1-4]_/.test(o.id)))for(const c of b.solids)if(a!==c)assert.ok(!overlap(a,c),a.id+' '+c.id);
 const angles=new Map(m.doors.map(d=>[d.id,Math.PI/2])),clear=(x,z)=>canOccupy(m,x,0,z,angles)&&isBakeryClear(b,x,z)&&isPharmacyClear(p,x,z);
 function reachable(start,targets){const q=[start],seen=new Set([start.join(',')]);assert.ok(clear(start[0]/10,start[1]/10));for(let h=0;h<q.length;h++){const [x,z]=q[h];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Z=z+dz,k=X+','+Z;if(X< -117||X>117||Z< -87||Z>87||seen.has(k)||!clear(X/10,Z/10)||!clear((x+X)/20,(z+Z)/20))continue;seen.add(k);q.push([X,Z]);}}for(const t of targets)assert.ok(seen.has(t.join(',')),'unreachable '+t);}
 reachable([-10,-70],[[-73,-79],[-50,-5],[-50,60],[-95,60],[46,-78],[39,60],[88,60],[-10,-50],[0,28]]);
});


test('bakery display food stays on its existing tray beneath the display ceiling; second pharmacy checkout is present',()=>{
 const b=buildBakery(),p=buildPharmacy(),trays=b.boxes.filter(o=>o.id==='VIS_A15_empty_tray');
 assert.equal(b.displayCount,56);assert.equal(b.boxes.filter(o=>o.id.startsWith('VIS_A15_display_pastry_')).length,56);
 for(const o of b.boxes.filter(o=>o.id.startsWith('VIS_A15_display_pastry_'))){assert.ok(trays.some(t=>Math.abs(o.y-o.h/2-t.y-t.h/2)<1e-9&&Math.abs(o.x-t.x)+o.w/2<t.w/2&&Math.abs(o.z-t.z)+o.d/2<t.d/2),o.id);assert.ok(o.y+o.h/2<1.369);assert.ok(!b.solids.includes(o));}
 assert.equal(p.boxes.filter(o=>/VIS_A16_pos(?:_second)?_screen$/.test(o.id)).length,2);
});


test('L1 reference rooms, four independent door leaves, balcony access and full corridor connection',()=>{
 const m=buildShell(),angles=new Map(m.interiorDoors.map(d=>[d.id,Math.PI/2]));assert.equal(m.interiorDoors.filter(d=>d.level===1).length,4);
 const expected={B1:[6.6,2],B2:[5,2],B3:[7.8,1.6],B4:[7,1.6]};
 const balconies=m.balconies.filter(d=>d.level===1);assert.equal(balconies.length,4);
 for(const d of balconies){const [w,h]=expected[d.id.slice(-2)];assert.ok(Math.abs(d.end-d.start-w)<1e-8);assert.equal(d.depth,h);angles.set(d.id,d.travel);}
 const routes=auditMXRoutes(m);for(const r of routes){assert.equal(r.reachable,r.walkable);assert.ok(r.targets.every(t=>t.reachable));}
 const clear=(x,z)=>supportAt(m,x,z,3.8)===3.8&&canOccupy(m,x,3.8,z,angles)&&slabHeadroom(m,x,3.8,z)>=1.75;
 const q=[[60,19]],seen=new Set(['60,19']);assert.ok(clear(6,1.9));
 for(let i=0;i<q.length;i++){const [x,z]=q[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Z=z+dz,k=X+','+Z;if(X< -117||X>117||Z< -87||Z>87||seen.has(k)||!clear(X/10,Z/10)||!clear((x+X)/20,(z+Z)/20))continue;seen.add(k);q.push([X,Z]);}}
 for(const d of balconies){const u=d.u+d.width/2,[x,z]=balconyPoint(d,u,.7);assert.ok(seen.has(Math.round(x*10)+','+Math.round(z*10)),d.id+' interior approach');let last=3.8;for(let v=.7;v>=-.66;v-=.05){const [X,Z]=balconyPoint(d,u,v),y=supportAt(m,X,Z,last);assert.ok(Number.isFinite(y)&&Math.abs(y-last)<=.205&&canOccupy(m,X,y,Z,angles),d.id+' threshold '+v);last=y;}}
});
test('L1 door and relocated balcony saves round-trip, legacy leaves close without changing upper IDs',()=>{
 const a=A10({textures:false},840110,{THREE:T,terrain:{sampleGround:()=>0}});try{
  const ids=a.model.interiorDoors.filter(d=>d.level===1).map(d=>d.id);assert.equal(ids.length,4);const old=a.serialize();
  for(const id of ids){delete old.operable[id];delete old.doors[id];assert.equal(a.toggleDoor(id),true);}
  for(const id of Object.keys(old.balconies).filter(id=>id.startsWith('BALCONY_L1_')))delete old.balconies[id];
  for(const id of ['BALCONY_S_L1_2000','BALCONY_S_L1_6000','BALCONY_S_L1_17450','BALCONY_SW_L1_3536'])old.balconies[id]={v:1,id,kind:'slider',progress:0,target:0,locked:false,broken:false,hits:0};
  const d=a.model.balconies.find(d=>d.level===1);assert.equal(a.toggleDoor(d.id),true);for(let i=0;i<40;i++)a.update(.1);
  const current=a.serialize();a.restore(old);assert.equal(a.balconyMeshes.get(d.id).angle,0);for(const id of ids)assert.equal(a.doorMeshes.get(id).angle,0);
  a.restore(current);assert.deepEqual(a.serialize(),current);
 }finally{a.dispose();}
});


test('L2 library count, balcony stack, circulation and major furniture separation',()=>{
 const m=buildShell(),counts=(room,kind)=>m.libraryPlacements.filter(p=>p.room===room&&p.kind===kind).length;
 for(const [room,kind,n] of [['Rear Reference Nook','sofa',1],['Rear Reference Nook','armchair',1],['Rear Reference Nook','bookshelf',2],['Quiet Individual Study','desk',1],['Quiet Individual Study','office-chair',1],['Shared Workspace','desk',2],['Shared Workspace','display',2],['Shared Workspace','office-chair',4],['Main Reading Room','sofa',1],['Main Reading Room','armchair',1],['Main Reading Room','reading-chair',2],['Main Reading Room','bookshelf',3]])assert.equal(counts(room,kind),n);
 assert.equal(m.libraryPlacements.filter(p=>p.kind==='outdoor-chair').length,8);assert.equal(m.libraryPlacements.filter(p=>p.kind==='outdoor-table').length,3);assert.equal(counts('BALCONY_L2_B1','outdoor-table'),0);
 assert.equal(m.interiorDoors.filter(d=>d.level===2).length,4);
 const angles=new Map(m.interiorDoors.map(d=>[d.id,Math.PI/2])),balconies=m.balconies.filter(d=>d.level===2);assert.equal(balconies.length,4);
 for(const d of balconies){const lower=m.balconies.find(b=>b.id===d.id.replace('L2','L1'));for(const k of ['u','start','end','depth','openingStart','openingEnd'])assert.equal(d[k],lower[k]);angles.set(d.id,d.travel);}
 const clear=(x,z)=>supportAt(m,x,z,7)===7&&canOccupy(m,x,7,z,angles)&&slabHeadroom(m,x,7,z)>=1.75;
 const q=[[60,19]],seen=new Set(['60,19']);assert.ok(clear(6,1.9));
 for(let i=0;i<q.length;i++){const [x,z]=q[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Z=z+dz,k=X+','+Z;if(X< -117||X>117||Z< -87||Z>87||seen.has(k)||!clear(X/10,Z/10)||!clear((x+X)/20,(z+Z)/20))continue;seen.add(k);q.push([X,Z]);}}
 for(const d of balconies){const u=d.u+d.width/2,[x,z]=balconyPoint(d,u,.7);assert.ok(seen.has(Math.round(x*10)+','+Math.round(z*10)),d.id);let last=7;for(let v=.7;v>=-.66;v-=.05){const [X,Z]=balconyPoint(d,u,v),y=supportAt(m,X,Z,last);assert.ok(Number.isFinite(y)&&Math.abs(y-last)<=.205&&canOccupy(m,X,y,Z,angles),d.id+' threshold '+v);last=y;}}
 const byId=new Map(m.colliders.map(b=>[b.id,b]));
 function overlap(a,b){const ca=Math.cos(a.yaw),sa=Math.sin(a.yaw),cb=Math.cos(b.yaw),sb=Math.sin(b.yaw),u=[ca,-sa],v=[sa,ca],r=[cb,-sb],s=[sb,cb],dot=(p,q)=>p[0]*q[0]+p[1]*q[1],delta=[b.x-a.x,b.z-a.z];return [u,v,r,s].every(t=>Math.abs(dot(t,delta))<Math.abs(dot(t,u))*a.w/2+Math.abs(dot(t,v))*a.d/2+Math.abs(dot(t,r))*b.w/2+Math.abs(dot(t,s))*b.d/2-.006);}
 const p=m.libraryPlacements;assert.equal(new Set(p.map(p=>p.id)).size,p.length);for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)for(const a of p[i].colliderIds)for(const b of p[j].colliderIds)assert.ok(!overlap(byId.get(a),byId.get(b)),p[i].id+' intersects '+p[j].id);
 for(const r of auditMXRoutes(m)){assert.equal(r.reachable,r.walkable);assert.ok(r.targets.every(t=>t.reachable));}
 for(const t of m.treads){assert.ok(canOccupy(m,t.x,t.y,t.z));assert.ok(slabHeadroom(m,t.x,t.y,t.z)>=1.75);}
});
test('L2 migration preserves L1 and L3 balcony snapshots and safely resets replaced L2 leaves',()=>{
 const a=A10({textures:false},840110,{THREE:T,terrain:{sampleGround:()=>0}});try{
 const snapshot=a.serialize(),old=a.serialize(),id='BALCONY_L2_B2',door='L2_NORTH_WEST';
 for(const k of Object.keys(old.balconies).filter(k=>k.startsWith('BALCONY_L2_')))delete old.balconies[k];
 for(const k of ['BALCONY_S_L2_2000','BALCONY_S_L2_6000','BALCONY_S_L2_17450','BALCONY_SW_L2_3536'])old.balconies[k]={v:1,id:k,kind:'slider',progress:0,target:0,locked:false,broken:false,hits:0};
 for(const k of Object.keys(old.operable).filter(k=>k.startsWith('L2_'))){delete old.operable[k];delete old.doors[k];}
 a.toggleDoor(id);a.toggleDoor(door);for(let i=0;i<40;i++)a.update(.1);
 const opened=a.serialize();a.restore(old);assert.equal(a.balconyMeshes.get(id).angle,0);assert.equal(a.doorMeshes.get(door).angle,0);
 for(const k of Object.keys(snapshot.balconies).filter(k=>!k.startsWith('BALCONY_L2_')))assert.deepEqual(a.serialize().balconies[k],snapshot.balconies[k]);a.restore(opened);assert.deepEqual(a.serialize(),opened);
 }finally{a.dispose();}
});


test('L3 commons reference counts, counters, compact balcony paths, safe final stair termination',()=>{
 const m=buildShell(),p=m.commonsPlacements,counts=k=>p.filter(v=>v.kind===k).length;
 for(const [k,n] of [['sofa',1],['armchair',2],['bookshelf',2],['coffee-table',1],['sorting-counter',1],['prep-counter',1],['dining-table',1],['dining-chair',6],['runner',2],['outdoor-chair',8],['outdoor-plant',4]])assert.equal(counts(k),n);
 for(const [k,w,d] of [['sorting-counter',2.4,1],['prep-counter',3.6,1],['dining-table',2.76,1.06]]){const v=p.find(x=>x.kind===k);assert.ok(v.boxIds.some(id=>m.boxes.some(b=>b.id===id&&Math.abs(b.w-w)<1e-8&&Math.abs(b.d-d)<1e-8)));}
 const chairs=p.filter(v=>v.kind==='dining-chair');assert.equal(chairs.filter(v=>v.z< -4.42).length,3);assert.equal(chairs.filter(v=>v.z> -4.42).length,3);
 assert.equal(m.stairLandings.filter(v=>v.role==='return-only landing').length,1);assert.equal(m.stairLandings.at(-1).w,1.69);assert.equal(m.stairLandings.at(-1).d,.81);assert.ok(m.treads.every(t=>t.y<=10.2));assert.equal(m.treads.length,72);
 const a=new Map(m.interiorDoors.map(d=>[d.id,Math.PI/2])),balconies=m.balconies.filter(d=>d.level===3);assert.equal(balconies.length,4);
 for(const d of balconies){assert.ok(Math.abs(d.end-d.start-4)<1e-8);assert.equal(d.depth,1.2);a.set(d.id,d.travel);}
 const clear=(x,z)=>supportAt(m,x,z,10.2)===10.2&&canOccupy(m,x,10.2,z,a)&&slabHeadroom(m,x,10.2,z)>=1.75;
 const q=[[60,19]],seen=new Set(['60,19']);assert.ok(clear(6,1.9));
 for(let i=0;i<q.length;i++){const [x,z]=q[i];for(const [dx,dz] of [[1,0],[-1,0],[0,1],[0,-1]]){const X=x+dx,Z=z+dz,k=X+','+Z;if(X< -117||X>117||Z< -87||Z>87||seen.has(k)||!clear(X/10,Z/10)||!clear((x+X)/20,(z+Z)/20))continue;seen.add(k);q.push([X,Z]);}}
 for(const d of balconies){const u=d.u+d.width/2,[x,z]=balconyPoint(d,u,.7);assert.ok(seen.has(Math.round(x*10)+','+Math.round(z*10)),d.id);let last=10.2;for(let v=.7;v>=-.66;v-=.05){const [X,Z]=balconyPoint(d,u,v),y=supportAt(m,X,Z,last);assert.ok(Number.isFinite(y)&&Math.abs(y-last)<=.205&&canOccupy(m,X,y,Z,a),d.id+' threshold '+v);last=y;}}
 for(const r of auditMXRoutes(m)){assert.equal(r.reachable,r.walkable);assert.ok(r.targets.every(t=>t.reachable));}
 const byId=new Map(m.colliders.map(b=>[b.id,b]));
 function overlap(a,b){const ca=Math.cos(a.yaw),sa=Math.sin(a.yaw),cb=Math.cos(b.yaw),sb=Math.sin(b.yaw),u=[ca,-sa],v=[sa,ca],r=[cb,-sb],s=[sb,cb],dot=(p,q)=>p[0]*q[0]+p[1]*q[1],delta=[b.x-a.x,b.z-a.z];return [u,v,r,s].every(t=>Math.abs(dot(t,delta))<Math.abs(dot(t,u))*a.w/2+Math.abs(dot(t,v))*a.d/2+Math.abs(dot(t,r))*b.w/2+Math.abs(dot(t,s))*b.d/2-.006);}
 for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)for(const A of p[i].colliderIds)for(const B of p[j].colliderIds)assert.ok(!overlap(byId.get(A),byId.get(B)),p[i].id+' intersects '+p[j].id);
});
test('whole A10 indexed moving glazing preserves full scan collision',()=>{
 const m=buildShell(),old={...m,doorBroadphase:null,balconyBroadphase:null};let seed=7122026,checked=0,full=0;
 const rng=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<16000;i++){const all=[...m.allDoors,...m.balconies],d=all[i%all.length],e=d.edge,x=e.a[0]+e.ux*d.u+(rng()-.5)*5,z=e.a[1]+e.uz*d.u+(rng()-.5)*5,y=d.y+(rng()-.5)*2,r=i%8===0?.42:.28,h=i%2===0?1.75:1.2,a=new Map(all.map(q=>[q.id,rng()*(q.travel??Math.PI/2)]));assert.equal(canOccupy(m,x,y,z,a,r,h),canOccupy(old,x,y,z,a,r,h));if(r<=.28){checked+=m.doorBroadphase.at(x,z).length+m.balconyBroadphase.at(x,z).length;full+=all.length;}}
 assert.ok(checked<full*.65);console.log('A10 movable glazing candidates',JSON.stringify({checked,full,reduction:1-checked/full}));
});

test('indexed stair support, balcony thresholds and headroom retain full scan parity',()=>{
 const m=buildShell(),old={...m,treadBroadphase:null,landingBroadphase:null,balconySupportBroadphase:null};let seed=20261207,full=0,local=0;const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
 for(let i=0;i<30000;i++){const d=m.balconies[i%m.balconies.length],x=i%3===0?d.edge.a[0]+d.edge.ux*d.u+(rand()-.5)*7:i%3===1?-1+(rand()-.5)*6:(rand()-.5)*30,z=i%3===0?d.edge.a[1]+d.edge.uz*d.u+(rand()-.5)*7:i%3===1?5+(rand()-.5)*7:(rand()-.5)*25,y=i%4===0?rand()*14:[0,3.8,7,10.2][i%4],r=i%7===0?.44:.28;assert.equal(supportAt(m,x,z,y),supportAt(old,x,z,y));assert.equal(slabHeadroom(m,x,y,z,r),slabHeadroom(old,x,y,z,r));full+=m.treads.length+m.stairLandings.length+m.balconies.length;local+=m.treadBroadphase.at(x,z).length+m.landingBroadphase.at(x,z).length+m.balconySupportBroadphase.at(x,z).length;}
 assert.ok(local<full*.5);console.log('A10 support broadphase',JSON.stringify({full,local,reduction:1-local/full}));
});

import {migrateMixedDoors} from 'pz/save-persistence.mjs';
import {createOpener} from 'pz/a14-operable-kit.mjs';
test('legacy A10 topology migration adds only new doors, retires documented old balcony openings, and preserves existing state',()=>{
 const model=buildShell(),current={doors:{},operable:{},balconies:{}};
 for(const d of model.allDoors){const op=createOpener({id:d.id,kind:'hinge'});current.doors[d.id]=false;current.operable[d.id]=op.serialize();}
 for(const d of model.balconies)current.balconies[d.id]=createOpener({id:d.id,kind:'slider',travel:d.travel}).serialize();
 const old=structuredClone(current),keep=createOpener({id:'PHARMACY',kind:'hinge'});keep.lock(true);old.operable.PHARMACY=keep.serialize();
 for(const id of Object.keys(old.doors).filter(k=>/^L[12]_/.test(k))){delete old.doors[id];delete old.operable[id];}
 for(const L of [1,2,3]){for(const id of Object.keys(old.balconies).filter(k=>k.startsWith('BALCONY_L'+L+'_')))delete old.balconies[id];for(const name of ['S_L#_2000','S_L#_6000','S_L#_17450','SW_L#_3536']){const id='BALCONY_'+name.replace('#',L);old.balconies[id]=createOpener({id,kind:'slider'}).serialize();}}
 migrateMixedDoors(old,current);assert.deepEqual(Object.keys(old.doors).sort(),Object.keys(current.doors).sort());assert.deepEqual(old.operable.PHARMACY,keep.serialize());assert.deepEqual(old.balconies,current.balconies);
 const stable=structuredClone(old);migrateMixedDoors(old,current);assert.deepEqual(old,stable);
 const invalid=structuredClone(current);delete invalid.operable.L1_SOUTH_WEST;migrateMixedDoors(invalid,current);assert.ok(!Object.hasOwn(invalid.operable,'L1_SOUTH_WEST'),'must not silently repair partial corruption');
});
test('pharmacy visual replacements retain navigation envelopes and existing stock schedule',()=>{
 const p=buildPharmacy();assert.equal(p.modelSlots.length,20);assert.equal(p.marketSlots.length,7);assert.equal(p.boxes.filter(b=>/gondola_base$/.test(b.id)).length,4);
 for(const slot of p.modelSlots){assert.ok(slot.replace.length>0);assert.ok(slot.replace.every(i=>Number.isInteger(i)&&p.boxes[i]));}
 assert.equal(p.boxes.filter(b=>b.y<1.6&&/gondola_shelf$|(?:rear_stock_a|rear_stock_b|dispensary_stock|retail_north|retail_free)_shelf$/.test(b.id)).length,26);
 assert.ok(p.boxes.some(b=>b.id==='VIS_A16_counter_glass'));assert.ok(p.boxes.some(b=>b.id==='VIS_A16_price_ticket'));assert.ok(p.boxes.some(b=>b.id==='VIS_A16_sink_faucet'));
});

import {createLightweightBatch05,pharmacyIDs,pharmacyB04IDs,pharmacyB05IDs,pharmacyB05Definitions} from 'pz/a10-batch05-light.mjs';
test('PHM batch02/03 procedural candidates share the existing asset cache and have finite bounded LODs',()=>{
 const lib=createLightweightBatch05(T);try{assert.equal(pharmacyIDs.length,7);const limits=[800,400,1500,8000,1874,120,350];
 for(const [i,id] of pharmacyIDs.entries()){const size=[2.5,2.5,2.5],a=lib.create(id,{size,position:[0,0,0],instanceId:id+':1'}),b=lib.create(id,{size,position:[3,0,0],instanceId:id+':2'});assert.ok(a&&b);assert.equal(a.lods.length,3);assert.ok(a.lods[0].triangles<=limits[i],id+': '+a.lods[0].triangles);assert.ok(a.lods[2].triangles<=a.lods[0].triangles);assert.ok(a.dimensions.every((n,j)=>Number.isFinite(n)&&n>0&&n<=size[j]+1e-6));const bounds=new T.Box3().setFromObject(a.group,true);assert.ok(Math.abs(bounds.min.y)<.001,id);let ga,gb;a.visualLOD.levels[0].object.traverse(o=>{if(o.isMesh&&!ga)ga=o.geometry;});b.visualLOD.levels[0].object.traverse(o=>{if(o.isMesh&&!gb)gb=o.geometry;});assert.equal(ga,gb);a.dispose();b.dispose();}
 assert.equal(lib.count(),0);assert.equal(buildPharmacy().modelSlots.find(s=>s.id==='dispensary-basin').asset,'PZ-PROP-PLB-SINK-001');
 }finally{lib.dispose();}
});

test('pharmacy batch04 candidates share geometry, stay within placement envelopes and retain static-only semantics',()=>{
 const lib=createLightweightBatch05(T);try{assert.equal(pharmacyB04IDs.length,9);const limits=[500,500,8000,3000,4000,5000,4000,1000,5000];
 for(const [i,id] of pharmacyB04IDs.entries()){const a=lib.create(id,{size:[1,1,1],instanceId:id+':a'}),b=lib.create(id,{size:[1,1,1],instanceId:id+':b'});assert.ok(a&&b);assert.equal(a.lods.length,3);assert.ok(a.lods[0].triangles<=limits[i],id+': '+a.lods[0].triangles);assert.ok(a.lods[2].triangles<=a.lods[0].triangles,id);assert.ok(a.dimensions.every(v=>Number.isFinite(v)&&v>0&&v<=1.000001));assert.equal(a.colliderDescriptors.length,0);let ga,gb;a.visualLOD.levels[0].object.traverse(o=>{if(o.isMesh&&!ga)ga=o.geometry;});b.visualLOD.levels[0].object.traverse(o=>{if(o.isMesh&&!gb)gb=o.geometry;});assert.ok(ga);assert.equal(ga,gb);a.dispose();b.dispose();}
 assert.equal(lib.count(),0);
 const p=buildPharmacy(),slots=p.modelSlots.filter(s=>pharmacyB04IDs.includes(s.asset));assert.equal(slots.length,9);const seen=new Set(p.marketSlots.flatMap(s=>s.replace));
 for(const slot of slots){assert.ok(slot.replace.length);for(const index of slot.replace){assert.ok(p.boxes[index]);assert.ok(!seen.has(index),slot.id+' overlaps another visual slot');seen.add(index);}const a=lib.create(slot.asset,{size:slot.size,position:[slot.center[0],slot.center[1]-slot.size[1]/2,slot.center[2]],yaw:slot.yaw});assert.ok(a.dimensions.every((v,i)=>v<=slot.size[i]+1e-6));a.dispose();}
 assert.equal(slots.filter(s=>s.id.startsWith('checkout-scanner-')).length,2);assert.equal(slots.filter(s=>s.id.startsWith('waiting-seat-')).length,2);assert.equal(slots.filter(s=>s.id.startsWith('b04-stock-')).length,4);
 }finally{lib.dispose();}
});

test('B05 categorized reusable templates share resources and keep existing solid envelopes',()=>{
 const lib=createLightweightBatch05(T,{expanded:true});try{assert.equal(pharmacyB05IDs.length,10);const seen=new Set();for(const row of pharmacyB05Definitions){assert.ok(!seen.has(row.id));seen.add(row.id);const a=lib.create(row.id,{size:[1,1,1],instanceId:row.id+':a'}),b=lib.create(row.id,{size:[1,1,1],instanceId:row.id+':b'});assert.ok(a&&b);assert.equal(a.lods.length,3);assert.ok(a.lods.every(l=>Number.isFinite(l.triangles)&&l.triangles>0));assert.ok(a.lods[2].triangles<=a.lods[0].triangles);let ga,gb;a.visualLOD.levels[0].object.traverse(o=>{if(o.isMesh&&!ga)ga=o.geometry;});b.visualLOD.levels[0].object.traverse(o=>{if(o.isMesh&&!gb)gb=o.geometry;});assert.equal(ga,gb);assert.ok(a.dimensions.every(v=>v>0&&v<=1.000001));a.dispose();b.dispose();}
 const a=lib.create('PZ-PROP-SAF-EXTINGUISHER-001',{size:[1,1,1]}),b=lib.create('A10-74-fire-extinguisher',{size:[1,1,1]});let ga,gb;a.visualLOD.levels[0].object.traverse(o=>{if(o.isMesh&&!ga)ga=o.geometry;});b.visualLOD.levels[0].object.traverse(o=>{if(o.isMesh&&!gb)gb=o.geometry;});assert.equal(ga,gb);a.dispose();b.dispose();
 const p=buildPharmacy(),slots=p.modelSlots.filter(s=>pharmacyB05IDs.includes(s.asset));assert.equal(slots.length,3);const used=new Set(p.marketSlots.flatMap(s=>s.replace));for(const slot of p.modelSlots){for(const i of slot.replace){assert.ok(p.boxes[i]);assert.ok(!used.has(i),slot.id);used.add(i);}}assert.equal(lib.count(),0);
 }finally{lib.dispose();}
});

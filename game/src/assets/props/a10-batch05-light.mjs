import * as b05_waste from 'pz/medical-waste-bin.mjs';
import * as b05_carton from 'pz/closed-cartons.mjs';
import * as b05_cctv from 'pz/bullet-camera.mjs';
import * as b05_hvac from 'pz/vent-grilles.mjs';
import * as b05_ext from 'pz/fire-extinguisher.mjs';
import {beveledBox} from 'pz/interior-kit.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
// Source-inspired retopology candidates. One canonical shared cache per asset library.
// No physics bodies or loot are created for these inert replacement visuals.
export const lightIDs=Object.freeze(['A10-18-amber-retopo','A10-18-plastic-retopo','A10-70-open-box-retopo']);
export const pharmacyIDs=Object.freeze(['PZ-PROP-IND-RACK-001','PZ-PROP-IND-SHELF-001','PZ-PROP-MED-FRIDGE-001','PZ-PROP-COM-FRIDGE-001','PZ-PROP-PLB-SINK-001','PZ-PROP-MED-CARTON-001','PZ-PROP-MED-BOTTLE-002']);
export const pharmacyB04IDs=Object.freeze(['PZ-PROP-MED-TUBE-001','PZ-PROP-HOU-COSMETIC-001','PZ-PROP-FUR-ARMCHAIR-001','PZ-PROP-COM-BASKET-001','PZ-PROP-COM-BASKET-002','PZ-PROP-FUR-CLINICAL-001','PZ-PROP-COM-SCANNER-001','PZ-ARCH-CEILING-SERVICES-001','PZ-PROP-MED-BPM-001']);
const b05Modules=Object.freeze([b05_waste,b05_carton,b05_cctv,b05_hvac,b05_ext]);
export const pharmacyB05Definitions=Object.freeze(b05Modules.flatMap(m=>m.definitions??[m.definition]));
export const pharmacyB05IDs=Object.freeze(pharmacyB05Definitions.map(d=>d.id));
const b05ByID=new Map(b05Modules.flatMap(m=>(m.definitions??[m.definition]).map(d=>[d.id,m])));
export const proceduralStaticIDs=Object.freeze([
 'A10-17-prescription-bottle','A10-25-armchair','A10-23-bookcase','A10-44-book-pile','A10-46-book01','A10-46-book02','A10-46-monitor','A10-46-keyboard','A10-46-mouse','A10-46-mouse-mat','A10-46-tower','A10-46-speaker01','A10-46-speaker02','A10-73-monstera','A10-74-fire-extinguisher','A10-50-clock','A10-50-exit-sign','A10-50-fire-alarm','A10-50-extinguisher','A10-50-trash-can','A10-58-cup','A10-58-fork','A10-58-knife','A10-58-spoon','A10-67-dish-rack-assembly','A10-28-round-coffee-table','A10-54-round-table'
]);
// Generated detail follows actual pixel footprint; close inspections keep full fidelity.
export function selectGeneratedLOD(current,pixels,distance,quality='medium'){
 if(!Number.isFinite(pixels)||!Number.isFinite(distance)||distance<.75||!['low','medium'].includes(quality))return 0;
 const hi=quality==='low'?72:56,lo=quality==='low'?25:18;
 if(current===0)return pixels<lo?2:pixels<hi?1:0;
 if(current===1)return pixels>hi*1.25?0:pixels<lo?2:1;
 return pixels>hi*1.25?0:pixels>lo*1.3?1:2;
}
export function createLightweightBatch05(T,{expanded=false,compactTemplates=true,pharmacyOnly=false}={}){
 const ids=pharmacyOnly?[...pharmacyIDs,...pharmacyB04IDs,...pharmacyB05IDs]:expanded?[...lightIDs,...pharmacyIDs,...pharmacyB04IDs,...pharmacyB05IDs,...proceduralStaticIDs]:[...lightIDs,...pharmacyIDs,...pharmacyB04IDs,...pharmacyB05IDs];
 const templates=new Map(),instances=new Set(),geometries=new Set(),materials=new Set();let disposed=false;
 const stats={templateSources:0,templateDraws:0,templateDrawsSaved:0,activeInstances:0,lod0:0,lod1:0,lod2:0,activeTriangles:0,fullTriangles:0};const eye=new T.Vector3(),point=new T.Vector3();const draws=o=>{let n=0;o.traverse(x=>{if(x.isMesh)n++;});return n;};
 const mat=(color,roughness,metalness=0)=>{const m=new T.MeshStandardMaterial({color,roughness,metalness});materials.add(m);return m;};
 const amber=mat(0x9b5525,.34),plastic=mat(0xe5dfca,.61),cap=mat(0xd2c8ab,.68),label=mat(0xe7e2d4,.85),stripe=mat(0x6e8b78,.75),paper=mat(0xa58254,.95),edge=mat(0x6c5134,.96),inner=mat(0x96734b,.98);
 const mesh=(p,g,m,x=0,y=0,z=0)=>{geometries.add(g);const o=new T.Mesh(g,m);o.position.set(x,y,z);o.receiveShadow=true;p.add(o);return o;};
 const box=(p,m,w,h,d,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),m,x,y,z);
 const cylinder=(p,m,r,h,y,segments)=>mesh(p,new T.CylinderGeometry(r,r,h,segments),m,0,y,0);
 const tri=o=>{let n=0;o.traverse(m=>{if(m.isMesh)n+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;});return n;};
 function medicine(id,tier){
  const p=new T.Group(),s=[24,12,8][tier],body=id.includes('amber')?amber:plastic,profile=tier===2?[[0,0],[.28,0],[.29,.58],[.18,.76],[.18,.84],[0,.84]]:[[0,0],[.265,0],[.289,.025],[.289,.59],[.274,.64],[.235,.72],[.176,.765],[.176,.85],[0,.85]];
  mesh(p,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),s),body);
  cylinder(p,cap,.188,.15,.925,s);if(tier!==2){const n=tier===0?24:8;for(let i=0;i<n;i++){const a=i*Math.PI*2/n,o=box(p,cap,.011,.114,.019,Math.sin(a)*.187,.926,Math.cos(a)*.187);o.rotation.y=a;}}
  // No actual drug name, dosage or medical effect; inert fictional label band.
  if(tier!==2){mesh(p,new T.CylinderGeometry(.291,.291,.30,s,1,true),label,0,.39,0);mesh(p,new T.CylinderGeometry(.292,.292,.035,s,1,true),stripe,0,.49,0);}
  return p;
 }
 function cardboard(tier){
  // Decoded source body spans about 0.705 and 0.641 of full flap envelope.
  const p=new T.Group(),w=.705,d=.641,h=.60,t=.012;
  if(tier===2){const m=paper.clone();m.side=T.DoubleSide;materials.add(m);const panel=(w,h,x,y,z,rx=0,ry=0,rz=0)=>{const o=mesh(p,new T.PlaneGeometry(w,h),m,x,y,z);o.rotation.set(rx,ry,rz);return o;};panel(w,d,0,0,0,-Math.PI/2);for(const n of [-1,1]){panel(w,h,0,h/2,n*d/2);panel(d,h,n*w/2,h/2,0,0,Math.PI/2);const x=panel(d,.40,n*(w/2+Math.sin(.42)*.20),h+Math.cos(.42)*.20,0,0,Math.PI/2);x.rotation.order='ZYX';x.rotation.set(0,Math.PI/2,-n*.42);panel(w,.40,0,h+Math.cos(.49)*.20,n*(d/2+Math.sin(.49)*.20),n*.49);}return p;}
  box(p,inner,w,t,d,0,t/2,0);for(const n of [-1,1]){box(p,paper,t,h,d,n*(w/2-t/2),h/2,0);box(p,paper,w-2*t,h,t,0,h/2,n*(d/2-t/2));}
  // Flaps rise outward from all four supported upper folds; no sealed top.
  for(const n of [-1,1]){
   const px=new T.Group();px.position.set(n*w/2,h,0);px.rotation.z=-n*.42;p.add(px);box(px,paper,t,.40,d,n*t/2,.20,0);
   const pz=new T.Group();pz.position.set(0,h,n*d/2);pz.rotation.x=n*.49;p.add(pz);box(pz,paper,w,t,.40,0,0,0);const flap=pz.children[0];flap.rotation.x=-Math.PI/2;flap.position.y=.20;
   if(tier===0){for(let j=0;j<6;j++){box(px,edge,.014,.012,.032,n*.005,.394,-d*.4+j*d*.16);box(pz,edge,.032,.012,.014,-w*.4+j*w*.16,.394,n*.005);}}
  }
  if(tier<2){for(const x of [-w/2+.015,w/2-.015])box(p,edge,.008,h-.03,.008,x,h/2,d/2+.002);for(const z of [-d/2+.012,d/2-.012])box(p,edge,.008,h-.03,.008,w/2+.002,h/2,z);}
  return p;
 }
 // Renderer-native candidate recipes. Preserve existing source IDs, authored
 // metre envelopes and fallback colliders; no gameplay item or animated donor replacement.
 const wood=mat(0x6c4b31,.67),oak=mat(0xaa8051,.64),fabric=mat(0x777a70,.91),seam=mat(0x5b5c54,.93),dark=mat(0x262a2a,.65),silver=mat(0xa6acaa,.35,.75),red=mat(0xad3329,.5),ceramic=mat(0xe5dfd0,.48),leaf=mat(0x42633c,.83),leaf2=mat(0x678853,.81),blue=mat(0x455e75,.8),glassDark=mat(0x131b20,.28),white=mat(0xf2eee4,.72);
 const soft=(p,m,w,h,d,x,y,z,tier)=>mesh(p,tier===0?beveledBox(T,w,h,d,Math.min(.035,w*.1,h*.1,d*.1),2):new T.BoxGeometry(w,h,d),m,x,y,z);
 const lathe=(p,m,profile,s,x=0,y=0,z=0)=>mesh(p,new T.LatheGeometry(profile.map(([r,h])=>new T.Vector2(r,h)),s),m,x,y,z);
 function native(id,tier){
  const p=new T.Group(),seg=[24,12,8][tier],far=tier===2;
  if(id==='A10-17-prescription-bottle')return medicine('A10-18-amber-retopo',tier);
  if(id==='A10-25-armchair'){
   for(const x of [-.32,.32])for(const z of [-.29,.29])box(p,wood,.055,.20,.055,x,.10,z);
   soft(p,wood,.74,.13,.72,0,.22,0,tier);soft(p,fabric,.63,.17,.61,0,.38,.02,tier);
   const back=soft(p,fabric,.67,.52,.15,0,.66,-.30,tier);back.rotation.x=-.08;
   for(const x of [-.34,.34]){soft(p,fabric,.13,.22,.70,x,.55,0,tier);if(!far)box(p,seam,.06,.018,.59,x,.66,0);}
  }else if(id==='A10-23-bookcase'){
   for(const x of [-.48,.48])box(p,wood,.045,1.8,.34,x,.90,0);box(p,wood,.94,1.8,.035,0,.90,-.155);
   for(let i=0;i<5;i++){const y=.04+i*.43;box(p,oak,.94,.04,.34,0,y,0);if(i<4&&!far)for(let j=0;j<(tier===0?9:4);j++){const h=.16+.035*(j%4);box(p,[paper,blue,wood,label][(i+j)%4],tier===0?.073:.15,h,.23,-.40+j*(tier===0?.092:.22),y+.02+h/2,.015);}}
  }else if(/book-pile|book0[12]/.test(id)){
   const n=id.includes('pile')?(far?2:tier===1?3:5):1;for(let i=0;i<n;i++){const y=i*.075,w=.90-i*.035,d=.67-i*.018,book=new T.Group();book.position.y=y;book.rotation.y=(i%3-1)*.075;p.add(book);box(book,paper,w,.056,d,0,.035,0);for(const v of [.004,.066])box(book,[blue,wood,red][i%3],w+.018,.008,d+.018,0,v,0);if(!far)box(book,blue,.022,.075,d+.018,-w/2,.037,0);}
  }else if(id.includes('monitor')){
   soft(p,dark,1,.60,.07,0,.53,0,tier);box(p,glassDark,.93,.53,.009,0,.54,.04);box(p,dark,.09,.24,.09,0,.15,0);soft(p,dark,.42,.04,.24,0,.02,0,tier);
  }else if(id.includes('keyboard')){
   soft(p,dark,1,.045,.37,0,.0225,0,tier);if(!far){const nx=tier===0?14:7,nz=tier===0?5:3;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)box(p,plastic,.78/nx,.012,.29/nz,-.42+(i+.5)*.84/nx,.052,-.15+(j+.5)*.30/nz);}
  }else if(id.includes('mouse-mat'))box(p,dark,1,.025,.8,0,.0125,0);
  else if(id.includes('mouse')){soft(p,dark,.55,.25,.88,0,.125,0,tier);if(!far){box(p,silver,.07,.018,.15,0,.255,-.18);box(p,seam,.009,.008,.31,0,.254,-.12);}}
  else if(id.includes('tower')||id.includes('speaker')){soft(p,dark,.48,1,.49,0,.5,0,tier);for(const y of id.includes('tower')?[.82]:[.28,.68]){const o=cylinder(p,silver,.125,.016,y,seg);o.rotation.x=Math.PI/2;o.position.z=.25;}if(!far)box(p,silver,.05,.02,.012,.13,.93,.25);}
  else if(id.includes('monstera')){
   lathe(p,ceramic,[[0,0],[.16,0],[.20,.21],[.205,.23],[.18,.23],[.18,.20],[0,.20]],seg);
   cylinder(p,inner,.18,.025,.215,seg);const n=far?4:tier===1?6:9;
   for(let i=0;i<n;i++){const a=i*2.399963,h=.35+.055*(i%4),x=Math.sin(a)*(.17+.035*(i%3)),z=Math.cos(a)*(.17+.035*(i%3));const stem=box(p,leaf,.018,h,.018,x*.45,.23+h/2,z*.45);stem.rotation.z=-x*.5;stem.rotation.x=z*.5;
    const o=mesh(p,new T.SphereGeometry(1,far?6:10,far?3:5),i%3?leaf:leaf2,x,.23+h,z);o.scale.set(.12,.009,.22);o.rotation.set(-.5,a,.2);}
  }else if(id.includes('clock')){
   const disk=cylinder(p,wood,.5,.095,.5,seg);disk.rotation.z=Math.PI/2;
   const face=cylinder(p,white,.45,.012,.5,seg);face.rotation.z=Math.PI/2;face.position.x=.05;
   for(const [len,ang] of [[.31,.1],[.23,1.1]]){const hand=box(p,dark,.01,len,.018,.059,.5+Math.cos(ang)*len/2,Math.sin(ang)*len/2);hand.rotation.x=ang;}
   if(!far)for(let i=0;i<12;i++){const a=i*Math.PI/6;box(p,dark,.01,.025,.025,.059,.5+Math.cos(a)*.39,Math.sin(a)*.39);}
  }else if(id.includes('exit-sign')){box(p,dark,1,.36,.09,0,.18,0);box(p,leaf2,.92,.29,.012,0,.18,.05);box(p,white,.43,.035,.014,0,.18,.061);for(const z of [-1,1]){const o=box(p,white,.14,.035,.014,.20,.18+z*.045,.061);o.rotation.z=z*.7;}}
  else if(id.includes('fire-alarm')){soft(p,red,.65,.65,.13,0,.325,0,tier);box(p,white,.38,.18,.02,0,.38,.075);box(p,dark,.25,.055,.02,0,.23,.075);}
  else if(id.includes('trash-can')){lathe(p,dark,[[0,0],[.32,0],[.35,.06],[.39,.91],[.41,.94],[.41,.98],[.37,.98],[.35,.93],[.31,.06],[0,.06]],seg);box(p,silver,.35,.04,.055,0,1,0);}
  else if(id.endsWith('-cup')){lathe(p,ceramic,[[0,0],[.30,0],[.32,.04],[.37,.84],[.37,.88],[.33,.88],[.29,.06],[0,.06]],seg);const handle=mesh(p,new T.TorusGeometry(.23,.048,far?5:8,seg),ceramic,.43,.48,0);handle.rotation.y=0;}
  else if(/fork|knife|spoon/.test(id)){
   soft(p,silver,.075,.028,.64,0,.014,-.18,tier);
   if(id.endsWith('fork')){box(p,silver,.17,.025,.15,0,.013,.20);for(let i=0;i<(far?2:4);i++)box(p,silver,.022,.025,.21,-.065+i*(far?.13:.043),.013,.37);}
   else if(id.endsWith('spoon')){const o=mesh(p,new T.SphereGeometry(1,seg,far?3:5),silver,0,.029,.31);o.scale.set(.10,.025,.17);}
   else soft(p,silver,.12,.023,.48,.025,.016,.30,tier);
  }else if(id.includes('dish-rack')){
   for(const x of [-.45,.45])for(const z of [-.30,.30])box(p,silver,.035,.22,.035,x,.11,z);
   for(const z of [-.30,.30])box(p,silver,.93,.035,.035,0,.20,z);
   for(let i=0;i<(far?3:6);i++){const x=-.39+i*(far?.39:.156);box(p,silver,.023,.025,.65,x,.10,0);if(i%2===0||!far){const disk=cylinder(p,ceramic,.25,.035,.34,seg);disk.position.x=x;disk.rotation.z=Math.PI/2;}}
  }else if(id.includes('round-')||id.includes('coffee-table')){
   const h=id.includes('coffee')?.45:.74;cylinder(p,oak,.50,.055,h-.0275,seg);
   for(let i=0;i<4;i++){const a=Math.PI/4+i*Math.PI/2;box(p,wood,.065,h-.055,.065,Math.cos(a)*.35,(h-.055)/2,Math.sin(a)*.35);}
  }else throw Error('Missing native recipe '+id);
  return p;
 }
 // Combine equal-material static parts into at most one draw each per LOD.
 // The cloned temporary geometry is owned here, never by the donor library.
 function compact(root){
  root.updateMatrixWorld(true);const buckets=new Map();root.traverse(o=>{if(!o.isMesh)return;if(!buckets.has(o.material))buckets.set(o.material,[]);buckets.get(o.material).push(o);});
  const out=new T.Group();for(const [m,parts] of buckets){const copies=parts.map(o=>o.geometry.clone().applyMatrix4(o.matrixWorld));let merged;try{merged=mergeGeometries(copies,false);}finally{for(const g of copies)g.dispose();}
   if(!merged){for(const o of parts){const g=o.geometry.clone().applyMatrix4(o.matrixWorld);mesh(out,g,m);}continue;}
   mesh(out,merged,m);
  }for(const parts of buckets.values())for(const o of parts){geometries.delete(o.geometry);o.geometry.dispose();}return out;
 }
 // PHM B02/B03: source-inspired procedural candidates, not exact source retopology.
 // Shared template cache, materials and LOD ownership are inherited from this library.
 // Refrigerators are static inspection candidates; no pretend power or door state.
 const phSteel=mat(0x929b99,.48,.72),phEnamel=mat(0xe2e6df,.57,.12),phRubber=mat(0x333b38,.85),phWhite=mat(0xf1eee1,.82),phGreen=mat(0x77927e,.68),phGlass=new T.MeshStandardMaterial({color:0xc8e5e1,roughness:.24,transparent:true,opacity:.27,depthWrite:false,side:T.DoubleSide});materials.add(phGlass);
 function pharmacy(id,tier){
  const p=new T.Group(),far=tier===2;
  if(id==='PZ-PROP-IND-RACK-001'||id==='PZ-PROP-IND-SHELF-001'){
   const heavy=id==='PZ-PROP-IND-RACK-001',w=heavy?1.35:1.1,h=heavy?2.15:1.9,d=heavy?.55:.45,t=heavy?.045:.027;
   for(const x of [-w/2+t/2,w/2-t/2])for(const z of [-d/2+t/2,d/2-t/2])box(p,phSteel,t,h,t,x,h/2,z);
   for(const y of [.14,.55,.95,1.35,heavy?1.95:1.73]){
    box(p,phEnamel,w,.035,d,0,y,0);
    if(!far)for(const z of [-d/2+.018,d/2-.018])box(p,phSteel,w,.055,.036,0,y-.027,z);
   }
   if(!far)for(const x of [-w/2+t/2,w/2-t/2])for(const z of [-d/2+t/2,d/2-t/2])box(p,phRubber,.055,.016,.055,x,.008,z);
  }else if(id==='PZ-PROP-MED-FRIDGE-001'||id==='PZ-PROP-COM-FRIDGE-001'){
   const commercial=id==='PZ-PROP-COM-FRIDGE-001',w=commercial?.854:.64,h=commercial?1.992:.90,d=commercial?.878:.58,t=.035,base=.13,top=.06;
   box(p,phEnamel,w,base,d,0,base/2,0);box(p,phEnamel,w,top,d,0,h-top/2,0);
   box(p,phEnamel,w,h-base-top,t,0,(h+base-top)/2,-d/2+t/2);
   for(const x of [-w/2+t/2,w/2-t/2])box(p,phEnamel,t,h-base-top,d,x,(h+base-top)/2,0);
   for(let j=1;j<=(commercial?4:2);j++)box(p,phSteel,w-2*t,.022,d-2*t,0,base+(h-base-top)*j/(commercial?5:3),0);
   const z=d/2+.001;
   if(commercial){
    for(const x of [-w/2+.025,w/2-.025])box(p,phRubber,.05,h-base-top,.025,x,(h+base-top)/2,z);
    for(const y of [base+.025,h-top-.025])box(p,phRubber,w,.05,.025,0,y,z);
    mesh(p,new T.PlaneGeometry(w-.10,h-base-top-.10),phGlass,0,(h+base-top)/2,z+.014);
    box(p,phSteel,.025,.30,.045,w/2-.075,h*.60,z+.035);
   }else{
    // Fixed open visual only: insulated leaf at 90 degrees, correct hinge-side contact.
    box(p,phEnamel,.045,h-base-top,d,-w/2+.023,(h+base-top)/2,d-.01);
    box(p,phRubber,.006,h-base-top-.04,d-.04,-w/2+.05,(h+base-top)/2,d-.01);
   }
   if(!far){for(let j=0;j<8;j++)box(p,phRubber,.012,.055,.008,-.13+j*.038,.075,d/2+.005);box(p,phRubber,.105,.035,.008,0,h-.037,d/2+.005);}
  }else if(id==='PZ-PROP-PLB-SINK-001'){
   // Basin insert only; existing tap and cabinet are independently owned.
   const w=.47,h=.12,d=.52,t=.024;
   box(p,phSteel,w-2*t,.012,d-2*t,0,.006,0);
   for(const x of [-w/2+t/2,w/2-t/2])box(p,phSteel,t,h,d,x,h/2,0);
   for(const z of [-d/2+t/2,d/2-t/2])box(p,phSteel,w-2*t,h,t,0,h/2,z);
   if(!far){cylinder(p,phRubber,.024,.003,.013,tier===0?12:8);cylinder(p,phSteel,.016,.004,.016,tier===0?12:8);}
  }else if(id==='PZ-PROP-MED-CARTON-001'){
   box(p,phWhite,.105,.155,.055,0,.0775,0);
   if(!far){box(p,phGreen,.105,.027,.0008,0,.025,.0278);if(tier===0){box(p,phRubber,.065,.003,.0008,0,.105,.028);box(p,phRubber,.048,.003,.0008,0,.094,.028);}}
  }else if(id==='PZ-PROP-MED-BOTTLE-002'){
   // Source bounds imply a flat profile rather than a conventional cylinder.
   // This distinct flat package candidate retains that aspect ratio.
   box(p,phWhite,.072,.105,.010,0,.0525,0);
   box(p,phEnamel,.038,.015,.010,0,.1125,0);
   if(!far)box(p,phGreen,.064,.040,.0008,0,.045,.0054);
  }else throw Error('Missing pharmacy recipe '+id);
  return p;
 }
 // B04 native candidates: deliberately no donor buffers, UI, or independent renderer.
 // Exact source likeness and live placement require acceptance; all are inert visuals.
 const b04Beige=mat(0xb9a995,.93),b04Blue=mat(0x567579,.63),b04Vinyl=mat(0x384647,.76),b04Screen=mat(0x283436,.37),b04Accent=mat(0x6b927e,.7);
 function pharmacyB04(id,tier){
  const p=new T.Group(),far=tier===2,mid=tier===1,seg=[16,10,6][tier];
  if(id===pharmacyB04IDs[0]||id===pharmacyB04IDs[1]){
   const cream=id===pharmacyB04IDs[0],w=cream?.051:.062,h=cream?.123:.155,d=cream?.039:.043;
   // Cap down, flattened sealed tube top. Shape sampled with a low-segment lathe.
   const profile=[[0,.018],[.014,.018],[.016,.026],[w*.48,.043],[w*.50,h-.012],[w*.47,h-.003],[0,h-.003]];
   const body=mesh(p,new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),seg),cream?phWhite:b04Blue);body.scale.z=d/w;
   cylinder(p,phEnamel,.014,.018,.009,seg);box(p,phWhite,w*.94,.006,d*.12,0,h-.003,0);
   if(!far)box(p,b04Accent,w*.68,.026,.001,0,h*.59,d*.47);
  }else if(id===pharmacyB04IDs[2]){
   // Distinct beige compact seat; reuse the existing soft-box implementation and fabric palette.
   for(const x of [-.24,.24])for(const z of [-.28,.28])box(p,wood,.045,.145,.045,x,.0725,z);
   soft(p,b04Beige,.60,.13,.70,0,.21,0,tier);soft(p,b04Beige,.46,.14,.54,0,.345,.04,tier);
   const back=soft(p,b04Beige,.58,.41,.13,0,.51,-.29,tier);back.rotation.x=-.09;
   for(const x of [-.258,.258])soft(p,b04Beige,.108,.23,.63,x,.46,0,tier);
   if(!far)box(p,seam,.43,.008,.008,0,.403,.31);
  }else if(id===pharmacyB04IDs[3]||id===pharmacyB04IDs[4]){
   const alt=id===pharmacyB04IDs[4],w=alt?.43:.46,d=alt?.30:.32,h=.235,rail=alt?.012:.016,plastic=alt?b04Blue:phGreen;
   box(p,plastic,w*.88,.018,d*.88,0,.009,0);
   // Solid rails and actual open perforations, no transparent alpha overdraw.
   for(const y of [.026,.228]){for(const z of [-d/2+rail/2,d/2-rail/2])box(p,plastic,w,rail,rail,0,y,z);for(const x of [-w/2+rail/2,w/2-rail/2])box(p,plastic,rail,rail,d,x,y,0);}
   const nx=far?3:mid?6:alt?12:9,nz=far?2:mid?4:alt?8:6;
   for(const z of [-d/2+rail/2,d/2-rail/2])for(let i=0;i<=nx;i++)box(p,plastic,rail,.202,rail,-w/2+rail/2+(w-rail)*i/nx,.127,z);
   for(const x of [-w/2+rail/2,w/2-rail/2])for(let i=1;i<nz;i++)box(p,plastic,rail,.202,rail,x,.127,-d/2+rail/2+(d-rail)*i/nz);
   for(const x of [-w*.38,w*.38]){box(p,phRubber,.021,.065,.021,x,.265,0);}
   box(p,phRubber,w*.76+.021,.021,.021,0,.302,0);
  }else if(id===pharmacyB04IDs[5]){
   // Source nodes confirm steel, leather and repeated supports. Generic static stool variant.
   cylinder(p,b04Vinyl,.195,.08,.475,seg);cylinder(p,phSteel,.028,.35,.245,seg);
   for(let i=0;i<4;i++){const a=i*Math.PI/2,leg=box(p,phSteel,.042,.045,.22,Math.sin(a)*.105,.08,Math.cos(a)*.105);leg.rotation.y=a;
    const wheel=mesh(p,new T.CylinderGeometry(.032,.032,.027,seg),phRubber,Math.sin(a)*.21,.032,Math.cos(a)*.21);wheel.rotation.z=Math.PI/2;wheel.rotation.y=a;}
   if(!far)box(p,phRubber,.12,.018,.022,.055,.425,0);
  }else if(id===pharmacyB04IDs[6]){
   // Upright cradle variant, bounded to existing POS scanner slot. Screen stays dark.
   box(p,phRubber,.10,.018,.095,0,.009,0);
   const grip=box(p,b04Vinyl,.037,.105,.038,0,.067,0);grip.rotation.x=-.12;
   box(p,b04Vinyl,.075,.072,.068,0,.145,-.012);
   box(p,b04Screen,.048,.027,.003,0,.164,.023);
   box(p,phRubber,.055,.026,.003,0,.146,-.047);
   if(!far){for(let j=0;j<(mid?2:3);j++)for(let k=0;k<3;k++)box(p,phEnamel,.009,.007,.003,(k-1)*.013,.119+j*.010,.023);box(p,b04Accent,.018,.013,.004,0,.107,-.021);}
  }else if(id===pharmacyB04IDs[7]){
   // One linear fixture module only. No suspended ceiling replacement or new light source.
   box(p,phSteel,.98,.085,.24,0,.10,0);box(p,phWhite,.93,.018,.20,0,.049,0);
   for(const x of [-.39,.39])box(p,phSteel,.015,.12,.015,x,.20,0);
  }else if(id===pharmacyB04IDs[8]){
   // Generic manual gauge/cuff inspection candidate; not a verified device configuration.
   box(p,b04Vinyl,.14,.045,.105,0,.0225,0);
   const g=mesh(p,new T.CylinderGeometry(.048,.048,.025,seg),phSteel,0,.085,-.025);g.rotation.x=Math.PI/2;
   const face=mesh(p,new T.CircleGeometry(.042,seg),phWhite,0,.085,-.0119);
   if(!far){const hand=box(p,phRubber,.003,.034,.002,0,.085,-.010);hand.rotation.z=.65;}
   box(p,b04Vinyl,.11,.045,.085,.125,.0225,.016);
   if(!far){const hose=new T.CatmullRomCurve3([new T.Vector3(.05,.046,.035),new T.Vector3(.09,.022,.08),new T.Vector3(.15,.031,.07),new T.Vector3(.16,.035,.02)]);mesh(p,new T.TubeGeometry(hose,mid?6:12,.004,5,false),phRubber);}
  }else throw Error('Missing B04 recipe '+id);
  return p;
 }
 const b05Materials=new Map();
 const b05Mat=(c,r,m=0)=>{const key=[c,r,m].join(':');if(!b05Materials.has(key))b05Materials.set(key,mat(c,r,m));return b05Materials.get(key);};
 const b05Kernel={T,box,mesh,cylinder,lathe,soft,mat:b05Mat,red,silver,dark,white};
 function template(id){if(!ids.includes(id))return null;if(b05_ext.definition.legacyIds.includes(id))id=b05_ext.definition.id;if(templates.has(id))return templates.get(id);const levels=[0,1,2].map(t=>{const root=b05ByID.has(id)?b05ByID.get(id).build(b05Kernel,t,id):pharmacyB04IDs.includes(id)?pharmacyB04(id,t):pharmacyIDs.includes(id)?pharmacy(id,t):lightIDs.includes(id)?(id.includes('open-box')?cardboard(t):medicine(id,t)):native(id,t);const before=draws(root),q=compactTemplates?compact(root):root,after=draws(q);stats.templateSources+=before;stats.templateDraws+=after;stats.templateDrawsSaved+=before-after;return q;});const bounds=new T.Box3().setFromObject(levels[0],true);const dim=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());const row={levels,dim,center,bottom:bounds.min.y,triangles:levels.map(tri)};templates.set(id,row);return row;}
 function create(id,{size,position=[0,0,0],yaw=0,instanceId=id,shadow=false}={}){
  if(disposed||!ids.includes(id))return null;if(!Array.isArray(size)||size.length!==3||size.some(x=>!Number.isFinite(x)||x<=0)||position.length!==3||position.some(x=>!Number.isFinite(x))||!Number.isFinite(yaw))throw Error('Invalid retopo envelope');
  const r=template(id),scale=Math.min(...size.map((v,i)=>v/r.dim.getComponent(i))),group=new T.Group(),lod=new T.LOD();group.name='VIS_BATCH05_'+instanceId;group.userData.pzNativeStaticLOD=true;group.position.set(...position);group.rotation.y=yaw;
  for(let i=0;i<3;i++){const q=r.levels[i].clone(true);q.scale.setScalar(scale);q.position.set(-r.center.x*scale,-r.bottom*scale,-r.center.z*scale);q.traverse(o=>{if(o.isMesh)o.castShadow=shadow&&i===0;});lod.addLevel(q,[0,5,11][i],.12);}group.add(lod);let dead=false;
  const instance={id,instanceId,group,visualLOD:lod,selectedLOD:0,dimensions:r.dim.clone().multiplyScalar(scale).toArray(),colliderDescriptors:[],sockets:{floor:[0,0,0],...(id==='A10-25-armchair'?{seat:[0,r.dim.y*scale*.49,0],approach:[0,0,r.dim.z*scale/2+.55]}:{})},lods:r.triangles.map((triangles,i)=>({distance:[0,5,11][i],triangles})),clips:[],serialize:()=>({id,instanceId}),dispose(){if(dead)return;dead=true;group.removeFromParent();instances.delete(instance);}};instances.add(instance);return instance;
 }
 function updateLOD(camera,height,quality='medium',screen=true){if(disposed||!Number.isFinite(height)||height<=0)return false;camera.getWorldPosition(eye);let changed=false;stats.activeInstances=instances.size;stats.lod0=stats.lod1=stats.lod2=stats.activeTriangles=stats.fullTriangles=0;for(const i of instances){const lod=i.visualLOD;i.group.getWorldPosition(point);const distance=Math.max(.01,eye.distanceTo(point)),size=Math.max(...i.dimensions),px=camera.isOrthographicCamera?size*height*camera.zoom/(camera.top-camera.bottom):size*height*camera.zoom/(2*distance*Math.tan(camera.fov*Math.PI/360));if(screen&&['low','medium'].includes(quality)){lod.autoUpdate=false;const level=selectGeneratedLOD(i.selectedLOD,px,distance,quality);if(level!==i.selectedLOD||lod.levels.some((r,j)=>r.object.visible!==(j===level)))changed=true;i.selectedLOD=level;lod.levels.forEach((r,j)=>{r.object.visible=j===level;});}else{lod.autoUpdate=true;const before=i.selectedLOD;lod.update(camera);i.selectedLOD=lod.getCurrentLevel();changed||=before!==i.selectedLOD;}stats['lod'+i.selectedLOD]++;stats.fullTriangles+=i.lods[0].triangles;stats.activeTriangles+=i.lods[i.selectedLOD].triangles;}return changed;}
 return {create,updateLOD,stats:()=>({...stats}),has:id=>ids.includes(id),count:()=>instances.size,budgets:()=>Object.fromEntries([...new Set([...lightIDs.filter(id=>ids.includes(id)),...templates.keys()])].map(id=>[id,template(id).triangles])),dispose(){if(disposed)return;disposed=true;for(const i of [...instances])i.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();templates.clear();}};
}

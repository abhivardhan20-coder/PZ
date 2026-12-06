// B05-P04: render projections and conservative preflight only. No collision ownership or input listeners.
import {authoredVegetation,MAX_PROGRESS} from 'pz/vegetation-schema.mjs';
export const FALL_SECONDS=1.25;
export const CUT_HEIGHT=.38;
const bad=reason=>({ok:false,reason});
const finite3=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const intersect=(a,b)=>a.min.every((x,i)=>x<=b.max[i]&&a.max[i]>=b.min[i]);
const boxData=b=>({min:b.min.toArray(),max:b.max.toArray()});
// A frame is a rigid presentation transform around the cut point, not rigid-body dynamics.
export function fallQuaternion(T,yaw,progress){
 if(!Number.isFinite(yaw)||!Number.isFinite(progress))throw Error('Invalid presentation pose');
 const q=clamp(progress,0,1),e=q*q*(3-2*q);
 return new T.Quaternion().setFromAxisAngle(new T.Vector3(-Math.sin(yaw),0,-Math.cos(yaw)),e*Math.PI/2);
}
function corners(T,b){return [b.min.x,b.max.x].flatMap(x=>[b.min.y,b.max.y].flatMap(y=>[b.min.z,b.max.z].map(z=>new T.Vector3(x,y,z))));}
// Exact source mesh vertices in world axes relative to a fixed cut pivot. The rest-pose audit
// intentionally does not claim a bound on shader wind; explicit wind padding is required.
export function measureTree(T,plant){
 if(plant.kind!=='woodland'||!plant.near||!plant.far)throw Error('Only audited woodland templates supported');
 plant.wrap.updateWorldMatrix(true,true);
 const pivot=new T.Vector3(plant.x,plant.wrap.position.y+CUT_HEIGHT,-plant.n),lods=[];
 for(const lod of [plant.near,plant.far]){
  const upper=new T.Box3(),lower=new T.Box3();let vertices=0;
  lod.group.traverse(m=>{if(!m.isMesh)return;const pos=m.geometry.getAttribute('position');for(let i=0;i<pos.count;i++){const v=new T.Vector3().fromBufferAttribute(pos,i).applyMatrix4(m.matrixWorld).sub(pivot);(v.y>=0?upper:lower).expandByPoint(v);vertices++;}});
  if(upper.isEmpty()||lower.isEmpty())throw Error('Missing tree halves');
  // Include triangle crossings at the cut plane using the full horizontal lower/upper extents.
  upper.min.y=0;lower.max.y=0;const full=upper.clone().union(lower);upper.min.x=full.min.x;upper.max.x=full.max.x;upper.min.z=full.min.z;upper.max.z=full.max.z;
  lods.push({name:lod.group.name,vertices,upper:boxData(upper),lower:boxData(lower)});
 }
 return {sourceId:plant.id,pivot:pivot.toArray(),lods};
}
// Conservative sampled 3D envelope. Arc motion between samples is covered by R * deltaAngle;
// optional obstacles may be exact authored AABBs or intentionally over-conservative exclusion prisms.
export function auditFallPose(T,measurement,{yaw,obstacles,ground,windPadding=.45,steps=48}){
 if(!Number.isFinite(yaw)||!Number.isFinite(windPadding)||windPadding<0||!Number.isInteger(steps)||steps<16||!finite3(measurement.pivot)||!Array.isArray(measurement.lods)||!measurement.lods.length||measurement.lods.length>2||!measurement.lods.every(l=>finite3(l.upper?.min)&&finite3(l.upper?.max)&&l.upper.min.every((v,i)=>v<=l.upper.max[i]&&Math.abs(v)<=100&&Math.abs(l.upper.max[i])<=100))||steps>256||windPadding>10||typeof ground!=='function'||!Array.isArray(obstacles)||!obstacles.every(o=>finite3(o.min)&&finite3(o.max)&&o.min.every((v,i)=>v<=o.max[i])))throw Error('Invalid pose audit');
 const pivot=new T.Vector3(...measurement.pivot),all=measurement.lods.flatMap(l=>corners(T,new T.Box3(new T.Vector3(...l.upper.min),new T.Vector3(...l.upper.max))));
 const rad=Math.max(...all.map(p=>p.length())),pad=windPadding+rad*Math.PI/(2*steps),swept=new T.Box3(),final=new T.Box3(),blocked=new Set();
 for(let i=0;i<=steps;i++){
  const q=fallQuaternion(T,yaw,i/steps),b=new T.Box3().setFromPoints(all.map(p=>p.clone().applyQuaternion(q).add(pivot)));b.expandByScalar(pad);swept.union(b);if(i===steps)final.copy(b);
  const d=boxData(b);for(const o of obstacles)if(intersect(d,o))blocked.add(o.id);
 }
 // Terrain samples are a rejection screen, not a continuous terrain or contact certificate.
 let groundMax=-Infinity;for(let x=final.min.x;x<=final.max.x+.00001;x+=.20)for(let z=final.min.z;z<=final.max.z+.00001;z+=.20){const h=ground(x,-z);if(!Number.isFinite(h))throw Error('Unknown terrain support');groundMax=Math.max(groundMax,h);}
 const terrainMargin=final.min.y-groundMax;
 return {yaw,steps,paddingM:pad,swept:boxData(swept),final:boxData(final),terrainMargin,obstructions:[...blocked].sort(),screenPassed:blocked.size===0&&terrainMargin>=-.03,approved:false};
}
// Local clipping at an authored metre-scaled cut plane. Preserve interpolated source UV/vertex color.
// These meshes use static PBR materials, so wind never deforms a committed detached section.
function clipGeometry(T,source,plane,upper){
 const names=['position','normal','color','uv'].filter(k=>source.getAttribute(k)),attrs=names.map(k=>source.getAttribute(k)),out=attrs.map(()=>[]),idx=source.index;
 const count=idx?idx.count:attrs[0].count,read=i=>attrs.map(a=>Array.from({length:a.itemSize},(_,c)=>a.array[i*a.itemSize+c]));
 const mix=(a,b,t)=>a.map((v,k)=>v.map((x,c)=>x+(b[k][c]-x)*t));
 const inside=v=>upper?v[0][1]>=plane:v[0][1]<=plane;
 for(let i=0;i<count;i+=3){const tri=[0,1,2].map(j=>read(idx?idx.getX(i+j):i+j)),poly=[];
  for(let j=0;j<3;j++){const a=tri[j],b=tri[(j+1)%3],ai=inside(a),bi=inside(b);if(ai)poly.push(a);if(ai!==bi)poly.push(mix(a,b,(plane-a[0][1])/(b[0][1]-a[0][1])));}
  for(let j=1;j+1<poly.length;j++)for(const v of [poly[0],poly[j],poly[j+1]])v.forEach((a,k)=>out[k].push(...a));
 }
 const g=new T.BufferGeometry();attrs.forEach((a,k)=>g.setAttribute(names[k],new T.Float32BufferAttribute(out[k],a.itemSize)));g.computeBoundingBox();g.computeBoundingSphere();return g;
}
// A detached visual asset; caller owns disposal and must never attach it as a production tree
// until the corresponding authoritative state and collision projection have committed.
export function createSplitTreeVisual(T,plant){
 if(plant.kind!=='woodland')throw Error('Protected or unsupported template');
 const root=new T.Group(),stump=new T.Group(),upper=new T.Group();root.name='PZ_TREE_FALL_PREVIEW_'+plant.id;root.position.copy(plant.wrap.position);root.add(stump,upper);
 upper.position.y=CUT_HEIGHT;const sets=[],owned=[];const cut=CUT_HEIGHT/plant.scale;
 for(const lod of [plant.near,plant.far]){
  const lowerGroup=new T.Group(),upperGroup=new T.Group();stump.add(lowerGroup);upper.add(upperGroup);upperGroup.position.y=-CUT_HEIGHT;
  for(const g of [lowerGroup,upperGroup]){g.scale.setScalar(plant.scale);g.rotation.y=plant.wrap.rotation.y;}
  lod.group.traverse(m=>{if(!m.isMesh)return;const mat=m.material.clone();owned.push(mat);for(const [dest,isUpper] of [[lowerGroup,false],[upperGroup,true]]){const g=clipGeometry(T,m.geometry,cut,isUpper);owned.push(g);if(!g.attributes.position.count)continue;const mesh=new T.Mesh(g,mat);mesh.castShadow=true;mesh.receiveShadow=true;dest.add(mesh);}});
  sets.push({lowerGroup,upperGroup});
 }
 // Exposed cross section; procedural rings, no external texture.
 const rad=plant.near.collider.radius*plant.scale*.98,capGeo=new T.CircleGeometry(rad,24),capMat=new T.MeshStandardMaterial({color:0xc4a17a,roughness:.94,side:T.DoubleSide});owned.push(capGeo,capMat);
 const cap=new T.Mesh(capGeo,capMat);cap.rotation.x=-Math.PI/2;cap.position.y=CUT_HEIGHT+.001;stump.add(cap);const underside=cap.clone();underside.position.y=-.001;upper.add(underside);
 for(let i=1;i<=3;i++){const g=new T.RingGeometry(rad*i/4,rad*i/4+.002,24),m=new T.MeshStandardMaterial({color:0x90704c,roughness:1,side:T.DoubleSide});owned.push(g,m);for(const [dest,y] of [[stump,CUT_HEIGHT+.002],[upper,-.002]]){const r=new T.Mesh(g,m);r.rotation.x=-Math.PI/2;r.position.y=y;dest.add(r);}}
 let disposed=false;function setLOD(near){sets.forEach((s,i)=>{s.lowerGroup.visible=s.upperGroup.visible=i===(near?0:1);});}setLOD(true);
 return {root,stump,upper,sets,setLOD,setPose(yaw,progress){if(disposed)throw Error('Disposed');upper.quaternion.copy(fallQuaternion(T,yaw,progress));},dispose(){if(disposed)return;disposed=true;root.removeFromParent();for(const r of owned)r.dispose();root.clear();}};
}
// Localized, irregular exposed-wood colour patch. One mesh and one material per approved damaged tree.
export function barkDamageGeometry(T,radius,scale){
 const positions=[],colors=[],indices=[],segments=16;const base=new T.Color(0xc6a173),rim=new T.Color(0x68462d),grain=new T.Color(0x96734c);
 for(let row=0;row<=6;row++)for(let k=0;k<=segments;k++){
  const a=-.60+1.20*k/segments,u=k/segments,v=row/6;
  const outline=.55+.45*Math.sin(Math.PI*u),jitter=.10*Math.sin(k*1.7)+.06*Math.cos(k*.81);
  const y=(v-.5)*.26/scale*outline+(jitter*.05/scale),r=radius*(1.08+.035*Math.sin(k*1.9)+.04*(1-v));
  positions.push(r*Math.sin(a),y,r*Math.cos(a));
  const edge=Math.min(u,1-u,v,1-v),t=edge<.08?0:1;
  const color=rim.clone().lerp(base,t).lerp(grain,t*(.12+.20*(.5+.5*Math.sin(k*2.5+row*.3))));colors.push(...color.toArray());
  if(row<6&&k<segments){const i=row*(segments+1)+k;indices.push(i,i+1,i+segments+2,i,i+segments+2,i+segments+1);}
 }
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(positions,3));geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));geo.setIndex(indices);geo.computeVertexNormals();return geo;
}
// Runtime damaged-state overlay, shared across near/far LOD; does not affect collisions.
export function createBarkDamageProjection(T,plants,schema=authoredVegetation){
 const cache=new Map();let last=null;
 function sync(snapshot){if(snapshot===last)return;last=snapshot;for(const p of plants){const s=snapshot?.targets?.['Hillview:A25:plant:'+p.id];const d=schema.get('Hillview:A25:plant:'+p.id);const active=d.permission==='approved'&&s?.lifecycle==='damaged'&&s.progress>0&&p.kind==='woodland';let o=cache.get(p.id);if(!active){if(o)o.mesh.visible=false;continue;}if(!o){const rad=p.near.collider.radius,geo=barkDamageGeometry(T,rad,p.scale),mat=new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:1,side:T.DoubleSide});const mesh=new T.Mesh(geo,mat);mesh.name='VIS_B05_BARK_DAMAGE_'+p.id;mesh.position.y=CUT_HEIGHT/p.scale;p.wrap.add(mesh);o={mesh,geo,mat};cache.set(p.id,o);}o.mesh.visible=true;o.mesh.scale.y=.2+.8*clamp(s.progress/MAX_PROGRESS,0,1);}}
 return {sync,dispose(){for(const o of cache.values()){o.mesh.removeFromParent();o.geo.dispose();o.mat.dispose();}cache.clear();last=null;}};
}
// Fail-closed contract for the later synchronized collision adapter. No default approval.
export function prepareFallCommit({schema=authoredVegetation,id,before,toolId,pose,collision,occupancy}){
 try{schema.validate(id,before);}catch(e){return bad(e.message);}
 if(!schema.toolAllowed(id,toolId,'fell')||before.lifecycle!=='damaged'||before.progress!==MAX_PROGRESS-1||!pose?.approved||!pose.screenPassed||!schema.get(id).approvedPoseIds.includes(pose.id))return bad('Felling pose not approved');
 if(typeof occupancy!=='function'||typeof collision?.stage!=='function')return bad('Collision or occupancy approval unavailable');
 const clear=()=>{try{return occupancy(pose)===true;}catch{return false;}};if(!clear())return bad('Fall occupancy blocked');
 const after={...before,progress:MAX_PROGRESS,lifecycle:'felled',poseId:pose.id,revision:before.revision+1,lastEventSerial:before.lastEventSerial+1};
 try{schema.validateTransition(id,before,after,{action:'fell',toolId});}catch(e){return bad(e.message);}
 let staged;try{staged=collision.stage(id,pose);}catch(e){return bad(e.message);}if(!staged?.ok||typeof staged.commit!=='function'||typeof staged.rollback!=='function')return bad('Collider stage rejected');let used=false;
 return {ok:true,after,commit(current,publish){if(used||current!==before||!clear())return bad('Fall state or occupancy changed');used=true;try{const r=staged.commit();if(!r?.ok){staged.rollback();return bad('Collider commit rejected');}if(publish(after)!==true){staged.rollback();return bad('State publication rejected');}return {ok:true};}catch(e){staged.rollback();return bad(e.message);}}};
}
// Presentation starts only from already committed state. Loading that same state uses
// restored=true and snaps to its final pose; elapsed time is never authoritative.
export function createFellingPresentation(T,plant,state,pose,{schema=authoredVegetation,restored=false}={}){
 schema.validate(state.targetId,state);
 if(!['felled','depleted'].includes(state.lifecycle)||!pose?.approved||!pose.screenPassed||pose.id!==state.poseId||schema.get(state.targetId).origin.sourceId!==plant.id||!Number.isFinite(pose.yaw))throw Error('Presentation requires a committed approved fall');
 const visual=createSplitTreeVisual(T,plant);let elapsed=restored?FALL_SECONDS:0;visual.setPose(pose.yaw,elapsed/FALL_SECONDS);
 return {root:visual.root,visual,update(dt,near=true){if(Number.isFinite(dt)&&dt>=0)elapsed=Math.min(FALL_SECONDS,elapsed+dt);visual.setLOD(near);visual.setPose(pose.yaw,elapsed/FALL_SECONDS);return elapsed>=FALL_SECONDS;},dispose:visual.dispose};
}

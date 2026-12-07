// Source-inspired retopology candidates. One canonical shared cache per asset library.
// No physics bodies or loot are created for these inert replacement visuals.
export const lightIDs=Object.freeze(['A10-18-amber-retopo','A10-18-plastic-retopo','A10-70-open-box-retopo']);
export function createLightweightBatch05(T){
 const templates=new Map(),instances=new Set(),geometries=new Set(),materials=new Set();let disposed=false;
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
 function template(id){if(templates.has(id))return templates.get(id);if(!lightIDs.includes(id))return null;const levels=[0,1,2].map(t=>id.includes('open-box')?cardboard(t):medicine(id,t));const bounds=new T.Box3().setFromObject(levels[0],true);const dim=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());const row={levels,dim,center,bottom:bounds.min.y,triangles:levels.map(tri)};templates.set(id,row);return row;}
 function create(id,{size,position=[0,0,0],yaw=0,instanceId=id,shadow=false}={}){
  if(disposed||!lightIDs.includes(id))return null;if(!Array.isArray(size)||size.length!==3||size.some(x=>!Number.isFinite(x)||x<=0)||position.length!==3||position.some(x=>!Number.isFinite(x))||!Number.isFinite(yaw))throw Error('Invalid retopo envelope');
  const r=template(id),scale=Math.min(...size.map((v,i)=>v/r.dim.getComponent(i))),group=new T.Group(),lod=new T.LOD();group.name='VIS_BATCH05_'+instanceId;group.position.set(...position);group.rotation.y=yaw;
  for(let i=0;i<3;i++){const q=r.levels[i].clone(true);q.scale.setScalar(scale);q.position.set(-r.center.x*scale,-r.bottom*scale,-r.center.z*scale);q.traverse(o=>{if(o.isMesh)o.castShadow=shadow&&i===0;});lod.addLevel(q,[0,5,11][i],.12);}group.add(lod);let dead=false;
  const instance={id,instanceId,group,dimensions:r.dim.clone().multiplyScalar(scale).toArray(),colliderDescriptors:[],sockets:{floor:[0,0,0]},lods:r.triangles.map((triangles,i)=>({distance:[0,5,11][i],triangles})),clips:[],serialize:()=>({id,instanceId}),dispose(){if(dead)return;dead=true;group.removeFromParent();instances.delete(instance);}};instances.add(instance);return instance;
 }
 return {create,has:id=>lightIDs.includes(id),count:()=>instances.size,budgets:()=>Object.fromEntries(lightIDs.map(id=>[id,template(id).triangles])),dispose(){if(disposed)return;disposed=true;for(const i of [...instances])i.dispose();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();templates.clear();}};
}

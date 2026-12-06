// B05-P02: immutable, non-colliding inspection proxies; no plant mutation or new physics world.
import {authoredVegetation} from 'pz/vegetation-schema.mjs';
import {hitBox} from 'pz/interaction-core.mjs';
export const VEGETATION_REACH=2.05;
const finite3=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const near=(a,b,t=.0001)=>Math.abs(a-b)<=t;
const delta=(a,b)=>a.map((v,i)=>v-b[i]);
const len=p=>Math.hypot(...p);
const at=(o,d,t)=>o.map((v,i)=>v+d[i]*t);
const freeze=v=>Object.freeze(v);
function rayBox(o,d,min,max,reach){const t=hitBox(o,d,{x:(min[0]+max[0])/2,y:(min[1]+max[1])/2,z:(min[2]+max[2])/2,w:max[0]-min[0],h:max[1]-min[1],d:max[2]-min[2]},reach);return Number.isFinite(t)&&t>1e-5?t:null;}
export function createVegetationInteraction({landscape,walk,sweep,vehicleClear,ground}){
 if(!landscape?.nature?.plants||![walk,sweep,vehicleClear,ground].every(f=>typeof f==='function'))throw Error('Missing vegetation interaction dependency');
 const rows=[], seen=new Set();
 // Verify every authored ID, root, visual family and collider before exposing candidates.
 for(const def of authoredVegetation.list()){
  const o=def.origin, plants=landscape.nature.plants.filter(p=>p.id===o.sourceId),p=plants[0];
  if(plants.length!==1||seen.has(o.sourceId)||!p||p.wrap.parent!==landscape.nature.group||p.near.group.parent!==p.wrap||p.far.group.parent!==p.wrap||p.wrap.name!=='VIS_NATURE_'+o.sourceId||p.kind!==o.family||p.variant!==o.variant||p.near.group.name!==o.near||p.far.group.name!==o.far||!p.wrap.position.toArray().every((v,i)=>near(v,o.root[i]))||!near(p.scale,o.scale)||!near(p.wrap.rotation.y,o.yaw)||!near(p.h,o.heightM))throw Error('Vegetation source mismatch '+def.id);
  seen.add(o.sourceId);
  const cs=landscape.colliderDescriptors.filter(c=>c.id===o.colliderId),c=cs[0];
  if(o.colliderId!==null&&(cs.length!==1||!near(c.position[0],o.root[0])||!near(c.position[2],o.root[2])||!near(c.position[1]-.5,o.supportY)))throw Error('Vegetation collider mismatch '+def.id);
  if(def.permission!=='candidate'&&def.permission!=='approved')continue;
  // Actual woodland trunk radius exported by original factory, scaled to scene metres.
  // A conservative lower-trunk AABB, never a leaf/crown raycast or movement collider.
  const radius=p.near.collider?.radius*p.scale;
  if(!Number.isFinite(radius)||radius<=0||!c)throw Error('Missing measured trunk '+def.id);
  const half=Math.min(radius,c.size[0]*.5),h=Math.min(1.55,p.h*.39),x=o.root[0],y=o.supportY,z=o.root[2];
  const min=freeze([x-half,y+.18,z-half]),max=freeze([x+half,y+h,z+half]);
  rows.push(freeze({id:def.id,sourceId:o.sourceId,colliderId:o.colliderId,family:o.family,variant:o.variant,permission:def.permission,capabilities:def.approvedCapabilities,proposed:def.proposedCapabilities,min,max,supportY:y,root:freeze([...o.root]),radius,half,p,c}));
 }
 if(seen.size!==landscape.nature.plants.length)throw Error('Unregistered district plant');
 function valid(r){return r.p.wrap.parent===landscape.nature.group&&r.p.near.group.parent===r.p.wrap&&r.p.far.group.parent===r.p.wrap&&r.p.wrap.position.toArray().every((v,i)=>near(v,r.root[i]))&&landscape.colliderDescriptors.includes(r.c)&&r.c.id===r.colliderId;}
 function pick(ray,feet){const o=ray?.origin?.toArray?.(),d=ray?.direction?.toArray?.();if(!finite3(o)||!finite3(d)||!finite3(feet)||!near(len(d),1,.001)||Math.hypot(o[0]-feet[0],o[2]-feet[2])>.02||o[1]-feet[1]<1.15||o[1]-feet[1]>1.7)return null;
  if(!rows.some(r=>Math.hypot(feet[0]-r.root[0],feet[2]-r.root[2])<=VEGETATION_REACH+r.half+.1))return null;
  const foot=walk(feet,feet[0],feet[2]);if(!finite3(foot)||Math.abs(foot[1]-feet[1])>.20)return null;
  const hits=[];
  for(const r of rows){if(!valid(r)||Math.abs(feet[1]-r.supportY)>.45)continue;const t=rayBox(o,d,r.min,r.max,VEGETATION_REACH);if(t===null)continue;const point=at(o,d,t);const obstruction=sweep(o,delta(point,o),0,false);if(!obstruction||!Number.isFinite(obstruction.fraction)||obstruction.fraction<.999&&obstruction.id!==r.colliderId)continue;
   // The same host vehicle occupancy predicate, sampled along the eye ray with conservative vertical overlap.
   // Ground-height guard prevents below-grade rays. No changes to the existing world collision index.
   let clear=true;const samples=Math.ceil(t/.08);for(let i=0;i<=samples;i++){const q=at(o,d,t*i/samples);const y=ground(q[0],-q[2]);if(!Number.isFinite(y)||q[1]<y+.03||!vehicleClear([q[0],q[1]-.8,q[2]])){clear=false;break;}}
   if(!clear)continue;
   // Check feet can approach without crossing an obstruction; stop before the existing trunk skin.
   const dx=r.root[0]-feet[0],dz=r.root[2]-feet[2],span=Math.hypot(dx,dz),stop=Math.max(0,span-r.c.size[0]*.5-.36);let f=feet;
   for(let i=1,n=Math.ceil(stop/.12);i<=n;i++){const l=stop*i/n,step=walk(f,feet[0]+dx*l/span,feet[2]+dz*l/span);if(!finite3(step)||Math.abs(step[1]-feet[1])>.45){clear=false;break;}f=step;}
   if(clear)hits.push({r,t,point});
  }
  hits.sort((a,b)=>a.t-b.t||a.r.id.localeCompare(b.r.id));const hit=hits[0];if(!hit)return null;const {r,t,point}=hit;const state=authoredVegetation.initial(r.id);return freeze({kind:'vegetationInspect',id:r.id,label:r.family+' '+r.variant,distance:t,point:freeze(point),lifecycle:state.lifecycle,capabilities:r.capabilities,proposed:r.proposed,reason:state.lifecycle==='depleted'?'Depleted':'Inspection only; harvesting not approved'});
 }
 return freeze({pick,inspect(id,ray,feet){const hit=pick(ray,feet);if(!hit||hit.id!==id)return freeze({ok:false,reason:'Plant no longer reachable or selected'});return freeze({ok:true,target:hit,message:`${hit.label} · ${hit.distance.toFixed(2)} m · ${hit.reason} · Planned: ${hit.proposed.join(', ')||'none'}`});},map:()=>rows.map(({p,c,...r})=>({...r}))});
}

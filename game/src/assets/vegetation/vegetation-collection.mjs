// P05: finite pending entitlement, not item ownership. All authored sites remain protected.
import {deepFreeze,canonical} from 'pz/item-registry.mjs';
import {authoredVegetation} from 'pz/vegetation-schema.mjs';
export const BAMBOO_RESOURCE='PZ-MAT-VEG-003', BAMBOO_TOOL='PZ-WEAPON-011', MAX_CUTS=3;
export const COLLECTION_PROFILE=deepFreeze({seconds:.65,stamina:5,material:'wood',capability:'cutting'});
export function pendingCollection(def,state){
 if(def.kind!=='bamboo'||def.permission!=='approved'||!def.approvedCapabilities.includes('collect'))return 0;
 const cap=def.yieldCaps[BAMBOO_RESOURCE];if(!Number.isSafeInteger(cap)||cap<1||cap>MAX_CUTS)throw Error('Invalid bamboo yield cap');
 const pending=cap-state.remainingYield[BAMBOO_RESOURCE];if(!Number.isSafeInteger(pending)||pending<0||pending>cap||state.revision<pending||state.lastEventSerial!==state.revision)throw Error('Invalid pending bamboo entitlement');
 return pending;
}
export function describeCollection(schema,def,state,aim,toolId){
 if(!state||toolId!==BAMBOO_TOOL||def.kind!=='bamboo'||!schema.toolAllowed(def.id,toolId,'collect')||state.lifecycle!=='standing')return null;
 schema.validate(def.id,state);const pending=pendingCollection(def,state),remaining=state.remainingYield[BAMBOO_RESOURCE];if(remaining<=0)return null;
 return {key:def.id,label:aim.label??'Bamboo clump',material:'wood',capabilities:['cutting'],seconds:COLLECTION_PROFILE.seconds,stamina:COLLECTION_PROFILE.stamina,revision:state.revision,eventSerial:state.lastEventSerial+1,remaining,collection:true,point:aim.point,pending};
}
export function planCollection({schema,before,id,toolId,target,serial,getState,setState}){
 const old=before.targets[id],remaining=old.remainingYield[BAMBOO_RESOURCE]-1;
 const after={...old,remainingYield:{...old.remainingYield,[BAMBOO_RESOURCE]:remaining},lifecycle:remaining?'standing':'depleted',revision:old.revision+1,lastEventSerial:serial};
 try{schema.validateTransition(id,old,after,{action:'collect',toolId});pendingCollection(schema.get(id),after);}catch(e){return {ok:false,reason:e.message};}
 const next=deepFreeze({...before,targets:{...before.targets,[id]:after}}),cap=schema.get(id).yieldCaps[BAMBOO_RESOURCE];
 return {ok:true,target,collection:true,progress:Math.round((cap-remaining)/cap*10000),hits:cap,eventSerial:serial,pending:cap-remaining,commit(){if(getState()!==before)return {ok:false,reason:'Plant state changed before commit'};setState(next);return {ok:true};}};
}
// Original culms are identified by their shared shader aBase coordinates, not mesh UUID or random leaf phase.
// Never alter positions, attributes, wind materials, source seed or world transform. Cache three index-only variants.
const baseKey=(a,i)=>`${a.getX(i)},${a.getZ(i)}`;
export function createBambooDepletion(T,plant){
 if(plant.kind!=='bamboo'||plant.near.stats.culms!==7||plant.far.stats.culms!==7)throw Error('Expected seven-culm original bamboo');
 const records=[];let keys;
 for(const lod of [plant.near,plant.far]){
  const meshes=['CULMS_BRANCHES','LANCEOLATE_FOLIAGE'].map(name=>lod.group.getObjectByName(name));
  for(const mesh of meshes){const g=mesh?.geometry,a=g?.attributes.aBase,idx=g?.index;if(!a||!idx)throw Error('Missing original bamboo geometry');
   const found=[...new Set(Array.from({length:a.count},(_,i)=>baseKey(a,i)))].sort((x,y)=>Number(x.split(',')[0])-Number(y.split(',')[0])||x.localeCompare(y));
   if(found.length!==7||keys&&canonical(found)!==canonical(keys))throw Error('Inconsistent bamboo culm groups');keys=found;
   // Pair groups in deterministic order; preserve one residual culm even when harvestable allocation is exhausted.
   const variants=[idx.array.slice()];const groupIndex=new Map(keys.map((k,i)=>[k,i]));const groups=[];
   for(let j=0;j<idx.count;j+=3){const n=groupIndex.get(baseKey(a,idx.getX(j)));if(n!==groupIndex.get(baseKey(a,idx.getX(j+1)))||n!==groupIndex.get(baseKey(a,idx.getX(j+2))))throw Error('Cross-culm triangle');groups.push(n);}
   for(let stage=1;stage<=MAX_CUTS;stage++){const data=[];for(let j=0;j<groups.length;j++)if(groups[j]>=stage*2){for(let k=0;k<3;k++)data.push(idx.getX(j*3+k));}variants.push(new idx.array.constructor(data));}
   records.push({g,idx,variants,lod,mesh,originalRange:{...g.drawRange}});
  }
 }
 let stage=0;const update=s=>{if(!Number.isInteger(s)||s<0||s>MAX_CUTS)throw Error('Invalid depletion stage');if(s===stage)return;stage=s;for(const r of records){r.idx.array.set(r.variants[s]);r.idx.needsUpdate=true;r.g.setDrawRange(s?0:r.originalRange.start,s?r.variants[s].length:r.originalRange.count);if(r.lod.stats){r.lod.stats.triangles=records.filter(q=>q.lod===r.lod).reduce((n,q)=>n+q.variants[s].length/3,0);}}};
 return Object.freeze({update,stage:()=>stage,counts:()=>[plant.near,plant.far].map(l=>records.filter(r=>r.lod===l).reduce((n,r)=>n+r.variants[stage].length/3,0)),dispose:()=>update(0)});
}
export function createCollectionProjection(T,plants,schema=authoredVegetation){const cache=new Map(),approved=schema.list().filter(d=>d.kind==='bamboo'&&d.permission==='approved');let last;return {sync(snapshot){if(snapshot===last)return;last=snapshot;for(const def of approved){const state=snapshot?.targets?.[def.id];if(!state)continue;schema.validate(def.id,state);const stage=pendingCollection(def,state);let v=cache.get(def.id);if(!v&&!stage)continue;if(!v){const p=plants.find(p=>p.id===def.origin.sourceId);v=createBambooDepletion(T,p);cache.set(def.id,v);}v.update(stage);}},dispose(){for(const v of cache.values())v.dispose();cache.clear();last=undefined;}};}

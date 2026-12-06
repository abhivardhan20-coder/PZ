import {validateHarvestLedger,describeHarvest,planHarvest} from 'pz/vegetation-harvest.mjs';
// B05-P04. Fictional bounded game progress. Final transitions require an explicit verified adapter; shipped district remains inactive.
import {deepFreeze,plain,canonical,safeInt} from 'pz/item-registry.mjs';
import {authoredVegetation,MAX_PROGRESS} from 'pz/vegetation-schema.mjs';
import {prepareFallCommit} from 'pz/vegetation-felling.mjs';
import {pendingCollection,describeCollection,planCollection,BAMBOO_TOOL} from 'pz/vegetation-collection.mjs';
export const CHOP_LIMIT=MAX_PROGRESS-1;
export const CHOP_PROFILES=deepFreeze({'PZ-WEAPON-003':{seconds:.9,impact:1300,stamina:8},'PZ-WEAPON-012':{seconds:.75,impact:900,stamina:6}});
const bad=reason=>({ok:false,reason});
const exact=(v,ks)=>plain(v)&&Object.keys(v).length===ks.length&&ks.every(k=>Object.hasOwn(v,k));
export function restoreVegetation(input,schema=authoredVegetation){
 const defs=schema.list();
 if(input===undefined)return deepFreeze({schema:1,targets:Object.fromEntries(defs.map(d=>[d.id,schema.initial(d.id)]))});
 if(!exact(input,Object.hasOwn(input,'harvests')?['schema','targets','harvests']:['schema','targets'])||input.schema!==1||!exact(input.targets,defs.map(d=>d.id)))throw Error('Invalid vegetation snapshot');
 for(const d of defs){const s=input.targets[d.id];schema.validate(d.id,s);if(d.kind==='bamboo'&&d.permission==='approved'){pendingCollection(d,s);continue;}if(!['standing','damaged','felled','depleted'].includes(s.lifecycle)||s.revision!==s.lastEventSerial||(s.lifecycle==='felled'&&(!d.approvedCapabilities.includes('fell')||!d.approvedPoseIds.includes(s.poseId))))throw Error('Invalid P04 vegetation state');}
 validateHarvestLedger(input,schema);return deepFreeze(JSON.parse(JSON.stringify(input)));
}
export function createVegetationTools({getState,setState,inspect,schema=authoredVegetation,felling=null,harvest=null}){
 function describe(aim,toolId){
  if(aim?.kind!=='vegetationInspect')return null;
  let d;try{d=schema.get(aim.id);}catch{return null;}
  if(harvest){const h=describeHarvest(schema,d,getState()?.targets[d.id],getState(),aim,toolId);if(h)return h;}
  if(toolId===BAMBOO_TOOL&&d.kind==='bamboo')return describeCollection(schema,d,getState()?.targets[d.id],aim,toolId);
  if(!Object.hasOwn(CHOP_PROFILES,toolId)||!schema.toolAllowed(d.id,toolId,'chop'))return null;
  const state=getState()?.targets[d.id];if(!state)return null;
  if(!['standing','damaged'].includes(state.lifecycle))return null;
  const finalStrike=state.progress===CHOP_LIMIT&&schema.toolAllowed(d.id,toolId,'fell')&&typeof felling?.selectPose==='function'&&typeof felling?.occupancy==='function'&&typeof felling?.collision?.stage==='function';
  const profile=CHOP_PROFILES[toolId],resistance=d.origin.variant==='mature'?1.4:1;
  return {key:d.id,label:aim.label??d.origin.family+' '+d.origin.variant,material:'wood',capabilities:['chopping'],seconds:profile.seconds,impact:Math.max(1,Math.round(profile.impact/resistance)),stamina:profile.stamina,revision:state.revision,eventSerial:state.lastEventSerial+1,remaining:finalStrike?1:CHOP_LIMIT-state.progress,finalStrike,point:aim.point};
 }
 function validate(p,aim){
  const t=describe(aim,p.toolDefinitionId);
  if(!t||p.targetId!==t.key||p.capability!==t.capabilities[0]||p.targetRevision!==t.revision||p.eventSerial!==t.eventSerial||!safeInt(p.eventSerial,1)||!t.remaining)return bad('Plant not approved, changed or at P03 damage cap');
  const hit=inspect(aim);if(!hit?.ok||hit.target?.id!==t.key||!Array.isArray(hit.target.point)||hit.target.point.length!==3||!hit.target.point.every(Number.isFinite))return bad('Plant no longer reachable or selected');
  let pose=null;if(t.finalStrike){try{pose=felling.selectPose(t.key,hit.target);if(!pose?.approved||!pose.screenPassed||!schema.get(t.key).approvedPoseIds.includes(pose.id)||felling.occupancy(t.key,pose)!==true)return bad('No approved clear final pose');}catch{return bad('Final pose validation failed');}}
  return {ok:true,target:{...t,point:hit.target.point},pose};
 }
 function plan(p,aim){
  const v=validate(p,aim);if(!v.ok)return v;
  const before=getState(),old=before.targets[p.targetId],t=v.target;
  if(t.harvest)return planHarvest({schema,before,id:p.targetId,toolId:p.toolDefinitionId,target:t,getState,setState,placement:harvest.placement});
  if(t.collection)return planCollection({schema,before,id:p.targetId,toolId:p.toolDefinitionId,target:t,serial:p.eventSerial,getState,setState});
  if(t.finalStrike){const prepared=prepareFallCommit({schema,id:p.targetId,before:old,toolId:p.toolDefinitionId,pose:v.pose,collision:felling.collision,occupancy:pose=>felling.occupancy(p.targetId,pose)});if(!prepared.ok)return prepared;const next=deepFreeze({...before,targets:{...before.targets,[p.targetId]:prepared.after}});return {ok:true,target:t,progress:MAX_PROGRESS,hits:MAX_PROGRESS,eventSerial:p.eventSerial,commit(){if(getState()!==before)return bad('Plant state changed before final commit');return prepared.commit(old,()=>{setState(next);return true;});}};}
  const after={...old,progress:Math.min(CHOP_LIMIT,old.progress+t.impact),lifecycle:'damaged',revision:old.revision+1,lastEventSerial:p.eventSerial};
  try{schema.validateTransition(p.targetId,old,after,{action:'chop',toolId:p.toolDefinitionId});}catch(e){return bad(e.message);}
  const next=deepFreeze({...before,targets:{...before.targets,[p.targetId]:after}});
  return {ok:true,target:t,progress:after.progress,hits:CHOP_LIMIT,eventSerial:p.eventSerial,commit(){if(getState()!==before)return bad('Plant state changed before commit');setState(next);return {ok:true};}};
 }
 return Object.freeze({describe,validate,plan});
}
export const isVegetationTool=p=>typeof p?.targetId==='string'&&p.targetId.startsWith('Hillview:A25:plant:');
export function composeToolAdapters(base,plant){return Object.freeze({describe:(aim,toolId)=>aim?.kind==='vegetationInspect'?plant.describe(aim,toolId):base?.describe(aim),validate:(p,aim)=>isVegetationTool(p)?plant.validate(p,aim):base?.validate(p,aim)??bad('Tool adapter unavailable'),planVegetation:plant.plan,commit:(p,aim)=>base?.commit(p,aim)??bad('Tool adapter unavailable')});}

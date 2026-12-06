// B02-P06. Game-only capability routing; authoritative device state stays in the district save.
import {wearPatch} from 'pz/weapon-condition.mjs';
import {isVegetationTool} from 'pz/vegetation-damage.mjs';
import {deepFreeze} from 'pz/item-registry.mjs';
const bad=reason=>({ok:false,reason});
export const FUTURE_TOOL_HOOKS=deepFreeze({tree:'collection',garden:'digging',carpentry:'hammering',utility:'maintenance',vehicle:'fastener',cooking:'cooking',processing:'cutting'});
export const DOOR_PROFILES=deepFreeze({interior:{material:'wood',seconds:.55,capabilities:['prying']},glazed:{material:'metal',seconds:.8,capabilities:['prying']}});
// Only pre-existing authored locks are eligible. No wall, door leaf or structural removal.
export function createEnvironmentalTools({apartment,pointFor,reachable,glazing=null,glazingPointFor=()=>null,onChanged=()=>{}}){
 const targets=new Map();
 for(const [id,o] of apartment.doorMap){if(!o.initialLocked)continue;const profile=DOOR_PROFILES[o.d.glass?'glazed':'interior'];targets.set('Hillview:A09:door:'+id,{id,profile,label:id.replaceAll('_',' '),resistance:o.breachHits});}
 function describe(aim){if(!aim||aim.kind||!targets.has('Hillview:A09:door:'+aim.id))return null;const key='Hillview:A09:door:'+aim.id,t=targets.get(key),o=apartment.doorMap.get(t.id);return {key,id:t.id,label:aim.label??t.label,...t.profile,remaining:Math.max(0,o.breachHits-o.breachProgress),resistance:o.breachHits,locked:o.locked,point:pointFor(t.id)};}
 function inspect(){return [...[...targets].map(([key,t])=>({...describe({id:t.id}),key,kind:'lock',resourceOutputs:[],result:'release existing lock; retain door leaf',destruction:false})),...Object.entries(glazing?.serialize()??{}).map(([id,phase])=>({key:'Hillview:A10:glazing:'+id,id,kind:'glazing',phase,point:glazingPointFor(id),material:'glass',capabilities:['prying'],trigger:'existing crowbar combat contact',resourceOutputs:[],result:'pane visual damage; door frame retained',destruction:false}))];}
 function validate(p,aim){const t=describe(aim);if(!t||p.targetId!==t.key||!t.locked||!t.capabilities.includes(p.capability))return bad('Tool target unavailable or changed');if(!reachable(t,aim))return bad('Tool target out of reach or obstructed');return {ok:true,target:t};}
 function commit(p,aim){const v=validate(p,aim);if(!v.ok)return v;const before=apartment.serialize();let r;try{r=apartment.strikeDoor(v.target.id,1);}catch(e){apartment.restore(before);return bad(e.message);}if(!r.ok){apartment.restore(before);return bad('Device rejected tool action');}return {ok:true,changed:true,material:v.target.material,progress:r.progress,hits:r.hits,broken:r.broken,label:v.target.label,rollback:()=>apartment.restore(before),finish:()=>onChanged()};}
 function impactGlazing(id){const phase=glazing?.serialize()?.[id];if(!['intact','cracked'].includes(phase))return false;const r=glazing.applyDamage({id});if(r.status===phase||!['cracked','broken'].includes(r.status))return false;onChanged();return true;}
 return {describe,inspect,validate,commit,impactGlazing};
}
// Called inside the existing timed ActionRunner reservation. Device rollback on rejected item update.
export function commitToolAction({engine,registry,p,adapter,aim,rain=0}){
 const i=engine.get(p.id),d=i&&registry.get(i.definitionId);if(!i||!d?.components.weapon||i.condition<=0||engine.equipment().primaryHand!==p.id||!d.components.tool?.capabilities.includes(p.capability))return bad('Equipped tool unavailable');
 const v=adapter.validate(p,aim);if(!v.ok)return v;
 let patch;try{patch=wearPatch(i,d,{material:v.target.material,rain});}catch(e){return bad(e.message);}
 if(isVegetationTool(p)){
  if(i.definitionId!==p.toolDefinitionId||!engine.canUse(p.id)||i.revision!==p.itemRevision)return bad('Reserved tool changed');
  const plan=adapter.planVegetation?.(p,aim);if(!plan?.ok)return plan??bad('Vegetation adapter unavailable');
  const result=plan.harvest?engine.harvestWithTool(p.id,plan.noWear?null:patch,i.revision,plan.harvest,plan.commit,plan.placement):engine.updateToolWithTarget(p.id,patch,i.revision,plan.commit);if(!result.ok)return result;
  return {ok:true,changed:true,vegetation:true,label:plan.target.label,progress:plan.progress,hits:plan.hits,eventSerial:plan.eventSerial,staminaCost:plan.target.stamina,condition:plan.noWear?i.condition:patch.condition,harvestOutput:result.harvestOutput,harvestLocation:result.harvestLocation,material:'wood',point:plan.target.point,pendingEntitlement:plan.collection?plan.pending:undefined,message:plan.target.label+(plan.harvest?' · resource collected':plan.collection?' · pending collection '+plan.pending+' (not in inventory)':' · damage '+(plan.progress/100).toFixed(2)+'%')+(patch.condition===0?' · tool broken':'')};
 }
 const r=adapter.commit(p,aim);if(!r.ok)return r;
 let result;try{result=engine.update(p.id,patch);}catch(e){r.rollback();return bad(e.message);}
 if(!result.ok){r.rollback();return result;}
 try{r.finish();}catch(error){console.warn('Tool visual refresh failed',error);}return {ok:true,changed:true,label:r.label,progress:r.progress,hits:r.hits,broken:r.broken,condition:patch.condition,material:v.target.material,point:v.target.point,message:r.label+(r.broken?' · lock released':' · progress '+r.progress+'/'+r.hits)+(patch.condition===0?' · tool broken':'')};
}
// Explicit future adapter only. No production fixture is destructible in this release.
export function spillApprovedStorage(engine,descriptor,placements){if(!descriptor?.approved||descriptor.kind!=='storage'||descriptor.structural||descriptor.questCritical||!descriptor.id?.startsWith('fixture:')||typeof descriptor.validatePlacement!=='function'||!Array.isArray(placements)||!placements.every(p=>descriptor.validatePlacement(p)))return bad('Storage destruction or placement not approved');return engine.spillContainer(descriptor.id,placements);}

export function toolReachable(origin,point,id,sweep,max=2.65){if(!Array.isArray(origin)||!Array.isArray(point)||origin.length!==3||point.length!==3||!origin.every(Number.isFinite)||!point.every(Number.isFinite))return false;const delta=point.map((v,i)=>v-origin[i]);if(Math.hypot(...delta)>max)return false;const h=sweep(origin,delta,0,false);return !!h&&(h.fraction>=.97||h.id===id);}

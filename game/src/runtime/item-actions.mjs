import {RESOURCE_RECIPES} from 'pz/resource-processing.mjs';
import {recordMedicalExposure} from 'pz/medical.mjs';
import {nutritionFor,portionPlan} from 'pz/nutrition-schema.mjs';
import {foodReady,planPreparation,FOOD_RECIPES} from 'pz/food-preparation.mjs';
import {planFill} from 'pz/water-sources.mjs';
import {freshnessAt} from 'pz/freshness.mjs';
import {isVessel,isDrinkable,availableOut,planPour} from 'pz/liquids.mjs';
import {consumptionEffects,planRecovery,commitRecovery} from 'pz/consumption.mjs';
import {MEDICAL_ACTIONS,treatmentHandler} from 'pz/medical-actions.mjs';
export {LEGACY_EFFECTS} from 'pz/consumption.mjs';
import {reloadPlan,attachmentSlot} from 'pz/ranged-catalogue.mjs';
import {repairPlan,maintenancePlan,MAINTENANCE} from 'pz/weapon-condition.mjs';
import {clone,deepFreeze,token} from 'pz/item-registry.mjs';
const bad=reason=>({ok:false,reason});
const good=(extra={})=>({ok:true,...extra});
export const EFFECT_FIELDS=Object.freeze(['hunger','hydration','calories','nutrition','stamina','health','medical','modifiers']);
export class ActionRegistry {
 #actions=new Map();
 register(id,handler){if(!token(id)||this.#actions.has(id)||typeof handler?.execute!=='function')throw Error('Invalid or duplicate action');this.#actions.set(id,Object.freeze({...handler}));return this;}
 get(id){return this.#actions.get(id)} list(){return [...this.#actions.keys()]}
}
export class ActionRunner {
 #pending=null;
 constructor(engine,registry,context={}){this.engine=engine;this.registry=registry;this.context=context;}
 get active(){return this.#pending?{id:this.#pending.id,remaining:this.#pending.remaining,duration:this.#pending.duration,instanceId:this.#pending.p.id}:null;}
 #check(h,p){try{const required=h.requiredEquipment?.(p,this.engine,this.context)??[];for(const slot of required)if(!this.engine.equipment()[slot])return bad('Required equipment missing: '+slot);const resources=h.resources?.(p,this.engine,this.context)??[];if(resources.some(id=>!this.engine.canUse(id)))return bad('Required resource unavailable');return h.validate?.(p,this.engine,this.context)??good();}catch(e){return bad(e.message);}}
 available(id,p={}){const h=this.registry.get(id);return !h?bad('Unknown action'):this.active?bad('Another action is active'):this.#check(h,p);}
 start(id,input={}){
  try{
   const h=this.registry.get(id),p=clone(input),v=this.available(id,p);
   if(!v.ok)return v;
   const seconds=h.duration?.(p,this.engine,this.context)??0;
   if(!Number.isFinite(seconds)||seconds<0)return bad('Invalid duration');
   if(!seconds)return this.#execute(h,p);
   const ids=h.resources?.(p,this.engine,this.context)??[],stamp=h.targetStamp?.(p,this.context,this.engine);
   const revisions=ids.map(id=>[id,this.engine.get(id)?.revision]);
   const reservation=this.engine.reserve(ids);
   if(!reservation)return bad('Resources unavailable');
   this.#pending={id,h,p,reservation,stamp,remaining:seconds,duration:seconds,revisions};
   return good({pending:true,duration:seconds});
  }catch(error){return bad(error.message);}
 }
 #execute(h,p){try{return h.execute(p,this.engine,this.context)??bad('Missing action result');}catch(e){return bad(e.message);}}
 tick(dt){
  const a=this.#pending;
  if(!a||!Number.isFinite(dt)||dt<0)return null;
  if(a.h.whilePending){let v;try{v=a.h.whilePending(a.p,this.engine,this.context);}catch(e){v=bad(e.message);}if(v&&!v.ok){this.cancel();return v;}}
  a.remaining-=dt;
  if(a.remaining>1e-8)return null;
  this.#pending=null;
  try{
   const changed=a.revisions.some(([id,revision])=>this.engine.get(id)?.revision!==revision)||
    a.h.targetStamp?.(a.p,this.context,this.engine)!==a.stamp;
   const result=changed?bad('Reserved item or source changed'):this.#check(a.h,a.p);
   if(result.ok)return this.engine.commitReserved(a.reservation,()=>this.#execute(a.h,a.p));
   this.engine.release(a.reservation);
   return result;
  }catch(error){
   this.engine.release(a.reservation);
   return bad(error.message);
  }
 }
 cancel(){if(!this.#pending)return bad('No active action');this.engine.release(this.#pending.reservation);this.#pending=null;return good({cancelled:true});}
}
const owned=(p,e)=>e.canUse(p.id)?good():bad('Item not accessible');
const component=(p,e,r,key)=>e.canUse(p.id)&&r.require(e.get(p.id).definitionId).components[key]?good():bad('Item lacks '+key+' capability');
export function createItemActions(registry){const a=new ActionRegistry();const add=(id,execute,validate=owned,extra={})=>a.register(id,{execute,validate,...extra});
 add('inspect',(p,e)=>good({item:e.get(p.id),definition:registry.require(e.get(p.id).definitionId)}),(p,e,c)=>e.canUse(p.id)||c.canReach?.(p.id)?good():bad('Item not accessible'));
 add('pickup',(p,e,c)=>c.pickup?.(p)??bad('World adapter unavailable'),(p,e,c)=>c.canReach?.(p.id)?good():bad('Item out of reach'));
 add('drop',(p,e,c)=>c.drop?.(p)??bad('Placement adapter unavailable'));
 add('equip',(p,e)=>{const i=e.get(p.id),holster=i&&registry.require(i.definitionId).components.weapon&&['back','leftHip','rightHip'].includes(p.slot);return e.equipItem(p.id,p.slot,{swap:holster?p.swap===true:p.swap!==false});});
 add('unequip',(p,e)=>e.unequipItem(p.slot),(p,e)=>e.equipment()[p.slot]?good():bad('Slot empty'));
 add('attach',(p,e)=>e.equipItem(p.id,p.slot,{swap:p.swap!==false}));
 add('detach',(p,e)=>e.unequipItem(p.slot),(p,e)=>e.equipment()[p.slot]?good():bad('Slot empty'));
 add('transfer',(p,e,c)=>e.transferItem(p.id,p.quantity,p.destination,{partial:!!p.partial}),(p,e,c)=>c.canTransfer?.(p)??bad('Transfer access adapter unavailable'));
 add('split',(p,e)=>e.splitStack(p.id,p.quantity));
 add('merge',(p,e)=>e.mergeStacks(p.id,p.otherId),(p,e)=>e.canUse(p.id)&&e.canUse(p.otherId)?good():bad('Stack inaccessible'));
 const recovery=(e,i,d)=>{
   const quality=freshnessAt(i,d,e.foodMinute()),effects=consumptionEffects(d,i);
   return quality?Object.fromEntries(Object.entries(effects).map(([k,v])=>[k,v*quality.multiplier])):effects;
 };
 const legacyTreatment=treatmentHandler('medical.recover',registry,true);
 const isLegacyMed=(p,e)=>registry.get(e.get(p.id)?.definitionId)?.legacy?.alias==='medicine';
 const consumable = key => {
   const validate = (p,e,c) => {
     if(key==='consume'&&isLegacyMed(p,e))return legacyTreatment.validate(p,e,c);
     const i=e.get(p.id),d=i&&registry.require(i.definitionId);
     if(!e.canUse(p.id)||i.condition<=0)return bad('Consumable is unavailable');
     const n=nutritionFor(i,d);
     if(!n?.permittedActions.includes(key)||key==='drink'&&!isDrinkable(i))return bad('Incompatible food or drink');
     if(!foodReady(i,d)&&d.components.nutrition)return bad('Preparation required');
     if(freshnessAt(i,d,e.foodMinute())?.stage==='Spoiled')return bad('Spoiled food cannot be consumed');
     const permission=c.canStartFoodAction?.(p,key);
     if(permission&&!permission.ok)return permission;
     const plan=portionPlan(i,d,p);
     if(!plan)return bad('Invalid portion');
     return planRecovery(c.survivor?.(),recovery(e,i,d),plan.portion);
   };
   add(key,(p,e,c)=>{
     if(key==='consume'&&isLegacyMed(p,e))return legacyTreatment.execute(p,e,c);
     const i=e.get(p.id),d=registry.require(i.definitionId),effects=recovery(e,i,d);
     const stale=freshnessAt(i,d,e.foodMinute())?.stage==='Stale';
     const exposureKind=stale?(key==='drink'?'stale-drink':'stale-food'):null;
     return e.consumePortion(p.id,p,{commit:r=>{
       const survivor=c.survivor?.();
       const result=commitRecovery(survivor,effects,r.portion,c.writeConsumptionEffects);
       if(result.ok&&exposureKind&&survivor.medical){
         const exposure={kind:exposureKind,portion:r.portion};
         if(!recordMedicalExposure(survivor,exposure,survivor.medical.exposureSerial+1)){Object.assign(survivor,result.before);return bad('Exposure commit rejected');}
         r.medicalExposure=exposure;
       }
       return result;
     }});
   },validate,{duration:()=>key==='drink'?1.25:1.65,resources:p=>[p.id]});
 };
 for(const key of ['consume','drink'])consumable(key);
 a.register('treat',legacyTreatment);
 for(const id of MEDICAL_ACTIONS)a.register(id,treatmentHandler(id,registry));
 const foodPermission=(p,c,id)=>c.canStartFoodAction?.(p,id)??good();
 const vesselFor=(e,id)=>{const i=e.get(id),d=i&&registry.require(i.definitionId);return e.canUse(id)&&isVessel(d)&&i.condition>0?{i,d}:null;};
 add('unseal',(p,e)=>e.openVessel(p.id),(p,e,c)=>{
   const v=vesselFor(e,p.id);
   return v&&!v.i.state.liquid.open?foodPermission(p,c,'unseal'):bad('No sealed vessel selected');
 },{duration:()=>.55,resources:p=>[p.id]});
 add('pour',(p,e)=>e.pourLiquid(p),(p,e,c)=>{
   const plan=planPour(e,registry,p);
   return plan.ok?foodPermission(p,c,'pour'):plan;
 },{duration:()=>1.1,resources:p=>[p.id,p.targetId]});
 add('empty',(p,e)=>e.discardLiquid(p.id,p.amount),(p,e,c)=>{
   const v=vesselFor(e,p.id);
   if(!v)return bad('Vessel unavailable');
   const plan=availableOut(v.i,v.d,p.amount);
   return plan.ok?foodPermission(p,c,'empty'):plan;
 },{duration:()=>.95,resources:p=>[p.id]});
 add('fill',(p,e,c)=>{
   const planned=planFill(e,registry,c,p);
   if(!planned.ok)return planned;
   return e.fillVessel(p.id,planned,{commit:()=>c.waterSources.spend(p.sourceId,p.amount,planned.before)});
 },(p,e,c)=>{
   const planned=planFill(e,registry,c,p);
   return planned.ok?foodPermission(p,c,'fill'):planned;
 },{duration:(p,e,c)=>c.waterSources.get(p.sourceId).seconds,resources:p=>[p.id],targetStamp:(p,c)=>c.waterSources.amount(p.sourceId)});
 add('prepareFood',(p,e)=>e.prepareFood(p),(p,e,c)=>{
   const plan=planPreparation(e,registry,p);
   if(!plan.ok)return plan;
   const station=c.preparationTarget?.(p.stationId);
   return station?.capability===plan.recipe.station?foodPermission(p,c,'prepareFood'):bad('Reach the apartment kitchen worktop');
 },{duration:p=>FOOD_RECIPES[p.recipeId].seconds,resources:p=>[p.id,...(p.toolId?[p.toolId]:[])]});
 // P08 shares this timed scheduler; normal live engines fail closed before reserving.
 add('processResource',(p,e)=>e.processResource(p),(p,e,c)=>{
   const plan=e.previewResourceProcessing(p);if(!plan.ok)return plan;
   return c.canStartResourceAction?.(p)??bad('Resource action controller unavailable');
 },{duration:p=>RESOURCE_RECIPES[p.recipeId]?.seconds,resources:p=>[p.id,p.toolId],
 targetStamp:(p,c,e)=>e.resourceProcessingStamp(p),
 whilePending:(p,e,c)=>{const v=e.resourceProcessingStatus(p);return v.ok?(c.canStartResourceAction?.(p)??bad('Resource action controller unavailable')):v;}});
 for(const [id,method] of [['open','open'],['close','close']])add(id,(p,e,c)=>c[method]?.(p)??bad('Container adapter unavailable'),(p,e,c)=>c.canAccessContainer?.(p)?good():bad('Container out of reach'));
 add('recharge',(p,e)=>e.rechargeItem(p.id,p.batteryId),(p,e)=>component(p,e,registry,'power').ok&&e.canUse(p.batteryId)&&e.get(p.batteryId)?.state.battery?.charge>0&&e.get(p.id).state.power.charge<100?good():bad('Charged battery and depleted device required'),{duration:()=>2,resources:p=>[p.id,p.batteryId]});
 add('repair',(p,e,c)=>e.repairItem(p.id,p.materialId,c.gameMinute?.()??0),(p,e)=>{const i=e.get(p.id),plan=repairPlan(i,i&&registry.require(i.definitionId));if(!plan.ok)return plan;return e.canUse(p.id)&&e.canUse(p.materialId)&&e.get(p.materialId)?.definitionId===MAINTENANCE.repairMaterial?good():bad('Damaged item and tape required');},{duration:()=>MAINTENANCE.repairSeconds,resources:p=>[p.id,p.materialId]});
 // B02 handlers use this same registry and runner. No second weapon action scheduler.
 const weapon=(p,e)=>{const i=e.get(p.id),d=i&&registry.require(i.definitionId);return e.canUse(p.id)&&i?.quantity===1&&d?.components.weapon?{i,d,w:d.components.weapon}:null;};
 add('holster',(p,e)=>e.equipItem(p.id,p.slot,{swap:p.swap===true}),(p,e)=>{const w=weapon(p,e);return w&&['back','leftHip','rightHip'].includes(p.slot)&&w.d.equipSlots.includes(p.slot)?good():bad('Incompatible holster slot');});
 add('attack',(p,e,c)=>c.weaponAttack?.(p)??bad('Combat adapter unavailable'),(p,e,c)=>{const w=weapon(p,e);if(!w||e.equipment().primaryHand!==p.id||w.i.condition<=0)return bad('Equip a usable weapon in your primary hand');return c.canWeaponAttack?.(p,w.w)??bad('Weapon combat adapter unavailable');});
 const planReload=(p,e)=>reloadPlan(e,registry,p.id,p.ammoIds??p.ammoId);
 add('reload',(p,e)=>e.reloadRanged(p.id,p.ammoIds??p.ammoId),(p,e,c)=>{const plan=planReload(p,e);return plan.ok?(c.canReload?.(p)??bad('Reload adapter unavailable')):plan;},{duration:(p,e)=>planReload(p,e).seconds,resources:(p,e)=>[p.id,...(planReload(p,e).allocations??[]).map(a=>a.id)]});
 add('attachModule',(p,e)=>e.attachModule(p.id,p.moduleId),(p,e)=>{const d=e.get(p.id)&&registry.require(e.get(p.id).definitionId),slot=attachmentSlot(registry,e.get(p.moduleId));return e.canUse(p.id)&&e.canUse(p.moduleId)&&e.get(p.id).condition>0&&d?.components.ranged?.attachments.includes(slot)&&!e.mountedModules(p.id).some(x=>x.slot===slot)?good():bad('Compatible free module slot required');});
 add('detachModule',(p,e)=>e.detachModule(p.id,p.moduleId,p.destination),(p,e)=>e.canUse(p.id)&&e.mountedModules(p.id).some(x=>x.instanceId===p.moduleId)?good():bad('Mounted module unavailable'));
 add('shove',(p,e,c)=>c.weaponShove?.(p)??bad('Combat adapter unavailable'),(p,e,c)=>c.canWeaponShove?.(p)??bad('Shove adapter unavailable'));
 add('maintain',(p,e)=>e.maintainWeapon(p.id,p.materialId,p.mode),(p,e)=>{const i=e.get(p.id),plan=maintenancePlan(i,i&&registry.require(i.definitionId),p.mode);if(!plan.ok)return plan;return e.canUse(p.id)&&e.canUse(p.materialId)&&e.get(p.materialId)?.definitionId===plan.material?good():bad('Maintenance material unavailable');},{duration:p=>MAINTENANCE[p.mode]?.seconds,resources:p=>[p.id,p.materialId]});
 add('useTool',(p,e,c)=>c.useTool?.(p)??bad('Tool target adapter unavailable'),(p,e,c)=>{const i=e.get(p.id),d=i&&registry.require(i.definitionId);if(!e.canUse(p.id)||i.quantity!==1||i.condition<=0||!d.components.tool?.capabilities.includes(p.capability))return bad('Required tool capability unavailable');return c.canUseTool?.(p)??bad('Environmental tool integration unavailable');},{duration:(p,e,c)=>c.toolDuration?.(p)??0,resources:p=>[p.id],whilePending:(p,e,c)=>p.targetId?.startsWith('Hillview:A25:plant:')?c.canUseTool?.(p):null});
 return a;
}
export const DEFAULT_HOTBAR=Object.freeze(['crowbar','flashlight','medicine','water','food','battery','backpack',null]);
export class Hotbar {
 #slots; #revision=0;
 get revision(){return this.#revision;}
 get slots(){return deepFreeze(clone(this.#slots));}
 constructor(engine,registry,initial){this.engine=engine;this.registry=registry;this.#slots=Array.from({length:8},()=>null);if(initial!==undefined){if(!Array.isArray(initial)||initial.length!==8)throw Error('Invalid hotbar');initial.forEach((v,i)=>{if(v){if(!['instance','definition'].includes(v.kind)||typeof v.id!=='string')throw Error('Invalid hotbar reference');if(v.kind==='definition'&&!registry.get(v.id))throw Error('Unknown hotbar definition');this.#slots[i]={kind:v.kind,id:v.id};}});}else DEFAULT_HOTBAR.forEach((id,i)=>{if(id)this.#slots[i]={kind:'definition',id:registry.require(id).id};});}
 assign(index,id,{definition=false}={}){if(!Number.isInteger(index)||index<0||index>=8||!this.engine.canUse(id))return bad('Invalid slot or inaccessible item');const i=this.engine.get(id),d=this.registry.require(i.definitionId);if(definition&&!d.components.consumable&&!d.components.battery)return bad('Definition shortcut requires consumable');this.#slots[index]={kind:definition?'definition':'instance',id:definition?d.id:id};this.#revision++;return good();}
 clear(index){if(!Number.isInteger(index)||index<0||index>=8)return bad('Invalid slot');this.#slots[index]=null;this.#revision++;return good();}
 resolve(index){
  const v=this.#slots[index];
  if(!v)return null;
  if(v.kind==='instance'){const i=this.engine.get(v.id);return i&&this.engine.canUse(i.instanceId)?i:null;}
  const d=this.registry.require(v.id),n=d.components.nutrition;
  const present=i=>!isVessel(d)||i.state.liquid.amountMl>0;
  const usable=i=>present(i)&&(!isVessel(d)||isDrinkable(i))&&
    (!n||foodReady(i,d)&&freshnessAt(i,d,this.engine.foodMinute())?.stage!=='Spoiled');
  return this.engine.first(v.id,usable)??this.engine.first(v.id,present)??null;
 }
 snapshot(){return clone(this.#slots);}
}

// B03-P01: fictional gameplay data only; no metabolism or new action runner.
import {deepFreeze,plain,finite,safeInt} from 'pz/item-registry.mjs';
import {SHELF_LIFE_MINUTES} from 'pz/freshness.mjs';
import {VESSELS,isVessel,isDrinkable,initialQuality} from 'pz/liquids.mjs';
const exact=(s,ks)=>plain(s)&&Object.keys(s).length===ks.length&&ks.every(k=>Object.hasOwn(s,k));
const storage=['ambient','refrigerator','freezer'];
// id suffix, contents g (solid) or mL (drink), energy, hunger, hydration, macros in abstract game units, prep, packaging, spoilage policy.
const rows=[
 ['FOOD-001',230,30,25,0,[5,20,5],'ready','packet','shelf-stable'],
 ['FOOD-002',180,12,10,5,[0,12,0],'ready','none','perishable'],
 ['FOOD-003',120,16,13,2,[1,15,0],'ready','peel','perishable'],
 ['FOOD-004',400,42,35,3,[15,24,3],'open','can','sealed'],
 ['FOOD-005',980,80,65,0,[8,70,2],'cook','packet','shelf-stable'],
 ['FOOD-006',180,28,23,0,[3,20,5],'ready','packet','shelf-stable'],
 ['FOOD-007',390,44,36,0,[6,35,3],'ready','bag','perishable'],
 ['FOOD-008',45,18,10,0,[1,10,7],'ready','wrapper','shelf-stable'],
 ['FOOD-009',115,15,12.5,0,[2.5,10,2.5],'ready','none','shelf-stable'],
 ['DRINK-001',500,0,0,40,[0,0,0],'ready','bottle','sealed'],
 ['DRINK-002',250,15,4,22,[0,15,0],'ready','carton','sealed'],
 ['DRINK-003',1000,40,18,35,[12,18,10],'ready','carton','perishable']
];
export const NUTRITION=deepFreeze(Object.fromEntries(rows.map(([id,amount,energy,hunger,hydration,macros,preparation,packaging,spoilage])=>['PZ-'+id,{schema:1,kind:id.startsWith('FOOD')?'food':'drink',unit:id.startsWith('FOOD')?'g':'mL',servingAmount:amount,energy,hunger,hydration,macros:{protein:macros[0],carbohydrate:macros[1],fat:macros[2]},preparation,packaging,storage:[...storage],spoilage,permittedActions:[id.startsWith('FOOD')?'consume':'drink']}])));
const types=Object.fromEntries(Object.entries(VESSELS).map(([id,v])=>[id,v.type]));
export const LIQUID_TYPES=deepFreeze(types);
const keys=['schema','kind','unit','servingAmount','energy','hunger','hydration','macros','preparation','packaging','storage','spoilage','permittedActions'];
export const isEdible=d=>!!d?.components?.nutrition;
export function registerNutritionComponent(r){r.registerComponent('nutrition',{
 validateConfig:n=>exact(n,keys)&&n.schema===1&&['food','drink'].includes(n.kind)&&n.unit===(n.kind==='food'?'g':'mL')&&safeInt(n.servingAmount,1,100000)&&[n.energy,n.hunger,n.hydration].every(v=>finite(v,0,100))&&exact(n.macros,['protein','carbohydrate','fat'])&&Object.values(n.macros).every(v=>finite(v,0,100))&&['ready','open','cook'].includes(n.preparation)&&['none','peel','packet','can','bag','wrapper','bottle','carton'].includes(n.packaging)&&Array.isArray(n.storage)&&n.storage.length>0&&new Set(n.storage).size===n.storage.length&&n.storage.every(x=>storage.includes(x))&&['shelf-stable','sealed','perishable'].includes(n.spoilage)&&Array.isArray(n.permittedActions)&&n.permittedActions.length===1&&n.permittedActions[0]===(n.kind==='food'?'consume':'drink'),
 validateDefinition:(d,n)=>d.category===n.kind&&!!d.components.consumable&&!d.components.medical&&!!d.components.liquid===(n.kind==='drink')&&n.servingAmount<=d.massG&&(n.kind!=='drink'||d.components.liquid.capacityMl===n.servingAmount&&['water','juice','milk'].includes(d.components.liquid.type))&&(n.spoilage==='perishable')===!!d.components.perishable,
 validateCombinedState:(n,s)=>n.kind!=='drink'||Math.abs(s.consumable.remaining-s.liquid.amountMl/n.servingAmount)<1e-12
 });}
export function enrichNutritionDefinition(d){
 const n=NUTRITION[d.id],vessel=VESSELS[d.id];
 if(!n&&!vessel)return d;
 const components={...d.components,...(n?{nutrition:n}:{}),...(vessel?{liquid:{...d.components.liquid,...vessel}}:{})};
 const opens=n?.preparation==='open';
 if(opens)components.preparation={};
 const lifeMinutes=SHELF_LIFE_MINUTES[d.id];
 if(lifeMinutes)components.perishable={lifeMinutes};
 return {...d,version:n&&d.id==='PZ-FOOD-009'?1:(vessel?3:2)+(lifeMinutes||opens?1:0),components};
}
export function registerNutritionMigrations(r){
 for(const d of r.list()){
  if(d.version===1||!NUTRITION[d.id]&&!VESSELS[d.id])continue;
  r.registerMigration(d.id,1,i=>{
   const s=i.state;
   if(!plain(s))throw Error('Invalid legacy nutrition state');
   if(d.components.consumable&&(!exact(s.consumable,['remaining'])||!finite(s.consumable.remaining,0,1)))throw Error('Invalid legacy portion');
   if(d.components.liquid&&(!exact(s.liquid,['amountMl'])||!safeInt(s.liquid.amountMl,0,d.components.liquid.capacityMl)))throw Error('Invalid legacy liquid amount');
   if(d.components.nutrition?.kind==='drink')s.consumable.remaining=s.liquid.amountMl/d.components.nutrition.servingAmount;
   return {...i,definitionVersion:2,state:s};
  });
  if(isVessel(d))r.registerMigration(d.id,2,i=>{
   const s=i.state,c=d.components.liquid;
   if(!plain(s)||!exact(s.liquid,['amountMl'])||!safeInt(s.liquid.amountMl,0,c.capacityMl))throw Error('Invalid liquid migration');
   const {amountMl}=s.liquid;
   if(s.consumable&&(!exact(s.consumable,['remaining'])||!finite(s.consumable.remaining,0,1)||Math.abs(s.consumable.remaining-amountMl/c.capacityMl)>1e-12))throw Error('Inconsistent legacy drink portion');
   s.liquid={amountMl,open:amountMl<c.capacityMl,quality:amountMl?initialQuality(c.type):null};
   return {...i,definitionVersion:3,state:s};
  });
  if(d.components.preparation)r.registerMigration(d.id,2,i=>{
   if(!plain(i.state)||Object.hasOwn(i.state,'preparation'))throw Error('Invalid legacy preparation state');
   i.state.preparation={opened:false};
   return {...i,definitionVersion:3};
  });
  if(d.components.perishable){
   const previous=isVessel(d)?3:2;
   r.registerMigration(d.id,previous,i=>{
    const s=i.state,old=s.perishable;
    if(!exact(old,['freshness'])||!finite(old.freshness,0,100))throw Error('Invalid legacy freshness');
    s.perishable={ageMinutes:(1-old.freshness/100)*d.components.perishable.lifeMinutes,sinceMinute:i.createdAtGameMinute,storage:'ambient'};
    return {...i,definitionVersion:previous+1,state:s};
   });
  }
 }
}
const vesselWater=deepFreeze({kind:'drink',unit:'mL',servingAmount:500,hunger:0,hydration:40,energy:0,
 preparation:'ready',permittedActions:['drink']});
export function nutritionFor(item,definition){
 return definition.components.nutrition??(isVessel(definition)&&definition.components.liquid.type==='water'&&isDrinkable(item)?vesselWater:null);
}
// Per-unit contents accounting. Exterior volume remains fixed; empty package retention is P05.
export function contentsMassG(i,d){const n=d.components.nutrition,l=d.components.liquid;if(l)return d.massG+(i.state.liquid.amountMl-(l.initialMl??l.capacityMl));if(n?.kind==='food')return d.massG-n.servingAmount+Math.round(n.servingAmount*i.state.consumable.remaining);return d.massG;}
export function nutritionPortion(i,d){const n=nutritionFor(i,d);if(!n)return null;return n.kind==='drink'?i.state.liquid.amountMl:Math.round(i.state.consumable.remaining*n.servingAmount);}

// Exact g/mL for new callers. Legacy callers may supply a fraction of one
// full serving. Quantize once, then derive effects from what was removed.
export function portionPlan(item, definition, request) {
  const nutrition = nutritionFor(item, definition);
  const current = item.state.consumable?.remaining ?? (nutrition ? item.state.liquid.amountMl / nutrition.servingAmount : undefined);
  const amount = request?.amount;
  const fraction = typeof request === 'number' ? request : request?.fraction;
  if (amount === undefined && (!Number.isFinite(fraction) || fraction <= 0 || fraction > current + 1e-12)) return null;
  if (!nutrition) {
    if (amount !== undefined || !Number.isFinite(current)) return null;
    return { remaining: Math.max(0, current - fraction), portion: fraction };
  }
  const before = nutritionPortion(item, definition);
  const removed = amount ?? Math.min(before, Math.round(fraction * nutrition.servingAmount));
  if (!safeInt(removed, 1, before)) return null;
  const after = before - removed;
  return {
    remaining: after / nutrition.servingAmount,
    ...(nutrition.kind === 'drink' && { amountMl: after }),
    portion: removed / nutrition.servingAmount,
    before, after, removed, unit: nutrition.unit,
  };
}

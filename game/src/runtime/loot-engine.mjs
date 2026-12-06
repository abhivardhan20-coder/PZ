import {contentsMassG} from 'pz/nutrition-schema.mjs';
import {safeInt,token,deepFreeze,clone,plain} from 'pz/item-registry.mjs';
import {CAPACITIES,InventoryEngine} from 'pz/inventory-engine.mjs';
import {LOOT_TABLES,SCARCITY,STARTER_FIXTURE} from 'pz/loot-tables.mjs';
export const LOOT_VERSION=1, DEFAULT_LOOT=Object.freeze({schema:1,seed:840107,scarcity:'normal'});
export const MEDICAL_LOOT=deepFreeze({
 'retail.pharmacy.shelf': { chance:.29, ids:['PZ-MED-002','PZ-MED-002','PZ-MED-003','PZ-MED-006','PZ-MED-007'] },
 'retail.pharmacy.staff': { chance:.52, ids:['PZ-MED-004','PZ-MED-005','PZ-MED-005','PZ-MED-006'] },
 'residential.bathroom.cabinet': { chance:.25, ids:['PZ-MED-002','PZ-MED-003','PZ-MED-003','PZ-MED-004'] },
 'vehicle.trunk': { chance:.15, ids:['PZ-MED-002','PZ-MED-005','PZ-MED-006'] }
});
export const MEDICAL_SCARCITY=Object.freeze({scarce:.55,normal:1,abundant:1.35});
export function lootConfig(v=DEFAULT_LOOT){if(!plain(v)||v.schema!==1||!safeInt(v.seed,0,0xffffffff)||!Object.hasOwn(SCARCITY,v.scarcity))throw new Error('Invalid loot configuration');return Object.freeze({schema:1,seed:v.seed,scarcity:v.scarcity});}
export function seedFor(seed,key){let h=(2166136261^seed)>>>0;for(const ch of key){h=Math.imul(h^ch.charCodeAt(0),16777619)>>>0;}return h;}
function rng(seed){let a=seed;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t^=t+Math.imul(t^t>>>7,61|t);return ((t^t>>>14)>>>0)/4294967296;};}
const int=(r,a,b)=>a+Math.floor(r()*(b-a+1));
const range=(r,min,max)=>Number.isSafeInteger(min)&&Number.isSafeInteger(max)&&min>=0&&max>=min&&max<=100000;
export function validateTables(registry,tables=LOOT_TABLES){for(const [key,t] of Object.entries(tables)){if(!token(key)||t.id!==key||!range(null,...t.rolls)||!Number.isFinite(t.emptyChance)||t.emptyChance<0||t.emptyChance>1||!['ambient','refrigerator','freezer','vehicle'].includes(t.storage)||!t.entries.length)throw new Error('Invalid loot table '+key);for(const e of t.entries){if((e.fixtureSuffix!==undefined&&(typeof e.fixtureSuffix!=='string'||!/^:[a-z]+$/.test(e.fixtureSuffix)))||!Number.isFinite(e.weight)||e.weight<=0||!range(null,...e.quantity)||e.quantity[0]<1||!range(null,...e.condition)||e.condition[1]>100||!['common','uncommon','rare'].includes(e.rarity))throw new Error('Invalid loot entry '+key);const ids=e.category?e.ids:[e.id];if(!ids?.length)throw new Error('Empty category '+key);for(const id of ids){const d=registry.require(id);if(e.category&&d.category!==e.category||e.quantity[1]>d.maxStack||d.components.quest)throw new Error('Invalid loot definition '+id);}for(const id of e.related)registry.require(id);}}return true;}
export function createLootService(registry,fixtures,config=DEFAULT_LOOT){const settings=lootConfig(config);validateTables(registry);const eligible=new Map();for(const f of fixtures){if(!f.lootTable)continue;if(!token(f.id)||!token(f.lootKey)||!Object.hasOwn(LOOT_TABLES,f.lootTable)||!Object.hasOwn(CAPACITIES,f.type)||eligible.has(f.id)||[...eligible.values()].some(v=>v.lootKey===f.lootKey))throw new Error('Invalid or duplicate loot fixture '+f.id);eligible.set(f.id,f);}
 function plan(id){const f=eligible.get(id);if(!f)throw new Error('Unregistered loot fixture '+id);const t=LOOT_TABLES[f.lootTable],s=SCARCITY[settings.scarcity],seed=seedFor(settings.seed,f.lootKey+':'+LOOT_VERSION),r=rng(seed),caps=f.capacity??CAPACITIES[f.type];let mass=0,volume=0;const items=[];
 const append=(def,n,condition)=>{const d=registry.require(def);const state=registry.initialState(d.id);
 if(state.power)state.power.charge=int(r,15,90);if(state.battery)state.battery.charge=int(r,45,100);const actualMass=contentsMassG({state},d);const fit=Math.min(n,d.maxStack,actualMass?Math.floor((caps[0]-mass)/actualMass):n,d.volumeMl?Math.floor((caps[1]-volume)/d.volumeMl):n);if(fit<1)return false;mass+=fit*actualMass;volume+=fit*d.volumeMl;
 const age=d.components.perishable?int(r,30,Math.ceil(d.components.perishable.lifeMinutes*1.25)):21*1440+int(r,0,21*1440);
 if(state.perishable)state.perishable.ageMinutes=age;
 items.push({definitionId:d.id,quantity:fit,options:{condition:d.durability.enabled?condition:d.durability.max,state,createdAtGameMinute:0,lootOrigin:{schema:1,containerKey:f.lootKey,table:t.id,initialAgeMinutes:age,storage:t.storage,powerHistory:['refrigerator','freezer'].includes(t.storage)?'unknown':'not-applicable',ordinal:items.length}}});return true;};
 if(id===STARTER_FIXTURE)append('food',1,100);
 if(r()>=Math.max(0,Math.min(1,t.emptyChance+s.emptyBonus))){const count=Math.max(1,Math.round(int(r,...t.rolls)*s.rollFactor));const entries=t.entries.filter(e=>!e.fixtureSuffix||f.id.endsWith(e.fixtureSuffix));const weights=entries.map(e=>e.weight*(e.rarity==='rare'?0.25*s.rareFactor:e.rarity==='uncommon'?0.6*s.rareFactor:1));const total=weights.reduce((a,b)=>a+b,0);for(let j=0;j<count&&total>0;j++){let x=r()*total,k=0;while(k<weights.length-1&&x>=weights[k])x-=weights[k++];const e=entries[k],def=e.category?e.ids[int(r,0,e.ids.length-1)]:e.id;if(append(def,int(r,...e.quantity),int(r,...e.condition)))for(const rel of e.related)if(r()<.6)append(rel,1,100);}}
 // A separate draw after all original rolls preserves B03 food and B02 weapon rows.
 const medical=MEDICAL_LOOT[t.id];
 if(medical){
  const draw=rng(seedFor(settings.seed,f.lootKey+':medical-1'));
  if(draw()<medical.chance*MEDICAL_SCARCITY[settings.scarcity])
   append(medical.ids[int(draw,0,medical.ids.length-1)],1,int(draw,82,100));
 }
 return deepFreeze({id,key:f.lootKey,table:t.id,seed,version:LOOT_VERSION,scarcity:settings.scarcity,massG:mass,volumeMl:volume,items});}
 function initialize(engine,id){const f=eligible.get(id);if(!f)return {ok:false,reason:'No audited loot fixture'};const c=engine.container(id);if(c?.loot)return {ok:true,alreadyGenerated:true,transferred:0};const p=plan(id);return engine.initializeFixtureLoot(id,f.type,{maxMassG:(f.capacity??CAPACITIES[f.type])[0],maxVolumeMl:(f.capacity??CAPACITIES[f.type])[1]}, {schema:1,key:p.key,table:p.table,seed:p.seed,scarcity:p.scarcity,source:c?'legacy':'generated'},c?[]:p.items);}
 function inspect(engine){return [...eligible.values()].map(f=>{const c=engine.container(f.id),p=plan(f.id);return {id:f.id,key:f.lootKey,label:f.label,table:f.lootTable,coordinates:f.point(),seed:p.seed,generated:!!c,source:c?.loot?.source??(c?'legacy':'pending'),access:c?.accessState??'unopened',massG:c?.massG??0,volumeMl:c?.volumeMl??0,contents:(c?.items??[]).map(i=>({instanceId:i.instanceId,definitionId:i.definitionId,name:registry.require(i.definitionId).name,quantity:i.quantity,condition:i.condition,origin:i.lootOrigin??null})),preview:c?null:p.items};});}
 // Explicit isolated developer preview: cannot mutate the live game or re-roll its containers.
 function regeneratePreview(id,seed=settings.seed){const service=createLootService(registry,[eligible.get(id)].filter(Boolean),{...settings,seed});const sandbox=new InventoryEngine(registry);const result=service.initialize(sandbox,id);if(!result.ok)throw new Error(result.reason);return service.inspect(sandbox)[0];}
 return Object.freeze({settings,ids:Object.freeze([...eligible.keys()]),has:id=>eligible.has(id),plan,initialize,inspect,regeneratePreview});}
// One checkpoint per changed storage session; retry on pagehide if storage was unavailable.
export function createLootCheckpoint(write){let pending=false;return Object.freeze({mark(){pending=true;},reset(){pending=false;},get pending(){return pending;},flush(){if(!pending)return true;try{if(write()){pending=false;return true;}}catch{}return false;}});}

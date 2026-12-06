import {freshnessAt} from 'pz/freshness.mjs';
// Stable visual IDs, metre dimensions (upright authoring pose), and definition bindings.
const rows=[
['crowbar','Steel crowbar',[.095,.65,.028],['PZ-TOOL-001'],'lay'],
['flashlight','Flashlight',[.052,.17,.052],['PZ-ELEC-002']],
['battery','AA battery',[.0145,.0505,.0145],['PZ-ELEC-001']],
['backpack','Small backpack',[.30,.44,.20],['PZ-BAG-001']],
['water','Plastic water bottle',[.066,.205,.066],['PZ-DRINK-001','PZ-DRINK-004']],
['can','Canned food',[.075,.11,.075],['PZ-FOOD-004']],
['snack','Packaged snack',[.12,.035,.18],['PZ-FOOD-001']],
['firstaid','First-aid pouch',[.21,.085,.14],['PZ-MED-005']],
['bandage','Bandage roll',[.065,.05,.065],['PZ-MED-002']],
['medbox','Medicine box',[.09,.028,.055],['PZ-MED-007']],
['key','House key',[.026,.006,.065],['PZ-HOUSE-005']],
['screwdriver','Screwdriver',[.025,.20,.025],['PZ-TOOL-003'],'lay'],
['hammer','Hammer',[.125,.32,.035],['PZ-TOOL-002'],'lay'],
['tape','Duct tape',[.098,.048,.098],['PZ-MAT-005']],
['plank','Wooden plank',[.12,.025,1.0],['PZ-MAT-001']],
['scrap','Metal scrap',[.15,.025,.16],['PZ-MAT-002']],
['rag','Cloth rag',[.18,.025,.15],['PZ-MAT-003']],
['glass','Empty glass bottle',[.065,.23,.065],['PZ-HOUSE-006']],
['notebook','Notebook',[.14,.018,.20],['PZ-HOUSE-004']],
['fuel','Fuel container',[.27,.36,.15],['PZ-HOUSE-007']]
];
export const ASSETS=Object.freeze(rows.map(([key,name,dimensions,definitions,pose],i)=>Object.freeze({id:`PZ-ITEM-${String(i+1).padStart(3,'0')}`,key,name,dimensions:Object.freeze(dimensions),definitions:Object.freeze(definitions),pose:pose??'upright'})));
// Retain the original B01 asset list for backwards-compatible clients.
// New assets have stable visual IDs; weapon aliases resolve through the item registry.
const weaponRows=[
['W002','bat','Baseball bat',[.068,.84,.068],'PZ-WEAPON-002',2,.13,.26,.76],
['W003','axe','Wood axe',[.21,.86,.09],'PZ-WEAPON-003',2,.13,.34,.79],
['W004','pan','Frying pan',[.28,.46,.065],'PZ-TOOL-006',2,.055,.14,.33],
['W005','kitchenknife','Kitchen knife',[.045,.30,.024],'PZ-WEAPON-005',1,.055,0,.23],
['W006','huntingknife','Hunting knife',[.048,.27,.029],'PZ-WEAPON-006',1,.055,0,.22],
['W008','sledge','Sledgehammer',[.19,.85,.105],'PZ-WEAPON-008',2,.14,.36,.79],
['W009','pipe','Metal pipe',[.044,.74,.044],'PZ-WEAPON-009',2,.14,.30,.68],
['W011','machete','Machete',[.068,.58,.033],'PZ-WEAPON-011',1,.075,0,.46],
['W012','hatchet','Hatchet',[.155,.39,.055],'PZ-WEAPON-012',1,.075,0,.345],
['W013','shovel','Shovel',[.22,1.08,.105],'PZ-WEAPON-013',2,.08,.39,.93],
['W014','wrench','Wrench',[.068,.26,.022],'PZ-TOOL-004',1,.085,0,.223],
['W016','golf','Golf club',[.115,1.02,.065],'PZ-WEAPON-016',2,.095,.20,.97],
['W017','broom','Broom',[.31,1.25,.115],'PZ-WEAPON-017',2,.20,.56,1.17],
['W018','hoe','Garden hoe',[.21,1.29,.14],'PZ-WEAPON-018',2,.20,.53,1.22],
['W019','reinforcedbat','Reinforced bat',[.075,.84,.075],'PZ-WEAPON-019',2,.13,.25,.76],
['W020','spear','Wooden spear',[.045,1.55,.045],'PZ-WEAPON-020',2,.48,.78,1.45]
];
export const WEAPON_ASSETS=Object.freeze(weaponRows.map(([alias,key,name,dimensions,definition,hands,grip,secondary,contact])=>Object.freeze({id:'PZ-WASSET-'+alias.slice(1),alias,key,name,dimensions:Object.freeze(dimensions),definitions:Object.freeze([definition]),pose:'layFlat',hands,grip,secondary,contact})));
// Exterior-only fictional props. Dimensions are artistic game bounds, not technical specifications.
const rangedRows=[
 ['W021','pico','Veyran Arms Pico',[.145,.185,.045],1],
 ['W022','harbor','Veyran Arms Harbor',[.165,.225,.049],1],
 ['W023','orin','Greyspine Works Orin',[.17,.245,.062],1],
 ['W024','kestrel','Greyspine Works Kestrel',[.20,.93,.070],2],
 ['W025','larch','Kaldran Sporting Larch',[.22,1.02,.077],2],
 ['W026','tern','Kaldran Sporting Tern',[.25,.82,.080],2]
];
export const RANGED_ASSETS=Object.freeze(rangedRows.map(([alias,key,name,dimensions,hands])=>Object.freeze({id:'PZ-WASSET-'+alias.slice(1),alias,key,name,dimensions:Object.freeze(dimensions),definitions:Object.freeze(['PZ-WEAPON-'+alias.slice(1)]),pose:'layFlat',hands,ranged:true})));
export const MODULE_ASSETS=Object.freeze([
 {id:'PZ-ASSET-MODULE-001',key:'displaymodule',name:'Veyran display module',dimensions:[.04,.07,.04],definitions:['PZ-MODULE-001'],pose:'upright'},
 {id:'PZ-ASSET-MODULE-002',key:'markermodule',name:'Veyran marker module',dimensions:[.035,.065,.035],definitions:['PZ-MODULE-002'],pose:'upright'}
].map(a=>Object.freeze({...a,dimensions:Object.freeze(a.dimensions),definitions:Object.freeze(a.definitions)})));
// B03 visual extensions; original B01 IDs and bindings remain stable.
const foodRows=[
 ['apple','Apple',[.078,.083,.078],'PZ-FOOD-002'],
 ['banana','Banana',[.175,.065,.044],'PZ-FOOD-003'],
 ['rice','Rice packet',[.16,.235,.061],'PZ-FOOD-005'],
 ['crackers','Crackers',[.095,.175,.058],'PZ-FOOD-006'],
 ['bread','Bread loaf',[.115,.108,.275],'PZ-FOOD-007'],
 ['chocolate','Chocolate bar',[.072,.145,.012],'PZ-FOOD-008'],
 ['juice','Orange juice',[.058,.115,.049],'PZ-DRINK-002'],
 ['milk','Milk carton',[.073,.224,.073],'PZ-DRINK-003'],
 ['mug','Ceramic mug',[.125,.096,.085],'PZ-HOUSE-003'],
 ['opener','Can opener',[.052,.025,.17],'PZ-TOOL-005']
];
export const FOOD_ASSETS=Object.freeze(foodRows.map(([key,name,dimensions,definition],i)=>Object.freeze({id:'PZ-FASSET-'+String(i+1).padStart(3,'0'),key,name,dimensions:Object.freeze(dimensions),definitions:Object.freeze([definition]),pose:'upright'})));
// Original B04 packaging. Retained roll, pouch and carton keep their B01 visual IDs.
const medicalRows=[
 ['001','fieldmedpack','Veyran field pack',[.143,.046,.103]],
 ['003','dressingpacket','Adhesive dressing packet',[.079,.008,.057]],
 ['004','carebottle','Veyran care bottle',[.058,.121,.058]],
 ['006','coldpack','Kaldran cold pack',[.128,.023,.086]]
];
const newMedicalAssets=medicalRows.map(([slot,key,name,dimensions])=>Object.freeze({
 id:'PZ-MASSET-'+slot,key,name,dimensions:Object.freeze(dimensions),
 definitions:Object.freeze(['PZ-MED-'+slot]),pose:'upright'
}));
// B05 original raw materials, distinct from PZ-MAT-001. Pickup/display only.
export const VEGETATION_ASSETS=Object.freeze([
 ['001','veg-branch','Raw branch',[.105,.055,.38]],
 ['002','veg-log','Raw log section',[.14,.14,.44]],
 ['003','veg-bamboo','Bamboo segment',[.065,.065,.48]],
 ['004','veg-fibre','Plant fibre bundle',[.072,.055,.16]]
].map(([slot,key,name,dimensions])=>Object.freeze({id:key,key,name,dimensions:Object.freeze(dimensions),definitions:Object.freeze(['PZ-MAT-VEG-'+slot]),pose:'upright',pickupOnly:true})));
export const ALL_ASSETS=Object.freeze([...ASSETS,...WEAPON_ASSETS,...RANGED_ASSETS,...MODULE_ASSETS,...FOOD_ASSETS,...newMedicalAssets,...VEGETATION_ASSETS]);
export const MEDICAL_ASSETS=Object.freeze(ALL_ASSETS.filter(a=>a.definitions[0].startsWith('PZ-MED-'))
 .sort((a,b)=>a.definitions[0].localeCompare(b.definitions[0])));
export const FOOD_VISUAL_KEYS=Object.freeze(['water','can','snack',...FOOD_ASSETS.map(a=>a.key)]);
export function foodIconKey(d,i,minute=0){
 const a=assetFor(d);
 if(!a)return null;
 const liquid=d?.components?.liquid;
 const amount=i?.state?.liquid?.amountMl??liquid?.initialMl;
 if(a.key==='carebottle'){
  if(amount===0)return a.id+'-empty';
  if(amount>0&&amount<liquid?.capacityMl)return a.id+'-partial';
 }
 if(amount===0&&['water','juice','milk'].includes(a.key))return a.id+'-empty';
 if(i?.state?.liquid?.amountMl>0&&a.key==='mug')return a.id+'-full';
 if((freshnessAt(i,d,minute)?.percent??100)<=25&&['apple','banana','bread'].includes(a.key))return a.id+'-stale';
 if((i?.state?.consumable?.remaining??1)<1&&['water','can','apple','banana','bread','crackers','chocolate'].includes(a.key))return a.id+'-partial';
 return a.id;
}
const byDefinition=new Map(ALL_ASSETS.flatMap(a=>a.definitions.map(d=>[d,a])));
export const assetFor=d=>{
 const id=typeof d==='string'?d:d?.id;
 return byDefinition.get(id==='PZ-FOOD-009'?'PZ-FOOD-001':id);
};
export const lodFor=distance=>distance<8?'near':distance<20?'medium':distance<35?'far':'hidden';
export function visualState(i,d,packedMass=0,minute=0){return {condition:Math.max(0,Math.min(100,i?.condition??100)),fill:i?.state?.liquid?i.state.liquid.amountMl/(d?.components?.liquid?.capacityMl||500):1,portion:Math.max(0,Math.min(1,i?.state?.consumable?.remaining??1)),freshness:freshnessAt(i,d,minute)?.percent??100,opened:i?.state.preparation?.opened??i?.state.liquid?.open??((i?.state?.consumable?.remaining??1)<1),dirty:(i?.condition??100)<65,loaded:packedMass>0,charge:i?.state?.power?.charge??i?.state?.battery?.charge??100};}

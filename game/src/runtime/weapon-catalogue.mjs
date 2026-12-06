import {deepFreeze} from 'pz/item-registry.mjs';
// Existing canonical IDs are retained. Model IDs resolve to B01 assets or its explicit placeholder.
const rows=[
 ['Crowbar','TOOL-001','blunt',51,17,1.95,.66,1,2000,1200,['prying'],'PZ-ITEM-001'],
 ['Baseball bat',null,'blunt',26,6,1.8,.85,2,900,2500,[]],
 ['Wood axe',null,'axe',48,15,1.8,1.1,2,2500,3000,['chopping','collection']],
 ['Frying pan','TOOL-006','blunt',14,5,1.3,.65,2,1200,2200,['cooking']],
 ['Kitchen knife',null,'blade',18,3,1.15,.48,1,200,180,['cutting']],
 ['Hunting knife',null,'blade',25,4,1.2,.55,1,300,250,['cutting']],
 ['Hammer','TOOL-002','blunt',20,5,1.4,.68,1,700,500,['hammering'],'PZ-ITEM-013'],
 ['Sledgehammer',null,'heavy',60,24,1.85,1.4,2,5000,6500,['hammering']],
 ['Metal pipe',null,'blunt',24,7,1.65,.8,2,1500,1500,[]],
 ['Wooden plank','MAT-001','blunt',15,6,1.6,.85,2,1200,3000,[],'PZ-ITEM-015'],
 ['Machete',null,'blade',42,9,1.55,.85,1,700,700,['cutting','collection']],
 ['Hatchet',null,'axe',34,8,1.35,.75,1,1000,1000,['chopping','collection']],
 ['Shovel',null,'pole',27,10,1.9,1.05,2,1800,5000,['digging','collection']],
 ['Wrench','TOOL-004','blunt',19,5,1.25,.64,1,800,500,['fastener','maintenance']],
 ['Screwdriver','TOOL-003','blade',10,3,1.1,.48,1,150,150,['fastener'],'PZ-ITEM-012'],
 ['Golf club',null,'pole',22,6,1.9,.86,2,500,2300,[]],
 ['Broom',null,'pole',7,4,1.8,.75,2,500,4000,['cleaning']],
 ['Garden hoe',null,'pole',23,8,1.9,.95,2,1500,4000,['digging','collection']],
 ['Reinforced bat',null,'blunt',35,8,1.8,.9,2,1300,2700,[]],
 ['Wooden spear',null,'pole',30,7,2.2,.8,2,1000,2200,[]]
];
export const WEAPON_CATALOGUE=deepFreeze(rows.map(([name,existing,category,damage,stamina,reach,duration,hands,massG,volumeMl,capabilities,assetId],i)=>{const alias='W'+String(i+1).padStart(3,'0');return {alias,existing,id:'PZ-'+(existing??'WEAPON-'+alias.slice(1)),name,massG,volumeMl,assetId:assetId??'PZ-WASSET-'+alias.slice(1),capabilities,profile:{category,proficiency:category,damage,reach,stamina,duration,recovery:i===0?0:.15,hands,slots:['primaryHand','secondaryHand',...(hands===2?['back']:['leftHip','rightHip'])],conditionFloor:.5,maintenance:existing!=='MAT-001',impact:'legacy-contact',animation:i===0?'crowbar':'sword-slash-fallback',audio:'legacy-melee',effect:'legacy-melee',environment:capabilities,execution:i===0?'legacy-crowbar':'melee'}}}));
const byId=new Map(WEAPON_CATALOGUE.map(w=>[w.id,w]));
export function enrichWeaponDefinition(d){const w=byId.get(d.id);if(w){const components={...d.components,weapon:w.profile,...(w.profile.maintenance?{repairable:{}}:{})};if(w.capabilities.length)components.tool={capabilities:w.capabilities};return {...d,version:w.existing?2:1,components,durability:{enabled:true,max:100},equipSlots:w.profile.slots,equipmentHands:w.profile.hands,visual:{...d.visual,assetId:w.assetId,modelId:w.assetId,iconId:w.assetId,assetStatus:'available'}};}
 if(d.components.tool){const caps=d.id==='PZ-TOOL-005'?['cutting']:['cutting','collection'];return {...d,components:{...d.components,tool:{capabilities:caps}}};}return d;}
export function appendWeaponDefinitions(r){for(const w of WEAPON_CATALOGUE){if(!w.existing)r.register(enrichWeaponDefinition({id:w.id,name:w.name,category:'weapon',massG:w.massG,volumeMl:w.volumeMl,maxStack:1,components:{},visual:{modelId:'placeholder',iconId:'placeholder'}}));r.alias(w.alias,w.id);if(w.existing)r.registerMigration(w.id,1,i=>{if(!i.state||Object.keys(i.state).length!==0)throw Error('Unexpected component state in v1 weapon item');return {...i,definitionVersion:2,state:{...i.state,weapon:r.initialState(w.id).weapon}};});}return r;}

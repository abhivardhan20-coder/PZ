import {appendVegetationDefinitions} from 'pz/vegetation-schema.mjs';
import {validShelfLife,initialFreshness,validateFreshness} from 'pz/freshness.mjs';
import {initialLiquid,validLiquidState} from 'pz/liquids.mjs';
import {registerNutritionComponent,enrichNutritionDefinition,registerNutritionMigrations} from 'pz/nutrition-schema.mjs';
import {registerRangedComponent,appendRangedDefinitions} from 'pz/ranged-catalogue.mjs';
import {registerWeaponComponents} from 'pz/weapon-schema.mjs';
import {enrichWeaponDefinition,appendWeaponDefinitions} from 'pz/weapon-catalogue.mjs';
import {enrichMedicalDefinition,registerMedicalComponent,registerMedicalMigrations} from 'pz/medical-definitions.mjs';
import {ItemRegistry,plain,finite,safeInt} from 'pz/item-registry.mjs';
export function createRegistry(){
 const r=new ItemRegistry();
 const exact=(s,keys)=>plain(s)&&Object.keys(s).length===keys.length&&keys.every(k=>Object.hasOwn(s,k));
 const scalar=(key,min,max)=>({initialState:()=>({[key]:max}),validateState:(_,s)=>exact(s,[key])&&finite(s[key],min,max)});
 registerWeaponComponents(r);registerRangedComponent(r);registerNutritionComponent(r);registerMedicalComponent(r);
 for(const id of ['clothing','container','crafting','key','document','quest'])r.registerComponent(id);
 r.registerComponent('repairable',{actions:['repair']});
 r.registerComponent('consumable',{...scalar('remaining',0,1),actions:['consume']});
 r.registerComponent('preparation',{initialState:()=>({opened:false}),validateState:(_,s)=>exact(s,['opened'])&&typeof s.opened==='boolean'});
 r.registerComponent('power',{...scalar('charge',0,100),actions:['recharge']});
 r.registerComponent('battery',{...scalar('charge',0,100)});
 r.registerComponent('liquid',{
   validateConfig:c=>Object.keys(c).every(k=>['capacityMl','initialMl','type','vessel'].includes(k))&&safeInt(c.capacityMl,1,100000)&&safeInt(c.initialMl??c.capacityMl,0,c.capacityMl)&&(c.type===undefined||['water','juice','milk'].includes(c.type))&&(c.vessel===undefined||['reusable','disposable'].includes(c.vessel)&&!!c.type),
   validateDefinition:(d,c)=>d.massG>=(c.initialMl??c.capacityMl),
   initialState:initialLiquid,validateState:validLiquidState
 });
 r.registerComponent('perishable',{validateConfig:validShelfLife,initialState:initialFreshness,validateState:validateFreshness});
 // Catalogue metadata only; unimplemented capabilities are not playable actions yet.
 const add=(id,name,category,massG,volumeMl,maxStack,components={},extra={})=>r.register(enrichMedicalDefinition(enrichWeaponDefinition(enrichNutritionDefinition({id:'PZ-'+id,name,category,massG,volumeMl,maxStack,components,...extra}))));
 const legacy=(alias,id,name,cap,category,mass,volume,components,description,equipment=false)=>{
   const d=add(id,name,category,mass,volume,cap,components,{description,tags:[category],durability:{enabled:equipment,max:100},equipSlots:equipment?(alias==='backpack'?['back']:['primaryHand','secondaryHand']):[],visual:{modelId:alias,iconId:alias},legacy:{alias,cap,equipment}});r.alias(alias,d.id);
 };
 legacy('water','DRINK-001','Bottled water',5,'drink',520,550,{consumable:{},liquid:{capacityMl:500}},'Drink to restore hydration. Original bottled supply also restores some stamina and health.');
 legacy('food','FOOD-001','Packaged food',5,'food',250,400,{consumable:{}},'Eat to restore satiety and energy. The original story ration also supports recovery.');
 legacy('medicine','MED-001','Medical supplies',3,'medical',180,300,{medical:{},consumable:{}},'Restore 42 health. Keep one pack for the apartment.');
 legacy('battery','ELEC-001','Batteries',6,'electrical',48,35,{battery:{}},'Recharge the flashlight.');
 legacy('flashlight','ELEC-002','Flashlight',1,'electrical',300,250,{power:{},repairable:{}},'Equip the light, then press F to toggle it.',true);
 legacy('crowbar','TOOL-001','Crowbar',1,'tool',2000,1200,{weapon:{},tool:{},repairable:{}},'Equip for a close-range swing or to breach a jammed apartment door.',true);
 legacy('backpack','BAG-001','Backpack',1,'container',650,20000,{container:{}},'Equip to use its 8 kg / 20 L storage. Contents stay inside when dropped.',true);
 for(const [id,n,cat,g,ml,stack,c] of [
 ['FOOD-002','Apple','food',180,200,5,{consumable:{},perishable:{}}],['FOOD-003','Banana','food',120,150,5,{consumable:{},perishable:{}}],['FOOD-004','Canned beans','food',440,450,5,{consumable:{}}],['FOOD-005','Rice packet','food',1000,1250,5,{consumable:{}}],['FOOD-006','Crackers','food',200,600,5,{consumable:{}}],['FOOD-007','Bread','food',400,1800,3,{consumable:{},perishable:{}}],['FOOD-008','Chocolate','food',50,80,10,{consumable:{}}],['DRINK-002','Orange juice','drink',280,300,5,{consumable:{},liquid:{capacityMl:250}}],['DRINK-003','Milk carton','drink',1050,1100,3,{consumable:{},liquid:{capacityMl:1000},perishable:{}}],['DRINK-004','Empty bottle','drink',25,550,1,{liquid:{capacityMl:500,initialMl:0}}],
 ['TOOL-002','Hammer','tool',700,500,1,{tool:{},weapon:{},repairable:{}}],['TOOL-003','Screwdriver','tool',150,150,1,{tool:{},repairable:{}}],['TOOL-004','Wrench','tool',800,500,1,{tool:{},repairable:{}}],['TOOL-005','Can opener','tool',120,150,1,{tool:{}}],['TOOL-006','Frying pan','tool',1200,2200,1,{tool:{},weapon:{}}],['TOOL-007','Hand saw','tool',500,700,1,{tool:{}}],
 ['MED-002','Bandage','medical',50,100,10,{medical:{},consumable:{}}],['MED-003','Adhesive dressing','medical',10,20,20,{medical:{},consumable:{}}],['MED-004','Antiseptic bottle','medical',150,170,1,{medical:{},consumable:{},liquid:{capacityMl:100}}],['MED-005','First aid pouch','medical',350,1800,1,{container:{}}],['MED-006','Cold pack','medical',200,220,3,{medical:{},consumable:{}}],
 ['MAT-001','Wooden plank','material',1200,3000,5,{crafting:{}}],['MAT-002','Metal scrap','material',300,300,10,{crafting:{}}],['MAT-003','Cloth rag','material',50,150,10,{crafting:{}}],['MAT-004','Nails','material',100,100,20,{crafting:{}}],['MAT-005','Duct tape','material',180,300,5,{crafting:{}}],['MAT-006','Electrical wire','material',150,300,5,{crafting:{}}],
 ['HOUSE-001','Soap','household',100,120,5,{consumable:{}}],['HOUSE-002','Towel','household',250,1200,3,{}],['HOUSE-003','Mug','household',220,350,1,{liquid:{capacityMl:250,initialMl:0}}],['HOUSE-004','Notebook','household',180,300,1,{document:{}}],['HOUSE-005','House key','household',15,10,1,{key:{}}],['ELEC-003','Portable radio','electrical',450,500,1,{power:{}}],['ELEC-004','Fuse','electrical',20,30,10,{crafting:{}}],['CLOTH-001','T-shirt','clothing',160,500,1,{clothing:{}}],['CLOTH-002','Jeans','clothing',600,1500,1,{clothing:{}}],['CLOTH-003','Work gloves','clothing',180,500,1,{clothing:{}}],['CLOTH-004','Rain jacket','clothing',400,1200,1,{clothing:{}}],['BAG-002','Small pouch','container',150,3000,1,{container:{}}],['BAG-003','Hiking pack','container',1200,40000,1,{container:{}}],['BAG-004','Storage crate','container',2000,80000,1,{container:{}}],['BAG-005','Shoulder bag','container',450,12000,1,{container:{}}],['BAG-006','Expedition backpack','container',1800,60000,1,{container:{}}],['QUEST-001','Evacuation note','quest',5,10,1,{quest:{},document:{}}]
 ])add(id,n,cat,g,ml,stack,c,{durability:{enabled:!!(c.tool||c.clothing||c.container),max:100},equipSlots:({'CLOTH-001':['torsoInner'],'CLOTH-002':['legs'],'CLOTH-003':['hands'],'CLOTH-004':['torsoOuter'],'BAG-002':['leftHip','rightHip'],'MED-005':['leftHip','rightHip']}[id]??(['BAG-003','BAG-005','BAG-006'].includes(id)?['back']:c.tool||c.power?['primaryHand','secondaryHand']:[])),equipmentHands:['TOOL-007','TOOL-006'].includes(id)?2:1,visual:{modelId:id.toLowerCase(),iconId:id.toLowerCase()}});
 for(const [id,name,slot,g,ml] of [['CLOTH-005','Cap','head',90,500],['CLOTH-006','Dust mask','face',30,100],['CLOTH-007','Work boots','feet',1200,2800]])add(id,name,'clothing',g,ml,1,{clothing:{}},{equipSlots:[slot],durability:{enabled:true,max:100}});
 add('MED-007','Medicine box','medical',65,140,5,{medical:{},consumable:{}});
 add('HOUSE-006','Empty glass bottle','household',220,760,1,{});
 add('HOUSE-007','Fuel container','household',850,14580,1,{});
 add('FOOD-009','Ration portion','food',115,220,5,{consumable:{}},{description:'A measured portion of a Hillview ration.'});
 appendWeaponDefinitions(r);appendRangedDefinitions(r);registerNutritionMigrations(r);registerMedicalMigrations(r);appendVegetationDefinitions(r);return r;
}
export const registry=createRegistry();
export const ITEMS=Object.freeze(Object.fromEntries(registry.list().filter(d=>d.legacy).map(d=>[d.legacy.alias,Object.freeze({name:d.name,cap:d.legacy.cap,equipment:d.legacy.equipment,description:d.description})])));

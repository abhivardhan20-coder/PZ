import {deepFreeze} from 'pz/item-registry.mjs';
// Weighted draws with replacement. Rare entries use a weight multiplier, not an independent chance.
const e=(id,weight,min=1,max=1,condition=[85,100],rarity='common',related=[])=>({id,weight,quantity:[min,max],condition,rarity,related});
const cat=(category,weight,ids)=>({category,ids,weight,quantity:[1,1],condition:[70,100],rarity:'common',related:[]});
const t=(id,rolls,emptyChance,storage,entries)=>({id,rolls,emptyChance,storage,entries});
// P11: original authored fixture keys remain unchanged. New entries only affect ungenerated storage.
const additions={
 'residential.kitchen.cupboard':[e('W005',5,1,1,[48,94]),e('PZ-MAT-003',4,1,2)],
 'residential.kitchen.drawer':[e('W005',10,1,1,[45,96])],
 'residential.bedroom.drawer':[e('W006',2,1,1,[50,90],'uncommon'),e('W021',.8,1,1,[45,86],'rare',['PZ-AMMO-001']),e('W022',.4,1,1,[45,86],'rare',['PZ-AMMO-001']),e('W023',.4,1,1,[45,86],'rare',['PZ-AMMO-001']),e('PZ-AMMO-001',1.1,1,3,[100,100],'rare')],
 'residential.bedroom.wardrobe':[{...e('W002',3,1,1,[52,96],'uncommon'),fixtureSuffix:':wardrobe'},{...e('W016',2,1,1,[50,95],'uncommon'),fixtureSuffix:':wardrobe'}],
 'residential.living.sideboard':[e('W007',3,1,1,[45,95],'uncommon'),e('W015',4,1,1,[45,95]),e('PZ-MAT-005',4)],
 'garage.shelf':[e('W001',5,1,1,[35,88]),e('W003',4,1,1,[35,90]),e('W008',2,1,1,[40,85],'uncommon'),e('W009',5,1,1,[40,90]),e('W012',4,1,1,[40,92]),e('W013',4,1,1,[50,95]),e('W018',3,1,1,[50,95])],
 'retail.bakery.shelf':[e('W004',2,1,1,[45,94],'uncommon'),e('W005',2,1,1,[45,94],'uncommon')],
 'retail.pharmacy.staff':[e('PZ-MAT-003',4,1,2),e('PZ-MAT-005',3)],
 'vehicle.trunk':[e('W001',5,1,1,[40,92],'uncommon'),e('W007',3,1,1,[45,92]),e('W015',4,1,1,[45,92]),e('PZ-MAT-002',4,1,2),e('PZ-AMMO-001',.8,1,3,[100,100],'rare'),e('PZ-MODULE-001',.5,1,1,[70,100],'rare')],
 'vehicle.cargo':[e('W017',3,1,1,[55,96]),e('W003',4,1,1,[35,90]),e('W008',2,1,1,[35,90],'uncommon'),e('W009',4,1,1,[35,90]),e('W011',1.2,1,1,[40,88],'uncommon'),e('W012',3,1,1,[40,92]),e('W013',4,1,1,[40,92]),e('W018',3,1,1,[40,92]),e('PZ-MAT-002',6,1,3),e('W024',.7,1,1,[40,85],'rare',['PZ-AMMO-002']),e('W025',.5,1,1,[40,85],'rare',['PZ-AMMO-003']),e('W026',.3,1,1,[40,85],'rare',['PZ-AMMO-003']),e('PZ-AMMO-002',1.2,1,2,[100,100],'rare'),e('PZ-AMMO-003',1.2,1,3,[100,100],'rare'),e('PZ-MODULE-002',.5,1,1,[70,100],'rare')]
};
export const LOOT_TABLES=deepFreeze(Object.fromEntries([
 t('residential.kitchen.cupboard',[1,4],.25,'ambient',[e('food',19,1,2),e('PZ-FOOD-004',24,1,3,[85,100],'common',['PZ-TOOL-005']),e('PZ-FOOD-005',12),e('PZ-FOOD-006',16,1,2),e('water',11,1,2),e('PZ-HOUSE-003',8),e('PZ-DRINK-004',5),e('PZ-TOOL-005',6),e('PZ-TOOL-006',3),e('PZ-FOOD-008',9,1,2)]),
 t('residential.kitchen.drawer',[1,3],.32,'ambient',[e('PZ-TOOL-005',20),e('PZ-TOOL-003',5),e('PZ-MAT-003',20,1,3),e('PZ-HOUSE-003',14),e('PZ-MAT-005',10),e('PZ-FOOD-006',9),e('battery',5,1,2)]),
 t('residential.kitchen.fridge',[1,3],.38,'refrigerator',[e('PZ-DRINK-003',18),e('PZ-FOOD-002',15,1,3),e('PZ-FOOD-003',12,1,2),e('PZ-FOOD-007',8),e('water',20,1,2),e('PZ-DRINK-002',10)]),
 t('residential.kitchen.freezer',[1,2],.65,'freezer',[e('PZ-FOOD-007',16),e('PZ-FOOD-002',4,1,2),e('PZ-DRINK-004',2)]),
 t('residential.bedroom.drawer',[1,3],.32,'ambient',[e('PZ-HOUSE-004',18),e('PZ-MAT-003',14,1,2),e('battery',8,1,2),e('PZ-CLOTH-001',15),e('PZ-BAG-002',6),e('PZ-FOOD-008',8),e('flashlight',5,1,1,[65,95],'uncommon',['battery'])]),
 t('residential.bedroom.wardrobe',[1,4],.3,'ambient',[cat('clothing',60,['PZ-CLOTH-001','PZ-CLOTH-002','PZ-CLOTH-004','PZ-CLOTH-005','PZ-CLOTH-007']),e('backpack',5,1,1,[70,95],'uncommon'),e('PZ-BAG-005',8),e('PZ-HOUSE-002',14,1,2)]),
 t('residential.bathroom.cabinet',[1,3],.3,'ambient',[e('PZ-HOUSE-001',25,1,2),e('PZ-HOUSE-002',20),e('PZ-MED-002',13,1,3),e('PZ-MED-003',10,1,4),e('PZ-MED-007',8),e('medicine',3,1,1,[90,100],'rare')]),
 t('residential.living.sideboard',[1,3],.45,'ambient',[e('PZ-HOUSE-004',20),e('PZ-HOUSE-003',16),e('PZ-MAT-003',14),e('battery',10,1,2),e('PZ-ELEC-003',3,1,1,[65,95],'rare'),e('PZ-FOOD-008',10)]),
 t('garage.shelf',[1,4],.3,'ambient',[cat('tool',40,['PZ-TOOL-002','PZ-TOOL-003','PZ-TOOL-004','PZ-TOOL-007']),e('PZ-MAT-005',18),e('PZ-MAT-004',15,1,4),e('PZ-MAT-002',12,1,3),e('PZ-CLOTH-003',8),e('PZ-HOUSE-007',3,1,1,[80,100],'uncommon')]),
 t('retail.bakery.shelf',[1,3],.43,'ambient',[e('PZ-FOOD-007',22),e('PZ-FOOD-006',18,1,3),e('PZ-FOOD-005',10,1,2),e('food',12,1,2),e('water',10,1,2),e('PZ-HOUSE-003',8),e('PZ-MAT-003',6)]),
 t('retail.bakery.till',[1,2],.6,'ambient',[e('PZ-HOUSE-004',25),e('PZ-MAT-005',12),e('battery',8),e('PZ-FOOD-008',15)]),
 t('retail.pharmacy.shelf',[1,4],.4,'ambient',[e('PZ-MED-002',23,1,4),e('PZ-MED-003',20,1,5),e('PZ-MED-007',18,1,3),e('PZ-HOUSE-001',8),e('PZ-MED-004',8),e('medicine',5,1,1,[90,100],'uncommon')]),
 t('retail.pharmacy.staff',[1,3],.32,'ambient',[e('PZ-MED-005',8,1,1,[80,100],'uncommon',['PZ-MED-002']),e('PZ-MED-004',20),e('PZ-MED-002',25,1,4),e('PZ-MED-007',17,1,2),e('medicine',9,1,2),e('PZ-MED-006',12)]),
 t('vehicle.glovebox',[1,2],.55,'vehicle',[e('PZ-HOUSE-004',20),e('PZ-MAT-003',14),e('battery',8),e('PZ-FOOD-008',10)]),
 t('vehicle.trunk',[1,3],.4,'vehicle',[e('PZ-MAT-003',20,1,3),e('PZ-TOOL-004',12),e('water',15,1,2),e('PZ-MED-005',8,1,1,[75,100],'uncommon',['PZ-MED-002']),e('PZ-MAT-005',10),e('flashlight',6,1,1,[60,95],'uncommon',['battery'])]),
 t('vehicle.cargo',[1,4],.45,'vehicle',[e('PZ-MAT-005',18),e('PZ-MAT-003',16,1,3),e('PZ-MAT-001',12,1,2),e('PZ-TOOL-002',10),e('PZ-FOOD-004',8,1,2),e('water',10),e('PZ-DRINK-004',6),e('PZ-CLOTH-003',10)])
].map(x=>[x.id,{...x,entries:[...x.entries,...(additions[x.id]??[])]}])));
export const SCARCITY=deepFreeze({scarce:{emptyBonus:.18,rollFactor:.65,rareFactor:.55},normal:{emptyBonus:0,rollFactor:1,rareFactor:1},abundant:{emptyBonus:-.18,rollFactor:1.4,rareFactor:1.3}});
export const STARTER_FIXTURE='fixture:L1_kitchen:base0';

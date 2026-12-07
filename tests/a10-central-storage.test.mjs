import test from 'node:test';import assert from 'node:assert/strict';
import {a10RetailStorage,a10UpperStorage} from 'pz/world-bindings.mjs';
import {buildShell} from 'pz/a10-core.mjs';
import {buildBakery} from 'pz/a15-bakery-core.mjs';
import {buildPharmacy} from 'pz/a16-pharmacy-core.mjs';
test('A10 relocated stock retains exact historic fixture IDs and loot origins',()=>{
 const b=a10RetailStorage('bakery',buildBakery()),p=a10RetailStorage('pharmacy',buildPharmacy());
 assert.equal(b.length,9);assert.equal(p.length,26);
 assert.deepEqual(b.map(f=>+f.id.split(':')[1]),[190,202,214,249,253,257,271,276,278]);
 assert.deepEqual(p.map(f=>+f.id.split(':')[1]),[77,90,104,119,208,222,233,250,300,304,325,329,353,358,380,385,412,415,461,475,488,500,520,535,551,565]);
 assert.equal(b[0].objectKey,'VIS_A15_shelf:4850:380:8250');assert.equal(p[0].objectKey,'VIS_A16_gondola_shelf:-9350:310:-4760');
 assert.ok(b.every(f=>f.local[0]<-3.3));assert.ok(p.every(f=>f.local[0]>1.35));assert.equal(new Set([...b,...p].map(f=>f.id)).size,35);
 assert.deepEqual(a10RetailStorage('bakery',buildBakery()),b);assert.deepEqual(a10RetailStorage('pharmacy',buildPharmacy()),p);
});
test('upper storage is deterministic, finite and attached to actual authored furniture',()=>{const m=buildShell(),f=a10UpperStorage(m);assert.ok(f.length>=10);assert.equal(new Set(f.map(x=>x.id)).size,f.length);assert.equal(new Set(f.map(x=>x.lootKey)).size,f.length);assert.deepEqual(f,a10UpperStorage(buildShell()));assert.ok(f.every(x=>x.local.every(Number.isFinite)&&[7,10.2].some(y=>x.local[1]>y&&x.local[1]<y+2)));assert.ok(f.some(x=>x.label.startsWith('Dry Pantry'))&&f.some(x=>x.label.startsWith('Linen Store')));});

import {registry} from 'pz/item-catalogue.mjs';
import {InventoryEngine} from 'pz/inventory-engine.mjs';
import {createLootService} from 'pz/loot-engine.mjs';
test('A10 historical loot markers survive relocation and new upper storage does not regenerate after depletion and restore',()=>{
 const oldRows=[...a10RetailStorage('bakery',buildBakery()),...a10RetailStorage('pharmacy',buildPharmacy())].map(f=>({...f,id:'fixture:'+f.id,lootTable:f.id.startsWith('bakery:')?'retail.bakery.shelf':'retail.pharmacy.shelf',lootKey:'Hillview:A10:L0:'+(f.id.startsWith('bakery:')?'Bakery:':'Pharmacy:')+f.objectKey,point:()=>f.local}));
 const upper=a10UpperStorage(buildShell()).map(f=>({...f,id:'fixture:'+f.id,point:()=>f.local}));
 const engine=new InventoryEngine(registry),oldService=createLootService(registry,oldRows),newService=createLootService(registry,[...oldRows,...upper]);
 const check=r=>assert.equal(r.ok,true,r.reason);
 for(const rows of [oldRows,upper]){
  const f=rows.find(x=>newService.plan(x.id).items.length>0);assert.ok(f);
  check((rows===oldRows?oldService:newService).initialize(engine,f.id));check(engine.setAccess(f.id,'accessible'));
  const item=engine.container(f.id).items[0];assert.ok(item);
  check(engine.transferItem(item.instanceId,1,{kind:'player'}));
  check(engine.setAccess(f.id,'closed'));
  const before=engine.snapshot(),inv=engine.inventorySnapshot(),restored=InventoryEngine.restore(registry,before,inv);
  const again=newService.initialize(restored,f.id);assert.equal(again.ok,true);assert.equal(again.alreadyGenerated,true);assert.equal(again.transferred,0);
  assert.deepEqual(restored.snapshot(),before);assert.deepEqual(restored.inventorySnapshot(),inv);
 }
});

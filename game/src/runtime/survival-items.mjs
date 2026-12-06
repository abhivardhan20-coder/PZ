import {registry,ITEMS} from 'pz/item-catalogue.mjs';
import {ItemStore,playerLocation,worldLocation} from 'pz/item-instance.mjs';
import {InventoryEngine,containerLocation} from 'pz/inventory-engine.mjs';
import {Hotbar} from 'pz/item-actions.mjs';
import {safeInt} from 'pz/item-registry.mjs';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const alias=i=>registry.require(i.definitionId).legacy?.alias;
const validPos=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0]-50)<=125&&Math.abs(p[2]+50)<=125&&Math.abs(p[1])<=100;
const legacyDrop=d=>d&&/^drop-[1-9][0-9]{0,8}$/.test(d.id)&&Object.hasOwn(ITEMS,d.item)&&validPos(d.pos)&&safeInt(d.count,1,ITEMS[d.item].cap);
function validateSpawns(spawns){const map=new Map();for(const v of spawns){if(!v||typeof v.id!=='string'||v.id.startsWith('drop-')||map.has(v.id)||!Object.hasOwn(ITEMS,v.item)||!safeInt(v.count,1,ITEMS[v.item].cap)||!validPos(v.pos))throw new Error('Invalid baseline loot');map.set(v.id,v);}return map;}
function project(store,origin){return store.list('world').flatMap(i=>{const l=store.location(i.instanceId),k=alias(i);return l.origin===origin?[{id:l.id,instanceId:i.instanceId,item:k??i.definitionId,count:i.quantity,pos:[...l.pos],placement:l.placement}]:[];});}
export function bindSurvivalItems(s,engine,spawns,hotbarState){
 const hotbar=new Hotbar(engine,registry,hotbarState);
 engine.bindFoodTime(()=>s.nutrition.activeMinutes);
 const spawnMap=validateSpawns(spawns);let inventoryCache,worldCache;
 const equipped=slot=>engine.get(engine.equipment()[slot]);
 const getOwned=key=>engine.first(key)?.instanceId??null;
 const countView=()=>inventoryCache??=Object.freeze(Object.fromEntries(Object.keys(ITEMS).flatMap(k=>{const n=engine.count(k);return n?[[k,n]]:[];})));
 const allWorld=()=>worldCache??=Object.freeze([...project(engine,'spawn'),...project(engine,'drop')]);
 let previousLight=null;const clear=()=>{const current=equipped('held')?.definitionId===registry.require('flashlight').id?equipped('held')?.instanceId:null;if(!current||previousLight!==current)s.light=false;previousLight=current;};
 engine.on('inventory.changed',event=>{if(!event.countsUnchanged)inventoryCache=undefined;if(!event.worldUnchanged)worldCache=undefined;clear();});
 const action=r=>{if(!r.ok)throw new Error(r.reason);};
 Object.defineProperties(s,{
   hotbar:{value:hotbar,enumerable:false},hotbarState:{enumerable:true,get:()=>hotbar.snapshot()},itemStore:{value:engine,enumerable:false},inventoryEngine:{value:engine,enumerable:false},
   itemState:{enumerable:true,get:()=>engine.snapshot()},inventoryState:{enumerable:true,get:()=>engine.inventorySnapshot()},
   itemEquipment:{enumerable:true,get:()=>({held:engine.equipment().held??null,back:engine.equipment().back??null})},
   inventory:{enumerable:true,get:countView},
   held:{enumerable:true,get:()=>equipped('held')?alias(equipped('held'))??'':'',set:v=>{if(v==='')action(engine.unequipItem('held'));else action(engine.equipItem(getOwned(v),'held'));}},
   backpack:{enumerable:true,get:()=>!!equipped('back')&&!!registry.require(equipped('back').definitionId).components.container,set:v=>action(v?engine.equipItem(getOwned('backpack'),'back'):engine.unequipItem('back'))},
   charge:{enumerable:true,get:()=>((s.held==='flashlight'?equipped('held'):null)??engine.first('flashlight'))?.state.power.charge??100,set:v=>{const i=(s.held==='flashlight'?equipped('held'):null)??engine.first('flashlight');if(!i||!Number.isFinite(v))throw new Error('Invalid flashlight charge');action(engine.updateCharge(i.instanceId,clamp(v,0,100)));}},
   claimed:{enumerable:true,get:()=>[...spawnMap.keys()].filter(id=>!engine.world(id))},
   dropped:{enumerable:true,get:()=>allWorld().filter(i=>i.id.startsWith('drop-'))},
   worldLoot:{enumerable:false,get:allWorld},
 });
 clear();Object.defineProperty(s,'clearRemovedGear',{value:clear});return s;
}
export function newSurvivalItems(s,spawns=[]){const store=new ItemStore(registry);for(const v of validateSpawns(spawns).values())store.create(v.item,v.count,worldLocation('spawn',v.id,v.pos));return bindSurvivalItems(s,new InventoryEngine(registry,{store}),spawns);}
export function restoreItems(s,value,spawns=[]){const map=validateSpawns(spawns);let store,gear,engine;
 if(Object.hasOwn(value,'itemState')){
   store=ItemStore.restore(registry,value.itemState);gear=value.itemEquipment;
   if(!gear||!Object.hasOwn(gear,'held')||!Object.hasOwn(gear,'back'))throw new Error('Missing item equipment');
   for(const i of store.list('world')){const k=alias(i),l=store.location(i.instanceId);if(!validPos(l.pos))throw new Error('Invalid world item position');if(l.origin==='spawn'){const v=map.get(l.id);if(!v||v.item!==k||i.quantity>v.count||l.pos.some((n,j)=>n!==v.pos[j]))throw new Error('Invalid baseline spawn state');}else if(!/^drop-[1-9][0-9]{0,8}$/.test(l.id))throw new Error('Invalid dropped item');}
   engine=value.inventoryState?InventoryEngine.restore(registry,value.itemState,value.inventoryState):new InventoryEngine(registry,{store,equipment:gear,allowOverflow:true});
 }else{
   if(!value.inventory||typeof value.inventory!=='object'||Array.isArray(value.inventory)||!Array.isArray(value.claimed)||!Array.isArray(value.dropped))throw new Error('Invalid legacy inventory');
   store=new ItemStore(registry);for(const [k,n] of Object.entries(value.inventory)){if(!Object.hasOwn(ITEMS,k)||!safeInt(n,1,ITEMS[k].cap))throw new Error('Invalid inventory');store.create(k,n,playerLocation());}
   const seen=new Set();for(const d of value.dropped){if(!legacyDrop(d)||seen.has(d.id)||value.claimed.includes(d.id))throw new Error('Invalid dropped item');seen.add(d.id);store.create(d.item,d.count,worldLocation('drop',d.id,d.pos));}
   for(const v of map.values())if(!value.claimed.includes(v.id))store.create(v.item,v.count,worldLocation('spawn',v.id,v.pos));
   const light=store.first('flashlight')??store.list('world').find(i=>alias(i)==='flashlight'&&store.location(i.instanceId).origin==='drop');
   if(light&&Number.isFinite(value.charge))store.update(light.instanceId,{state:{...light.state,power:{charge:clamp(value.charge,0,100)}}});
   gear={held:['crowbar','flashlight'].includes(value.held)?store.first(value.held)?.instanceId??null:null,back:value.backpack?store.first('backpack')?.instanceId??null:null};engine=new InventoryEngine(registry,{store,equipment:gear,allowOverflow:true});
 }
 bindSurvivalItems(s,engine,spawns,value.hotbarState);s.light=!!value.light&&s.held==='flashlight'&&s.charge>0;s.nextDrop=Math.max(1,safeInt(value.nextDrop,1)?value.nextDrop:1,...engine.list('world').filter(i=>engine.location(i.instanceId).origin==='drop').map(i=>1+Number(engine.location(i.instanceId).id.slice(5))));return s;
}
export function pickupSurvivalItem(s,item){const i=s.itemStore.world(item.id);if(!i||(alias(i)??i.definitionId)!==item.item)return 0;const r=s.itemStore.pickupItem(i.instanceId,i.quantity,{partial:true});return r.ok?r.transferred:0;}
export function consumeSurvivalItem(s,key){const i=s.itemStore.first(key);if(!i)return false;return s.itemStore.consumeQuantity(i.instanceId,1).ok;}
export function dropSurvivalItem(s,key,pos,placement){const i=s.itemStore.first(key);if(!i||!validPos(pos)||!safeInt(s.nextDrop,1,999999999))return false;const id='drop-'+s.nextDrop,r=s.itemStore.dropItem(i.instanceId,1,worldLocation('drop',id,pos,placement));if(!r.ok)return false;s.nextDrop++;return true;}
export {containerLocation};

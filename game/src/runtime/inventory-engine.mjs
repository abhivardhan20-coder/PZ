import {PROCESSING_STATION, PROCESSING_BLOCKER, planResourceProcessing, processingReceipt, validateFixtureReceipts} from 'pz/resource-processing.mjs';
import {inBounds} from 'pz/world-items.mjs';
import {HARVEST_IDS,validHarvestOrigin} from 'pz/vegetation-harvest.mjs';
import {planPreparation} from 'pz/food-preparation.mjs';
import {transitionExposure,EXPOSURE} from 'pz/freshness.mjs';
import {isVessel,isReusable,availableOut,availableIn,planPour,withLiquid} from 'pz/liquids.mjs';
import {contentsMassG,portionPlan} from 'pz/nutrition-schema.mjs';
import {reloadPlan,RANGED_CHARGE_MASS,attachmentSlot} from 'pz/ranged-catalogue.mjs';
import {repairPlan,maintenancePlan,wearPatch} from 'pz/weapon-condition.mjs';
import {ItemStore,playerLocation,worldLocation} from 'pz/item-instance.mjs';
import {clone,deepFreeze,plain,safeInt,token,canonical} from 'pz/item-registry.mjs';
export const containerLocation=id=>({kind:'container',id});
export const CAPACITIES=deepFreeze({player:[6000,8000],pocket:[1000,1000],pouch:[2000,3000],shoulderBag:[5000,12000],backpack:[8000,20000],hikingPack:[15000,40000],expeditionPack:[22000,60000],drawer:[5000,12000],cupboard:[25000,65000],refrigerator:[50000,180000],freezer:[50000,180000],medicalCabinet:[12000,35000],crate:[35000,80000],shelf:[25000,65000],glovebox:[3000,7000],trunk:[100000,300000],suvCargo:[180000,500000],carry:[45000,100000],mount:[1000,1000],overflow:[Number.MAX_SAFE_INTEGER,Number.MAX_SAFE_INTEGER]});
const bagType={'PZ-BAG-001':'backpack','PZ-BAG-002':'pouch','PZ-BAG-003':'hikingPack','PZ-BAG-004':'crate','PZ-BAG-005':'shoulderBag','PZ-BAG-006':'expeditionPack','PZ-MED-005':'pouch'};
const validImpactId=id=>typeof id==='string'&&id.length>0&&id.length<=128;
const fail=m=>{throw new Error(m)};
const requireOK=r=>{if(!r.ok)fail(r.reason);return r};
const defaults=(id,type,extra={})=>{const cap=CAPACITIES[type];if(!cap)fail('Unknown container type');return {containerId:id,type,ownerItemId:null,maxMassG:cap[0],maxVolumeMl:cap[1],accessState:'accessible',acceptedTags:[],rejectedTags:[],revision:0,...extra}};
const rootId=l=>!l?null:l.kind==='player'?'player:main':l.kind==='container'?l.id:null;
export const EQUIPMENT_SLOTS=Object.freeze(['primaryHand','secondaryHand','back','leftHip','rightHip','head','face','torsoInner','torsoOuter','hands','legs','feet']);
const slotName=s=>s==='held'?'primaryHand':s;
const normalizeGear=g=>{const out={...g};if(Object.hasOwn(out,'held')){if(Object.hasOwn(out,'primaryHand')&&out.primaryHand!==out.held)fail('Conflicting legacy hand');out.primaryHand=out.held;delete out.held;}return out;};
export class InventoryEngine{
 #processingFixture=null;
 #lineageDetached=false;
 #foodClock=()=>0; #storagePolicy=()=> 'ambient';
 #medicalRetention=()=>false;
 #r; #s; #c; #gear; #listeners=new Map(); #load; #depth; #busy=false; #reservation=null; #authorized=false; #usageCache=new Map(); #playerRoots=[]; #gearProjection=null; #gearSource=null;
 constructor(registry,{store=new ItemStore(registry),containers=[],equipment={},maxDepth=4,comfortableMassG=15000,allowOverflow=false}={}){
  this.#r=registry;this.#s=ItemStore.restore(registry,store.snapshot());this.#depth=maxDepth;this.#load=comfortableMassG;
  if(!safeInt(maxDepth,1,16)||!safeInt(comfortableMassG,1,1000000))fail('Invalid carrying settings');
  this.#c=new Map();for(const c of [defaults('player:main','player'),defaults('player:carry','carry'),defaults('player:overflow','overflow'),defaults('player:pocket:left','pocket'),defaults('player:pocket:right','pocket'),...containers]){if(this.#c.has(c.containerId)&&!['player:main','player:carry','player:overflow','player:pocket:left','player:pocket:right'].includes(c.containerId))fail('Duplicate container');this.#validateContainer(c);this.#c.set(c.containerId,clone(c));}
  this.#playerRoots=[...this.#c.keys()].filter(id=>id.startsWith('player:'));this.#gear=normalizeGear(equipment);this.#ensureBags(this.#s,this.#c);if(allowOverflow){this.#migrateOverflow();this.#usageCache.clear();}this.#validate(this.#s,this.#c,this.#gear);
 }
 #validateContainer(c){if(c.loot!==undefined&&(!plain(c.loot)||c.loot.schema!==1||!token(c.loot.key)||!token(c.loot.table)||!safeInt(c.loot.seed,0,0xffffffff)||!['scarce','normal','abundant'].includes(c.loot.scarcity)||!['generated','legacy'].includes(c.loot.source)||c.ownerItemId||!c.containerId.startsWith('fixture:')))fail('Invalid loot marker');if(!plain(c)||!token(c.containerId)||!Object.hasOwn(CAPACITIES,c.type)||!(c.ownerItemId===null||token(c.ownerItemId))||!safeInt(c.maxMassG)||!safeInt(c.maxVolumeMl)||!safeInt(c.revision)||!['accessible','closed','locked','inaccessible','damaged','destroyed'].includes(c.accessState)||![c.acceptedTags,c.rejectedTags].every(x=>Array.isArray(x)&&x.every(token)))fail('Invalid container');}
 #ensureBags(s,c){for(const i of s.list()){const d=this.#r.require(i.definitionId);if(d.components.container){if(i.quantity!==1)fail('Container items must be individual');const id='bag:'+i.instanceId;if(!c.has(id))c.set(id,defaults(id,bagType[d.id]??'pouch',{ownerItemId:i.instanceId}));}}}
 #migrateOverflow(){const s=this.#s,c=this.#c;const bag=this.#gear.back;if(bag&&c.has('bag:'+bag)&&s.location(bag)?.kind==='player')s.transfer(bag,1,containerLocation('player:carry'));for(const i of s.list('player')){if(this.#r.require(i.definitionId).components.container&&!s.list('container').some(x=>rootId(s.location(x.instanceId))==='player:carry'))s.transfer(i.instanceId,1,containerLocation('player:carry'));}for(const i of s.list('player')){if(this.#usage(s,c,'player:main').massG<=c.get('player:main').maxMassG&&this.#usage(s,c,'player:main').volumeMl<=c.get('player:main').maxVolumeMl)break;s.transfer(i.instanceId,i.quantity,containerLocation('player:overflow'));this.#usageCache.clear();}}
 bindFoodTime(clock,storagePolicy=()=> 'ambient'){
  if(typeof clock!=='function'||typeof storagePolicy!=='function')fail('Invalid food clock');
  this.#foodClock=clock;this.#storagePolicy=storagePolicy;
 }
 foodMinute(){return this.#foodClock();}
 protectStorySupplies(isActive){this.#medicalRetention=isActive;}
 #medicalCount(store,containers){
  return store.list().reduce((count,item)=>{
   const id=item.instanceId;
   return item.definitionId==='PZ-MED-001'&&this.#isCarried(store,containers,id)&&
    this.#accessible(store,containers,rootId(store.location(id)))?count+item.quantity:count;
  },0);
 }
 #storage(id,store=this.#s,containers=this.#c){
  let depth=0;
  while(id){
   if(depth++>this.#depth+1)fail('Invalid storage ownership');
   const mode=this.#storagePolicy(id);
   if(mode!=='ambient'&&Object.hasOwn(EXPOSURE,mode))return mode;
   const owner=containers.get(id)?.ownerItemId;
   id=owner?rootId(store.location(owner)):null;
  }
  return 'ambient';
 }
 #rebaseFood(store,containers,id,destination){
  const storage=this.#storage(rootId(destination),store,containers),minute=this.foodMinute();
  const rebase=(item,depth)=>{
   if(depth>this.#depth)fail('Invalid storage ownership');
   const p=item.state.perishable;
   if(p&&p.storage!==storage)store.update(item.instanceId,{state:{...item.state,perishable:transitionExposure(p,minute,storage)}});
   const interior='bag:'+item.instanceId;
   if(containers.has(interior))for(const member of this.#members(store,interior))rebase(member,depth+1);
  };
  rebase(store.get(id),0);
 }
 #members(s,id){return s.members(id);}
 #mass(i){const d=this.#r.require(i.definitionId);const mass=i.quantity*(contentsMassG(i,d)+(i.state.ranged?.loaded??0)*RANGED_CHARGE_MASS);if(!safeInt(mass))fail('Invalid item mass');return mass;}
 #usage(s,c,id,path=[]){if(path.includes(id)||path.length>=this.#depth+2)fail('Circular or excessively nested storage');const live=s===this.#s&&c===this.#c;if(live&&this.#usageCache.has(id))return this.#usageCache.get(id);let massG=0,volumeMl=0;for(const i of this.#members(s,id)){const d=this.#r.require(i.definitionId);massG+=this.#mass(i);volumeMl+=d.volumeMl*i.quantity;if(c.has('bag:'+i.instanceId)){const child=this.#usage(s,c,'bag:'+i.instanceId,[...path,id]);massG+=child.massG;if(c.get('bag:'+i.instanceId).type==='mount')volumeMl+=child.volumeMl;}}if(!safeInt(massG)||!safeInt(volumeMl))fail('Invalid aggregate mass or volume');const result={massG,volumeMl};if(live)this.#usageCache.set(id,result);return result;}
 #isCarried(s,c,id){let l=s.location(id),seen=new Set();while(l){const k=rootId(l);if(!k)return false;if(k.startsWith('player:'))return true;if(seen.has(k))return false;seen.add(k);const owner=c.get(k)?.ownerItemId;if(!owner)return false;l=s.location(owner);}return false;}
 #accessible(s,c,id){let seen=new Set();while(id){if(seen.has(id))return false;seen.add(id);const x=c.get(id);if(!x||!['accessible','damaged'].includes(x.accessState))return false;if(!x.ownerItemId)return true;const l=s.location(x.ownerItemId);if(!l)return false;id=rootId(l);}return true;}
 #stats(s,c,g){let actualMassG=0;for(const id of (c===this.#c?this.#playerRoots:[...c.keys()].filter(k=>k.startsWith('player:'))))actualMassG+=this.#usage(s,c,id).massG;const bag=g.back;const discount=bag&&c.has('bag:'+bag)?Math.round(this.#usage(s,c,'bag:'+bag).massG*.25):0;return this.#loadStats(actualMassG,discount);}
 #loadStats(actualMassG,discount){const effectiveMassG=actualMassG-discount,ratio=effectiveMassG/this.#load;return {actualMassG,effectiveMassG,comfortableMassG:this.#load,ratio,stage:ratio<=.5?'Light':ratio<=.8?'Normal':ratio<=1?'Heavy':ratio<=1.2?'Overloaded':ratio<=1.5?'Severely overloaded':'Pickup blocked',movementModifier:ratio<=.8?1:Math.max(.5,1-(ratio-.8)*.4)};}
 #validate(s,c,g){for(const x of c.values()){this.#validateContainer(x);if(x.containerId.startsWith('player:')&&(x.ownerItemId!==null||!['player','carry','overflow','pocket'].includes(x.type)))fail('Invalid player container');if(x.ownerItemId){const i=s.get(x.ownerItemId);if(!i||x.containerId!=='bag:'+i.instanceId)fail('Invalid container owner');const d=this.#r.require(i.definitionId);if(x.type==='mount'){if(!d.components.ranged||x.accessState!=='inaccessible'||x.maxMassG!==CAPACITIES.mount[0]||x.maxVolumeMl!==CAPACITIES.mount[1]||x.acceptedTags.length||x.rejectedTags.length)fail('Invalid mount owner or metadata');const slots=new Set();for(const m of this.#members(s,x.containerId)){const slot=attachmentSlot(this.#r,m);if(!slot||!d.components.ranged.attachments.includes(slot)||slots.has(slot)||m.quantity!==1)fail('Invalid mounted module');slots.add(slot);}}else if(!d.components.container)fail('Invalid container owner');}else if(x.type==='mount'||x.containerId.startsWith('player:')&&!['player','carry','overflow','pocket'].includes(x.type))fail('Invalid container owner');const u=this.#usage(s,c,x.containerId);if(u.massG>x.maxMassG||u.volumeMl>x.maxVolumeMl)fail('Container capacity exceeded: '+x.containerId);const members=this.#members(s,x.containerId);if(x.type==='carry'&&(members.length>1||members.some(i=>!this.#r.require(i.definitionId).components.container||bagType[i.definitionId]==='crate')))fail('Carry slot accepts one bag');for(const i of members){const d=this.#r.require(i.definitionId),tags=[d.category,...d.tags];if(x.acceptedTags.length&&!x.acceptedTags.some(t=>tags.includes(t))||x.rejectedTags.some(t=>tags.includes(t)))fail('Container rejects item');}}
 for(const i of s.list()){let k=rootId(s.location(i.instanceId)),n=0,seen=new Set();while(k){if(seen.has(k)||!c.has(k))fail('Invalid or circular ownership');seen.add(k);const owner=c.get(k).ownerItemId;if(!owner)break;if(++n>this.#depth)fail('Nesting depth exceeded');k=rootId(s.location(owner));}}
 const seen=new Set();for(const [slot,id] of Object.entries(g)){if(!EQUIPMENT_SLOTS.includes(slot))fail('Unknown equipment slot');if(id===null)continue;const i=s.get(id),d=i&&this.#r.require(i.definitionId);if(!i||i.quantity!==1||!this.#isCarried(s,c,id)||!this.#accessible(s,c,rootId(s.location(id)))||!d.equipSlots.includes(slot)||seen.has(id))fail('Invalid equipment reference');seen.add(id);if(d.equipmentHands===2&&['primaryHand','secondaryHand'].includes(slot)&&g[slot==='primaryHand'?'secondaryHand':'primaryHand'])fail('Two-handed slot conflict');} }

 #run(fn,{commit}={}){if(this.#reservation&&!this.#authorized)return {ok:false,reason:'Item action in progress',transferred:0};if(this.#busy)return {ok:false,reason:'Transaction in progress',transferred:0};this.#busy=true;try{const s=this.#lineageDetached?ItemStore.restoreLineageFixture(this.#r,this.#s.snapshot()):ItemStore.restore(this.#r,this.#s.snapshot()),c=new Map([...this.#c].map(([k,v])=>[k,clone(v)])),g={...this.#gear};const result=fn(s,c,g)??{};this.#ensureBags(s,c);for(const [slot,id] of Object.entries(g))if(id&&(!this.#isCarried(s,c,id)||!this.#accessible(s,c,rootId(s.location(id)))))g[slot]=null;this.#validate(s,c,g);const before=this.#stats(this.#s,this.#c,this.#gear),after=this.#stats(s,c,g);if(after.ratio>1.5&&after.actualMassG>before.actualMassG)fail('Carrying limit exceeded');for(const [id,x] of c){const old=this.#c.get(id);if(old&&(canonical(this.#members(s,id))!==canonical(this.#members(this.#s,id))||canonical(this.#usage(s,c,id))!==canonical(this.#usage(this.#s,this.#c,id))||old.accessState!==x.accessState))x.revision=old.revision+1;}
 if(this.#medicalRetention()&&this.#medicalCount(this.#s,this.#c)>0&&this.#medicalCount(s,c)===0)
  fail('Keep the last medical pack for the apartment');
 const oldGear=canonical(this.#gear);
 if(commit){const effect=requireOK(commit(result));result.effect=effect;}
 this.#s=s;this.#c=c;this.#gear=g;this.#usageCache.clear();const events=['inventory.changed','container.changed',...(result.events??[])];if(canonical(before)!==canonical(after))events.push('encumbrance.changed');if(oldGear!==canonical(g))events.push('equipment.changed');for(const e of new Set(events))for(const cb of this.#listeners.get(e)??[])try{cb(deepFreeze(clone({event:e,...result,encumbrance:after})));}catch(err){console.error('Inventory listener failed',err);}return {ok:true,transferred:0,...result};}catch(e){return {ok:false,reason:e.message,transferred:0};}finally{this.#busy=false;}}
 // P12: local commits for strictly bounded mutations. No ownership graph changes.
 #local(fn){if(this.#reservation&&!this.#authorized)return {ok:false,reason:'Item action in progress',transferred:0};if(this.#busy)return {ok:false,reason:'Transaction in progress',transferred:0};this.#busy=true;try{return fn();}catch(e){return {ok:false,reason:e.message,transferred:0};}finally{this.#busy=false;}}
 #publishLocal(result,before,after,gearChanged=false){const events=['inventory.changed','container.changed',...(result.events??[])];if(canonical(before)!==canonical(after))events.push('encumbrance.changed');if(gearChanged)events.push('equipment.changed');for(const e of new Set(events))for(const cb of this.#listeners.get(e)??[])try{cb(deepFreeze(clone({event:e,...result,encumbrance:after,worldUnchanged:true,countsUnchanged:true})));}catch(err){console.error('Inventory listener failed',err);}return {ok:true,transferred:0,...result};}
 #commitLocalPatches(entries,result,commit){
  const store=this.#s,containers=this.#c,changes=new Map(),direct=new Set();
  for(const {id,patch} of entries){
   const item=store.get(id),delta=this.#mass({...item,...patch})-this.#mass(item);
   let key=rootId(store.location(id));
   if(key)direct.add(key);
   while(key){
    changes.set(key,(changes.get(key)??0)+delta);
    const owner=containers.get(key).ownerItemId;
    key=owner?rootId(store.location(owner)):null;
   }
  }
  const updates=new Map();
  for(const [key,delta] of changes){
   const container=containers.get(key),usage=this.#usage(store,containers,key),massG=usage.massG+delta;
   if(!safeInt(massG)||massG>container.maxMassG)fail('Container capacity exceeded: '+key);
   updates.set(key,{massG,volumeMl:usage.volumeMl});
  }
  const before=this.#stats(store,containers,this.#gear);
  const actualMassG=before.actualMassG+this.#playerRoots.reduce((sum,key)=>sum+(changes.get(key)??0),0);
  const bag=this.#gear.back?'bag:'+this.#gear.back:null;
  const discount=bag&&containers.has(bag)?Math.round((updates.get(bag)??this.#usage(store,containers,bag)).massG*.25):0;
  const after=this.#loadStats(actualMassG,discount);
  if(after.ratio>1.5&&after.actualMassG>before.actualMassG)fail('Carrying limit exceeded');
  store.updateMany(entries,commit?()=>{result.effect=requireOK(commit(result));}:undefined);
  for(const [key,usage] of updates){if(direct.has(key)||changes.get(key)!==0)containers.get(key).revision++;this.#usageCache.set(key,usage);}
  return this.#publishLocal(result,before,after);
 }
 #localPatch(id,plan){
  return this.#local(()=>{
   const item=this.#s.get(id);
   if(!item)fail('Item unavailable');
   const {patch,result}=plan(item);
   return this.#commitLocalPatches([{id,patch}],result);
  });
 }
 #localGear(fn){return this.#local(()=>{const s=this.#s,c=this.#c,g={...this.#gear},before=this.#stats(s,c,this.#gear),result=fn(s,c,g)??{},after=this.#stats(s,c,g),changed=canonical(g)!==canonical(this.#gear);this.#gear=g;return this.#publishLocal(result,before,after,changed);});}
 on(event,cb){if(typeof cb!=='function')fail('Invalid listener');if(!this.#listeners.has(event))this.#listeners.set(event,new Set());this.#listeners.get(event).add(cb);return ()=>this.#listeners.get(event)?.delete(cb);}
 get(id){return this.#s.get(id)} location(id){return this.#s.location(id)} world(id){return this.#s.world(id)} list(kind){return this.#s.list(kind)}
 carried(){const result=[];const walk=id=>{for(const i of this.#members(this.#s,id)){result.push(i);if(this.#c.has('bag:'+i.instanceId)&&this.#c.get('bag:'+i.instanceId).type!=='mount')walk('bag:'+i.instanceId);}};for(const id of this.#playerRoots)walk(id);return result.sort((a,b)=>this.#s.order(a.instanceId,b.instanceId));}
 first(def,predicate=()=>true){const d=this.#r.require(def);return this.carried().find(i=>i.definitionId===d.id&&this.#accessible(this.#s,this.#c,rootId(this.#s.location(i.instanceId)))&&predicate(i))} count(def){const d=this.#r.require(def);return this.carried().filter(i=>i.definitionId===d.id).reduce((n,i)=>n+i.quantity,0)}
 equipment(){if(this.#gearSource!==this.#gear){this.#gearSource=this.#gear;this.#gearProjection=deepFreeze({...this.#gear,held:this.#gear.primaryHand??null});}return this.#gearProjection;}
 accessible(id){return !!this.get(id)&&this.#accessible(this.#s,this.#c,rootId(this.#s.location(id)));}
 canUse(id){return this.#isCarried(this.#s,this.#c,id)&&this.accessible(id);}
 canStoreCarried(destination){
  if(!destination||!['player','container'].includes(destination.kind))return false;
  const id=rootId(destination);
  return typeof id==='string'&&id!=='player:overflow'&&this.#accessible(this.#s,this.#c,id)&&
    (id.startsWith('player:')||this.canUse(this.#c.get(id)?.ownerItemId));
 }
 reserve(ids){if(this.#reservation||!Array.isArray(ids)||ids.some(id=>!this.canUse(id)))return null;const token=Symbol('action');this.#reservation={token,ids:[...new Set(ids)],impacts:new Set()};return token;}
 release(token){if(this.#reservation?.token!==token)return false;this.#reservation=null;return true;}
 commitReserved(token,fn){if(this.#reservation?.token!==token||this.#authorized)return {ok:false,reason:'Invalid action reservation'};this.#authorized=true;try{return fn();}finally{this.#authorized=false;this.release(token);}}
 applyWeaponImpact(token,id,actionId,context={}){const r=this.#reservation;if(!r||r.token!==token||!r.ids.includes(id)||this.#authorized||!validImpactId(actionId)||r.impacts.has(actionId))return {ok:false,reason:'Invalid or repeated impact'};this.#authorized=true;try{const result=this.#localPatch(id,i=>{const patch=wearPatch(i,this.#r.require(i.definitionId),{...context,impact:true,exposureSeconds:0});return {patch,result:{instanceId:id,condition:patch.condition,wear:patch.state.weapon.wear,broken:patch.condition===0}};});if(result.ok)r.impacts.add(actionId);return result;}finally{this.#authorized=false;}}
 exposeWeapon(id,rain,seconds,skill=1){if(!this.canUse(id))return {ok:false,reason:'Weapon unavailable'};return this.#localPatch(id,i=>{const patch=wearPatch(i,this.#r.require(i.definitionId),{rain,skill,exposureSeconds:seconds,impact:false});return {patch,result:{instanceId:id,condition:patch.condition,broken:patch.condition===0}};});}
 encumbrance(){return deepFreeze(this.#stats(this.#s,this.#c,this.#gear))}
 container(id){const c=this.#c.get(id);return c?deepFreeze({...clone(c),...this.#usage(this.#s,this.#c,id),items:this.#members(this.#s,id)}):undefined;}
 containers(){return [...this.#c.keys()].map(id=>this.container(id));}
 personalContainers(){return [...this.#playerRoots,...this.carried().filter(i=>this.#c.has('bag:'+i.instanceId)&&this.#c.get('bag:'+i.instanceId).type!=='mount').map(i=>'bag:'+i.instanceId)].map(id=>this.container(id));}
 registerContainer(id,type,opts={}){return this.#run((s,c)=>{if(c.has(id)||id.startsWith('player:')||opts.ownerItemId||type==='mount')fail('Reserved or duplicate container');c.set(id,defaults(id,type,opts));if(c.get(id).containerId!==id)fail('Invalid container ID');return {containerId:id};});}
 // Generation and marker commit together, including an empty roll. Existing legacy storage is never refilled.
 initializeFixtureLoot(id,type,caps,marker,items){return this.#run((s,c)=>{if(!id.startsWith('fixture:')||!Array.isArray(items)||items.length>64)fail('Invalid fixture loot request');let x=c.get(id);if(x?.loot)return {alreadyGenerated:true};if(x){if(marker.source!=='legacy'||items.length||x.type!==type)fail('Existing fixture cannot be repopulated');x.loot=clone(marker);x.revision++;return {alreadyGenerated:true};}if(marker.source!=='generated')fail('Missing fixture');x=defaults(id,type,{...caps,accessState:'closed',loot:clone(marker)});c.set(id,x);for(const entry of items)s.create(entry.definitionId,entry.quantity,containerLocation(id),entry.options);return {generated:true,transferred:items.reduce((n,i)=>n+i.quantity,0),events:items.length?['item.created']:[]};});}
 spillContainer(id,locations){return this.#run((s,c,g)=>{const x=c.get(id);if(!x||x.ownerItemId||id.startsWith('player:')||x.accessState==='destroyed')fail('Invalid spill source');const members=this.#members(s,id);if(!Array.isArray(locations)||locations.length!==members.length||locations.some(l=>l?.kind!=='world'))fail('Invalid spill placements');for(let j=0;j<members.length;j++){const id=s.transfer(members[j].instanceId,members[j].quantity,locations[j]);this.#rebaseFood(s,c,id,locations[j]);}x.accessState='destroyed';return {transferred:members.reduce((n,i)=>n+i.quantity,0),events:['item.transferred']};});}
 setAccess(id,accessState){return this.#run((s,c)=>{if(!c.has(id)||c.get(id).type==='mount')fail('Unknown or protected container');c.get(id).accessState=accessState;});}
 #move(s,c,g,id,n,dest){const i=s.get(id),src=i&&rootId(s.location(id));if(!i||!safeInt(n,1,i.quantity))fail('Invalid transfer quantity');if(src&&!this.#accessible(s,c,src))fail('Source inaccessible');if(rootId(dest)==='player:main')dest=playerLocation();const target=rootId(dest);if(target&&(!this.#accessible(s,c,target)||target==='player:overflow'))fail('Destination inaccessible');if(canonical(s.location(id))===canonical(dest))fail('Already in destination');const moved=s.transfer(id,n,dest);this.#rebaseFood(s,c,moved,dest);for(const [slot,gear] of Object.entries(g))if(gear===id&&!this.#isCarried(s,c,id))g[slot]=null;return moved;}
 // Ordinary non-container moves do not change the ownership graph. Preflight all affected
 // capacities, equipment and encumbrance before mutating; complex operations keep the staged validator.
 #fastTransfer(id,n,dest,requested=n){if(this.#reservation&&!this.#authorized)return {ok:false,reason:'Item action in progress',transferred:0};if(this.#busy)return {ok:false,reason:'Transaction in progress',transferred:0};this.#busy=true;try{
 const s=this.#s,c=this.#c,i=s.get(id),d=this.#r.require(i.definitionId),l=s.location(id),src=rootId(l);if(src&&!this.#accessible(s,c,src))fail('Source inaccessible');if(rootId(dest)==='player:main')dest=playerLocation();const target=rootId(dest);if(target&&(!this.#accessible(s,c,target)||target==='player:overflow'))fail('Destination inaccessible');if(canonical(l)===canonical(dest))fail('Already in destination');
 if(target){const x=c.get(target),tags=[d.category,...d.tags];if(x.type==='carry')fail('Carry slot accepts one bag');if(x.acceptedTags.length&&!x.acceptedTags.some(t=>tags.includes(t))||x.rejectedTags.some(t=>tags.includes(t)))fail('Container rejects item');}
 const changes=new Map(),direct=new Set([src,target].filter(Boolean));const mass=this.#mass({...i,quantity:n}),volume=d.volumeMl*n;
 const add=(k,sign)=>{let depth=0;while(k){if(++depth>this.#depth+1)fail('Invalid nesting');const delta=changes.get(k)??{massG:0,volumeMl:0};delta.massG+=sign*mass;if(depth===1)delta.volumeMl+=sign*volume;changes.set(k,delta);const owner=c.get(k)?.ownerItemId;k=owner?rootId(s.location(owner)):null;}};add(src,-1);add(target,1);
 const next=new Map();for(const [k,delta] of changes){const x=c.get(k),old=this.#usage(s,c,k),u={massG:old.massG+delta.massG,volumeMl:old.volumeMl+delta.volumeMl};if(!safeInt(u.massG)||!safeInt(u.volumeMl)||u.massG>x.maxMassG||u.volumeMl>x.maxVolumeMl)fail('Container capacity exceeded: '+k);next.set(k,u);}
 const before=this.#stats(s,c,this.#gear),g={...this.#gear};let actual=before.actualMassG;for(const k of this.#playerRoots)actual+=changes.get(k)?.massG??0;
 const targetCarried=target&&(target.startsWith('player:')||c.get(target)?.ownerItemId&&this.#isCarried(s,c,c.get(target).ownerItemId));if(!targetCarried)for(const slot of Object.keys(g))if(g[slot]===id)g[slot]=null;
 if(!targetCarried&&d.id==='PZ-MED-001'&&this.#medicalRetention()&&this.canUse(id)&&this.#medicalCount(s,c)<=n)
  fail('Keep the last medical pack for the apartment');
 const bag=g.back?'bag:'+g.back:null,discount=bag&&c.has(bag)?Math.round((next.get(bag)??this.#usage(s,c,bag)).massG*.25):0,after=this.#loadStats(actual,discount);if(after.ratio>1.5&&after.actualMassG>before.actualMassG)fail('Carrying limit exceeded');
 // ItemStore validates destination, quantity, unique world location and split IDs before writes.
 const moved=s.transfer(id,n,dest);for(const [k,u] of next){const delta=changes.get(k);if(direct.has(k)||delta.massG||delta.volumeMl)c.get(k).revision++;this.#usageCache.set(k,u);}
 const oldGear=canonical(this.#gear);this.#gear=g;const result={instanceId:moved,transferred:n,remaining:requested-n,events:['item.transferred']},events=['inventory.changed','container.changed','item.transferred'];if(canonical(before)!==canonical(after))events.push('encumbrance.changed');if(oldGear!==canonical(g))events.push('equipment.changed');for(const e of events)for(const cb of this.#listeners.get(e)??[])try{cb(deepFreeze(clone({event:e,...result,encumbrance:after})));}catch(err){console.error('Inventory listener failed',err);}return {ok:true,...result};
 }catch(e){return {ok:false,reason:e.message,transferred:0};}finally{this.#busy=false;}}
 transferItem(id,n,dest,{partial=false}={}){if(!safeInt(n,1)||n>(this.get(id)?.quantity??0))return {ok:false,reason:'Invalid transfer quantity',transferred:0};let result;for(let q=n;q>=1;q--){const i=this.get(id);result=!this.#r.require(i.definitionId).components.container&&!this.#c.has('bag:'+id)&&(!i.state.perishable||i.state.perishable.storage===this.#storage(rootId(dest)))?this.#fastTransfer(id,q,dest,n):this.#run((s,c,g)=>({instanceId:this.#move(s,c,g,id,q,dest),transferred:q,events:['item.transferred']}));if(result.ok)result.remaining=n-q;if(result.ok||!partial)break;}return result;}
 splitStack(id,n){return this.#run((s,c)=>{const i=s.get(id),l=s.location(id);if(!i||!safeInt(n,1,i.quantity-1)||l.kind==='world'||!this.#accessible(s,c,rootId(l)))fail('Invalid stack split');return {instanceId:s.transfer(id,n,l),transferred:n,events:['item.created']};});}
 mergeStacks(a,b){return this.#run((s,c)=>{const l=s.location(a);if(!l||!this.#accessible(s,c,rootId(l)))fail('Source inaccessible');const n=s.get(b)?.quantity??0;return {instanceId:s.merge(a,b),transferred:n,events:['item.removed']};});}
 transferAll(source,dest,{partial=false}={}){return this.#run((s,c,g)=>{const target=rootId(dest);if(source===target||!this.#accessible(s,c,source))fail('Invalid source');let transferred=0;const remainders=[];for(const i of this.#members(s,source)){let moved=0;for(let n=i.quantity;n>=1;n--){const trial=ItemStore.restore(this.#r,s.snapshot()),gg={...g};try{this.#move(trial,c,gg,i.instanceId,n,dest);this.#validate(trial,c,gg);const before=this.#stats(s,c,g),after=this.#stats(trial,c,gg);if(after.ratio>1.5&&after.actualMassG>before.actualMassG)fail('Carrying limit exceeded');this.#move(s,c,g,i.instanceId,n,dest);moved=n;break;}catch(e){if(!partial)throw e;}}transferred+=moved;if(moved<i.quantity)remainders.push({instanceId:i.instanceId,quantity:i.quantity-moved});}return {transferred,remainders,events:['item.transferred']};});}
 createItem(def,n,dest,opts={}){if(opts.harvestOrigin!==undefined)return {ok:false,reason:'Harvest provenance requires staged harvest'};return this.#run((s,c)=>{const target=rootId(dest);if(target&&(!this.#accessible(s,c,target)||target==='player:overflow'))fail('Destination inaccessible');const d=this.#r.require(def);
 if(!opts.state&&d.components.perishable){const state=this.#r.initialState(def);
   state.perishable={ageMinutes:0,sinceMinute:this.foodMinute(),storage:this.#storage(target)};
   opts={...opts,state,createdAtGameMinute:Math.floor(this.foodMinute())};
 }
 return {instanceId:s.create(def,n,dest,opts),transferred:n,events:['item.created']};});}
 pickupItem(id,n,{partial=false}={}){const i=this.get(id);if(!i||this.location(id).kind!=='world')return {ok:false,reason:'Not a world item',transferred:0};const d=this.#r.require(i.definitionId);if(d.components.container&&!this.container('player:carry').items.length){const r=this.transferItem(id,n,containerLocation('player:carry'),{partial});if(r.ok)return r;}const destinations=[playerLocation(),...Object.entries(this.#gear).filter(([slot,v])=>slot==='back'&&v&&this.#c.has('bag:'+v)).map(([,v])=>containerLocation('bag:'+v))];let r;for(const l of destinations){r=this.transferItem(id,n,l,{partial});if(r.ok)return r;}return r;}
 dropItem(id,n,location){if(location?.kind!=='world'||!this.#isCarried(this.#s,this.#c,id))return {ok:false,reason:'Invalid drop',transferred:0};return this.transferItem(id,n,location);}
 equipItem(id,slot,{swap=true}={}){slot=slotName(slot);return this.#localGear((s,c,g)=>{const i=s.get(id),d=i&&this.#r.require(i.definitionId);if(!EQUIPMENT_SLOTS.includes(slot)||!d?.equipSlots.includes(slot)||i.quantity!==1||!this.#isCarried(s,c,id)||!this.#accessible(s,c,rootId(s.location(id))))fail('Item or slot not compatible');const conflicts=new Set([slot]);if(['primaryHand','secondaryHand'].includes(slot)){const other=slot==='primaryHand'?'secondaryHand':'primaryHand';if(d.equipmentHands===2||(g[other]&&this.#r.require(s.get(g[other]).definitionId).equipmentHands===2))conflicts.add(other);}for(const k of conflicts)if(g[k]&&g[k]!==id&&!swap)fail('Equipment slot occupied');for(const k of Object.keys(g))if(g[k]===id||conflicts.has(k))g[k]=null;g[slot]=id;return {instanceId:id,slot};});}
 unequipItem(slot){slot=slotName(slot);return this.#localGear((s,c,g)=>{if(!EQUIPMENT_SLOTS.includes(slot))fail('Unknown equipment slot');g[slot]=null;});}
 rechargeItem(id,batteryId){return this.#run((s,c)=>{const i=s.get(id),b=s.get(batteryId);if(!i?.state.power||!b?.state.battery||id===batteryId||!this.canUse(id)||!this.canUse(batteryId)||i.state.power.charge>=100||b.state.battery.charge<=0)fail('Cannot recharge');const charge=Math.min(100,i.state.power.charge+64*b.state.battery.charge/100);s.update(id,{state:{...i.state,power:{charge}}});s.consume(batteryId,1);return {instanceId:id,charge,transferred:1,events:['item.removed']};});}
 repairItem(id,materialId,gameMinute=0){return this.#run(s=>{const i=s.get(id),m=s.get(materialId),d=i&&this.#r.require(i.definitionId),plan=repairPlan(i,d);if(!plan.ok)fail(plan.reason);if(!safeInt(gameMinute)||m?.definitionId!=='PZ-MAT-005'||id===materialId||!this.canUse(id)||!this.canUse(materialId))fail('Repair material unavailable');const condition=plan.condition,w=i.state.weapon;const state=w?{...i.state,weapon:{...w,repairHistory:[...w.repairHistory,{minute:gameMinute,before:i.condition,after:condition}].slice(-256)}}:i.state;s.update(id,{condition,state});s.consume(materialId,1);return {instanceId:id,condition,transferred:1,events:['item.removed']};});}
 maintainWeapon(id,materialId,mode){return this.#run(s=>{const i=s.get(id),m=s.get(materialId),d=i&&this.#r.require(i.definitionId),plan=maintenancePlan(i,d,mode);if(!plan.ok)fail(plan.reason);if(id===materialId||m?.definitionId!==plan.material||!this.canUse(id)||!this.canUse(materialId))fail('Maintenance material unavailable');s.update(id,{state:{...i.state,weapon:{...i.state.weapon,contamination:plan.contamination}}});s.consume(materialId,1);return {instanceId:id,contamination:plan.contamination,transferred:1,events:['item.removed']};});}
 #isolate(store,id){
  let item=store.get(id);
  if(item.quantity>1){store.transfer(id,item.quantity-1,store.location(id));item=store.get(id);}
  return item;
 }
 #setLiquid(store,item,definition,amount,quality){
  if(amount===0&&!isReusable(definition)){store.consume(item.instanceId,1);return;}
  const exact=this.#isolate(store,item.instanceId);
  store.update(exact.instanceId,{state:withLiquid(exact,definition,amount,quality)});
 }
 #portionState(item,definition,plan){
  if(isVessel(definition))return withLiquid(item,definition,plan.amountMl,item.state.liquid.quality);
  const state={...item.state,consumable:{remaining:plan.remaining}};
  if(state.liquid)state.liquid={...state.liquid,amountMl:Math.round(state.liquid.amountMl*plan.remaining/item.state.consumable.remaining)};
  return state;
 }
 consumePortion(id,request=1,{commit}={}){
  const item=this.get(id);
  if(!item||!this.canUse(id))return {ok:false,reason:'Invalid portion'};
  const d=this.#r.require(item.definitionId),plan=portionPlan(item,d,request);
  if(!plan)return {ok:false,reason:'Invalid portion'};
  const retained=plan.remaining>0||isReusable(d);
  const result={...plan,instanceId:id,changed:true,events:[retained?'item.portion':'item.removed']};
  if(retained&&item.quantity===1){
   const patch={state:this.#portionState(item,d,plan)};
   return this.#local(()=>this.#commitLocalPatches([{id,patch}],result,commit));
  }
  return this.#run(store=>{
   if(retained){
    const exact=this.#isolate(store,id);
    store.update(id,{state:this.#portionState(exact,d,plan)});
   }else store.consume(id,1);
   return result;
  },{commit});
 }
 openVessel(id){
  return this.#run(store=>{
    const item=store.get(id),definition=item&&this.#r.require(item.definitionId);
    if(!this.canUse(id)||!isVessel(definition)||item.state.liquid.open||item.condition<=0)fail('No sealed vessel selected');
    const exact=this.#isolate(store,id),{amountMl,quality}=exact.state.liquid;
    store.update(id,{state:withLiquid(exact,definition,amountMl,quality)});
    return {instanceId:id,changed:true,events:['vessel.opened']};
  });
 }
 pourLiquid(input){
  const plan=planPour(this,this.#r,input);
  if(!plan.ok)return plan;
  const {source,target,d,to,amount}=plan;
  const fromId=source.instanceId,toId=target.instanceId;
  const sourceBeforeMl=source.state.liquid.amountMl,targetBeforeMl=target.state.liquid.amountMl;
  const sourceAfterMl=sourceBeforeMl-amount,targetAfterMl=targetBeforeMl+amount,quality=source.state.liquid.quality;
  const result={instanceId:fromId,targetId:toId,amountMl:amount,sourceBeforeMl,
    sourceAfterMl,targetBeforeMl,targetAfterMl,changed:true,events:['liquid.transferred']};
  if(source.quantity===1&&target.quantity===1&&(sourceAfterMl>0||isReusable(d))){
   return this.#local(()=>this.#commitLocalPatches([
    {id:fromId,patch:{state:withLiquid(source,d,sourceAfterMl,quality)}},
    {id:toId,patch:{state:withLiquid(target,to,targetAfterMl,quality)}},
   ],result));
  }
  return this.#run(store=>{
   this.#setLiquid(store,source,d,sourceAfterMl,quality);
   this.#setLiquid(store,target,to,targetAfterMl,quality);
   return result;
  });
 }
 fillVessel(id,liquid,{commit}={}){
  return this.#run(store=>{
   if(!this.canUse(id)||typeof commit!=='function')fail('Invalid fill transaction');
   const item=store.get(id),d=this.#r.require(item.definitionId);
   requireOK(availableIn(item,d,liquid));
   const beforeMl=item.state.liquid.amountMl,afterMl=beforeMl+liquid.amount;
   this.#setLiquid(store,item,d,afterMl,liquid.quality);
   return {instanceId:id,targetBeforeMl:beforeMl,targetAfterMl:afterMl,amountMl:liquid.amount,
     changed:true,events:['liquid.filled']};
  },{commit});
 }
 // P08 fixture-only. The live constructor and ordinary restore never authorize a station.
 // B06-P02: detached staging primitive. Never receives or mutates a live engine.
 // The caller must reconcile the lineage and apply recipe/site policy before publishing the returned snapshots.
 static stageLineageFixture(registry,saved,spec,fault=()=>{}){
  const e=InventoryEngine.restore(registry,saved.store,saved.inventory);e.#lineageDetached=true;
  const ids=[...spec.inputs.map(x=>x.id),...(spec.tool?[spec.tool.id]:[])];
  if(new Set(ids).size!==ids.length)fail('Duplicate fixture reservation');
  const reservation=e.reserve(ids);if(!reservation)fail('Fixture reservation unavailable');
  const r=e.commitReserved(reservation,()=>e.#run(s=>{
   for(const x of spec.inputs){const i=s.get(x.id);if(!i||i.revision!==x.revision||i.definitionId!==x.definitionId||!safeInt(x.quantity,1,i.quantity)||!e.canUse(x.id))fail('Stale or inaccessible fixture input');
    if(i.harvestOrigin)ItemStore.consumeHarvestFixture(s,x.id,x.quantity,x.origin);else s.consume(x.id,x.quantity);
   }
   fault('after-consume');
   const outputIds=[];for(const x of spec.outputs){if(!e.canStoreCarried(x.destination))fail('Fixture output destination inaccessible');outputIds.push(s.create(x.definitionId,x.quantity,x.destination,{condition:x.condition}));}
   fault('after-output');
   if(spec.tool){const t=s.get(spec.tool.id);if(!t||t.definitionId!==spec.tool.definitionId||t.revision!==spec.tool.revision||t.quantity!==1||!e.canUse(t.instanceId)||t.condition<spec.tool.minimum)fail('Stale or unusable fixture tool');s.update(t.instanceId,{condition:t.condition-spec.tool.wear});}
   fault('after-wear');return {outputIds};
  }));if(!r.ok)fail(r.reason);fault('after-inventory');
  return {store:e.snapshot(),inventory:e.inventorySnapshot(),outputIds:r.outputIds};
 }
 static createProcessingFixture(registry,saved){
  const engine=saved?InventoryEngine.restore(registry,saved.store,saved.inventory):new InventoryEngine(registry);
  const rows=clone(saved?.receipts??[]);validateFixtureReceipts(rows);
  const revision=saved?.stationRevision??0;if(!safeInt(revision))fail('Invalid fixture revision');
  if(saved&&(!plain(saved)||saved.schema!==1||typeof saved.reachable!=='boolean'))fail('Invalid fixture snapshot');
  const f={station:{id:PROCESSING_STATION,capability:'wood-processing',revision,reachable:saved?.reachable??true},receipts:rows,reject:false};
  engine.#processingFixture=f;
  return Object.freeze({engine,station:()=>deepFreeze(clone(f.station)),
   move(reachable=true){if(typeof reachable!=='boolean'||!safeInt(f.station.revision+1))fail('Invalid fixture movement');f.station={...f.station,revision:f.station.revision+1,reachable};},
   rejectNextCommit(){f.reject=true;},receipts:()=>deepFreeze(clone(f.receipts)),
   snapshot:()=>({schema:1,store:engine.snapshot(),inventory:engine.inventorySnapshot(),receipts:clone(f.receipts),stationRevision:f.station.revision,reachable:f.station.reachable})});
 }
 resourceProcessingStatus(p){const plan=this.#processingPlan(p);return plan.ok?{ok:true}:plan;}
 resourceProcessingStamp(p){const f=this.#processingFixture;return f&&p.stationId===f.station.id?canonical(f.station):null;}
 #processingPlan(p){const f=this.#processingFixture;if(!f)return {ok:false,reason:PROCESSING_BLOCKER};const plan=planResourceProcessing(this,this.#r,p,f.station);return plan.ok&&f.receipts.some(r=>r.eventId===plan.eventId)?{ok:false,reason:'Repeated processing event'}:plan;}
 #stageProcessing(store,plan){const {recipe:r,item,tool,destination}=plan;
  store.consume(item.instanceId,r.input.quantity);
  const outputId=store.create(r.output.definitionId,r.output.quantity,destination,{condition:item.condition,createdAtGameMinute:Math.floor(this.foodMinute())});
  store.update(tool.instanceId,{condition:tool.condition-r.tool.wear});
  const receipt=processingReceipt(plan,outputId);return {instanceId:item.instanceId,outputId,recipeId:r.id,receipt,changed:true,events:['resource.processed','item.removed','item.created']};
 }
 previewResourceProcessing(p){const plan=this.#processingPlan(p);if(!plan.ok)return plan;
  // Run the same transaction and capacity checks on an isolated clone, not a second gameplay inventory.
  const trial=InventoryEngine.restore(this.#r,this.snapshot(),this.inventorySnapshot());trial.bindFoodTime(()=>this.foodMinute());
  const preview=trial.#run(s=>trial.#stageProcessing(s,plan));return preview.ok?{ok:true,recipe:plan.recipe}:preview;
 }
 processResource(p){const f=this.#processingFixture;if(!f)return {ok:false,reason:PROCESSING_BLOCKER};
  if(!this.#authorized||!this.#reservation?.ids.includes(p.id)||!this.#reservation.ids.includes(p.toolId))return {ok:false,reason:'Timed resource reservation required'};
  const plan=this.#processingPlan(p);if(!plan.ok)return plan;
  return this.#run(s=>this.#stageProcessing(s,plan),{commit:result=>{
   if(f.reject){f.reject=false;return {ok:false,reason:'Injected fixture commit failure'};}
   if(f.station.id!==p.stationId||f.station.revision!==plan.stationRevision||!f.station.reachable)return {ok:false,reason:'Processing station changed'};
   const next=[...f.receipts,result.receipt];validateFixtureReceipts(next);f.receipts=next;return {ok:true};
  }});
 }
 prepareFood(params){
  return this.#run(store=>{
   const {recipe,item,destination}=requireOK(planPreparation(this,this.#r,params));
   const exact=this.#isolate(store,item.instanceId);
   if(recipe.transform==='unseal'){
    store.update(item.instanceId,{state:{...exact.state,preparation:{opened:true}}});
    return {instanceId:item.instanceId,recipeId:recipe.id,changed:true,events:['food.prepared']};
   }
   const d=this.#r.require(item.definitionId),cut=portionPlan(exact,d,{amount:recipe.grams});
   store.update(item.instanceId,{state:{...exact.state,consumable:{remaining:cut.remaining}}});
   const outputId=store.create(recipe.output,1,destination,{condition:item.condition,createdAtGameMinute:item.createdAtGameMinute,lootOrigin:item.lootOrigin});
   return {instanceId:item.instanceId,outputId,recipeId:recipe.id,grams:recipe.grams,changed:true,events:['food.prepared','item.created']};
  });
 }
 discardLiquid(id,amount){
  return this.#run(store=>{
    if(!this.canUse(id))fail('Vessel unavailable');
    const item=store.get(id),d=this.#r.require(item.definitionId);
    requireOK(availableOut(item,d,amount));
    this.#setLiquid(store,item,d,item.state.liquid.amountMl-amount,item.state.liquid.quality);
    return {instanceId:id,discardedMl:amount,changed:true,events:['liquid.discarded']};
  });
 }
 consumeQuantity(id,n){return this.#run((s,c)=>{const i=s.get(id),l=s.location(id);if(!i||!this.#accessible(s,c,rootId(l)))fail('Item inaccessible');const bag=c.get('bag:'+id);if(bag&&this.#members(s,bag.containerId).length)fail('Container is not empty');s.consume(id,n);if(!s.get(id))c.delete('bag:'+id);return {transferred:n,events:['item.removed']};});}
 removeItem(id){return this.consumeQuantity(id,this.get(id)?.quantity);}
 updateCharge(id,charge){const i=this.#s.get(id);if((this.#reservation&&!this.#authorized)||this.#busy||!i?.state.power||!Number.isFinite(charge)||charge<0||charge>100)return {ok:false,reason:'Invalid charge'};this.#s.update(id,{state:{...i.state,power:{charge}}});return {ok:true};}
 reloadRanged(id,ammoIds){return this.#run(s=>{const plan=reloadPlan(this,this.#r,id,ammoIds);if(!plan.ok)fail(plan.reason);const i=s.get(id),loaded=i.state.ranged.loaded+plan.count;for(const a of plan.allocations)s.consume(a.id,a.count);s.update(id,{state:{...i.state,ranged:{loaded}}});return {instanceId:id,loaded,transferred:plan.count,changed:true,events:['item.removed']};});}
 fireRanged(id){return this.#localPatch(id,i=>{const d=this.#r.get(i.definitionId);if(!d?.components.ranged||!this.canUse(id)||this.#gear.primaryHand!==id||i.condition<=0||!i.state.ranged?.loaded)fail('Ranged weapon unavailable or empty');const loaded=i.state.ranged.loaded-1;return {patch:{state:{...i.state,ranged:{loaded}}},result:{instanceId:id,loaded,changed:true}};});}
 mountedModules(id){const c=this.#c.get('bag:'+id);if(c?.type!=='mount')return [];return this.#members(this.#s,c.containerId).map(i=>({slot:attachmentSlot(this.#r,i),instanceId:i.instanceId,definitionId:i.definitionId}));}
 attachModule(id,moduleId){return this.#run((s,c,g)=>{const i=s.get(id),m=s.get(moduleId),d=i&&this.#r.get(i.definitionId),slot=attachmentSlot(this.#r,m);if(!d?.components.ranged||i.condition<=0||!slot||!d.components.ranged.attachments.includes(slot)||!this.canUse(id)||!this.canUse(moduleId)||id===moduleId)fail('Compatible accessible weapon and module required');const key='bag:'+id;if(!c.has(key))c.set(key,defaults(key,'mount',{ownerItemId:id,accessState:'inaccessible'}));if(c.get(key).type!=='mount'||this.#members(s,key).some(x=>attachmentSlot(this.#r,x)===slot))fail('Attachment slot occupied');s.transfer(moduleId,1,containerLocation(key));return {instanceId:id,moduleId,slot,events:['item.transferred']};});}
 detachModule(id,moduleId,dest=playerLocation()){return this.#run((s,c)=>{const key='bag:'+id;if(!this.canUse(id)||c.get(key)?.type!=='mount'||s.location(moduleId)?.id!==key)fail('Mounted module unavailable');const target=rootId(dest);if(!target||target==='player:overflow'||!this.#accessible(s,c,target)||!(target.startsWith('player:')||c.get(target)?.ownerItemId&&this.canUse(c.get(target).ownerItemId)))fail('Choose accessible carried storage');s.transfer(moduleId,1,dest);if(!this.#members(s,key).length)c.delete(key);return {instanceId:id,moduleId,events:['item.transferred']};});}
 // P06: one finite resource unit per reserved action. Try whole output in deterministic carried storage;
 // fall back only on capacity/tag rejection and only to a specifically approved live placement adapter.
 harvestWithTool(id,patch,revision,output,commit,placement){
  if(!this.#authorized||!this.#reservation?.ids.includes(id)||typeof commit!=='function'||!HARVEST_IDS.includes(output?.definitionId)||!validHarvestOrigin(output?.origin))return {ok:false,reason:'Invalid reserved harvest'};
  let publicationAttempted=false;
  const attempt=(dest,validate=()=>true)=>this.#run((s,c,g)=>{
   const i=s.get(id);if(!i||i.revision!==revision||i.condition<=0||i.quantity!==1||g.primaryHand!==id||!this.canUse(id)||!this.#r.require(i.definitionId).components.weapon)fail('Equipped tool changed');
   if(dest.kind!=='world'&&!this.canStoreCarried(dest))fail('Destination inaccessible');
   if(s.list().some(x=>x.harvestOrigin&&canonical(x.harvestOrigin)===canonical(output.origin)))fail('Duplicate harvest provenance');
   if(patch!==null)s.update(id,patch);
   const harvestOutput=s.create(output.definitionId,1,dest,{harvestOrigin:output.origin,createdAtGameMinute:Math.floor(this.foodMinute())});
   return {instanceId:id,harvestOutput,harvestLocation:dest,transferred:1,events:['item.created']};
  },{commit:result=>{publicationAttempted=true;if(validate()!==true)return {ok:false,reason:'World placement changed before commit'};return commit(result);}});
  const notOverflow=id=>{let k=id;while(k){if(k==='player:overflow')return false;const owner=this.#c.get(k)?.ownerItemId;k=owner?rootId(this.#s.location(owner)):null;}return true;};
  const containers=this.personalContainers().filter(c=>!['overflow','carry','mount'].includes(c.type)&&notOverflow(c.containerId)&&this.canStoreCarried(containerLocation(c.containerId)));
  const preferred=['player:main',...(this.#gear.back?['bag:'+this.#gear.back]:[])];
  const keys=[...new Set([...preferred,...containers.map(c=>c.containerId).sort()])].filter(k=>containers.some(c=>c.containerId===k));
  let last={ok:false,reason:'No eligible carried storage'};
  for(const k of keys){last=attempt(k==='player:main'?playerLocation():containerLocation(k));if(last.ok||publicationAttempted||! /^(Container capacity exceeded|Container rejects item|Carrying limit exceeded|Destination inaccessible)/.test(last.reason))return last;}
  if(typeof placement!=='function')return {ok:false,reason:'No eligible carried storage or approved world placement'};
  try{const p=placement(output);if(!p?.approved||typeof p.revalidate!=='function'||p.location?.kind!=='world'||p.location.origin!=='drop'||!inBounds(p.location.pos)||!/^drop-[1-9][0-9]{0,8}$/.test(p.location.id)||p.revalidate()!==true)return {ok:false,reason:'World placement not approved'};return attempt(p.location,p.revalidate);}catch(e){return {ok:false,reason:e.message};}
 }
 // Staged exact-instance tool update, only under the active ActionRunner reservation.
 updateToolWithTarget(id,patch,revision,commit){
  if(!this.#authorized||!this.#reservation?.ids.includes(id)||typeof commit!=='function')return {ok:false,reason:'Tool reservation required'};
  return this.#run((s,c,g)=>{const i=s.get(id);if(!i||i.revision!==revision||i.condition<=0||i.quantity!==1||g.primaryHand!==id||!this.canUse(id)||!this.#r.require(i.definitionId).components.weapon)fail('Equipped tool changed');s.update(id,patch);return {instanceId:id};},{commit});
 }
 update(id,patch){return this.#run(s=>{const i=s.get(id);if(patch?.state?.ranged&&patch.state.ranged.loaded!==i?.state.ranged?.loaded)fail('Use the authoritative reload or fire transaction');s.update(id,patch);return {instanceId:id};});}
 snapshot(){return this.#s.snapshot()}
 inventorySnapshot(){return {schema:1,containers:[...this.#c.values()].map(clone),equipment:clone(this.#gear),maxDepth:this.#depth,comfortableMassG:this.#load};}
 static restore(registry,storeSnapshot,inventory){if(!plain(inventory)||inventory.schema!==1||!Array.isArray(inventory.containers)||!plain(inventory.equipment)||new Set(inventory.containers.map(c=>c.containerId)).size!==inventory.containers.length)fail('Invalid container snapshot');return new InventoryEngine(registry,{store:ItemStore.restore(registry,storeSnapshot),...inventory});}
}

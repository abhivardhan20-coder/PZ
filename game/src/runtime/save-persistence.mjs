import {validateRegion} from 'pz/a32-world-clock.mjs';
import {validateWildlifeState} from 'pz/wildlife-behavior.mjs';
import {reconcileHarvest} from 'pz/vegetation-harvest.mjs';
import {restoreMetabolism} from 'pz/metabolism.mjs';
import {restoreVegetation} from 'pz/vegetation-damage.mjs';
import {medicalTick,restoreMedical} from 'pz/medical.mjs';
import {registry} from 'pz/item-catalogue.mjs';
import {plain,token,safeInt,canonical,clone} from 'pz/item-registry.mjs';
import {ItemStore} from 'pz/item-instance.mjs';
import {restoreSurvival} from 'pz/survival-logic.mjs';
import {CAPACITIES,EQUIPMENT_SLOTS} from 'pz/inventory-engine.mjs';
import {validateLineageFixture} from 'pz/material-lineage-fixture.mjs';
import {createAtomicConstructionFixture,createConstructionActorFixture} from 'pz/world-bindings.mjs';
export const SAVE_KEY='pz.hillview.survival.v4', BACKUP_KEY=SAVE_KEY+'.previous', B03_KEY='pz.hillview.survival.v3', LEGACY_KEY='pz.hillview.survival.v2', DISTRICT_KEY='pz.hillview.single-html.v1';
export const MAX_SAVE_BYTES=6_000_000;
const fail=m=>{throw Error(m)};
const check=(x,m)=>{if(!x)fail(m)};
export const CONSTRUCTION_SAVE_FIELD='b06Construction';
const constructionKeys=['b06Construction','construction','lineage'];
const constructionPresent=v=>[v,v?.survival,v?.world].some(o=>plain(o)&&constructionKeys.some(k=>Object.hasOwn(o,k)));
const constructionBlocked=v=>check(!constructionPresent(v),'Construction save section is not approved for live restore; preserve and export the original save');
export const validPosition=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&Math.abs(p[0]-50)<=125&&Math.abs(p[2]+50)<=125&&Math.abs(p[1])<=100;
const validAngle=n=>Number.isFinite(n)&&Math.abs(n)<=1e6;
const data=(v,depth=0)=>depth<32&&(v===null||typeof v==='boolean'||typeof v==='string'||typeof v==='number'&&Number.isFinite(v)||Array.isArray(v)&&v.every(x=>data(x,depth+1))||plain(v)&&Object.entries(v).every(([k,x])=>!['__proto__','constructor','prototype'].includes(k)&&data(x,depth+1)));
const slots=['electric','crossing','worldClock','wetModel','apartment','mixed','bakery','pharmacy','landscape','glazing','vehicles','resident'];
// Only the eight newly introduced residential door IDs and documented balcony
// schedule revisions are migratable. Never invent missing retail or inventory state.
const addedA10Doors=/^L[12]_(SOUTH_WEST|SOUTH_EAST|NORTH_WEST|NORTH_EAST)$/;
const oldBalconySuffixes=['S_L#_2000','S_L#_6000','S_L#_17450','SW_L#_3536'];
const closedA10=(id,kind)=>({v:1,id,kind,progress:0,target:0,locked:false,broken:false,hits:0});
function validA10Opener(o,id,kind,travel){return plain(o)&&o.v===1&&o.id===id&&o.kind===kind&&[o.progress,o.target].every(v=>Number.isFinite(v)&&v>=0&&v<=travel+1e-9)&&typeof o.locked==='boolean'&&typeof o.broken==='boolean'&&safeInt(o.hits,0,3)&&(!o.locked||(!o.broken&&o.progress===0&&o.target===0))&&(o.broken||o.hits<3);}
export function migrateMixedDoors(m,t){
 if(!plain(m)||!plain(t)||!plain(m.doors)||!plain(m.operable)||!plain(t.doors)||!plain(t.operable))return m;
 for(const id of Object.keys(t.doors)){
  if(!addedA10Doors.test(id))continue;
  const hasDoor=Object.hasOwn(m.doors,id),hasOpener=Object.hasOwn(m.operable,id);
  if(!hasDoor&&!hasOpener){m.doors[id]=false;m.operable[id]=closedA10(id,'hinge');}
  else if(!hasDoor&&validA10Opener(m.operable[id],id,'hinge',Math.PI/2))m.doors[id]=m.operable[id].target>0;
  // A half-written door record without its authoritative opener is corruption.
 }
 if(plain(m.balconies)&&plain(t.balconies)){
  for(const L of [1,2,3]){
   const modern=Object.keys(t.balconies).filter(k=>k.startsWith('BALCONY_L'+L+'_'));
   const old=oldBalconySuffixes.map(k=>'BALCONY_'+k.replace('#',String(L)));
   if(modern.length!==4||modern.some(k=>Object.hasOwn(m.balconies,k))||!old.every(k=>Object.hasOwn(m.balconies,k)))continue;
   // The old openings no longer exist at their former positions. Validate them
   // before retirement and initialize the new openings closed, not from live state.
   for(const id of old)check(validA10Opener(m.balconies[id],id,'slider',2),'Invalid legacy balcony opener '+id);
   for(const id of old)delete m.balconies[id];
   for(const id of modern)m.balconies[id]=closedA10(id,'slider');
  }
 }
 return m;
}
// District devices retain their own semantic validators. Check complete topology and data types before invoking them.
function shape(v,template,path){if(Array.isArray(template)){check(Array.isArray(v),`Invalid ${path}`);return;}if(plain(template)){check(plain(v),`Invalid ${path}`);for(const [k,t] of Object.entries(template)){if((path==='district.worldClock'&&k==='region'||path==='district.wetModel'&&k==='manual'||path==='district.landscape'&&k==='rain'||path==='district.resident'&&k==='wildlife'||path==='district.mixed'&&k==='balconies')&&!Object.hasOwn(v,k))continue;shape(v[k],t,path+'.'+k);}return;}if(template!==null)check(typeof v===typeof template,`Invalid ${path}`);}
// Only canonical A25 state is persisted; transient wave/grass/mesh data is not part of this contract.
function validateLandscape(v,t){
 if(t&&Object.hasOwn(t,'id')){check(v.id===t.id&&v.seed===t.seed,'Invalid landscape identity or seed');check(Object.keys(v).every(k=>['id','seed','wetness','wind','age','rain','movables'].includes(k)),'Unknown landscape field');}
 for(const k of ['wetness','rain'])if(Object.hasOwn(v,k))check(Number.isFinite(v[k])&&v[k]>=0&&v[k]<=1,'Invalid landscape '+k);
 if(Object.hasOwn(v,'wind'))check(Number.isFinite(v.wind)&&v.wind>=0&&v.wind<=1,'Invalid landscape wind');
 if(Object.hasOwn(v,'age'))check(Number.isFinite(v.age)&&v.age>=0,'Invalid landscape age');
 if(Object.hasOwn(v,'movables')){check(plain(v.movables)&&Object.values(v.movables).every(n=>Number.isFinite(n)&&n>=0&&n<=1),'Invalid landscape movable offset');if(t?.movables)check(Object.keys(v.movables).length===Object.keys(t.movables).length&&Object.keys(t.movables).every(k=>Object.hasOwn(v.movables,k)),'Invalid landscape movable IDs');}
}
function validateDistrictValues(s,t){
 const exactKeys=(a,b,label)=>{if(b)check(Object.keys(a).length===Object.keys(b).length&&Object.keys(b).every(k=>Object.hasOwn(a,k)),'Invalid '+label+' IDs');};
 exactKeys(s.glazing,t?.glazing,'glazing');for(const phase of Object.values(s.glazing))check(['intact','cracked','broken'].includes(phase),'Invalid glazing phase');
 exactKeys(s.vehicles,t?.vehicles,'vehicle');if(Object.hasOwn(s.mixed,'balconies')){const b=s.mixed.balconies;check(plain(b),'Invalid balcony snapshot');exactKeys(b,t?.mixed?.balconies,'balcony');for(const [id,v] of Object.entries(b))check(plain(v)&&v.id===id&&v.kind==='slider'&&v.v===1&&Number.isFinite(v.progress)&&v.progress>=0&&v.progress<=2.5&&Number.isFinite(v.target)&&v.target>=0&&v.target<=2.5&&typeof v.locked==='boolean'&&typeof v.broken==='boolean'&&safeInt(v.hits,0,3),'Invalid balcony opener');}
 const electric=s.electric;if(Object.hasOwn(electric,'v')){check(electric.v===1&&typeof electric.feeder==='boolean'&&plain(electric.branch)&&Array.isArray(electric.tripped)&&new Set(electric.tripped).size===electric.tripped.length&&electric.tripped.every(k=>['street','apartment','retail'].includes(k)),'Invalid circuit snapshot');check(Object.keys(electric.branch).length===3&&['street','apartment','retail'].every(k=>typeof electric.branch[k]==='boolean'),'Invalid circuit branch');}
 for(const k of ['rain','value','target'])if(Object.hasOwn(s.wetModel,k))check(Number.isFinite(s.wetModel[k])&&s.wetModel[k]>=0&&s.wetModel[k]<=1,'Invalid wet model '+k);if(Object.hasOwn(s.wetModel,'manual'))check(Number.isFinite(s.wetModel.manual)&&s.wetModel.manual>=-1&&s.wetModel.manual<=1,'Invalid weather override');
}
export function validateDistrict(w,template){check(plain(w)&&w.schema===1&&plain(w.slots)&&data(w)&&slots.every(k=>plain(w.slots[k]))&&Object.keys(w.slots).length===slots.length,'Invalid district snapshot');if(template){migrateMixedDoors(w.slots.mixed,template.slots.mixed);shape(w.slots,template.slots,'district');}validateLandscape(w.slots.landscape,template?.slots?.landscape);validateDistrictValues(w.slots,template?.slots);const {worldClock:c,vehicles,resident:r}=w.slots;if(Object.hasOwn(r,'wildlife'))validateWildlifeState(r.wildlife,template?.slots?.resident?.wildlife);check(['clear','golden','storm','dusk','night'].includes(c.preset)&&Number.isFinite(c.elapsed)&&c.elapsed>=0&&c.elapsed<86400&&safeInt(c.day,0,2147483647),'Invalid district clock');if(Object.hasOwn(c,'region'))validateRegion(c.region);check(Array.isArray(r.floorPower)&&r.floorPower.length===4&&r.floorPower.every(v=>typeof v==='boolean')&&typeof r.bakeryWanted==='boolean'&&typeof r.pharmacyWanted==='boolean','Invalid resident power');for(const v of Object.values(vehicles))check(plain(v)&&validPosition(v.p)&&validAngle(v.yaw)&&Number.isFinite(v.fuel)&&v.fuel>=0&&Number.isFinite(v.load??0)&&(v.load??0)>=0,'Invalid vehicle state');return w;}
const emptyQuarantine=()=>({items:[],ownership:{},containers:[],equipment:{},hotbar:[]});
// Merge quarantined raw records back into the candidate before validation. If a definition is later restored,
// its item and descendants may return to their original locations, provided the whole snapshot validates.
function stageItems(s,q=emptyQuarantine()){
 check(plain(q)&&Array.isArray(q.items)&&plain(q.ownership)&&Array.isArray(q.containers)&&plain(q.equipment)&&Array.isArray(q.hotbar),'Invalid quarantine');
 if(!s.itemState){check(q.items.length===0&&q.containers.length===0&&Object.keys(q.ownership).length===0,'Quarantine requires item state');return {survival:s,quarantine:emptyQuarantine()};}
 const a=s.itemState,b=s.inventoryState;check(plain(a)&&a.schema===1&&safeInt(a.nextId,1)&&Array.isArray(a.items)&&plain(a.ownership),'Invalid item snapshot');
 if(b)check(plain(b)&&b.schema===1&&Array.isArray(b.containers)&&plain(b.equipment)&&safeInt(b.maxDepth,1,16)&&safeInt(b.comfortableMassG,1,1000000),'Invalid inventory state');
 const activeMinutes=restoreMetabolism(s.nutrition).activeMinutes;
 const all=[...a.items,...q.items],owners={...a.ownership,...q.ownership};check(Object.keys(a.ownership).every(k=>!Object.hasOwn(q.ownership,k))&&all.length===Object.keys(owners).length,'Duplicate or missing ownership');
 const containers=[...(b?.containers??[]),...q.containers],byContainer=new Map(),ids=new Set(),unknown=new Set(),worldIds=new Set();
 for(const c of containers){check(plain(c)&&token(c.containerId)&&!byContainer.has(c.containerId)&&Object.hasOwn(CAPACITIES,c.type)&&safeInt(c.maxMassG)&&safeInt(c.maxVolumeMl)&&safeInt(c.revision)&&['accessible','closed','locked','inaccessible','damaged','destroyed'].includes(c.accessState)&&[c.acceptedTags,c.rejectedTags].every(x=>Array.isArray(x)&&x.every(token)),'Invalid container record');byContainer.set(c.containerId,c);}
 for(const i of all){check(plain(i)&&typeof i.instanceId==='string'&&/^item-[1-9][0-9]*$/.test(i.instanceId)&&safeInt(Number(i.instanceId.slice(5)),1,a.nextId-1)&&!ids.has(i.instanceId)&&token(i.definitionId)&&safeInt(i.definitionVersion,1)&&safeInt(i.quantity,1,100000)&&Number.isFinite(i.condition)&&i.condition>=0&&i.condition<=100000&&safeInt(i.createdAtGameMinute)&&safeInt(i.revision)&&plain(i.state),'Invalid or duplicate item');ids.add(i.instanceId);const l=owners[i.instanceId];check(plain(l),'Missing ownership');if(l.kind==='world'){check(['spawn','drop'].includes(l.origin)&&(l.origin!=='drop'||/^drop-[1-9][0-9]{0,8}$/.test(l.id))&&token(l.id)&&!worldIds.has(l.id)&&validPosition(l.pos),'Invalid world ownership');worldIds.add(l.id);if(l.placement)check(plain(l.placement)&&token(l.placement.building)&&token(l.placement.surface)&&Number.isInteger(l.placement.floor)&&Math.abs(l.placement.floor)<=100&&Array.isArray(l.placement.rotation)&&l.placement.rotation.length===3&&l.placement.rotation.every(validAngle),'Invalid placement');}else check(l.kind==='player'&&Object.keys(l).length===1||l.kind==='container'&&Object.keys(l).length===2&&byContainer.has(l.id),'Invalid ownership');const d=registry.get(i.definitionId);if(!d){check(l.origin!=='spawn','Missing definition for story spawn');unknown.add(i.instanceId);}else{
  const oldFreshness=d.components.perishable&&i.definitionVersion<d.version&&Object.hasOwn(i.state.perishable??{},'freshness');
  Object.assign(i,registry.migrateInstance(i));
  if(oldFreshness)i.state.perishable.sinceMinute=activeMinutes;
  ItemStore.restore(registry,{schema:1,nextId:a.nextId,items:[i],ownership:{[i.instanceId]:l}});
 }}
 for(const c of containers)if(c.ownerItemId)check(ids.has(c.ownerItemId)&&c.containerId==='bag:'+c.ownerItemId,'Invalid container owner');
 for(const i of all){let l=owners[i.instanceId],seen=new Set();while(l.kind==='container'){const c=byContainer.get(l.id);check(!seen.has(l.id)&&seen.size<16,'Circular or excessively nested storage');seen.add(l.id);if(!c.ownerItemId)break;l=owners[c.ownerItemId];}}
 // A missing bag makes its entire subtree inaccessible; preserve all raw records and references outside live gameplay.
 let changed=true;while(changed){changed=false;for(const i of all){const l=owners[i.instanceId];if(l.kind==='container'&&unknown.has(byContainer.get(l.id)?.ownerItemId)&&!unknown.has(i.instanceId)){unknown.add(i.instanceId);changed=true;}}}
 const quarantined=emptyQuarantine();for(const i of all)if(unknown.has(i.instanceId)){quarantined.items.push(i);quarantined.ownership[i.instanceId]=owners[i.instanceId];}
 quarantined.containers=containers.filter(c=>unknown.has(c.ownerItemId));
 if(b&&s.itemEquipment){check((b.equipment?.primaryHand??b.equipment?.held??null)===s.itemEquipment.held&&(b.equipment?.back??null)===s.itemEquipment.back,'Conflicting equipment projections');}
 const gear={...(b?.equipment??s.itemEquipment??{})};for(const [slot,id] of Object.entries(q.equipment))if(!gear[slot])gear[slot]=id;else if(gear[slot]!==id)quarantined.equipment[slot]=id;
 for(const [slot,id] of Object.entries(gear)){check(slot==='held'||EQUIPMENT_SLOTS.includes(slot),'Invalid equipment slot');if(id!==null){check(ids.has(id),'Invalid equipment reference');if(unknown.has(id)){quarantined.equipment[slot]=id;gear[slot]=null;}}}
 const hot=s.hotbarState===undefined?undefined:clone(s.hotbarState);if(hot!==undefined){check(Array.isArray(hot)&&hot.length===8,'Invalid hotbar');for(const h of q.hotbar){check(plain(h)&&safeInt(h.index,0,7)&&plain(h.reference),'Invalid quarantined shortcut');if(!hot[h.index])hot[h.index]=h.reference;else quarantined.hotbar.push(h);}for(let j=0;j<8;j++){const h=hot[j];if(!h)continue;check(plain(h)&&['instance','definition'].includes(h.kind)&&token(h.id),'Invalid hotbar reference');if(h.kind==='instance'&&unknown.has(h.id)||h.kind==='definition'&&!registry.get(h.id)){quarantined.hotbar.push({index:j,reference:h});hot[j]=null;}else if(h.kind==='instance'&&!ids.has(h.id))hot[j]=null;else if(h.kind==='definition')h.id=registry.require(h.id).id;}}
 s.itemState={schema:1,nextId:a.nextId,items:all.filter(i=>!unknown.has(i.instanceId)),ownership:Object.fromEntries(Object.entries(owners).filter(([id])=>!unknown.has(id)))};
 if(b)s.inventoryState={...b,containers:containers.filter(c=>!unknown.has(c.ownerItemId)),equipment:gear};s.itemEquipment={held:gear.primaryHand??gear.held??null,back:gear.back??null};if(hot!==undefined)s.hotbarState=hot;
 return {survival:s,quarantine:quarantined};
}
// Compact authoritative state: compatibility projections are deliberately not serialized.
export function captureSave(args){constructionBlocked(args);const {mode,world,player,survival,infected,quarantine=emptyQuarantine()}=args;const s=survival;reconcileHarvest(restoreVegetation(s.vegetation),[...s.itemState.items,...(quarantine.items??[])]);check(!(quarantine.items??[]).some(i=>i.harvestOrigin),'Harvest output cannot be quarantined by this release');return {schema:4,inventorySchema:1,mode,world:clone(world),player:clone(player),survival:{vegetation:restoreVegetation(s.vegetation),waterSources:s.waterSources.snapshot(),health:s.health,stamina:s.stamina,nutrition:restoreMetabolism(s.nutrition),medical:restoreMedical(s.medical,medicalTick(s),{required:true}),light:s.light,foundMedicine:s.foundMedicine,foundSupply:s.foundSupply,completed:s.completed,nextDrop:s.nextDrop,stepCount:s.stepCount,lootState:clone(s.lootState),itemState:clone(s.itemState),inventoryState:clone(s.inventoryState),hotbarState:clone(s.hotbarState)},infected:clone(infected),quarantine:clone(quarantine)};}
export function prepareSave(input,spawns,template){constructionBlocked(input);check(plain(input)&&data(input)&&[2,3,4].includes(input.schema),'Unsupported or malformed survival save');const v=clone(input);check(v.schema===2||v.inventorySchema===1,'Unsupported inventory save version');check(['story','free'].includes(v.mode)&&validPosition(v.player?.pos)&&validAngle(v.player.yaw)&&validAngle(v.player.pitch)&&typeof v.player.first==='boolean','Invalid player state');validateDistrict(v.world,template);check(Array.isArray(v.infected)&&v.infected.length<=54,'Invalid infected state');const seen=new Set();for(const m of v.infected){check(plain(m)&&safeInt(m.id,1,54)&&!seen.has(m.id)&&validPosition(m.pos)&&validPosition(m.home)&&validAngle(m.yaw)&&Number.isFinite(m.hp)&&m.hp>=0&&m.hp<=100&&typeof m.state==='string'&&(!Object.hasOwn(m,'farElapsed')||Number.isFinite(m.farElapsed)&&m.farElapsed>=0&&m.farElapsed<.6),'Invalid infected state');seen.add(m.id);}check(plain(v.survival)&&Number.isFinite(v.survival.health)&&v.survival.health>0&&v.survival.health<=100&&Number.isFinite(v.survival.stamina)&&v.survival.stamina>=0&&v.survival.stamina<=100,'Invalid survivor health');if(v.schema>=3)check(['light','foundMedicine','foundSupply','completed'].every(k=>typeof v.survival[k]==='boolean')&&safeInt(v.survival.nextDrop,1,1000000000)&&safeInt(v.survival.stepCount)&&plain(v.survival.itemState)&&plain(v.survival.inventoryState)&&Array.isArray(v.survival.hotbarState),'Missing authoritative inventory');if(v.schema===4)check(plain(v.survival.medical)&&plain(v.survival.nutrition)&&plain(v.survival.waterSources)&&v.survival.waterSources.schema===1,'Missing authoritative survivor nutrition, medical or water state');
 if(!v.survival.itemState){const claimed=v.survival.claimed;check(Array.isArray(claimed)&&new Set(claimed).size===claimed.length&&claimed.every(id=>spawns.some(p=>p.id===id)),'Invalid legacy claimed loot');}
 const nutrition=restoreMetabolism(v.survival.nutrition);
 v.survival.medical=restoreMedical(v.survival.medical,medicalTick({nutrition}),{required:v.schema===4});
 const vegetation=restoreVegetation(v.survival.vegetation);const staged=stageItems(v.survival,v.quarantine);reconcileHarvest(vegetation,[...(staged.survival.itemState?.items??[]),...staged.quarantine.items]);check(!staged.quarantine.items.some(i=>i.harvestOrigin),'Harvest output cannot be quarantined by this release');const state=restoreSurvival(staged.survival,spawns);state.stepCount=safeInt(v.survival.stepCount)?v.survival.stepCount:0;state.nextDrop=Math.max(state.nextDrop,...Object.values(staged.quarantine.ownership).filter(l=>l.origin==='drop').map(l=>1+Number(l.id.slice(5))));return {state,quarantine:staged.quarantine,save:captureSave({...v,survival:state,quarantine:staged.quarantine})};}
export const encodeSave=v=>canonical(v);
// A storage encoding of the existing schema-4 snapshot, never a second
// simulation/store. Only spatial world items and infected records are delta
// encoded; the backup remains the full, validated previous canonical snapshot.
export const CHUNK_DELTA_FORMAT='pz-chunk-delta-v1';
export function saveChunkId(pos){check(validPosition(pos),'Invalid chunk position');return Math.floor(pos[0]/64)+':'+Math.floor(-pos[2]/64);}
function chunkFingerprint(v){const s=encodeSave(v);let a=2166136261,b=0x9e3779b9;for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b^c,2246822519);}return s.length+':'+(a>>>0).toString(16)+':'+(b>>>0).toString(16);}
function canChunkEncode(v){return v?.schema===4&&!constructionPresent(v)&&Array.isArray(v.infected)&&Array.isArray(v.survival?.itemState?.items)&&plain(v.survival?.itemState?.ownership);}
function splitChunkSave(v){
 check(canChunkEncode(v),'Unsupported chunk save');const nonSpatial=clone(v),chunks=new Map(),infectedOrder=[],itemOrder=[];
 function add(pos,row){const key=saveChunkId(pos);if(!chunks.has(key))chunks.set(key,[]);chunks.get(key).push(row);}
 const seen=new Set();
 for(const m of v.infected){check(safeInt(m.id,1,54)&&!seen.has(m.id),'Duplicate chunk actor');seen.add(m.id);infectedOrder.push(m.id);add(m.pos,{kind:'infected',record:clone(m)});}
 nonSpatial.infected=[];seen.clear();
 const items=nonSpatial.survival.itemState;items.items=items.items.filter(i=>{check(token(i.instanceId)&&!seen.has(i.instanceId),'Duplicate chunk item');seen.add(i.instanceId);itemOrder.push(i.instanceId);const owner=items.ownership[i.instanceId];if(owner?.kind!=='world')return true;add(owner.pos,{kind:'item',record:i,owner});delete items.ownership[i.instanceId];return false;});
 for(const rows of chunks.values())rows.sort((a,b)=>{const A=a.kind+':'+(a.record.id??a.record.instanceId),B=b.kind+':'+(b.record.id??b.record.instanceId);return A<B?-1:A>B?1:0;});
 return {nonSpatial,chunks,infectedOrder,itemOrder};
}
export function encodeChunkDelta(base,next){
 const a=splitChunkSave(base),b=splitChunkSave(next),changes=[];
 for(const id of [...new Set([...a.chunks.keys(),...b.chunks.keys()])].sort()){const before=a.chunks.get(id),after=b.chunks.get(id);if(!after||!before||canonical(before)!==canonical(after))changes.push({id,records:after??null});}
 return {format:CHUNK_DELTA_FORMAT,cell:64,baseFingerprint:chunkFingerprint(base),nonSpatial:b.nonSpatial,infectedOrder:b.infectedOrder,itemOrder:b.itemOrder,changes};
}
export function decodeChunkDelta(base,delta){
 check(plain(delta)&&delta.format===CHUNK_DELTA_FORMAT&&delta.cell===64&&delta.baseFingerprint===chunkFingerprint(base)&&data(delta)&&canChunkEncode(delta.nonSpatial)&&delta.nonSpatial.infected.length===0&&Array.isArray(delta.changes)&&delta.changes.length<=128&&Array.isArray(delta.infectedOrder)&&Array.isArray(delta.itemOrder),'Invalid chunk delta or recovery base');
 const {chunks}=splitChunkSave(base),seen=new Set();
 for(const change of delta.changes){check(plain(change)&&typeof change.id==='string'&&/^-?\d+:-?\d+$/.test(change.id)&&!seen.has(change.id)&&(change.records===null||Array.isArray(change.records)&&change.records.length>0),'Invalid chunk change');seen.add(change.id);if(change.records===null){check(chunks.has(change.id),'Unknown chunk deletion');chunks.delete(change.id);}else chunks.set(change.id,clone(change.records));}
 const v=clone(delta.nonSpatial),state=v.survival.itemState,actors=new Map(),items=new Map();
 for(const i of state.items){check(token(i.instanceId)&&!items.has(i.instanceId)&&state.ownership[i.instanceId]?.kind!=='world','Invalid nonspatial item');items.set(i.instanceId,i);}
 for(const [key,rows] of chunks)for(const row of rows){
  const r=row?.record;check(plain(r),'Invalid chunk record');
  if(row.kind==='infected'){check(safeInt(r.id,1,54)&&!actors.has(r.id)&&saveChunkId(r.pos)===key,'Invalid chunk actor record');actors.set(r.id,r);}
  else{check(row.kind==='item'&&token(r.instanceId)&&!items.has(r.instanceId)&&!Object.hasOwn(state.ownership,r.instanceId)&&row.owner?.kind==='world'&&saveChunkId(row.owner.pos)===key,'Invalid chunk item record');items.set(r.instanceId,r);state.ownership[r.instanceId]=row.owner;}
 }
 function ordered(map,ids){check(ids.length===map.size&&new Set(ids).size===ids.length&&ids.every(id=>map.has(id)),'Incomplete chunk ordering');return ids.map(id=>map.get(id));}
 v.infected=ordered(actors,delta.infectedOrder);state.items=ordered(items,delta.itemOrder);return v;
}
export function createSaveJournal(storage,validate,{chunkDeltas=false}={}){
 const cache=new Map(),failures=new Map();
 const read=key=>{try{const raw=storage.getItem(key);if(!raw){failures.delete(key);return null;}check(new TextEncoder().encode(raw).length<=MAX_SAVE_BYTES,'Save exceeds size limit');const parsed=JSON.parse(raw),isDelta=parsed?.format===CHUNK_DELTA_FORMAT;let baseRaw=null;
 if(isDelta){check(key===SAVE_KEY,'Only primary save may contain chunk deltas');baseRaw=storage.getItem(BACKUP_KEY);check(baseRaw&&new TextEncoder().encode(baseRaw).length<=MAX_SAVE_BYTES,'Missing chunk recovery base');}
 const old=cache.get(key);if(old?.raw===raw&&old.baseRaw===baseRaw){failures.delete(key);return {key,value:clone(old.value),raw};}
 const value=validate(isDelta?decodeChunkDelta(JSON.parse(baseRaw),parsed):parsed);cache.set(key,{raw,baseRaw,value:clone(value)});failures.delete(key);return {key,value,raw};}catch(error){failures.set(key,String(error?.message??error));return null;}};

 const legacy=()=>read(B03_KEY)??read(B03_KEY+'.previous')??read(LEGACY_KEY);
 return {audit(){return Object.fromEntries(failures);},read(){return read(SAVE_KEY)??read(BACKUP_KEY)??legacy();},previous(){return read(BACKUP_KEY);},write(value){let valid;try{valid=validate(value);const raw=encodeSave(valid),bytes=new TextEncoder().encode(raw).length;check(bytes<=MAX_SAVE_BYTES,'Save exceeds size limit');const current=read(SAVE_KEY);const protectedInvalid=key=>{if(!failures.has(key))return false;try{const raw=storage.getItem(key);return !!raw&&raw.length<=MAX_SAVE_BYTES&&(constructionPresent(JSON.parse(raw))||constructionPresent(JSON.parse(raw)?.nonSpatial));}catch{return false;}};const backup=read(BACKUP_KEY);check(!protectedInvalid(SAVE_KEY)&&!protectedInvalid(BACKUP_KEY),'Unrestorable construction save retained; export or back up the original before explicit reset');if(current&&encodeSave(current.value)===raw)return {ok:true,bytes,value:valid};const old=current??(!backup?legacy():null);let primary=raw,baseRaw=null;
 if(old){const full=encodeSave(old.value);if(chunkDeltas&&canChunkEncode(old.value)&&canChunkEncode(valid)){const candidate=encodeSave(encodeChunkDelta(old.value,valid));if(new TextEncoder().encode(candidate).length<bytes){primary=candidate;baseRaw=full;}}storage.setItem(BACKUP_KEY,full);cache.set(BACKUP_KEY,{raw:full,baseRaw:null,value:clone(old.value)});}
 storage.setItem(SAVE_KEY,primary);cache.set(SAVE_KEY,{raw:primary,baseRaw,value:clone(valid)});return {ok:true,bytes:new TextEncoder().encode(primary).length,value:valid};}catch(e){return {ok:false,reason:e.message,...(valid?{value:valid}:{})};}},reset(){try{cache.clear();failures.clear();for(const k of [SAVE_KEY,BACKUP_KEY,B03_KEY,B03_KEY+'.previous',LEGACY_KEY])storage.removeItem(k);return {ok:true};}catch(e){return {ok:false,reason:e.message};}}};
}

// B06-P12: opt-in isolated persistence. Never called by the ordinary survival host.
// The trusted genesis and fixture geometry adapters are supplied by the fixture harness,
// not deserialized. Neither a save nor a caller flag can authorize a live site.
export const CONSTRUCTION_SAVE_POLICY=Object.freeze({schema:1,scope:'B06-fixture-only',live:false,field:CONSTRUCTION_SAVE_FIELD,maxBytes:MAX_SAVE_BYTES});
const equalData=(a,b)=>canonical(a)===canonical(b);
const exactFields=(v,keys)=>plain(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
function boundedSave(value){check(plain(value)&&data(value),'Malformed construction save');check(new TextEncoder().encode(encodeSave(value)).length<=MAX_SAVE_BYTES,'Save exceeds size limit');}
function bindFixtureEnvelope(base,lineage,trust){
 check(trust&&safeInt(trust.lootSeed,0,0xffffffff)&&safeInt(trust.landscapeSeed,0,0xffffffff)&&plain(trust.genesis)&&trust.schema,'Missing trusted fixture genesis/seed');
 check(base.survival.lootState.seed===trust.lootSeed&&base.world.slots.landscape.seed===trust.landscapeSeed,'Construction save seed mismatch');
 check(equalData(base.survival.vegetation,trust.genesis.vegetation),'Fixture vegetation does not match trusted genesis');
 check(base.quarantine.items.length===0&&base.quarantine.containers.length===0&&Object.keys(base.quarantine.ownership).length===0&&Object.keys(base.quarantine.equipment).length===0&&base.quarantine.hotbar.length===0,'Construction fixture cannot hide lineage in quarantine');
 const balance=validateLineageFixture(registry,trust.genesis,trust.schema,lineage);
 check(equalData(base.survival.itemState,lineage.state.store)&&equalData(base.survival.inventoryState,lineage.state.inventory),'Survival inventory and lineage disagree');
 return balance;
}
export function prepareConstructionFixtureSave(input,spawns,template,trust){
 boundedSave(input);if(!Object.hasOwn(input,CONSTRUCTION_SAVE_FIELD))return {...prepareSave(input,spawns,template),lineage:null,balance:null,live:false};
 check(input.schema===4,'Construction subsection requires schema 4');const base=clone(input),section=base[CONSTRUCTION_SAVE_FIELD];delete base[CONSTRUCTION_SAVE_FIELD];
 check(exactFields(section,['schema','scope','lootSeed','landscapeSeed','lineage'])&&section.schema===1&&section.scope===CONSTRUCTION_SAVE_POLICY.scope&&section.lootSeed===trust?.lootSeed&&section.landscapeSeed===trust?.landscapeSeed,'Unsupported construction subsection or seed');
 const prepared=prepareSave(base,spawns,template);
 // Reject even benign canonicalization of the persisted authoritative item state. No quarantine,
 // capacity migration or alias normalization may change a replay-owned fragment.
 check(equalData(base.survival.itemState,prepared.save.survival.itemState)&&equalData(base.survival.inventoryState,prepared.save.survival.inventoryState),'Construction inventory required migration');
 const balance=bindFixtureEnvelope(prepared.save,section.lineage,trust);
 return {...prepared,save:{...prepared.save,[CONSTRUCTION_SAVE_FIELD]:clone(section)},lineage:clone(section.lineage),balance,live:false};
}
export function captureConstructionFixtureSave(base,lineage,spawns,template,trust){
 const prepared=prepareSave(base,spawns,template);if(lineage===null)return prepared.save;
 // Only attach to the SAME authoritative inventory. Never import stock into an old absent save.
 bindFixtureEnvelope(prepared.save,lineage,trust);
 return prepareConstructionFixtureSave({...prepared.save,[CONSTRUCTION_SAVE_FIELD]:{schema:1,scope:CONSTRUCTION_SAVE_POLICY.scope,lootSeed:trust.lootSeed,landscapeSeed:trust.landscapeSeed,lineage:clone(lineage)}},spawns,template,trust).save;
}
// Restore swaps a complete detached candidate. The harness must construct its own district
// adapters from the validated save. No mutation of a live host, device or scene is permitted.
export const RESTORE_FIXTURE_FAULTS=Object.freeze(['after-envelope','after-district','after-lineage','after-projection','after-actors','before-swap']);
export function createConstructionRestoreFixture(T,{spawns=[],template,trust,construction,stageDistrict,initial}={}){
 check(typeof stageDistrict==='function'&&construction?.instantiate&&plain(template),'Missing detached restore adapters');
 if(trust)trust={...trust,genesis:clone(trust.genesis)};
 let current=null,busy=false;
 const release=c=>{const errors=[];if(!c)return errors;for(const [name,o] of [['actors',c.actors],['construction',c.fixture],['district',c.district]])try{if(o?.dispose?.()===false)throw Error('disposal refused');}catch(e){errors.push(name+': '+e.message);}return errors;};
 function stage(input,inject){let c=null;const fault=name=>{if(inject===name)throw Error('Injected '+name);};
  try{const p=prepareConstructionFixtureSave(input,spawns,template,trust);fault('after-envelope');c={prepared:p,district:null,fixture:null,actors:null};
   const district=stageDistrict(clone(p.save.world),p.state,clone(p.save.player),clone(p.save.infected));check(!current||district!==current.district&&district?.world!==current.district?.world,'Restore requires a fresh detached district');c.district=district;
   check(district?.fixtureOnly===true&&district.world&&typeof district.capture==='function'&&typeof district.readFrame==='function'&&typeof district.validationFrame==='function'&&equalData(district.capture(),p.save.world),'Detached district staging failed');
   const revision=district.world.snapshot().revision;check(safeInt(revision),'Invalid detached world revision');fault('after-district');fault('after-lineage');
   if(p.lineage){let restoring=true;const readFrame=()=>restoring?district.validationFrame():district.readFrame();
    c.fixture=createAtomicConstructionFixture(T,{registry,genesis:trust.genesis,schema:trust.schema,construction,world:district.world,readFrame,saved:p.lineage,validateActorSite:district.validateActorSite??null,readImpact:district.readImpact??(()=>null)});
    restoring=false;const col=c.fixture.collision;
    // Actual saved occupant positions must not intersect the restored solid, even if the
    // supplied validation stance is a separate surveyed position. The district adapter
    // must also include authoritative dynamic vehicle/actor/device bounds in its snapshot.
    const safe=(pos,radius,height)=>[radius,height/2,height-radius].every(h=>col.structureSweep([pos[0],pos[1]+h,pos[2]],[pos[0],pos[1]+h,pos[2]],radius).fraction>=1-1e-8);
    check(safe(p.save.player.pos,.28,1.75)&&p.save.infected.every(m=>safe(m.pos,.28,1.75)),'Saved actor intersects restored structure');
    const a=c.fixture.snapshot();check(equalData(a.lineage,p.lineage)&&a.sceneIds.length===a.registry.length&&new Set(a.colliders.map(b=>b.id)).size===a.colliders.length,'Derived construction state mismatch');
   }
   fault('after-projection');if(c.fixture)c.actors=createConstructionActorFixture(c.fixture);fault('after-actors');
   const verified=captureSave({mode:p.save.mode,world:district.capture(),player:p.save.player,survival:p.state,infected:p.save.infected,quarantine:p.quarantine});const expected=clone(p.save);delete expected[CONSTRUCTION_SAVE_FIELD];
   check(equalData(verified,expected)&&district.world.snapshot().revision===revision,'Detached state changed during restore staging');fault('before-swap');return c;
  }catch(e){const cleanup=release(c);if(cleanup.length)throw Error(e.message+'; candidate cleanup: '+cleanup.join('; '));throw e;}
 }
 function apply(input,inject=null){if(busy)return {ok:false,reason:'Restore already in progress'};if(inject!==null&&!RESTORE_FIXTURE_FAULTS.includes(inject))return {ok:false,reason:'Unknown restore fault'};busy=true;
  try{const next=stage(input,inject),old=current;current=next;const cleanup=release(old);return {ok:true,save:clone(next.prepared.save),...(cleanup.length?{cleanupWarnings:cleanup}:{})};}catch(e){return {ok:false,reason:e.message};}finally{busy=false;}}
 function capture(){check(current&&!busy,'No stable fixture to capture');const {prepared,district,fixture}=current;const value=prepared.save;const base=captureSave({mode:value.mode,world:district.capture(),player:value.player,survival:prepared.state,infected:value.infected,quarantine:prepared.quarantine});
  if(!fixture)return prepareSave(base,spawns,template).save;
  check(equalData(base.survival.itemState,value.survival.itemState)&&equalData(base.survival.inventoryState,value.survival.inventoryState),'Detached survivor inventory mutated outside construction ledger');
  const lineage=fixture.save();base.survival.itemState=clone(lineage.state.store);base.survival.inventoryState=clone(lineage.state.inventory);return captureConstructionFixtureSave(base,lineage,spawns,template,trust);
 }
 if(initial!==undefined){const r=apply(initial);check(r.ok,r.reason);}
 return Object.freeze({live:false,apply,capture,current:()=>current,dispose(){if(busy)return false;const cleanup=release(current);current=null;return cleanup.length===0;}});
}

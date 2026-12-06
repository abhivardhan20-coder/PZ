// B06-P02. Isolated, bounded, replay-validated sidecar. No host import or live authorization.
import {ActionRunner,createItemActions} from 'pz/item-actions.mjs';
import {createB06RecipeRegistry} from 'pz/resource-processing.mjs';
import {InventoryEngine} from 'pz/inventory-engine.mjs';
import {clone,canonical,deepFreeze,safeInt,plain,token} from 'pz/item-registry.mjs';
import {reconcileHarvest} from 'pz/vegetation-harvest.mjs';
import {restoreVegetation} from 'pz/vegetation-damage.mjs';
import {RESOURCE_RECIPES,validateProcessingDefinitions,PROCESSING_STATION} from 'pz/resource-processing.mjs';
const check=(x,m)=>{if(!x)throw Error(m)};
const eq=(a,b)=>canonical(a)===canonical(b);
const exact=(v,keys)=>plain(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const item=(s,id)=>s.store.items.find(i=>i.instanceId===id);
const PLANK='PZ-MAT-001',NAILS='PZ-MAT-004',LOG='PZ-MAT-VEG-002',HAMMER='PZ-TOOL-002';
export const LINEAGE_SCHEMA=1,MAX_EVENTS=2048,MAX_UNITS=8192;
export const FIXTURE_SITE='fixture:B06:P02:barrier',FIXTURE_STATION=PROCESSING_STATION;
export const FAULT_STAGES=Object.freeze(['before-stage','after-consume','after-output','after-wear','after-inventory','after-world','before-publish']);
// Only the existing saw recipe is a production candidate. The installation/removal recipe is a test contract, not P03 approval.
const installPolicy=deepFreeze({id:'fixture:install-barrier',inputs:{[PLANK]:2,[NAILS]:1},tool:{definitionId:HAMMER,minimum:10,wear:2},lossG:0});
// P08 fixture proposal only. Whole stock stays in site custody, including the cut allowance.
export const PHYSICAL_BARRIER=deepFreeze({schema:1,id:'fixture:b06:physical-barrier:v1',siteId:'B06:site:barrier:west-grass:01',position:[24,1.91,-60],yaw:0,approved:false,live:false,inputs:{[PLANK]:9,[NAILS]:1},tool:{definitionId:HAMMER,minimum:10,wear:2},seconds:12,stamina:{minimum:10,cost:0},mass:{stockG:10900,structureTimberG:9096,siteHeldCutAllowanceG:1704,fastenerPackG:100},caps:{site:1,district:1}});
// P09 fixture balance only: no extra recipe or live impact authority.
export const STRUCTURAL_POLICY=deepFreeze({schema:1,live:false,support:{kind:'terrain',siteId:PHYSICAL_BARRIER.siteId,dependencies:[],loadBearing:false},damage:{melee:10,vehicle:25},maxIntegrity:100,maxHits:1024,repair:{seconds:4,gain:20,maxRepairs:5,inputs:{[NAILS]:1},tool:PHYSICAL_BARRIER.tool},dismantle:{seconds:5,tool:PHYSICAL_BARRIER.tool,healthyPlanks:3,damagedPlanks:1},injury:false});
const physicalPolicy=deepFreeze({id:PHYSICAL_BARRIER.id,inputs:PHYSICAL_BARRIER.inputs,tool:PHYSICAL_BARRIER.tool,lossG:0});
const removePolicy=deepFreeze({id:'fixture:dismantle-barrier',tool:{definitionId:HAMMER,minimum:10,wear:2},output:{definitionId:PLANK,quantity:1},lossG:1300});
const snapshot=e=>({store:e.snapshot(),inventory:e.inventorySnapshot()});
const ok=r=>{check(r.ok,r.reason);return r};
function totalMass(ids,units){return ids.reduce((n,id)=>n+units[id].massG,0)}
function verifyState(s,registry){
 const owners=new Set(),allocated={...s.lossShares};let mass=0;
 const addShares=u=>{for(const [root,g] of Object.entries(u.shares))allocated[root]=(allocated[root]??0)+g;};
 for(const [id,ids] of Object.entries(s.live)){
  const i=item(s,id);check(i&&registry.require(i.definitionId).category==='material'&&ids.length===i.quantity,'Live lineage quantity/owner mismatch');
  for(const u of ids){check(!owners.has(u)&&s.units[u]?.definitionId===i.definitionId,'Duplicate or incompatible live fragment');owners.add(u);mass+=s.units[u].massG;addShares(s.units[u]);}
  if(i.harvestOrigin)check(ids.length===1&&eq(s.units[ids[0]].harvestOrigin,i.harvestOrigin),'Harvest origin mismatch');
 }
 for(const i of s.store.items)if(registry.require(i.definitionId).category==='material')check(Object.hasOwn(s.live,i.instanceId),'Untracked material');
 for(const v of Object.values(s.installed))for(const u of v.units){check(!owners.has(u)&&s.units[u],'Duplicate installed ownership');owners.add(u);mass+=s.units[u].massG;addShares(s.units[u]);}
 check(safeInt(s.lossG)&&Object.entries(s.lossShares).every(([r,g])=>s.units[r]?.serial===0&&safeInt(g,1))&&Object.values(s.lossShares).reduce((a,b)=>a+b,0)===s.lossG,'Invalid loss attribution');
 check(mass+s.lossG===s.sourceMassG&&Object.values(s.units).filter(u=>u.serial===0).reduce((n,u)=>n+u.massG,0)===s.sourceMassG,'Material mass conservation failure');
 check(Object.keys(s.spent).every(id=>s.units[id]),'Unknown spent fragment');
 check(Object.keys(s.units).length<=MAX_UNITS,'Lineage capacity exhausted; no provenance discarded');
 for(const [id,u] of Object.entries(s.units)){
  check(safeInt(u.serial,0,s.serial)&&u.massG===registry.require(u.definitionId).massG&&Object.values(u.shares).reduce((a,b)=>a+b,0)===u.massG&&Object.entries(u.shares).every(([r,g])=>s.units[r]?.serial===0&&safeInt(g,1)),'Invalid unit/mass attribution');
  if(u.serial===0)check(allocated[id]===u.massG,'Per-source mass conservation failure');
  if(u.parents.length){check(new Set(u.parents).size===u.parents.length&&u.parents.every(p=>s.units[p]&&s.units[p].serial<u.serial),'Cycle or duplicate ancestor edge');}
  // All nonterminal historical units must be spent exactly once, terminal units cannot be spent.
  check(owners.has(id)!==Object.hasOwn(s.spent,id),'Unaccounted or double-owned historical unit');
 }
 const counts=ids=>{const out={};for(const id of ids){const k=s.units[id].definitionId;out[k]=(out[k]??0)+1;}return out;};
 return {sourceMassG:s.sourceMassG,sourceCounts:counts(Object.keys(s.units).filter(id=>s.units[id].serial===0)),liveCounts:counts(Object.values(s.live).flat()),installedCounts:counts(Object.values(s.installed).flatMap(v=>v.units)),spentCounts:counts(Object.keys(s.spent)),liveMassG:Object.values(s.live).reduce((n,u)=>n+totalMass(u,s.units),0),installedMassG:Object.values(s.installed).reduce((n,v)=>n+totalMass(v.units,s.units),0),lossG:s.lossG,units:Object.keys(s.units).length};
}
function initial(registry,genesis,schema){
 check(exact(genesis,['schema','store','inventory','vegetation','quarantine'])&&genesis.schema===1&&Array.isArray(genesis.quarantine)&&genesis.quarantine.length===0,'Fixture genesis/quarantine invalid');
 const e=InventoryEngine.restore(registry,genesis.store,genesis.inventory);const vegetation=restoreVegetation(genesis.vegetation,schema);reconcileHarvest(vegetation,e.list(),schema);validateProcessingDefinitions(registry);
 const s={...snapshot(e),serial:0,stationRevision:0,siteRevision:0,reachable:true,units:{},live:{},spent:{},installed:{},retired:{},lossG:0,lossShares:{},sourceMassG:0};
 for(const i of e.list())if(registry.require(i.definitionId).category==='material'){
  const d=registry.require(i.definitionId);check(i.quantity<=MAX_UNITS&&Object.keys(s.units).length+i.quantity<=MAX_UNITS,'Genesis unit cap');
  const ids=[];for(let n=0;n<i.quantity;n++){const id=`root:${i.instanceId}:${n+1}`;s.units[id]={definitionId:i.definitionId,massG:d.massG,serial:0,parents:[],shares:{[id]:d.massG},source:{instanceId:i.instanceId,revision:i.revision,ordinal:n+1,ownership:clone(e.location(i.instanceId)),lootOrigin:clone(i.lootOrigin??null)},harvestOrigin:clone(i.harvestOrigin??null)};ids.push(id);s.sourceMassG+=d.massG;}s.live[i.instanceId]=ids;
 }
 verifyState(s,registry);return s;
}
function fragment(s,id){const i=item(s,id);check(i,'Unknown item');return {id,revision:i.revision,definitionId:i.definitionId,quantity:i.quantity,condition:i.condition,ownership:clone(s.store.ownership[id]),units:clone(s.live[id]??[])};}
function input(s,x){check(exact(x,['id','revision','quantity'])&&safeInt(x.quantity,1)&&safeInt(x.revision),'Invalid exact input fragment');const f=fragment(s,x.id);check(f.revision===x.revision&&x.quantity<=f.quantity&&f.units.length===f.quantity,'Stale or untracked input');return {...x,definitionId:f.definitionId,origin:clone(item(s,x.id).harvestOrigin??null)};}
function toolSpec(s,x,policy){check(exact(x,['id','revision'])&&safeInt(x.revision),'Invalid tool fragment');const f=fragment(s,x.id);check(f.revision===x.revision&&f.definitionId===policy.definitionId&&f.quantity===1&&f.condition>=policy.minimum,'Stale or wrong tool');return {...x,...policy};}
function consume(s,x,eventId){const a=s.live[x.id];const ids=a.splice(0,x.quantity);if(!a.length)delete s.live[x.id];for(const id of ids){check(!s.spent[id],'Duplicate spend');s.spent[id]=eventId;}return ids;}
function allocate(s,parents){const pool={};for(const id of parents)for(const [r,g] of Object.entries(s.units[id].shares))pool[r]=(pool[r]??0)+g;return pool;}
function take(pool,grams){const shares={};for(const r of Object.keys(pool).sort()){const n=Math.min(pool[r],grams);if(n){shares[r]=n;pool[r]-=n;grams-=n;}if(!pool[r])delete pool[r];if(!grams)break;}check(!grams,'Unfunded output mass');return shares;}
function produce(s,registry,id,def,qty,parents,serial,pool){const ids=[];for(let n=0;n<qty;n++){const u=`unit:${serial}:${n+1}`;check(!s.units[u],'Duplicate output identity');s.units[u]={definitionId:def,massG:registry.require(def).massG,serial,parents:[...parents],shares:take(pool,registry.require(def).massG),harvestOrigin:null};ids.push(u);}s.live[id]=ids;return ids;}
function transition(registry,b,cmd,fault=()=>{}){
 check(plain(cmd)&&token(cmd.kind)&&safeInt(cmd.serial,1,MAX_EVENTS)&&cmd.serial===b.serial+1,'Invalid or replayed serial');
 const s=clone(b),serial=cmd.serial,eventId=`B06:fixture:event:${serial}`,before=[],after=[],inputs=[],outputs=[];let tool=null,lossG=0,lossShares={},world=null;
 const capture=(id)=>before.push(fragment(b,id));
 const captureAfter=(id)=>{if(item(s,id))after.push(fragment(s,id));};
 fault('before-stage');
 if(cmd.kind==='station'){
  check(exact(cmd,['kind','serial','stationRevision','reachable'])&&cmd.stationRevision===b.stationRevision&&typeof cmd.reachable==='boolean','Invalid station change');s.stationRevision++;s.reachable=cmd.reachable;
 }else if(cmd.kind==='equip-tool'){
  // P14: explicit fixture-only handoff between the P04 saw and P08 hammer.
  // The previous slot identity is required because equip does not increment item revisions.
  check(exact(cmd,['kind','serial','tool','previous'])&&exact(cmd.tool,['id','revision'])&&safeInt(cmd.tool.revision),'Invalid fixture equip command');
  const e=InventoryEngine.restore(registry,s.store,s.inventory),id=cmd.tool.id,old=e.equipment().primaryHand??null,i=e.get(id);
  check(old===cmd.previous&&old!==id&&i&&i.revision===cmd.tool.revision&&i.quantity===1&&i.condition>0&&['PZ-TOOL-007',HAMMER].includes(i.definitionId)&&e.canUse(id),'Stale or inaccessible fixture tool');
  capture(id);if(old)capture(old);ok(e.equipItem(id,'primaryHand',{swap:true}));
  Object.assign(s,snapshot(e));captureAfter(id);if(old)captureAfter(old);
  world={operation:'equip-tool',previous:old,current:id};fault('after-inventory');
 }else if(['move','split','merge','drop','pickup'].includes(cmd.kind)){
  const keys=cmd.kind==='merge'?['kind','serial','input','other']:['kind','serial','input',...(['move','drop'].includes(cmd.kind)?['destination']:[])];check(exact(cmd,keys),'Invalid move command');
  const x=input(s,cmd.input),a=x.id,e=InventoryEngine.restore(registry,s.store,s.inventory);capture(a);let r;
  if(cmd.kind==='merge'){
   const y=input(s,cmd.other);capture(y.id);check(a!==y.id&&x.quantity===item(s,a).quantity&&y.quantity===item(s,y.id).quantity,'Merge requires entire stacks');r=ok(e.mergeStacks(a,y.id));s.live[a].push(...s.live[y.id]);delete s.live[y.id];
  }else{
   if(cmd.kind==='split')r=ok(e.splitStack(a,x.quantity));
   else if(cmd.kind==='drop')r=ok(e.dropItem(a,x.quantity,cmd.destination));
   else if(cmd.kind==='pickup')r=ok(e.pickupItem(a,x.quantity));
   else {check(cmd.destination?.kind!=='world'&&s.store.ownership[a].kind!=='world','Use explicit drop/pickup');r=ok(e.transferItem(a,x.quantity,cmd.destination));}
   check(r.transferred===x.quantity,'Partial movement rejected');if(r.instanceId!==a){const u=s.live[a].splice(0,x.quantity);check(s.live[a].length>0,'Invalid split');s.live[r.instanceId]=u;}
  }
  Object.assign(s,snapshot(e));captureAfter(a);if(r.instanceId!==a)captureAfter(r.instanceId);fault('after-inventory');
 }else if(['damage-physical','repair-physical','dismantle-physical'].includes(cmd.kind)){
  const d=STRUCTURAL_POLICY,rec=s.installed[cmd.structureId],damage=cmd.kind==='damage-physical',repair=cmd.kind==='repair-physical';
  check(rec?.blueprint===PHYSICAL_BARRIER.id&&rec.live===false&&cmd.siteRevision===s.siteRevision&&cmd.structureRevision===rec.revision&&cmd.siteId===rec.siteId,'Stale physical structure or site');
  const base=['kind','serial','structureId','structureRevision','siteId','siteRevision'];
  const oldIntegrity=rec.integrity;let parents=[];
  if(damage){
   check(exact(cmd,[...base,'impactId','source','point'])&&token(cmd.impactId)&&Object.hasOwn(d.damage,cmd.source)&&Array.isArray(cmd.point)&&cmd.point.length===3&&cmd.point.every(Number.isFinite),'Invalid fixture impact');
   check(cmd.point.every((v,i)=>Math.abs(v-rec.transform.position[i])<=[.8,1,.2][i])&&cmd.point[1]>=rec.transform.position[1],'Impact outside structure envelope');
   const hits=rec.hitIds??[],globalHits=s.structuralHitIds??[];check(rec.integrity>0&&globalHits.length<d.maxHits&&!globalHits.includes(cmd.impactId),'Duplicate impact, broken structure or hit cap');s.structuralHitIds=[...globalHits,cmd.impactId];
   rec.hitIds=[...hits,cmd.impactId];rec.integrity=Math.max(0,rec.integrity-d.damage[cmd.source]);rec.phase=rec.integrity===0?'broken':rec.integrity<=40?'damaged':'intact';
   world={operation:'damage',structureId:rec.id,impactId:cmd.impactId,source:cmd.source};
  }else{
   check(exact(cmd,[...base,'inputs','tool',...(!repair?['destination']:[])])&&Array.isArray(cmd.inputs)&&new Set(cmd.inputs.map(x=>x.id)).size===cmd.inputs.length,'Invalid structural action');
   const xs=cmd.inputs.map(x=>input(s,x));xs.forEach(x=>capture(x.id));capture(cmd.tool.id);
   const counts={};for(const x of xs){check(item(s,x.id).condition>0,'Unusable repair material');counts[x.definitionId]=(counts[x.definitionId]??0)+x.quantity;}
   const t=toolSpec(s,cmd.tool,d.repair.tool);check(b.inventory.equipment.primaryHand===t.id&&!xs.some(x=>x.id===t.id),'Equip hammer');
   let specOutputs=[];
   if(repair){check(rec.integrity>0&&rec.integrity<d.maxIntegrity&&(rec.repairs??0)<d.repair.maxRepairs&&eq(counts,d.repair.inputs),'Repair not eligible or exact materials missing');}
   else{check(xs.length===0,'Dismantle does not consume loose material');const qty=rec.integrity>40?d.dismantle.healthyPlanks:d.dismantle.damagedPlanks;specOutputs=[{definitionId:PLANK,quantity:qty,destination:cmd.destination,condition:Math.max(1,rec.integrity)}];}
   const staged=InventoryEngine.stageLineageFixture(registry,s,{inputs:xs,outputs:specOutputs,tool:t},fault);
   if(repair){for(const x of xs){const a=s.live[x.id],ids=a.splice(0,x.quantity);if(!a.length)delete s.live[x.id];parents.push(...ids);}inputs.push(...parents);rec.units.push(...parents);rec.repairs=(rec.repairs??0)+1;rec.integrity=Math.min(d.maxIntegrity,rec.integrity+d.repair.gain);rec.phase='repaired';rec.accounting.repairFastenerG=(rec.accounting.repairFastenerG??0)+totalMass(parents,s.units);rec.accounting.stockG+=totalMass(parents,s.units);}
   else{parents=[...rec.units];for(const u of parents){check(!s.spent[u],'Installed fragment already spent');s.spent[u]=eventId;}inputs.push(...parents);const pool=allocate(s,parents),o=specOutputs[0],id=staged.outputIds[0];outputs.push(...produce(s,registry,id,o.definitionId,o.quantity,parents,serial,pool));lossG=totalMass(parents,s.units)-o.quantity*registry.require(o.definitionId).massG;lossShares=take(pool,lossG);check(!Object.keys(pool).length,'Unallocated dismantle mass');for(const [r,g] of Object.entries(lossShares))s.lossShares[r]=(s.lossShares[r]??0)+g;s.lossG+=lossG;delete s.installed[rec.id];s.retired[rec.id]=eventId;}
   Object.assign(s,{store:staged.store,inventory:staged.inventory});if(!repair)captureAfter(staged.outputIds[0]);xs.forEach(x=>captureAfter(x.id));captureAfter(t.id);tool={id:t.id,revisionBefore:t.revision,revisionAfter:item(s,t.id).revision,conditionBefore:item(b,t.id).condition,conditionAfter:item(s,t.id).condition};check(tool.revisionAfter===tool.revisionBefore+1&&tool.conditionAfter===tool.conditionBefore-t.wear,'Structural tool wear mismatch');world={operation:repair?'repair':'dismantle',structureId:rec.id,recipeId:cmd.kind};
  }
  if(damage||repair){rec.revision++;rec.condition=rec.integrity;rec.receiptId=eventId;rec.support=clone(d.support);}
  s.siteRevision++;world.integrityBefore=oldIntegrity;world.integrityAfter=damage||repair?rec.integrity:null;fault('after-world');
 }else{
  check(['saw','rework','install','install-physical','dismantle'].includes(cmd.kind),'Unknown lineage operation');
  const isSaw=cmd.kind==='saw',isRework=cmd.kind==='rework',isCraft=isSaw||isRework,isPhysical=cmd.kind==='install-physical',isInstall=cmd.kind==='install'||isPhysical;
  check(exact(cmd,['kind','serial','inputs','tool','stationId','stationRevision',...(isCraft?['destination']:['siteId','siteRevision','structureId',...(!isInstall?['destination']:[])])]),'Invalid transform command');
  check(cmd.stationId===FIXTURE_STATION&&cmd.stationRevision===b.stationRevision&&b.reachable,'Station changed or unreachable');
  check(Array.isArray(cmd.inputs)&&new Set(cmd.inputs.map(x=>x.id)).size===cmd.inputs.length,'Duplicate input reservation');
  const xs=cmd.inputs.map(x=>input(s,x));xs.forEach(x=>capture(x.id));capture(cmd.tool.id);
  const counts={};for(const x of xs)counts[x.definitionId]=(counts[x.definitionId]??0)+x.quantity;
  let specOutputs=[],parents=[],policy,recipeId;
  if(isCraft){const r=RESOURCE_RECIPES['saw-log-planks'];policy={definitionId:r.tool.definitionId,minimum:r.tool.minCondition,wear:r.tool.wear};
   check(xs.every(x=>item(s,x.id).condition>0),'Unusable material');
   if(isSaw){check(eq(counts,{[LOG]:1})&&xs.length===1,'Saw recipe input mismatch');recipeId=r.id;lossG=r.processLossG;specOutputs=[{definitionId:PLANK,quantity:2,destination:cmd.destination,condition:item(s,xs[0].id).condition}];}
   else {check(eq(counts,{[PLANK]:2}),'Fixture rework requires two plank units');recipeId='fixture:rework-planks';lossG=1200;specOutputs=[{definitionId:PLANK,quantity:1,destination:cmd.destination,condition:Math.min(...xs.map(x=>item(s,x.id).condition))}];}
  }
  else{
   check(cmd.siteId===(isPhysical?PHYSICAL_BARRIER.siteId:FIXTURE_SITE)&&cmd.siteRevision===s.siteRevision&&token(cmd.structureId)&&cmd.structureId===`fixture:structure:${isInstall?serial:Number(cmd.structureId.split(':').at(-1))}`,'Invalid site or structure revision');
   if(isInstall){const spec=isPhysical?physicalPolicy:installPolicy;check(!Object.hasOwn(s.installed,cmd.structureId)&&!Object.hasOwn(s.retired,cmd.structureId)&&Object.keys(s.installed).length===0&&eq(counts,spec.inputs),'Install input/site mismatch');if(isPhysical)check(xs.every(x=>item(s,x.id).condition>0)&&b.inventory.equipment.primaryHand===cmd.tool.id&&registry.require(PLANK).massG===1200&&registry.require(NAILS).massG===100,'Physical tool, material condition or mass drift');policy=spec.tool;recipeId=spec.id;}
   else {const installed=s.installed[cmd.structureId];check(xs.length===0&&installed&&!installed.blueprint&&!Object.hasOwn(s.retired,cmd.structureId),'Structure missing or already dismantled');policy=removePolicy.tool;recipeId=removePolicy.id;lossG=removePolicy.lossG;parents=[...installed.units];specOutputs=[{...removePolicy.output,destination:cmd.destination,condition:installed.condition}];}
  }
  const t=toolSpec(s,cmd.tool,policy);check(!xs.some(x=>x.id===t.id),'Tool also material');
  const staged=InventoryEngine.stageLineageFixture(registry,s,{inputs:xs,outputs:specOutputs,tool:t},fault);
  for(const x of xs){if(isInstall){const a=s.live[x.id],ids=a.splice(0,x.quantity);if(!a.length)delete s.live[x.id];parents.push(...ids);inputs.push(...ids);}else{const ids=consume(s,x,eventId);parents.push(...ids);inputs.push(...ids);}}
  if(isInstall){s.installed[cmd.structureId]={siteId:cmd.siteId,siteRevision:s.siteRevision,units:[...parents],condition:Math.min(...xs.map(x=>item(b,x.id).condition)),eventId};if(isPhysical)Object.assign(s.installed[cmd.structureId],{schema:1,id:cmd.structureId,blueprint:PHYSICAL_BARRIER.id,blueprintVersion:1,transform:{position:[...PHYSICAL_BARRIER.position],yaw:PHYSICAL_BARRIER.yaw},phase:'intact',revision:1,integrity:s.installed[cmd.structureId].condition,receiptId:eventId,accounting:clone(PHYSICAL_BARRIER.mass),live:false});s.siteRevision++;world={operation:'install',structureId:cmd.structureId};}
  if(!isCraft&&!isInstall){for(const u of parents){check(!s.spent[u],'Installed fragment already spent');s.spent[u]=eventId;}inputs.push(...parents);delete s.installed[cmd.structureId];s.retired[cmd.structureId]=eventId;s.siteRevision++;world={operation:'dismantle',structureId:cmd.structureId};}
  Object.assign(s,{store:staged.store,inventory:staged.inventory});
  const pool=allocate(s,parents);
  if(specOutputs.length){const o=specOutputs[0],id=staged.outputIds[0];outputs.push(...produce(s,registry,id,o.definitionId,o.quantity,parents,serial,pool));captureAfter(id);}
  check(totalMass(parents,s.units)=== (isInstall?totalMass(s.installed[cmd.structureId].units,s.units):totalMass(outputs,s.units)+lossG),'Recipe mass mismatch');
  if(!isInstall){lossShares=take(pool,lossG);check(Object.keys(pool).length===0,'Unallocated input mass');for(const [r,g] of Object.entries(lossShares))s.lossShares[r]=(s.lossShares[r]??0)+g;}
  s.lossG+=lossG;xs.forEach(x=>captureAfter(x.id));captureAfter(t.id);tool={id:t.id,revisionBefore:t.revision,revisionAfter:item(s,t.id).revision,conditionBefore:item(b,t.id).condition,conditionAfter:item(s,t.id).condition};
  check(tool.revisionAfter===tool.revisionBefore+1&&tool.conditionAfter===tool.conditionBefore-t.wear,'Tool mutation mismatch');world={...world,recipeId};
  fault('after-world');
 }
 s.serial=serial;const balance=verifyState(s,registry);fault('before-publish');
 return {state:s,receipt:{eventId,serial,command:clone(cmd),before,after,inputs,outputs,lossG,lossShares,tool,world,balance}};
}
// Replay compares exact canonical receipts AND final authoritative snapshots. The genesis must be trusted separately.
export function validateLineageFixture(registry,genesis,schema,saved){
 check(exact(saved,['schema','scope','events','state'])&&saved.schema===LINEAGE_SCHEMA&&saved.scope==='B06-P02-fixture-only'&&Array.isArray(saved.events)&&saved.events.length<=MAX_EVENTS,'Invalid lineage envelope');
 let s=initial(registry,genesis,schema);
 for(const r of saved.events){const next=transition(registry,s,r.command);check(eq(r,next.receipt),'Forged or altered lineage receipt');s=next.state;}
 check(eq(saved.state,s),'Lineage snapshot differs from authoritative replay');return verifyState(s,registry);
}
export function createLineageFixture(registry,genesis,schema,saved){
 const trusted=deepFreeze(clone(genesis));let state=initial(registry,trusted,schema),events=[],pending=null,busy=false;const listeners=new Set();
 if(saved){validateLineageFixture(registry,trusted,schema,saved);state=clone(saved.state);events=clone(saved.events);}
 const snap=()=>clone({schema:LINEAGE_SCHEMA,scope:'B06-P02-fixture-only',events,state});
 const begin=cmd=>{check(!busy&&!pending,'Fixture transaction busy');check(cmd?.serial===state.serial+1,'Stale reservation serial');const ticket=Symbol('lineage-reservation');pending={ticket,cmd:clone(cmd),serial:state.serial};return ticket;};
 const commit=(ticket,inject=null)=>{if(busy||!pending||ticket!==pending.ticket)return {ok:false,reason:'Invalid fixture reservation'};const p=pending;pending=null;busy=true;
  try{check(p.serial===state.serial&&events.length<MAX_EVENTS,'Stale reservation or ledger capacity');check(inject===null||FAULT_STAGES.includes(inject),'Unknown fault stage');const n=transition(registry,state,p.cmd,stage=>{if(stage===inject)throw Error('Injected '+stage);});
   // Single publish boundary; all inventory and world data were staged privately, no external effects before this point.
   const nextEvents=[...events,n.receipt];state=n.state;events=nextEvents;for(const cb of listeners)try{cb(clone(n.receipt));}catch{}return {ok:true,receipt:clone(n.receipt)};
  }catch(e){return {ok:false,reason:e.message};}finally{busy=false;}};
 return Object.freeze({preview:cmd=>{try{if(busy||pending||events.length>=MAX_EVENTS)throw Error('Fixture transaction busy or ledger capacity');transition(registry,state,clone(cmd));return {ok:true};}catch(e){return {ok:false,reason:e.message};}},snapshot:snap,balance:()=>verifyState(state,registry),begin,commit,cancel:ticket=>{if(pending?.ticket!==ticket)return false;pending=null;return true;},subscribe:cb=>{check(typeof cb==='function','Invalid listener');listeners.add(cb);return ()=>listeners.delete(cb);},validate:()=>validateLineageFixture(registry,trusted,schema,snap())});
}

// B06-P04: one existing ActionRunner, detached fixture only. The lineage snapshot is
// authoritative; the private engine projection supplies reservations and access checks.
export const TIMED_CRAFT_ACTION='fixture:b06:craft';
export const CRAFT_REASONS=deepFreeze({BUSY:'Another action is active',CONTEXT:'Crafting interrupted',STALE:'Reserved item or station changed',TOOL:'Equip the selected usable hand saw',INPUT:'Exact accessible raw log required',CAPACITY:'No eligible carried storage or approved world placement',INVALID:'Invalid fixture craft request',CANCELLED:'Crafting cancelled'});
export function createTimedCraftFixture(registry,genesis,schema,saved){
 const catalog=createB06RecipeRegistry(registry),recipe=catalog.recipes[0];
 const lineage=createLineageFixture(registry,genesis,schema,saved);let engine,runner,planned=null,fault=null,committing=false;
 let context={moving:false,damaged:false,paused:false,focused:true,reachable:true,toolChanged:false};
 const bad=(code,detail)=>({ok:false,code,reason:CRAFT_REASONS[code]??detail,detail:detail??null});
 const ok=()=>({ok:true});const state=()=>lineage.snapshot().state;
 const ready=()=>!context.moving&&!context.damaged&&!context.paused&&context.focused&&context.reachable&&!context.toolChanged;
 const baseCheck=(p,e)=>{
  if(!ready())return bad('CONTEXT');
  if(!plain(p)||p.recipeId!==recipe.id||!exact(p,['recipeId','id','inputRevision','quantity','toolId','toolRevision','stationId','stationRevision','destination'])||p.quantity!==recipe.inputs[0].quantity||p.id===p.toolId||!safeInt(p.inputRevision)||!safeInt(p.toolRevision))return bad('INVALID');
  const i=e.get(p.id),t=e.get(p.toolId);
  if(!i||i.definitionId!==recipe.inputs[0].definitionId||i.quantity<p.quantity||i.condition<=0||!e.canUse(p.id))return bad('INPUT');
  if(!t||t.definitionId!==recipe.tool.definitionId||t.quantity!==1||t.condition<recipe.tool.minCondition||e.equipment().primaryHand!==p.toolId||!e.canUse(p.toolId))return bad('TOOL');
  if(i.revision!==p.inputRevision||t.revision!==p.toolRevision||p.stationId!==FIXTURE_STATION||p.stationRevision!==planned?.stationRevision||!planned.reachable)return bad('STALE');
  return ok();
 };
 const choose=(p,e)=>{
  const v=baseCheck(p,e);if(!v.ok)return v;
  const eligible=destination=>{if(!e.canStoreCarried(destination))return false;let id=destination.kind==='player'?'player:main':destination.id;const seen=new Set();while(id){if(seen.has(id)||id==='player:overflow')return false;seen.add(id);const c=e.container(id);if(!c)return false;if(seen.size===1&&['overflow','carry','mount'].includes(c.type))return false;const l=c.ownerItemId?e.location(c.ownerItemId):null;id=l?.kind==='container'?l.id:l?.kind==='player'?'player:main':null;}return true;};
  if(!eligible(p.destination))return bad('CAPACITY','Selected destination inaccessible');
  const candidates=[p.destination,{kind:'player'},...e.personalContainers().filter(c=>c&&eligible({kind:'container',id:c.containerId})).map(c=>({kind:'container',id:c.containerId}))].filter(eligible);
  const seen=new Set();let last;
  for(const destination of candidates){const key=canonical(destination);if(seen.has(key))continue;seen.add(key);
   const cmd={kind:'saw',serial:planned.serial+1,inputs:[{id:p.id,revision:p.inputRevision,quantity:p.quantity}],tool:{id:p.toolId,revision:p.toolRevision},stationId:p.stationId,stationRevision:p.stationRevision,destination};
   const preview=lineage.preview(cmd);if(preview.ok)return {ok:true,cmd};last=preview.reason;
   if(!/^(Container capacity exceeded|Container rejects item|Carrying limit exceeded|Fixture output destination inaccessible)/.test(last))return bad('INVALID',last);
  }
  // P01 approves no world placement. Never invent a drop adapter or silently consume inputs.
  return bad('CAPACITY',last);
 };
 const build=()=>{planned=state();engine=InventoryEngine.restore(registry,planned.store,planned.inventory);const actions=createItemActions(registry);
  actions.register(TIMED_CRAFT_ACTION,{duration:()=>recipe.seconds,resources:p=>[p.id,p.toolId],targetStamp:()=>planned.serial+':'+planned.stationRevision,
   validate:(p,e)=>choose(p,e),whilePending:(p,e)=>baseCheck(p,e),execute:(p,e)=>{const v=choose(p,e);if(!v.ok)return v;committing=true;try{return lineage.commit(lineage.begin(v.cmd),fault);}finally{committing=false;}}});
  runner=new ActionRunner(engine,actions);
 };
 build();
 const cancel=()=>{if(committing)return bad('BUSY');if(!runner.active)return {ok:false,code:'CANCELLED',reason:'No active action'};runner.cancel();fault=null;return {ok:true,cancelled:true,code:'CANCELLED'};};
 return Object.freeze({
  start(p){if(committing||runner.active)return bad('BUSY');build();return runner.start(TIMED_CRAFT_ACTION,p);},
  tick(dt){if(committing)return bad('BUSY');const result=runner.tick(dt);if(result){fault=null;build();}return result;},
  cancel,active:()=>runner.active,snapshot:()=>lineage.snapshot(),balance:()=>lineage.balance(),validate:()=>lineage.validate(),subscribe:cb=>lineage.subscribe(cb),
  // Save contains only committed state, never a ticket. Restoring this snapshot starts idle.
  save:()=>lineage.snapshot(),
  setContext(patch){if(committing||!plain(patch)||Object.entries(patch).some(([k,v])=>!Object.hasOwn(context,k)||typeof v!=='boolean'))return bad('INVALID');context={...context,...patch};if(!ready()&&runner.active){cancel();return bad('CONTEXT');}return ok();},
  station(reachable){if(committing||typeof reachable!=='boolean')return bad('INVALID');if(runner.active)cancel();const s=state();const result=lineage.commit(lineage.begin({kind:'station',serial:s.serial+1,stationRevision:s.stationRevision,reachable}));build();return result;},
  // Fixture-only external mutation; cancels the action before the existing ledger changes ownership.
  move(cmd){if(committing||!['move','split','merge','drop','pickup','equip-tool'].includes(cmd?.kind))return bad('INVALID');if(runner.active)cancel();try{const result=lineage.commit(lineage.begin(cmd));build();return result;}catch(e){return bad('INVALID',e.message);}},
  injectFault(stage){if(committing||!FAULT_STAGES.includes(stage))return bad('INVALID');fault=stage;return ok();},live:false
 });
}

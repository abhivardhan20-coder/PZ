// B06-P02. Isolated, bounded, replay-validated sidecar. No host import or live authorization.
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
 }else{
  check(['saw','rework','install','dismantle'].includes(cmd.kind),'Unknown lineage operation');
  const isSaw=cmd.kind==='saw',isRework=cmd.kind==='rework',isCraft=isSaw||isRework,isInstall=cmd.kind==='install';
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
   check(cmd.siteId===FIXTURE_SITE&&cmd.siteRevision===s.siteRevision&&token(cmd.structureId)&&cmd.structureId===`fixture:structure:${isInstall?serial:Number(cmd.structureId.split(':').at(-1))}`,'Invalid site or structure revision');
   if(isInstall){check(!Object.hasOwn(s.installed,cmd.structureId)&&!Object.hasOwn(s.retired,cmd.structureId)&&Object.keys(s.installed).length===0&&eq(counts,installPolicy.inputs),'Install input/site mismatch');policy=installPolicy.tool;recipeId=installPolicy.id;}
   else {const installed=s.installed[cmd.structureId];check(xs.length===0&&installed&&!Object.hasOwn(s.retired,cmd.structureId),'Structure missing or already dismantled');policy=removePolicy.tool;recipeId=removePolicy.id;lossG=removePolicy.lossG;parents=[...installed.units];specOutputs=[{...removePolicy.output,destination:cmd.destination,condition:installed.condition}];}
  }
  const t=toolSpec(s,cmd.tool,policy);check(!xs.some(x=>x.id===t.id),'Tool also material');
  const staged=InventoryEngine.stageLineageFixture(registry,s,{inputs:xs,outputs:specOutputs,tool:t},fault);
  for(const x of xs){if(isInstall){const a=s.live[x.id],ids=a.splice(0,x.quantity);if(!a.length)delete s.live[x.id];parents.push(...ids);inputs.push(...ids);}else{const ids=consume(s,x,eventId);parents.push(...ids);inputs.push(...ids);}}
  if(isInstall){s.installed[cmd.structureId]={siteId:cmd.siteId,siteRevision:s.siteRevision,units:[...parents],condition:Math.min(...xs.map(x=>item(b,x.id).condition)),eventId};s.siteRevision++;world={operation:'install',structureId:cmd.structureId};}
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
 return Object.freeze({snapshot:snap,balance:()=>verifyState(state,registry),begin,commit,cancel:ticket=>{if(pending?.ticket!==ticket)return false;pending=null;return true;},subscribe:cb=>{check(typeof cb==='function','Invalid listener');listeners.add(cb);return ()=>listeners.delete(cb);},validate:()=>validateLineageFixture(registry,trusted,schema,snap())});
}

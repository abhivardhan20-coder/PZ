// B05-P08: disabled live contract. No world station is registered by this module.
import {deepFreeze, safeInt, token, plain} from 'pz/item-registry.mjs';
export const PROCESSING_STATION = 'fixture:P08:wood-processing';
export const PROCESSING_BLOCKER = 'BLOCKED: no approved Hillview woodworking station or verified live log supply';
export const MATERIAL_TAGS = deepFreeze({
 'PZ-MAT-VEG-001':['wood','raw','branch'], 'PZ-MAT-VEG-002':['wood','raw','log'],
 'PZ-MAT-VEG-003':['raw','bamboo'], 'PZ-MAT-VEG-004':['raw','fibre'], 'PZ-MAT-001':['wood','finished','plank']
});
export const materialTags = id => Object.hasOwn(MATERIAL_TAGS,id) ? MATERIAL_TAGS[id] : Object.freeze([]);
export const RESOURCE_RECIPES = deepFreeze({'saw-log-planks':{
 id:'saw-log-planks',status:'BLOCKED',reason:PROCESSING_BLOCKER,station:'wood-processing',seconds:6,
 input:{definitionId:'PZ-MAT-VEG-002',quantity:1,massG:3000},
 output:{definitionId:'PZ-MAT-001',quantity:2,massG:2400},
 tool:{definitionId:'PZ-TOOL-007',capability:'cutting',minCondition:10,wear:3},
 processLossG:600,byproducts:[],ledgerPolicy:'fictional sawdust/offcuts; not spawned'
}});
const bad=reason=>({ok:false,reason});
export function recipeEligibility(id,definitionId){const recipe=Object.hasOwn(RESOURCE_RECIPES,id)?RESOURCE_RECIPES[id]:null;return deepFreeze({eligible:!!recipe&&recipe.input.definitionId===definitionId,live:false,reason:PROCESSING_BLOCKER});}
export function validateProcessingDefinitions(registry){for(const r of Object.values(RESOURCE_RECIPES)){
 const i=registry.require(r.input.definitionId),o=registry.require(r.output.definitionId),t=registry.require(r.tool.definitionId);
 if(!i.components.crafting||!o.components.crafting||!t.components.tool?.capabilities.includes(r.tool.capability)||!t.durability.enabled||t.durability.max<r.tool.minCondition||r.tool.minCondition<r.tool.wear||!safeInt(r.input.quantity,1,i.maxStack)||!safeInt(r.output.quantity,1,o.maxStack)||i.massG*r.input.quantity!==r.input.massG||o.massG*r.output.quantity!==r.output.massG||!safeInt(r.processLossG)||r.input.massG!==r.output.massG+r.processLossG||r.byproducts.length)throw Error('Resource recipe definition drift');
 }return true;}
// The caller must provide the engine-owned station; an arbitrary caller-supplied world target is never sufficient.
export function planResourceProcessing(engine,registry,p,station){
 if(!station)return bad(PROCESSING_BLOCKER);
 if(!plain(p)||!Object.hasOwn(RESOURCE_RECIPES,p.recipeId))return bad('Unknown resource recipe');
 const r=RESOURCE_RECIPES[p.recipeId];
 if(station.id!==PROCESSING_STATION||p.stationId!==station.id||station.capability!==r.station||!station.reachable||!safeInt(station.revision)||p.stationRevision!==station.revision)return bad('Processing station unavailable or changed');
 if(!token(p.id)||!token(p.toolId)||p.id===p.toolId||!safeInt(p.inputRevision)||!safeInt(p.toolRevision))return bad('Exact resource and tool revisions required');
 const i=engine.get(p.id),t=engine.get(p.toolId);
 if(!i||!engine.canUse(p.id)||i.definitionId!==r.input.definitionId||i.quantity<r.input.quantity||i.condition<=0||i.revision!==p.inputRevision)return bad('Raw log unavailable or changed');
 if(i.harvestOrigin)return bad('Live harvest transformation receipt not approved; synthetic inputs only');
 if(!t||!engine.canUse(p.toolId)||t.definitionId!==r.tool.definitionId||t.quantity!==1||t.revision!==p.toolRevision||t.condition<r.tool.minCondition||!registry.require(t.definitionId).components.tool?.capabilities.includes(r.tool.capability))return bad('Usable hand saw required');
 const destination=p.destination??{kind:'player'};
 if(!engine.canStoreCarried(destination))return bad('Choose accessible carried destination');
 validateProcessingDefinitions(registry);
 const eventId=[r.id,p.id,p.inputRevision,p.toolId,p.toolRevision].join(':');
 return {ok:true,recipe:r,item:i,tool:t,destination,eventId,stationRevision:station.revision};
}
export function processingReceipt(plan,outputId){const {recipe:r,item,tool,eventId,stationRevision}=plan;return deepFreeze({eventId,recipeId:r.id,inputId:item.instanceId,inputRevision:item.revision,inputUnits:r.input.quantity,inputMassG:r.input.massG,outputId,outputUnits:r.output.quantity,outputMassG:r.output.massG,processLossG:r.processLossG,toolId:tool.instanceId,toolRevision:tool.revision,conditionBefore:tool.condition,conditionAfter:tool.condition-r.tool.wear,stationId:PROCESSING_STATION,stationRevision});}
export function validateFixtureReceipts(rows){if(!Array.isArray(rows))throw Error('Invalid fixture receipts');const seen=new Set(),outputs=new Set();const r=RESOURCE_RECIPES['saw-log-planks'];for(const row of rows){if(!plain(row)||Object.keys(row).length!==16||row.recipeId!==r.id||!/^item-[1-9]\d*$/.test(row.inputId)||!/^item-[1-9]\d*$/.test(row.toolId)||!/^item-[1-9]\d*$/.test(row.outputId)||new Set([row.inputId,row.toolId,row.outputId]).size!==3||!safeInt(row.inputRevision)||!safeInt(row.toolRevision)||!safeInt(row.stationRevision)||row.stationId!==PROCESSING_STATION||row.eventId!==[r.id,row.inputId,row.inputRevision,row.toolId,row.toolRevision].join(':')||seen.has(row.eventId)||outputs.has(row.outputId)||row.inputUnits!==r.input.quantity||row.outputUnits!==r.output.quantity||row.inputMassG!==r.input.massG||row.outputMassG!==r.output.massG||row.processLossG!==r.processLossG||!Number.isFinite(row.conditionBefore)||row.conditionBefore<r.tool.minCondition||row.conditionBefore>100||row.conditionAfter!==row.conditionBefore-r.tool.wear)throw Error('Invalid or repeated processing receipt');seen.add(row.eventId);outputs.add(row.outputId);}return true;}

// B06-P03: read-only recipe metadata. Live actions, loot and save schema are unchanged.
export const B06_MATERIAL_IDS=deepFreeze(['PZ-MAT-001','PZ-MAT-002','PZ-MAT-003','PZ-MAT-004','PZ-MAT-005','PZ-MAT-006','PZ-MAT-VEG-001','PZ-MAT-VEG-002','PZ-MAT-VEG-003','PZ-MAT-VEG-004']);
const saw=RESOURCE_RECIPES['saw-log-planks'];
export const B06_RECIPES=deepFreeze([{id:saw.id,version:1,enabled:false,disabledReason:saw.reason+'; B06 lineage is fixture-only',inputs:[{...saw.input}],outputs:[{...saw.output}],byproducts:[],lossG:saw.processLossG,lossReason:saw.ledgerPolicy,seconds:saw.seconds,tool:{...saw.tool},stamina:{mode:'baseline-no-extra-charge',cost:0},station:saw.station,portable:false,access:'exact-revision-accessible-input-tool-and-carried-destination',provenance:'P02-atomic-lineage-required'}]);
const exactKeys=(v,keys)=>plain(v)&&Object.keys(v).length===keys.length&&keys.every(k=>Object.hasOwn(v,k));
const requireB06=(condition,message)=>{if(!condition)throw Error('B06 recipe: '+message);};
const safeSum=(a,b)=>{const n=a+b;requireB06(safeInt(n),'arithmetic overflow');return n;};
export function validateB06Recipes(registry,rows=B06_RECIPES){
 requireB06(Array.isArray(rows)&&rows.length<=4,'invalid recipe count');
 const ids=new Set(),edges=new Map();
 const quantities=(list,allowEmpty=false)=>{
  requireB06(Array.isArray(list)&&(allowEmpty||list.length>0)&&list.length<=10,'invalid fragments');
  const seen=new Set();let mass=0,volume=0;
  for(const f of list){requireB06(exactKeys(f,['definitionId','quantity','massG'])&&B06_MATERIAL_IDS.includes(f.definitionId)&&!seen.has(f.definitionId),'noncanonical or duplicate fragment');seen.add(f.definitionId);
   const d=registry.require(f.definitionId);requireB06(d.id===f.definitionId&&d.category==='material'&&!!d.components.crafting&&safeInt(f.quantity,1,d.maxStack)&&safeInt(f.massG,1)&&d.massG*f.quantity===f.massG,'definition or mass mismatch');mass=safeSum(mass,f.massG);volume=safeSum(volume,d.volumeMl*f.quantity);
  }return {mass,volume,ids:seen};
 };
 const totals=[];
 for(const r of rows){requireB06(exactKeys(r,['id','version','enabled','disabledReason','inputs','outputs','byproducts','lossG','lossReason','seconds','tool','stamina','station','portable','access','provenance'])&&token(r.id)&&!ids.has(r.id)&&safeInt(r.version,1,65535)&&r.enabled===false&&typeof r.disabledReason==='string'&&r.disabledReason.trim().length>0,'invalid identity or live flag');ids.add(r.id);
  requireB06(safeInt(r.seconds,1,3600)&&safeInt(r.lossG)&&typeof r.lossReason==='string'&&(r.lossG===0||r.lossReason.trim().length>0)&&token(r.station)&&typeof r.portable==='boolean'&&r.access==='exact-revision-accessible-input-tool-and-carried-destination'&&r.provenance==='P02-atomic-lineage-required','invalid process contract');
  requireB06(exactKeys(r.stamina,['mode','cost'])&&r.stamina.mode==='baseline-no-extra-charge'&&r.stamina.cost===0,'stamina policy must match existing fixture; no live charge is authorized');
  requireB06(exactKeys(r.tool,['definitionId','capability','minCondition','wear'])&&token(r.tool.capability),'invalid tool');const t=registry.require(r.tool.definitionId);
  requireB06(t.id===r.tool.definitionId&&t.category==='tool'&&t.durability.enabled&&t.components.tool?.capabilities.includes(r.tool.capability)&&safeInt(r.tool.minCondition,1,t.durability.max)&&safeInt(r.tool.wear,1,r.tool.minCondition),'noncanonical tool/capability/wear');
  const a=quantities(r.inputs),b=quantities(r.outputs),c=quantities(r.byproducts,true);requireB06([...b.ids].every(x=>!c.ids.has(x))&&a.mass===safeSum(safeSum(b.mass,c.mass),r.lossG),'mass not conserved or duplicate output');
  for(const x of a.ids){if(!edges.has(x))edges.set(x,new Set());for(const y of [...b.ids,...c.ids])edges.get(x).add(y);}
  totals.push({id:r.id,inputMassG:a.mass,outputMassG:b.mass,byproductMassG:c.mass,lossG:r.lossG,inputVolumeMl:a.volume,outputVolumeMl:safeSum(b.volume,c.volume)});
 }
 // Conservative portable-recipe DAG: reject even lossy cycles; salvage is a separate ownership operation.
 const visiting=new Set(),done=new Set();function visit(x){requireB06(!visiting.has(x),'circular recipe graph');if(done.has(x))return;visiting.add(x);for(const y of edges.get(x)??[])visit(y);visiting.delete(x);done.add(x);}for(const x of edges.keys())visit(x);
 return deepFreeze(totals);
}
export function createB06RecipeRegistry(registry){validateProcessingDefinitions(registry);const totals=validateB06Recipes(registry);const tools=['PZ-TOOL-002','PZ-TOOL-007','PZ-TOOL-001'].map(id=>{const d=registry.require(id);return {id,capabilities:[...d.components.tool.capabilities],aliases:Object.keys(registry.aliases()).filter(a=>registry.aliases()[a]===id),massG:d.massG,volumeMl:d.volumeMl};});
 requireB06(materialTags('PZ-MAT-VEG-001').includes('branch')&&materialTags('PZ-MAT-VEG-002').includes('log')&&materialTags('PZ-MAT-001').includes('plank')&&materialTags('PZ-MAT-001').includes('finished')&&!materialTags('PZ-MAT-001').includes('raw'),'material processing tags drift');
 const materials=B06_MATERIAL_IDS.map(id=>{const d=registry.require(id);requireB06(d.id===id&&d.category==='material'&&!!d.components.crafting,'material drift');return {id,massG:d.massG,volumeMl:d.volumeMl,maxStack:d.maxStack,tags:[...d.tags],processingTags:[...materialTags(id)]};});
 requireB06(registry.require('W007').id==='PZ-TOOL-002'&&registry.require('W001').id==='PZ-TOOL-001'&&registry.require('crowbar').id==='PZ-TOOL-001'&&tools[0].capabilities.includes('hammering')&&tools[1].capabilities.includes('cutting')&&tools[2].capabilities.includes('prying'),'tool or alias drift');
 return deepFreeze({schema:1,recipes:B06_RECIPES,totals,materials,tools,live:false});
}

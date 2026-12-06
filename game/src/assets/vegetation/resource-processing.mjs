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

// B05-P01: immutable metadata and pure state validation. No actions, gameplay writes or save changes.
import {deepFreeze,plain,safeInt,finite,token,canonical,clone,jsonData} from 'pz/item-registry.mjs';
import {AUTHORED_TARGET_ROWS} from 'pz/vegetation-authored.mjs';
const exact=(o,keys)=>plain(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const unique=(a,allowed)=>Array.isArray(a)&&a.every(x=>allowed.includes(x))&&new Set(a).size===a.length;
const check=(ok,message)=>{if(!ok)throw Error(message);};
export const RESOURCE_DEFINITIONS=deepFreeze([
 ['001','Raw branch',300,750,8,'branch','whole branch'],['002','Raw log section',3000,6500,1,'log','whole log section'],['003','Bamboo segment',450,1300,6,'bamboo','whole cut segment'],['004','Plant fibre bundle',120,450,10,'fibre','whole bundle']
].map(([suffix,name,massG,volumeMl,maxStack,key,unit])=>({id:'PZ-MAT-VEG-'+suffix,name,category:'material',subcategory:'raw-vegetation',massG,volumeMl,maxStack,tags:['material','raw-vegetation',key],components:{crafting:{}},visual:{modelId:'veg-'+key,iconId:'veg-'+key,assetStatus:'procedural-p07'},description:'Raw vegetation resource; '+unit+'. Harvest activation deferred.'})));
const RESOURCE_IDS=RESOURCE_DEFINITIONS.map(d=>d.id);
export const TOOL_RULES=deepFreeze({
 'PZ-WEAPON-003':{capabilities:['chopping','collection'],targetKinds:['tree'],actions:['chop','fell','collect']},
 'PZ-WEAPON-012':{capabilities:['chopping','collection'],targetKinds:['tree'],actions:['chop','fell','collect']},
 'PZ-TOOL-007':{capabilities:['cutting','collection'],targetKinds:['tree'],actions:['process']},
 'PZ-WEAPON-011':{capabilities:['cutting','collection'],targetKinds:['bamboo'],actions:['collect']},
 'PZ-WEAPON-013':{capabilities:['digging','collection'],targetKinds:['ground'],actions:['collect']},
 'PZ-WEAPON-018':{capabilities:['digging','collection'],targetKinds:['ground'],actions:['collect']}
});
export function appendVegetationDefinitions(registry){
 for(const [id,rule] of Object.entries(TOOL_RULES)){const d=registry.require(id);check(rule.capabilities.every(c=>d.components.tool?.capabilities.includes(c)),'Missing inherited tool capability '+id);}
 for(const d of RESOURCE_DEFINITIONS)check(!registry.get(d.id),'Resource ID collision '+d.id);
 for(const d of RESOURCE_DEFINITIONS)registry.register(d);
 return registry;
}
export const TARGET_KINDS=Object.freeze(['tree','snag','bamboo','ground']);
export const LIFECYCLES=Object.freeze(['standing','damaged','felled','depleted']);
export const TARGET_ACTIONS=Object.freeze(['chop','fell','collect']);
export const MAX_PROGRESS=10000;
const variants={woodland:['mature','young','sapling'],pine:['healthy','dying','broken'],bamboo:['clump'],ground:['collection']};
const actionsByKind={tree:TARGET_ACTIONS,snag:['collect'],bamboo:['collect'],ground:['collect']};
const resourcesByKind={tree:RESOURCE_IDS.slice(0,2),snag:RESOURCE_IDS.slice(0,2),bamboo:[RESOURCE_IDS[2]],ground:[RESOURCE_IDS[3]]};
const originKeys=['sourceId','family','variant','seed','root','supportY','heightM','scale','yaw','near','far','colliderId'];
const defKeys=['id','kind','origin','permission','approvedCapabilities','proposedCapabilities','yieldCaps','approvedPoseIds','gate'];
const stateKeys=['schema','targetId','origin','approvedCapabilities','lifecycle','progress','remainingYield','revision','lastEventSerial','poseId'];
function validateDefinition(d){
 check(exact(d,defKeys)&&jsonData(d)&&token(d.id)&&TARGET_KINDS.includes(d.kind)&&['protected','candidate','approved'].includes(d.permission),'Invalid target definition');
 const o=d.origin;check(exact(o,originKeys)&&safeInt(o.sourceId)&&safeInt(o.seed,0,0xffffffff)&&Object.hasOwn(variants,o.family)&&variants[o.family].includes(o.variant)&&Array.isArray(o.root)&&o.root.length===3&&o.root.every(Number.isFinite)&&Number.isFinite(o.supportY)&&finite(o.heightM,0,100)&&finite(o.scale,.00001,100)&&Number.isFinite(o.yaw)&&token(o.near)&&token(o.far)&&(o.colliderId===null||token(o.colliderId)),'Invalid target origin');
 check((d.kind==='snag'&&o.family==='pine'&&o.variant==='broken')||(d.kind==='tree'&&['woodland','pine'].includes(o.family)&&o.variant!=='broken')||(d.kind==='bamboo'&&o.family==='bamboo')||(d.kind==='ground'&&o.family==='ground'),'Kind and origin mismatch');
 check(unique(d.proposedCapabilities,actionsByKind[d.kind])&&unique(d.approvedCapabilities,d.proposedCapabilities)&&Array.isArray(d.approvedPoseIds)&&d.approvedPoseIds.every(token)&&new Set(d.approvedPoseIds).size===d.approvedPoseIds.length&&typeof d.gate==='string','Invalid target permissions');
 check(plain(d.yieldCaps)&&Object.entries(d.yieldCaps).every(([id,n])=>resourcesByKind[d.kind].includes(id)&&safeInt(n,1,10000)),'Invalid yield caps');
 check(d.permission==='approved'||(d.approvedCapabilities.length===0&&d.approvedPoseIds.length===0),'Unapproved target capabilities');
 check(d.permission!=='protected'||(!d.proposedCapabilities.length&&!Object.keys(d.yieldCaps).length),'Protected target yield');
 check(d.permission!=='approved'||d.approvedCapabilities.length>0,'Empty active approval');
 check(!d.approvedCapabilities.includes('collect')||sum(d.yieldCaps)>0,'Collection requires finite yield');
 check(!d.approvedCapabilities.includes('fell')||(d.approvedCapabilities.includes('chop')&&sum(d.yieldCaps)>0&&d.approvedPoseIds.length>0),'Felling requires approved pose and damage/yield contract');
 check(!d.approvedPoseIds.length||d.approvedCapabilities.includes('fell'),'Unexpected pose approval');
 return true;
}
const initial=d=>deepFreeze({schema:1,targetId:d.id,origin:clone(d.origin),approvedCapabilities:[...d.approvedCapabilities],lifecycle:'standing',progress:0,remainingYield:clone(d.yieldCaps),revision:0,lastEventSerial:0,poseId:null});
const sum=o=>Object.values(o).reduce((a,b)=>a+b,0);
// P12: cache canonical strings only for the deeply frozen schema definition.
// Every incoming record still passes the original complete validation.
const canonicalDefinitions=new WeakMap();
function definitionKeys(d){let v=canonicalDefinitions.get(d);if(!v){v={origin:canonical(d.origin),capabilities:canonical(d.approvedCapabilities),initial:canonical(initial(d)),yieldKeys:Object.keys(d.yieldCaps)};canonicalDefinitions.set(d,v);}return v;}
function validateState(d,s){const keys=definitionKeys(d);
 check(exact(s,stateKeys)&&jsonData(s)&&s.schema===1&&s.targetId===d.id&&canonical(s.origin)===keys.origin&&canonical(s.approvedCapabilities)===keys.capabilities&&LIFECYCLES.includes(s.lifecycle)&&safeInt(s.progress,0,MAX_PROGRESS)&&safeInt(s.revision)&&safeInt(s.lastEventSerial,s.revision)&&plain(s.remainingYield)&&exact(s.remainingYield,keys.yieldKeys)&&Object.entries(s.remainingYield).every(([id,n])=>safeInt(n,0,d.yieldCaps[id])),'Invalid vegetation state');
 if(d.permission!=='approved'){check(canonical(s)===keys.initial,'Inactive target cannot change');return true;}
 check((s.revision===0)===(s.lastEventSerial===0),'Invalid initial event serial');
 if(s.revision===0)check(canonical(s)===keys.initial,'Invalid initial state');
 const remaining=sum(s.remainingYield),cap=sum(d.yieldCaps);
 if(d.kind==='tree'){
  if(s.lifecycle==='standing'||s.lifecycle==='damaged')check(s.poseId===null&&remaining===cap&&(s.lifecycle==='standing'?s.progress===0:s.progress>0&&s.progress<MAX_PROGRESS&&d.approvedCapabilities.includes('chop')),'Invalid standing/damaged tree');
  else check(s.progress===MAX_PROGRESS&&d.approvedCapabilities.includes('fell')&&d.approvedPoseIds.includes(s.poseId)&&(s.lifecycle==='depleted'?remaining===0:remaining>0),'Invalid felled tree state');
 }else{
  check(s.poseId===null&&s.progress===0&&['standing','depleted'].includes(s.lifecycle)&&(s.lifecycle==='depleted'?remaining===0&&cap>0&&d.approvedCapabilities.includes('collect'):remaining>0||cap===0),'Invalid collection state');
 }
 return true;
}
// Independent schemas are useful for synthetic future-state tests; the authored production schema is frozen and never activates here.
export function createVegetationSchema(rows){
 check(Array.isArray(rows),'Invalid target list');const map=new Map(),sources=new Set(),colliders=new Set();
 for(const input of rows){validateDefinition(input);const o=input.origin;check(!map.has(input.id)&&!sources.has(o.sourceId)&&(o.colliderId===null||!colliders.has(o.colliderId)),'Duplicate target/source/collider ID '+input.id);map.set(input.id,deepFreeze(clone(input)));sources.add(o.sourceId);if(o.colliderId!==null)colliders.add(o.colliderId);}
 const requireTarget=id=>{const d=map.get(id);check(d,'Unknown authored target '+id);return d;};
 const toolAllowed=(id,toolId,action,{provisional=false}={})=>{
  const d=map.get(id),rule=Object.hasOwn(TOOL_RULES,toolId)?TOOL_RULES[toolId]:null;
  if(!d||!rule||!rule.targetKinds.includes(d.kind)||!rule.actions.includes(action))return false;
  if(action==='process')return provisional&&d.permission==='candidate'; // station/recipe validation reserved for P08
  return provisional?d.permission!=='protected'&&d.proposedCapabilities.includes(action):d.permission==='approved'&&d.approvedCapabilities.includes(action);
 };
 const definitions=Object.freeze([...map.values()]);
 return Object.freeze({list:()=>definitions,get:requireTarget,initial:id=>initial(requireTarget(id)),validate:(id,s)=>validateState(requireTarget(id),s),toolAllowed,
 validateTransition(id,before,after,{action,toolId}={}){
  const d=requireTarget(id);validateState(d,before);validateState(d,after);check(toolAllowed(id,toolId,action),'Tool or target not approved');
  check(after.revision===before.revision+1&&after.lastEventSerial>before.lastEventSerial&&after.progress>=before.progress&&Object.keys(d.yieldCaps).every(k=>after.remainingYield[k]<=before.remainingYield[k]),'Invalid event order or resource increase');
  const sameYield=canonical(before.remainingYield)===canonical(after.remainingYield);
  if(action==='chop')check(['standing','damaged'].includes(before.lifecycle)&&after.lifecycle==='damaged'&&after.progress>before.progress&&sameYield,'Invalid chop transition');
  else if(action==='fell')check(before.lifecycle==='damaged'&&after.lifecycle==='felled'&&sameYield,'Invalid fall transition');
  else if(action==='collect')check((d.kind==='tree'?before.lifecycle==='felled'&&['felled','depleted'].includes(after.lifecycle):before.lifecycle==='standing'&&['standing','depleted'].includes(after.lifecycle))&&after.progress===before.progress&&after.poseId===before.poseId&&!sameYield,'Invalid harvest transition');
  else throw Error('Unknown transition action');
  return true;
 }});
}
export const authoredVegetation=createVegetationSchema(AUTHORED_TARGET_ROWS);

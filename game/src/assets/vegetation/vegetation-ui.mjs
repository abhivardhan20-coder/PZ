// B05-P10: read-only presentation; the existing ActionRunner is authoritative.
import {authoredVegetation,TOOL_RULES,MAX_PROGRESS} from 'pz/vegetation-schema.mjs';
import {pendingHarvest,receipts} from 'pz/vegetation-harvest.mjs';
import {materialTags,recipeEligibility,RESOURCE_RECIPES} from 'pz/resource-processing.mjs';
export function plantName(d){return d.kind==='bamboo'?'Bamboo clump':d.origin.family==='woodland'?`${d.origin.variant[0].toUpperCase()+d.origin.variant.slice(1)} woodland tree`:d.origin.family==='pine'?`${d.origin.variant[0].toUpperCase()+d.origin.variant.slice(1)} pine`:'Ground vegetation';}
export function plantView({schema=authoredVegetation,snapshot,id,registry,describe=()=>null,held=null,reachable=true,usable=true,contact=true,stamina=100,busy=false,active=null}){
 const d=schema.get(id),s=snapshot.targets[id],name=plantName(d),approved=d.permission==='approved',actions=approved?d.approvedCapabilities:d.proposedCapabilities;
 const tools=Object.keys(TOOL_RULES).filter(t=>actions.some(a=>schema.toolAllowed(id,t,a,{provisional:!approved}))).map(t=>({id:t,name:registry.require(t).name,action:approved?describe(t):null}));
 const applicable=tools.filter(t=>t.action?.remaining>0),selected=applicable.find(t=>t.id===held?.definitionId),a=selected?.action;
 const pending=approved?pendingHarvest(d,s,snapshot):0,remaining=approved?Object.entries(s.remainingYield).map(([k,n])=>({name:registry.require(k).name,count:n})):[];
 const yieldText=approved&&remaining.length?remaining.map(y=>`${y.count} ${y.name}${y.count===1?'':' units'}`).join(', '):'No harvestable yield';
 const toolText=(applicable.length?applicable:tools).map(t=>t.name).join(' / '),percent=Math.round(s.progress/MAX_PROGRESS*100);
 let reason,ready=false;
 if(!reachable)reason='Out of reach or obstructed';
 else if(!approved)reason=d.permission==='protected'?'Protected · E inspect only':'Harvest locked · site not approved · E inspect';
 else if(s.lifecycle==='depleted'&&!pending)reason='Depleted · no respawn';
 else if(!applicable.length)reason='No approved action in this state';
 else if(!selected)reason='Equip '+toolText+' in primary hand';
 else if(!usable||held.condition<=0)reason=held.condition<=0?'Tool broken · replace or repair':'Tool not accessible';
 else if(busy)reason='Finish current action or press X';
 else if(!contact)reason='Approach and aim at reachable contact height';
 else if(stamina<a.stamina)reason='Not enough stamina';
 else{ready=true;reason='E · '+actionLabel(a)+' · '+a.seconds.toFixed(2)+' s · X cancels';}
 const progress=active&&active.duration>0?Math.floor(100*Math.max(0,Math.min(1,1-active.remaining/active.duration))):null;
 const parts=[name,reason];if(toolText&&!approved&&!ready&&!selected)parts.push((approved?'Tool: ':'Planned tool: ')+toolText);
 if(approved){if(d.kind==='tree'&&s.lifecycle!=='felled'&&s.lifecycle!=='depleted')parts.push('Wood damage '+Math.min(99,percent)+'%');parts.push(yieldText+(pending?' · '+pending+' pending claim(s)':''));}
 if(progress!==null)parts.push('Action '+progress+'% · X cancels');
 return {name,reason,ready,approved,remaining,pending,progress,toolText,lines:parts,text:parts.join(' · '),action:a??null};
}
export function actionLabel(a){return a?.harvest?.kind==='claim'?'Claim cut resource':a?.harvest?.kind==='collect'?'Gather wood':a?.harvest?.kind==='cut'||a?.collection?'Cut bamboo':a?.finalStrike?'Fell tree':'Chop wood';}
export function resourceFacts(i,d){const tags=materialTags(d.id);if(!tags.length)return [];const recipe=RESOURCE_RECIPES['saw-log-planks'],eligible=recipeEligibility(recipe.id,d.id);return [['Stack volume',`${i.quantity*d.volumeMl} mL`],['Material tags',tags.join(', ')],['Processing',eligible.eligible?'Log → 2 planks · BLOCKED: no approved woodworking station or live log supply':'No approved processing recipe'],...(eligible.eligible?[['Required tool','Hand saw · 6 s · 3 condition wear (fixture only)']]:[]),...(i.harvestOrigin?[['Source','Harvest receipt · '+i.harvestOrigin.targetId]]:[])];}
export function targetDiagnostic(snapshot,id,schema=authoredVegetation){const d=schema.get(id),s=snapshot.targets[id];return {id,name:plantName(d),permission:d.permission,phase:s.lifecycle,revision:s.revision,eventSerial:s.lastEventSerial,progress:s.progress,liveRemainingYield:d.permission==='approved'?{...s.remainingYield}:{},provisionalYield:d.permission==='approved'?{}:{...s.remainingYield},pending:pendingHarvest(d,s,snapshot),provenance:JSON.parse(JSON.stringify(receipts(snapshot,id))),origin:JSON.parse(JSON.stringify(d.origin)),approvedCapabilities:[...d.approvedCapabilities],proposedCapabilities:[...d.proposedCapabilities],gate:d.gate,collision:d.origin.colliderId?'Authored collider '+d.origin.colliderId+' · live clearance not certified':'No authored collider · live clearance not certified',poseId:s.poseId};}
// Modal lives under the existing developer loot menu. No mutation callbacks or grants.
export function openPlantInspector({snapshot,schema=authoredVegetation,returnFocus=null}){const dlg=document.createElement('dialog');dlg.className='sv-medical-inspector';dlg.setAttribute('aria-labelledby','pzPlantInspectorTitle');const h=document.createElement('h2');h.id='pzPlantInspectorTitle';h.textContent='Hillview / Vegetation inspector';const note=document.createElement('p');note.textContent='Read-only snapshot · no harvest grants, no save writes.';const choice=document.createElement('select');choice.setAttribute('aria-label','Authored plant target');for(const d of schema.list())choice.append(new Option(plantName(d)+' · '+d.id.split(':').at(-1),d.id));const pre=document.createElement('pre');pre.tabIndex=0;pre.setAttribute('aria-label','Read-only target details');pre.style.whiteSpace='pre-wrap';pre.style.overflowWrap='anywhere';pre.style.maxHeight='50vh';pre.style.overflow='auto';const render=()=>{pre.textContent=JSON.stringify(targetDiagnostic(snapshot(),choice.value,schema),null,2);};choice.addEventListener('change',render);const close=document.createElement('button');close.type='button';close.textContent='Close';close.onclick=()=>dlg.close();dlg.addEventListener('close',()=>{dlg.remove();if(returnFocus?.isConnected)returnFocus.focus({preventScroll:true});});dlg.append(h,note,choice,close,pre);document.body.append(dlg);render();dlg.showModal();choice.focus();return dlg;}

import {resourceFacts} from 'pz/vegetation-ui.mjs';
import {freshnessAt} from 'pz/freshness.mjs';
import {nutritionFor,nutritionPortion} from 'pz/nutrition-schema.mjs';
import {availableIn,isVessel,isReusable} from 'pz/liquids.mjs';
import {foodReady} from 'pz/food-preparation.mjs';
import {contentsMassG} from 'pz/nutrition-schema.mjs';
import {weaponBalance} from 'pz/weapon-balance.mjs';
import {RANGED_CHARGE_MASS,availableCharges,attachmentSlot} from 'pz/ranged-catalogue.mjs';
import {conditionStage,repairPlan,maintenancePlan,repairCeiling,MAINTENANCE} from 'pz/weapon-condition.mjs';
import {assetFor,foodIconKey} from 'pz/item-asset-spec.mjs';
import {ITEM_ICONS} from 'pz/item-icons.mjs';
// B01-P05: presentation only. All mutations are routed through supplied commands.
export const SLOT_LABELS={primaryHand:'Primary hand',secondaryHand:'Secondary hand',back:'Back',leftHip:'Left hip',rightHip:'Right hip',head:'Head',face:'Face',torsoInner:'Inner torso',torsoOuter:'Outer torso',hands:'Gloves',legs:'Legs',feet:'Feet'};
const names={'player:main':'Main inventory','player:carry':'Carry slot','player:pocket:left':'Left pocket','player:pocket:right':'Right pocket','player:overflow':'Migration overflow'};
export const kg=g=>(g/1000).toFixed(2)+' kg';
export const loc=id=>id==='player:main'?{kind:'player'}:{kind:'container',id};
export const unitMass=(i,d)=>contentsMassG(i,d)+(i.state.ranged?.loaded??0)*RANGED_CHARGE_MASS;
const naturalId=new Intl.Collator(undefined,{numeric:true});
export function selectItems(items,registry,{query='',category='',sort='name',minute=0}={}){const q=query.trim().toLowerCase();return items.filter(i=>{const d=registry.require(i.definitionId);return (!category||d.category===category)&&(!q||[d.name,d.category,d.id,...d.tags].join(' ').toLowerCase().includes(q));}).sort((a,b)=>{const x=registry.require(a.definitionId),y=registry.require(b.definitionId);const n=sort==='weight'?unitMass(b,y)*b.quantity-unitMass(a,x)*a.quantity:sort==='condition'?b.condition-a.condition:sort==='freshness'?(freshnessAt(b,y,minute)?.percent??-1)-(freshnessAt(a,x,minute)?.percent??-1):sort==='category'?x.category.localeCompare(y.category):0;return n||x.name.localeCompare(y.name)||naturalId.compare(a.instanceId,b.instanceId);});}
export function itemFacts(i,d,minute=0){const out=[];if(d.durability.enabled)out.push(`Condition ${i.state.weapon?i.condition.toFixed(1)+'% · '+conditionStage(i.condition):Math.round(i.condition)+'%'}`);if(i.state.ranged)out.push(`Loaded ${i.state.ranged.loaded}/${d.components.ranged.capacity}`);if(i.state.power)out.push(`Charge ${Math.ceil(i.state.power.charge)}%`);if(i.state.battery)out.push(`Charge ${Math.ceil(i.state.battery.charge)}%`);const n=nutritionFor(i,d);
 if(d.components.medical?.role==='care')out.push(`Care liquid ${i.state.liquid.amountMl}/${d.components.liquid.capacityMl} mL`);
 else if(i.state.liquid)out.push(`Contents ${i.state.liquid.amountMl}/${d.components.liquid.capacityMl} mL`);
 else if(n)out.push(`Portion ${nutritionPortion(i,d)}/${n.servingAmount} g`);
 else if(i.state.consumable)out.push(`Portion ${Math.round(i.state.consumable.remaining*100)}%`);
 const f=freshnessAt(i,d,minute);
 if(f)out.push(`Freshness ${f.stage} · ${Math.floor(f.percent)}% · ${f.storage}`);
 if(i.state.liquid?.open!==undefined)out.push('Seal '+(i.state.liquid.open?'Open':'Sealed'));
 if(i.state.preparation)out.push('Can '+(i.state.preparation.opened?'Open':'Sealed'));
 if(n?.preparation==='cook')out.push('Preparation Needs a working stove');
 return out;}
// Original silhouette icons, no external assets or WebGL contexts.
const paths={ammunition:'M10 10h12v12H10z M26 10h12v12H26z M10 26h12v12H10z M26 26h12v12H26z',crowbar:'M8 33 28 9q5-5 10 0l-4 5-4-2-18 24z',flashlight:'M14 15h20v8l-5 5v12H19V28l-5-5z M12 9h24v6H12z',water:'M19 5h10v7l5 7v23H14V19l5-7z M14 25h20',food:'M10 10h28v30H10z M10 16h28 M10 34h28 M19 24h10',medicine:'M9 15h30v25H9z M18 15V9h12v6 M24 21v13 M17 27h14',battery:'M16 11h16v29H16z M21 6h6v5 M24 18v13 M20 24h8',backpack:'M12 15q0-8 12-8t12 8v25H12z M18 7V4h12v3 M17 26h14v11H17z M12 18h24',tool:'M12 9l8 7 6-6 5 5-6 6 7 17-6 3-10-18-7-8z',clothing:'M16 9l-9 6 5 10 6-3v19h12V22l6 3 5-10-9-6-8 6z',material:'M8 20 30 8l10 9-22 13z M8 20v9l10 11 22-13V17 M18 30v10',household:'M10 15h28v25H10z M8 10h32v5H8z M19 22h10',quest:'M13 7h22v35H13z M18 16h12 M18 23h12 M18 30h8'};
export function iconFor(d,i,minute=0){const asset=assetFor(d),keyId=foodIconKey(d,i,minute),uri=ITEM_ICONS[keyId]??ITEM_ICONS[asset?.id];if(asset&&uri){const img=document.createElement('img');img.className='pz-inv-icon';img.alt='';img.setAttribute('aria-hidden','true');img.draggable=false;img.src=uri;img.style.objectFit='contain';return img;}const key=d?.legacy?.alias??({drink:'water',food:'food',medical:'medicine',electrical:'battery',container:'backpack'}[d?.category]??d?.category??'household');const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 48 48');svg.setAttribute('aria-hidden','true');svg.classList.add('pz-inv-icon');const p=document.createElementNS(svg.namespaceURI,'path');p.setAttribute('d',paths[key]??paths.household);p.setAttribute('fill','none');p.setAttribute('stroke','currentColor');p.setAttribute('stroke-width','2.5');p.setAttribute('stroke-linejoin','round');p.setAttribute('stroke-linecap','round');svg.append(p);return svg;}
const el=(tag,cls='',text='')=>{const n=document.createElement(tag);n.className=cls;n.textContent=text;return n;};
const btn=(text,fn,cls='')=>{const n=el('button',cls,text);n.type='button';n.onclick=fn;return n;};
const set=(n,t)=>{if(n.textContent!==t)n.textContent=t;};
const options=(node,values,selected)=>{const sig=JSON.stringify(values);if(node.dataset.options!==sig){node.replaceChildren(...values.map(([v,t])=>new Option(t,v)));node.dataset.options=sig;}node.value=selected;};
const rootContainer=l=>l?.kind==='player'?'player:main':l?.kind==='container'?l.id:null;
export function createInventoryUI(host,api){
 const root=el('section','pz-inv');root.setAttribute('aria-label','Inventory management');
 const header=el('div','pz-inv-header'),load=el('div','pz-load'),loadText=el('strong'),loadNote=el('span'),loadMeter=el('div','pz-meter'),loadFill=el('i');loadMeter.append(loadFill);load.append(loadText,loadNote,loadMeter);
 const search=el('input');search.type='search';search.placeholder='Search items…';search.setAttribute('aria-label','Search items');const category=el('select');category.setAttribute('aria-label','Filter category');const sort=el('select');sort.setAttribute('aria-label','Sort items');options(sort,[['name','Name A–Z'],['category','Category'],['weight','Weight ↓'],['condition','Condition ↓'],['freshness','Freshness ↓']],'name');
 const tools=el('div','pz-filters');tools.append(search,category,sort);header.append(load,tools);
 const grid=el('div','pz-inv-grid');
 let personal='player:main',selected=null,selectedSide='personal',page={personal:0,nearby:0},menu=null,scheduled=false,destroyed=false,active=false,dragging=false,lastNotice='',knownEngine=null;
 const panels={};
 function panel(key,title){const p=el('section','pz-inv-panel'),head=el('div','pz-panel-head'),label=el('h2','',title),select=el('select'),meta=el('div','pz-capacity'),list=el('div','pz-item-list'),foot=el('div','pz-panel-foot'),prev=btn('‹',()=>{page[key]--;render();}),next=btn('›',()=>{page[key]++;render();}),count=el('span'),bulk=btn(key==='personal'?'Store all':'Take all',()=>bulkTransfer(key));select.setAttribute('aria-label',key==='personal'?'Personal container':'Nearby container');list.setAttribute('role','list');list.setAttribute('aria-label',title+' items');head.append(label,select,meta);foot.append(prev,count,next,bulk);p.append(head,list,foot);const state={p,head,select,meta,list,foot,prev,next,count,bulk,rows:new Map()};panels[key]=state;grid.append(p);return state;}
 const left=panel('personal','01 / PERSONAL STORAGE'),right=panel('nearby','02 / NEARBY STORAGE');
 const detail=el('aside','pz-inv-panel pz-detail'),dh=el('h2','','03 / EQUIPMENT & INSPECTION'),eq=el('div','pz-equip'),inspect=el('section','pz-inspect');
 const medicalPanel=el('details','pz-medical'),medicalHead=el('summary','','Injury status'),medicalBody=el('div','pz-medical-body');
 medicalPanel.append(medicalHead,medicalBody);medicalPanel.hidden=!api.medical;
 detail.append(dh,medicalPanel,eq,inspect);const craftingCatalogue=createCraftingCatalogue(detail,api);grid.append(detail);
 const hot=el('div','pz-hotbar'),status=el('div','pz-inv-status');status.setAttribute('role','status');status.setAttribute('aria-live','polite');status.tabIndex=-1;const hint=el('span','pz-hint','E to pick up, equip or use selected · Drag to transfer · Right-click for actions · I / Esc to close');root.append(header,grid,hot,status,hint);host.append(root);
 function notice(r,message){lastNotice=r?.ok?(message??'Action complete'):(r?.reason??'Action unavailable');for(const [id,label] of Object.entries(names))lastNotice=lastNotice.replace(id,label);set(status,lastNotice);status.dataset.error=String(!r?.ok);return r;}
 function perform(id,p,message){const r=api.action(id,p);notice(r,r?.pending?`${id} in progress · X to cancel`:message??(id==='transfer'?`Transferred ${r?.transferred??0}${r?.remaining?` · ${r.remaining} left`:''}`:undefined));invalidate();return r;}
 function accessiblePersonal(){const e=api.engine();return (e.personalContainers?.()??e.containers()).filter(c=>c.containerId.startsWith('player:')||(c.ownerItemId&&e.canUse(c.ownerItemId))).filter(c=>['accessible','damaged'].includes(c.accessState)).filter(c=>c.type!=='overflow'||c.items.length).map(c=>[c.containerId,names[c.containerId]??api.registry.require(e.get(c.ownerItemId).definitionId).name+' · '+c.ownerItemId]);}
 function external(){return api.external();}
 function transfer(id,destination,quantity){const i=api.engine().get(id);if(!i||!destination)return notice({ok:false,reason:'No accessible destination'});return perform('transfer',{id,quantity:quantity??i.quantity,destination:loc(destination),partial:true});}
 function bulkTransfer(side){const e=api.engine(),ext=external();if(side==='nearby'&&!ext){let moved=0,failed=0;for(const x of api.nearby().filter(x=>x.kind==='item')){const r=api.action('pickup',{id:x.instanceId});if(r?.ok)moved+=r.transferred??1;else failed++;}notice({ok:moved>0,reason:'No nearby items could be collected'},`Collected ${moved} · ${failed} unavailable`);invalidate();return;}const source=side==='personal'?personal:ext?.id,dest=side==='personal'?ext?.id:personal;if(!source||!dest)return notice({ok:false,reason:'Open a nearby container first'});let moved=0,remaining=0,reason='';for(const i of e.container(source)?.items??[]){const r=api.action('transfer',{id:i.instanceId,quantity:i.quantity,destination:loc(dest),partial:true});moved+=r?.ok?r.transferred??0:0;remaining+=i.quantity-(r?.ok?r.transferred??0:0);if(!r?.ok)reason=r?.reason??'';}notice({ok:moved>0,reason:reason||'Nothing transferred'},`Transferred ${moved} · ${remaining} remaining`);invalidate();}
 function defaultUse(id){const e=api.engine(),i=e.get(id);if(!i)return;const l=e.location(id);if(l.kind==='world')perform('pickup',{id});else if(!e.canUse(id))transfer(id,personal);else{const r=api.defaultAction(i);if(r)notice(r,r.pending?'Action started · X to cancel':undefined);invalidate();}}
 function select(id,side){selected=id;selectedSide=side;render();}
 function dropTarget(n,fn){n.ondragover=e=>{if(e.dataTransfer.types.includes('application/x-pz-item')){e.preventDefault();e.dataTransfer.dropEffect='move';n.classList.add('pz-drop-active');}};n.ondragleave=()=>n.classList.remove('pz-drop-active');n.ondrop=e=>{e.preventDefault();n.classList.remove('pz-drop-active');dragging=false;const id=e.dataTransfer.getData('application/x-pz-item');if(id)fn(id);invalidate();};}
 dropTarget(left.p,id=>{const l=api.engine().location(id);if(l?.kind==='world')perform('pickup',{id,destination:loc(personal)});else transfer(id,personal);});dropTarget(right.p,id=>external()?transfer(id,external().id):perform('drop',{id}));
 left.select.onchange=()=>{personal=left.select.value;page.personal=0;render();};right.select.onchange=()=>{const v=right.select.value;if(v==='ground'){api.closeExternal();invalidate();}else if(v.startsWith('fixture:'))perform('open',{containerId:v});else if(v.startsWith('worldbag:')){api.openBag(v.slice(9));invalidate();}else if(v===external()?.id)return;};
 const filter=()=>{page.personal=page.nearby=0;render();};search.oninput=category.onchange=sort.onchange=filter;
 function actionsFor(i,side,quickPortion=true){const e=api.engine(),d=api.registry.require(i.definitionId),owned=e.canUse(i.instanceId),l=e.location(i.instanceId),gear=e.equipment(),slot=Object.keys(SLOT_LABELS).find(k=>gear[k]===i.instanceId),out=[],add=(label,id,p={})=>out.push([label,()=>perform(id,{id:i.instanceId,...p})]);if(!owned){if(l?.kind==='world'){add('Pick up','pickup');if(d.components.container)out.push(['Open bag',()=>{api.openBag(i.instanceId);invalidate();}]);}else out.push(['Take stack',()=>transfer(i.instanceId,personal)]);return out;}
 if(!d.components.medical?.action)out.push(['Use / inspect',()=>defaultUse(i.instanceId)]);if(slot)add('Unequip','unequip',{slot});for(const k of d.equipSlots)if(k!==slot){const holster=d.components.weapon&&['back','leftHip','rightHip'].includes(k);add((holster?'Holster · ':'Equip · ')+SLOT_LABELS[k],holster?'holster':'equip',{slot:k});}add('Drop one','drop');add('Place on aimed surface','drop',{preferSurface:true});if(i.quantity>1)add('Split one','split',{quantity:1});const peer=e.carried().find(x=>x.instanceId!==i.instanceId&&x.definitionId===i.definitionId&&JSON.stringify(e.location(x.instanceId))===JSON.stringify(l)&&x.condition===i.condition&&JSON.stringify(x.state)===JSON.stringify(i.state)&&(!d.components.perishable||i.createdAtGameMinute===x.createdAtGameMinute)&&x.quantity+i.quantity<=d.maxStack);if(peer)add('Merge stack','merge',{otherId:peer.instanceId});const n=nutritionFor(i,d),portion=nutritionPortion(i,d);
 if(quickPortion&&n&&portion>1&&(n.kind==='drink'||foodReady(i,d))){
  const amount=Math.max(1,Math.min(portion,Math.round(n.servingAmount/4)));
  add(n.kind==='drink'?`Drink ${amount} mL`:`Eat ${amount} g`,n.kind==='drink'?'drink':'consume',{amount});
 }if(d.components.power){const b=e.first('battery');if(b)add('Recharge','recharge',{batteryId:b.instanceId});}if(d.components.repairable){const m=e.first('PZ-MAT-005');if(m)add('Repair','repair',{materialId:m.instanceId});}if(i.state.ranged){for(const slot of d.components.ranged.attachments){const mounted=e.mountedModules(i.instanceId).find(m=>m.slot===slot);if(mounted)add('Remove · '+api.registry.require(mounted.definitionId).name,'detachModule',{moduleId:mounted.instanceId});else{const m=e.carried().find(x=>e.canUse(x.instanceId)&&attachmentSlot(api.registry,x)===slot);if(m)add('Attach · '+api.registry.require(m.definitionId).name,'attachModule',{moduleId:m.instanceId});}}}if(i.state.weapon&&d.components.weapon.maintenance){for(const mode of ['clean','service']){const m=e.first(MAINTENANCE[mode].material);if(m)add(mode==='clean'?'Clean weapon':'Service weapon','maintain',{mode,materialId:m.instanceId});}}return out;}
 function closeMenu(){if(!menu)return false;menu.remove();menu=null;return true;}
 function openMenu(i,side,x,y){closeMenu();menu=el('div','pz-context');menu.setAttribute('role','menu');for(const [label,fn] of actionsFor(i,side)){const b=btn(label,()=>{closeMenu();fn();});b.setAttribute('role','menuitem');menu.append(b);}root.append(menu);menu.style.left=Math.max(8,Math.min(x,innerWidth-menu.offsetWidth-8))+'px';menu.style.top=Math.max(8,Math.min(y,innerHeight-menu.offsetHeight-8))+'px';menu.firstElementChild?.focus();}
 root.addEventListener('pointerdown',e=>{if(menu&&!menu.contains(e.target))closeMenu();});
 function renderRows(p,key,items){const e=api.engine(),gear=e.equipment(),slots=api.hotbar().slots,filtered=selectItems(items,api.registry,{query:search.value,category:category.value,sort:sort.value,minute:api.foodMinute?.()??0});const size=80,last=Math.max(0,Math.ceil(filtered.length/size)-1);page[key]=Math.max(0,Math.min(page[key],last));const shown=filtered.slice(page[key]*size,(page[key]+1)*size),keep=new Set(shown.map(i=>i.instanceId));for(const [id,r] of p.rows)if(!keep.has(id)){r.remove();p.rows.delete(id);}let cursor=p.list.firstChild;for(const i of shown){const d=api.registry.require(i.definitionId),id=i.instanceId,equipped=Object.keys(SLOT_LABELS).some(k=>gear[k]===id),quick=slots.flatMap((s,k)=>s&&(s.kind==='instance'?s.id===id:s.id===i.definitionId)?[k+1]:[]),facts=itemFacts(i,d,api.foodMinute?.()),mount=d.components.ranged?e.container('bag:'+id):null,packedMass=unitMass(i,d)*i.quantity+(mount?.type==='mount'?mount.massG:0),sig=JSON.stringify([i.revision,i.quantity,i.condition,facts,equipped,quick,d.id,packedMass,mount?.items.length]);let row=p.rows.get(id);if(!row){row=btn('',()=>select(id,key),'pz-item-row');row.dataset.id=id;row.draggable=true;row.setAttribute('role','listitem');row.ondblclick=()=>defaultUse(id);row.oncontextmenu=ev=>{ev.preventDefault();select(id,key);const current=e.get(id);if(current)openMenu(current,key,ev.clientX,ev.clientY);};row.ondragstart=ev=>{dragging=true;ev.dataTransfer.setData('application/x-pz-item',id);ev.dataTransfer.effectAllowed='move';};row.ondragend=()=>{dragging=false;root.querySelectorAll('.pz-drop-active').forEach(n=>n.classList.remove('pz-drop-active'));invalidate();};p.rows.set(id,row);}if(row.dataset.sig!==sig){const title=el('strong','',displayName(i,d)),sub=el('small','',[d.category,...facts,mount?.items.length?mount.items.length+' mounted':'',equipped?'Equipped':'',quick.length?'Quick '+quick.join('/'):''].filter(Boolean).join(' · ')),body=el('span','pz-item-name');body.append(title,sub);const quantity=el('span','pz-qty','×'+i.quantity),weight=el('span','pz-weight',kg(packedMass));row.replaceChildren(iconFor(d,i,api.foodMinute?.()),body,quantity,weight);row.dataset.sig=sig;}row.setAttribute('aria-pressed',String(selected===id));if(row!==cursor)p.list.insertBefore(row,cursor);cursor=row.nextSibling;}
 let empty=p.list.querySelector('.pz-empty');if(!shown.length){if(!empty){empty=el('div','pz-empty');p.list.append(empty);}set(empty,items.length?'No items match your filters.':key==='nearby'&&!external()?'No reachable loose items. Select a nearby container above.':'Container is empty.');}else empty?.remove();set(p.count,`${filtered.length?1+page[key]*size:0}–${Math.min(filtered.length,(page[key]+1)*size)} / ${filtered.length}`);p.prev.disabled=page[key]===0;p.next.disabled=page[key]===last;p.bulk.disabled=!items.length||(key==='personal'&&!external());}
 const slotNodes=new Map();for(const [slot,label] of Object.entries(SLOT_LABELS)){const n=btn('',()=>{const id=api.engine().equipment()[slot];if(id)select(id,'personal');},'pz-equip-slot');n.dataset.slot=slot;n.append(el('small','',label),el('strong','','Empty'));dropTarget(n,id=>perform('equip',{id,slot}));eq.append(n);slotNodes.set(slot,n);}
 const hotNodes=[];for(let k=0;k<8;k++){const n=btn('',()=>{const i=api.hotbar().resolve(k);if(i?.state.weapon&&i.condition<=0)notice({ok:false,reason:'Weapon broken · repair or replace'});else if(i)defaultUse(i.instanceId);else notice({ok:false,reason:'Quick slot empty or inaccessible'});},'pz-hot-slot');n.dataset.slot=String(k);n.append(el('kbd','',String(k+1)),el('span','','Empty'),el('small'));n.oncontextmenu=e=>{e.preventDefault();notice(api.clearHotbar(k),'Quick slot cleared');invalidate();};dropTarget(n,id=>{notice(api.assignHotbar(k,id),'Quick slot assigned');invalidate();});hot.append(n);hotNodes.push(n);}
 function displayName(i,d){
  if(i.state.liquid?.amountMl===0&&d.id==='PZ-DRINK-001')return 'Empty water bottle';
  if(i.state.liquid?.amountMl>0&&d.id==='PZ-DRINK-004')return 'Refilled water bottle';
  return d.name;
 }
 function foodControls(i,d){
  const e=api.engine();
  if(!e.canUse(i.instanceId))return null;
  const recipe=api.preparationInput?.(i),vessel=d.components.liquid;
  const source=api.waterTarget?.();
  const n=nutritionFor(i,d),portion=nutritionPortion(i,d),root=el('div','pz-food-controls');
  const id=i.instanceId;
  function actionRow(label,action,params,{max,initial,unit,choices}={}){
   const row=el('div','pz-food-row'),status=el('small','pz-food-reason');
   const count=max>0?el('input'):null;
   const choice=choices?.length?el('select'):null;
   if(choice){choice.setAttribute('aria-label','Receiving vessel');options(choice,choices,choices[0][0]);row.append(choice);}
   if(count){
    count.type='number';count.min='1';count.max=String(max);count.step='1';count.value=String(initial??max);
    count.setAttribute('aria-label',label+' amount in '+unit);
    const field=el('label','pz-food-amount');field.append(count,el('span','',unit));row.append(field);
   }
   const current=()=>({id,...params,...(count&&{amount:Number(count.value)}),...(choice&&{targetId:choice.value})});
   const go=btn(label,()=>perform(action,current()));
   const refresh=()=>{
    if(choice&&count){
      const item=e.get(choice.value),cap=api.registry.require(item.definitionId).components.liquid.capacityMl;
      count.max=String(Math.min(max,cap-item.state.liquid.amountMl));
    }
    const p=current();
    const check=api.available?.(action,p)??{ok:true};
    go.disabled=!check.ok;
    status.textContent=check.ok?'':check.reason;
   };
   if(count)count.oninput=refresh;
   if(choice)choice.onchange=refresh;
   row.append(go,status);root.append(row);refresh();
  }
  if(n&&portion>0&&(n.kind==='drink'||foodReady(i,d))){
    const label=n.kind==='drink'?'Drink':'Eat';
    actionRow(label,n.kind==='drink'?'drink':'consume',{},{
      max:portion,initial:Math.max(1,Math.min(portion,Math.round(n.servingAmount/4))),unit:n.unit,
    });
  }
  if(isVessel(d)){
   const liquid=i.state.liquid;
   if(!liquid.open)actionRow('Break seal','unseal',{});
   if(liquid.open&&liquid.amountMl>0){
    const compatible=e.carried().filter(other=>other.instanceId!==id&&e.canUse(other.instanceId)&&
      availableIn(other,api.registry.require(other.definitionId),{type:vessel.type,quality:liquid.quality,amount:1}).ok);
    if(compatible.length){
      const first=compatible[0],room=api.registry.require(first.definitionId).components.liquid.capacityMl-first.state.liquid.amountMl;
      actionRow('Pour into','pour',{},{
        max:liquid.amountMl,initial:Math.min(125,liquid.amountMl,room),unit:'mL',
        choices:compatible.map(other=>[other.instanceId,displayName(other,api.registry.require(other.definitionId))+' · '+other.instanceId]),
      });
    }
    actionRow('Discard liquid','empty',{},{max:liquid.amountMl,unit:'mL'});
   }
   if(source&&isReusable(d)&&liquid.open&&liquid.amountMl<vessel.capacityMl){
    const max=Math.min(source.amount,vessel.capacityMl-liquid.amountMl);
    if(max>0)actionRow('Fill from '+source.label,'fill',{sourceId:source.id},{max,unit:'mL'});
   }
  }
  if(recipe&&!(i.state.preparation?.opened))actionRow(recipe.recipe.label,'prepareFood',recipe.p);
  return root.childElementCount?root:null;
 }
 let overviewSignature='',hadInjuries=false;
 function renderMedical(){
  const state=api.medical?.();
  if(!state)return;
  const signature=JSON.stringify(state);
  if(signature===overviewSignature)return;
  overviewSignature=signature;
  if(state.injuries.length&&!hadInjuries)medicalPanel.open=true;
  hadInjuries=state.injuries.length>0;
  set(medicalHead,state.label||'No active injuries');
  medicalPanel.dataset.warning=String(state.bleeding||state.unwell||state.elevatedRisk);
  const lines=state.injuries.map(i=>el('li','',
    i.label+' · '+i.status+' · '+i.seconds+'s'+(i.dressed?' · dressed':'')+(i.care?' · cared for':'')));
  const factors=el('small','','Movement '+Math.round(state.modifiers.mobility*100)+'% · stamina recovery '+Math.round(state.modifiers.recovery*100)+'%');
  const list=el('ul');list.append(...lines);
  medicalBody.replaceChildren(...(lines.length?[list]:[]),factors);
 }
 function medicalControls(i,d,previousTarget){
  const profile=d.components.medical;
  if(!profile?.action||!api.engine().canUse(i.instanceId)||!api.medicalOptions)return null;
  const root=el('section','pz-medical-controls'),choices=api.medicalOptions(i),state=api.medical();
  const cost=profile.unit==='care liquid'?profile.cost+' mL of care liquid':'1 item';
  root.append(el('small','pz-medical-cost',profile.seconds.toFixed(1)+'s · '+cost));
  if(!choices.length){
   root.append(el('small','pz-medical-reason','No compatible injury.'));
   return root;
  }
  const choice=el('select');
  choice.setAttribute('aria-label','Target injury');
  choice.hidden=!choices[0].params.injuryId;
  const initial=choices.find(o=>o.params.injuryId===previousTarget)?previousTarget:
    (choices.find(o=>api.available(o.id,o.params).ok)??choices[0]).params.injuryId;
  if(!choice.hidden)options(choice,choices.map(o=>{
   const injury=state.injuries.find(i=>i.id===o.params.injuryId);
   return [o.params.injuryId,injury.label+' · '+injury.status];
  }),initial);
  const selected=()=>choices.find(o=>o.params.injuryId===choice.value)??choices[0];
  const use=btn(choices[0].label,()=>{
   const current=selected();
   perform(current.id,current.params);
  });
  const reason=el('small','pz-medical-reason');reason.setAttribute('aria-live','polite');
  choice.onchange=()=>{
   const current=selected(),check=api.available(current.id,current.params);
   use.disabled=!check.ok;
   set(reason,check.ok?'':check.reason);
  };
  root.append(choice,use,reason);choice.onchange();
  return root;
 }
 let detailSig='';
 function renderDetail(){const e=api.engine(),i=selected&&e.get(selected);if(!i){selected=null;if(detailSig!=='empty'){inspect.replaceChildren(el('div','pz-empty','Select an item to inspect its condition and available actions.'));detailSig='empty';}return;}const d=api.registry.require(i.definitionId),gear=e.equipment(),medical=d.components.medical?api.medical?.():null,signature=JSON.stringify([i,gear,personal,medical?[medical.injuries.map(x=>[x.id,x.revision]),medical.comfort,api.medicalFullHealth?.(),d.components.medical.role==='supply'&&api.medicalSupplyProtected?.()]:null,external()?.id,Math.floor(api.foodMinute?.()??0),api.preparationInput?.(i)?.p,api.waterTarget?.(),isVessel(d)?e.carried().filter(x=>x.state.liquid).map(x=>[x.instanceId,x.revision,e.canUse(x.instanceId)]):null,e.canUse(i.instanceId),e.first('battery')?.instanceId,e.first('PZ-MAT-005')?.instanceId,e.first('PZ-MAT-003')?.instanceId,e.first('PZ-MAT-002')?.instanceId,d.components.ranged?[availableCharges(e,d.components.ranged.ammoId),e.mountedModules(i.instanceId),e.carried().filter(x=>attachmentSlot(api.registry,x)).map(x=>[x.instanceId,e.canUse(x.instanceId)])]:null,e.location(i.instanceId),api.hotbar().slots,accessiblePersonal()]);if(signature===detailSig)return;detailSig=signature;const name=el('div','pz-inspect-name');name.append(iconFor(d,i,api.foodMinute?.()),el('strong','',displayName(i,d)));const meta=el('div','pz-inspect-meta',`${d.category.toUpperCase()} · ${i.instanceId}`),desc=el('div','pz-description',d.description||'Item registered in the Hillview catalogue.');const fact=el('dl','pz-facts');for(const [a,b] of [['Quantity',String(i.quantity)],[i.state.ranged?'Weapon + loaded mass':'Unit mass',kg(unitMass(i,d))],['Stack mass',kg(unitMass(i,d)*i.quantity)],['Unit volume',(d.volumeMl/1000).toFixed(2)+' L'],...itemFacts(i,d,api.foodMinute?.()).map(s=>[s.slice(0,s.indexOf(' ')),s.slice(s.indexOf(' ')+1)])])fact.append(el('dt','',a),el('dd','',b));for(const [a,b] of resourceFacts(i,d))fact.append(el('dt','',a),el('dd','',b));const nutrition=nutritionFor(i,d),portion=nutritionPortion(i,d);
 if(nutrition&&portion){
  const factor=portion/nutrition.servingAmount*(freshnessAt(i,d,api.foodMinute?.())?.multiplier??1);
  const impact=[['satiety',nutrition.hunger],['hydration',nutrition.hydration],['energy',nutrition.energy]]
    .filter(([,value])=>value>0).map(([label,value])=>`+${(value*factor).toFixed(1)} ${label}`).join(' · ');
  fact.append(el('dt','','Game nutrition'),el('dd','',impact||'No recovery while spoiled'));
 }
 if(i.state.ranged){const rp=d.components.ranged;fact.append(el('dt','','Charge category'),el('dd','',api.registry.require(rp.ammoId).name),el('dt','','Available charges'),el('dd','',String(availableCharges(e,rp.ammoId))),el('dt','','Reload'),el('dd','','Use the configured reload key during gameplay'));for(const slot of rp.attachments){const m=e.mountedModules(i.instanceId).find(x=>x.slot===slot);fact.append(el('dt','',slot==='cosmetic-optic'?'Display module':'Marker module'),el('dd','',m?api.registry.require(m.definitionId).name+' · '+m.instanceId:'Empty'));}}if(i.state.weapon){const w=i.state.weapon,plan=repairPlan(i,d),b=weaponBalance(api.registry,d);const equipped=Object.keys(SLOT_LABELS).find(k=>gear[k]===i.instanceId);desc.title=d.description;desc.textContent='Weapon class: '+b.category+' · '+b.role+'\nEquipment state: '+(equipped?SLOT_LABELS[equipped]:'Stored / nearby')+' · Base damage: '+b.damage+' · Stamina cost: '+b.stamina;desc.style.whiteSpace='pre-line';fact.append(el('dt','','Recovery cycle'),el('dd','',b.cycleSeconds.toFixed(2)+' s'),el('dt','','Availability'),el('dd','',b.availability));fact.append(el('dt','','Lifetime wear'),el('dd','',w.wear.toFixed(2)),el('dt','','Contamination'),el('dd','',w.contamination.toFixed(1)+'%'),el('dt','','Repairs'),el('dd','',w.repairHistory.length+' / '+MAINTENANCE.maxRepairs),el('dt','','Repair limit'),el('dd','',plan.ok?repairCeiling(i,d.durability.max)+'%':plan.reason));const last=w.repairHistory.at(-1);if(last)fact.append(el('dt','','Last repair'),el('dd','',last.before.toFixed(1)+' → '+last.after.toFixed(1)+'% · minute '+last.minute));if(i.condition<=0)fact.append(el('dt','','Usage'),el('dd','','Broken · attacks and tool use disabled'));}const bag=e.container('bag:'+i.instanceId);if(bag)fact.append(el('dt','',bag.type==='mount'?'Attached mass':'Contents'),el('dd','',bag.type==='mount'?kg(bag.massG):`${kg(bag.massG)} / ${kg(bag.maxMassG)}`),el('dt','','Packed mass'),el('dd','',kg(unitMass(i,d)+bag.massG))); const actionList=el('div','pz-action-list');for(const [label,fn] of actionsFor(i,selectedSide,false))actionList.append(btn(label,fn));const qty=el('input');qty.type='number';qty.min='1';qty.max=String(i.quantity);qty.value=String(i.quantity);qty.setAttribute('aria-label','Transfer quantity');const destination=el('select');destination.setAttribute('aria-label','Transfer destination');const owned=e.canUse(i.instanceId),here=rootContainer(e.location(i.instanceId)),destinations=accessiblePersonal().filter(([id])=>id!==here&&id!=='player:overflow');if(owned&&external())destinations.push([external().id,external().label]);options(destination,destinations,destinations[0]?.[0]??'');const transferRow=el('div','pz-transfer');const go=btn('Transfer',()=>{const n=Number(qty.value);if(!Number.isInteger(n)||n<1||n>i.quantity){notice({ok:false,reason:'Choose a valid quantity'});return;}transfer(i.instanceId,destination.value,n);});go.disabled=!destinations.length||e.location(i.instanceId)?.kind==='world';transferRow.append(qty,destination,go);if(owned&&i.quantity>1){transferRow.append(btn('Split quantity',()=>perform('split',{id:i.instanceId,quantity:Number(qty.value)})));}const assign=el('div','pz-assign'),slot=el('select');slot.setAttribute('aria-label','Quick slot');options(slot,Array.from({length:8},(_,n)=>[String(n),'Slot '+(n+1)]),'0');assign.append(slot,btn('Assign exact',()=>{notice(api.assignHotbar(Number(slot.value),i.instanceId),'Quick slot assigned');invalidate();}));if(d.components.consumable||d.components.battery)assign.append(btn('Assign type',()=>{notice(api.assignHotbar(Number(slot.value),i.instanceId,true),'Quick slot assigned');invalidate();}));assign.append(btn('Clear slot',()=>{notice(api.clearHotbar(Number(slot.value)),'Quick slot cleared');invalidate();}));const food=foodControls(i,d),care=medicalControls(i,d,inspect.querySelector('[aria-label="Target injury"]')?.value);inspect.replaceChildren(name,meta,desc,...(care?[care]:[]),...(food?[food]:[]),fact,actionList,transferRow,...(owned?[assign]:[]));}
 function render(){if(destroyed||!active||dragging)return;const e=api.engine();if(knownEngine!==e){for(const p of Object.values(panels)){p.rows.clear();p.list.replaceChildren();}knownEngine=e;selected=null;personal='player:main';detailSig='';page.personal=page.nearby=0;lastNotice='';set(status,'');status.dataset.error='false';}const personalChoices=accessiblePersonal();if(!personalChoices.some(([id])=>id===personal))personal='player:main';options(left.select,personalChoices,personal);const ext=external(),near=api.nearby();const nearChoices=[['ground','Nearby loose items'],...near.filter(x=>x.kind==='fixture').map(x=>[x.id,x.label+' · '+api.fixtureStatus(x)]),...near.filter(x=>x.kind==='item'&&api.registry.require(e.get(x.instanceId)?.definitionId??x.item).components.container).map(x=>['worldbag:'+x.instanceId,api.registry.require(e.get(x.instanceId).definitionId).name+' · on ground'])];if(ext&&!nearChoices.some(([id])=>id===ext.id))nearChoices.push([ext.id,ext.label]);options(right.select,nearChoices,ext?.id??'ground');const p=e.container(personal),r=ext&&e.container(ext.id),ground=near.filter(x=>x.kind==='item').map(x=>e.get(x.instanceId)).filter(Boolean);const cap=c=>c?`${kg(c.massG)} / ${kg(c.maxMassG)} · ${(c.volumeMl/1000).toFixed(1)} / ${(c.maxVolumeMl/1000).toFixed(1)} L`:'';set(left.meta,cap(p));set(right.meta,r?cap(r):`${ground.length} loose item(s) · ${nearChoices.length-1} storage target(s)`);right.p.classList.toggle('pz-no-nearby',!ext&&!ground.length&&nearChoices.length===1);root.classList.toggle('pz-compact',right.p.classList.contains('pz-no-nearby'));const cat=category.value;options(category,[['','All categories'],...[...new Set(api.registry.list().map(d=>d.category))].sort().map(v=>[v,v[0].toUpperCase()+v.slice(1)])],cat);const l=e.encumbrance();set(loadText,`${kg(l.actualMassG)} carried`);set(loadNote,`${kg(l.effectiveMassG)} effective / ${kg(l.comfortableMassG)} · ${l.stage}`);loadFill.style.width=Math.min(100,l.ratio/1.5*100)+'%';load.dataset.stage=l.stage;renderRows(left,'personal',p?.items??[]);renderRows(right,'nearby',r?.items??ground);const gear=e.equipment();for(const [slot,n] of slotNodes){const i=e.get(gear[slot]);set(n.lastChild,i?api.registry.require(i.definitionId).name:'Empty');n.dataset.filled=String(!!i);}for(let k=0;k<8;k++){const n=hotNodes[k],i=api.hotbar().resolve(k);set(n.children[1],i?api.registry.require(i.definitionId).name:api.hotbar().slots[k]?'Unavailable':'Empty');const assigned=api.hotbar().slots[k],quantity=i&&assigned?.kind==='definition'?e.carried().filter(x=>x.definitionId===i.definitionId&&e.canUse(x.instanceId)&&(!isVessel(api.registry.require(i.definitionId))||x.state.liquid.amountMl>0)).reduce((n,x)=>n+x.quantity,0):i?.quantity;set(n.children[2],i?`×${quantity} ${i.state.power?'Charge '+Math.ceil(i.state.power.charge)+'% · '+Math.round(i.condition)+'%':itemFacts(i,api.registry.require(i.definitionId),api.foodMinute?.()).slice(0,2).join(' · ')}`:'');n.title=i?itemFacts(i,api.registry.require(i.definitionId),api.foodMinute?.()).join(' · '):'';}if(selected&&!e.canUse(selected)&&!(r?.items??ground).some(i=>i.instanceId===selected))selected=null;renderMedical();renderDetail();craftingCatalogue.render();}
 function invalidate(){if(scheduled||destroyed||!active)return;scheduled=true;queueMicrotask(()=>{scheduled=false;render();});}
 function key(e){if(craftingCatalogue.key(e))return true;if(e.repeat&&['Enter','Space'].includes(e.code)&&e.target?.tagName==='BUTTON'){e.preventDefault();return true;}if(e.code==='Escape'&&closeMenu()){e.preventDefault();return true;}if(menu&&['ArrowDown','ArrowUp'].includes(e.code)){const b=[...menu.querySelectorAll('button')],i=b.indexOf(document.activeElement);b[(i+(e.code==='ArrowDown'?1:b.length-1))%b.length]?.focus();e.preventDefault();return true;}if(['ArrowDown','ArrowUp'].includes(e.code)&&e.target?.classList.contains('pz-item-row')){const n=e.code==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;n?.focus();e.preventDefault();return true;}return false;}
 return {root,invalidate,render,key,open(){active=true;root.hidden=false;render();},close(){active=false;dragging=false;craftingCatalogue.close(false);closeMenu();root.hidden=true;},destroy(){destroyed=true;craftingCatalogue.close(false);root.remove();},notice(message){lastNotice=message;set(status,message);},get selected(){return selected;}};
}

// B06-P13: read-only catalogue inside the existing inventory; no recipe execution or grants.
import {B06_RECIPES} from 'pz/resource-processing.mjs';
import {PHYSICAL_BARRIER,STRUCTURAL_POLICY} from 'pz/material-lineage-fixture.mjs';
const catalogRows=Object.freeze([
 {id:'saw-log-planks',name:'Saw raw log into planks',inputs:Object.fromEntries(B06_RECIPES[0].inputs.map(x=>[x.definitionId,x.quantity])),output:{'PZ-MAT-001':2},tool:{...B06_RECIPES[0].tool,minimum:B06_RECIPES[0].tool.minCondition},seconds:B06_RECIPES[0].seconds,site:'Woodworking station (unapproved)'},
 {id:'barrier',name:'Low timber barrier (candidate)',inputs:PHYSICAL_BARRIER.inputs,output:{},tool:PHYSICAL_BARRIER.tool,seconds:PHYSICAL_BARRIER.seconds,site:'West grass · E24 N60 · surveyed, not approved'},
 {id:'repair',name:'Barrier repair (fixture policy)',inputs:STRUCTURAL_POLICY.repair.inputs,output:{},tool:STRUCTURAL_POLICY.repair.tool,seconds:STRUCTURAL_POLICY.repair.seconds,site:'Requires an installed, repairable barrier'},
 {id:'remove',name:'Barrier removal (fixture policy)',inputs:{},output:{'PZ-MAT-001':STRUCTURAL_POLICY.dismantle.healthyPlanks},tool:STRUCTURAL_POLICY.dismantle.tool,seconds:STRUCTURAL_POLICY.dismantle.seconds,site:'Requires safe removal; healthy yield up to 3, damaged/broken 1 plank'}
]);
export function craftingCatalogueFacts(engine,registry,recipeId='saw-log-planks',destinationId='player:main'){
 const row=catalogRows.find(r=>r.id===recipeId);if(!row)throw Error('Unknown crafting catalogue entry');
 const accessible=engine.carried().filter(i=>engine.canUse(i.instanceId));const items=Object.entries(row.inputs).map(([id,required])=>({id,name:registry.require(id).name,required,owned:accessible.filter(i=>i.definitionId===id&&i.condition>0).reduce((n,i)=>n+i.quantity,0)}));
 const tool=engine.get(engine.equipment().primaryHand),validTool=tool?.definitionId===row.tool.definitionId&&engine.canUse(tool.instanceId)&&tool.quantity===1&&tool.condition>=row.tool.minimum;
 const destinations=engine.personalContainers().filter(c=>!['overflow','carry','mount'].includes(c.type)&&engine.canStoreCarried(loc(c.containerId))).map(c=>({id:c.containerId,label:names[c.containerId]??registry.require(engine.get(c.ownerItemId).definitionId).name+' · '+c.ownerItemId,freeMassG:Math.max(0,c.maxMassG-c.massG),freeVolumeMl:Math.max(0,c.maxVolumeMl-c.volumeMl)}));
 const destination=destinations.find(c=>c.id===destinationId)??destinations[0]??null,output=Object.entries(row.output).reduce((s,[id,q])=>{const d=registry.require(id);return {massG:s.massG+d.massG*q,volumeMl:s.volumeMl+d.volumeMl*q}}, {massG:0,volumeMl:0});
 const inputMassG=items.reduce((n,i)=>n+registry.require(i.id).massG*i.required,0),inputVolumeMl=items.reduce((n,i)=>n+registry.require(i.id).volumeMl*i.required,0);
 return {id:row.id,name:row.name,items,tool:{name:registry.require(row.tool.definitionId).name,minimum:row.tool.minimum,wear:row.tool.wear,equipped:validTool===true,condition:tool?.definitionId===row.tool.definitionId?tool.condition:null},seconds:row.seconds,site:row.site,destinations,destination,output,inputMassG,inputVolumeMl,live:false,structure:'No live structure registered; integrity and progress not applicable',reason:'LOCKED · P01 has no approved live woodworking or construction site or finite source. Catalogue only; no build action available.',capacityNote:'Current free space only. Inputs consumed in the same container may free space; parent limits and exact placement are checked by the authoritative transaction. No world-drop fallback is approved.'};
}
// Key policy used by both the existing inventory handler and the modal's capture handler.
export function craftingCatalogueKey(code,{shift=false,index=0,count=1}={}){
 if(code==='Escape'||code==='KeyX')return {kind:'close'};
 if(code==='Tab')return {kind:'focus',index:(index+(shift?-1:1)+count)%count};
 if(['Enter','Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Home','End'].includes(code))return {kind:'native'};
 return {kind:'block'};
}
function createCraftingCatalogue(parent,api){
 const openButton=btn('Crafting & building · Locked',()=>open());openButton.setAttribute('aria-haspopup','dialog');
 const dialog=el('dialog','pz-craft-catalogue');dialog.setAttribute('aria-label','Crafting and construction catalogue');Object.assign(dialog.style,{background:'#182020',color:'#e7eade',border:'1px solid #83968a',width:'min(560px,88vw)',maxHeight:'80vh',overflow:'auto',padding:'18px'});
 const heading=el('h2','','Crafting & building'),note=el('p','','Optional catalogue · no resource grants or required story crafting.'),recipe=el('select'),dest=el('select'),body=el('div'),closeButton=btn('Close catalogue',()=>close());recipe.setAttribute('aria-label','Recipe or blueprint');dest.setAttribute('aria-label','Output destination');body.setAttribute('role','status');body.setAttribute('aria-live','polite');body.setAttribute('aria-atomic','true');
 options(recipe,catalogRows.map(r=>[r.id,r.name]),catalogRows[0].id);const recipeLabel=el('label','','Recipe '),destLabel=el('label','','Destination ');recipeLabel.append(recipe);destLabel.append(dest);dialog.append(heading,note,recipeLabel,destLabel,body,closeButton);parent.append(openButton,dialog);
 let sig='',returnFocus=null;const focusables=()=>[recipe,dest,closeButton].filter(n=>!n.disabled);
 function render(){if(!dialog.open)return;const f=craftingCatalogueFacts(api.engine(),api.registry,recipe.value,dest.value);options(dest,f.destinations.map(c=>[c.id,c.label]),f.destination?.id??'');dest.disabled=!f.destination;const next=JSON.stringify(f);if(next===sig)return;sig=next;
 const text=el('p','','■ '+f.reason),facts=el('dl','pz-facts');const add=(a,b)=>facts.append(el('dt','',a),el('dd','',b));for(const i of f.items)add(i.name,`${i.owned} accessible usable / ${i.required} required`);add('Input load',`${kg(f.inputMassG)} · ${(f.inputVolumeMl/1000).toFixed(2)} L`);add('Tool',`${f.tool.name} · ${f.tool.equipped?'equipped and usable':'not equipped or worn'} · condition ${f.tool.condition??'—'} / min ${f.tool.minimum}% · wear ${f.tool.wear}`);add('Game-time duration',`${f.seconds} seconds`);add('Station / site',f.site);add('Current destination space',f.destination?`${kg(f.destination.freeMassG)} · ${(f.destination.freeVolumeMl/1000).toFixed(2)} L free`:'No eligible carried storage');add('Maximum output',`${kg(f.output.massG)} · ${(f.output.volumeMl/1000).toFixed(2)} L`);add('Structure / progress',f.structure);body.replaceChildren(text,facts,el('p','',f.capacityNote),el('p','','Opening barricade and shelter: not approved. No live interaction target.'));
 }
 function open(){if(dialog.open)return;returnFocus=document.activeElement;sig='';dialog.showModal();render();recipe.focus();}
 function restore(){const n=returnFocus;returnFocus=null;if(n?.isConnected&&parent.isConnected)n.focus({preventScroll:true});}
 function close(restoreFocus=true){if(!restoreFocus)returnFocus=null;if(dialog.open)dialog.close();if(restoreFocus)restore();}
 function key(e){if(!dialog.open)return false;const nodes=focusables(),i=nodes.indexOf(document.activeElement);const k=craftingCatalogueKey(e.code,{shift:e.shiftKey,index:i<0?0:i,count:nodes.length});if(k.kind==='close'){e.preventDefault();close();}else if(k.kind==='focus'){e.preventDefault();nodes[k.index]?.focus();}else if(k.kind==='block'||e.repeat&&['Enter','Space'].includes(e.code))e.preventDefault();return true;}
 dialog.addEventListener('keydown',e=>{if(key(e))e.stopPropagation();});dialog.addEventListener('keyup',e=>e.stopPropagation());dialog.addEventListener('cancel',e=>{e.preventDefault();close();});dialog.addEventListener('close',restore);recipe.onchange=dest.onchange=render;return {render,key,close};
}

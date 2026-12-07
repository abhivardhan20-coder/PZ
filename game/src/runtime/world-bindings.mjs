import {canOccupy as a10Occupy,slabHeadroom as a10Headroom,supportAt as a10Support} from 'pz/a10-core.mjs';
// Legacy canonical district seeds 840115 and 840116. Preserve both fixture ID
// and loot-origin key when the corresponding shelf moves to the rebuilt store.
// Ordering is the authored shelf group order, not random merchandise count.
const A10_LEGACY_RETAIL={"bakery":[[190,"VIS_A15_shelf:4850:380:8250"],[202,"VIS_A15_shelf:4850:790:8250"],[214,"VIS_A15_shelf:4850:1260:8250"],[249,"VIS_A15_shelf:950:380:5900"],[253,"VIS_A15_shelf:950:790:5900"],[257,"VIS_A15_shelf:950:1260:5900"],[271,"VIS_A15_shelf:10680:380:-100"],[276,"VIS_A15_shelf:10680:790:-100"],[278,"VIS_A15_shelf:10680:1260:-100"]],"pharmacy":[[77,"VIS_A16_gondola_shelf:-9350:310:-4760"],[90,"VIS_A16_gondola_shelf:-9350:600:-4760"],[104,"VIS_A16_gondola_shelf:-9350:910:-4760"],[119,"VIS_A16_gondola_shelf:-9350:1180:-4760"],[208,"VIS_A16_gondola_shelf:-3450:310:-4760"],[222,"VIS_A16_gondola_shelf:-3450:600:-4760"],[233,"VIS_A16_gondola_shelf:-3450:910:-4760"],[250,"VIS_A16_gondola_shelf:-3450:1180:-4760"],[300,"VIS_A16_wall_shelf:-10150:1150:4860"],[304,"VIS_A16_wall_shelf:-10150:1448:4860"],[325,"VIS_A16_wall_shelf:-8430:1150:4860"],[329,"VIS_A16_wall_shelf:-8430:1448:4860"],[353,"VIS_A16_wall_shelf:-6720:1150:4860"],[358,"VIS_A16_wall_shelf:-6720:1448:4860"],[380,"VIS_A16_wall_shelf:-5010:1150:4860"],[385,"VIS_A16_wall_shelf:-5010:1448:4860"],[412,"VIS_A16_wall_shelf:-3300:1150:4860"],[415,"VIS_A16_wall_shelf:-3300:1448:4860"],[461,"VIS_A16_G2_gondola_shelf:-7383:310:-4760"],[475,"VIS_A16_G2_gondola_shelf:-7383:600:-4760"],[488,"VIS_A16_G2_gondola_shelf:-7383:910:-4760"],[500,"VIS_A16_G2_gondola_shelf:-7383:1180:-4760"],[520,"VIS_A16_G3_gondola_shelf:-5417:310:-4760"],[535,"VIS_A16_G3_gondola_shelf:-5417:600:-4760"],[551,"VIS_A16_G3_gondola_shelf:-5417:910:-4760"],[565,"VIS_A16_G3_gondola_shelf:-5417:1180:-4760"]]};
export function a10RetailStorage(prefix,model){
 const legacy=A10_LEGACY_RETAIL[prefix];if(!legacy)return [];
 const expected=prefix==='bakery'?840115:840116;
 const rows=model.boxes.filter(b=>b.y<1.6&&(prefix==='bakery'?/VIS_A15_shelf$/.test(b.id):/gondola_shelf$|(?:rear_stock_a|rear_stock_b|dispensary_stock|retail_north|retail_free)_shelf$/.test(b.id)));
 if(model.seed!==expected||rows.length!==legacy.length)throw Error('Unexpected A10 retail migration schedule: '+prefix);
 return rows.map((b,i)=>{const [j,objectKey]=legacy[i],gondola=/gondola_shelf$/.test(b.id),x=gondola?b.x+(b.x<8?1:-1)*(b.w/2+.07):b.x,z=gondola?b.z:b.z-b.d/2-.06;
 return {id:prefix+':'+j,type:'shelf',label:prefix==='pharmacy'?(gondola?'Pharmacy gondola shelf':'Pharmacy stock shelf'):'Bakery stock shelf',local:[x,b.y+.12,z],objectKey,capacity:gondola?[12000,50000]:[15000,Math.min(65000,Math.round(b.w*b.d*.22*1e6))]};});
}
// Register only authored storage with a tested front-side approach. New upper
// containers use stable placement IDs rather than generated geometry indices.
export function a10UpperStorage(model){
 const ids=new Map(model.colliders.map(b=>[b.id,b])),out=[];
 for(const p of [...model.libraryPlacements,...model.commonsPlacements]){
  if(!['bookshelf','cabinet','filing-storage','shelf','tall-cabinet','base-cabinet','low-cabinet','sideboard','storage'].includes(p.kind))continue;
  const b=p.colliderIds.map(id=>ids.get(id)).filter(Boolean).sort((a,b)=>b.w*b.d-a.w*a.d)[0];if(!b)continue;
  const y=p.id.startsWith('L2:')?7:10.2,front=p.kind==='filing-storage'||p.id==='L3:dining-sideboard'?[1,0]:[Math.sin(b.yaw),Math.cos(b.yaw)];
  const depth=p.kind==='filing-storage'||p.id==='L3:dining-sideboard'?b.w/2:b.d/2;
  const tangent=[front[1],-front[0]],width=p.kind==='filing-storage'||p.id==='L3:dining-sideboard'?b.d:b.w;
  const offset=[0,-.25,.25,-.4,.4].map(v=>v*width).find(v=>[.45,.65,.85].some(d=>{const x=b.x+tangent[0]*v+front[0]*(depth+d),z=b.z+tangent[1]*v+front[1]*(depth+d);return Math.abs(a10Support(model,x,z,y)-y)<.04&&a10Occupy(model,x,y,z)&&a10Headroom(model,x,y,z)>=1.75;}));
  if(offset===undefined)continue;
  const type=p.kind==='filing-storage'?'drawer':p.kind==='bookshelf'||p.kind==='shelf'?'shelf':'cupboard',table=p.room==='Dry Pantry'?'retail.bakery.shelf':'residential.living.sideboard';
  out.push({id:'A10:'+p.id,type,label:p.room+' '+p.kind.replaceAll('-',' '),local:[b.x+tangent[0]*offset+front[0]*(depth+.09),y+Math.min(1.1,b.y+b.h/2-y-.04),b.z+tangent[1]*offset+front[1]*(depth+.09)],lootTable:table,lootKey:'Hillview:A10:'+p.id,capacity:type==='drawer'?[8000,18000]:[12000,35000]});
 }
 return out;
}
import {WATER_FIXTURES} from 'pz/water-sources.mjs';
import {placement,delta,inBounds,rankTargets} from 'pz/world-items.mjs';
// Authored furniture descriptors, rather than generated Three UUIDs, identify storage.
export function createWorldBindings({T,APC,apartment,mixed,bakery,pharmacy,house,vehicles,roomBoxes,dynamicBoxes,cameraBox,createVolumeIndex,world}){
 const fixtures=[],surfaces=[],solids=[],preparationStations=[];
 const add=(id,type,label,point,opener=null,metadata={})=>fixtures.push({id:'fixture:'+id,type,label,point,opener,...metadata});
 const apt=(x,y,z)=>APC.toWorld(x,y,z),mx=(x,y,z)=>mixed.worldPoint(x,y,z);
 const put=(id,b,transform,swap=false)=>{const p=transform(b.x,b.y,b.z),size=swap?[b.d,b.h,b.w]:[b.w,b.h,b.d];const q=cameraBox(id,p,size);solids.push(q);return q;};
 const top=(id,b,transform,swap=false)=>{const p=transform(b.x,b.y+b.h/2,b.z),w=swap?b.d:b.w,d=swap?b.w:b.d;surfaces.push({id,y:p[1],x0:p[0]-w/2,x1:p[0]+w/2,z0:p[2]-d/2,z1:p[2]+d/2});};
 const furnitureIds=new Set(apartment.model.furniture.map(f=>'COL_A09_'+f.id));
 for(const b of apartment.model.boxes.filter(b=>b.furnitureId)){const id='apt:'+b.id;put(id,b,apt,true);if((/table|coffee/.test(b.furnitureId)&&b.mat==='oak'&&b.h<=.065&&b.w>.35&&b.d>.3)||b.mat==='worktop')top(id,b,apt,true);}
 const worktop=apartment.model.boxes.find(b=>b.furnitureId==='L1_kitchen'&&b.mat==='worktop'&&b.w>.35&&b.d>1);
 if(worktop){
  const u=worktop.x-worktop.w/2+.015,n=worktop.z,foot=worktop.level*APC.spec.storey;
  const supported=APC.supportAt(apartment.model,u-1,n,foot+.1);
  if(Number.isFinite(supported)&&Math.abs(supported-foot)<.15&&APC.canOccupy(apartment.model,u-1,supported,n)){
   preparationStations.push(Object.freeze({id:'station:A09:U101:worktop',label:'Apartment kitchen worktop',
     kind:'preparation',capability:'no-heat',surfaceId:'apt:'+worktop.id,
     point:()=>apt(u,worktop.y+worktop.h/2+.055,n)}));
  }
 }
 for(const f of apartment.model.furniture){const name=f.id.replace(/^L\d+_/,'');const y=f.level*3.2;const p=(x,h,z)=>()=>apt(x,y+h,z);
  if(name==='kitchen'){for(let i=0;i<3;i++)add(f.id+':base'+i,'cupboard','Kitchen cupboard '+(i+1),p(8.075,.52,4.73+i*.6),null,{capacity:[12000,30000]});for(let i=0;i<3;i++)add(f.id+':upper'+i,'cupboard','Upper kitchen cupboard '+(i+1),p(8.37,1.95,4.73+i*.6),null,{capacity:[7000,20000]});}
  if(name==='fridge'){add(f.id+':cold','refrigerator','Refrigerator',p(7.99,1.40,6.75),null,{capacity:[35000,125000]});add(f.id+':lower','freezer','Freezer compartment',p(7.99,.49,6.75),null,{capacity:[12000,45000]});}
  if(/sideboard|dresser|bedside/.test(name)){const [x,h,z]=f.min.map((v,i)=>(v+f.max[i])/2);const pt=name.includes('bedside')?()=>apt(f.min[0]-.08,Math.min(h,y+.48),z):name.includes('dresser')?()=>apt(x,y+.5,f.min[2]-.08):()=>apt(x,y+.55,f.max[2]+.08);add(f.id,name.includes('bedside')?'drawer':'cupboard',name.replaceAll('_',' '),pt);}
 }
 for(const [prefix,model] of [['bakery',bakery.model],['pharmacy',pharmacy.model]]){
  for(const [j,b] of model.boxes.entries()){
   const id=prefix+':'+j;put(id,b,mx);if(/(?:stainless_worktop|counter_surface|_shelf)$/.test(b.id))top(id,b,mx);
  }
  for(const f of a10RetailStorage(prefix,model))add(f.id,f.type,f.label,()=>mx(...f.local),null,{objectKey:f.objectKey,capacity:f.capacity});
 }
 add('bakery:till','drawer','Bakery till drawer',()=>mx(...bakery.model.sockets.SOCKET_A15_DRAWER.position),bakery.opener);
 add('pharmacy:staff','medicalCabinet','Pharmacy staff cabinet',()=>mx(8.8,.53,7.45),pharmacy.hinge);
 for(const f of a10UpperStorage(mixed.model))add(f.id,f.type,f.label,()=>mx(...f.local),null,{lootTable:f.lootTable,lootKey:f.lootKey,capacity:f.capacity});
 for(const [id,o] of Object.entries(vehicles.items)){const op=o.visual.openers.get('trunk')?.opener;const cargo=o.visual.openers.get('cargoLeft')?.opener;const rear=()=>{return o.visual.group.localToWorld(new T.Vector3(0,.40,o.s.L/2+.09)).toArray();};if(op)add('vehicle:'+id+':trunk','trunk',o.s.name+' trunk',rear,op);else if(cargo)add('vehicle:'+id+':cargo','suvCargo',o.s.name+' cargo',rear,cargo);}
 // Only actual accepted furniture descriptors from the house model. No virtual garage or glovebox.
 for(const f of house.model?.furniture??[]){const r=house.model.rooms.find(x=>x.id===f.room&&x.i===f.floor);if(!r)continue;const kind=({kitchen:['cupboard','residential.kitchen.cupboard',[18000,55000]],island:['cupboard','residential.kitchen.cupboard',[12000,30000]],fridge:['refrigerator','residential.kitchen.fridge',[35000,120000]],bedside:['drawer','residential.bedroom.drawer',[3000,7000]],dresser:['cupboard','residential.bedroom.wardrobe',[12000,35000]],wardrobe:['cupboard','residential.bedroom.wardrobe',[25000,65000]],vanity:['cupboard','residential.bathroom.cabinet',[8000,20000]],console:['cupboard','residential.living.sideboard',[8000,25000]],sideboard:['cupboard','residential.living.sideboard',[10000,30000]],bookshelf:['cupboard','residential.living.sideboard',[15000,35000]],bookcase:['shelf','residential.living.sideboard',[8000,22000]]})[f.name];if(!kind)continue;
  const [type,table,capacity]=kind,room=f.room.replace(/[^a-zA-Z0-9]+/g,'_'),key='A11:L'+f.floor+':'+room+':'+f.name;
  // Cabinet fronts face local -Z. Authored descriptor already includes mirrored yaw.
  const dx=-Math.sin(f.ry),dz=-Math.cos(f.ry),depth=Math.abs(dx)*f.w/2+Math.abs(dz)*f.d/2;
  const ax=f.x+dx*(depth+.08),az=f.z+dz*(depth+.08);if(ax<r.a||ax>r.b||az<r.c||az>r.d)continue;const approach=[.4,.65,.9,1.15].some(v=>{const x=ax+dx*v,z=az+dz*v;return x>r.a+.28&&x<r.b-.28&&z>r.c+.28&&z<r.d-.28&&!house.model.furniture.some(q=>q!==f&&q.floor===f.floor&&x>q.bounds[0]-.28&&x<q.bounds[1]+.28&&z>q.bounds[2]-.28&&z<q.bounds[3]+.28);});if(!approach)continue;const p=(h)=>()=>house.world(ax,r.y+h,az);
  add(key,type,f.room+' '+f.name,p(f.name==='fridge'?.75:f.name==='wardrobe'?1:.48),null,{lootTable:table,lootKey:'Hillview:'+key,capacity});
  if(f.name==='fridge')add(key+':freezer','freezer','House freezer',p(1.56),null,{lootTable:'residential.kitchen.freezer',lootKey:'Hillview:'+key+':freezer',capacity:[12000,35000]});
 }
 // Retain earlier fixture IDs for save compatibility; canonical keys contain authored location and object.
 for(const f of fixtures){if(f.lootTable)continue;const id=f.id.slice(8);let table,key;
  if(/^L1_/.test(id)){table=id.includes('kitchen')?'residential.kitchen.cupboard':id.includes('fridge')?(f.type==='freezer'?'residential.kitchen.freezer':'residential.kitchen.fridge'):id.includes('bedside')?'residential.bedroom.drawer':id.includes('dresser')?'residential.bedroom.wardrobe':'residential.living.sideboard';key='Hillview:A09:L1:U101:'+id;}
  else if(id.startsWith('bakery:')){table=id.endsWith(':till')?'retail.bakery.till':'retail.bakery.shelf';key='Hillview:A10:L0:Bakery:'+(f.objectKey??id);}
  else if(id.startsWith('pharmacy:')){table=id.endsWith(':staff')?'retail.pharmacy.staff':'retail.pharmacy.shelf';key='Hillview:A10:L0:Pharmacy:'+(f.objectKey??id);}
  else if(id.startsWith('vehicle:')){table=id.endsWith(':cargo')?'vehicle.cargo':'vehicle.trunk';key='Hillview:Fleet:'+id;}
  if(table){f.lootTable=table;f.lootKey=key;}
 }
 // Separate interaction collision index. Existing locomotion/camera collision stays untouched.
 const retailBroad=/^COL_A1[56]_/;const boxes=[...roomBoxes.filter(b=>!furnitureIds.has(b.id)&&!retailBroad.test(b.id)),...solids];
 const index=createVolumeIndex(boxes,dynamicBoxes);
 function visible(a,b){const d=delta(b,a),len=Math.hypot(...d);if(len<.01)return true;const hit=index.sweep(a,d,0,false);return hit.fraction>=1-Math.min(.04,.025/len);}
 function clear(p,half,s){const [x,y,z]=p;for(const b of boxes){if(b.id===s.id||b.highX<=x-half[0]||b.lowX>=x+half[0]||b.highZ<=z-half[2]||b.lowZ>=z+half[2]||b.p[1]+b.half[1]<=y+.012||b.p[1]-b.half[1]>=y+2*half[1])continue;return false;}return true;}
 function describe(p){const [x,y,z]=p;if(x>=22&&x<=36&&z>=-83&&z<=-65)return {building:'A09',floor:Math.floor((y-2.405+.10)/3.2)};if(x>=60.8&&x<=87.2&&z>=-85.2&&z<=-64.8)return {building:'A10',floor:([0,3.8,7,10.2].reduce((n,h,i)=>y-mixed.pad+.10>=h?i:n,0))};if(house.near(x,z))return {building:'A11',floor:Math.floor(house.local(...p)[1]/3.2)};return {building:'outdoor',floor:0};}
 const waterTargets=WATER_FIXTURES.map(d=>({...d,kind:'waterSource'}));
 function inReach(entries,player,id){
  return rankTargets(entries.filter(e=>!id||e.id===id).map(e=>({...e,pos:e.point()})),{...player,visible,range:1.9})[0]??null;
 }
 return {fixtures,visible,describe,preparationStations,waterTargets,
  preparationTarget:(player,id)=>inReach(preparationStations,player,id),
  waterTarget:(player,id)=>inReach(waterTargets,player,id),
  place(args){return placement({...args,surfaces,walk:(p,x,z)=>world.walk(p,x,z),visible,clear:(p,h,s)=>clear(p,h,s)&&(!args.additionalClear||args.additionalClear(p,h,s)),describe});},surfaces};
}

// B06-P05 isolated workstation candidate. Never called by createWorldBindings or the host.
import {createRegistry as createDistrictRegistry} from 'pz/a35-registry.mjs';
import {cameraBox as craftBox,createVolumeIndex as craftIndex} from 'pz/survival-motion-core.mjs';
import {deepFreeze as freezeCraft} from 'pz/item-registry.mjs';
export const CRAFT_STATION_CANDIDATE=freezeCraft({id:'station:B06:A01:west-work:01',siteId:'B06:site:work:west-grass:01',fixtureId:'fixture:P08:wood-processing',capability:'wood-processing',revision:0,origin:[20,1.886,-60],yaw:0,dimensions:[1.4,1,.7],surfaceY:.94,approved:false,live:false,reason:'No approved live log/saw supply or signed P01 station; P02/P04 fixture only'});
export function createCraftStationFixture(T,{staticBoxes=[],dynamicBoxes=()=>[],groundAt}={}){
 if(typeof groundAt!=='function')throw Error('Fixture requires ground support evidence');
 const d=CRAFT_STATION_CANDIDATE,[x,y,z]=d.origin,group=new T.Group();group.name='VIS_'+d.id;group.position.set(x,y,z);
 const wood=new T.MeshStandardMaterial({color:0x826447,roughness:.87}),edge=new T.MeshStandardMaterial({color:0x665341,roughness:.91}),steel=new T.MeshStandardMaterial({color:0x484b49,roughness:.73,metalness:.55});
 const materials=[wood,edge,steel],geometries=[],colliderDescriptors=[];
 const world=p=>p.map((v,i)=>v+d.origin[i]);
 function part(name,p,size,mat,collide=true){const g=new T.BoxGeometry(...size);geometries.push(g);const m=new T.Mesh(g,mat);m.name='VIS_'+name;m.position.fromArray(p);m.castShadow=m.receiveShadow=true;group.add(m);if(collide)colliderDescriptors.push(craftBox('COL_'+d.id+':'+name,world(p),size));return m;}
 // Four separate top planks with seams, legs adjusted to surveyed support, rails and fasteners.
 for(let i=0;i<4;i++)part('top'+i,[0,.905,-.2625+i*.175],[1.4,.07,.173],wood);
 const feet=[];for(const lx of [-.59,.59])for(const lz of [-.25,.25]){const h=groundAt(x+lx,z+lz)-y;if(!Number.isFinite(h)||Math.abs(h)>.045){for(const g of geometries)g.dispose();for(const m of materials)m.dispose();throw Error('Unsupported candidate foot');}feet.push(h);const bottom=h-.005;part('leg'+feet.length,[lx,(.87+bottom)/2,lz],[.075,.87-bottom,.075],edge);part('shoe'+feet.length,[lx,h+.009,lz],[.10,.018,.10],steel,false);}
 for(const lz of [-.25,.25])part('rail'+lz,[0,.72,lz],[1.18,.09,.055],edge);
 for(const lx of [-.59,.59])part('brace'+lx,[lx,.27,0],[.055,.075,.5],edge);
 for(const lx of [-.59,.59])for(const lz of [-.25,.25])part('fastener'+lx+':'+lz,[lx,.941,lz],[.024,.002,.024],steel,false);
 const sockets={contact:world([0,1.04,.10]),offhand:world([-.22,1.04,.17]),interaction:world([0,.95,.25])};
 for(const [name,p] of Object.entries(sockets)){const o=new T.Group();o.name='SOCKET_'+name.toUpperCase();o.position.fromArray(p.map((v,i)=>v-d.origin[i]));group.add(o);}
 // Non-inventory test stock, not a harvest or an item grant. Never registered as loot.
 const stock=part('fixture-test-stock',[0,.99,.10],[.68,.10,.16],edge,false);stock.userData.fixtureOnly=true;
 const district=createDistrictRegistry([{group,colliderDescriptors,sockets}]);const index=craftIndex([...staticBoxes,...colliderDescriptors],dynamicBoxes);
 const visible=(a,b)=>index.sweep(a,delta(b,a),0,false).fraction>=.985;
 function target(player){if(!player||!Array.isArray(player.pos)||player.pos.length!==3||!player.pos.every(Number.isFinite)||!Number.isFinite(player.yaw))return null;const [px,py,pz]=player.pos;if(Math.cos(player.yaw)<.7||Math.abs(px-x)>.36||pz-z<.65||pz-z>.95||Math.abs(py-groundAt(px,pz))>.06)return null;
  const body=[px,py+.85,pz];if(index.sweep(body,[0,0,0],.28,false).fraction<1)return null;
  return rankTargets([{id:d.id,kind:'craftStation',pos:sockets.interaction,capability:d.capability,revision:d.revision,locked:true,reason:d.reason}],{...player,visible,range:1.9})[0]??null;}
 const surface={id:'surface:'+d.id,y:y+d.surfaceY,x0:x-.7,x1:x+.7,z0:z-.35,z1:z+.35};
 return {descriptor:d,group,sockets,feet,colliderDescriptors,surface,district,index,target,visible,live:false,dispose(){group.removeFromParent();for(const g of geometries)g.dispose();for(const m of materials)m.dispose();}};
}
// Subscribe only to the authoritative P04 ledger, not a UI/animation event.
export function bindCraftFixtureFeedback(fixture,station,fx){if(fixture?.live!==false||station?.live!==false)throw Error('Fixture feedback only');return fixture.subscribe(r=>{if(r?.world?.recipeId==='saw-log-planks'&&r.lossG===600&&r.outputs?.length===2&&r.tool?.conditionBefore-r.tool?.conditionAfter===3)fx.emit({id:'craft:'+r.eventId,material:'craft-saw',kind:'craft-commit',position:station.sockets.contact,normal:[0,1,0],sourceItemInstance:r.tool.id});});}

// Only the isolated P04 controller can be driven by this station candidate.
export function createCraftStationActionFixture(fixture,station,player){
 if(fixture?.live!==false||station?.live!==false||typeof player!=='function')throw Error('Fixture station controller only');
 let presentationTool=null;
 function reachable(){try{return !!station.target(player())&&fixture.snapshot().state.stationRevision===station.descriptor.revision;}catch{return false;}}
 const locked=()=>({ok:false,code:'STATION',reason:'Reach the surveyed working side; station or line of sight unavailable'});
 return Object.freeze({live:false,start(p){if(fixture.active())return {ok:false,code:'BUSY',reason:'Another action is active'};if(p?.stationId!==station.descriptor.id||p.stationRevision!==station.descriptor.revision||!reachable())return locked();fixture.setContext({reachable:true});const r=fixture.start({...p,stationId:station.descriptor.fixtureId});if(r.ok)presentationTool=p.toolId;return r;},
  tick(dt){if(!fixture.active())return null;if(!reachable()){fixture.setContext({reachable:false});presentationTool=null;return locked();}const r=fixture.tick(dt);if(r)presentationTool=null;return r;},
  cancel(){presentationTool=null;return fixture.cancel();},active(){const a=fixture.active();return a?{...a,toolId:presentationTool}:null;}});
}

// B06-P07: read-only placement preview. The ordinary host does not call this fixture.
import {CONSTRUCTION_KIT} from 'pz/item-assets.mjs';
import {look as placementLook,inBounds as placementInBounds} from 'pz/world-items.mjs';
export const PREVIEW_POLICY=freezeCraft({schema:1,live:false,blueprint:'barrier',siteId:CONSTRUCTION_KIT.siteId,anchor:[...CONSTRUCTION_KIT.sitePosition],gridMm:50,snapMm:200,yawStepDegrees:15,allowedSteps:[0],validationHz:10,playerRadius:.28,playerHeight:1.75,reason:'Site, source and physical bill of materials are not approved; no construction action is registered'});
export const PREVIEW_REASONS=freezeCraft({READY:'Spatial candidate passes; construction locked: no live approval',INPUT:'Invalid or incomplete preview input',BLUEPRINT:'Blueprint is unapproved or unavailable',SITE:'No approved attachment or surveyed candidate anchor',ANGLE:'Rotation is outside the surveyed yaw allowance',HEIGHT:'Candidate must use surveyed ground height',WATER:'Water or protected surface',SUPPORT:'Unsupported, hovering or excessive ground slope',DOOR:'Door, shutter or egress clearance blocked',STAIR:'Stair or landing clearance blocked',VEGETATION:'Protected vegetation clearance blocked',ACTOR:'Actor occupies or sweeps the footprint',VEHICLE:'Vehicle occupies or sweeps the footprint',DUPLICATE:'Candidate is already occupied by a structure',COLLISION:'Footprint intersects a solid or reserved clearance',ROUTE:'Required route or swept capsule is blocked',STANDING:'Survivor standing clearance or reach unavailable',LOS:'Aim, line of sight or camera clearance blocked',PENDING:'Spatial result stale; checking again',LOCKED:'Construction is disabled in P07; timed commit is not registered',CLOSED:'Preview is closed'});
const pvPoint=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
const pvBad=(code,detail=null)=>({ok:false,spatialOk:false,code,reason:PREVIEW_REASONS[code],detail,pose:null});
const pvTransform=(p,local,yaw)=>[p[0]+Math.cos(yaw)*local[0]+Math.sin(yaw)*local[2],p[1]+local[1],p[2]-Math.sin(yaw)*local[0]+Math.cos(yaw)*local[2]];
// Separating-axis test for two yaw-only boxes. Touching within 2 mm is rejected.
function pvOverlap(a,b,margin=.002){if(Math.abs(a.p[1]-b.p[1])>a.half[1]+b.half[1]+margin)return false;const axes=o=>[[o.c,-o.s],[o.s,o.c]],aa=axes(a),bb=axes(b),d=[b.p[0]-a.p[0],b.p[2]-a.p[2]],dot=(p,q)=>p[0]*q[0]+p[1]*q[1];return [...aa,...bb].every(axis=>Math.abs(dot(d,axis))<=Math.abs(dot(aa[0],axis))*a.half[0]+Math.abs(dot(aa[1],axis))*a.half[2]+Math.abs(dot(bb[0],axis))*b.half[0]+Math.abs(dot(bb[1],axis))*b.half[2]+margin);}
const pvBox=b=>b&&typeof b.id==='string'&&pvPoint(b.p)&&pvPoint(b.half)&&b.half.every(v=>v>0)&&[b.c,b.s,b.lowX,b.highX,b.lowZ,b.highZ].every(Number.isFinite)&&Math.abs(b.c*b.c+b.s*b.s-1)<1e-5;
const pvSegment=(a,b)=>delta(b,a);
const pvCapsule=(index,a,b)=>[.28,.5775,.875,1.1725,1.47].every(h=>index.sweep([a[0],a[1]+h,a[2]],pvSegment(a,b),.28,false).fraction>=1-1e-8);
// World snapshot is supplied by the isolated host fixture from the real collision owners.
// Every required collection must be present, even when empty. Never accept caller-provided approval.
export function createPlacementValidator(construction,world){
 if(!construction?.instantiate||!construction?.groundFit||typeof world?.walk!=='function'||typeof world.groundAt!=='function'||typeof world.zoneAt!=='function'||typeof world.snapshot!=='function')throw Error('Incomplete fixture world adapters');
 const model=construction.instantiate('barrier','near','intact');const proxies=structuredClone(model.userData.collisionProxies);construction.release(model);const a=PREVIEW_POLICY.anchor;
 function pick(player){if(!pvPoint(player?.pos)||!Number.isFinite(player.yaw)||!Number.isFinite(player.pitch))return null;const eye=[player.pos[0],player.pos[1]+(player.crouch?1.2:1.55),player.pos[2]],dir=placementLook(player.yaw,player.pitch);if(dir[1]>=-.04)return null;const t=(a[1]-eye[1])/dir[1];if(t<=0||t>2.5)return null;return eye.map((v,i)=>v+t*dir[i]);}
 function validate(request,player){
  let pose=null;const fail=(code,detail=null)=>({...pvBad(code,detail),pose});
  try{
   if(!request||!pvPoint(request.point)||!placementInBounds(request.point)||!Number.isSafeInteger(request.yawStep)||Math.abs(request.yawStep)>24||!pvPoint(player?.pos)||!Number.isFinite(player.yaw)||!Number.isFinite(player.pitch)||!pvPoint(player.cameraOffset))return fail('INPUT');
   if(request.blueprint!=='barrier')return fail('BLUEPRINT');if(request.siteId!==PREVIEW_POLICY.siteId)return fail('SITE');
   // Integer millimetres before grid quantisation; final snap is the one exact surveyed anchor.
   const mm=request.point.map((v,i)=>Math.round((v-a[i])*1000)),grid=[Math.round(mm[0]/50),Math.round(mm[2]/50)];
   if(Math.hypot(mm[0],mm[2])>PREVIEW_POLICY.snapMm||Math.hypot(...grid)*50>PREVIEW_POLICY.snapMm)return fail('SITE');
   if(Math.abs(mm[1])>60)return fail('HEIGHT');
   const step=((request.yawStep%24)+24)%24,yaw=step*Math.PI/12;pose={siteId:PREVIEW_POLICY.siteId,blueprint:'barrier',anchorMm:a.map(v=>Math.round(v*1000)),position:[...a],yawStep:step,yaw};
   if(!PREVIEW_POLICY.allowedSteps.includes(step))return fail('ANGLE');
   const snap=world.snapshot(),keys=['staticBoxes','deviceBoxes','actorBoxes','vehicleBoxes','protectedBoxes','reservedBoxes','installedBoxes'];if(!snap||!Number.isSafeInteger(snap.revision)||snap.revision<0||keys.some(k=>!Array.isArray(snap[k])||!snap[k].every(pvBox)))return fail('INPUT','Incomplete collision snapshot');
   const supports=[];for(let ix=-8;ix<=8;ix++)for(let iz=-2;iz<=2;iz++){const [x,,z]=pvTransform(a,[ix*.1,0,iz*.1],yaw),y=world.groundAt(x,z),zone=world.zoneAt(x,z);if(!Number.isFinite(y)||!Number.isInteger(zone))return fail('SUPPORT');if(zone!==0&&zone!==5)return fail('WATER','Non-survey ground zone '+zone);supports.push([x,y,z]);}
   const ys=supports.map(p=>p[1]),min=Math.min(...ys),max=Math.max(...ys),normalSlope=Math.atan2(max-min,.4);if(max-min>.06||normalSlope>Math.PI/12||!construction.groundFit(world.groundAt).ok)return fail('SUPPORT',{min,max});
   const normal=[-(world.groundAt(a[0]+.1,a[2])-world.groundAt(a[0]-.1,a[2]))/.2,1,-(world.groundAt(a[0],a[2]+.1)-world.groundAt(a[0],a[2]-.1))/.2];const norm=Math.hypot(...normal);if(!Number.isFinite(norm)||normal[1]/norm<Math.cos(Math.PI/12))return fail('SUPPORT');
   const footprint=craftBox('proposal:envelope',pvTransform(a,[0,.5,0],yaw),[1.6,1,.4],yaw),boxes=proxies.map(b=>craftBox('proposal:'+b.id,pvTransform(a,b.center,yaw),b.size,yaw));
   const groups=[['DUPLICATE',snap.installedBoxes],['ACTOR',snap.actorBoxes],['VEHICLE',snap.vehicleBoxes],['VEGETATION',snap.protectedBoxes],['DOOR',snap.deviceBoxes],['COLLISION',snap.reservedBoxes],['COLLISION',snap.staticBoxes]];
   for(const [code,rows] of groups)for(const b of rows){if(!pvOverlap(footprint,b,.002))continue;const reason=code==='COLLISION'&&/stair|landing|tread/i.test(b.id)?'STAIR':code==='COLLISION'&&/door|egress|shutter/i.test(b.id)?'DOOR':code;return fail(reason,b.id);}
   for(const p of supports){const q=world.walk(p,p[0],p[2],1.75);if(!pvPoint(q)||Math.abs(q[1]-p[1])>.045)return fail('SUPPORT','Existing walk rejects footprint');}
   const movingBoxes=[...snap.deviceBoxes,...snap.actorBoxes,...snap.vehicleBoxes,...snap.installedBoxes],existing=craftIndex(snap.staticBoxes.concat(movingBoxes)),routeDynamic=craftIndex(movingBoxes),proposed=craftIndex([footprint,...boxes]);
   const stand=world.walk(player.pos,player.pos[0],player.pos[2],1.75);if(!pvPoint(stand)||Math.abs(stand[1]-player.pos[1])>.06||player.crouch||!pvCapsule(proposed,stand,stand)||!pvCapsule(routeDynamic,stand,stand))return fail('STANDING');
   const target=[a[0],a[1]+.45,a[2]],eye=[stand[0],stand[1]+1.55,stand[2]];
   if(Math.hypot(stand[0]-a[0],stand[2]-a[2])>1.9)return fail('STANDING');
   if(!rankTargets([{id:pose.siteId,pos:target}],{...player,visible:(p,q)=>existing.sweep(p,pvSegment(p,q),0,false).fraction>=.985,range:1.9}).length)return fail('LOS');
   const baseCamera=existing.sweep(eye,player.cameraOffset,.16,false).fraction,stagedCamera=proposed.sweep(eye,player.cameraOffset,.16,false).fraction;if(stagedCamera+1e-6<baseCamera)return fail('LOS','Proposed camera arm occlusion');
   // P01 perimeter and approach centreline; rerun both directions at <= 5cm.
   const routes=[[[-1.75,-1.15],[1.75,-1.15],[1.75,1.15],[-1.75,1.15],[-1.75,-1.15]],[[0,1.15],[0,2.55],[-2,2.55]]];let samples=0,cameraSamples=0;
   for(const route of routes)for(const direction of [route,[...route].reverse()]){let p=null;for(let j=1;j<direction.length;j++){const l=direction[j-1],r=direction[j],n=Math.ceil(Math.hypot(r[0]-l[0],r[1]-l[1])/.05);for(let i=0;i<=n;i++){const [x,,z]=pvTransform(a,[l[0]+(r[0]-l[0])*i/n,0,l[1]+(r[1]-l[1])*i/n],yaw),h=world.groundAt(x,z),q=world.walk(p??[x,h,z],x,z,1.75);samples++;if(!pvPoint(q)||!Number.isFinite(h)||Math.abs(q[1]-h)>.08||!pvCapsule(proposed,p??q,q)||!pvCapsule(routeDynamic,p??q,q))return fail('ROUTE',{route:routes.indexOf(route),sample:samples,point:[x,h,z]});if(i%5===0||i===n){const d=[r[0]-l[0],0,r[1]-l[1]],len=Math.hypot(d[0],d[2]),offset=[-1.8*d[0]/len,.35,-1.8*d[2]/len],e=[q[0],q[1]+1.55,q[2]];cameraSamples++;if(proposed.sweep(e,offset,.16,false).fraction+1e-6<existing.sweep(e,offset,.16,false).fraction)return fail('LOS','Proposed route camera arm occlusion');}p=q;}}}
   return {ok:false,spatialOk:true,code:'READY',reason:PREVIEW_REASONS.READY,pose,revision:snap.revision,support:{samples:supports.length,min,max,normal:normal.map(v=>v/norm)},routeSamples:samples,cameraSamples,collisionProxies:boxes.length,live:false};
  }catch(e){return fail('INPUT',String(e.message??e));}
 }
 return Object.freeze({pick,validate,live:false});
}
// One existing scene and asset cache, no RAF, save, item reservation or world registration.
export function createPlacementPreviewFixture(T,{scene,construction,validator,readFrame,onStatus=()=>{},returnFocus=()=>{}}){
 if(!scene?.isObject3D||validator?.live!==false||typeof readFrame!=='function')throw Error('Preview fixture adapters required');let ghost=null,outline=null,materials=[],active=false,step=0,last=null,elapsed=0,signature='',checks=0;
 const publish=r=>{last=r;onStatus(structuredClone(r));return r;};
 function clear(){if(ghost){construction.release(ghost);ghost=null;}if(outline){outline.removeFromParent();outline.geometry.dispose();outline.material.dispose();outline=null;}for(const m of materials)m.dispose();materials=[];const wasActive=active;active=false;step=0;signature='';elapsed=0;last=null;if(wasActive)returnFocus();}
 function open(){if(active)return false;active=true;step=0;ghost=construction.instantiate('barrier','near','ghost');const map=new Map();ghost.traverse(m=>{if(!m.isMesh)return;let clone=map.get(m.material);if(!clone){clone=m.material.clone();map.set(m.material,clone);materials.push(clone);}m.material=clone;m.raycast=()=>{};});ghost.visible=false;scene.add(ghost);const geom=new T.BufferGeometry().setFromPoints([[-.8,.028,-.2],[.8,.028,-.2],[.8,.028,.2],[-.8,.028,.2]].map(p=>new T.Vector3(...p)));outline=new T.LineLoop(geom,new T.LineBasicMaterial({color:0xd3a565,transparent:true,opacity:.85,depthWrite:false}));outline.name='VIS_B06_preview_footprint';outline.raycast=()=>{};outline.visible=false;scene.add(outline);publish(pvBad('PENDING'));return true;}
 function paint(r){const p=r.pose;ghost.visible=outline.visible=!!p;if(p){for(const o of [ghost,outline]){o.position.fromArray(p.position);o.rotation.y=p.yaw;}const col=r.spatialOk?0x72b5a1:r.code==='PENDING'?0xd3a565:0xc26b58;for(const m of materials)m.color.setHex(col);outline.material.color.setHex(col);}}
 function sample(force=false,dt=0){if(!active)return pvBad('CLOSED');let f;try{f=readFrame();}catch{clear();return pvBad('INPUT');}if(!f||f.paused||f.saving||f.inVehicle||f.focused===false||f.modeExit){clear();return pvBad('CLOSED');}const point=validator.pick(f.player),req={blueprint:f.blueprint,siteId:f.siteId,yawStep:step,point};const key=JSON.stringify([req,f.player,f.revision]);elapsed+=Number.isFinite(dt)?Math.max(0,Math.min(.25,dt)):0;if(key!==signature&&last?.code!=='PENDING'){paint(publish(pvBad('PENDING')));}if(!force&&elapsed<.1-1e-9)return last;elapsed=force?0:Math.max(0,elapsed-.1);signature=key;checks++;const r=validator.validate(req,f.player);paint(r);return publish(r);}
 return Object.freeze({live:false,open,close:clear,tick:dt=>sample(false,dt),rotate(dir){if(!active||![-1,1].includes(dir))return pvBad('INPUT');step=(step+dir+24)%24;return sample(true);},confirm(){if(!active)return pvBad('CLOSED');const r=sample(true);return r.spatialOk?publish({...r,code:'LOCKED',reason:PREVIEW_REASONS.LOCKED}):r;},key(code){if(!active)return {handled:false};if(code==='KeyX'||code==='Escape'){clear();return {handled:true,result:pvBad('CLOSED')};}if(code==='KeyE'){const result=this.confirm();return {handled:true,result};}return {handled:false};},status:()=>last?structuredClone(last):null,stats:()=>({active,checks,rotationStep:step,previewMeshes:ghost?1:0}),dispose:clear});
}
// Optional focused debug panel controls, no global key registration. Caller owns lifecycle.
export function mountPlacementFixturePanel(doc,parent,preview){const panel=doc.createElement('section'),status=doc.createElement('p');panel.setAttribute('aria-label','B06 placement fixture');status.setAttribute('role','status');const button=(label,fn)=>{const b=doc.createElement('button');b.type='button';b.textContent=label;b.onclick=()=>{fn();render();};panel.append(b);};const render=()=>{const r=preview.status();status.textContent=r?`${r.reason}${r.spatialOk?' · Spatial candidate valid, not approved':''}${r.support?' · '+r.support.samples+' support samples; ground spread '+Math.round((r.support.max-r.support.min)*1000)+' mm':''}`:'Preview closed';};button('Preview timber barrier',()=>preview.open());button('Rotate left',()=>preview.rotate(-1));button('Rotate right',()=>preview.rotate(1));button('Check placement (locked)',()=>{const r=preview.confirm();status.textContent=r.reason;});button('Cancel',()=>preview.close());panel.append(status);panel.onkeydown=e=>{if(e.target?.tagName==='BUTTON'&&e.code==='Space')return;const r=preview.key(e.code);if(r.handled){e.preventDefault();e.stopPropagation();render();}};parent.append(panel);render();return {render,dispose(){preview.close();panel.remove();}};}

// B06-P08 atomic construction candidate. Only an isolated scene and detached lineage are accepted.
import {InventoryEngine as BuildInventory} from 'pz/inventory-engine.mjs';
import {ActionRunner as BuildRunner,createItemActions as buildActions} from 'pz/item-actions.mjs';
import {createLineageFixture as buildLineage,PHYSICAL_BARRIER,STRUCTURAL_POLICY,FAULT_STAGES as LINEAGE_FAULTS,FIXTURE_STATION as BUILD_STATION} from 'pz/material-lineage-fixture.mjs';
import {canonical as buildCanonical,safeInt as buildInt,plain as buildPlain} from 'pz/item-registry.mjs';
export const CONSTRUCTION_ACTION='fixture:b06:build';
export const BUILD_FAULTS=Object.freeze(['before-registration','after-mesh','after-registry','after-index',...LINEAGE_FAULTS,'after-lineage','after-attach','before-publication']);
const buildCheck=(v,m)=>{if(!v)throw Error(m);};
const buildBad=(reason,code='REJECTED')=>({ok:false,code,reason});
const buildCopy=structuredClone;
// Canonical state lives in the lineage installed records; scene and collision are derived projections.
export function createAtomicConstructionFixture(T,{registry,genesis,schema,construction,world,readFrame,saved,readImpact=()=>null,validateActorSite=null}){
 const policy=PHYSICAL_BARRIER;genesis=freezeCraft(buildCopy(genesis));
 buildCheck(construction&&world&&typeof readFrame==='function'&&['walk','cameraSweep','visible','vehicleClear','lootClear','snapshot','groundAt','zoneAt'].every(k=>typeof world[k]==='function'),'Missing fixture adapters');
 buildCheck(CONSTRUCTION_KIT.siteId===policy.siteId&&buildCanonical(CONSTRUCTION_KIT.sitePosition)===buildCanonical(policy.position)&&CONSTRUCTION_KIT.stockProposal.planks===policy.inputs['PZ-MAT-001'],'P06/P08 blueprint drift');
 const root=new T.Group();root.name='B06_P08_ISOLATED';root.userData.fixtureOnly=true;
 const validator=createPlacementValidator(construction,world),listeners=new Set();
 let lineage=buildLineage(registry,genesis,schema,saved),projection=null,runner=null,reserved=null,busy=false,disposed=false,invalidations=0;
 const active=()=>runner?.active??null,read=()=>lineage.snapshot();
 const record=()=>Object.values(read().state.installed)[0]??null;
 function stage(rec,fault=()=>{}){
  let model=null;
  try{fault('before-registration');buildCheck(rec?.blueprint===policy.id&&rec.live===false&&rec.siteId===policy.siteId&&['intact','damaged','repaired','broken'].includes(rec.phase)&&buildInt(rec.revision,1)&&rec.id&&buildCanonical(rec.transform)===buildCanonical({position:policy.position,yaw:policy.yaw}),'Invalid physical build record');
   if(rec.phase==='broken'){const district=createDistrictRegistry([]);fault('after-mesh');fault('after-registry');const index=craftIndex([]);fault('after-index');return {model:null,boxes:[],district,index};}
   model=construction.instantiate('barrier','near',rec.phase==='repaired'?'repair':rec.phase);model.name=rec.id;model.position.fromArray(rec.transform.position);model.rotation.y=rec.transform.yaw;model.userData.structureId=rec.id;fault('after-mesh');
   const boxes=model.userData.collisionProxies.map(p=>craftBox(rec.id+':'+p.id,pvTransform(rec.transform.position,p.center,rec.transform.yaw),p.size,rec.transform.yaw));
   buildCheck(boxes.length===14&&new Set(boxes.map(b=>b.id)).size===boxes.length,'Proxy count or identity drift');
   const district=createDistrictRegistry([{group:model,colliderDescriptors:boxes,sockets:model.userData.sockets}]);fault('after-registry');
   const index=craftIndex(boxes);fault('after-index');return {model,boxes,district,index};
  }catch(e){if(model)construction.release(model);throw e;}
 }
 // All fixture spatial consumers query this same immutable projection. Original world queries stay intact.
 const clear=(a,b,r=0,opaque=false)=>!projection||projection.index.sweep(a,pvSegment(a,b),r,opaque).fraction>=1-1e-8;
 const walk=(p,x,z,height=1.75)=>{const q=world.walk(p,x,z,height);return q&&(!projection||pvCapsule(projection.index,p,q))?q:null;};
 const collision=Object.freeze({walk,infectedWalk:walk,
  structureSweep(a,b,r=0){return projection?.index.sweep(a,pvSegment(a,b),r,false)??{fraction:1,checks:0,id:null};},
  cameraSweep(a,offset,r=.16){const original=world.cameraSweep(a,offset,r);const added=projection?.index.sweep(a,offset,r,false);return added&&added.fraction<original.fraction?added:original;},
  visible(a,b){return world.visible(a,b)&&clear(a,b,0,true);},
  vehicleClear(a,b,r){return Number.isFinite(r)&&r>=0&&world.vehicleClear(a,b,r)&&clear(a,b,r);},
  lootClear(a,b,r=.1){return world.lootClear(a,b,r)&&clear(a,b,r);},
  boxes:()=>buildCopy(projection?.boxes??[]),manifest:()=>projection?.district.manifest()??[]});
 function proposal(frame){if(!frame||frame.focused!==true||frame.paused||frame.saving||frame.inVehicle||frame.moving||frame.damaged||frame.toolChanged||!Number.isFinite(frame.stamina)||frame.stamina<policy.stamina.minimum)return buildBad('Interrupted or insufficient stamina','CONTEXT');
  const r=validator.validate({blueprint:'barrier',siteId:policy.siteId,point:policy.position,yawStep:0},frame.player);if(!r.spatialOk)return buildBad(r.reason,r.code);if(validateActorSite){const guard=validateActorSite();if(!guard?.ok)return buildBad(guard?.reason??'Actor site validation unavailable','ACTOR');}return {ok:true,spatial:r};}
 const positionKey=f=>buildCanonical(f.player.pos);
 function plan(p,e){try{buildCheck(!disposed&&!record(),'Site/district instance cap reached');buildCheck(buildPlain(p)&&Object.keys(p).length===6&&['blueprint','siteId','siteRevision','inputs','tool','worldRevision'].every(k=>Object.hasOwn(p,k))&&p.blueprint===policy.id&&p.siteId===policy.siteId,'Blueprint/site not approved for fixture');
  const s=read().state,frame=readFrame();buildCheck(p.siteRevision===s.siteRevision&&buildInt(p.worldRevision)&&p.worldRevision===world.snapshot().revision,'Stale site or world revision');
  buildCheck(Array.isArray(p.inputs)&&p.inputs.length>0&&p.inputs.length<=10&&new Set(p.inputs.map(x=>x.id)).size===p.inputs.length,'Invalid or duplicate material fragments');
  const counts={};for(const x of p.inputs){const i=e.get(x.id);buildCheck(buildPlain(x)&&Object.keys(x).length===3&&i&&e.canUse(x.id)&&i.revision===x.revision&&i.condition>0&&buildInt(x.quantity,1,i.quantity)&&Object.hasOwn(policy.inputs,i.definitionId),'Stale, inaccessible or forbidden material');counts[i.definitionId]=(counts[i.definitionId]??0)+x.quantity;}
  buildCheck(buildCanonical(counts)===buildCanonical(policy.inputs),'Exact nine-plank and nail-pack budget required');const t=e.get(p.tool?.id);buildCheck(buildPlain(p.tool)&&Object.keys(p.tool).length===2&&t&&e.canUse(t.instanceId)&&e.equipment().primaryHand===t.instanceId&&t.revision===p.tool.revision&&t.definitionId===policy.tool.definitionId&&t.condition>=policy.tool.minimum&&registry.require(t.definitionId).components.tool.capabilities.includes('hammering'),'Equip usable hammer');
  const spatial=proposal(frame);if(!spatial.ok)return spatial;
  if(reserved&&positionKey(frame)!==reserved.position)return buildBad('Player moved','CONTEXT');
  const command={kind:'install-physical',serial:s.serial+1,inputs:buildCopy(p.inputs),tool:buildCopy(p.tool),stationId:BUILD_STATION,stationRevision:s.stationRevision,siteId:policy.siteId,siteRevision:s.siteRevision,structureId:'fixture:structure:'+(s.serial+1)};
  const preview=lineage.preview(command);return preview.ok?{ok:true,command,position:positionKey(frame),spatial:spatial.spatial}:preview;
 }catch(e){return buildBad(e.message);}}
 function commit(p,e){let staged=null;busy=true;const inject=reserved?.fault??null,fault=stage=>{if(inject===stage)throw Error('Injected '+stage);};
  try{const v=plan(p,e);if(!v.ok)return v;
   // Reconstruct private ledger from trusted genesis. No observers on this detached candidate.
   const next=buildLineage(registry,genesis,schema,read());const r=next.commit(next.begin(v.command),LINEAGE_FAULTS.includes(inject)?inject:null);if(!r.ok)return r;fault('after-lineage');
   const rec=next.snapshot().state.installed[v.command.structureId];staged=stage(rec,fault);
   // Final synchronous occupancy and revision check, before attach/publication.
   const last=proposal(readFrame());buildCheck(last.ok&&last.spatial.revision===p.worldRevision&&positionKey(readFrame())===reserved.position,'Final placement changed');
   root.add(staged.model);fault('after-attach');buildCheck(staged.model.parent===root&&root.children.length===1,'Fixture mesh registration failed');const finalFrame=readFrame(),finalCheck=proposal(finalFrame);buildCheck(finalCheck.ok&&finalCheck.spatial.revision===p.worldRevision&&positionKey(finalFrame)===reserved.position,'Placement changed during registration');fault('before-publication');
   // Single authoritative swap; all failure-capable operations are above this point.
   projection=staged;lineage=next;invalidations++;staged=null;
   const result={ok:true,record:buildCopy(rec),receipt:buildCopy(r.receipt)};
   for(const cb of listeners)try{cb(buildCopy(result));}catch{}return result;
  }catch(err){return buildBad(err.message);}finally{if(staged){try{construction.release(staged.model);}catch{} }busy=false;}}
 // P09 shares the P08 runner, ledger and committed spatial projection. No live registration.
 const structural=STRUCTURAL_POLICY;
 function safeSite(){const snap=world.snapshot(),deps=snap.dependencies??[];buildCheck(Array.isArray(deps)&&deps.length===0,'Dependent structure or invalid support graph');const v=proposal(readFrame());buildCheck(v.ok,v.reason??'Unsafe site');return v;}
 function baseCommand(kind,rec,s){return {kind,serial:s.serial+1,structureId:rec.id,structureRevision:rec.revision,siteId:rec.siteId,siteRevision:s.siteRevision};}
 function maintenancePlan(p,e){try{const s=read().state,rec=record();buildCheck(rec&&buildPlain(p)&&['repair','dismantle'].includes(p.action),'No physical structure or action');
  const keys=['action','structureId','structureRevision','siteRevision','worldRevision','inputs','tool',...(p.action==='dismantle'?['destination']:[])];buildCheck(Object.keys(p).length===keys.length&&keys.every(k=>Object.hasOwn(p,k))&&p.structureId===rec.id&&p.structureRevision===rec.revision&&p.siteRevision===s.siteRevision&&p.worldRevision===world.snapshot().revision,'Stale structural request');
  safeSite();const t=e.get(p.tool?.id);buildCheck(t&&e.canUse(t.instanceId)&&e.equipment().primaryHand===t.instanceId&&t.definitionId===structural.repair.tool.definitionId&&t.revision===p.tool.revision&&t.condition>=structural.repair.tool.minimum,'Equip usable hammer');
  buildCheck(Array.isArray(p.inputs)&&p.inputs.length<=1,'Invalid repair selection');const cmd={...baseCommand(p.action+'-physical',rec,s),inputs:buildCopy(p.inputs),tool:buildCopy(p.tool)};
  if(p.action==='dismantle'){buildCheck(e.canStoreCarried(p.destination)&&!['player:overflow','player:carry'].includes(p.destination.id),'No approved salvage destination');cmd.destination=buildCopy(p.destination);}
  const v=lineage.preview(cmd);return v.ok?{ok:true,command:cmd}:v;
 }catch(e){return buildBad(e.message);}}
 function changeStructure(cmd,inject=null){let staged=null,old=projection;busy=true;const fault=stage=>{if(inject===stage)throw Error('Injected '+stage);};
  try{const revision=world.snapshot().revision,position=positionKey(readFrame()),fresh=()=>{safeSite();buildCheck(world.snapshot().revision===revision&&positionKey(readFrame())===position,'Structural action changed during registration');};const before=record(),next=buildLineage(registry,genesis,schema,read()),r=next.commit(next.begin(cmd),LINEAGE_FAULTS.includes(inject)?inject:null);if(!r.ok)return r;fault('after-lineage');const rec=next.snapshot().state.installed[cmd.structureId]??null;
   const changed=!rec||rec.phase!==before.phase;
   if(changed){if(rec)staged=stage(rec,fault);else {fault('before-registration');fault('after-mesh');fault('after-registry');fault('after-index');}if(staged?.model)root.add(staged.model);fault('after-attach');fresh();if(old?.model){root.remove(old.model);}buildCheck(root.children.length===(staged?.model?1:0)&&(!staged?.model||staged.model.parent===root),'Structural registration changed');fresh();fault('before-publication');}
   else {fresh();fault('before-publication');}
   // No external observers before the paired authoritative swap.
   lineage=next;if(changed){projection=staged;staged=null;invalidations++;if(old?.model)construction.release(old.model);}
   const result={ok:true,record:rec?buildCopy(rec):null,receipt:buildCopy(r.receipt)};for(const cb of listeners)try{cb(buildCopy(result));}catch{}return result;
  }catch(err){if(old?.model&&old.model.parent!==root){try{root.add(old.model);}catch{}}return buildBad(err.message);}finally{if(staged?.model)try{construction.release(staged.model);}catch{}busy=false;}}
 function maintenanceRunner(p){const s=read().state,e=BuildInventory.restore(registry,s.store,s.inventory),a=buildActions(registry);const plan=x=>maintenancePlan(x,e);a.register('fixture:b06:maintenance',{duration:x=>structural[x.action].seconds,resources:x=>[...x.inputs.map(v=>v.id),x.tool.id],targetStamp:()=>read().state.siteRevision,validate:plan,whilePending:x=>{try{const f=readFrame();if(positionKey(f)!==reserved?.position||world.snapshot().revision!==x.worldRevision)return buildBad('Structural action interrupted');safeSite();return {ok:true};}catch(e){return buildBad(e.message);}},execute:x=>{const v=plan(x);return v.ok?changeStructure(v.command,reserved?.fault??null):v;}});runner=new BuildRunner(e,a);return runner.start('fixture:b06:maintenance',p);}
 function impact(id){if(busy||disposed||active())return buildBad('Action unavailable','BUSY');try{const s=read().state,rec=record(),hit=readImpact(id);buildCheck(rec&&hit?.authorized===true&&hit.id===id&&hit.structureId===rec.id&&hit.revision===rec.revision&&hit.material==='wood'&&pvPoint(hit.point)&&Object.hasOwn(structural.damage,hit.source),'No authorized fixture impact');buildCheck(!(s.structuralHitIds??[]).includes(id),'Duplicate structural impact');buildCheck(projection?.boxes.some(b=>pvOverlap(b,craftBox('hit',hit.point,[.002,.002,.002]),.002)),'Impact missed solid target');safeSite();return changeStructure({...baseCommand('damage-physical',rec,s),impactId:id,source:hit.source,point:buildCopy(hit.point)});}catch(e){return buildBad(e.message);}}
 function buildRunner(){const s=read().state,e=BuildInventory.restore(registry,s.store,s.inventory),a=buildActions(registry);a.register(CONSTRUCTION_ACTION,{duration:()=>policy.seconds,resources:p=>[...p.inputs.map(x=>x.id),p.tool.id],targetStamp:()=>read().state.siteRevision,validate:plan,whilePending:p=>{try{const f=readFrame();if(!f||f.focused!==true||f.paused||f.saving||f.inVehicle||f.moving||f.damaged||f.toolChanged||!Number.isFinite(f.stamina)||f.stamina<policy.stamina.minimum||positionKey(f)!==reserved?.position||world.snapshot().revision!==p.worldRevision)return buildBad('Construction interrupted','CONTEXT');return {ok:true};}catch(e){return buildBad(e.message);}},execute:commit});runner=new BuildRunner(e,a);return e;}
 if(saved){const rows=Object.values(read().state.installed);buildCheck(rows.length<=1,'Fixture structure cap');if(rows.length){const v=proposal(readFrame());buildCheck(v.ok,'Restored fixture site no longer clear');const staged=stage(rows[0]);try{if(staged.model)root.add(staged.model);projection=staged;}catch(e){if(staged.model)construction.release(staged.model);throw e;}}}
 return Object.freeze({live:false,group:root,collision,blueprint:policy,
  start(p){if(busy||disposed||active())return buildBad('Action unavailable','BUSY');try{const e=buildRunner(),v=plan(p,e);if(!v.ok)return v; // Stage visual/collider resources before reserving; discard the preflight.
   const rec={blueprint:policy.id,siteId:policy.siteId,id:v.command.structureId,live:false,phase:'intact',revision:1,transform:{position:policy.position,yaw:policy.yaw}};const checkStage=stage(rec);construction.release(checkStage.model);
   reserved={position:v.position,fault:null};const r=runner.start(CONSTRUCTION_ACTION,p);if(!r.ok)reserved=null;return r;
  }catch(e){reserved=null;return buildBad(e.message);}},
  structural,impact,startMaintenance(p){if(busy||disposed||active())return buildBad('Action unavailable','BUSY');try{reserved={position:positionKey(readFrame()),fault:null};const r=maintenanceRunner(p);if(!r.ok)reserved=null;return r;}catch(e){reserved=null;return buildBad(e.message);}},
  tick(dt){if(busy||disposed)return buildBad('Action unavailable','BUSY');const r=runner?.tick(dt)??null;if(r)reserved=null;return r;},
  cancel(){if(busy||!active())return buildBad('No cancellable action');const r=runner.cancel();reserved=null;return r;},active,
  injectFault(stage){if(!active()||busy||!BUILD_FAULTS.includes(stage))return buildBad('Invalid fault stage');reserved.fault=stage;return {ok:true};},
  save:read,snapshot:()=>({lineage:read(),colliders:collision.boxes(),registry:collision.manifest(),sceneIds:root.children.map(c=>c.name),invalidations}),
  subscribe(cb){buildCheck(typeof cb==='function','Invalid observer');listeners.add(cb);return ()=>listeners.delete(cb);},
  dispose(){if(busy)return false;if(active())runner.cancel();reserved=null;if(projection?.model)construction.release(projection.model);projection=null;disposed=true;listeners.clear();root.removeFromParent();return true;}});
}

// P09 fixture presentation: use the original bounded impact service on commit only.
export function bindStructuralFixtureFeedback(fixture,fx){if(fixture?.live!==false||typeof fx?.emit!=='function')throw Error('Fixture feedback only');return fixture.subscribe(r=>{const w=r.receipt?.world;if(!['damage','repair','dismantle'].includes(w?.operation))return;const position=w.operation==='damage'?r.receipt.command.point:PHYSICAL_BARRIER.position.map((v,i)=>v+(i===1?.45:0));fx.emit({id:'structure:'+r.receipt.eventId,material:w.operation==='damage'?'wood':'craft-hammer',kind:'structure-'+w.operation,position,normal:[0,1,0],amount:w.integrityAfter===null?null:w.integrityAfter-w.integrityBefore});});}

// B06-P10: exact P01 identities; feature gate remains closed in the live host.
export const FORTIFICATION_REGISTER=freezeCraft({"schema":1,"sourceArchiveSha256":"75885894155b68f3d0aff78241c72f714c1efdb2c143275f95afff3984ce01d3","siteRegistrySha256":"127a52ba23d47283a5ab58a49052dd22fdfca83555b594e08ad32e655e0bca53","liveApprovedIds":[],"live":false,"sites":[{"id":"B06:site:work:west-grass:01","type":"work-area","position":[20,1.8859999999999997,-60],"width":1.4,"depth":0.7,"height":1,"yaw":0,"approval":"NOT APPROVED","reason":"P01: not approved for live construction"},{"id":"B06:site:barrier:west-grass:01","type":"barrier","position":[24,1.91,-60],"width":1.6,"depth":0.4,"height":1,"yaw":0,"approval":"NOT APPROVED","reason":"P01: not approved for live construction"},{"id":"B06:site:shelter:west-grass:01","type":"shelter","position":[28,1.904,-60],"width":2.4,"depth":2,"height":2.1,"yaw":0,"approval":"NOT APPROVED","reason":"P01: perimeter fails; no shelter approval"},{"id":"B06:site:rejected:parking:01","type":"barrier","position":[13.5,2.9164999999999996,-94.1],"width":1.6,"depth":0.4,"height":1,"yaw":0,"approval":"NOT APPROVED","reason":"P01: not approved for live construction"},{"id":"B06:site:rejected:park:01","type":"shelter","position":[89,1.579,-39],"width":2.4,"depth":2,"height":2.1,"yaw":0,"approval":"NOT APPROVED","reason":"P01: not approved for live construction"}],"openings":[{"id":"B06:opening:A09:window_13","windowId":"window_13","point":[34.88,7.225,-80],"width":1.7199999999999998,"height":1.6,"axis":"x","level":1,"curtain":"curtain_window_13","collider":"COL_A09_window_13","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_14","windowId":"window_14","point":[34.88,7.225,-68],"width":1.7199999999999989,"height":1.6,"axis":"x","level":1,"curtain":"curtain_window_14","collider":"COL_A09_window_14","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_15","windowId":"window_15","point":[23.119999999999997,7.225,-80],"width":1.7199999999999998,"height":1.6,"axis":"x","level":1,"curtain":null,"collider":"COL_A09_window_15","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_16","windowId":"window_16","point":[23.119999999999997,7.225,-76],"width":1.7200000000000006,"height":1.6,"axis":"x","level":1,"curtain":"curtain_window_16","collider":"COL_A09_window_16","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_17","windowId":"window_17","point":[23.119999999999997,7.225,-72],"width":1.7199999999999989,"height":1.6,"axis":"x","level":1,"curtain":"curtain_window_17","collider":"COL_A09_window_17","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_18","windowId":"window_18","point":[23.119999999999997,7.225,-68],"width":1.7199999999999989,"height":1.6,"axis":"x","level":1,"curtain":"curtain_window_18","collider":"COL_A09_window_18","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_19","windowId":"window_19","point":[32.6,7.265000000000001,-81.88],"width":1.3500000000000003,"height":1.48,"axis":"z","level":1,"curtain":null,"collider":"COL_A09_window_19","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_20","windowId":"window_20","point":[28.7,7.33,-81.88],"width":1.25,"height":1.35,"axis":"z","level":1,"curtain":null,"collider":"COL_A09_window_20","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_21","windowId":"window_21","point":[25.2,7.265000000000001,-81.88],"width":1.3500000000000014,"height":1.48,"axis":"z","level":1,"curtain":null,"collider":"COL_A09_window_21","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_22","windowId":"window_22","point":[32.6,7.265000000000001,-66.12],"width":1.3500000000000003,"height":1.48,"axis":"z","level":1,"curtain":"curtain_window_22","collider":"COL_A09_window_22","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_23","windowId":"window_23","point":[28.7,7.33,-66.12],"width":1.25,"height":1.35,"axis":"z","level":1,"curtain":"curtain_window_23","collider":"COL_A09_window_23","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"},{"id":"B06:opening:A09:window_24","windowId":"window_24","point":[25.2,7.265000000000001,-66.12],"width":1.3500000000000014,"height":1.48,"axis":"z","level":1,"curtain":"curtain_window_24","collider":"COL_A09_window_24","approval":"NOT APPROVED","reason":"Curtain, fastener support, window egress and live sweep unverified"}],"featureToggles":{"barrier":{"live":false,"fixture":true},"barricade":{"live":false,"fixture":false},"shelter":{"live":false,"fixture":false}}});
export const FORTIFICATION_REASONS=freezeCraft({LOCKED:'Live construction locked: P01 has no approved sites or finite material sources',BARRICADE:'Opening attachment, curtain, glazing and alternate egress not approved',SHELTER:'Shelter perimeter and support not approved; no weather or spawn benefit',OFF:'Fixture interaction disabled',FOCUS:'Focus the isolated fortification panel',REACH:'Reach and face the surveyed barrier',ORDINARY:'Existing item, door or device interaction takes priority',STALE:'Selected structure or site changed',SELECT:'Select inspect, build, repair or remove',BUSY:'Finish or cancel the current action'});
export function fortificationGate(feature){const row=FORTIFICATION_REGISTER.featureToggles[feature];return {ok:false,live:false,fixture:!!(Object.hasOwn(FORTIFICATION_REGISTER.featureToggles,feature)&&row.fixture),reason:feature==='barricade'?FORTIFICATION_REASONS.BARRICADE:feature==='shelter'?FORTIFICATION_REASONS.SHELTER:FORTIFICATION_REASONS.LOCKED};}
// No global key listener, inventory, new scheduler, spawn, exposure override or live registration.
// The caller must opt into a detached P08/P09 fixture. Only presentation selection lives here.
export function createFortificationInteractionFixture({fixture,world,readFrame,enabled=false}={}){
 buildCheck(fixture?.live===false&&fixture.blueprint===PHYSICAL_BARRIER&&typeof fixture.start==='function'&&typeof fixture.startMaintenance==='function'&&typeof world?.visible==='function'&&typeof readFrame==='function','Detached construction fixture required');
 let on=enabled===true,selected=null;
 const bad=code=>({ok:false,code,reason:FORTIFICATION_REASONS[code]});
 const record=()=>Object.values(fixture.save().state.installed)[0]??null;
 function leave(){selected=null;if(fixture.active())fixture.cancel();}
 function scope(){let f;try{f=readFrame();}catch{return bad('FOCUS');}if(!on)return bad('OFF');if(!f||f.fixtureFocus!==true||f.focused!==true||f.paused||f.saving||f.inVehicle||f.modeExit)return bad('FOCUS');if(f.ordinaryTarget)return bad('ORDINARY');return {ok:true,frame:f};}
 function reach(f){const p=PHYSICAL_BARRIER.position.map((v,i)=>v+(i===1?.45:0));try{if(!pvPoint(f.player?.pos)||!Number.isFinite(f.player.yaw))return false;const dx=p[0]-f.player.pos[0],dz=p[2]-f.player.pos[2],span=Math.hypot(dx,dz);if(span<.35||(-dx*Math.sin(f.player.yaw)-dz*Math.cos(f.player.yaw))/span<.35)return false;return !!rankTargets([{id:PHYSICAL_BARRIER.siteId,pos:p}],{...f.player,visible:(a,b)=>world.visible(a,b),range:1.9})[0];}catch{return false;}}
 function inspect(){const v=scope();if(!v.ok)return v;if(!reach(v.frame))return bad('REACH');const r=record(),s=fixture.save().state;return {ok:true,live:false,siteId:PHYSICAL_BARRIER.siteId,structureId:r?.id??null,revision:r?.revision??null,siteRevision:s.siteRevision,integrity:r?.integrity??null,phase:r?.phase??'unbuilt',repairs:r?.repairs??0,actions:r?['inspect',...(r.integrity>0&&r.integrity<100&&(r.repairs??0)<STRUCTURAL_POLICY.repair.maxRepairs?['repair']:[]),'remove']:s.siteRevision===0?['inspect','build']:['inspect'],lockedReason:FORTIFICATION_REASONS.LOCKED};}
 function select(action,payload){const r=inspect();if(!r.ok)return r;if(fixture.active())return bad('BUSY');if(!r.actions.includes(action))return bad('SELECT');if(action!=='inspect'&&(!buildPlain(payload)||payload.siteRevision!==r.siteRevision||((action==='repair'||action==='remove')&&(payload.structureId!==r.structureId||payload.structureRevision!==r.revision))))return bad('STALE');selected={action,payload:action==='inspect'?null:buildCopy(payload),siteRevision:r.siteRevision,structureId:r.structureId,revision:r.revision};return {ok:true,action};}
 function confirm(){const r=inspect();if(!r.ok){leave();return r;}if(fixture.active())return bad('BUSY');if(!selected)return bad('SELECT');const s=selected;selected=null;if(s.siteRevision!==r.siteRevision||s.structureId!==r.structureId||s.revision!==r.revision||!r.actions.includes(s.action))return bad('STALE');if(s.action==='inspect')return r;if(s.action==='build')return fixture.start(s.payload);return fixture.startMaintenance({...s.payload,action:s.action==='remove'?'dismantle':'repair'});}
 return Object.freeze({live:false,gate:fortificationGate,inspect,select,confirm,setFeature(feature,value){if(feature!=='barrier'||typeof value!=='boolean')return fortificationGate(feature);on=value;if(!on)leave();return {ok:true,fixtureEnabled:on,live:false};},
  prompt(){const r=inspect();if(!r.ok)return r;return {...r,label:fixture.active()?'X · Cancel action':selected?'E · '+selected.action:'Select an action',pending:fixture.active()};},
  key(code){const v=scope();if(!v.ok){leave();return {handled:false,result:v};}if(code==='KeyE')return {handled:true,result:confirm()};if(code==='KeyX'||code==='Escape'){const active=!!fixture.active()||!!selected;if(!active)return {handled:false};leave();return {handled:true,result:{ok:true,cancelled:true}};}return {handled:false};},
  tick(dt){const v=scope();if(!v.ok){leave();return v;}if(fixture.active()&&!reach(v.frame)){leave();return bad('REACH');}return fixture.active()?fixture.tick(dt):null;},close:leave});
}

// B06-P11: isolated actor query integration. Original RC6 and live host remain unchanged.
import {clearLine as actorClearLine,pathAround as actorPathAround} from 'pz/survival-logic.mjs';
import {SPECIES as actorSpecies,clearAnimalFoot as actorFoot,stepAnimal as actorStep} from 'pz/wildlife-behavior.mjs';
export const ACTOR_BUILD_POLICY=freezeCraft({schema:1,live:false,mode:'route-around-only',maxTrackedInfected:32,maxWildlife:6,maxPathPoints:128,actorHz:10,reason:'No approved live construction or authorized infected structure attack'});
const actorBad=reason=>({ok:false,reason});
const actorHeights={dog:.78,'dog-textured':.78,horse:1.85,cow:1.45,bull:1.53,chicken:.38};
const nearBuild=(p,r)=>Math.abs(p[0]-PHYSICAL_BARRIER.position[0])<=r+.8&&Math.abs(p[2]-PHYSICAL_BARRIER.position[2])<=r+.2;
// Guard current footprint, home and at least one local escape direction on the proposed index.
// Do not move, respawn or mutate actors. Called by P08 at preflight and final publication.
export function createActorSiteGuard({construction,world,readAnimals}){
 if(!construction?.instantiate||typeof world?.walk!=='function'||typeof readAnimals!=='function')throw Error('Missing actor site adapters');
 const model=construction.instantiate('barrier','near','intact');let boxes;try{boxes=model.userData.collisionProxies.map(p=>craftBox('proposal:'+p.id,pvTransform(PHYSICAL_BARRIER.position,p.center,PHYSICAL_BARRIER.yaw),p.size,PHYSICAL_BARRIER.yaw));}finally{construction.release(model);}
 const index=craftIndex(boxes),proposed={walk(p,x,z,h){const q=world.walk(p,x,z,h);return q&&pvCapsule(index,p,q)?q:null;}};
 return ()=>{try{const rows=readAnimals();if(!Array.isArray(rows)||rows.length>ACTOR_BUILD_POLICY.maxWildlife)return actorBad('Invalid wildlife snapshot');let checked=0,escapes=0;
  for(const a of rows){if(!Object.hasOwn(actorSpecies,a?.id)||!pvPoint(a.position)||!pvPoint(a.home)||!Number.isFinite(a.radius)||a.radius<=0||a.radius>2)return actorBad('Invalid wildlife footprint');const height=actorHeights[a.id];
   if(!nearBuild(a.position,a.radius+3)&&!nearBuild(a.home,actorSpecies[a.id].roam+a.radius+3))continue;checked++;
   for(const p of [a.position,a.home]){if(!actorFoot(proposed,p,p[0],p[2],a.radius,height))return actorBad('Construction blocks wildlife footprint or home: '+a.id);let exit=false;
    for(let n=0;n<8&&!exit;n++){const theta=n*Math.PI/4;let prev=p,clear=true;for(let i=1;i<=12;i++){const x=p[0]+Math.sin(theta)*i*.15,z=p[2]+Math.cos(theta)*i*.15,q=actorFoot(proposed,prev,x,z,a.radius,height);if(!q){clear=false;break;}prev=q;}if(clear){exit=true;escapes++;}}
    if(!exit)return actorBad('Construction blocks local wildlife escape: '+a.id);
   }
  }return {ok:true,checked,escapes};
 }catch(e){return actorBad(String(e.message??e));}};
}
// Adapter owns no actor state, scheduler, damage, or persistence. Native path arrays belong to caller.
export function createConstructionActorFixture(fixture){
 if(fixture?.live!==false||fixture.blueprint!==PHYSICAL_BARRIER||typeof fixture.subscribe!=='function')throw Error('P08 fixture required');
 const collision=fixture.collision,tracked=new Map();let old=collision.boxes(),disposed=false,stats={commits:0,solidChanges:0,invalidated:0,retained:0,blockedMoves:0,debugSkips:0};
 const affected=(m,index)=>{const points=[m.pos,...m.path,...(m.memory?[m.memory]:[])];if(m.memory&&!pvCapsule(index,m.pos,m.memory))return true;return points.some((p,i)=>i>0&&!pvCapsule(index,points[i-1],p))||!pvCapsule(index,m.pos,m.pos);};
 const unsub=fixture.subscribe(()=>{if(disposed)return;stats.commits++;const now=collision.boxes();if(buildCanonical(old)===buildCanonical(now))return;const prevById=new Map(old.map(b=>[b.id,b])),nextById=new Map(now.map(b=>[b.id,b]));const changed=[...old.filter(b=>buildCanonical(b)!==buildCanonical(nextById.get(b.id)??null)),...now.filter(b=>buildCanonical(b)!==buildCanonical(prevById.get(b.id)??null))];old=now;stats.solidChanges++;const index=craftIndex(changed);for(const m of tracked.values()){if(!valid(m)){m.path=[];m.pathDelay=0;stats.invalidated++;continue;}if(affected(m,index)){m.path=[];m.pathDelay=0;stats.invalidated++;}else stats.retained++;}});
 const ready=ctx=>ctx?.simulate===true&&!ctx.observe&&!ctx.debug&&!ctx.paused&&!disposed;
 const valid=m=>m&&pvPoint(m.pos)&&Array.isArray(m.path)&&m.path.length<=ACTOR_BUILD_POLICY.maxPathPoints&&m.path.every(pvPoint)&&(m.memory===null||pvPoint(m.memory));
 return Object.freeze({live:false,world:Object.freeze({walk:collision.walk,visible:collision.visible}),
  track(m){if(disposed||!valid(m)||!['string','number'].includes(typeof m.id)||tracked.has(m.id)||tracked.size>=ACTOR_BUILD_POLICY.maxTrackedInfected)return false;tracked.set(m.id,m);return true;},untrack(id){return tracked.delete(id);},
  replan(m,ctx){if(!ready(ctx)||tracked.get(m?.id)!==m||!valid(m)||!m.memory)return false;m.path=actorPathAround(m.pos,m.memory,collision.infectedWalk,{budget:105});if(m.path.length>ACTOR_BUILD_POLICY.maxPathPoints)m.path=[];return true;},
  walkInfected(m,x,z,ctx){if(!ready(ctx)){stats.debugSkips++;return null;}if(tracked.get(m?.id)!==m||!valid(m)||!Number.isFinite(x)||!Number.isFinite(z))return null;const q=collision.infectedWalk(m.pos,x,z);if(!q){m.path=[];stats.blockedMoves++;}return q;},
  // Match native infected start/contact reach and walk LOS. No damage or animation event authority.
  contactClear(from,to,{contact=false}={}){return pvPoint(from)&&pvPoint(to)&&Math.abs(from[1]-to[1])<.66&&Math.hypot(from[0]-to[0],from[2]-to[2])<(contact?1.38:1.24)&&actorClearLine(from,to,collision.infectedWalk);},
  attackStructure(){return actorBad(ACTOR_BUILD_POLICY.reason);},
  stepWildlife(a,dt,others,ctx){if(!ready(ctx)){stats.debugSkips++;return false;}if(dt!==.1||!Object.hasOwn(actorSpecies,a?.id)||!Array.isArray(others)||others.length>ACTOR_BUILD_POLICY.maxWildlife||!others.includes(a))return false;return actorStep(a,dt,{walk:collision.walk},others,{...ctx,height:actorHeights[a.id],canSense:(e,s)=>(!ctx.canSense||ctx.canSense(e,s))&&collision.structureSweep([e.position[0],e.position[1]+actorHeights[e.id]*.74,e.position[2]],[s.position[0],s.position[1]+(s.kind==='noise'?.65:1.1),s.position[2]],.015).fraction>=.97});},
  stats:()=>({...stats,tracked:tracked.size}),dispose(){if(!disposed){unsub();tracked.clear();disposed=true;}}});
}

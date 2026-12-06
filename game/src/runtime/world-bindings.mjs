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
 for(const [prefix,model] of [['bakery',bakery.model],['pharmacy',pharmacy.model]])for(const [j,b] of model.boxes.entries()){
  const id=prefix+':'+j;put(id,b,mx);if(/(?:stainless_worktop|counter_surface|wall_shelf|gondola_shelf|VIS_A15_shelf)$/.test(b.id))top(id,b,mx);
  if(/(?:wall_shelf|VIS_A15_shelf)$/.test(b.id)&&b.y<1.6)add(id,'shelf',prefix+' shelf',()=>mx(b.x,b.y+.12,b.z-b.d/2-.06),null,{objectKey:b.id+':'+[b.x,b.y,b.z].map(v=>Math.round(v*1000)).join(':'),capacity:[15000,Math.min(65000,Math.round(b.w*b.d*.22*1e6))]});
  if(prefix==='pharmacy'&&/gondola_shelf$/.test(b.id)&&b.y<1.6){const x=b.x< -6.4?b.x+b.w/2+.07:b.x-b.w/2-.07;add(id,'shelf','Pharmacy gondola shelf',()=>mx(x,b.y+.12,b.z),null,{objectKey:b.id+':'+[b.x,b.y,b.z].map(v=>Math.round(v*1000)).join(':'),capacity:[12000,50000]});}
 }
 add('bakery:till','drawer','Bakery till drawer',()=>mx(8.44,.91,-3.72),bakery.opener);
 add('pharmacy:staff','medicalCabinet','Pharmacy staff cabinet',()=>mx(-9.26,.53,2.54),pharmacy.hinge);
 for(const [id,o] of Object.entries(vehicles.items)){const op=o.visual.openers.get('trunk')?.opener;const cargo=o.visual.openers.get('cargoLeft')?.opener;const rear=()=>{o.visual.group.updateMatrixWorld(true);return o.visual.group.localToWorld(new T.Vector3(0,.40,o.s.L/2+.09)).toArray();};if(op)add('vehicle:'+id+':trunk','trunk',o.s.name+' trunk',rear,op);else if(cargo)add('vehicle:'+id+':cargo','suvCargo',o.s.name+' cargo',rear,cargo);}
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

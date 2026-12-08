import {layout} from 'pz/a10-core.mjs';
import {regenerateRetail,retailFloor,bakeryBox,pharmacyBox} from 'pz/retail-render-kernel.mjs';
import {mergeA10Static} from 'pz/a10-render-kernel.mjs';
import {unpackApartmentBatch} from 'pz/apartment-render-kernel.mjs';
import {acquireFinish,applyFinish,finish,beveledBox} from 'pz/interior-kit.mjs';
import {buildBakery,isBakeryClear} from 'pz/a15-bakery-core.mjs';
import {createOpener} from 'pz/a14-operable-kit.mjs';
import {makeMaps} from 'pz/apartment-maps.mjs';
import {compactStaticGeometry,geometryStorage,mergeFixedHardware} from 'pz/render-spatial.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function createAsset(config={},seed=840115,services={}){
 const {THREE:T,mixed,atlas}=services;if(!T||!mixed)throw Error('A15 requires shared Three and A10 parent');
 const m=buildBakery(seed),group=new T.Group(),owned=[],materials={},buckets=new Map();const renderRecipes=[],descriptors=new Map();function register(mesh,spec){if(mesh.material.transparent)return;mesh.geometry.computeBoundingSphere();renderRecipes.push({mesh,rebuild:()=>regenerateRetail(T,beveledBox,mergeA10Static,compactStaticGeometry,spec),prepare:typeof config.submitRetailBatch==='function'?async()=>unpackApartmentBatch(T,await config.submitRetailBatch(spec)):null,replaceGeometry:(old,next)=>{const at=owned.indexOf(old);if(at<0)throw Error('Missing A15 geometry owner');owned[at]=next;}});}
 group.name='VIS_HZ100_A15_RIDGEWAY_BAKERY';const releaseMaps=[];
 const newStyle={oak:'honeyOak',walnut:'walnut',limestone:'limestone',floor:'oakBoard',steel:'brushedSteel'},leases=[];
 const settings={oak:[0xe3c395,.76,'oak'],walnut:[0x7b5640,.78,'veneer'],limestone:[0xd6c5a4,.72,'stone'],bronze:[0x594337,.58,null,.56],
 steel:[0xb4ad9e,.38,null,.74],glass:[0xc8dbe0,.13,null,.08],rubber:[0x302e2a,.92],screen:[0x203137,.45],lamp:[0xf1d9a9,.39],paper:[0xb2936d,.93],woven:[0xc5ae8e,.87],ceramic:[0xd9cdbb,.48],leaf:[0x587849,.86],pastry:[0xc88c40,.81],crust:[0xac6429,.79],floor:[0xc6baaa,.84,'tile']};
 for(const [id,[color,roughness,kind,metalness=0]] of Object.entries(settings)){
  let maps={};if(kind&&config.textures!==false&&!newStyle[id]){if(atlas){const l=atlas.acquire(kind);maps=l.maps;releaseMaps.push(l.release);}else{maps=makeMaps(T,kind,seed);owned.push(...Object.values(maps));}}
  materials[id]=new T.MeshStandardMaterial({name:'MAT_A15_'+id,color,roughness,metalness,...maps,...(id==='glass'?{opacity:.22,transparent:true,depthWrite:false,side:T.DoubleSide}:{})});
  if(config.textures!==false&&newStyle[id]){const f=acquireFinish(T,newStyle[id]);leases.push(f);applyFinish(materials[id],f);}owned.push(materials[id]);
 }
 const imported=[];const candidate=(asset,opts)=>{try{const o=config.batch02?.createAsset(asset,opts);if(o){group.add(o.group);imported.push(o);}return o;}catch(e){console.warn('A15 source fallback',asset,e);return null;}};
 // Existing stainless worktop: retain clear prep zone, no new plumbing or inventory.
 candidate('A10-67-dish-rack-assembly',{instanceId:'HZ100-A15:prep-dish-rack',size:[.43,.30,.35],position:[-6.2,.859,8.12],yaw:0,shadow:false});
 candidate('A10-70-open-box-retopo',{instanceId:'HZ100-A15:empty-packaging',size:[.35,.25,.32],position:[-5.85,.859,8.12],yaw:0,shadow:false});
 let trayUsed=false;let hvrStockIndex=0;const geometryStats={bytesBefore:0,bytesAfter:0,verticesBefore:0,verticesAfter:0};
 for(const b of m.boxes){
  if(!trayUsed&&b.id==='VIS_A15_empty_tray'){trayUsed=true;if(candidate('A10-04-tray',{instanceId:'HZ100-A15:display-tray',size:[b.w,.036,b.d],position:[b.x,b.y-b.h/2,b.z],yaw:Math.PI/2,shadow:false}))continue;}
  if(config.hvr&&b.id==='VIS_A15_paper_dry_stock'){const i=hvrStockIndex++,spec=[[6,'pasta'],[7,'cereal-rings'],[7,'cereal-crunch'],[7,'cereal-corn'],[6,'bread'],[6,'preserve-03'],[6,'preserve-08'],[7,'corn-chips'],[7,'crisps'],[6,'preserve-01'],[6,'preserve-02'],[6,'preserve-04'],[6,'preserve-05'],[6,'preserve-06'],[6,'preserve-07'],[6,'preserve-09'],[7,'cola'],[7,'citrus'],[7,'cola-dark'],[6,'apple-red-01'],[6,'apple-green-01']][i%21];const r=config.hvr.best(...spec,'A15:stock:'+i,[b.w,b.h,b.d],[b.x,b.y,b.z],{lod:2,minScale:.30,scalePolicy:'bounded-axis'});if(r){group.add(r);continue;}}
  if(!buckets.has(b.mat))buckets.set(b.mat,[]);
  const g=bakeryBox(T,config.primitivePool?.forOwner('A15')??beveledBox,b,finish[newStyle[b.mat]]?.[0]??1);if(!descriptors.has(b.mat))descriptors.set(b.mat,[]);descriptors.get(b.mat).push(b);buckets.get(b.mat).push(g);
 }
 for(const [k,a] of buckets){let g=mergeGeometries(a,false);a.forEach(v=>v.dispose());geometryStats.bytesBefore+=geometryStorage(g);geometryStats.verticesBefore+=g.attributes.position.count;if(config.compactStatic!==false){const c=compactStaticGeometry(T,g);if(c!==g){g.dispose();g=c;}}geometryStats.bytesAfter+=geometryStorage(g);geometryStats.verticesAfter+=g.attributes.position.count;const o=new T.Mesh(g,materials[k]);o.updateMatrix();o.matrixAutoUpdate=false;o.name='VIS_A15_'+k;o.castShadow=k!=='glass';o.receiveShadow=true;group.add(o);owned.push(g);register(o,{kind:'A15',rows:descriptors.get(k),scale:finish[newStyle[k]]?.[0]??1,compactEnabled:config.compactStatic!==false});}buckets.clear();descriptors.clear();
 const fg=retailFloor(T,m.floor,finish[newStyle.floor][0]);const floor=new T.Mesh(fg,materials.floor);floor.name='VIS_A15_FLOOR_FINISH';floor.position.y=layout.levels[0];floor.receiveShadow=true;group.add(floor);owned.push(fg);register(floor,{kind:'A15',floor:m.floor,scale:finish[newStyle.floor][0]});
 const cap=new T.LatheGeometry([new T.Vector2(.017,-.06),new T.Vector2(.053,-.02),new T.Vector2(.132,-.065),new T.Vector2(.230,-.16),new T.Vector2(.235,-.19),new T.Vector2(.218,-.19),new T.Vector2(.131,-.078),new T.Vector2(.041,-.038)],20);owned.push(cap);
 for(const p of m.pendants){const o=new T.Mesh(cap,materials.bronze);o.position.set(p[0],2.99,p[2]);o.name='VIS_A15_PENDANT_SHADE';group.add(o);}
 for(const [key,v] of Object.entries(m.sockets)){const o=new T.Object3D();o.name=key;o.position.set(...v.position);group.add(o);}
 const drawer=new T.Group();drawer.name='INTERACT_A15_TILL_DRAWER';drawer.position.set(-5.81,.895,1.15);group.add(drawer);
 const add=(o,k,w,h,d,x,y,z)=>{const g=new T.BoxGeometry(w,h,d);owned.push(g);const a=new T.Mesh(g,materials[k]);a.position.set(x,y,z);o.add(a);};
 add(drawer,'steel',.44,.027,.345,0,-.035,-.153);add(drawer,'walnut',.46,.103,.038,0,0,.018);add(drawer,'bronze',.124,.023,.045,0,0,.051);
 for(const x of [-.16,-.045,.065,.169])add(drawer,'rubber',.015,.048,.245,x,0,-.148);
 geometryStats.hardware=config.hardwareBatches===false?{saved:0}:mergeFixedHardware(T,drawer,[...drawer.children],mergeGeometries,g=>owned.push(g));
 const opener=createOpener({id:'A15_DRAWER',kind:'slider',travel:.285,speed:.65});
 const state={id:m.id,seed,variant:m.variant,power:false,age:21/365};
 const setPower=v=>{state.power=!!v;materials.lamp.emissive.setHex(0xffd3a0);materials.lamp.emissiveIntensity=v?2.3:0;materials.screen.emissive.setHex(0x57aead);materials.screen.emissiveIntensity=v?.40:0;};
 setPower(false);
 function toggleDrawer(){return opener.toggle();}
 function update(dt){const changed=opener.update(dt);if(changed)drawer.position.z=1.15+opener.progress;return changed;}
 function walk(p){const [x,y,z]=mixed.localPoint(...p);if(y<1.65&&!isBakeryClear(m,x,z))return false;
  if(y<1.15&&opener.progress>.02&&Math.abs(x+5.81)<.51&&z>.95&&z<1.40+opener.progress)return false;return true;}
 function serialize(){return {...state,drawer:opener.serialize()};}
 let disposed=false;
 return {group,state,model:m,renderRecipes,batch05Roots:imported.filter(i=>!i.lods?.length).map(i=>i.group),batch05Placements:imported.map(i=>({id:i.id,instanceId:i.instanceId,dimensions:i.dimensions,position:i.group.position.toArray()})),geometryStats,drawer,opener,setPower,toggleDrawer,update,walk,serialize,sockets:m.sockets,lods:[{id:'LOD_A15_FITOUT',mode:'material batches'}],
  colliderDescriptors:m.solids.map(o=>({id:o.id.replace('VIS_','COL_'),type:'box',position:[o.x,o.y,o.z],size:[o.w,o.h,o.d]})),
  restore(s){setPower(s.power);opener.restore(s.drawer);drawer.position.z=1.15+opener.progress;},setAge(a){state.age=Number(a)||0;},setWeather(){},applyDamage(){return {status:'DEFERRED_TO_A28'};},
  dispose(){if(disposed)return;disposed=true;imported.forEach(i=>i.dispose());group.removeFromParent();group.clear();for(const v of owned)v.dispose();leases.forEach(q=>q.release());releaseMaps.forEach(f=>f());}
 };
}

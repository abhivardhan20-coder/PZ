import {layout} from 'pz/a10-core.mjs';
import {regenerateRetail,retailFloor,bakeryBox,pharmacyBox} from 'pz/retail-render-kernel.mjs';
import {mergeA10Static} from 'pz/a10-render-kernel.mjs';
import {unpackApartmentBatch} from 'pz/apartment-render-kernel.mjs';
import {acquireFinish,applyFinish,finish,beveledBox} from 'pz/interior-kit.mjs';
import {buildPharmacy,isPharmacyClear} from 'pz/a16-pharmacy-core.mjs';
import {createOpener} from 'pz/a14-operable-kit.mjs';
import {makeMaps} from 'pz/apartment-maps.mjs';
import {compactStaticGeometry,geometryStorage,mergeFixedHardware} from 'pz/render-spatial.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function createAsset(config={},seed=840116,services={}){
 const {THREE:T,mixed,atlas}=services;if(!T||!mixed)throw Error('A16 requires shared Three and A10 parent');
 const m=buildPharmacy(seed),group=new T.Group(),res=[],materials={},bags=new Map();const renderRecipes=[],descriptors=new Map();function register(mesh,spec){if(mesh.material.transparent)return;mesh.geometry.computeBoundingSphere();renderRecipes.push({mesh,rebuild:()=>regenerateRetail(T,beveledBox,mergeA10Static,compactStaticGeometry,spec),prepare:typeof config.submitRetailBatch==='function'?async()=>unpackApartmentBatch(T,await config.submitRetailBatch(spec)):null,replaceGeometry:(old,next)=>{const at=res.indexOf(old);if(at<0)throw Error('Missing A16 geometry owner');res[at]=next;}});}group.name='VIS_HZ100_A16_HILLVIEW_PHARMACY';const releaseMaps=[];
 const newStyle={sage:'mxShopLaminate',cream:'warmIvory',metal:'brushedSteel',floor:'mxPharmacyTile'},leases=[];
 const colors={sage:0x899383,cream:0xd7cfb3,metal:0x8f9894,glass:0xcde6e3,lamp:0xe8eae4,
  ticket:0xf1eee0,cardboard:0xa38b66,rug:0x777b70,foliage:0x527047,pack0:0xf5f1e7,pack1:0xf5f1e7,pack2:0xf5f1e7,pack3:0xf5f1e7,dark:0x293330,cross:0x527e65,crossTrim:0x374939,floor:0xb5b2a8};
 for(const [id,color] of Object.entries(colors)){
  const maps={};
  materials[id]=new T.MeshStandardMaterial({name:'MAT_A16_'+id,color,roughness:id==='glass'?.18:id==='metal'?.55:.83,metalness:id==='metal'?.60:0,...maps,
   ...(id==='glass'?{opacity:.25,transparent:true,depthWrite:false,side:T.DoubleSide}:{})});
  if(config.textures!==false&&newStyle[id]){const f=acquireFinish(T,newStyle[id]);leases.push(f);applyFinish(materials[id],f);}res.push(materials[id],...Object.values(maps));
 }
 // Four tiny fictional package textures, shared across all inert stock boxes.
 if(config.textures!==false)for(let j=0;j<4;j++){const n=128,a=new Uint8Array(n*n*4),bands=[[52,108,143],[70,123,91],[181,109,58],[97,90,151]][j];for(let y=0;y<n;y++)for(let x=0;x<n;x++){const q=(y*n+x)*4,band=y<22||y>105||(x<9&&y<75),stripe=y>75&&y<82&&x>10&&x<115,ink=y>42&&y<70&&x>16&&x<110&&((y%9)<2)&&((x+j*7)%19<15),rgb=band?bands:stripe||ink?[82,89,84]:[239,234,222];a.set([...rgb,255],q);}const tx=new T.DataTexture(a,n,n,T.RGBAFormat);tx.colorSpace=T.SRGBColorSpace;tx.magFilter=T.LinearFilter;tx.minFilter=T.LinearMipmapLinearFilter;tx.generateMipmaps=true;tx.needsUpdate=true;materials['pack'+j].map=tx;materials['pack'+j].color.setHex(0xffffff);res.push(tx);}
 function mesh(p,g,k,x=0,y=0,z=0){res.push(g);const o=new T.Mesh(g,materials[k]);o.position.set(x,y,z);o.castShadow=k!=='glass';o.receiveShadow=true;p.add(o);return o;}
 const liveBox=(p,k,w,h,d,x,y,z)=>mesh(p,new T.BoxGeometry(w,h,d),k,x,y,z);
 const imported=[],replaced=new Set(),modelAudit=[];let b05Tried=false,b05Stock=0,hvrStockIndex=0,hvrStockCount=0;
 for(const slot of m.modelSlots){
  let instance=null,root=null,source=null;
  try{if(slot.asset){instance=config.batch02?.createAsset(slot.asset,{instanceId:'HZ100-A16:'+slot.id,size:slot.size,position:[slot.center[0],slot.center[1]-slot.size[1]/2,slot.center[2]],yaw:slot.yaw});if(instance){root=instance.group;source=slot.asset;}}if(!root&&slot.hvr){root=config.hvr?.best(...slot.hvr,'A16:'+slot.id,slot.size,slot.center,{lod:slot.id.startsWith('waiting-seat')?1:2,minScale:.40,yaws:[slot.yaw]});if(root)source='HVR-'+slot.hvr.join(':');}
   if(root){group.add(root);if(instance)imported.push(instance);slot.replace.forEach(i=>replaced.add(i));}
  }catch(e){instance?.dispose();console.warn('A16 model slot fallback',slot.id,e);}
  modelAudit.push({slot:slot.id,source:source??'procedural-fallback'});
 }
const geometryStats={bytesBefore:0,bytesAfter:0,verticesBefore:0,verticesAfter:0};
 for(const [index,o] of m.boxes.entries()){if(replaced.has(index)||o.visualOnlyShape)continue;if(!b05Tried&&o.id==='VIS_A16_fictional_pack'){b05Tried=true;try{const i=config.batch02?.createAsset('A10-17-prescription-bottle',{instanceId:'HZ100-A16:inert-medical-display',size:[Math.min(.065,o.w),Math.min(.12,o.h),Math.min(.065,o.d)],position:[o.x,o.y-o.h/2,o.z],shadow:false});if(i){group.add(i.group);imported.push(i);continue;}}catch(e){console.warn('A16 source fallback',e);}}if(o.id==='VIS_A16_fictional_pack'&&b05Stock<2){const asset=b05Stock++===0?'A10-18-amber-retopo':'A10-18-plastic-retopo';try{const i=config.batch02?.createAsset(asset,{instanceId:'HZ100-A16:inert-retopo:'+b05Stock,size:[Math.min(.065,o.w),Math.min(.12,o.h),Math.min(.065,o.d)],position:[o.x,o.y-o.h/2,o.z],shadow:false});if(i){group.add(i.group);imported.push(i);continue;}}catch(e){console.warn('A16 retopo fallback',e);}}if(config.hvr&&o.mat.startsWith('pack')&&hvrStockCount<20){const i=hvrStockIndex++;if(i%7===0){const r=config.hvr.best(9,['bottle_a','bottle_b','bottle_c','bottle_d','bottle_e','bottle_f','bottle_g','supply_07','supply_18','supply_40','supply_41'][Math.floor(i/2)%11],'A16:stock:'+i,[o.w,o.h,o.d],[o.x,o.y,o.z],{lod:2,minScale:.42});if(r){group.add(r);hvrStockCount++;continue;}}}if(!bags.has(o.mat))bags.set(o.mat,[]);const visual=o.mat.startsWith('pack')&&index%5===0?{...o,form:'cylinder',w:Math.min(o.w,.07),d:Math.min(o.d,.07)}:o;const g=pharmacyBox(T,beveledBox,visual,finish[newStyle[o.mat]]?.[0]??1);if(!descriptors.has(o.mat))descriptors.set(o.mat,[]);descriptors.get(o.mat).push(visual);bags.get(o.mat).push(g);}
 for(const [k,gs] of bags){let g=mergeGeometries(gs,false);gs.forEach(v=>v.dispose());geometryStats.bytesBefore+=geometryStorage(g);geometryStats.verticesBefore+=g.attributes.position.count;if(config.compactStatic!==false){const c=compactStaticGeometry(T,g);if(c!==g){g.dispose();g=c;}}geometryStats.bytesAfter+=geometryStorage(g);geometryStats.verticesAfter+=g.attributes.position.count;const o=mesh(group,g,k);o.updateMatrix();o.matrixAutoUpdate=false;o.name='VIS_A16_'+k;register(o,{kind:'A16',rows:descriptors.get(k),scale:finish[newStyle[k]]?.[0]??1,compactEnabled:config.compactStatic!==false});}bags.clear();descriptors.clear();
 const g=retailFloor(T,m.floor,finish.mxPharmacyTile[0]);
 const floor=mesh(group,g,'floor',0,layout.levels[0],0);floor.name='VIS_A16_FLOOR_FINISH';register(floor,{kind:'A16',floor:m.floor,scale:finish.mxPharmacyTile[0]});
 if(config.textures!==false){const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(512,64):document.createElement('canvas');c.width=512;c.height=64;const a=c.getContext('2d');a.fillStyle='#526657';a.fillRect(0,0,512,64);a.fillStyle='#f4eee0';a.font='32px sans-serif';a.textAlign='center';a.fillText('Prescriptions  +',256,43);const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;const mat=new T.MeshStandardMaterial({map:tx,roughness:.85});const geo=new T.PlaneGeometry(3.8,.25);const o=new T.Mesh(geo,mat);o.rotation.y=Math.PI;o.position.set(3.65,2.65,8.0);o.name='VIS_A16_PRESCRIPTION_LABEL';group.add(o);res.push(tx,mat,geo);}
 if(config.textures!==false){for(const [label,x,w] of [['Personal Care',2.30,1.30],['Wellness',5.25,1.15]]){
  const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(512,96):document.createElement('canvas');c.width=512;c.height=96;const ctx=c.getContext('2d');ctx.fillStyle='#526657';ctx.fillRect(0,0,512,96);ctx.fillStyle='#f5f0e5';ctx.font='38px sans-serif';ctx.textAlign='center';ctx.fillText(label,256,61);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;const mat=new T.MeshStandardMaterial({map:tex,roughness:.85}),geo=new T.PlaneGeometry(w-.05,.24),obj=new T.Mesh(geo,mat);obj.rotation.y=Math.PI;obj.position.set(x,2.28,4.863);group.add(obj);res.push(tex,mat,geo);
 }}
 const sign=new T.Group();sign.name='VIS_A16_PHARMACY_CROSS';sign.position.set(4.6,2.26,-9.27);group.add(sign);
 liveBox(sign,'crossTrim',.49,.195,.076,0,0,0);liveBox(sign,'crossTrim',.19,.49,.075,0,0,.001);
 liveBox(sign,'cross',.456,.152,.020,0,0,-.044);liveBox(sign,'cross',.149,.454,.019,0,0,-.046);
 geometryStats.hardware=config.hardwareBatches===false?{saved:0}:mergeFixedHardware(T,sign,[...sign.children],mergeGeometries,g=>res.push(g));
 const cab=new T.Group();cab.name='HINGE_A16_STAFF_CABINET';cab.position.set(8.515,.12,7.525);group.add(cab);
 liveBox(cab,'sage',.571,.79,.027,.285,.399,0);liveBox(cab,'metal',.043,.104,.033,.486,.435,-.023);
 const hinge=createOpener({id:'A16_CABINET',kind:'hinge',travel:1.19,speed:2.71});
 const state={id:m.id,seed,variant:m.variant,power:false,age:21/365};
 function setPower(v){state.power=!!v;materials.cross.emissive.setHex(0x53eea1);materials.cross.emissiveIntensity=v?1.75:0;materials.lamp.emissive.setHex(0xe7f4ee);materials.lamp.emissiveIntensity=v?1.75:0;}
 setPower(false);
 function update(dt){const moved=hinge.update(dt);if(moved)cab.rotation.y=hinge.progress;return moved;}
 function walk(pos){
  const [x,y,z]=mixed.localPoint(...pos);
  if(y<1.8&&!isPharmacyClear(m,x,z))return false;
  if(y<1.30&&hinge.progress>.06){const X=x-8.515,Z=z-7.525,c=Math.cos(hinge.progress),s=Math.sin(hinge.progress);const u=c*X-s*Z,v=s*X+c*Z;
   if(u>-.28&&u<.851&&Math.abs(v)<.31)return false;}
  return true;
 }
 const sockets={...m.sockets,SOCKET_A16_CABINET:{position:[8.8,.51,7.5]},SOCKET_A16_CROSS:{position:sign.position.toArray()}};
 for(const [k,p] of Object.entries(sockets)){const o=new T.Object3D();o.name=k;o.position.set(...p.position);group.add(o);}
 let disposed=false;
 return {group,state,model:m,modelAudit:{slots:modelAudit,medicalHVR:hvrStockCount},renderRecipes,batch05Roots:imported.filter(i=>!i.lods?.length).map(i=>i.group),batch05Placements:imported.map(i=>({id:i.id,instanceId:i.instanceId,dimensions:i.dimensions,position:i.group.position.toArray()})),geometryStats,cabinet:cab,hinge,walk,update,setPower,toggleCabinet:()=>hinge.toggle(),sockets,
  colliderDescriptors:m.solids.map(b=>({id:b.id.replace('VIS_','COL_'),position:[b.x,b.y,b.z],size:[b.w,b.h,b.d],kind:'box'})),
  lods:[{id:'LOD_A16_FITOUT',mode:'material batches'}],serialize(){return {...state,cabinet:hinge.serialize()};},
  restore(s){setPower(s.power);hinge.restore(s.cabinet);cab.rotation.y=hinge.progress;},setAge(a){state.age=Number(a)||0;},setWeather(){},applyDamage(){return {status:'DEFERRED_TO_A28'};},
  dispose(){if(disposed)return;disposed=true;imported.forEach(i=>i.dispose());group.removeFromParent();group.clear();res.forEach(o=>o.dispose());leases.forEach(o=>o.release());releaseMaps.forEach(f=>f());}
 };
}

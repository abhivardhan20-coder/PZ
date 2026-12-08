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
// Original user-owned Props studio payloads are extracted at build time; the game
// shares its renderer, asset transport and material lifetime. No studio code executes.
const propBytes=async id=>{if(globalThis.__pzReadAsset)return globalThis.__pzReadAsset(id);const e=globalThis.document?.getElementById(id);if(!e)throw Error('Missing original Props payload '+id);return Uint8Array.from(atob(e.textContent.trim()),c=>c.charCodeAt(0));};
const ungzip=async s=>{const b=Uint8Array.from(atob(s),c=>c.charCodeAt(0));return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();};
const parseProp=async id=>JSON.parse(new TextDecoder().decode(await propBytes(id)));
function sourceGeometry(T,raw,g,quantized=false){
 const geometry=new T.BufferGeometry();
 if(quantized){
  const src=new Uint16Array(raw,...g.p),pos=new Float32Array(src.length);
  for(let i=0;i<src.length;i++)pos[i]=g.min[i%3]+src[i]/65535*g.span[i%3];
  geometry.setAttribute('position',new T.BufferAttribute(pos,3));
  geometry.setAttribute('normal',new T.BufferAttribute(new Int8Array(raw,...g.n),3,true));
  if(g.u){const src=new Uint16Array(raw,...g.u),uv=new Float32Array(src.length);for(let i=0;i<src.length;i++)uv[i]=g.umin[i%2]+src[i]/65535*g.uspan[i%2];geometry.setAttribute('uv',new T.BufferAttribute(uv,2));}
  geometry.setIndex(new T.BufferAttribute(g.wide?new Uint32Array(raw,...g.i):new Uint16Array(raw,...g.i),1));
 }else{
  const map={POSITION:['position',3],NORMAL:['normal',3],TEXCOORD_0:['uv',2]};
  for(const [k,[off,len]] of Object.entries(g.attributes)){if(!map[k])continue;const [name,size]=map[k];geometry.setAttribute(name,new T.BufferAttribute(new Float32Array(raw,off,len),size));}
  geometry.setIndex(new T.BufferAttribute(new Uint16Array(raw,...g.index),1));
 }
 geometry.computeBoundingBox();geometry.computeBoundingSphere();return geometry;
}
export async function prepareOriginalRetail(T){
 const owned=[],audit={shelves:false,supermarket:false,failures:[]};let shelves=null,market=null;
 const own=o=>{owned.push(o);return o;};
 const tex=async (src,srgb)=>{const t=own(await new T.TextureLoader().loadAsync(src));t.flipY=false;t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;if(srgb)t.colorSpace=T.SRGBColorSpace;return t;};
 try{
  const d=await parseProp('pz-props-store-shelves'),raw=await ungzip(d.geometry);if(raw.byteLength!==d.rawLength)throw Error('Original shelf buffer length');
  const geos=d.geometries.map(g=>own(sourceGeometry(T,raw,g))),maps=await Promise.all(d.textures.map((s,i)=>tex(s,i===0)));
  const materials=[own(new T.MeshStandardMaterial({name:'Original Props painted gondola',map:maps[0],color:0xb7c1af,metalness:.65,roughness:.86,metalnessMap:maps[1],roughnessMap:maps[1],aoMap:maps[1],aoMapIntensity:.75,normalMap:maps[2],side:T.DoubleSide})),own(new T.MeshStandardMaterial({name:'Original shelf trim, sage finish',color:0x617666,roughness:.58,metalness:.15,side:T.DoubleSide}))];
  const variant=d.variants[0],parts=variant.parts.map(p=>({gi:p.geometry,m:new T.Matrix4().fromArray(p.matrix)}));
  const original=new T.Box3();for(const p of parts)original.union(geos[p.gi].boundingBox.clone().applyMatrix4(p.m));
  const originalSize=original.getSize(new T.Vector3()),turn=new T.Matrix4().makeRotationY(originalSize.x<originalSize.z?Math.PI/2:0),bounds=new T.Box3();
  for(const p of parts){p.m.premultiply(turn);bounds.union(geos[p.gi].boundingBox.clone().applyMatrix4(p.m));}
  const size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
  const tops=parts.filter(p=>p.gi===2).map(p=>{
   const board=new T.Mesh(geos[p.gi],materials[0]);board.matrixAutoUpdate=false;board.matrix.copy(p.m);board.updateMatrixWorld(true);
   const box=geos[p.gi].boundingBox.clone().applyMatrix4(p.m),hits=[];
   const ray=new T.Raycaster();
   for(const u of [-.26,.26])for(const v of [-.16,0,.16]){
    ray.set(new T.Vector3(center.x+u*size.x,box.max.y+.02,center.z+v*size.z),new T.Vector3(0,-1,0));
    const found=ray.intersectObject(board,false)[0];if(found&&found.point.y>=box.min.y-.001)hits.push(found.point.y);
   }
   if(hits.length<4)throw Error('Source shelf support surface not found');
   hits.sort((a,b)=>a-b);return hits[Math.floor(hits.length/2)]-bounds.min.y;
  }).sort((a,b)=>a-b);
  if(tops.length!==4||size.toArray().some(v=>!Number.isFinite(v)||v<.25||v>2.5))throw Error('Original gondola incompatible dimensions/tiers');
  shelves={parts,geos,materials,materialIndices:d.geometries.map(g=>g.material),bounds,size,center,tops,triangles:d.geometries.map(g=>g.triangles)};audit.shelves=true;
 }catch(e){audit.failures.push('Shelves: '+String(e));}
 try{
  const d=await parseProp('pz-props-supermarket-pharmacy'),raw=await ungzip(d.geometryData);
  const geos=d.geometry.map(g=>own(sourceGeometry(T,raw,g,true)));
  const maps=await Promise.all(d.images.map((s,i)=>tex(s,d.imageIds[i]!==1)));
  const mats=d.materials.map(m=>{const p=m.pbrMetallicRoughness,q=p.baseColorFactor??[1,1,1,1];return own(new T.MeshStandardMaterial({name:m.name,color:new T.Color().setRGB(q[0],q[1],q[2]),metalness:p.metallicFactor??0,roughness:p.roughnessFactor??.8,side:m.doubleSided?T.DoubleSide:T.FrontSide,map:p.baseColorTexture?maps[p.baseColorTexture.index]:null,roughnessMap:p.metallicRoughnessTexture?maps[p.metallicRoughnessTexture.index]:null,metalnessMap:p.metallicRoughnessTexture?maps[p.metallicRoughnessTexture.index]:null}));});
  market={geos,mats,groups:new Map(d.groups.map(g=>[g.id,g]))};audit.supermarket=true;
 }catch(e){audit.failures.push('Supermarket: '+String(e));}
 return {audit,shelves,market,dispose(){for(const o of owned)o.dispose();owned.length=0;}};
}
function mountSourceShelves(T,lib,model,group){
 if(!lib)return {rows:[],heights:new Map(),skip:new Set(),meshes:[]};
 const rows=model.boxes.filter(b=>/gondola_base$/.test(b.id)),heights=new Map(),skip=new Set(),matrices=lib.geos.map(()=>[]),result=[];
 const oldLevels=[.31,.60,.91,1.18],units=4;
 for(const b of rows){
  const target=new T.Vector3(b.w,1.328,b.d/units),s=target.clone().divide(lib.size);
  if(s.toArray().some(v=>!Number.isFinite(v)||v<.6||v>1.5))continue;
  const tops=lib.tops.map(y=>y*s.y);
  if(tops.some((y,i)=>Math.abs(y-oldLevels[i])>.18))continue;
  for(let i=0;i<units;i++){
   const z=b.z-b.d/2+(i+.5)*target.z,offset=new T.Matrix4().makeTranslation(b.x-lib.center.x*s.x,-lib.bounds.min.y*s.y,z-lib.center.z*s.z),fit=offset.multiply(new T.Matrix4().makeScale(s.x,s.y,s.z));
   for(const p of lib.parts)matrices[p.gi].push(fit.clone().multiply(p.m));
  }
  heights.set(b.x,{tops,oldLevels,z:b.z,depth:b.d});
  result.push({id:b.id,x:b.x,z:b.z,units,source:'Props/PZ_Hillview_Store_Shelves_Optimized_V1.html',tiers:tops});
 }
 for(const [i,o] of model.boxes.entries()){
  const row=rows.find(b=>heights.has(b.x)&&Math.abs(o.x-b.x)<.52&&Math.abs(o.z-b.z)<=b.d/2+.04);
  if(!row)continue;
  if(/gondola_|shelf_standard|shelf_slot|label_rail|price_ticket|VIS_A16_G[23]_(?:spine|top|end)/.test(o.id)&&!o.mat.startsWith('pack'))skip.add(i);
 }
 const meshes=[];
 for(const [i,mm] of matrices.entries()){if(!mm.length)continue;const mesh=new T.InstancedMesh(lib.geos[i],lib.materials[lib.materialIndices[i]],mm.length);mesh.name='VIS_A16_PROPS_GONDOLA_'+i;mm.forEach((m,j)=>mesh.setMatrixAt(j,m));mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingBox();mesh.computeBoundingSphere();mesh.castShadow=false;mesh.receiveShadow=true;group.add(mesh);meshes.push(mesh);}
 return {rows:result,heights,skip,meshes,triangles:matrices.reduce((n,a,i)=>n+a.length*lib.triangles[i],0)};
}
function sourceStockPosition(o,shelves){
 if(!o.mat.startsWith('pack'))return o;
 for(const [x,r] of shelves.heights){if(Math.abs(o.x-x)>.40||Math.abs(o.z-r.z)>r.depth/2)continue;const bottom=o.y-o.h/2,k=r.oldLevels.findIndex(y=>Math.abs(bottom-y-.024)<.025);if(k<0)continue;return {...o,y:r.tops[k]+.006+o.h/2};}
 return o;
}
function mountMarket(T,lib,id,size,center,group){
 const g=lib?.groups.get(id);if(!g)return null;const root=new T.Group();for(const [i,m] of g.parts){const mesh=new T.Mesh(lib.geos[i],lib.mats[m]);mesh.receiveShadow=true;mesh.castShadow=false;root.add(mesh);}
 root.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(root,true),d=bounds.getSize(new T.Vector3()),s=Math.min(...size.map((v,i)=>v/d.getComponent(i)),1);
 if(!Number.isFinite(s)||s<.65)return null;
 const mid=bounds.getCenter(new T.Vector3());root.scale.setScalar(s);root.position.set(center[0]-mid.x*s,center[1]-size[1]/2-bounds.min.y*s,center[2]-mid.z*s);root.name='VIS_A16_PROPS_'+id;group.add(root);return {id,triangles:g.triangles,position:root.position.toArray()};
}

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
 const props=config.originalRetail,shelfMount=mountSourceShelves(T,props?.shelves,m,group),marketAudit=[],imported=[],replaced=new Set(shelfMount.skip),modelAudit=[];let b05Tried=false,b05Stock=0,hvrStockIndex=0,hvrStockCount=0;
 for(const slot of m.modelSlots){
  let instance=null,root=null,source=null;
  try{if(slot.asset){instance=config.batch02?.createAsset(slot.asset,{instanceId:'HZ100-A16:'+slot.id,size:slot.size,position:[slot.center[0],slot.center[1]-slot.size[1]/2,slot.center[2]],yaw:slot.yaw});if(instance){root=instance.group;source=slot.asset;}}if(!root&&slot.hvr){root=config.hvr?.best(...slot.hvr,'A16:'+slot.id,slot.size,slot.center,{lod:slot.id.startsWith('waiting-seat')?1:2,minScale:.40,yaws:[slot.yaw]});if(root)source='HVR-'+slot.hvr.join(':');}
   if(root){group.add(root);if(instance)imported.push(instance);slot.replace.forEach(i=>replaced.add(i));}
  }catch(e){instance?.dispose();console.warn('A16 model slot fallback',slot.id,e);}
  modelAudit.push({slot:slot.id,source:source??'procedural-fallback'});
 }
const geometryStats={bytesBefore:0,bytesAfter:0,verticesBefore:0,verticesAfter:0};
 for(const slot of m.marketSlots??[]){const result=mountMarket(T,props?.market,slot.id,slot.size,slot.center,group);if(result){marketAudit.push({...result,slot:slot.instance});slot.replace.forEach(i=>replaced.add(i));}}
 for(const [index,original] of m.boxes.entries()){if(replaced.has(index)||original.visualOnlyShape)continue;const o=sourceStockPosition(original,shelfMount);if(!b05Tried&&o.id==='VIS_A16_fictional_pack'){b05Tried=true;try{const i=config.batch02?.createAsset('A10-17-prescription-bottle',{instanceId:'HZ100-A16:inert-medical-display',size:[Math.min(.065,o.w),Math.min(.12,o.h),Math.min(.065,o.d)],position:[o.x,o.y-o.h/2,o.z],shadow:false});if(i){group.add(i.group);imported.push(i);continue;}}catch(e){console.warn('A16 source fallback',e);}}if(o.id==='VIS_A16_fictional_pack'&&b05Stock<2){const asset=b05Stock++===0?'A10-18-amber-retopo':'A10-18-plastic-retopo';try{const i=config.batch02?.createAsset(asset,{instanceId:'HZ100-A16:inert-retopo:'+b05Stock,size:[Math.min(.065,o.w),Math.min(.12,o.h),Math.min(.065,o.d)],position:[o.x,o.y-o.h/2,o.z],shadow:false});if(i){group.add(i.group);imported.push(i);continue;}}catch(e){console.warn('A16 retopo fallback',e);}}if(config.hvr&&o.mat.startsWith('pack')&&hvrStockCount<20){const i=hvrStockIndex++;if(i%7===0){const r=config.hvr.best(9,['bottle_a','bottle_b','bottle_c','bottle_d','bottle_e','bottle_f','bottle_g','supply_07','supply_18','supply_40','supply_41'][Math.floor(i/2)%11],'A16:stock:'+i,[o.w,o.h,o.d],[o.x,o.y,o.z],{lod:2,minScale:.42});if(r){group.add(r);hvrStockCount++;continue;}}}if(!bags.has(o.mat))bags.set(o.mat,[]);const visual=o.mat.startsWith('pack')&&index%5===0?{...o,form:'cylinder',w:Math.min(o.w,.07),d:Math.min(o.d,.07)}:o;const g=pharmacyBox(T,beveledBox,visual,finish[newStyle[o.mat]]?.[0]??1);if(!descriptors.has(o.mat))descriptors.set(o.mat,[]);descriptors.get(o.mat).push(visual);bags.get(o.mat).push(g);}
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
 return {group,state,model:m,modelAudit:{slots:modelAudit,medicalHVR:hvrStockCount,sourcePayloads:props?.audit??null,originalShelves:shelfMount.rows,originalShelfTriangles:shelfMount.triangles??0,market:marketAudit},renderRecipes,batch05Roots:imported.filter(i=>!i.lods?.length).map(i=>i.group),batch05Placements:imported.map(i=>({id:i.id,instanceId:i.instanceId,dimensions:i.dimensions,position:i.group.position.toArray()})),geometryStats,cabinet:cab,hinge,walk,update,setPower,toggleCabinet:()=>hinge.toggle(),sockets,
  colliderDescriptors:m.solids.map(b=>({id:b.id.replace('VIS_','COL_'),position:[b.x,b.y,b.z],size:[b.w,b.h,b.d],kind:'box'})),
  lods:[{id:'LOD_A16_FITOUT',mode:'material batches'}],serialize(){return {...state,cabinet:hinge.serialize()};},
  restore(s){setPower(s.power);hinge.restore(s.cabinet);cab.rotation.y=hinge.progress;},setAge(a){state.age=Number(a)||0;},setWeather(){},applyDamage(){return {status:'DEFERRED_TO_A28'};},
  dispose(){if(disposed)return;disposed=true;imported.forEach(i=>i.dispose());shelfMount.meshes.forEach(o=>o.dispose());props?.dispose();group.removeFromParent();group.clear();res.forEach(o=>o.dispose());leases.forEach(o=>o.release());releaseMaps.forEach(f=>f());}
 };
}

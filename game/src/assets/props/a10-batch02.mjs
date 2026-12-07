import {makeLODResources,makeV6LOD,selectV6LOD} from 'pz/a10-v6-lod.mjs';
import {v6ById} from 'pz/a10-v6-catalog.mjs';
import {createLightweightBatch05,lightIDs,proceduralStaticIDs} from 'pz/a10-batch05-light.mjs';
import {createSideboardRig} from 'pz/a10-batch05-drawers.mjs';
import {batch05Packs,batch05Components,batch05PlacementPacks} from 'pz/a10-batch05-catalog.mjs';
import * as T from 'three';
import {GLTFLoader} from 'hvr/gltf';
import {MeshoptDecoder} from 'hvr/meshopt';
import {cloneRig} from 'pz/actor-integration.mjs';
import {storedKeys,readStored} from 'pz/a10-batch02-local.mjs';
// One canonical GLB per source pack; node-index selectors retain shared materials,
// geometry, rig dependencies and source clip track data. No standalone viewer engine.
const sourceRows={
25:['Mark Peters','mark-peters','modern-upholstered-armchair-4096px2-fd402ff0f1654eb4b5ec20a832b6895c'],
29:['AleixoAlonso','AleixoAlonso','wood-furniture-pack-800e66d82dc347ff84bc0daee7a8d6b2'],
44:['M.Reslan','mreslan','pile-of-books-468f4357f36c444c807125c7d3f64ed7'],
46:['CR!STALLL','CR1STALLL','computer-desk-ff0674f66e11462e8b3417dee2b58ac9'],
73:['Visthétique','visthetique','indoor-plants-efe25daceaf940f5aa8519b9d77683d2'],
74:['AspectStudios','AspectStudio','fire-extinguisher-23df9c6cdbf34269aef5996d3e9ff546']};
export const sources=Object.freeze({...Object.fromEntries(Object.entries(sourceRows).map(([k,[author,profile,slug]])=>[k,Object.freeze({author,profile:'https://sketchfab.com/'+profile,source:'https://sketchfab.com/3d-models/'+slug,license:'https://creativecommons.org/licenses/by/4.0/',key:'a10-b02-'+k})])),...Object.fromEntries(batch05Packs.map(r=>[r.id,r]))});
const rows=[
[25,'armchair',3,8510],
[29,'bed',4,30568],[29,'nightstand',17,8964,'Nightstand - Open'],[29,'chest',24,11904,'Chest - Open'],[29,'dresser-decorative',30,13678,'Dresser Decorative - Open'],[29,'corner-cupboard',41,30040,'Corner Cupboard - Open'],[29,'wardrobe',50,24918,'Wardrobe - Open'],[29,'cupboard',61,15876,'Cupboard - Open'],[29,'dining-table',74,12648],[29,'dining-chair',75,2640],[29,'dresser-clothes',99,6974,'Dresser Clothes - Open'],
[44,'book-pile',1,5662],
[46,'workstation',2,10089],[46,'desk',3,268],[46,'drawer03',5,106],[46,'drawer02',7,106],[46,'drawer01',9,106],[46,'book01',11,84],[46,'book02',13,84],[46,'desk-chair',15,3812],[46,'tower',17,80],[46,'cup',19,506],[46,'desk-lamp',21,3121],[46,'keyboard',24,48],[46,'speaker01',26,170],[46,'speaker02',28,136],[46,'monitor',30,84],[46,'mouse',32,158],[46,'mouse-mat',34,56],[46,'stationery-assembly',36,1164],[46,'stationery-cup',37,156],[46,'scissors',38,566],[46,'pencil',40,68],[46,'pen02',42,190],[46,'pen01',44,184],
[73,'aloe',3,45683],[73,'ficus',7,39779],[73,'monstera',13,9414],[73,'peace-lily',19,9458],[74,'fire-extinguisher',3,1952]];
export const definitions=Object.freeze([...rows,...batch05Components].map(([pack,name,node,triangles,clip])=>Object.freeze({id:'A10-'+pack+'-'+name,pack,node,triangles,clip:clip??null,source:sources[pack],lods:[],capability:'visual-only'})));
const byId=new Map(definitions.map(d=>[d.id,d]));
const hasPack=pack=>Object.hasOwn(globalThis.__pzAssetIndex??{},sources[pack].key)||!!globalThis.document?.getElementById(sources[pack].key);
async function readPack(pack,preferred){const id=preferred??sources[pack].key;let bytes;if(globalThis.__pzReadAsset&&Object.hasOwn(globalThis.__pzAssetIndex??{},id))bytes=await globalThis.__pzReadAsset(id);else{const e=globalThis.document?.getElementById(id);if(e)bytes=Uint8Array.from(atob(e.textContent.trim()),c=>c.charCodeAt(0));else bytes=await readStored(id);}return globalThis.__pzInflate?globalThis.__pzInflate(bytes):new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
function disposeSource(root){const g=new Set(),m=new Set(),t=new Set(),s=new Set();root.traverse(o=>{if(o.geometry)g.add(o.geometry);if(o.skeleton)s.add(o.skeleton);for(const a of Array.isArray(o.material)?o.material:[o.material])if(a){m.add(a);for(const v of Object.values(a))if(v?.isTexture)t.add(v);}});for(const x of s)x.dispose();for(const x of g)x.dispose();for(const x of m)x.dispose();for(const x of t)x.dispose();}
export function createBatch02Library({read=readPack,loader=new GLTFLoader().setMeshoptDecoder(MeshoptDecoder),enabledGenerated=false,expandedProcedural=false,preferredKeys=new Map()}={}){
 const loaded=new Map(),pending=new Map(),instances=new Set(),light=enabledGenerated||expandedProcedural?createLightweightBatch05(T,{expanded:expandedProcedural}):null;let disposed=false;
 async function load(pack){pack=Number(pack);if(disposed||!sources[pack]||sources[pack].disposition==='quarantined-geometry-budget')throw Error('Invalid, quarantined or closed asset source');if(loaded.has(pack))return loaded.get(pack);if(pending.has(pack))return pending.get(pack);const job=(async()=>{const gltf=await loader.parseAsync(await read(pack,preferredKeys.get(pack)),'');if(disposed){disposeSource(gltf.scene);throw Error('Batch02 library closed');}gltf.scene.updateMatrixWorld(true);const nodes=new Map();gltf.scene.traverse(o=>{const i=gltf.parser?.associations?.get(o)?.nodes;if(Number.isInteger(i))nodes.set(i,o);});for(const d of definitions.filter(d=>d.pack===pack)){if(!nodes.has(d.node)||d.clip&&!gltf.animations.some(c=>c.name===d.clip)){disposeSource(gltf.scene);throw Error('Missing source component '+d.id);}}const key=preferredKeys.get(pack)??sources[pack].key,rec={gltf,nodes,refs:0,key,resources:key.startsWith('a10-v6-')?makeLODResources(gltf):null};loaded.set(pack,rec);return rec;})();pending.set(pack,job);try{return await job;}finally{pending.delete(pack);}}
 function createAsset(id,{size,position=[0,0,0],yaw=0,instanceId=id,shadow=true,drawerPreview=false}={}){
  if(light?.has(id))return light.create(id,{size,position,yaw,instanceId,shadow});
  const d=byId.get(id),rec=d&&loaded.get(d.pack);if(!rec||d.source.disposition==='quarantined-geometry-budget')return null;if(!Array.isArray(size)||size.length!==3||size.some(x=>!Number.isFinite(x)||x<=0)||position.length!==3||position.some(x=>!Number.isFinite(x))||!Number.isFinite(yaw))throw Error('Invalid metre envelope '+id);
  const source=rec.nodes.get(d.node),{root,skins}=cloneRig(source),basis=new T.Group();basis.matrix.copy(source.parent?.matrixWorld??new T.Matrix4());basis.matrixAutoUpdate=false;basis.add(root);basis.updateMatrixWorld(true);root.traverse(o=>{if(o.isSkinnedMesh)o.skeleton.update();});
  const box=new T.Box3().setFromObject(basis,true),raw=box.getSize(new T.Vector3());if(raw.toArray().some(x=>!Number.isFinite(x)||x<=1e-7)){skins.forEach(s=>s.dispose());throw Error('Invalid decoded bounds '+id);}
  const scale=Math.min(size[0]/raw.x,size[1]/raw.y,size[2]/raw.z),center=box.getCenter(new T.Vector3()),normalized=new T.Group(),group=new T.Group();
  normalized.scale.setScalar(scale);normalized.position.set(-center.x*scale,-box.min.y*scale,-center.z*scale);normalized.add(basis);group.add(normalized);group.position.set(...position);group.rotation.y=yaw;group.name='VIS_BATCH02_'+instanceId;group.userData.batch02=id;
  root.traverse(o=>{if(o.isMesh){o.castShadow=shadow&&!(Array.isArray(o.material)?o.material:[o.material]).some(m=>m?.transparent);o.receiveShadow=true;}if(!d.clip&&!o.isSkinnedMesh&&o.matrixAutoUpdate){o.updateMatrix();o.matrixAutoUpdate=false;}});
  const dimensions=raw.multiplyScalar(scale).toArray(),clip=d.clip?rec.gltf.animations.find(c=>c.name===d.clip):null,mixer=clip?new T.AnimationMixer(root):null,action=clip?mixer.clipAction(clip):null;let amount=0,closed=false;
  if(action){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true;action.play();action.paused=true;}
  const setPose=value=>{if(!action||closed||!Number.isFinite(value))return false;amount=T.MathUtils.clamp(value,0,1);action.time=clip.duration*amount;mixer.update(0);group.updateMatrixWorld(true);return true;};
  const lod=rec.resources&&!clip&&!drawerPreview?makeV6LOD(rec.gltf,source,root,rec.resources):null;
  const drawerRig=drawerPreview&&id==='A10-55-sideboard'?createSideboardRig(T,{source,root,parser:rec.gltf.parser,group,dimensions,instanceId}):null;
  rec.refs++;const sockets={floor:[0,0,0]};if(id==='A10-25-armchair'){sockets.seat=[0,dimensions[1]*.49,0];sockets.approach=[0,0,dimensions[2]/2+.55];}const instance={id,instanceId,group,dimensions,colliderDescriptors:[],sockets,lods:lod?[0,1,2]:[],lod,clips:clip?[clip]:[],drawerRig,setPose,serialize:()=>({id,instanceId,amount,...(drawerRig?{drawers:drawerRig.serialize()}:{})}),dispose(){if(closed)return;closed=true;lod?.dispose();mixer?.stopAllAction();mixer?.uncacheRoot(root);group.removeFromParent();skins.forEach(s=>s.dispose());instances.delete(instance);rec.refs--;}};instances.add(instance);return instance;
 }
 let lastLOD=-Infinity;const eye=new T.Vector3(),point=new T.Vector3();function updateLOD(camera,height,now,changed,quality='medium',generatedScreen=true){if(disposed||now-lastLOD<150||!Number.isFinite(height)||height<=0)return;lastLOD=now;if(light?.updateLOD(camera,height,quality,generatedScreen))changed?.();camera.getWorldPosition(eye);for(const i of instances){if(!i.lod)continue;i.group.getWorldPosition(point);const distance=Math.max(.01,eye.distanceTo(point)),size=Math.max(...i.dimensions),px=camera.isOrthographicCamera?size*height*camera.zoom/(camera.top-camera.bottom):size*height/(2*distance*Math.tan(camera.fov*Math.PI/360)),level=selectV6LOD(i.lod.desired,px);if(level!==i.lod.desired)i.lod.setLOD(level).then(ok=>{if(ok&&!disposed)changed?.();}).catch(e=>console.warn('V6 LOD retained previous geometry',e));}}
 return {load,createAsset,updateLOD,has:pack=>loaded.has(Number(pack)),status:()=>({registered:definitions.length+lightIDs.length,loaded:[...loaded.keys()],versions:[...loaded.entries()].map(([id,r])=>({id,key:r.key})),instances:instances.size+(light?.count()??0),lodInstances:[...instances].filter(i=>i.lod).map(i=>({id:i.instanceId,level:i.lod.level})),generatedBudgets:()=>light?.budgets()??{}}),generatedStats:()=>light?.stats()??null,evict(pack){pack=Number(pack);const rec=loaded.get(pack);if(!rec||rec.refs)return false;rec.resources?.dispose();disposeSource(rec.gltf.scene);loaded.delete(pack);return true;},dispose(){if(disposed)return;disposed=true;for(const i of [...instances])i.dispose();light?.dispose();for(const rec of loaded.values()){rec.resources?.dispose();disposeSource(rec.gltf.scene);}loaded.clear();}};
}
// Source selection is independent of parsing. Keep the existing precedence
// and authored order; only compressed web transport may run ahead.
export function selectBatch02Plan({enabled=true,extended=true,batch05=true,expandedProcedural=false}={},keys=new Set(),index=globalThis.__pzAssetIndex??{},hasElement=id=>!!globalThis.document?.getElementById(id)){
 const preferredKeys=new Map();
 for(const [pack,row] of v6ById)if(!row.quarantined&&(keys.has(row.key)||Object.hasOwn(index,row.key)||hasElement(row.key)))preferredKeys.set(pack,row.key);
 const packs=[];
 for(const pack of [...(enabled?(extended?[25,29,44,46,73,74]:[25]):[]),...(batch05?batch05PlacementPacks:[])]){
  if(expandedProcedural&&[17,23,25,44,46,50,58,67,73,74].includes(pack))continue;
  if(preferredKeys.has(pack)||Object.hasOwn(index,sources[pack].key)||hasElement(sources[pack].key)||keys.has(sources[pack].key))packs.push(pack);
 }
 return {preferredKeys,packs};
}
export async function planBatch02(options={}){return selectBatch02Plan(options,await storedKeys());}
export function prefetchBatch02Pack(plan,offset,prefetch=globalThis.__pzPrefetchAsset){
 const pack=plan.packs[offset];if(pack===undefined||typeof prefetch!=='function')return false;
 return !!prefetch(plan.preferredKeys.get(pack)??sources[pack].key);
}
export async function prepareBatch02({enabled=true,extended=true,batch05=true,expandedProcedural=false,plan=null,prefetch=false}={}){
 const at=performance.now(),selected=plan??await planBatch02({enabled,extended,batch05,expandedProcedural}),lib=createBatch02Library({enabledGenerated:batch05,expandedProcedural,preferredKeys:selected.preferredKeys}),timings=[];
 for(let i=0;i<selected.packs.length;i++){const pack=selected.packs[i],start=performance.now();try{
  const load=lib.load(pack);if(prefetch)prefetchBatch02Pack(selected,i+1);await load;timings.push({pack,ms:performance.now()-start,ok:true});
 }catch(e){timings.push({pack,ms:performance.now()-start,ok:false});console.warn('Batch02 source retained fallback '+pack,e);}}
 const ms=performance.now()-at;lib.startupStats=()=>({ms,loads:timings.map(x=>({...x})),selected:selected.packs.slice()});return lib;
}

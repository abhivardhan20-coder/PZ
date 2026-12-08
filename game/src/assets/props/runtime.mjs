import catalog from 'hvr/catalog';
import {GLTFLoader} from 'hvr/gltf';
import {MeshoptDecoder} from 'hvr/meshopt';
import * as f01 from 'hvr/01';import * as f02 from 'hvr/02';import * as f03 from 'hvr/03';import * as f04 from 'hvr/04';import * as f05 from 'hvr/05';import * as f06 from 'hvr/06';import * as f07 from 'hvr/07';import * as f08 from 'hvr/08';import * as f09 from 'hvr/09';import * as f10 from 'hvr/10';import * as f11 from 'hvr/11';import * as f13 from 'hvr/13';import * as f14 from 'hvr/14';import * as f15 from 'hvr/15';
const factories={1:f01,2:f02,3:f03,4:f04,5:f05,6:f06,7:f07,8:f08,9:f09,10:f10,11:f11,13:f13,14:f14,15:f15};
let current=null;
export const activeHVR=()=>current;
export const clearHVR=()=>{current?.dispose();current=null;};
const pad=n=>String(n).padStart(2,'0');
const decode=async bytes=>typeof globalThis.__pzInflate==='function'?globalThis.__pzInflate(bytes):new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
const seedOf=s=>{let n=2166136261;for(const c of s)n=Math.imul(n^c.charCodeAt(0),16777619);return n>>>0;};
const browserBytes=(n,k)=>{if(typeof globalThis.__pzReadAsset==='function')return globalThis.__pzReadAsset('hvr-'+pad(n)+'-'+k);const el=document.getElementById('hvr-'+pad(n)+'-'+k);if(!el)throw Error('Missing offline '+n+'/'+k);const encoded=el.textContent.trim();if(typeof Uint8Array.fromBase64==='function')return Uint8Array.fromBase64(encoded);const raw=atob(encoded),out=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)out[i]=raw.charCodeAt(i);return out;};
// Resolve the compressed candidate before fetching the original PNG. Custom
// offline/test factories still receive original bytes via the same contract.
export async function resolveHVRTexture(id,readOriginal,decodeOriginal,compressed=null){
 if(id&&typeof compressed==='function'){try{const t=await compressed(id);if(t)return t;}catch(e){console.warn('KTX2 fallback',id,e);}}
 return decodeOriginal(await readOriginal());
}
async function texture(T,b,id){let image=await createImageBitmap(new Blob([b],{type:'image/png'}),{imageOrientation:'flipY'});let tex=new T.Texture(image);tex.flipY=false;tex.needsUpdate=true;return tex;}
// Some source LODs share a full-scene vertex buffer with a part-specific index.
// Never recompute bounds over unused vertices: doing so rejects otherwise valid placements.
const indexedBounds=new WeakMap();
function referencedBounds(T,g){let b=indexedBounds.get(g);if(b)return b;const p=g.attributes.position,ix=g.index;b=new T.Box3();const v=new T.Vector3();if(p){if(ix){for(let i=0;i<ix.count;i++)b.expandByPoint(v.fromBufferAttribute(p,ix.getX(i)));}else{for(let i=0;i<p.count;i++)b.expandByPoint(v.fromBufferAttribute(p,i));}}indexedBounds.set(g,b);return b;}
export function visibleBounds(T,o){o.updateWorldMatrix(true,true);const b=new T.Box3();o.traverseVisible(m=>{if(!m.isMesh)return;const q=referencedBounds(T,m.geometry);if(q&&!q.isEmpty())b.union(q.clone().applyMatrix4(m.matrixWorld));});return b;}
// Cache only authored immutable templates, scoped to one HVR library lifetime.
export function createStaticFitCache(){return {bounds:new WeakMap(),stats:{hits:0,misses:0,rejectedWithoutClone:0}};}
// Uses the visible candidate geometry only, leaving all host collision, actions and persistent IDs authoritative.
export function fitVisual(T,template,size,center,{yaw=0,scalePolicy='uniform',minScale=.48,axisTolerance=.25,align='bottom',staticCache=null}={}){
 if(!template||size.some(x=>!Number.isFinite(x)||x<=0)||center.some(x=>!Number.isFinite(x)))return null;
 let root=null;
 const cloneRoot=()=>{const r=new T.Group(),v=template.clone(true);r.add(v);v.rotation.y=yaw;return r;};
 let row=staticCache?.bounds.get(template),cached=row?.get(yaw),b;
 if(cached){staticCache.stats.hits++;b=cached.clone();}
 else{root=cloneRoot();b=visibleBounds(T,root);if(staticCache){staticCache.stats.misses++;if(!row){row=new Map();staticCache.bounds.set(template,row);}row.set(yaw,b.clone());}}
 const reject=()=>{if(!root&&staticCache)staticCache.stats.rejectedWithoutClone++;return null;};
 const d=b.getSize(new T.Vector3());if(b.isEmpty()||d.toArray().some(x=>!Number.isFinite(x)||x<1e-6))return reject();
 const ratios=size.map((x,i)=>x/d.getComponent(i));let s=Math.min(...ratios,1.18);if(s<minScale)return reject();
 if(!root)root=cloneRoot();
 if(scalePolicy==='bounded-axis'&&Math.max(...ratios)/Math.min(...ratios)<=1+axisTolerance&&Math.max(...ratios)<=1.22)root.scale.fromArray(ratios.map(r=>r*.997));else root.scale.setScalar(s*.997);
 // Positive axis scaling and translation commute with the union of mesh AABBs.
 b.min.multiply(root.scale);b.max.multiply(root.scale);const mid=b.getCenter(new T.Vector3());root.position.set(center[0]-mid.x,align==='center'?center[1]-mid.y:center[1]-size[1]/2-b.min.y,center[2]-mid.z);b.translate(root.position);const low=center.map((x,i)=>x-size[i]/2),high=center.map((x,i)=>x+size[i]/2);
 if(b.min.toArray().some((x,i)=>x<low[i]-.0001)||b.max.toArray().some((x,i)=>x>high[i]+.0001))return null;
 root.userData.hvrVisual=true;root.userData.hvrBounds=[b.min.toArray(),b.max.toArray()];root.userData.hvrScale=root.scale.toArray();return root;
}
export async function prepareHVR(T,{bytes=browserBytes,onProgress=()=>{},enabled={},textureFactory=texture,releaseEmbedded=false,deferFamilies=[]}={}){
 const staticCache=createStaticFitCache(),libs=new Map(),templates=new Map(),originals=[],placements=[],failures=[],familyRows=[],runtimeGroup=new T.Group();runtimeGroup.name='VIS_HVR16_REGISTRY';
 const stage=n=>n<=2?'furniture':n<=5?'kitchenBath':n===6||n===7||n===9?'retail':n<=11?'equipment':'street';
 const allowed=n=>enabled[stage(n)]!==false;
 // Web only: overlap the next required family download with current decode.
 // Bound retained compressed buffers to two families; keep original decode/placement order.
 const network=bytes===browserBytes&&typeof globalThis.__pzReadAsset==='function',queued=new Map(),ids=Object.keys(factories).map(Number),deferred=new Set(network?deferFamilies.filter(n=>n===14):[]),pendingFamilies=new Map();let closed=false;
 const setRow=row=>{const i=familyRows.findIndex(x=>x.family===row.family);if(i<0)familyRows.push(row);else familyRows[i]=row;};
 function prefetch(n){if(!network||n===10||!allowed(n)||queued.has(n))return;const keys=(n===8?['mesh','atlas','pbr']:[6,7].includes(n)?['mesh','atlas']:['mesh']).filter(k=>!(k==='atlas'&&textureFactory===texture&&typeof globalThis.__pzCompressedTexture==='function')&&!(k==='mesh'&&globalThis.__pzEmbeddedKTX2?.has('hvr-'+pad(n)+'-mesh')));const pending=Promise.all(keys.map(k=>Promise.resolve().then(()=>bytes(n,k)))).then(values=>Object.fromEntries(keys.map((k,i)=>[k,values[i]])));pending.catch(()=>{});queued.set(n,pending);}
 async function loadFamily(n){const mod=factories[n],meta=catalog[n];if(closed||!mod||!allowed(n))return null;if(libs.has(n))return libs.get(n);if(pendingFamilies.has(n))return pendingFamilies.get(n);const job=(async()=>{try{
  const batch=queued.get(n),fetched=batch?await batch:null;queued.delete(n);let a,lib;const data=k=>fetched&&Object.hasOwn(fetched,k)?fetched[k]:bytes(n,k),readAtlas=()=>{const id='hvr-'+pad(n)+'-atlas';return resolveHVRTexture(id,()=>data('atlas'),b=>textureFactory(T,b,id),textureFactory===texture?globalThis.__pzCompressedTexture:null);};if(n===10)lib=mod[meta.factory](T);
  else if(n===7||n===8){const b=await mod[meta.preload](await data('mesh'));const tx=await readAtlas();lib=mod[meta.factory](T,b,meta.catalog,tx,...(n===8?[await textureFactory(T,await data('pbr'))]:[]));}
  else {const decoder=typeof globalThis.__pzMeshoptDecode==='function'?{...MeshoptDecoder,decodeGltfBufferAsync:(...args)=>globalThis.__pzMeshoptDecode(MeshoptDecoder,...args)}:MeshoptDecoder;const id='hvr-'+pad(n)+'-mesh',variant=network?globalThis.__pzEmbeddedKTX2:null;const preload=async(b,Loader)=>{if([1,2,3,9,11,13,14,15].includes(n))b=await decode(b);return mod[meta.preload]({GLTFLoader:Loader,MeshoptDecoder:decoder,bytes:b});};if(variant?.has(id)){try{const raw=await variant.read(id),Loader=class extends GLTFLoader{constructor(...args){super(...args);this.setKTX2Loader(variant.loader);}};a=await preload(raw,Loader);variant.success(id);}catch(e){variant.failure(id);console.warn('Embedded KTX2 retained original',id,e);}}if(!a)a=await preload(await data('mesh'),GLTFLoader);let args=[T,a];if([1,2,3].includes(n))args.push(meta.partData);if(n===4)args.push(meta.partition);if(n===6)args.push(meta.catalog,await readAtlas());if(n===9)args.push(meta.catalog);if(n===13)args.push(mod.PARTS);lib=mod[meta.factory](...args);}
  if(closed){lib.dispose?.();return null;}libs.set(n,lib);let keys=Object.keys(meta.partData??meta.catalog??lib.catalog??{});if(n===13)keys=mod.PARTS.map(x=>x.name);if([4,10,11,14,15].includes(n))keys=[({4:'washer',10:'flashlight',11:'backpack',14:'dumpster',15:'wreck'})[n]];setRow({family:n,status:'LOADED',keys});if(releaseEmbedded&&bytes===browserBytes)for(const k of ['mesh','atlas','pbr'])document.getElementById('hvr-'+pad(n)+'-'+k)?.remove();
 return lib;}catch(e){failures.push({family:n,error:String(e?.stack??e)});setRow({family:n,status:'LOAD_FAILED'});return null;}finally{queued.delete(n);}})();pendingFamilies.set(n,job);try{return await job;}finally{pendingFamilies.delete(n);}}
 for(const n of ids){if(!allowed(n)){setRow({family:n,status:'ROLLBACK_DISABLED'});continue;}if(deferred.has(n)){setRow({family:n,status:'DEFERRED',keys:['dumpster']});continue;}onProgress(n);prefetch(n);const next=ids.find(i=>i>n&&i!==10&&allowed(i)&&!deferred.has(i));if(next!==undefined)prefetch(next);await loadFamily(n);}
 function template(n,key,lod=1){const cacheKey=n+':'+key+':'+lod;if(templates.has(cacheKey))return templates.get(cacheKey);const lib=libs.get(n);if(!lib)return null;try{
  let config={instanceId:'hvr-template:'+cacheKey,part:key,kind:key,lod,condition:n===7?'intact':n===2?'lived-in':n===10?100:'clean',wear:'clean',fit:'host',functional:false};if(n===9)config.condition='clean';
  const instance=lib.createAsset(config,seedOf(cacheKey),{});if(n!==14&&n!==15)instance.setLOD?.(lod);const root=new T.Group();instance.group.updateWorldMatrix(true,true);
  instance.group.traverseVisible(o=>{if(!o.isMesh)return;const exact=referencedBounds(T,o.geometry);if(!exact.isEmpty()){o.geometry.boundingBox=exact.clone();o.geometry.boundingSphere=exact.getBoundingSphere(new T.Sphere());}const c=new T.Mesh(o.geometry,o.material);c.name='HVR_VIS_'+o.name;c.matrix.copy(o.matrixWorld);c.matrixAutoUpdate=false;c.castShadow=true;c.receiveShadow=true;root.add(c);});if(!root.children.length)throw Error('No visible meshes');originals.push(instance);templates.set(cacheKey,root);return root;
 }catch(e){failures.push({family:n,key,error:String(e?.stack??e)});templates.set(cacheKey,null);return null;}}
 function record(root,n,key,id,options){if(root){root.name='VIS_HVR_'+id;root.userData.hvrFamily=n;root.userData.hvrPart=key;root.userData.hvrId=id;placements.push({id,family:n,part:key,bounds:root.userData.hvrBounds,scale:root.userData.hvrScale,mode:options.mode??'host-slot-visual'});}return root;}
 function fit(n,key,id,size,center,options={}){return record(fitVisual(T,template(n,key,options.lod??1),size,center,{...options,staticCache}),n,key,id,options);}
 function best(n,key,id,size,center,options={}){let source=template(n,key,options.lod??1);if(!source)return null;let candidates=(options.yaws??[0,Math.PI/2]).map(yaw=>({yaw,object:fitVisual(T,source,size,center,{...options,yaw,staticCache})})).filter(x=>x.object);if(!candidates.length)return null;candidates.sort((a,b)=>Math.min(...b.object.scale.toArray())-Math.min(...a.object.scale.toArray()));return record(candidates[0].object,n,key,id,options);}
 const api={group:runtimeGroup,libs,familyRows,placements,failures,fitStats:()=>({...staticCache.stats}),template,fit,best,allowed,enabled,loadFamily,isDeferred:n=>deferred.has(n)&&!libs.has(n),manifest(){return {families:familyRows,placements,failures};},dispose(){if(closed)return;closed=true;for(const x of originals.reverse())try{x.dispose?.();}catch(e){console.warn('HVR dispose',e);}for(const [n,lib] of libs)try{lib.dispose?.();}catch(e){console.warn('HVR library dispose',n,e);}templates.clear();libs.clear();runtimeGroup.clear();}};current=api;return api;
}
// Existing visual IDs and sockets remain unchanged; only a visual subtree is replaced.
export function replaceItemVisual(T,a,lod,g){const h=activeHVR();if(!h)return null;const map={notebook:[8,'notebook'],fuel:[8,'jerrycan'],flashlight:[10,'flashlight'],backpack:[11,'backpack'],snack:[7,'cookies'],firstaid:[8,'firstaidkit'],bandage:[8,'bandage'],can:[8,'can_beans'],apple:[6,'apple-red-01']};const entry=map[a.key];if(!entry)return null;let b=visibleBounds(T,g),size=b.getSize(new T.Vector3()).toArray(),ctr=b.getCenter(new T.Vector3()).toArray();if(size.some(v=>v<1e-5))return null;
 const n=entry[0],key=entry[1],lv=lod==='near'?0:lod==='medium'?1:2;const o=h.best(n,key,'item:'+a.key+':'+lod,size,ctr,{lod:lv,minScale:.35,scalePolicy:'bounded-axis',axisTolerance:.35,align:'center',mode:'authoritative-item-visual',yaws:a.key==='flashlight'||a.key==='backpack'?[0]:[0,Math.PI/2]});if(!o)return null;g.visible=false;return o;}

// Read actual attached nodes, never the template fit log (which includes inventory cache entries).
export function collectWorldPlacements(T,roots){const found=new Map(),seen=new Set();for(const root of roots){root.updateWorldMatrix(true,true);root.traverse(o=>{if(seen.has(o))return;seen.add(o);if(!o.userData.hvrVisual||!o.userData.hvrId||o.userData.hvrItemKey)return;const id=o.userData.hvrId;if(found.has(id))throw Error('Duplicate world placement '+id);const b=visibleBounds(T,o);if(b.isEmpty()||!b.min.toArray().concat(b.max.toArray()).every(Number.isFinite))return;found.set(id,{id,family:o.userData.hvrFamily,part:o.userData.hvrPart,object:o,bounds:b,center:b.getCenter(new T.Vector3()),size:b.getSize(new T.Vector3())});});}return [...found.values()].sort((a,b)=>a.family-b.family||a.id.localeCompare(b.id));}
export function chooseAssetView(T,row,{floors,walk,visibility=()=>1}){const {center:c,size:s}=row;let best=null;const near=Math.max(.65,Math.min(3.7,Math.hypot(s.x,s.z)*.75+.6));for(const floor of floors){if(!Number.isFinite(floor))continue;for(const radius of [near,near+.45,near+.95,near+1.6])for(let i=0;i<16;i++){const a=i*Math.PI/8,x=c.x+Math.cos(a)*radius,z=c.z+Math.sin(a)*radius;const feet=walk([x,floor,z]);if(!feet||Math.abs(feet[1]-floor)>.25)continue;const eye=new T.Vector3(feet[0],feet[1]+1.65,feet[2]),dir=c.clone().sub(eye),len=dir.length();if(len<.35)continue;const scoreVis=visibility(eye,c,row);if(!Number.isFinite(scoreVis))continue;const score=scoreVis*8-len*.45-Math.abs(eye.y-c.y)*.18;if(!best||score>best.score)best={eye,target:c.clone(),feet,score,visibility:scoreVis,mode:'walk-clear camera'};}}
 if(best)return best;const d=Math.max(.65,s.length()*.85);return {eye:c.clone().add(new T.Vector3(d*.78,d*.48,d*.72)),target:c.clone(),feet:null,visibility:0,mode:'camera-only fallback'};}

// Static, opaque visual projections only. Keep canonical objects/IDs available to the
// locator and collision systems. Partition by existing visibility parent and 4 m cell,
// so cutaways remain exact and batches don't span an entire building.
export function batchHVRWorld(T,rows,{cellSize=4,minCount=2,includeLOD=false,includeA11=false}={}){
 const groups=new Map(),batches=[],originals=[],dynamic=[],tmp=new T.Matrix4(),inv=new T.Matrix4(),pos=new T.Vector3();
 const stats={sourceMeshes:0,batchMeshes:0,savedSubmissions:0,instances:0,dynamicBatches:0,dynamicCandidates:0,dynamicActive:0,dynamicSaved:0,dynamicUploads:0,dynamicFallbacks:0,a11Batches:0,a11Candidates:0};let disposed=false;
 for(const row of rows){const root=row.object,parent=root.parent;
  const a11=includeA11&&row.id.startsWith('A11:'),lod=!!root.userData.hvrDistanceLOD,tracked=lod||a11;
  if(!parent||(!/^A(?:09|10|15|16):/.test(row.id)&&!a11)||!root.visible||lod&&!includeLOD)continue;
  if(a11){let unsafe=false;for(let p=root;p;p=p.parent)if(p.userData.action||p.isSkinnedMesh||p.isLOD){unsafe=true;break;}if(unsafe)continue;}
  parent.updateWorldMatrix(true,false);root.updateWorldMatrix(false,true);inv.copy(parent.matrixWorld).invert();
  root[tracked?'traverse':'traverseVisible'](o=>{if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||Array.isArray(o.material)||!o.material||o.material.transparent||o.material.transmission>0||o.material.alphaHash||o.renderOrder!==0||o.layers.mask!==1||o.geometry.morphAttributes.position?.length||o.userData.action||o.customDepthMaterial||o.customDistanceMaterial)return;
   // The source templates are flattened to static meshes, never moving pivots.
   if(o.matrixAutoUpdate!==false)return;
   const m=tmp.multiplyMatrices(inv,o.matrixWorld).clone();if(m.determinant()<=0)return;
   // InstancedMesh normal correction assumes orthogonal basis (no shear).
   const e=m.elements,ax=new T.Vector3(e[0],e[1],e[2]),ay=new T.Vector3(e[4],e[5],e[6]),az=new T.Vector3(e[8],e[9],e[10]);ax.normalize();ay.normalize();az.normalize();if(Math.max(Math.abs(ax.dot(ay)),Math.abs(ax.dot(az)),Math.abs(ay.dot(az)))>1e-5)return;
   pos.setFromMatrixPosition(m);const key=[parent.uuid,Math.floor(pos.x/cellSize),Math.floor(pos.y/cellSize),Math.floor(pos.z/cellSize),o.geometry.uuid,o.material.uuid,o.castShadow,o.receiveShadow,a11?'a11':lod?'lod':'static'].join('|');
   if(!groups.has(key))groups.set(key,{parent,list:[],lod:tracked,a11});groups.get(key).list.push({mesh:o,matrix:m,root});
  });
 }
 for(const {parent,list,lod,a11} of groups.values()){if(list.length<minCount||lod&&new Set(list.map(x=>x.root)).size<minCount)continue;const first=list[0].mesh,b=new T.InstancedMesh(first.geometry,first.material,list.length);b.name='VIS_HVR_BATCH_'+batches.length;b.castShadow=first.castShadow;b.receiveShadow=first.receiveShadow;b.matrixAutoUpdate=false;b.userData.hvrBatch=true;b.raycast=()=>{};
  // Keep exact per-instance transform and static source metadata. Source layer 31
  // is not rendered by the host's layer-0 camera or shadow pass.
  list.forEach(({mesh,matrix,root},i)=>{b.setMatrixAt(i,matrix);originals.push({mesh,mask:mesh.layers.mask,root,batch:b});mesh.layers.set(31);});
  b.instanceMatrix.setUsage(lod?T.DynamicDrawUsage:T.StaticDrawUsage);b.instanceMatrix.needsUpdate=true;b.computeBoundingBox();b.computeBoundingSphere();parent.add(b);batches.push(b);
  if(lod){b.userData.pzDynamicInstanceSet=true;const candidates=list.map(x=>{const chain=[];for(let o=x.mesh;o&&o!==parent;o=o.parent)chain.push(o);return {...x,chain,local:chain.map(o=>o.matrix.clone()),mask:1,geometry:x.mesh.geometry,material:x.mesh.material};});dynamic.push({b,parent,candidates,previous:[],scratch:[],disabled:false});stats.dynamicBatches++;stats.dynamicCandidates+=list.length;if(a11){stats.a11Batches++;stats.a11Candidates+=list.length;}}else{stats.sourceMeshes+=list.length;stats.batchMeshes++;stats.instances+=list.length;}
 }
 stats.savedSubmissions=stats.sourceMeshes-stats.batchMeshes;
 // Keep union bounds from all candidates. Only active membership changes
 // write instance matrices; unchanged frames do not trigger GPU uploads.
 function updateDynamic(){if(disposed)return false;let changed=false;stats.dynamicActive=stats.dynamicSaved=0;
  for(const e of dynamic){if(e.disabled)continue;const active=e.scratch;active.length=0;let invalid=false;
   for(let i=0;i<e.candidates.length;i++){const c=e.candidates[i];
    if(c.mesh.geometry!==c.geometry||c.mesh.material!==c.material||c.chain.at(-1).parent!==e.parent||c.chain.some((o,j)=>{if(o.matrixAutoUpdate)o.updateMatrix();return !o.matrix.equals(c.local[j])||j+1<c.chain.length&&o.parent!==c.chain[j+1];})){invalid=true;break;}
    if(c.chain.every(o=>o.visible))active.push(i);
   }
   if(invalid){e.disabled=true;e.b.visible=false;e.b.count=0;for(const c of e.candidates)c.mesh.layers.mask=c.mask;stats.dynamicFallbacks++;changed=true;continue;}
   if(active.length!==e.previous.length||active.some((x,i)=>x!==e.previous[i])){for(let j=0;j<active.length;j++)e.b.setMatrixAt(j,e.candidates[active[j]].matrix);e.b.count=active.length;e.b.visible=active.length>0;e.b.instanceMatrix.needsUpdate=true;e.scratch=e.previous;e.previous=active;stats.dynamicUploads++;changed=true;}else if(!active.length){e.b.count=0;e.b.visible=false;}
   if(active.length){stats.dynamicActive++;stats.dynamicSaved+=active.length-1;}
  }return changed;
 }
 updateDynamic();
 return {stats,batches,originals,updateDynamic,dispose(){if(disposed)return;disposed=true;for(const x of originals)x.mesh.layers.mask=x.mask;for(const b of batches){b.removeFromParent();b.dispose();}batches.length=0;originals.length=0;}};
}

// Use authored lower-detail meshes only when their real triangle count decreases and
// their envelope is compatible. No generated low-quality proxy or gameplay-state change.
export function createHVRDistanceLOD(T,h,rows,{enterPixels=95,exitPixels=135,minDistance=12,intervalMs=150,allowA11=false,a11Enabled=false}={}){
 const entries=[],v=new T.Vector3();let next=-Infinity,disposed=false;const tri=o=>{let n=0;o.traverseVisible(m=>{if(m.isMesh)n+=(m.geometry.index?.count??m.geometry.attributes.position.count)/3;});return n;};
 const stats={eligible:0,rejected:0,baseTriangles:0,farTriangles:0,farActive:0,nearActive:0,nearEligible:0,savedTriangles:0,a11Eligible:0,a11FarActive:0,a11SavedTriangles:0};
 for(const row of rows){const a11=row.id.startsWith('A11:');if(![1,2,3,13].includes(row.family)||(!/^A(?:09|10|12|23):/.test(row.id)&&!(allowA11&&a11)))continue;
  const root=row.object,base=root.children[0];if(!base)continue;
  const source=h.template(row.family,row.part,2);if(!source)continue;
  const low=source.clone(true);low.rotation.copy(base.rotation);low.position.copy(base.position);low.scale.copy(base.scale);
  // Evaluate in placement-local space. World pose and host collider stay unchanged.
  const b=visibleBounds(T,low); // baseline is parented; evaluate detached clone below
  const original=base.clone(true);const nearBounds=visibleBounds(T,original),farBounds=b;
  const dims=nearBounds.getSize(new T.Vector3()),nearTri=tri(base),farTri=tri(low);const tolerance=Math.max(.012,dims.length()*.035);
  if(nearBounds.isEmpty()||farBounds.isEmpty()||farTri>=nearTri*.80||nearBounds.min.distanceTo(farBounds.min)>tolerance||nearBounds.max.distanceTo(farBounds.max)>tolerance){stats.rejected++;continue;}
  low.name='VIS_HVR_FAR_'+row.id;low.visible=false;root.add(low);root.userData.hvrDistanceLOD=true;
  let high=null,highTri=0;const hi=h.template(row.family,row.part,0);
  if(hi){const q=hi.clone(true);q.rotation.copy(base.rotation);q.position.copy(base.position);q.scale.copy(base.scale);const hb=visibleBounds(T,q);highTri=tri(q);if(!hb.isEmpty()&&highTri>nearTri*1.15&&hb.min.distanceTo(nearBounds.min)<=tolerance&&hb.max.distanceTo(nearBounds.max)<=tolerance){high=q;high.visible=false;root.add(high);stats.nearEligible++;}}
  entries.push({row,root,base,low,high,highTri,nearTri,farTri,a11,far:false,near:false,radius:row.size.length()/2});stats.eligible++;if(a11)stats.a11Eligible++;stats.baseTriangles+=nearTri;stats.farTriangles+=farTri;
 }
 function update(camera,viewportHeight,now=0,force=false,quality='medium'){if(disposed||!force&&now<next)return false;next=now+intervalMs;let changed=false,farActive=0,nearActive=0,saved=0,a11Far=0,a11Saved=0;const height=Math.max(1,viewportHeight),fov=(camera.fov??62)*Math.PI/180,scale=height/(2*Math.tan(fov/2));
  for(const e of entries){const distance=Math.max(.01,v.copy(camera.position).distanceTo(e.row.center)-e.radius),pixels=2*e.radius*scale/distance;const enabled=!e.a11||a11Enabled;const far=enabled&&distance>minDistance&&(e.far?pixels<exitPixels:pixels<enterPixels);const near=enabled&&!!e.high&&!far&&['high','ultra'].includes(quality)&&distance<7&&(e.near?pixels>190:pixels>260);if(e.far!==far||e.near!==near){e.far=far;e.near=near;e.low.visible=far;e.base.visible=!far&&!near;if(e.high)e.high.visible=near;changed=true;}if(far){farActive++;saved+=e.nearTri-e.farTri;if(e.a11){a11Far++;a11Saved+=e.nearTri-e.farTri;}}if(near)nearActive++;}
  stats.farActive=farActive;stats.nearActive=nearActive;stats.savedTriangles=saved;stats.a11FarActive=a11Far;stats.a11SavedTriangles=a11Saved;return changed;
 }
 return {stats,entries,update,setA11Enabled(value){a11Enabled=!!value;next=-Infinity;},dispose(){if(disposed)return;disposed=true;for(const e of entries){e.base.visible=true;e.low.removeFromParent();e.high?.removeFromParent();delete e.root.userData.hvrDistanceLOD;}entries.length=0;stats.farActive=stats.savedTriangles=0;}};
}

// Freeze only local transforms on fixed HVR world projections. Parent/world transforms
// remain live, so cutaways and host placement transforms still propagate.
export function freezeHVRLocalTransforms(rows){let count=0;for(const row of rows){row.object.traverse(o=>{if(o.matrixAutoUpdate){o.updateMatrix();o.matrixAutoUpdate=false;count++;}});}return count;}

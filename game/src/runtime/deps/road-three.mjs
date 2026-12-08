import 'pz/junction-core.js';import 'pz/sidewalk-core.js';import 'pz/access-layout.js';import 'pz/parking-layout.js';import 'pz/deps/terrain-core.js';import 'pz/deps/road-core.js';
const A=globalThis.HZ100A01,R=globalThis.HZ100A03;
// Immutable road pixel source; no material, GPU resource or gameplay state is cached.
const roadDeps=['pz/junction-core.js','pz/sidewalk-core.js','pz/access-layout.js','pz/parking-layout.js','pz/deps/terrain-core.js','pz/deps/road-core.js'];
const roadArrays=v=>[v.raw.base,v.raw.normal,v.raw.rough,v.atlas.data];
const checksum=a=>{let h=2166136261;const words=new Uint32Array(a.buffer,a.byteOffset,a.byteLength/4);for(let i=0;i<words.length;i++)h=Math.imul(h^words[i],16777619);return h>>>0;};
const roadVersion=()=>typeof import.meta.resolve==='function'?JSON.stringify(roadDeps.map(k=>import.meta.resolve(k))):null;
export function packRoadSource(value,seed,version){return {value,seed,version,checks:roadArrays(value).map(checksum)};}
export function acceptRoadSource(row,seed,version,textureSize,maskSize){
 if(!row||!version||row.seed!==seed||row.version!==version||row.value?.raw?.size!==textureSize||row.value?.atlas?.size!==maskSize)return null;
 const v=row.value,arrays=roadArrays(v),sizes=[textureSize,textureSize,textureSize,maskSize];if(!Array.isArray(row.checks)||row.checks.length!==4||sizes.some(n=>!Number.isInteger(n)||n<=0)||3*textureSize**2*4+maskSize**2*4>32*1024*1024)return null;
 if(arrays.some((a,i)=>!(a instanceof Uint8Array)||a.byteLength!==sizes[i]**2*4||a.byteOffset%4!==0||checksum(a)!==row.checks[i]))return null;
 return v;
}
let readyRoad=null,roadDB=null,roadWrite=null,roadStatus={state:'disabled',hits:0,misses:0,bytes:0};
export const roadCacheStats=()=>({...roadStatus});
export async function prepareRoadSource({enabled=true,workerEnabled=true,seed=840103,textureSize=1024,maskSize=2048,timeoutMs=2500}={}){
 if(!enabled)return false;const version=roadVersion();if(!version)return false;
 const started=performance.now();roadStatus.state='reading';let timer,abandoned=false;
 const read=new Promise(resolve=>{if(typeof indexedDB==='undefined'){resolve(null);return;}try{const q=indexedDB.open('pz-road-source-v1',1);q.onupgradeneeded=()=>q.result.createObjectStore('road');q.onblocked=q.onerror=()=>{abandoned=true;resolve(null);};q.onsuccess=()=>{const db=q.result;if(abandoned){db.close();return;}try{const r=db.transaction('road','readonly').objectStore('road').get('current');r.onsuccess=()=>{if(abandoned){db.close();return;}resolve({db,row:r.result});};r.onerror=()=>{db.close();resolve(null);};}catch{db.close();resolve(null);}};}catch{resolve(null);}});
 const stored=await Promise.race([read,new Promise(resolve=>{timer=setTimeout(()=>{abandoned=true;resolve(null);},timeoutMs);})]);clearTimeout(timer);roadStatus.readMs=performance.now()-started;roadDB=stored?.db??null;
 const cached=acceptRoadSource(stored?.row,seed,version,textureSize,maskSize);
 if(cached){readyRoad={seed,value:cached};roadStatus.hits++;roadStatus.state='hit';roadStatus.bytes=roadArrays(cached).reduce((n,a)=>n+a.byteLength,0);return true;}
 roadStatus.misses++;roadStatus.state='miss';
 if(!workerEnabled||typeof Worker!=='function'||!globalThis.__pzAssetWorker)return false;
 let w,deadline;const at=performance.now();
 try{const value=await new Promise((resolve,reject)=>{w=new Worker(new URL(globalThis.__pzAssetWorker,document.baseURI),{type:'module'});w.onmessage=({data:m})=>{if(m.id===1)m.error?reject(Error(m.error)):resolve(m.result);};w.onerror=()=>reject(Error('Road worker failed'));w.onmessageerror=()=>reject(Error('Road transfer failed'));deadline=setTimeout(()=>reject(Error('Road worker deadline')),12000);w.postMessage({id:1,kind:'road-source',modules:roadDeps.map(k=>import.meta.resolve(k)),seed,textureSize,maskSize});});
 const row=packRoadSource(value,seed,version);if(!acceptRoadSource(row,seed,version,textureSize,maskSize))throw Error('Road source invalid');readyRoad={seed,value};if(roadDB)roadWrite=row;roadStatus.worker='complete';roadStatus.bytes=roadArrays(value).reduce((n,a)=>n+a.byteLength,0);return true;
 }catch(e){roadStatus.worker='fallback';roadStatus.workerError=String(e);return false;}finally{clearTimeout(deadline);w?.terminate();roadStatus.workerMs=performance.now()-at;}
}
function takeRoadSource(seed,textureSize,maskSize){
 const p=readyRoad;readyRoad=null;
 if(p?.seed===seed&&p.value.raw.size===textureSize&&p.value.atlas.size===maskSize)return p.value;
 const value={raw:R.maps(seed,textureSize),atlas:R.atlas(seed,maskSize)};
 if(roadDB&&roadArrays(value).reduce((n,a)=>n+a.byteLength,0)<=32*1024*1024)roadWrite=packRoadSource(value,seed,roadVersion());
 return value;
}
export async function flushRoadCache(){
 const db=roadDB,row=roadWrite;roadDB=null;roadWrite=null;readyRoad=null;if(!db){roadStatus.state='fallback';return false;}
 if(!row){db.close();roadStatus.state='clean';return true;}
 roadStatus.state='writing';let ok=false;try{ok=await new Promise(resolve=>{const t=db.transaction('road','readwrite');t.oncomplete=()=>resolve(true);t.onerror=t.onabort=()=>resolve(false);t.objectStore('road').put(row,'current');});}catch{}
 db.close();roadStatus.state=ok?'saved':'write-failed';return ok;
}

// A03 owns the asphalt material ONLY; A01 owns every triangle and collider.
export function createAsset(config={},seed=840103,services={}){const THREE=services.THREE??config.THREE,terrain=services.terrain??config.terrain;if(!THREE||!terrain?.group)throw Error('A03 requires shared THREE and migrated A01 terrain instance');if(terrain.gradeRevision!=='A01.6-A08')throw Error('A03 requires corrected A01 grade revision; do not mount on original A01');let group=new THREE.Group();group.name='VIS_HZ100_A03_MATERIAL_BINDING';let {raw,atlas}=takeRoadSource(seed,config.textureSize??1024,config.maskSize??4096),owned=[];function tex(data,size,srgb=false,repeat=false){let t=new THREE.DataTexture(data,size,size,THREE.RGBAFormat);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=repeat?THREE.RepeatWrapping:THREE.ClampToEdgeWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;if(repeat)t.repeat.set(2,2);t.needsUpdate=true;owned.push(t);return t;}
let mask=tex(atlas.data,atlas.size),wet={value:0},age={value:0};let mat=new THREE.MeshPhysicalMaterial({name:'MAT_HZ100_ASPHALT_CANON',map:tex(raw.base,raw.size,true,true),normalMap:tex(raw.normal,raw.size,false,true),roughnessMap:tex(raw.rough,raw.size,false,true),roughness:1,metalness:0,vertexColors:true,normalScale:new THREE.Vector2(.45,.45),clearcoat:.001,clearcoatRoughness:.24});mat.onBeforeCompile=s=>{s.uniforms.roadMask={value:mask};s.uniforms.roadWet=wet;s.uniforms.roadAge=age;s.vertexShader='varying vec2 vRoadCoord;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvRoadCoord=vec2(position.x,-position.z)/100.0;');s.fragmentShader='varying vec2 vRoadCoord; uniform sampler2D roadMask; uniform float roadWet; uniform float roadAge;\n'+s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>\nvec4 rm=texture2D(roadMask,vRoadCoord);\nfloat fading=clamp(roadAge*0.12,0.0,0.45);\ndiffuseColor.rgb*=mix(1.0,0.74,rm.g); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.095,0.081,0.062),rm.b*0.42); diffuseColor.rgb*=1.0-roadWet*0.28; diffuseColor.rgb=mix(diffuseColor.rgb,vec3(0.73,0.72,0.66),rm.r*(1.0-fading)*0.90);`).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,0.56,roadWet);roughnessFactor=mix(roughnessFactor,0.19,roadWet*rm.a);roughnessFactor=mix(roughnessFactor,0.68,rm.r);`);};mat.customProgramCacheKey=()=> 'HZ100A03_A04_v2';
let bindings=[];terrain.group.traverse(o=>{if(o.isMesh&&Array.isArray(o.material)&&o.geometry.groups.some(g=>g.materialIndex===1)){const before=o.material,after=before.slice();after[1]=mat;o.material=after;bindings.push({o,before,after});}});if(!bindings.length){mat.dispose();owned.forEach(t=>t.dispose());throw Error('No A01 asphalt material groups found');}const state={seed,wetness:0,age:0};let disposed=false;return {group,colliderDescriptors:[],sockets:R.sockets(),state,lods:[{level:0,description:'Shared material, mipmapped 2 m texture and global mask; no geometry LOD seams'}],update(){},applyDamage(){return {status:'DEFERRED',reason:'Structural road damage owned by world terrain service'}},setWeather(w){state.wetness=R.clamp(Number(w?.wetness??w)||0);wet.value=state.wetness;mat.clearcoat=.001+state.wetness*.5;},setAge(y){state.age=Math.max(0,Number(y)||0);age.value=state.age;},serialize(){return {...state}},dispose(){if(disposed)return;disposed=true;for(let b of bindings)if(b.o.material===b.after)b.o.material=b.before;mat.dispose();owned.forEach(t=>t.dispose());group.removeFromParent();}};}

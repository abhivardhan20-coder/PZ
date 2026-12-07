import {createRenderTile} from 'pz/opt-terrain.mjs';
import 'pz/junction-core.js';import 'pz/sidewalk-core.js';import 'pz/access-layout.js';import 'pz/parking-layout.js';import 'pz/deps/terrain-core.js';
const A=globalThis.HZ100A01;
export const sampleGround=A.sample;
export const buildTerrain=A.build;
export const validateTerrain=A.validate;
// Only immutable authored terrain source buffers are persisted. No renderer,
// physics objects, user state or mutable world state enter this database.
const terrainFields=['positions','normals','uv','colors','indices'],terrainLimit=24*1024*1024;
function terrainChecksum(a){let h=2166136261;for(let i=0;i<a.length;i++)h=Math.imul(h^a[i],16777619);return h>>>0;}
const wordView=a=>new Uint32Array(a.buffer,a.byteOffset,a.length);
const terrainVersion=()=>typeof import.meta.resolve==='function'?JSON.stringify(['pz/junction-core.js','pz/sidewalk-core.js','pz/access-layout.js','pz/parking-layout.js','pz/deps/terrain-core.js','pz/deps/terrain-three.mjs'].map(id=>import.meta.resolve(id))):null;
export function packTerrainCache(tiles,seed,version){
 return {seed,version,tiles,checks:tiles.map(t=>terrainFields.map(k=>terrainChecksum(wordView(t[k]))))};
}
export function acceptTerrainCache(row,seed,version){
 if(!row||row.seed!==seed||row.version!==version||!version||!Array.isArray(row.tiles)||row.tiles.length!==16||!Array.isArray(row.checks)||row.checks.length!==16)return null;
 let bytes=0;
 for(let i=0;i<16;i++){
  const t=row.tiles[i],tx=i%4,tn=i>>2;if(!t||t.id!==`A01_${tx}_${tn}`||t.tx!==tx||t.tn!==tn)return null;
  const xs=A.X.filter(x=>x>=tx*25&&x<=(tx+1)*25),ns=A.N.filter(n=>n>=tn*25&&n<=(tn+1)*25);
  if(!Array.isArray(t.xs)||!Array.isArray(t.ns)||t.xs.length!==xs.length||t.ns.length!==ns.length||xs.some((x,j)=>x!==t.xs[j])||ns.some((n,j)=>n!==t.ns[j]))return null;
  if(!terrainFields.every(k=>t[k] instanceof (k==='indices'?Uint32Array:Float32Array)))return null;
  const count=t.positions.length/3;if(!Number.isInteger(count)||count<xs.length*ns.length||t.normals.length!==count*3||t.colors.length!==count*3||t.uv.length!==count*2||t.indices.length%3!==0)return null;
  if(!Array.isArray(t.ranges)||!t.ranges.length||t.ranges.length>A.palette.length)return null;
  let end=0,last=-1;for(const r of t.ranges){if(!r||r.start!==end||!Number.isInteger(r.count)||r.count<=0||r.count%3||!Number.isInteger(r.materialIndex)||r.materialIndex<=last||r.materialIndex>=A.palette.length)return null;end+=r.count;last=r.materialIndex;}if(end!==t.indices.length)return null;
  for(const k of terrainFields){bytes+=t[k].byteLength;if(bytes>terrainLimit)return null;}
  if(!Array.isArray(row.checks[i])||row.checks[i].length!==terrainFields.length||terrainFields.some((k,j)=>terrainChecksum(wordView(t[k]))!==row.checks[i][j]))return null;
  for(const j of t.indices)if(j>=count)return null;
  for(const k of terrainFields.slice(0,4))for(const v of t[k])if(!Number.isFinite(v))return null;
 }
 return row.tiles;
}
let preparedTerrain=null,preparedSeed=null,terrainDB=null,terrainRow=null,terrainWrite=null,terrainCacheVersion=null,terrainStatus={state:'disabled',hits:0,misses:0,bytes:0};
export function terrainCacheStats(){return {...terrainStatus};}
export async function prepareTerrainCache({enabled=true,timeoutMs=2500}={}){
 if(!enabled||typeof indexedDB==='undefined')return false;
 terrainCacheVersion=terrainVersion();if(!terrainCacheVersion)return false;terrainStatus.state='reading';
 let abandoned=false,timer;
 const read=new Promise(resolve=>{try{const req=indexedDB.open('pz-terrain-source-v1',1);
 req.onupgradeneeded=()=>{if(!req.result.objectStoreNames.contains('tiles'))req.result.createObjectStore('tiles');};
 req.onerror=req.onblocked=()=>{abandoned=true;resolve(null);};
 req.onsuccess=()=>{const db=req.result;if(abandoned){db.close();return;}try{const q=db.transaction('tiles','readonly').objectStore('tiles').get('current');q.onsuccess=()=>{if(abandoned){db.close();return;}resolve({db,row:q.result});};q.onerror=()=>{db.close();resolve(null);};}catch{db.close();resolve(null);}};}catch{resolve(null);}});
 const result=await Promise.race([read,new Promise(resolve=>{timer=setTimeout(()=>{abandoned=true;resolve(null);},timeoutMs);})]);clearTimeout(timer);
 if(!result){terrainStatus.state='fallback';return false;}terrainDB=result.db;terrainRow=result.row;terrainStatus.state='ready';return true;
}
function sourceTiles(seed){
 if(preparedTerrain&&preparedSeed===seed){const t=preparedTerrain;preparedTerrain=null;preparedSeed=null;return t;}
 preparedTerrain=null;preparedSeed=null;
 if(!terrainDB)return A.build(seed);
 const cached=acceptTerrainCache(terrainRow,seed,terrainCacheVersion);terrainRow=null;
 if(cached){terrainStatus.hits++;terrainStatus.state='hit';terrainStatus.bytes=cached.reduce((n,t)=>n+terrainFields.reduce((m,k)=>m+t[k].byteLength,0),0);return cached;}
 terrainStatus.misses++;const tiles=A.build(seed);terrainStatus.bytes=tiles.reduce((n,t)=>n+terrainFields.reduce((m,k)=>m+t[k].byteLength,0),0);if(terrainStatus.bytes<=terrainLimit)terrainWrite={tiles,seed,version:terrainCacheVersion};return tiles;
}
// Independent one-shot worker so terrain construction cannot queue ahead of
// time-sensitive compressed asset decoding. Transfer, never clone, its buffers.
export async function prepareTerrainSource({enabled=true,workerEnabled=true,seed=840100}={}){
 if(!enabled)return false;
 await prepareTerrainCache({enabled:true});
 const cached=terrainDB?acceptTerrainCache(terrainRow,seed,terrainCacheVersion):null;terrainRow=null;
 if(cached){preparedTerrain=cached;preparedSeed=seed;terrainStatus.hits++;terrainStatus.state='hit';terrainStatus.bytes=cached.reduce((n,t)=>n+terrainFields.reduce((m,k)=>m+t[k].byteLength,0),0);return true;}
 if(!workerEnabled||typeof Worker!=='function'||!globalThis.__pzAssetWorker||typeof import.meta.resolve!=='function')return false;
 terrainStatus.worker='running';const start=performance.now();let w,timer;
 try{
 const modules=['pz/junction-core.js','pz/sidewalk-core.js','pz/access-layout.js','pz/parking-layout.js','pz/deps/terrain-core.js'].map(id=>import.meta.resolve(id));
 const tiles=await new Promise((resolve,reject)=>{
  w=new Worker(new URL(globalThis.__pzAssetWorker,document.baseURI),{type:'module'});w.onmessage=({data:m})=>{if(m.id!==1)return;m.error?reject(Error(m.error)):resolve(m.result);};w.onerror=()=>reject(Error('Terrain source worker failed'));w.onmessageerror=()=>reject(Error('Terrain source transfer failed'));
  timer=setTimeout(()=>reject(Error('Terrain source worker deadline')),12000);w.postMessage({id:1,kind:'core-terrain-source',modules,seed});
 });
 const version=terrainCacheVersion??terrainVersion();if(!acceptTerrainCache(packTerrainCache(tiles,seed,version),seed,version))throw Error('Invalid terrain worker output');
 preparedTerrain=tiles;preparedSeed=seed;terrainStatus.worker='complete';terrainStatus.workerMs=performance.now()-start;
 terrainStatus.bytes=tiles.reduce((n,t)=>n+terrainFields.reduce((m,k)=>m+t[k].byteLength,0),0);
 if(terrainDB){terrainStatus.misses++;terrainWrite={tiles,seed,version};}return true;
 }catch{terrainStatus.worker='fallback';terrainStatus.workerMs=performance.now()-start;return false;}finally{clearTimeout(timer);w?.terminate();}
}
export async function flushTerrainCache(){
 const db=terrainDB,row=terrainWrite;terrainDB=null;terrainRow=null;terrainWrite=null;if(!db)return false;
 if(!row){db.close();terrainStatus.state='clean';return true;}
 terrainStatus.state='writing';let ok=false;
 try{ok=await new Promise(resolve=>{const tx=db.transaction('tiles','readwrite');tx.oncomplete=()=>resolve(true);tx.onabort=tx.onerror=()=>resolve(false);tx.objectStore('tiles').put(packTerrainCache(row.tiles,row.seed,row.version),'current');});}catch{}
 db.close();terrainStatus.state=ok?'saved':'write-failed';return ok;
}

// Canvas maps adapt user-owned T001 multi-scale seeded colour variation and T005/T013 height-map derivative techniques.
function maps(THREE,k,seed){const [name,base,rough]=A.palette[k],size=(k===2||k===6)?512:256;const canvas=()=>Object.assign(document.createElement('canvas'),{width:size,height:size});const col=canvas(),nor=canvas(),rou=canvas(),c=col.getContext('2d'),n=nor.getContext('2d'),r=rou.getContext('2d'),ci=c.createImageData(size,size),ni=n.createImageData(size,size),ri=r.createImageData(size,size),h=new Float32Array(size*size);const rng=A.rng(seed+k*131);for(let j=0;j<size;j++)for(let i=0;i<size;i++){let q=j*size+i;h[q]=.55*A.noise(i/8,j/8,seed+k)+.25*A.noise(i/2,j/2,seed+k+10)+.2*rng();}const at=(x,y)=>h[((y+size)%size)*size+(x+size)%size];for(let j=0;j<size;j++)for(let i=0;i<size;i++){let q=j*size+i,o=q*4,v=h[q],grout=k===2&&((i%(size/8))<2||(j%(size/8))<2);for(let z=0;z<3;z++)ci.data[o+z]=255*A.clamp(base[z]*(.78+.44*v)*(grout?.62:1),0,1);let x=-(at(i+1,j)-at(i-1,j))*.7,y=-(at(i,j+1)-at(i,j-1))*.7,len=Math.hypot(x,y,1);ni.data[o]=127.5*(1+x/len);ni.data[o+1]=127.5*(1+y/len);ni.data[o+2]=127.5*(1+1/len);ri.data[o]=ri.data[o+1]=ri.data[o+2]=255*A.clamp(rough+(v-.5)*.13,0,1);ci.data[o+3]=ni.data[o+3]=ri.data[o+3]=255;}c.putImageData(ci,0,0);n.putImageData(ni,0,0);r.putImageData(ri,0,0);return [col,nor,rou].map((cv,i)=>{let t=new THREE.CanvasTexture(cv);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;if(i===0)t.colorSpace=THREE.SRGBColorSpace;return t});}
export function buildCoreTerrainRenderGeometry(THREE,t,prepared=null){const v=prepared??createRenderTile(t),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(v.positions,3));g.setAttribute('normal',new THREE.BufferAttribute(v.normals,3));g.setAttribute('uv',new THREE.BufferAttribute(v.uv,2));g.setAttribute('color',new THREE.BufferAttribute(v.colors,3));g.setIndex(new THREE.BufferAttribute(v.indices,1));v.ranges.forEach(r=>g.addGroup(r.start,r.count,r.materialIndex));g.computeBoundingSphere();return g;}
export function createAsset(config={},seed=840100){const {THREE,physicsWorld,RAPIER}=config;if(!THREE)throw new Error('Pass the shared Three.js module in config.THREE');const group=new THREE.Group();group.name='VIS_HZ100_A01';const tiles=sourceTiles(seed),textures=[],materials=A.palette.map((m,k)=>{const [map,normalMap,roughnessMap]=maps(THREE,k,seed);textures.push(map,normalMap,roughnessMap);return new THREE.MeshStandardMaterial({map,normalMap,roughnessMap,roughness:1,metalness:0,vertexColors:true});});const meshes=[],colliders=[],renderRecipes=[];for(let t of tiles){const g=buildCoreTerrainRenderGeometry(THREE,t);let mesh=new THREE.Mesh(g,materials);mesh.name='VIS_'+t.id;mesh.receiveShadow=true;group.add(mesh);meshes.push(mesh);renderRecipes.push({mesh,rebuild:()=>buildCoreTerrainRenderGeometry(THREE,t),prepare:typeof config.submitRenderTile==='function'?async()=>buildCoreTerrainRenderGeometry(THREE,t,await config.submitRenderTile(t)):null});}let wet=0,age=0;let disposed=false;const setWeather=(state={})=>{wet=A.clamp(Number(state.wetness)||0,0,1);materials.forEach((m,i)=>{m.color.setScalar(1-wet*(i===1?.28:.15));m.roughness=1-wet*(i===1?.55:.25);});};return {gradeRevision:"A01.6-A08",group,tiles,renderRecipes,colliderDescriptors:tiles.map(t=>({id:'COL_'+t.id,vertices:t.positions,indices:t.indices})),sampleGround:A.sample,sockets:{roadCenters:[50,50],curbEdges:[46.75,53.25],sidewalkOuter:[44.20,55.80],pads:A.pads},update(){},setWeather,setAge(v){age=Number(v)||0;},applyDamage(){return {status:'NOT_APPLICABLE',reason:'Structural terrain deformation deferred to shared world system'};},serialize(){return {seed,wetness:wet,age};},restore(v){setWeather(v);age=v.age||0;},dispose(){if(disposed)return;disposed=true;for(const c of colliders)physicsWorld.removeCollider(c,false);for(const m of meshes)m.geometry.dispose();for(const m of materials)m.dispose();for(const t of textures)t.dispose();group.removeFromParent();group.clear();}};}

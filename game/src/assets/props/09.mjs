async function preloadMedical({GLTFLoader,MeshoptDecoder,bytes}){
 const raw=new Uint8Array(bytes); const ab=raw[0]===31&&raw[1]===139?await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer():(raw.byteOffset===0&&raw.byteLength===raw.buffer.byteLength?raw.buffer:raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength));
 const loader=new GLTFLoader();if(MeshoptDecoder)loader.setMeshoptDecoder(MeshoptDecoder);return loader.parseAsync(ab,'');
}
const medicalAliases=Object.freeze({'PZ-MED-001':'host:firstaid','PZ-MED-002':'HVR08:bandage','PZ-MED-005':'HVR08:firstaidkit','PZ-MED-007':'host:medbox','PZ-MED-004':'HVR09:bottle_b','PZ-MED-003':'host:adhesiveDressing'});
function createMedicalLibrary(T,asset,catalog){
 const prototypes=new Map(); const mats=new Map(); const geometries=new Set();let live=0,disposed=false;
 for(const k of Object.keys(catalog)){const obj=asset.scene.getObjectByName(k);if(!obj)throw Error('Missing '+k);obj.traverse(m=>{if(m.isMesh){geometries.add(m.geometry);if(!mats.has(m.material)){let worn=m.material.clone();worn.roughness=Math.min(1,worn.roughness+.13);worn.color.multiplyScalar(.88);mats.set(m.material,worn);}}});prototypes.set(k,obj);}
 function createAsset(config={},seed=0,services={}){
  if(disposed)throw Error('Disposed library');const {kind,instanceId,position=[0,0,0],yaw=0}=config,c=catalog[kind];if(!c||typeof instanceId!=='string'||!instanceId)throw Error('Stable asset kind and instanceId required');
  const group=new T.Group();group.name=instanceId;group.position.fromArray(position);group.rotation.y=yaw;const visual=prototypes.get(kind).clone(true);visual.name='VIS_'+kind;group.add(visual);const pairs=[];visual.traverse(m=>{if(m.isMesh){pairs.push([m,m.material]);m.castShadow=true;m.receiveShadow=true;}});live++;
  const [w,h,d]=c.dimensions, state={id:instanceId,kind,condition:'clean',lod:0}; const sockets={};const socket=(id,p)=>{let o=new T.Object3D();o.name=id;o.position.fromArray(p);group.add(o);sockets[id]=o;};socket('SOCKET_GROUND',[0,0,0]);socket('SOCKET_PICKUP',[0,h/2,0]);
  if(kind==='cart')for(const [level,y] of c.trayHeights.entries())for(let x=0;x<3;x++)for(let z=0;z<2;z++)socket(`SOCKET_TRAY_${level}_${x}_${z}`,[(x-1)*.21,y+.002,(z-.5)*.18]);
  const colliderDescriptors=[{id:'COL_'+instanceId,center:[0,h/2,0],halfExtents:[w/2,h/2,d/2],queryOnly:kind!=='cart',static:true}];
  const setCondition=v=>{if(!['clean','worn'].includes(v))return false;state.condition=v;for(const [m,base] of pairs)m.material=v==='worn'?mats.get(base):base;return true;};
  const setLOD=v=>{if(!Number.isInteger(v)||v<0||v>2)return false;state.lod=v;return true;};
  const serialize=()=>({...state,schema:1});const restore=s=>{if(s?.schema!==1||s.id!==instanceId||s.kind!==kind||!['clean','worn'].includes(s.condition)||![0,1,2].includes(s.lod))return false;setCondition(s.condition);setLOD(s.lod);return true;};
  const requestAction=(action,context={})=>{if(action!=='pickup'||c.status!=='candidate'||!c.definitionId||typeof services.requestExistingAction!=='function')return {ok:false,reason:'No approved action'};if(services.isWorldItem?.(instanceId,c.definitionId)!==true)return {ok:false,reason:'Not authoritative world item'};return services.requestExistingAction(action,{instanceId,definitionId:c.definitionId,context});};
  setCondition(config.condition??'clean');setLOD(config.lod??0);let done=false;return {group,state,sockets,colliderDescriptors,lods:[0,1,2].map(level=>({level,triangles:c.triangles,shared:true})),serialize,restore,setCondition,setLOD,requestAction,update(){},dispose(){if(done)return;done=true;group.removeFromParent();live--;}};
 }
 function dispose(){if(live)throw Error('Dispose instances first');if(disposed)return;disposed=true;for(const g of geometries)g.dispose();for(const [a,b] of mats){b.dispose();a.dispose();}const textures=new Set();for(const m of mats.keys())for(const k of ['map','normalMap','aoMap','roughnessMap','metalnessMap'])if(m[k])textures.add(m[k]);for(const t of textures)t.dispose();}
 return {createAsset,dispose,catalog};
}
export {createMedicalLibrary,preloadMedical};

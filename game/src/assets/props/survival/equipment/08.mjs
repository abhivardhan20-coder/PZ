async function decodeEquipment(bytes){const b=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();}
function createEquipmentLibrary(T,buffer,catalog,atlas,pbr){
 atlas.colorSpace=T.SRGBColorSpace;atlas.flipY=false;atlas.magFilter=T.NearestFilter;atlas.minFilter=T.NearestFilter;atlas.generateMipmaps=false;atlas.needsUpdate=true;pbr.colorSpace=T.NoColorSpace;pbr.flipY=false;pbr.magFilter=T.NearestFilter;pbr.minFilter=T.NearestFilter;pbr.generateMipmaps=false;pbr.needsUpdate=true;
 const resources=new Map();let live=0,closed=false;
 for(const [key,d] of Object.entries(catalog)){
  const g=new T.BufferGeometry();for(const [name,size] of [['position',3],['normal',3],['uv',2]])g.setAttribute(name,new T.BufferAttribute(new Float32Array(buffer,d[name+'Offset'],d.vertexCount*size),size));g.setIndex(new T.BufferAttribute(new Uint16Array(buffer,d.indexOffset,d.indexCount),1));g.computeBoundingBox();g.computeBoundingSphere();
  const material=new T.MeshStandardMaterial({map:atlas,roughnessMap:pbr,metalnessMap:pbr,roughness:d.roughness,metalness:d.metalness,side:T.DoubleSide});const worn=material.clone();worn.color.set(0xc3c2b5);worn.roughness=Math.min(1,d.roughness+.18);resources.set(key,{g,material,worn});
 }
 function createAsset(config={},seed=0,services={}){
  if(closed)throw Error('Library disposed');const k=config.kind,d=catalog[k],r=resources.get(k);if(!d)throw Error('Unknown equipment '+k);const id=config.instanceId??('preview:'+k+':'+seed);let disposed=false;live++;const group=new T.Group();group.name=id;const mesh=new T.Mesh(r.g,r.material);mesh.name='VIS_'+k;mesh.castShadow=mesh.receiveShadow=true;group.add(mesh);const sockets={};for(const [key,xyz] of [['ground',d.groundPivot],['pickup',d.pickupSocket],['hand',d.handSocket]])if(xyz){const o=new T.Object3D();o.name='SOCKET_'+key;o.position.fromArray(xyz);group.add(o);sockets[key]=o;}
  let wear=config.wear==='worn'?'worn':'clean',lod=0;mesh.material=wear==='worn'?r.worn:r.material;
  // Small props use host pickup bounds, not independent rigid bodies or movement blockers.
  const colliderDescriptors=[{id:id+':pickup',kind:'queryOnly',center:[0,d.dimensions[1]/2,0],halfExtents:d.dimensions.map(v=>v/2),solid:false}];
  const state={id,kind:k,seed,wear,lod};
  function setLOD(n){if(![0,1,2].includes(n))return false;lod=n;state.lod=n;return true;}// all three select same low-poly source; no false simplification claim
  function setWear(w){if(!['clean','worn'].includes(w))return false;wear=w;state.wear=w;mesh.material=w==='worn'?r.worn:r.material;return true;}
  function update(){if(disposed)return; if(services.readVisualState){const s=services.readVisualState(id);if(s?.condition!==undefined)setWear(s.condition<65?'worn':'clean');}}
  function requestAction(action,context={}){if(disposed||d.status!=='candidate'||!d.hostItemId||typeof services.requestExistingAction!=='function')return {ok:false,reason:'No approved host binding'};if(!['pickup','drop','equip'].includes(action))return {ok:false,reason:'Unsupported action'};if(action==='equip'&&k!=='radio')return {ok:false,reason:'No verified equip slot'};return services.requestExistingAction(action,{instanceId:id,definitionId:d.hostItemId,...{context}});}
  function attachTo(parent){if(disposed||d.status!=='candidate'||!sockets.hand||!parent?.isObject3D)return false;if(typeof services.isEquipped!=='function'||!services.isEquipped(id))return false;parent.add(group);group.position.copy(sockets.hand.position).negate();group.quaternion.identity();return true;}
  return {group,state,colliderDescriptors,sockets,lods:[0,1,2].map(level=>({level,triangles:d.triangles,sharedSource:true})),setLOD,setWear,update,requestAction,attachTo,serialize:()=>({version:1,id,kind:k,wear,lod}),restore(s){if(disposed||s?.version!==1||s.id!==id||s.kind!==k||!['clean','worn'].includes(s.wear)||![0,1,2].includes(s.lod))return false;setWear(s.wear);setLOD(s.lod);return true;},dispose(){if(disposed)return;disposed=true;group.removeFromParent();live--;}};
 }
 return {createAsset,catalog,dispose(){if(live)throw Error('Live instances must be released');if(closed)return;closed=true;for(const r of resources.values()){r.g.dispose();r.material.dispose();r.worn.dispose();}/* injected textures remain owned by caller */}};
}
export {createEquipmentLibrary,decodeEquipment};

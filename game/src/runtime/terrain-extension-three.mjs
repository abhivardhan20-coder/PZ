import {createChunkCoordinator,createResourceLeases,chunkDemand,DEFAULT_STREAM_POLICY} from 'pz/a35-registry.mjs';
import {makeEnvelope,captureEnvelopeEdges,createEnvelopePlan} from 'pz/terrain-extension-core.mjs';
export function createAsset(config={},seed=840250,services={}){
 const {THREE,terrain}=services;
 if(!THREE||!terrain)throw Error('Pass the shared Three.js and A01 instance');
 let grass;terrain.group.traverse(o=>{if(!grass&&o.isMesh&&Array.isArray(o.material))grass=o.material[0];});
 if(!grass)throw Error('A01 shared grass material unavailable');
 const streaming=config.streamChunks===true,coordinated=streaming&&config.spatialCoordinator===true,leases=coordinated?createResourceLeases():null,edgeRows=streaming?captureEnvelopeEdges(terrain.tiles):null;
 const world=streaming?createEnvelopePlan({core:globalThis.HZ100A01,edgeRows,seed}):makeEnvelope({core:globalThis.HZ100A01,tiles:terrain.tiles,seed}),group=new THREE.Group();
 group.name='VIS_HZ250_T001_TERRAIN_ENVELOPE';
 const colliderDescriptors=[],lods=[],resident=new Map(),pending=new Map(),jobs=new Set(),failed=new Set(),records=[],stats={resident:0,bytes:0,evicted:0,generated:0,workerCompleted:0,syncRestores:0,failures:0,pending:0,descriptors:0,peakPending:0,peakBytes:0};
 const tileBytes=t=>t.positions.byteLength+t.normals.byteLength+t.uv.byteLength+t.colors.byteLength+t.indices.byteLength;
 const state={id:'HZ250-T001',variant:'core-preserving-meadow',seed,age:0,wetness:0};
 function mount(t){if(!t.indices.length)return null;if(resident.has(t.id))return resident.get(t.id);
  const g=new THREE.BufferGeometry();for(const [k,v,n] of [['position',t.positions,3],['normal',t.normals,3],['uv',t.uv,2],['color',t.colors,3]])g.setAttribute(k,new THREE.BufferAttribute(v,n));
  g.setIndex(new THREE.BufferAttribute(t.indices,1));g.computeBoundingSphere();g.computeBoundingBox();
  const m=new THREE.Mesh(g,grass);m.name='VIS_'+t.id;m.receiveShadow=true;m.matrixAutoUpdate=false;group.add(m);
  const row={tile:t,mesh:m,bytes:tileBytes(t)};if(leases)leases.acquire(t.id,[{resource:g,cpuBytes:row.bytes,gpuBytes:row.bytes,dispose:r=>r.dispose()},{resource:grass,cpuBytes:0,gpuBytes:0,borrowed:true}]);resident.set(t.id,row);stats.resident=resident.size;stats.bytes+=row.bytes;stats.peakBytes=Math.max(stats.peakBytes,stats.bytes);stats.generated++;return row;
 }
 function release(id){const row=resident.get(id);if(!row)return;row.mesh.removeFromParent();if(leases)leases.release(id);else row.mesh.geometry.dispose();resident.delete(id);stats.bytes-=row.bytes;stats.resident=resident.size;stats.evicted++;}
 for(let k=0;k<25;k++){const i=k%5,j=Math.floor(k/5);
  // Streamed mode owns only cheap metadata at boot; never eagerly allocate mesh buffers.
  const meta=streaming?world.describeTile(i,j):null,t=streaming?null:world.tiles[k];
  if(streaming?!meta.indices:!t.indices.length)continue;
  const row=streaming?null:mount(t),id=streaming?meta.id:t.id,bounds=(streaming?meta.bounds:t.bounds).slice();
  const sphere=streaming?new THREE.Box3(new THREE.Vector3(...meta.min),new THREE.Vector3(...meta.max)).getBoundingSphere(new THREE.Sphere()):row.mesh.geometry.boundingSphere.clone();
  records.push({id,i,j,bounds,sphere,vertices:meta?.vertices,indices:meta?.indices});
  if(streaming)colliderDescriptors.push({id:'COL_'+id,type:'trimesh',bounds,get vertices(){return (resident.get(id)?.tile??world.buildTile(i,j)).positions;},get indices(){return (resident.get(id)?.tile??world.buildTile(i,j)).indices;}});
  else colliderDescriptors.push({id:'COL_'+id,type:'trimesh',vertices:t.positions,indices:t.indices,bounds});
  lods.push({id:'LOD_'+id,mode:streaming?'regenerable outer mesh':'fixed outer mesh; frustum-culled',bounds});
 }
 stats.descriptors=records.length;
 const frustum=new THREE.Frustum(),matrix=new THREE.Matrix4(),desired=new Set(),forward=new THREE.Vector3();
 function validateTile(r,t){if(t?.id!==r.id||!Array.isArray(t.bounds)||t.bounds.length!==4||t.bounds.some((v,i)=>v!==r.bounds[i])||!(t.positions instanceof Float32Array)||!(t.indices instanceof Uint32Array)||!(t.normals instanceof Float32Array)||!(t.uv instanceof Float32Array)||!(t.colors instanceof Float32Array)||t.indices.length!==r.indices||t.positions.length!==r.vertices*3||t.positions.length%3||t.normals.length!==t.positions.length||t.colors.length!==t.positions.length||t.uv.length!==t.positions.length/3*2||t.indices.length%3||![t.positions,t.normals,t.uv,t.colors].every(a=>a.every(Number.isFinite))||t.indices.some(i=>i>=t.positions.length/3))throw Error('Invalid regenerated terrain tile');}
 const policy={...DEFAULT_STREAM_POLICY,...config.streamPolicy};
 const coordinator=coordinated?createChunkCoordinator(records.map(r=>({id:r.id,bounds:r.bounds,i:r.i,j:r.j,vertices:r.vertices,indices:r.indices,kind:'terrain',deps:[],assets:['T001'],collisionOwners:['COL_'+r.id],persistentEntities:[],collisionMode:'continuous-authoritative-heightfield'})),{
  build:r=>world.buildTile(r.i,r.j),prepare:typeof config.submitTile==='function'?r=>config.submitTile({edgeRows,seed,i:r.i,j:r.j}):undefined,validate:validateTile,mount:(r,t)=>{const row=mount(t);if(!row)throw Error('Missing terrain tile');return {row,cpuBytes:row.bytes,gpuBytes:row.bytes};},release:r=>release(r.id),setActive:(r,h,on)=>{h.row.mesh.visible=on;},request:()=>config.request?.(),maxPending:2,maxEvictions:2,cpuBudget:config.cpuBudget??64*1024*1024,gpuBudget:config.gpuBudget??64*1024*1024
 }):null;
 let previous=null;
 function updateChunks(camera,{enabled=true,prefetch=110,evict=155,position=null,now=performance.now()}={}){
  if(coordinator&&!disposed){camera.updateMatrixWorld();camera.getWorldDirection(forward);frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
   const pos=position?[position[0],-position[2]]:[camera.position.x,-camera.position.z],dt=previous?(now-previous.now)/1000:0;
   const velocity=dt>0&&dt<1?[(pos[0]-previous.pos[0])/dt,(pos[1]-previous.pos[1])/dt]:[0,0];previous={pos,now};
   const speed=Math.hypot(...velocity);if(speed>90){velocity[0]=0;velocity[1]=0;}
   const demands=records.map(r=>{const visible=frustum.intersectsSphere(r.sphere),cameraNear=camera.position.distanceTo(r.sphere.center)-r.sphere.radius<70;return chunkDemand(r,{position:pos,velocity,direction:[forward.x,-forward.z],visible:visible||cameraNear,enabled,retained:coordinator.retained(r.id)},policy);});
   coordinator.update(demands);const q=coordinator.stats();Object.assign(stats,{pending:q.pending,peakPending:q.peakPending,workerCompleted:q.workerCompleted,syncRestores:q.syncRestores,failures:q.failures,cancelled:q.cancelled,discarded:q.discarded,overCPUBytes:q.overCPUBytes,overGPUBytes:q.overGPUBytes,states:q.states,leases:leases.stats()});return;
  }

  if(disposed||!streaming)return;camera.updateMatrixWorld();frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));desired.clear();let budget=2;
  for(const r of records){const distance=camera.position.distanceTo(r.sphere.center)-r.sphere.radius,visible=frustum.intersectsSphere(r.sphere),needed=!enabled||visible||distance<70;
   if(needed||distance<prefetch)desired.add(r.id);else failed.delete(r.id);
   if(needed&&!resident.has(r.id)){pending.delete(r.id);failed.delete(r.id);mount(world.buildTile(r.i,r.j));stats.syncRestores++;continue;}
   if(enabled&&!visible&&distance>evict&&resident.has(r.id)&&budget>0){release(r.id);budget--;continue;}
   if(enabled&&distance<prefetch&&!resident.has(r.id)&&!pending.has(r.id)&&!failed.has(r.id)&&jobs.size<2&&typeof config.submitTile==='function'){
    const token={};pending.set(r.id,token);jobs.add(token);stats.pending=jobs.size;stats.peakPending=Math.max(stats.peakPending,jobs.size);
    Promise.resolve().then(()=>config.submitTile({edgeRows,seed,i:r.i,j:r.j})).then(t=>{
     if(disposed||pending.get(r.id)!==token||!desired.has(r.id)||resident.has(r.id))return;
     validateTile(r,t);
     mount(t);stats.workerCompleted++;config.request?.();
    }).catch(()=>{if(!disposed&&pending.get(r.id)===token){failed.add(r.id);stats.failures++;}}).finally(()=>{jobs.delete(token);if(pending.get(r.id)===token)pending.delete(r.id);stats.pending=jobs.size;});
   }
  }stats.pending=jobs.size;
 }
 const sockets={};for(const [name,x,n] of [['NW',-75,175],['NE',175,175],['SW',-75,-75],['SE',175,-75]])sockets['SOCKET_HZ250_'+name]={position:[x,world.sample(x,n),-n]};
 let disposed=false;
 return {group,world,state,sockets,lods,colliderDescriptors,streaming,coordinated,chunkStats:stats,chunkManifest:()=>coordinator?.manifest()??[],updateChunks,sampleGround:world.sample,update(){},setWeather(w={}){state.wetness=Math.min(1,Math.max(0,Number(w.wetness)||0));},setAge(a){state.age=Math.max(0,Number(a)||0);},applyDamage(){return {status:'NOT_APPLICABLE'};},serialize(){return {...state};},dispose(){if(disposed)return;disposed=true;coordinator?.dispose();pending.clear();jobs.clear();failed.clear();desired.clear();for(const id of [...resident.keys()])release(id);group.removeFromParent();group.clear();stats.pending=0;}};
}

// Shared deterministic CPU-only partition kernel used on main thread and worker.
// No Three.js import or scene/state references are required in the worker.
export function partitionIndexBins(p,ix,ranges,cell){
 if(!Number.isFinite(cell)||cell<=0)throw Error('Invalid spatial cell');
 // Numeric nested lookup avoids creating a string per triangle. The public
 // string-key map is still inserted in original triangle encounter order.
 const bins=new Map(),rows=new Map(),denom=3*cell;
 for(const r of ranges){const end=r.start+r.count;for(let i=r.start;i<end;i+=3){
  const a=ix.getX(i),b=ix.getX(i+1),c=ix.getX(i+2),x=Math.floor((p.getX(a)+p.getX(b)+p.getX(c))/denom),z=Math.floor((p.getZ(a)+p.getZ(b)+p.getZ(c))/denom);
  let row=rows.get(x);if(!row)rows.set(x,row=new Map());let q=row.get(z);if(!q){q=new Map();row.set(z,q);bins.set(x+':'+z,q);}
  let v=q.get(r.materialIndex);if(!v)q.set(r.materialIndex,v=[]);v.push(a,b,c);
 }}
 return bins;
}
export function buildPackedSpatialPlan(bytes,{pointCount,indexCount,cell,ranges}){
 if(!Number.isInteger(pointCount)||pointCount<1||pointCount>500000||!Number.isInteger(indexCount)||indexCount<3||indexCount>1500000||indexCount%3||bytes.byteLength!==pointCount*24+indexCount*4||!Array.isArray(ranges)||ranges.length>256)throw Error('Invalid spatial input');
 const positions=new Float64Array(bytes,0,pointCount*3),indices=new Uint32Array(bytes,pointCount*24,indexCount);
 let end=0;for(const r of ranges){if(r.start!==end||!Number.isInteger(r.count)||r.count<0||r.count%3||!Number.isInteger(r.materialIndex)||r.materialIndex<0)throw Error('Invalid spatial groups');end+=r.count;}if(end!==indexCount)throw Error('Incomplete spatial groups');
 if(!positions.every(Number.isFinite)||indices.some(i=>i>=pointCount))throw Error('Invalid spatial geometry');
 const p={getX:i=>positions[i*3],getZ:i=>positions[i*3+2]},ix={getX:i=>indices[i]};
 const bins=partitionIndexBins(p,ix,ranges,cell);
 if(bins.size<2||bins.size>256)return [];
 return [...bins].map(([key,mats])=>[key,[...mats].map(([mat,arr])=>[mat,Uint32Array.from(arr)])]);
}
// Presentation-only optimizations. Original source meshes and collision descriptors remain authoritative.
// Chunks share immutable vertex attributes and contain exactly the original triangle index stream, partitioned by centroid.
export function partitionGeometry(T,g,cell,plannedBins=null){
 const p=g.attributes.position,ix=g.index;if(!p||!ix||g.morphAttributes.position?.length||g.drawRange.start!==0||(g.drawRange.count!==Infinity&&g.drawRange.count!==ix.count)||ix.count%3)return null;
 const ranges=g.groups.length?g.groups:[{start:0,count:ix.count,materialIndex:0}];let end=0;for(const r of ranges){if(r.start!==end||r.count%3)return null;end+=r.count;}if(end!==ix.count)return null;
 const bins=plannedBins??partitionIndexBins(p,ix,ranges,cell);
 if(bins.size<2||bins.size>256)return null;g.userData.pzSharedAttributes=true;const out=[];for(const [key,r] of bins){const c=new T.BufferGeometry();c.userData.pzSharedAttributes=true;for(const [name,a] of Object.entries(g.attributes))c.setAttribute(name,a);const count=[...r.values()].reduce((s,v)=>s+v.length,0),indices=new ix.array.constructor(count);let off=0;const box=new T.Box3(),v=new T.Vector3();for(const [mat,arr] of r){indices.set(arr,off);if(g.groups.length)c.addGroup(off,arr.length,mat);off+=arr.length;for(const j of arr)box.expandByPoint(v.fromBufferAttribute(p,j));}c.setIndex(new T.BufferAttribute(indices,1));c.boundingBox=box;c.boundingSphere=box.getBoundingSphere(new T.Sphere());out.push({key,geometry:c});}return out;
}
export function partitionInstances(T,o,cell){const bins=new Map(),m=new T.Matrix4(),v=new T.Vector3();for(let i=0;i<o.count;i++){o.getMatrixAt(i,m);v.setFromMatrixPosition(m);const key=Math.floor(v.x/cell)+':'+Math.floor(v.z/cell);if(!bins.has(key))bins.set(key,[]);bins.get(key).push(i);}if(bins.size<2||bins.size>256)return null;const c=new T.Color();return [...bins].map(([key,ids])=>{const b=new T.InstancedMesh(o.geometry,o.material,ids.length);ids.forEach((id,i)=>{o.getMatrixAt(id,m);b.setMatrixAt(i,m);if(o.instanceColor){o.getColorAt(id,c);b.setColorAt(i,c);}});b.instanceMatrix.needsUpdate=true;if(b.instanceColor)b.instanceColor.needsUpdate=true;b.computeBoundingBox();b.computeBoundingSphere();return {key,mesh:b,ids};});}
// Worker preparation never changes scene nodes. The normal synchronous renderer
// owns application, validation, source masks and disposal. Small meshes stay local.
export async function prepareSpatialPlans(entries,submit,{maxJobs=4,maxBytes=16000000}={}){
 const plans=new Map(),stats={jobs:0,completed:0,fallbacks:0,bytesSubmitted:0};
 if(typeof submit!=='function')return {plans,stats};
 for(const {root,cell,minTriangles=8000} of entries){
  if(!cell)continue;const meshes=[];root.traverse(o=>{if(o.isMesh&&!o.isInstancedMesh&&!o.isSkinnedMesh&&o.layers.mask===1&&o.frustumCulled&&!o.userData.action&&!o.customDepthMaterial&&!o.customDistanceMaterial&&![...(Array.isArray(o.material)?o.material:[o.material])].some(m=>!m||m.transparent||m.transmission>0||m.alphaHash))meshes.push(o);});
  for(const o of meshes){const g=o.geometry,p=g?.attributes.position,ix=g?.index;if(!p||!ix||ix.count/3<minTriangles||ix.count<45000||p.count>500000||ix.count>1500000||g.morphAttributes.position?.length||g.drawRange.start!==0||(g.drawRange.count!==Infinity&&g.drawRange.count!==ix.count)||ix.count%3)continue;
   if(plans.get(g)?.has(cell))continue;const size=p.count*24+ix.count*4;if(stats.jobs>=maxJobs||stats.bytesSubmitted+size>maxBytes)continue;
   const ranges=g.groups.length?g.groups.map(r=>({...r})):[{start:0,count:ix.count,materialIndex:0}];let offset=0;let valid=true;for(const r of ranges){if(r.start!==offset||r.count%3){valid=false;break;}offset+=r.count;}if(!valid||offset!==ix.count)continue;
   const bytes=new ArrayBuffer(size),positions=new Float64Array(bytes,0,p.count*3),indices=new Uint32Array(bytes,p.count*24,ix.count);for(let i=0;i<p.count;i++){positions[i*3]=p.getX(i);positions[i*3+1]=p.getY(i);positions[i*3+2]=p.getZ(i);}for(let i=0;i<ix.count;i++)indices[i]=ix.getX(i);
   stats.jobs++;stats.bytesSubmitted+=size;
   try{const raw=await submit(bytes,{pointCount:p.count,indexCount:ix.count,cell,ranges});if(!Array.isArray(raw)||raw.length>256)throw Error('Invalid worker partition output');
    const bins=new Map(),counts=new Map();let total=0;
    for(const [key,rows] of raw){if(typeof key!=='string'||!/^[-]?\d+:[-]?\d+$/.test(key)||bins.has(key)||!Array.isArray(rows))throw Error('Invalid spatial bin');const mats=new Map();for(const [mat,arr] of rows){if(!Number.isInteger(mat)||mat<0||mats.has(mat)||!(arr instanceof Uint32Array)||arr.length%3||arr.some(i=>i>=p.count))throw Error('Invalid spatial indices');total+=arr.length;counts.set(mat,(counts.get(mat)??0)+arr.length);mats.set(mat,arr);}bins.set(key,mats);}
    if(raw.length&&total!==ix.count)throw Error('Incomplete worker partition');if(raw.length){const expected=new Map();for(const r of ranges)expected.set(r.materialIndex,(expected.get(r.materialIndex)??0)+r.count);if(expected.size!==counts.size||[...expected].some(([mat,n])=>counts.get(mat)!==n))throw Error('Spatial material coverage mismatch');}
    if(!plans.has(g))plans.set(g,new Map());plans.get(g).set(cell,bins);stats.completed++;
   }catch{stats.fallbacks++;}
  }
 }return {plans,stats};
}
export function createSpatialRender(T,entries,{plans=null}={}){const changes=[],stats={sources:0,chunks:0,triangles:0,instanceSources:0,instances:0,indexBytesAdded:0};for(const {root,cell,instancesCell,minTriangles=8000,minInstances=512,maxExtra=Infinity} of entries){let extra=0;const meshes=[];root.traverse(o=>{if(o.isMesh&&o.layers.mask===1&&!o.isSkinnedMesh&&o.frustumCulled&&!o.userData.action)meshes.push(o);});for(const o of meshes){const g=o.geometry;if(!g||!g.attributes.position||o.customDepthMaterial||o.customDistanceMaterial||[...(Array.isArray(o.material)?o.material:[o.material])].some(m=>!m||m.transparent||m.transmission>0||m.alphaHash))continue;const triangles=(g.index?.count??g.attributes.position.count)/3;let chunks;if(o.isInstancedMesh){if(!instancesCell||o.count<minInstances||o.morphTexture)continue;chunks=partitionInstances(T,o,instancesCell);if(!chunks)continue;if(extra+chunks.length-1>maxExtra){for(const c of chunks)c.mesh.dispose();continue;}stats.instanceSources++;stats.instances+=o.count;}else{if(!cell||triangles<minTriangles)continue;chunks=partitionGeometry(T,g,cell,plans?.get(g)?.get(cell)??null);if(!chunks)continue;if(extra+chunks.length-1>maxExtra){for(const c of chunks)c.geometry.dispose();continue;}stats.indexBytesAdded+=chunks.reduce((n,c)=>n+c.geometry.index.array.byteLength,0);}
 extra+=chunks.length-1;const nodes=[];for(const c of chunks){const m=c.mesh??new T.Mesh(c.geometry,o.material);m.name=o.name+'__PZ_CELL_'+c.key;m.castShadow=o.castShadow;m.receiveShadow=o.receiveShadow;m.renderOrder=o.renderOrder;m.matrixAutoUpdate=false;m.raycast=()=>{};m.userData.pzSpatial=true;o.add(m);nodes.push(m);}changes.push({o,mask:o.layers.mask,nodes,instance:o.isInstancedMesh});o.layers.set(31);stats.sources++;stats.chunks+=nodes.length;stats.triangles+=triangles*(o.isInstancedMesh?o.count:1);
 }}return {stats,changes,dispose(){for(const {o,mask,nodes,instance} of changes){o.layers.mask=mask;for(const n of nodes){n.removeFromParent();if(instance)n.dispose();else n.geometry.dispose();}}changes.length=0;}};}
// All descendants of these audited roots have immutable local transforms. Guard parent changes;
// do not bypass updateWorldMatrix (raycasts and explicit debug updates still use normal Three behavior).
export function cacheStaticWorld(T,roots){const list=[],stats={roots:0,nodes:0,hits:0,misses:0};for(const root of new Set(roots)){if(!root||list.some(e=>{for(let p=root;p;p=p.parent)if(p===e.root)return true;return false;}))continue;root.updateWorldMatrix(true,true);let count=0;root.traverse(()=>count++);const original=root.updateMatrixWorld,parentMatrix=new T.Matrix4(),localMatrix=root.matrix.clone();let parent=root.parent;if(parent)parentMatrix.copy(parent.matrixWorld);root.updateMatrixWorld=function(force){if(this.matrixAutoUpdate)this.updateMatrix();if(this.parent===parent&&this.matrix.equals(localMatrix)&&(!parent||parentMatrix.equals(parent.matrixWorld))){stats.hits++;return;}stats.misses++;original.call(this,true);parent=this.parent;if(parent)parentMatrix.copy(parent.matrixWorld);localMatrix.copy(this.matrix);};list.push({root,original});stats.roots++;stats.nodes+=count;}return {stats,dispose(){for(const x of list)x.root.updateMatrixWorld=x.original;list.length=0;}};}
// Small, distant HVR props need not occupy the sun depth map in low/medium quality.
// Keep large wrecks, street fixtures and buildings out of this policy. Never touch colliders, raycasts, or visibility.
// Budget only originally enabled, small fixed prop casters. Full quality and
// nearby objects retain original shadow behavior. A teleport or quality change
// bypasses the cadence gate; the hysteresis band prevents threshold chatter.
export function createPropShadowBudget(T,rows,batches,{interval=200,staticRoots=[]}={}){
 const list=[],seen=new Set(),p=new T.Vector3(),lastEye=new T.Vector3(Infinity,Infinity,Infinity);let next=-Infinity,lastQuality=null;
 const stats={eligible:0,active:0,savedTriangles:0,staticEligible:0,checks:0,cacheHits:0};
 const record=(o,center,radius,extra=false)=>{if(seen.has(o)||!o.isMesh||o.isSkinnedMesh||!o.castShadow||!o.geometry||!Number.isFinite(radius)||radius>2.2||o.userData.action)return;seen.add(o);list.push({o,center:center.clone(),radius,on:true});if(extra)stats.staticEligible++;};
 for(const r of rows){if(!/^A(?:09|10|11|15|16):/.test(r.id))continue;r.object.traverse(o=>{if(o.isMesh&&(o.layers.mask&1))record(o,r.center,r.size.length()/2);});}
 for(const b of batches??[]){b.updateWorldMatrix(true,false);if(!b.boundingSphere)b.computeBoundingSphere();if(b.boundingSphere)record(b,b.boundingSphere.center.clone().applyMatrix4(b.matrixWorld),b.boundingSphere.radius*Math.max(...b.getWorldScale(p).toArray()));}
 for(const root of new Set(staticRoots)){root.updateWorldMatrix(true,true);const bounds=new T.Box3().setFromObject(root);if(bounds.isEmpty())continue;const center=bounds.getCenter(new T.Vector3()),radius=bounds.getSize(new T.Vector3()).length()/2;root.traverse(o=>{if(o.layers.mask&1)record(o,center,radius,true);});}
 stats.eligible=list.length;
 function update(camera,quality,now=0,force=false){
  if(!force&&quality===lastQuality&&now<next&&lastEye.distanceToSquared(camera.position)<4){stats.cacheHits++;return false;}
  next=now+interval;lastQuality=quality;lastEye.copy(camera.position);stats.checks++;let changed=false,active=0,saved=0;
  const limit=quality==='low'?22:quality==='medium'?35:Infinity;
  for(const e of list){const d=Math.max(0,camera.position.distanceTo(e.center)-e.radius),on=d<limit+(e.on?4:0);if(on!==e.on){e.o.castShadow=on;e.on=on;changed=true;}
   if(!on){active++;let visible=!!(e.o.layers.mask&1);for(let q=e.o;q&&visible;q=q.parent)if(!q.visible)visible=false;
    if(visible){const g=e.o.geometry;saved+=(g.index?.count??g.attributes.position.count)/3*(e.o.isInstancedMesh?e.o.count:1);}}
  }stats.active=active;stats.savedTriangles=saved;return changed;
 }
 return {stats,update,dispose(){for(const e of list)e.o.castShadow=true;list.length=0;seen.clear();}};
}

// Every source here is a fixed, unnamed BoxGeometry child of an authored door/hinge/lock or curtain frame.
// Moving parents and dynamic cloth panels stay intact. The merged mesh remains a direct child of the same parent for picking.
export function batchApartmentHardware(T,apartment,mergeGeometries){const parents=new Set(),changes=[],stats={sourceMeshes:0,batchMeshes:0,savedSubmissions:0,triangles:0};for(const o of apartment.doorMap.values()){parents.add(o.root);for(const l of o.leaves)parents.add(l.hinge);for(const c of o.root.children)if(c.name.startsWith('LOCK_'))parents.add(c);}for(const o of apartment.curtainMap.values())parents.add(o.root);for(const parent of parents){const map=new Map();for(const o of parent.children){if(!o.isMesh||o.name||o.geometry.type!=='BoxGeometry'||o.children.length||o.userData.action||!o.visible||o.isSkinnedMesh||Array.isArray(o.material)||o.material.transparent||o.material.transmission>0||o.renderOrder!==0||o.layers.mask!==1)continue;const key=[o.material.uuid,o.castShadow,o.receiveShadow].join(':');if(!map.has(key))map.set(key,[]);map.get(key).push(o);}for(const sources of map.values()){if(sources.length<2)continue;const geos=sources.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);});const g=mergeGeometries(geos,false);for(const a of geos)a.dispose();if(!g)continue;g.computeBoundingBox();g.computeBoundingSphere();const o=new T.Mesh(g,sources[0].material);o.name='VIS_PZ_STATIC_HARDWARE';o.castShadow=sources[0].castShadow;o.receiveShadow=sources[0].receiveShadow;o.matrixAutoUpdate=false;parent.add(o);for(const s of sources)parent.remove(s);changes.push({parent,o,sources});stats.sourceMeshes+=sources.length;stats.batchMeshes++;stats.triangles+=g.index.count/3;}}stats.savedSubmissions=stats.sourceMeshes-stats.batchMeshes;return {stats,changes,dispose(){for(const {parent,o,sources} of changes){parent.remove(o);o.geometry.dispose();for(const s of sources)parent.add(s);}changes.length=0;}};}

// V5 scoped BVH: never modify the global Mesh prototype or canonical triangle indices.
export function createScopedBVH(root,api,{minTriangles=2000}={}){
 const trees=new Map(),changes=[],stats={eligible:0,built:0,queries:0,errors:0};
 if(!api?.MeshBVH||!api?.acceleratedRaycast)return {stats,dispose(){}};
 for(const o of root.children){const g=o.geometry;if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!g?.index||g.index.count/3<minTriangles||g.morphAttributes.position?.length||Array.isArray(o.material)||g.drawRange.start!==0||g.drawRange.count!==Infinity||g.boundsTree)continue;
  const original=o.raycast;
  o.raycast=function(ray,hits){stats.queries++;if(!trees.has(g)){try{g.boundsTree=new api.MeshBVH(g,{indirect:true,maxLeafTris:12});trees.set(g,g.boundsTree);stats.built++;}catch{trees.set(g,null);stats.errors++;}}if(g.boundsTree)return api.acceleratedRaycast.call(this,ray,hits);return original.call(this,ray,hits);};
  changes.push({o,original});stats.eligible++;
 }
 return {stats,dispose(){for(const {o,original} of changes)o.raycast=original;for(const [g,t] of trees)if(t&&g.boundsTree===t)delete g.boundsTree;trees.clear();changes.length=0;}};
}
// Backdrop chunks have immutable transforms and no shadows, actions, collisions or world-state ownership.
// Detach only offscreen chunks far from the player; reattach before the same frame is rendered.
export function createVisualChunkStream(T,changes,{distance=180,hysteresis=24,maxDetaches=8}={}){
 if(!Number.isFinite(distance)||distance<0||!Number.isFinite(hysteresis)||hysteresis<0||!Number.isInteger(maxDetaches)||maxDetaches<1)throw Error('Invalid visual streaming budget');
 const list=[],seen=new Set(),frustum=new T.Frustum(),matrix=new T.Matrix4(),stats={total:0,resident:0,detached:0,transitions:0,deferred:0,attachedThisFrame:0,detachedThisFrame:0};let disposed=false,wasEnabled=false;
 for(const {o,nodes} of changes??[])for(const n of nodes){if(seen.has(n)||n.parent!==o||n.castShadow||n.receiveShadow||!n.frustumCulled||n.userData.action||n.isSkinnedMesh)continue;o.updateWorldMatrix(true,false);n.updateWorldMatrix(false,false);const b=n.isInstancedMesh?n.boundingSphere:n.geometry.boundingSphere;if(!b)continue;seen.add(n);list.push({n,parent:o,b:b.clone().applyMatrix4(n.matrixWorld),attached:true});}
 stats.total=stats.resident=list.length;
 function restore(e){if(e.attached)return;e.parent.add(e.n);e.n.updateWorldMatrix(true,false);e.attached=true;stats.transitions++;stats.attachedThisFrame++;}
 function update(camera,enabled=true){if(disposed||!enabled&&!wasEnabled)return;wasEnabled=enabled;stats.attachedThisFrame=stats.detachedThisFrame=stats.deferred=0;camera.updateMatrixWorld();frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  // Reattach ALL visible/near resources immediately. Only cold detachment is budgeted.
  for(const e of list){const edge=camera.position.distanceTo(e.b.center)-e.b.radius,visible=frustum.intersectsSphere(e.b);if(!enabled||visible||edge<distance){restore(e);continue;}if(!e.attached||edge<distance+hysteresis)continue;if(stats.detachedThisFrame>=maxDetaches){stats.deferred++;continue;}e.n.removeFromParent();e.attached=false;stats.transitions++;stats.detachedThisFrame++;}
  stats.resident=list.reduce((n,e)=>n+Number(e.attached),0);stats.detached=list.length-stats.resident;
 }
 return {stats,update,visitDetached(visit){if(!disposed)for(const e of list)if(!e.attached)visit(e.n);},dispose(){if(disposed)return;disposed=true;for(const e of list)restore(e);stats.resident=stats.total;stats.detached=stats.deferred=0;list.length=0;}};
}
// Conservative wall proof: all eight corners must cross the same solid wall plane,
// from the same side, within the interior rectangle. Never infer occlusion through doors.
export function fullyBehindWall(eye,box,wall,margin=.06){
 const [axis,plane,u0,u1,v0,v1]=wall,other=axis===0?2:0;
 if(Math.abs(eye[axis]-plane)<margin)return false;
 const side=Math.sign(eye[axis]-plane);
 for(let i=0;i<8;i++){const q=[i&1?box.max.x:box.min.x,i&2?box.max.y:box.min.y,i&4?box.max.z:box.min.z];if((q[axis]-plane)*side>=-margin)return false;const t=(plane-eye[axis])/(q[axis]-eye[axis]),u=eye[other]+t*(q[other]-eye[other]),v=eye[1]+t*(q[1]-eye[1]);if(t<=0||t>=1||u<=u0+margin||u>=u1-margin||v<=v0+margin||v>=v1-margin)return false;}return true;
}
export function createRoomOcclusion(T,mixed,rows){
 const walls=[],entries=[],stats={walls:0,eligible:0,hidden:0};
 for(const w of mixed.model.colliders){if(w.material!=='plaster'||w.h<2.5||Math.abs(w.yaw??0)>1e-8)continue;let axis=w.w<.2&&w.d>1?0:w.d<.2&&w.w>1?2:-1;if(axis<0)continue;let u=axis===0?w.z:w.x,span=axis===0?w.d:w.w;walls.push([axis,axis===0?w.x:w.z,u-span/2,u+span/2,w.y-w.h/2,w.y+w.h/2]);}
 for(const row of rows){if(!/^A10:/.test(row.id))continue;const root=row.object;let eligible=true;root.traverse(o=>{if(o.isMesh&&(o.castShadow||o.material?.transparent||o.layers.mask!==1))eligible=false;});if(!eligible)continue;const b=new T.Box3();for(let i=0;i<8;i++)b.expandByPoint(new T.Vector3(...mixed.localPoint(i&1?row.bounds.max.x:row.bounds.min.x,i&2?row.bounds.max.y:row.bounds.min.y,i&4?row.bounds.max.z:row.bounds.min.z)));entries.push({root,b,hidden:false,original:root.visible});}
 // Non-shadow-casting opaque authored static meshes are also eligible, without touching walls or doors.
 for(const root of mixed.group.children){if(!root.isMesh||root.castShadow||root.material?.transparent||Array.isArray(root.material)||!/^VIS_A10_(lampShade|ceilingFinish|linenDrape)/.test(root.name))continue;root.geometry.computeBoundingBox();const b=root.geometry.boundingBox.clone().applyMatrix4(root.matrix);entries.push({root,b,hidden:false,original:root.visible});}
 stats.walls=walls.length;stats.eligible=entries.length;let wasEnabled=false;
 return {stats,update(camera,enabled=true){if(!enabled&&!wasEnabled)return;wasEnabled=enabled;const eye=mixed.localPoint(...camera.position.toArray()),inside=eye[0]>-11.5&&eye[0]<11.5&&eye[2]>-8.5&&eye[2]<8.5&&eye[1]>4&&eye[1]<13.1;let n=0;for(const e of entries){const hide=enabled&&inside&&walls.some(w=>fullyBehindWall(eye,e.b,w));if(hide!==e.hidden){e.root.visible=hide?false:e.original;e.hidden=hide;}if(hide)n++;}stats.hidden=n;},dispose(){for(const e of entries)if(e.hidden)e.root.visible=e.original;}};
}
// GPU residency sweep: evict only immutable, exclusively cold resources. CPU sources stay
// intact for automatic Three.js re-upload. Never close image bitmaps or dispose materials.
// Byte accounting is an estimate, not driver VRAM telemetry. Deduplicate shared
// backing buffers and texture sources; unknown/custom render resources are protected.
export function estimateTextureBytes(T,t){
 if(!t?.isTexture||t.isRenderTargetTexture||t.isVideoTexture||t.isCubeTexture||t.isDataArrayTexture||t.isData3DTexture)return null;
 if(t.isCompressedTexture){const levels=t.mipmaps;if(!levels?.length||levels.some(l=>!l.data?.byteLength))return null;return levels.reduce((n,l)=>n+l.data.byteLength,0);}
 const image=t.image,w=image?.width,h=image?.height;if(!Number.isInteger(w)||!Number.isInteger(h)||w<=0||h<=0)return null;
 if(t.type!==T.UnsignedByteType&&t.type!==T.FloatType&&t.type!==T.HalfFloatType)return null;
 const channels=t.format===T.RedFormat?1:t.format===T.RGFormat?2:t.format===T.RGBAFormat?4:null;if(!channels)return null;
 const bytes=channels*(t.type===T.FloatType?4:t.type===T.HalfFloatType?2:1);let total=w*h*bytes;
 if(t.generateMipmaps){for(let x=w,y=h;x>1||y>1;){x=Math.max(1,x>>1);y=Math.max(1,y>>1);total+=x*y*bytes;}}
 return total;
}
export function createGPUResidency(T,scene,{distance=85,interval=3000,delay=30000,budgetBytes=384*1024*1024,pressureDelay=6000,maxEvictions=4}={}){
 if(![distance,interval,delay,budgetBytes,pressureDelay,maxEvictions].every(Number.isFinite)||distance<0||interval<0||delay<0||budgetBytes<0||pressureDelay<0||!Number.isInteger(maxEvictions)||maxEvictions<1)throw Error('Invalid residency policy');
 let next=-Infinity;const state=new WeakMap(),frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere(),stats={scans:0,geometryEvictions:0,textureEvictions:0,reused:0,detachedRoots:0,estimatedBytes:0,estimatedHotBytes:0,estimatedHotGeometryBytes:0,estimatedHotTextureBytes:0,estimatedGeometryBytes:0,estimatedTextureBytes:0,estimatedEvictedBytes:0,unknownTextures:0,overBudgetBytes:0,budgetBytes,pressure:false,protectedShared:0,materialReferences:0,materialScans:0};
 function update(camera,now,enabled=true,visitDetached=null){if(!enabled||now<next)return;next=now+interval;stats.scans++;camera.updateMatrixWorld();frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const refs=new Map(),attrs=new Map(),seen=new Set(),sourceUsers=new Map(),seenTextures=new Set(),materials=new Map();stats.detachedRoots=stats.unknownTextures=stats.protectedShared=stats.materialReferences=stats.materialScans=0;
  function add(resource,hot,kind){if(!resource)return;let e=refs.get(resource);if(!e){e={hot:false,kind,bytes:0,protected:false};refs.set(resource,e);}e.hot||=hot;
   if(kind==='texture'&&!seenTextures.has(resource)){seenTextures.add(resource);const key=resource.source??resource.image??resource;sourceUsers.set(key,(sourceUsers.get(key)??0)+1);e.bytes=estimateTextureBytes(T,resource);if(e.bytes===null){e.bytes=0;e.protected=true;stats.unknownTextures++;}}
  }
  const inspect=(o,cold=false)=>{const g=o.geometry;let hot=true;
   if(o.isMesh&&g){if(!seen.has(g)){seen.add(g);for(const a of [...Object.values(g.attributes),g.index].filter(Boolean)){const k=a.isInterleavedBufferAttribute?a.data:a;attrs.set(k,(attrs.get(k)??0)+1);}}
    if(o.frustumCulled&&!o.castShadow&&!o.isSkinnedMesh&&!o.isInstancedMesh&&!g.isInstancedBufferGeometry&&!o.customDepthMaterial&&g.boundingSphere){sphere.copy(g.boundingSphere).applyMatrix4(o.matrixWorld);hot=!cold&&(frustum.intersectsSphere(sphere)||camera.position.distanceTo(sphere.center)-sphere.radius<distance);}add(g,hot,'geometry');
   }
   // Preserve original first-encounter resource ordering (including eviction ties).
   // Revisit only textures that need promotion when a later hot user is found.
   for(const m of Array.isArray(o.material)?o.material:[o.material]){if(!m)continue;stats.materialReferences++;
    let entry=materials.get(m);
    if(!entry){entry={hot,promote:[]};materials.set(m,entry);stats.materialScans++;
     for(const t of Object.values(m))if(t?.isTexture){const protectedHot=!t.image||t.isRenderTargetTexture||t.isVideoTexture||t.isCanvasTexture||t.isDataTexture;add(t,hot||protectedHot,'texture');if(!hot&&!protectedHot)entry.promote.push(t);}
     for(const u of Object.values(m.uniforms??{})){const v=u?.value;for(const t of Array.isArray(v)?v:[v])if(t?.isTexture)add(t,true,'texture');}
    }else if(hot&&!entry.hot){entry.hot=true;for(const t of entry.promote)add(t,true,'texture');entry.promote.length=0;}
   }
  };
  scene.traverse(o=>inspect(o));visitDetached?.(root=>{if(root.parent)return;stats.detachedRoots++;root.traverse(o=>inspect(o,true));});
  for(const t of [scene.environment,scene.background])if(t?.isTexture)add(t,true,'texture');
  const uniqueBuffers=new Map();let hotBytes=0,residentBytes=0,hotGeometry=0,hotTexture=0,residentGeometry=0,residentTexture=0;const candidates=[];
  for(const [r,e] of refs){let s=state.get(r);if(!s){s={since:now,evicted:false};state.set(r,s);}
   if(e.kind==='geometry'){const buffers=new Set([...Object.values(r.attributes),r.index].filter(Boolean).map(a=>a.isInterleavedBufferAttribute?a.data:a));e.bytes=0;for(const k of buffers){const size=k.array?.byteLength??0;e.bytes+=size;const prev=uniqueBuffers.get(k)??{size,hot:false,resident:false};prev.hot||=e.hot;prev.resident||=!s.evicted||e.hot;uniqueBuffers.set(k,prev);}
    e.protected=!!r.userData.pzSharedAttributes||[...buffers].some(k=>(attrs.get(k)??0)>1);
   }else{e.protected||=(sourceUsers.get(r.source??r.image??r)??0)>1;if(!s.evicted||e.hot){residentBytes+=e.bytes;residentTexture+=e.bytes;}if(e.hot){hotBytes+=e.bytes;hotTexture+=e.bytes;}}
   if(e.protected)stats.protectedShared++;
   if(e.hot){if(s.evicted){stats.reused++;s.evicted=false;}s.since=now;}else if(!s.evicted&&!e.protected&&now-s.since>=Math.min(delay,pressureDelay))candidates.push({r,e,s});
  }
  for(const b of uniqueBuffers.values()){if(b.resident){residentBytes+=b.size;residentGeometry+=b.size;}if(b.hot){hotBytes+=b.size;hotGeometry+=b.size;}}
  stats.estimatedBytes=residentBytes;stats.estimatedHotBytes=hotBytes;stats.estimatedHotGeometryBytes=hotGeometry;stats.estimatedHotTextureBytes=hotTexture;stats.estimatedGeometryBytes=residentGeometry;stats.estimatedTextureBytes=residentTexture;stats.pressure=residentBytes>budgetBytes;
  candidates.sort((a,b)=>b.e.bytes-a.e.bytes||a.s.since-b.s.since);
  let released=0;for(const {r,e,s} of candidates){if(released>=maxEvictions)break;if(now-s.since<delay&&!(residentBytes>budgetBytes&&now-s.since>=pressureDelay))continue;r.dispose();s.evicted=true;released++;residentBytes=Math.max(0,residentBytes-e.bytes);stats.estimatedEvictedBytes+=e.bytes;if(e.kind==='geometry'){stats.geometryEvictions++;stats.estimatedGeometryBytes=Math.max(0,stats.estimatedGeometryBytes-e.bytes);}else{stats.textureEvictions++;stats.estimatedTextureBytes=Math.max(0,stats.estimatedTextureBytes-e.bytes);}}
  stats.estimatedBytes=residentBytes;stats.overBudgetBytes=Math.max(0,residentBytes-budgetBytes);
 }
 return {stats,update};
}

// Exact indexed compaction of owned static meshes. All attribute bit patterns (including
// UV seams, normals, AO UV1 and signed zeros) participate. Triangle order never changes.
// The source is not modified, and the caller owns disposal of whichever geometry is unused.
export function compactStaticGeometry(T,g){
 const index=g.index,attrs=Object.entries(g.attributes);if(!attrs.length||g.groups.length||g.drawRange.start!==0||g.drawRange.count!==Infinity||Object.keys(g.morphAttributes).length||attrs.some(([k,a])=>a.isInterleavedBufferAttribute||!a.array||a.array.BYTES_PER_ELEMENT!==4||a.count!==g.attributes.position.count))return g;
 const views=attrs.map(([k,a])=>new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length)),count=g.attributes.position.count,remap=new Int32Array(count);remap.fill(-1);
 const total=index?.count??count;if(total%3!==0)return g;// Numeric hash is only a bucket selector: every candidate is checked against
 // all raw attribute words, preserving signed zero, NaN payloads and seams.
 const keys=new Map(),unique=[],chain=new Int32Array(count),out=new Uint32Array(total),sizes=attrs.map(([,a])=>a.itemSize);
 const equal=(a,b)=>{for(let j=0;j<views.length;j++){const n=sizes[j],v=views[j],A=a*n,B=b*n;for(let k=0;k<n;k++)if(v[A+k]!==v[B+k])return false;}return true;};
 for(let i=0;i<total;i++){const old=index?index.getX(i):i;if(!Number.isInteger(old)||old<0||old>=count)return g;let mapped=remap[old];if(mapped===-1){let hash=2166136261;for(let j=0;j<views.length;j++){const n=sizes[j],v=views[j],start=old*n;for(let k=0;k<n;k++)hash=Math.imul(hash^v[start+k],16777619);}
 const head=keys.get(hash)??-1;for(mapped=head;mapped!==-1;mapped=chain[mapped])if(equal(old,unique[mapped]))break;
 if(mapped===-1){mapped=unique.length;chain[mapped]=head;keys.set(hash,mapped);unique.push(old);}remap[old]=mapped;}out[i]=mapped;}
 const indexType=unique.length<=65536?Uint16Array:Uint32Array;const before=attrs.reduce((sum,[k,a])=>sum+a.array.byteLength,0)+ (index?.array.byteLength??0),after=unique.length*attrs.reduce((sum,[k,a])=>sum+a.itemSize*4,0)+out.length*indexType.BYTES_PER_ELEMENT;
 if(after>=before)return g;const result=new T.BufferGeometry();for(const [k,a] of attrs){const dst=new a.array.constructor(unique.length*a.itemSize);const raw=new Uint32Array(dst.buffer),src=new Uint32Array(a.array.buffer,a.array.byteOffset,a.array.length);for(let i=0;i<unique.length;i++){const n=a.itemSize,from=unique[i]*n,to=i*n;for(let j=0;j<n;j++)raw[to+j]=src[from+j];}result.setAttribute(k,new T.BufferAttribute(dst,a.itemSize,a.normalized));}result.setIndex(new T.BufferAttribute(new indexType(out),1));result.name=g.name;result.userData={...g.userData};return result;
}
export function geometryStorage(g){return Object.values(g.attributes).reduce((n,a)=>n+a.array.byteLength,0)+(g.index?.array.byteLength??0);}

// Conservative A10 wall occlusion for opaque, non-shadow-casting static leaves only.
// No dynamic or interactive objects, no transparent surfaces, no shadow casters.
// Original visibility is restored immediately when the eye moves or the option is disabled.
export function createMXStaticOcclusion(T,mixed,roots){
 const walls=[],entries=[],stats={walls:0,eligible:0,hidden:0,hiddenTriangles:0,updates:0},eye=new T.Vector3(Infinity,Infinity,Infinity);
 for(const w of mixed.model.colliders){if(!(w.material==='plaster'||w.interiorFinish)||w.h<.45)continue;const a=Math.abs(Math.sin(w.yaw??0)),c=Math.abs(Math.cos(w.yaw??0));if(Math.min(a,c)>1e-6)continue;const sx=c*w.w+a*w.d,sz=a*w.w+c*w.d,axis=sx<.27&&sz>.35?0:sz<.27&&sx>.35?2:-1;if(axis<0)continue;const u=axis===0?w.z:w.x,span=axis===0?sz:sx;walls.push([axis,axis===0?w.x:w.z,u-span/2,u+span/2,w.y-w.h/2,w.y+w.h/2]);}
 const seen=new Set();for(const root of roots){root.updateWorldMatrix(true,true);root.traverse(o=>{if(seen.has(o)||!o.isMesh||o.children.length||o.castShadow||!o.frustumCulled||o.isSkinnedMesh||o.isInstancedMesh||o.layers.mask!==1||o.userData.action||!o.visible||Array.isArray(o.material)||!o.material||o.material.transparent||o.material.transmission>0||o.material.alphaTest>0||o.material.alphaHash||o.customDepthMaterial||o.customDistanceMaterial||o.geometry.morphAttributes.position?.length)return;seen.add(o);o.geometry.computeBoundingBox();const g=o.geometry.boundingBox;if(!g||g.isEmpty())return;const b=new T.Box3();for(let i=0;i<8;i++){const v=new T.Vector3(i&1?g.max.x:g.min.x,i&2?g.max.y:g.min.y,i&4?g.max.z:g.min.z).applyMatrix4(o.matrixWorld);b.expandByPoint(new T.Vector3(...mixed.localPoint(v.x,v.y,v.z)));}entries.push({o,b,hidden:false,tris:(o.geometry.index?.count??o.geometry.attributes.position.count)/3});});}
 stats.walls=walls.length;stats.eligible=entries.length;let lastEnabled=false;function update(camera,enabled=true){const pos=camera.position;if(enabled===lastEnabled&&eye.equals(pos))return;eye.copy(pos);lastEnabled=enabled;stats.updates++;const e=mixed.localPoint(pos.x,pos.y,pos.z),inside=e[0]>-11.7&&e[0]<11.7&&e[2]>-8.7&&e[2]<8.7&&e[0]-e[2]<15.6&&e[1]>.1&&e[1]<13.1;let n=0,tris=0;for(const row of entries){const hide=enabled&&inside&&walls.some(w=>fullyBehindWall(e,row.b,w,.085));if(hide!==row.hidden){row.o.visible=!hide;row.hidden=hide;}if(hide){n++;tris+=row.tris;}}stats.hidden=n;stats.hiddenTriangles=tris;}
 return {stats,update,dispose(){for(const r of entries)if(r.hidden)r.o.visible=true;entries.length=0;}};
}

// Render-only portal/slab occlusion. A convex AABB projects to a convex polygon
// on a separating plane; its corner extrema bound every ray through that box.
// Reject ANY overlap with an opening or slab hole, with generous edge margins.
// A projected AABB has only two distinct depth parameters and four
// combinations per output axis. Retain the original arithmetic order
// for every distinct coordinate value; no reciprocal approximations.
export function projectedRange(eye,b,plane,axis,u,v,margin=.12){
 if(axis===u||axis===v||u===v)return projectedRangeCorners(eye,b,plane,axis,u,v,margin);
 const e=eye[axis],delta=plane-e,side=Math.sign(e-plane);if(Math.abs(e-plane)<margin)return null;
 const a=b.min[axis],z=b.max[axis];
 if(side>0?z>=plane-margin:a<=plane+margin)return null;
 if((a-plane)*side>=-margin||(z-plane)*side>=-margin)return null;
 const t0=delta/(a-e),t1=delta/(z-e);if(!(t0>0&&t0<1&&t1>0&&t1<1))return null;
 const eu=eye[u],ev=eye[v],u0=b.min[u]-eu,u1=b.max[u]-eu,v0=b.min[v]-ev,v1=b.max[v]-ev;
 const U0=eu+u0*t0,U1=eu+u1*t0,U2=eu+u0*t1,U3=eu+u1*t1,V0=ev+v0*t0,V1=ev+v1*t0,V2=ev+v0*t1,V3=ev+v1*t1;
 return [Math.min(U0,U1,U2,U3)-margin,Math.max(U0,U1,U2,U3)+margin,Math.min(V0,V1,V2,V3)-margin,Math.max(V0,V1,V2,V3)+margin];
}
function projectedRangeCorners(eye,b,plane,axis,u,v,margin=.12){
 const side=Math.sign(eye[axis]-plane);if(Math.abs(eye[axis]-plane)<margin)return null;
 // Reject the entire non-separating interval before any corner projections.
 if(side>0?b.max[axis]>=plane-margin:b.min[axis]<=plane+margin)return null;
 let loU=Infinity,hiU=-Infinity,loV=Infinity,hiV=-Infinity;
 for(let i=0;i<8;i++){const A=(i&(1<<axis)?b.max:b.min)[axis],B=(i&(1<<u)?b.max:b.min)[u],C=(i&(1<<v)?b.max:b.min)[v];if((A-plane)*side>=-margin)return null;const t=(plane-eye[axis])/(A-eye[axis]);if(!(t>0&&t<1))return null;const U=eye[u]+(B-eye[u])*t,V=eye[v]+(C-eye[v])*t;loU=Math.min(loU,U);hiU=Math.max(hiU,U);loV=Math.min(loV,V);hiV=Math.max(hiV,V);}
 return [loU-margin,hiU+margin,loV-margin,hiV+margin];
}
const overlapsRect=(a,b)=>a[0]<=b[1]&&a[1]>=b[0]&&a[2]<=b[3]&&a[3]>=b[2];
export function mxOccluders(model){
 // Only the four axis-aligned exterior walls; the chamfer remains uncullable.
 // Each face uses the complete authoritative opening list, irrespective of door state.
 const spec=model.architecture,levels=spec?.layout.levels??[],facades=(spec?.edges??[]).filter(e=>Math.abs(e.ux)>.999999||Math.abs(e.uz)>.999999).map(e=>{const axis=Math.abs(e.ux)>.999999?2:0,u=2-axis,along=u===0?e.ux:e.uz,inward=axis===2?e.ux:-e.uz;return {face:e.id,axis,plane:e.a[axis===2?1:0]+inward*spec.layout.wallThickness/2,u,v:1,start:e.a[u===2?1:0],sign:along,len:e.len};});
 const walls=facades.map(f=>{const a=f.start,b=f.start+f.sign*f.len;return {...f,range:[Math.min(a,b)+.26,Math.max(a,b)-.26,.025,spec.layout.eave-.21],open:model.openings.filter(o=>o.face===f.face).map(o=>{const x=f.start+f.sign*(o.u-o.w/2),z=f.start+f.sign*(o.u+o.w/2),Y=levels[o.level]+o.sill;return [Math.min(x,z)-.10,Math.max(x,z)+.10,Y-.10,Y+o.height+.10];})};});
 const slabs=model.floors.filter(f=>f.material==='concrete'&&f.h>=.19).map(f=>({plane:f.y+f.h*.5,holes:f.holes.map(p=>[Math.min(...p.map(v=>v[0]))-.08,Math.max(...p.map(v=>v[0]))+.08,Math.min(...p.map(v=>v[1]))-.08,Math.max(...p.map(v=>v[1]))+.08])}));
 const partitions=model.colliders.filter(w=>w.material==='plaster'&&w.h>=2.5&&Math.abs(w.yaw??0)<1e-8&&(w.w<.2&&w.d>1||w.d<.2&&w.w>1)).map(w=>{const a=w.w<.2?0:2,u=a===0?w.z:w.x,d=a===0?w.d:w.w;return [a,a===0?w.x:w.z,u-d/2,u+d/2,w.y-w.h/2,w.y+w.h/2];});
 return {walls,slabs,partitions};
}
// Immutable partition schedule: walls on the exact same axis and plane share
// one projected range per target. No quantization or opening changes.
export function groupPortalPartitions(partitions){
 const axes=new Map(),groups=[];
 for(const w of partitions){const axis=w[0],plane=w[1];let byPlane=axes.get(axis);if(!byPlane){byPlane=new Map();axes.set(axis,byPlane);}
  let group=byPlane.get(plane);if(!group){group={axis,plane,other:axis===0?2:0,walls:[]};byPlane.set(plane,group);groups.push(group);}group.walls.push(w);}
 return groups;
}
export function mxPortalOccluded(eye,b,occluders,partitionGroups=null){
 const {walls,slabs,partitions}=occluders;
 for(const f of walls){const p=projectedRange(eye,b,f.plane,f.axis,f.u,f.v);if(p&&p[0]>f.range[0]&&p[1]<f.range[1]&&p[2]>f.range[2]&&p[3]<f.range[3]&&!f.open.some(o=>overlapsRect(p,o)))return true;}
 for(const f of slabs){const p=projectedRange(eye,b,f.plane,1,0,2);if(p&&p[0]>-11.8&&p[1]<11.8&&p[2]>-8.8&&p[3]<8.8&&p[1]-p[2]<15.7&&!f.holes.some(o=>overlapsRect(p,o)))return true;}
 if(partitionGroups){for(const {axis,plane,other,walls} of partitionGroups){
  if(eye[axis]>plane?b.max[axis]>=plane-.12:b.min[axis]<=plane+.12)continue;
  const p=projectedRange(eye,b,plane,axis,other,1,.12);if(!p)continue;
  for(const w of walls)if(p[0]>w[2]&&p[1]<w[3]&&p[2]>w[4]&&p[3]<w[5])return true;
 }}else{for(const w of partitions){const axis=w[0],plane=w[1],other=axis===0?2:0;if(eye[axis]>plane?b.max[axis]>=plane-.12:b.min[axis]<=plane+.12)continue;const p=projectedRange(eye,b,plane,axis,other,1,.12);if(p&&p[0]>w[2]&&p[1]<w[3]&&p[2]>w[4]&&p[3]<w[5])return true;}}
 return false;
}
export function createMXPortalCull(T,mixed,roots,{maxExtent=40,outdoorRange=0,customOccluders=null,eyeAllowed=null,candidateAllowed=null,frustumProofs=false}={}){
 const occluders=customOccluders??mxOccluders(mixed.model),partitionGroups=groupPortalPartitions(occluders.partitions),entries=[],seen=new Set(),hidden=[],v=new T.Vector3(),last=new T.Vector3(Infinity,Infinity,Infinity),proofFrustum=new T.Frustum(),proofMatrix=new T.Matrix4();let proofEpoch=0;const stats={eligible:0,hidden:0,hiddenTriangles:0,shadowDeferred:0,proofs:0,outdoorProofs:0,staleSkipped:0,partitionCount:occluders.partitions.length,partitionPlanes:partitionGroups.length,eyeRejected:0,targetProofs:0,frustumDeferred:0,proofCacheHits:0};
 for(const root of roots){root.updateWorldMatrix(true,true);root.traverse(o=>{if(seen.has(o)||!o.isMesh||o.children.length||(candidateAllowed&&!candidateAllowed(o))||o.isSkinnedMesh||o.userData.pzDynamicInstanceSet||!o.frustumCulled||o.layers.mask!==1||o.userData.action||Array.isArray(o.material)||!o.material||o.material.transparent||o.material.transmission>0||o.material.alphaTest>0||o.material.alphaHash||o.customDepthMaterial||o.customDistanceMaterial||o.geometry.morphAttributes.position?.length)return;seen.add(o);if(o.isInstancedMesh){if(!o.boundingBox)o.computeBoundingBox();}else if(!o.geometry.boundingBox)o.geometry.computeBoundingBox();const g=o.isInstancedMesh?o.boundingBox:o.geometry.boundingBox;if(!g||g.isEmpty())return;const b=new T.Box3();for(let i=0;i<8;i++){v.set(i&1?g.max.x:g.min.x,i&2?g.max.y:g.min.y,i&4?g.max.z:g.min.z).applyMatrix4(o.matrixWorld);b.expandByPoint(new T.Vector3(...mixed.localPoint(v.x,v.y,v.z)));}if(Math.max(...b.getSize(v).toArray())>maxExtent)return;entries.push({o,b:{min:b.min.toArray(),max:b.max.toArray()},matrix:o.matrixWorld.clone(),geometry:o.geometry,material:o.material,count:o.isInstancedMesh?o.count:null,proof:false,epoch:-1,worldBounds:g.clone().applyMatrix4(o.matrixWorld),tris:(o.geometry.index?.count??o.geometry.attributes.position.count)/3*(o.isInstancedMesh?o.count:1)});});}
 stats.eligible=entries.length;
 function end(){for(const o of hidden)o.visible=true;hidden.length=0;}
 function begin(camera,enabled=true,shadowRefresh=false){
  end();stats.hidden=stats.hiddenTriangles=stats.shadowDeferred=stats.staleSkipped=0;if(!enabled)return;const e=mixed.localPoint(...camera.position.toArray()),inside=e[0]>-11.5&&e[0]<11.5&&e[2]>-8.5&&e[2]<8.5&&e[0]-e[2]<15.4&&e[1]>.2&&e[1]<13.0;const nearby=outdoorRange>0&&e[1]>.2&&e[1]<18&&e[0]>-12-outdoorRange&&e[0]<12+outdoorRange&&e[2]>-9-outdoorRange&&e[2]<9+outdoorRange;if(eyeAllowed?!eyeAllowed(e):!inside&&!nearby){stats.eyeRejected++;return;}
  const moved=!last.equals(camera.position);if(moved){last.copy(camera.position);stats.proofs++;proofEpoch++;if(!inside)stats.outdoorProofs++;if(!frustumProofs)for(const row of entries){row.proof=mxPortalOccluded(e,row.b,occluders,partitionGroups);stats.targetProofs++;}}
  if(frustumProofs){camera.updateMatrixWorld();proofFrustum.setFromProjectionMatrix(proofMatrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));}
  for(const row of entries){const o=row.o;if(!o.visible||o.layers.mask!==1||!o.parent)continue;
   if(frustumProofs){if(!proofFrustum.intersectsBox(row.worldBounds)){stats.frustumDeferred++;continue;}if(row.epoch!==proofEpoch){row.epoch=proofEpoch;row.proof=mxPortalOccluded(e,row.b,occluders,partitionGroups);stats.targetProofs++;}else stats.proofCacheHits++;}
   if(!row.proof)continue;if(o.geometry!==row.geometry||o.material!==row.material||(o.isInstancedMesh&&o.count!==row.count)||!o.matrixWorld.equals(row.matrix)||o.material.transparent||o.material.transmission>0||o.material.alphaTest>0||o.material.alphaHash){stats.staleSkipped++;continue;}if(shadowRefresh&&o.castShadow){stats.shadowDeferred++;continue;}let active=true;for(let p=o.parent;p;p=p.parent)if(!p.visible){active=false;break;}if(!active)continue;o.visible=false;hidden.push(o);stats.hidden++;stats.hiddenTriangles+=row.tris;}
 }
 return {stats,begin,end,setFrustumProofs(v){frustumProofs=!!v;last.set(Infinity,Infinity,Infinity);},dispose(){end();entries.length=0;}};
}

// Merge only an explicit list of fixed, unnamed opaque visual children of the same
// moving parent. Never merge a moving child, a pick target, or transparent glazing.
// No gameplay IDs are changed. Caller owns merged geometry and original disposal.
export function mergeFixedHardware(T,parent,sources,merge,own){
 const groups=new Map(),stats={source:0,batches:0,saved:0,triangles:0};
 for(const o of sources){if(o.parent!==parent||!o.isMesh||o.name||o.children.length||o.isInstancedMesh||o.isSkinnedMesh||!o.visible||o.layers.mask!==1||o.userData.action||Array.isArray(o.material)||!o.material||o.material.transparent||o.material.transmission>0||o.material.alphaTest>0||o.material.alphaHash||o.customDepthMaterial||o.customDistanceMaterial||o.renderOrder!==0||o.geometry.morphAttributes.position?.length)continue;
 const key=[o.material.uuid,o.castShadow,o.receiveShadow].join(':');if(!groups.has(key))groups.set(key,[]);groups.get(key).push(o);}
 for(const list of groups.values()){if(list.length<2)continue;const gs=list.map(o=>{o.updateMatrix();return o.geometry.clone().applyMatrix4(o.matrix);});let g;try{g=merge(gs,false);}finally{gs.forEach(v=>v.dispose());}if(!g)continue;g.computeBoundingSphere();g.computeBoundingBox();own(g);const o=new T.Mesh(g,list[0].material);o.name='VIS_PZ_MERGED_FIXED_HARDWARE';o.castShadow=list[0].castShadow;o.receiveShadow=list[0].receiveShadow;o.matrixAutoUpdate=false;parent.add(o);for(const x of list)parent.remove(x);stats.source+=list.length;stats.batches++;stats.saved+=list.length-1;stats.triangles+=(g.index?.count??g.attributes.position.count)/3;}
 return stats;
}

 // Deterministic CPU render-buffer residency. Only noncasters with an
 // explicit immutable source recipe qualify; collision and material owners
 // remain mounted. Synchronous restoration precedes any visible frame.
 export function createRecipeResidency(T,recipes,{distance=65,prefetch=48,prepareDistance=60,interval=500,maxEvictions=4,maxPending=2,request=()=>{},shadowRequired=null,shadowChanged=()=>{}}={}){
  const rows=[],seen=new Set(),frustum=new T.Frustum(),matrix=new T.Matrix4(),sphere=new T.Sphere();let next=-Infinity,closed=false;const jobs=new Set();
  const stats={eligible:0,resident:0,bytes:0,peakBytes:0,evicted:0,restored:0,evictedBytes:0,failures:0,pending:0,workerRestores:0,syncRestores:0,discarded:0,peakPending:0,shadowCandidates:0,shadowProtected:0};
  for(const {mesh,rebuild,prepare,replaceGeometry} of recipes){if(!mesh?.isMesh||mesh.castShadow&&!shadowRequired||mesh.isSkinnedMesh||mesh.isInstancedMesh||typeof rebuild!=='function'||seen.has(mesh)||!mesh.geometry?.boundingSphere)continue;seen.add(mesh);const g=mesh.geometry;if(g.userData.pzSharedAttributes)continue;const bytes=geometryStorage(g);if(!bytes)continue;rows.push({mesh,rebuild,prepare,replaceGeometry,bounds:g.boundingSphere.clone(),bytes,live:true,job:null,wanted:false,failed:false,layout:Object.entries(g.attributes).map(([k,a])=>[k,a.itemSize,a.count,a.array.constructor.name]),indices:g.index?.count??null,groups:JSON.stringify(g.groups)});stats.bytes+=bytes;if(mesh.castShadow)stats.shadowCandidates++;}
  stats.eligible=stats.resident=rows.length;stats.peakBytes=stats.bytes;
  function mount(r,g,worker=false){if(!g?.isBufferGeometry||geometryStorage(g)!==r.bytes||!g.boundingSphere||JSON.stringify(Object.entries(g.attributes).map(([k,a])=>[k,a.itemSize,a.count,a.array.constructor.name]))!==JSON.stringify(r.layout)||(g.index?.count??null)!==r.indices||JSON.stringify(g.groups)!==r.groups)throw Error('Recipe geometry mismatch');const old=r.mesh.geometry;r.replaceGeometry?.(old,g);r.mesh.geometry=g;old.dispose();r.mesh.visible=true;r.live=true;r.job=null;stats.resident++;stats.restored++;stats[worker?'workerRestores':'syncRestores']++;stats.bytes+=r.bytes;stats.peakBytes=Math.max(stats.peakBytes,stats.bytes);if(r.mesh.castShadow)shadowChanged();}
  function restore(r){let g;try{g=r.rebuild();mount(r,g);}catch(e){g?.dispose();stats.failures++;throw e;}}
  function queue(r){const token={};r.job=token;jobs.add(token);stats.pending=jobs.size;stats.peakPending=Math.max(stats.peakPending,jobs.size);Promise.resolve().then(()=>r.prepare()).then(g=>{if(closed||r.live||r.job!==token||!r.wanted){g.dispose();stats.discarded++;return;}try{mount(r,g,true);request();}catch(e){g.dispose();r.failed=true;stats.failures++;}}).catch(()=>{if(!closed&&r.job===token){r.failed=true;stats.failures++;}}).finally(()=>{jobs.delete(token);if(r.job===token)r.job=null;stats.pending=jobs.size;});}
  function update(camera,now,enabled=true){if(closed)return;camera.updateMatrixWorld();frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));const scan=now>=next;if(scan)next=now+interval;let evictions=0;stats.shadowProtected=0;
   for(const r of rows){r.mesh.updateWorldMatrix(true,false);sphere.copy(r.bounds).applyMatrix4(r.mesh.matrixWorld);const d=camera.position.distanceTo(sphere.center)-sphere.radius,visible=frustum.intersectsSphere(sphere),shadow=r.mesh.castShadow&&(!shadowRequired||shadowRequired(sphere)),required=!enabled||visible||d<prefetch||shadow;if(shadow)stats.shadowProtected++;r.wanted=required||d<prepareDistance;if(!r.wanted)r.failed=false;
    if(!r.live&&required)restore(r);else if(!r.live&&r.wanted&&r.prepare&&!r.job&&!r.failed&&jobs.size<maxPending)queue(r);else if(r.live&&enabled&&scan&&evictions<maxEvictions&&!r.wanted&&d>distance&&r.mesh.visible){const old=r.mesh.geometry;const empty=new T.BufferGeometry();r.replaceGeometry?.(old,empty);r.mesh.geometry=empty;r.mesh.visible=false;r.live=false;old.dispose();stats.resident--;stats.bytes-=r.bytes;stats.evicted++;stats.evictedBytes+=r.bytes;evictions++;if(r.mesh.castShadow)shadowChanged();}}
  }
  return {stats,owns:mesh=>seen.has(mesh),update,dispose(){closed=true;rows.length=0;seen.clear();}};
 }

// Build conservative independent light frusta without mutating the renderer's
// live shadow cameras. Unknown shadow projection types protect all casters.
export function createShadowResidencyGuard(T,scene){
 const views=[],eye=new T.Vector3(),target=new T.Vector3(),matrix=new T.Matrix4();let uncertain=true;
 function update(enabled=true){views.length=0;uncertain=false;if(!enabled)return;
  scene.traverseVisible(light=>{if(!light.isLight||!light.castShadow)return;
   if((!light.isDirectionalLight&&!light.isSpotLight)||!light.shadow?.camera||!light.target){uncertain=true;return;}
   try{light.updateWorldMatrix(true,false);light.target.updateWorldMatrix(true,false);eye.setFromMatrixPosition(light.matrixWorld);target.setFromMatrixPosition(light.target.matrixWorld);
    if(![...eye.toArray(),...target.toArray()].every(Number.isFinite)||eye.distanceToSquared(target)<1e-8){uncertain=true;return;}
    const c=light.shadow.camera.clone();c.position.copy(eye);c.lookAt(target);if(light.isSpotLight){c.fov=2*light.angle*180/Math.PI*(light.shadow.focus??1);c.aspect=light.shadow.mapSize.x/light.shadow.mapSize.y;c.far=light.distance||c.far;}
    c.updateProjectionMatrix();c.updateMatrixWorld(true);matrix.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse);
    if(!matrix.elements.every(Number.isFinite)){uncertain=true;return;}views.push(new T.Frustum().setFromProjectionMatrix(matrix));
   }catch{uncertain=true;}
  });
 }
 return {update,required:sphere=>uncertain||views.some(f=>f.intersectsSphere(sphere)),status:()=>({views:views.length,uncertain})};
}


// QA-only attribution of actual WebGLRenderer submissions. No extra draws,
// visibility changes, or permanent hooks. Auxiliary cameras include shadow passes.
export function captureDrawAttribution(renderer,camera,roots,draw,{details=false}={}){
 const original=renderer.renderBufferDirect,owners=new WeakMap(),buckets=new Map();
 const owner=o=>{let p=o;while(p){if(roots.has(p))return roots.get(p);p=p.parent;}return 'other';};
 renderer.renderBufferDirect=function(c,s,g,m,o,group){
  const stats=this.info.render,beforeCalls=stats.calls,beforeTriangles=stats.triangles;
  const result=original.call(this,c,s,g,m,o,group);
  const calls=stats.calls-beforeCalls,triangles=stats.triangles-beforeTriangles;
  if(calls>0){let name=owners.get(o);if(name===undefined){name=owner(o);owners.set(o,name);}
   const pass=c===camera?'main':'auxiliary',key=pass+':'+name;let row=buckets.get(key);
   if(!row){row={pass,asset:name,calls:0,triangles:0};buckets.set(key,row);}
   row.calls+=calls;row.triangles+=triangles;if(details){row.materials??=new Set();row.geometries??=new Set();row.materials.add(m);row.geometries.add(g);}
  }return result;
 };
 try{draw();}finally{renderer.renderBufferDirect=original;}
 return [...buckets.values()].map(row=>details?{...row,materials:row.materials?.size??0,geometries:row.geometries?.size??0}:row).sort((a,b)=>b.calls-a.calls||b.triangles-a.triangles);
}


// A11 authored static wall boxes are already split around every opening.
// Never infer a solid wall from a building envelope or a closed door.
export function a11PortalOccluders(descriptors){
 const partitions=[];
 for(const c of descriptors??[]){
  if(c.type!=='static'||!['COL_facade','COL_partition'].includes(c.name)||c.object)continue;
  const p=c.center,h=c.halfExtents;
  if(!Array.isArray(p)||!Array.isArray(h)||p.length!==3||h.length!==3||!p.every(Number.isFinite)||!h.every(v=>Number.isFinite(v)&&v>0))continue;
  const axis=h[0]<.15&&h[2]>.2?0:h[2]<.15&&h[0]>.2?2:-1;
  if(axis<0||h[1]<.2)continue;
  const u=axis===0?2:0;
  partitions.push([axis,p[axis],p[u]-h[u],p[u]+h[u],p[1]-h[1],p[1]+h[1]]);
 }
 return {walls:[],slabs:[],partitions};
}
export function createA11PortalCull(T,house,{range=120,frustumProofs=false}={}){
 const roots=Object.entries(house.model.zones).filter(([k])=>k.startsWith('Interior_')).map(([,r])=>r);
 const excluded=new Set([...house.model.moves.map(m=>m.root),...house.model.circuits.flatMap(c=>c.fixtures??[])]);
 const candidateAllowed=o=>{for(let p=o;p&&p!==house.group;p=p.parent){if(excluded.has(p)||p.userData.action||p.userData.hvrVisual||p.isLOD)return false;}return true;};
 return createMXPortalCull(T,{localPoint:house.local,model:house.model},roots,{
  customOccluders:a11PortalOccluders(house.colliderDescriptors),frustumProofs,
  // Cover the authored 100 m district, not just the house parcel. The
  // exact wall projection still decides visibility; proximity is not proof.
  eyeAllowed:e=>e.every(Number.isFinite)&&Math.abs(e[0])<range&&Math.abs(e[2])<range&&e[1]>-5&&e[1]<40,
  candidateAllowed
 });
}


// A09 wall pieces are already split around every authored aperture. Only
// solid, axis-aligned masonry/plaster boxes are eligible, never glazing,
// collision-only rails, doors, furniture proxies or the slab stair opening.
export function a09PortalOccluders(model){
 const partitions=[];
 for(const c of model.colliders??[]){
  if(!['plaster','stone','stucco'].includes(c.mat)||c.walkable||!Number.isFinite(c.h)||c.h<.4||Math.abs(c.yaw??0)>1e-8)continue;
  if(![c.x,c.y,c.z,c.w,c.h,c.d].every(Number.isFinite))continue;
  const axis=c.w>0&&c.w<=.25&&c.d>.4?0:c.d>0&&c.d<=.25&&c.w>.4?2:-1;
  if(axis<0)continue;
  const u=axis===0?c.z:c.x,d=axis===0?c.d:c.w;
  partitions.push([axis,axis===0?c.x:c.z,u-d/2,u+d/2,c.y-c.h/2,c.y+c.h/2]);
 }
 return {walls:[],slabs:[],partitions};
}
export function createA09PortalCull(T,apartment,rows,toLocal,{frustumProofs=false}={}){
 const roots=rows.filter(r=>r.id.startsWith('A09:')).map(r=>r.object);
 const complete=()=>apartment.group.visible&&apartment.group.children.filter(o=>o.name.startsWith('VIS_LEVEL_')).every(o=>o.visible);
 const pilot=createMXPortalCull(T,{localPoint:toLocal,model:apartment.model},roots,{
  customOccluders:a09PortalOccluders(apartment.model),frustumProofs,
  eyeAllowed:e=>complete()&&e.every(Number.isFinite)&&Math.abs(e[0])<120&&Math.abs(e[2])<120&&e[1]>-5&&e[1]<40,
  candidateAllowed:o=>{for(let p=o;p&&p!==apartment.group;p=p.parent)if(p.userData.action||p.isSkinnedMesh||p.userData.pzDynamicInstanceSet)return false;return true;}
 });
 return pilot;
}

// Snapshot only on explicit diagnostic requests. Shared objects are counted once
// globally, but per-owner sets are inclusive and must not be summed.
export function captureResourceInventory(T,scene,roots,renderer,visitDetached=null){
 const all={geometries:new Set(),materials:new Set(),textures:new Set(),buffers:new Set(),nodes:0},owners=new Map(),seenNodes=new Set();
 const entry=id=>{if(!owners.has(id))owners.set(id,{geometries:new Set(),materials:new Set(),textures:new Set(),buffers:new Set(),nodes:0});return owners.get(id);};
 const owner=o=>{for(let p=o;p;p=p.parent)if(roots.has(p))return roots.get(p);return 'other';};
 function tex(t,r){if(t?.isTexture){r.textures.add(t);all.textures.add(t);}}
 function inspect(o,forced){if(seenNodes.has(o))return;seenNodes.add(o);const r=entry(forced??owner(o));r.nodes++;all.nodes++;
  if(o.geometry){const g=o.geometry;r.geometries.add(g);all.geometries.add(g);for(const a of [...Object.values(g.attributes),g.index,o.instanceMatrix,o.instanceColor].filter(Boolean)){const b=a.isInterleavedBufferAttribute?a.data:a;r.buffers.add(b);all.buffers.add(b);}}
  for(const m of Array.isArray(o.material)?o.material:[o.material,o.customDepthMaterial,o.customDistanceMaterial]){if(!m)continue;r.materials.add(m);all.materials.add(m);for(const t of Object.values(m))tex(t,r);for(const u of Object.values(m.uniforms??{}))for(const t of Array.isArray(u?.value)?u.value:[u?.value])tex(t,r);}
 }
 scene.traverse(o=>inspect(o));visitDetached?.(root=>root.traverse(o=>inspect(o,'detached')));for(const t of [scene.environment,scene.background])tex(t,entry('sky/environment'));
 const summarize=r=>{let textureBytes=0,unknownTextures=0;for(const t of r.textures){const n=estimateTextureBytes(T,t);if(n===null)unknownTextures++;else textureBytes+=n;}return {nodes:r.nodes,geometries:r.geometries.size,materials:r.materials.size,textures:r.textures.size,geometryBufferBytes:[...r.buffers].reduce((n,b)=>n+(b.array?.byteLength??0),0),estimatedTextureBytes:textureBytes,unknownTextures};};
 return {global:summarize(all),owners:Object.fromEntries([...owners].map(([id,r])=>[id,summarize(r)])),renderer:{...renderer.info.memory,programs:renderer.info.programs?.length??null},limits:'CPU buffer payload and texture size estimates, not actual allocated GPU VRAM. Inclusive owner totals overlap. Detached roots may lack original attribution. Render targets and driver overhead excluded.'};
}

// Transform final merged slices instead of cloning each source geometry.
export function mergeTransformedHouse(T,mergeGeometries,meshes,inv,{fast=true}={}){
 const rel=new T.Matrix4(),normalMatrix=new T.Matrix3(),gs=meshes.map(o=>o.geometry);
 const standard=a=>a&&a.isBufferAttribute&&!a.isInterleavedBufferAttribute&&!a.isFloat16BufferAttribute&&a.array instanceof Float32Array&&!a.normalized&&a.itemSize===3;
 const supported=fast&&gs.every(g=>!Object.keys(g.morphAttributes).length&&!g.attributes.tangent&&standard(g.attributes.position)&&(!g.attributes.normal||standard(g.attributes.normal))&&Object.values(g.attributes).every(a=>a.isBufferAttribute&&!a.isInterleavedBufferAttribute&&!a.isFloat16BufferAttribute&&a.count===g.attributes.position.count));
 if(supported){
  const merged=mergeGeometries(gs,false);if(!merged)return null;
  let offset=0;for(const o of meshes){const count=o.geometry.attributes.position.count,end=offset+count;rel.copy(inv).multiply(o.matrixWorld);
   const slice=a=>new T.BufferAttribute(a.array.subarray(offset*3,end*3),3);
   slice(merged.attributes.position).applyMatrix4(rel);
   if(merged.attributes.normal)slice(merged.attributes.normal).applyNormalMatrix(normalMatrix.getNormalMatrix(rel));
   offset=end;
  }
  return merged;
 }
 const copies=meshes.map(o=>{const g=o.geometry.clone();rel.copy(inv).multiply(o.matrixWorld);g.applyMatrix4(rel);return g;});
 try{return mergeGeometries(copies,false);}finally{copies.forEach(g=>g.dispose());}
}
/* Batches visibility-compatible static meshes; all pivots, transparent meshes, light fixtures,
 * and per-object events are excluded. Exact materials, UV/normal data and triangle topology. */
export function batchStaticHouse(T,mergeGeometries,house,{fast=true,singleMaterialGroups=true}={}){
 const dynamic=new Set(house.moves.map(o=>o.root)),fixtures=new Set(house.circuits.flatMap(c=>c.fixtures||[]));
 let removed=0, added=0, retainedTriangles=0,pairBatches=0,groupedSources=0;
 const ref=new Map();house.group.traverse(o=>{if(o.isMesh)ref.set(o.geometry,(ref.get(o.geometry)||0)+1);});
 const inv=new T.Matrix4(),pivot=new T.Vector3(),signatures=new WeakMap();
 house.group.updateMatrixWorld(true);
 for(const [name,zone] of Object.entries(house.zones)){
  if(!zone?.isObject3D||name==='LOD_proxy'||name==='Weathering')continue;
  const map=new Map(),zoneDet=zone.matrixWorld.determinant();if(!Number.isFinite(zoneDet)||zoneDet===0)continue;inv.copy(zone.matrixWorld).invert();
  function gather(node){
   for(const o of node.children){
    if(!o.visible||o.userData.hvrVisual||dynamic.has(o)||fixtures.has(o)||o.userData.action||o.isLOD||o.isSkinnedMesh||o.isInstancedMesh)continue;
    if(o.isMesh){
     const g=o.geometry,m=o.material;
     // Three renders a single-material mesh using the full draw range, regardless of its face groups.
     const count=g.index?.count??g.attributes.position?.count;
     if(!o.children.length&&o.frustumCulled&&!o.customDepthMaterial&&!o.customDistanceMaterial&&Math.sign(o.matrixWorld.determinant())===Math.sign(zoneDet)&&!Array.isArray(m)&&m&&!m.transparent&&!m.alphaHash&&!(m.transmission>0)&&!g.morphAttributes.position&&g.drawRange.start===0&&(g.drawRange.count===Infinity||g.drawRange.count===count)&&(singleMaterialGroups||!g.groups.some(q=>q.materialIndex!==0))&&o.renderOrder===0){
      pivot.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
      let signature=signatures.get(g);if(signature===undefined){signature=Object.entries(g.attributes).map(([k,v])=>[k,v.itemSize,v.normalized,v.array.constructor.name].join(':')).sort().join('|');signatures.set(g,signature);}
      const pos=Math.floor(pivot.x/6)+':'+Math.floor(pivot.z/6),key=[m.uuid,!!g.index,signature,o.castShadow,o.receiveShadow,o.layers.mask,pos].join('_');
      if(!map.has(key))map.set(key,[]);map.get(key).push(o);
     }
    }
    if(o.children.length)gather(o);
   }
  }
  gather(zone);
  for(const a of map.values())if(a.length>=2){
   const g=mergeTransformedHouse(T,mergeGeometries,a,inv,{fast});if(!g)continue;
   const first=a[0],o=new T.Mesh(g,first.material);o.name='VIS_OPT_A11_'+name+'_'+added;o.castShadow=first.castShadow;o.receiveShadow=first.receiveShadow;o.layers.mask=first.layers.mask;
   g.computeBoundingSphere();g.computeBoundingBox();zone.add(o);added++;if(a.length===2)pairBatches++;retainedTriangles+=(g.index?.count??g.attributes.position.count)/3;
   for(const old of a){if(old.geometry.groups.some(q=>q.materialIndex!==0))groupedSources++;old.removeFromParent();removed++;const q=old.geometry,n=ref.get(q)-1;ref.set(q,n);if(n===0)q.dispose();}
  }
 }
 return {removedMeshes:removed,addedBatches:added,retainedTriangles,pairBatches,groupedSources,savedSubmissions:removed-added};
}

/* Batches visibility-compatible static meshes; all pivots, transparent meshes, light fixtures,
 * and per-object events are excluded. Exact materials, UV/normal data and triangle topology. */
export function batchStaticHouse(T,mergeGeometries,house){
 const dynamic=new Set(house.moves.map(o=>o.root)),fixtures=new Set(house.circuits.flatMap(c=>c.fixtures||[]));
 let removed=0, added=0, retainedTriangles=0;
 const ref=new Map();house.group.traverse(o=>{if(o.isMesh)ref.set(o.geometry,(ref.get(o.geometry)||0)+1);});
 const rel=new T.Matrix4(),inv=new T.Matrix4(),pivot=new T.Vector3();
 house.group.updateMatrixWorld(true);
 for(const [name,zone] of Object.entries(house.zones)){
  if(!zone?.isObject3D||name==='LOD_proxy'||name==='Weathering')continue;
  const map=new Map();inv.copy(zone.matrixWorld).invert();
  function gather(node){
   for(const o of node.children){
    if(!o.visible||o.userData.hvrVisual||dynamic.has(o)||fixtures.has(o)||o.userData.action||o.isLOD||o.isSkinnedMesh||o.isInstancedMesh)continue;
    if(o.isMesh){
     const g=o.geometry,m=o.material;
     if(!Array.isArray(m)&&m&&!m.transparent&&!g.morphAttributes.position&&!g.groups.some(q=>q.materialIndex!==0)&&o.renderOrder===0){
      pivot.setFromMatrixPosition(o.matrixWorld).applyMatrix4(inv);
      const signature=Object.entries(g.attributes).map(([k,v])=>[k,v.itemSize,v.normalized,v.array.constructor.name].join(':')).sort().join('|');
      const pos=Math.floor(pivot.x/6)+':'+Math.floor(pivot.z/6),key=[m.uuid,!!g.index,signature,o.castShadow,o.receiveShadow,o.layers.mask,pos].join('_');
      if(!map.has(key))map.set(key,[]);map.get(key).push(o);
     }
    }
    if(o.children.length)gather(o);
   }
  }
  gather(zone);
  for(const a of map.values())if(a.length>=3){
   const gs=a.map(o=>{const g=o.geometry.clone();rel.copy(inv).multiply(o.matrixWorld);g.applyMatrix4(rel);return g;});
   const g=mergeGeometries(gs,false);gs.forEach(q=>q.dispose());if(!g)continue;
   const first=a[0],o=new T.Mesh(g,first.material);o.name='VIS_OPT_A11_'+name+'_'+added;o.castShadow=first.castShadow;o.receiveShadow=first.receiveShadow;o.layers.mask=first.layers.mask;
   g.computeBoundingSphere();g.computeBoundingBox();zone.add(o);added++;retainedTriangles+=(g.index?.count??g.attributes.position.count)/3;
   for(const old of a){old.removeFromParent();removed++;const q=old.geometry,n=ref.get(q)-1;ref.set(q,n);if(n===0)q.dispose();}
  }
 }
 return {removedMeshes:removed,addedBatches:added,retainedTriangles};
}

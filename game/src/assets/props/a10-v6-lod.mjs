// V6 GLB mesh-tier adapter, using the same geometry-only swapping contract as the candidate library.
export function makeLODResources(asset){
 const cache=new Map(),extra=new Set(),base=new Set();let dead=false;asset.scene.traverse(o=>{if(o.geometry)base.add(o.geometry);});
 function get(id){if(dead)return Promise.reject(Error('LOD source disposed'));if(!cache.has(id)){const p=asset.parser.getDependency('mesh',id).then(root=>{const list=[];root.traverse(o=>{if(o.isMesh){list.push(o.geometry);if(!base.has(o.geometry)){if(dead)o.geometry.dispose();else extra.add(o.geometry);}}});if(dead)throw Error('LOD source disposed');return list;});cache.set(id,p);p.catch(()=>{if(cache.get(id)===p)cache.delete(id);});}return cache.get(id);}
 return {get,dispose(){if(dead)return;dead=true;for(const g of extra)g.dispose();extra.clear();cache.clear();}};
}
export function makeV6LOD(asset,source,instance,resources){
 const map=asset.parser?.json?.extras?.pzLOD?.meshes??[],a=[],b=[],rows=[];source.traverse(o=>a.push(o));instance.traverse(o=>b.push(o));if(a.length!==b.length)return null;
 for(let i=0;i<a.length;i++){const s=a[i],o=b[i],r=asset.parser.associations.get(s);if(s.isMesh&&!s.isSkinnedMesh&&o.visible&&r?.meshes!==undefined&&map[r.meshes]?.length===3&&map[r.meshes].some(x=>x!==r.meshes))rows.push({o,original:o.geometry,mesh:r.meshes,primitive:r.primitives??0});}
 if(!rows.length)return null;let level=0,desired=0,epoch=0,dead=false;
 async function setLOD(t){if(dead)return false;if(!Number.isInteger(t)||t<0||t>2)throw Error('Invalid LOD');if(t===desired)return false;desired=t;const token=++epoch;if(t===level)return false;const snapshot=rows.slice();try{const gs=await Promise.all(snapshot.map(async r=>{const id=map[r.mesh][t];if(t===0||id===r.mesh)return r.original;const arr=await resources.get(id);if(!arr[r.primitive])throw Error('Missing LOD primitive');return arr[r.primitive];}));if(dead||token!==epoch)return false;snapshot.forEach((r,i)=>r.o.geometry=gs[i]);level=t;return true;}catch(e){if(token===epoch)desired=level;throw e;}}
 return {setLOD,get level(){return level;},get desired(){return desired;},dispose(){dead=true;epoch++;rows.length=0;}};
}
export function selectV6LOD(current,px){return current===0?(px<100?1:0):current===1?(px>125?0:px<35?2:1):(px>45?1:2);}

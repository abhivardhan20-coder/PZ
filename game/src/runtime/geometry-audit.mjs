// Three r170 upload contract. Cheap structural checks run once on startup;
// deep mode scans the backing arrays for non-finite values.
const typed=(a)=>ArrayBuffer.isView(a)&&typeof a.length==='number'&&a.BYTES_PER_ELEMENT>0&&typeof a[0]!=='bigint';
export function auditScene(scene,{deep=false}={}){
 const seen=new Set(),warn=[],checked=new WeakSet(),finiteChecked=new WeakMap(),indexMax=new WeakMap();
 const stats={meshes:0,uniqueGeometries:0,vertices:0,indexElements:0,instances:0,backingBytes:0,finiteScans:0,indexScans:0,indexReuses:0,deep};
 const errors=[];
 function testAttr(a,name,part,{requiredCount=0,position=false}={}){
  const b=a?.isInterleavedBufferAttribute?a.data:a,arr=b?.array,inter=!!a?.isInterleavedBufferAttribute;
  if(!a||(a.isBufferAttribute!==true&&!inter)||!typed(arr)){
   errors.push(part+': '+name+' must use a Three.js BufferAttribute with typed backing data');return null;
  }
  if(!Number.isInteger(a.itemSize)||a.itemSize<1||!Number.isInteger(a.count)||a.count<0||a.count<requiredCount||(!inter&&a.count*a.itemSize!==arr.length)||(position&&a.itemSize!==3)){
   errors.push(part+': invalid attribute count or item size on '+name);return null;
  }
  if(inter&&(!Number.isInteger(b.stride)||b.stride<a.itemSize||!Number.isInteger(a.offset)||a.offset<0||a.offset+a.itemSize>b.stride||a.count*b.stride!==arr.length)){
   errors.push(part+': invalid interleaved layout on '+name);return null;
  }
  if(!checked.has(arr)){checked.add(arr);stats.backingBytes+=arr.byteLength;}
  // Accounting and validity are independent. A backing array seen first as
  // a normal or other optional attribute must still be checked as position.
  if(deep||position){let invalid=finiteChecked.get(arr);
   if(invalid===undefined){invalid=-1;stats.finiteScans++;for(let i=0;i<arr.length;i++)if(!Number.isFinite(arr[i])){invalid=i;break;}finiteChecked.set(arr,invalid);}
   if(invalid>=0)errors.push(part+': non-finite '+name+' at element '+invalid);
  }
  return a;
 }
 const label=(o)=>o.name||o.parent?.name||o.type||'Unnamed renderable';
 scene.updateMatrixWorld(true);
 scene.traverse(o=>{
  if(!(o.isMesh||o.isLine||o.isPoints))return;
  stats.meshes++;
  const part=label(o),g=o.geometry;
  if(!g?.isBufferGeometry){errors.push(part+': no BufferGeometry');return;}
  if(o.matrixWorld.elements.some(v=>!Number.isFinite(v)))errors.push(part+': non-finite world transform');
  if(o.isInstancedMesh){
   if(!Number.isSafeInteger(o.count)||o.count<0)errors.push(part+': invalid instance count');
   stats.instances+=o.count;
   testAttr(o.instanceMatrix,'instanceMatrix',part,{requiredCount:o.count});
   if(o.instanceColor)testAttr(o.instanceColor,'instanceColor',part,{requiredCount:o.count});
  }
  if(seen.has(g))return;
  seen.add(g);stats.uniqueGeometries++;
  const p=testAttr(g.attributes.position,'position',part,{position:true});
  if(!p)return;
  stats.vertices+=p.count;
  for(const [name,a] of Object.entries(g.attributes))if(name!=='position') {
   testAttr(a,name,part,{requiredCount:a.isInstancedBufferAttribute||a.data?.isInstancedInterleavedBuffer?0:p.count});
   if(!a.isInstancedBufferAttribute&&!a.data?.isInstancedInterleavedBuffer&&a.count!==p.count)errors.push(part+': count mismatch on '+name);
  }
  if(g.index){
   const i=testAttr(g.index,'index',part);
   if(i){
    stats.indexElements+=i.count;
    const a=i.array;
    if(i.itemSize!==1||!([Uint8Array,Uint16Array,Uint32Array].some(C=>a instanceof C)))errors.push(part+': invalid index element type');
    else{
     // Reuse the maximum for shared index buffers, but validate against
     // each geometry's own vertex count. Only invalid inputs need a rescan
     // to identify the first offending element for the diagnostic.
     let max=indexMax.get(a);if(max===undefined){max=-1;stats.indexScans++;for(let j=0;j<a.length;j++)if(a[j]>max)max=a[j];indexMax.set(a,max);}else stats.indexReuses++;
     if(max>=p.count)for(let j=0;j<a.length;j++)if(a[j]>=p.count){errors.push(part+': index outside vertex range at element '+j);break;}
    }
   }
  }
  const available=g.index?.count??p.count,r=g.drawRange;
  if(!Number.isInteger(r.start)||r.start<0||r.start>available||!(r.count===Infinity||Number.isInteger(r.count)&&r.count>=0&&r.start+r.count<=available))errors.push(part+': invalid draw range');
  for(const x of g.groups)if(!Number.isInteger(x.start)||!Number.isInteger(x.count)||x.start<0||x.count<0||x.start+x.count>available)errors.push(part+': invalid material-group range');
  if(o.isMesh&&available%3!==0)warn.push(part+': incomplete triangle tail');
  if(g.boundingSphere&&(!Number.isFinite(g.boundingSphere.radius)||g.boundingSphere.radius<0||g.boundingSphere.center.toArray().some(v=>!Number.isFinite(v))))errors.push(part+': non-finite bounding sphere');
 });
 if(errors.length){const e=new Error('Geometry audit failed ('+errors.length+'): '+errors.slice(0,5).join('; '));e.details=errors;throw e;}
 return {...stats,warnings:warn};
}

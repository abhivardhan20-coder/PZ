// PZNA v1: immutable native typed-array geometry and animation descriptors.
// Does not depend on a renderer or any interchange-format loader.
const types = { i8:Int8Array, u8:Uint8Array, i16:Int16Array, u16:Uint16Array, u32:Uint32Array, f32:Float32Array };
const check = (ok, message) => { if (!ok) throw new Error('PZNA: '+message); };
export function parseNativeAsset(input) {
  const b = input instanceof Uint8Array ? input : new Uint8Array(input);
  const bytes = b.byteOffset % 4 ? b.slice() : b;
  check(bytes.length >= 8 && bytes[0] === 80 && bytes[1] === 90 && bytes[2] === 78 && bytes[3] === 65, 'invalid magic');
  const n = new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength).getUint32(4,true);
  check(n > 0 && n <= bytes.length-8, 'invalid descriptor length');
  const m = JSON.parse(new TextDecoder().decode(bytes.subarray(8,8+n))), start = Math.ceil((8+n)/4)*4;
  check(m.schema === 'pz-native-asset-v1' && m.units === 'metres', 'unsupported schema');
  for (const k of ['buffers','images','materials','meshes','nodes','skins','animations','roots']) check(Array.isArray(m[k]),'missing '+k);
  const range = r => Number.isSafeInteger(r.offset) && Number.isSafeInteger(r.bytes) && r.offset >= 0 && r.bytes > 0 && start+r.offset+r.bytes <= bytes.length;
  const arrays = m.buffers.map(r => {
    const T=types[r.type]; check(T && range(r) && Number.isSafeInteger(r.count) && r.count>0 && [1,2,3,4,16].includes(r.size) && r.bytes===r.count*r.size*T.BYTES_PER_ELEMENT && r.offset%T.BYTES_PER_ELEMENT===0,'invalid buffer');
    const a=new T(bytes.buffer,bytes.byteOffset+start+r.offset,r.count*r.size); check(T!==Float32Array || a.every(Number.isFinite),'non-finite values');return a;
  });
  const images=m.images.map(r=>{check(range(r)&&['image/png','image/jpeg','image/webp'].includes(r.mime),'invalid image');return bytes.subarray(start+r.offset,start+r.offset+r.bytes);});
  const exists=(a,i)=>Number.isInteger(i)&&i>=0&&i<a.length;
  const tuple=(a,n)=>Array.isArray(a)&&a.length===n&&a.every(Number.isFinite);
  for(const material of m.materials){check(tuple(material.color,3)&&tuple(material.emissive,3),'invalid material'); for(const t of Object.values(material.maps??{}))check(exists(images,t.image)&&tuple(t.offset,2)&&tuple(t.repeat,2),'invalid texture');}
  for(const mesh of m.meshes)for(const p of mesh.parts){
    check(exists(arrays,p.attributes.position),'missing position');const pos=m.buffers[p.attributes.position];check(pos.size===3,'invalid position');
    for(const i of Object.values(p.attributes))check(exists(arrays,i)&&m.buffers[i].count===pos.count,'attribute count');
    if(p.index!==null){check(exists(arrays,p.index),'missing index');const r=m.buffers[p.index];check(r.size===1&&['u8','u16','u32'].includes(r.type)&&!r.normalized&&r.count%3===0&&arrays[p.index].every(i=>i<pos.count),'invalid triangle index');}else check(pos.count%3===0,'invalid unindexed triangles');
    check(p.material===null||exists(m.materials,p.material),'invalid material index');
  }
  const parent=new Int32Array(m.nodes.length).fill(-1);
  m.nodes.forEach((node,i)=>{check(tuple(node.position,3)&&tuple(node.quaternion,4)&&tuple(node.scale,3)&&(!node.matrix||tuple(node.matrix,16)),'invalid node transform');check(node.mesh===null||exists(m.meshes,node.mesh),'invalid node mesh');check(node.skin===null||exists(m.skins,node.skin),'invalid node skin');for(const c of node.children){check(exists(m.nodes,c)&&c!==i&&parent[c]===-1,'invalid hierarchy');parent[c]=i;}});
  for(let i=0;i<parent.length;i++){let p=i;for(let j=0;p!==-1;j++){check(j<parent.length,'cyclic hierarchy');p=parent[p];}}
  check(new Set(m.roots).size===m.roots.length&&m.roots.every(i=>exists(m.nodes,i)&&parent[i]===-1),'invalid scene roots');
  for(const skin of m.skins){check(skin.joints.length>0&&new Set(skin.joints).size===skin.joints.length&&skin.joints.every(i=>exists(m.nodes,i)),'invalid joints');if(skin.inverse!==null)check(exists(arrays,skin.inverse)&&m.buffers[skin.inverse].size===16&&m.buffers[skin.inverse].count===skin.joints.length,'invalid inverse bind matrices');}
  for(const node of m.nodes)if(node.skin!==null){check(node.mesh!==null,'skin without mesh');for(const p of m.meshes[node.mesh].parts){const ji=p.attributes.skinIndex,wi=p.attributes.skinWeight;check(exists(arrays,ji)&&exists(arrays,wi)&&m.buffers[ji].size===4&&m.buffers[wi].size===4,'missing skin attributes');check(arrays[ji].every(i=>Number.isInteger(i)&&i<m.skins[node.skin].joints.length&&i>=0),'joint index out of range');const w=arrays[wi],r=m.buffers[wi],div=r.normalized?({u8:255,u16:65535}[r.type]??1):1;for(let i=0;i<w.length;i+=4){const sum=(w[i]+w[i+1]+w[i+2]+w[i+3])/div;check(w[i]>=0&&w[i+1]>=0&&w[i+2]>=0&&w[i+3]>=0&&Math.abs(sum-1)<.025,'skin weights');}}}
  for(const clip of m.animations)for(const t of clip.tracks){check(exists(m.nodes,t.node)&&exists(arrays,t.times)&&exists(arrays,t.values)&&['position','quaternion','scale'].includes(t.property)&&['linear','step'].includes(t.interpolation),'invalid animation');const a=m.buffers[t.times],v=m.buffers[t.values],times=arrays[t.times];check(a.size===1&&a.type==='f32'&&v.type==='f32'&&v.size===(t.property==='quaternion'?4:3)&&a.count===v.count&&times[0]>=0&&times.every((x,i)=>i===0||x>times[i-1]),'invalid animation samples');}
  return {meta:m,arrays,images};
}
export async function loadNativeAsset(T,input,{decodeImage}={}) {
  const {meta:m,arrays,images}=parseNativeAsset(input), textures=new Map(), materials=new Map(), geometries=new Map(), skeletons=new Set(), imagePromises=new Map();
  const dispose=()=>{for(const t of textures.values())t.dispose();for(const a of materials.values())a.dispose();for(const g of geometries.values())g.dispose();for(const s of skeletons)s.dispose();};
  const image=async i=>{if(!imagePromises.has(i))imagePromises.set(i,Promise.resolve().then(async()=>{if(decodeImage)return decodeImage(images[i],m.images[i].mime);const url=URL.createObjectURL(new Blob([images[i]],{type:m.images[i].mime}));try{const t=await new T.TextureLoader().loadAsync(url);const img=t.image;t.dispose();return img;}finally{URL.revokeObjectURL(url);}}));return imagePromises.get(i);};
  const wraps={33071:T.ClampToEdgeWrapping,33648:T.MirroredRepeatWrapping,10497:T.RepeatWrapping},filters={9728:T.NearestFilter,9729:T.LinearFilter,9984:T.NearestMipmapNearestFilter,9985:T.LinearMipmapNearestFilter,9986:T.NearestMipmapLinearFilter,9987:T.LinearMipmapLinearFilter};
  async function getTexture(info,srgb){const key=JSON.stringify([info,srgb]);if(textures.has(key))return textures.get(key);const img=await image(info.image);const t=new T.Texture(img);t.flipY=false;t.colorSpace=srgb?T.SRGBColorSpace:T.NoColorSpace;t.channel=info.channel;t.wrapS=wraps[info.wrapS];t.wrapT=wraps[info.wrapT];t.magFilter=filters[info.mag];t.minFilter=filters[info.min];t.offset.fromArray(info.offset);t.repeat.fromArray(info.repeat);t.rotation=info.rotation;t.needsUpdate=true;textures.set(key,t);return t;}
  async function material(index,vertexColors){const key=index+':'+vertexColors;if(materials.has(key))return materials.get(key);const p=index===null?{color:[1,1,1],emissive:[0,0,0],opacity:1,metalness:0,roughness:1,side:'front',alpha:'OPAQUE',maps:{}}:m.materials[index];const params={name:p.name??'',color:new T.Color().fromArray(p.color),emissive:new T.Color().fromArray(p.emissive),opacity:p.opacity,metalness:p.metalness,roughness:p.roughness,side:p.side==='double'?T.DoubleSide:T.FrontSide,transparent:p.alpha==='BLEND',depthWrite:p.alpha!=='BLEND',alphaTest:p.alpha==='MASK'?p.alphaTest:0,emissiveIntensity:p.emissiveIntensity??1,vertexColors};const physical=['transmission','thickness','ior','clearcoat'].some(k=>k in p);for(const k of ['aoMapIntensity','bumpScale','transmission','thickness','attenuationDistance','ior','clearcoat','clearcoatRoughness'])if(k in p)params[k]=p[k];if(p.attenuationColor)params.attenuationColor=new T.Color().fromArray(p.attenuationColor);if(p.normalScale!==undefined)params.normalScale=new T.Vector2(p.normalScale,p.normalScale);for(const [slot,info] of Object.entries(p.maps))params[slot]=await getTexture(info,slot==='map'||slot==='emissiveMap');const mat=physical?new T.MeshPhysicalMaterial(params):new T.MeshStandardMaterial(params);materials.set(key,mat);return mat;}
  const joints=new Set(m.skins.flatMap(s=>s.joints));
  try {
    const nodes=m.nodes.map((n,i)=>{const o=joints.has(i)?new T.Bone():new T.Group();o.name='pzna_'+i;o.userData.sourceName=n.name;if(n.metadata)o.userData.sourceMetadata=n.metadata;if(n.matrix)new T.Matrix4().fromArray(n.matrix).decompose(o.position,o.quaternion,o.scale);else{o.position.fromArray(n.position);o.quaternion.fromArray(n.quaternion);o.scale.fromArray(n.scale);}return o;});
    m.nodes.forEach((n,i)=>n.children.forEach(c=>nodes[i].add(nodes[c])));const scene=new T.Group();scene.name=m.id;for(const r of m.roots)scene.add(nodes[r]);
    const attr=i=>new T.BufferAttribute(arrays[i],m.buffers[i].size,m.buffers[i].normalized);
    const skins=m.skins.map(s=>{const bones=s.joints.map(i=>nodes[i]),inverses=s.inverse===null?undefined:bones.map((_,i)=>new T.Matrix4().fromArray(arrays[s.inverse],i*16));const sk=new T.Skeleton(bones,inverses);skeletons.add(sk);return sk;});
    for(let i=0;i<nodes.length;i++){const n=m.nodes[i];if(n.mesh===null)continue;for(const [j,p] of m.meshes[n.mesh].parts.entries()){const key=n.mesh+':'+j;let g=geometries.get(key);if(!g){g=new T.BufferGeometry();for(const [name,idx] of Object.entries(p.attributes))g.setAttribute(name,attr(idx));if(p.index!==null)g.setIndex(attr(p.index));if(!g.hasAttribute('normal'))g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();geometries.set(key,g);}const mat=await material(p.material,'color' in p.attributes),mesh=n.skin===null?new T.Mesh(g,mat):new T.SkinnedMesh(g,mat);mesh.name='pzna_mesh_'+i+'_'+j;nodes[i].add(mesh);if(n.skin!==null){mesh.bind(skins[n.skin],new T.Matrix4());mesh.frustumCulled=false;}}}
    scene.updateMatrixWorld(true);for(let i=0;i<m.skins.length;i++)if(m.skins[i].inverse===null)skins[i].calculateInverses();
    const animations=m.animations.map(c=>new T.AnimationClip(c.name,-1,c.tracks.map(t=>{const Track=t.property==='quaternion'?T.QuaternionKeyframeTrack:T.VectorKeyframeTrack;return new Track(nodes[t.node].name+'.'+t.property,arrays[t.times],arrays[t.values],t.interpolation==='step'?T.InterpolateDiscrete:T.InterpolateLinear);})));return {scene,animations,meta:m,dispose};
  }catch(e){dispose();throw e;}
}

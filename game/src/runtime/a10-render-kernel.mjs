// The exact A10 authored static emitter, shared by initial assembly and worker regeneration.
export function emitA10StaticBuckets(T,m,{scales,transparent,levels,oakRepeat,spatial=true,replaced=new Set(),boxGeometry,accept=()=>true}){
 const buckets=new Map();
 const add=(g,k)=>{let key=k;if(spatial&&!transparent.has(k)){g.computeBoundingBox();const b=g.boundingBox;if(b.max.y-b.min.y<=3.2){const y=Math.floor(((b.min.y+b.max.y)*.5-.6)/3.2);key=k+'|'+y;}}if(!accept(key)){g.dispose();return;}if(!buckets.has(key))buckets.set(key,{k,gs:[]});buckets.get(key).gs.push(g);};
 for(const b of m.boxes){if(replaced.has(b.id))continue;const g=boxGeometry(b.finishOverride??b.material,b.w,b.h,b.d,b.radius??0,b.form??'box');
  if(b.wallMitre&&(b.wallMitre.start||b.wallMitre.end)){const p=g.attributes.position;for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i);if(z>0)p.setX(i,x+(x<0?b.wallMitre.start:-b.wallMitre.end));}g.computeVertexNormals();}
  if(b.interiorFinish&&g.index){const src=g.index.array,n=g.attributes.normal,outer=[],inner=[];for(let j=0;j<src.length;j+=3){const ids=[src[j],src[j+1],src[j+2]];(ids.every(i=>n.getZ(i)>.999)?inner:outer).push(...ids);}if(inner.length){const face=g.clone();face.setIndex(inner);g.setIndex(outer);const uv=face.attributes.uv,p=face.attributes.position,r=scales[b.interiorFinish];for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i)/r,p.getY(i)/r);face.rotateY(b.yaw);face.translate(b.x,b.y,b.z);add(face,b.interiorFinish);}}
  if(b.tilt)g.rotateX(b.tilt);g.rotateY(b.yaw);g.translate(b.x,b.y,b.z);
  let key=b.finishOverride??b.material;if(key==='lampShade'){const level=b.y>=10.2?3:b.y>=7?2:b.y>=3.8?1:0;if(level)key+='L'+level;}add(g,key);}
 // Aggregate triangle-soup by the same material/height bin rather than constructing
 // thousands of individual BufferGeometry objects for the curtain and roof triangles.
 const rawTriBins=new Map();
 for(const r of m.tris){const v=r.p,t=scales[r.material],ys=v.map(p=>p[1]),min=Math.min(...ys),max=Math.max(...ys),key=spatial&&!transparent.has(r.material)&&max-min<=3.2?r.material+'|'+Math.floor(((min+max)*.5-.6)/3.2):r.material;let bin=rawTriBins.get(key);if(!bin){bin={k:r.material,p:[],uv:[]};rawTriBins.set(key,bin);}for(let i=0;i<v.length;i++){const [x,y,z]=v[i];bin.p.push(x,y,z);const q=r.uvMeters?.[i]??[x,z+y*.54];bin.uv.push(q[0]/t,q[1]/t);}}
 for(const [key,v] of rawTriBins){if(!accept(key))continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(v.uv,2));g.computeVertexNormals();g.setIndex(Array.from({length:v.p.length/3},(_,i)=>i));if(!buckets.has(key))buckets.set(key,{k:v.k,gs:[]});buckets.get(key).gs.push(g);}
 const outline=(p,h)=>{const q=h?new T.Path():new T.Shape();p.forEach(([x,z],i)=>i?q.lineTo(x,-z):q.moveTo(x,-z));q.closePath();return q;};
 for(const f of m.floors){
  const sh=outline(f.p,false);sh.holes=f.holes.map(p=>outline(p,true));const a=new T.ExtrudeGeometry(sh,{depth:f.h,bevelEnabled:false});
  a.rotateX(-Math.PI/2);a.translate(0,f.y,0);
  const g=a.index?a:a.clone(),n=g.attributes.position.count;
  if(!g.index)g.setIndex(Array.from({length:n},(_,i)=>i));if(g!==a)a.dispose();
  const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<n;i++)uv.setXY(i,p.getX(i)/1.6,p.getZ(i)/1.6);
  // Keep top floorboards, colour the true bottom face as a ceiling and leave the
  // perimeter/rim structural. No duplicate plane, new ceiling height or clipped void.
  if(f.finish||f.y>=3.5){
   const ix=g.index.array,side=[],top=[],bottom=[],nn=g.attributes.normal;
   for(let j=0;j<ix.length;j+=3){
    const ids=[ix[j],ix[j+1],ix[j+2]];
    if(f.finish&&ids.every(k=>nn.getY(k)>.90))top.push(...ids);
    else if(f.y>=3.5&&ids.every(k=>nn.getY(k)<-.90))bottom.push(...ids);
    else side.push(...ids);
   }
   function finishFace(ids,key,sgn){
    if(!ids.length)return;
    const s=new T.BufferGeometry(),out=[],norm=[],uv0=[],UV1=[],repeat=key.startsWith('boardFloor')?oakRepeat:1.7;
    for(const k of ids){
     const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
     out.push(x,y,z);norm.push(0,sgn,0);uv0.push(x/repeat,z/repeat);UV1.push((x+12)/24,(z+9)/18);
    }
    s.setAttribute('position',new T.Float32BufferAttribute(out,3));s.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    s.setAttribute('uv',new T.Float32BufferAttribute(uv0,2));if(key.startsWith('boardFloor'))s.setAttribute('uv1',new T.Float32BufferAttribute(UV1,2));
    s.setIndex(Array.from({length:out.length/3},(_,i)=>i));add(s,key);
   }
   const i=levels.findIndex(y=>Math.abs(y-(f.y+f.h))<.001),face=i>1?'boardFloorL'+i:f.finish;
   g.setIndex(side);finishFace(top,face,1);finishFace(bottom,'ceilingFinish',-1);
  }
  add(g,f.material);
 }

 return buckets;
}
// Same indexed, non-morph static subset of the vendor merge operation.
export function mergeA10Static(T,gs){
 if(!gs.length||gs.some(g=>!g.index||Object.keys(g.morphAttributes).length))throw Error('Invalid A10 static input');
 const first=gs[0],names=Object.keys(first.attributes),g=new T.BufferGeometry(),indices=[];let base=0;
 for(const p of gs){if(Object.keys(p.attributes).length!==names.length)throw Error('Attribute count mismatch');for(let i=0;i<p.index.count;i++)indices.push(p.index.getX(i)+base);base+=p.attributes.position.count;}
 g.setIndex(indices);for(const name of names){const a=first.attributes[name],parts=gs.map(x=>x.attributes[name]);if(parts.some(p=>!p||p.array.constructor!==a.array.constructor||p.itemSize!==a.itemSize||p.normalized!==a.normalized||p.isInterleavedBufferAttribute))throw Error('Attribute mismatch '+name);
 const data=new a.array.constructor(parts.reduce((n,p)=>n+p.array.length,0));let off=0;for(const p of parts){data.set(p.array,off);off+=p.array.length;}g.setAttribute(name,new T.BufferAttribute(data,a.itemSize,a.normalized));}return g;
}
export function regenerateA10Static(T,primitive,compact,spec){
 const {model,scales,levels,oakRepeat,spatial,replaced,transparent,keys,compactEnabled}=spec;
 if(!Array.isArray(keys)||!keys.length||keys.length>32||!['boxes','tris','floors'].every(k=>Array.isArray(model?.[k])&&model[k].length<50000))throw Error('Invalid A10 recipe');
 const wanted=new Set(keys),buckets=emitA10StaticBuckets(T,model,{scales,levels,oakRepeat,spatial,replaced:new Set(replaced),transparent:new Set(transparent),accept:k=>wanted.has(k),boxGeometry:(k,w,h,d,r=0,form='box')=>primitive(T,w,h,d,r,scales[k],form)});
 let g;try{g=mergeA10Static(T,keys.flatMap(k=>{if(!buckets.has(k))throw Error('Missing source bin '+k);return buckets.get(k).gs;}));if(compactEnabled){const c=compact(T,g);if(c!==g){g.dispose();g=c;}}g.computeBoundingSphere();return g;}finally{for(const b of buckets.values())for(const p of b.gs)p.dispose();}
}
export function packA10Static(T,primitive,compact,spec){const g=regenerateA10Static(T,primitive,compact,spec);try{return {attributes:Object.entries(g.attributes).map(([name,a])=>({name,itemSize:a.itemSize,array:a.array,normalized:a.normalized})),index:g.index?.array??null};}finally{g.dispose();}}

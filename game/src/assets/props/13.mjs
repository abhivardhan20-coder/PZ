async function preloadStreet({GLTFLoader,bytes}){if(!GLTFLoader||!bytes)throw Error('GLTFLoader and decoded GLB bytes required');return new GLTFLoader().parseAsync(bytes instanceof ArrayBuffer?bytes:bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'');}
function createStreetLibrary(T,asset,parts){
 const cache=new Map(),owned=new Set(),src=new Map(),mats=new Map(),sourceMaterials=new Map();let disposed=false;
 const materials={steel:[0x626e69,.58,.65],paint:[0x635d47,.69,.36],rubber:[0x292c29,.91,0],galv:[0x909b96,.58,.7],yellow:[0xc3a043,.64,.22],black:[0x363c37,.77,.15],wood:[0x756047,.87,0]};
 const hash=s=>{let x=2166136261;for(const ch of String(s))x=Math.imul(x^ch.charCodeAt(0),16777619);return (x>>>0)/4294967296};
 for(const p of parts){let g=asset.scene.getObjectByName(p.name);if(!g)throw Error('Missing '+p.name);src.set(p.name,g);}
 function mat(k,condition,wet){let key=[k,condition,wet].join(':');if(mats.has(key))return mats.get(key);let [c,r,m]=materials[k],o=new T.MeshStandardMaterial({color:c,roughness:r*(1-.43*wet),metalness:m});if(condition==='worn')o.color.multiplyScalar(.82);owned.add(o);mats.set(key,o);return o;}
 function smat(m,condition,wet,kind){let key=[m.uuid,condition,wet,kind].join(':');if(sourceMaterials.has(key))return sourceMaterials.get(key);let a=m.clone();a.roughness=T.MathUtils.clamp((a.roughness??.75)*(1-.42*wet),.16,1);if(condition==='worn')a.color.multiplyScalar(.82);if(['hydrant','short_guardrail','mailbox'].includes(kind)){a.metalness=.32;a.roughness=.66*(1-.38*wet);}if(kind==='wood_concrete_bench'||kind==='square_planter')a.metalness=0;if(a.transparent&&kind!=='chain_link_fence'){a.alphaTest=.25;a.transparent=false;}owned.add(a);sourceMaterials.set(key,a);return a;}
 function add(g,geo,m,pos=[0,0,0],rot=[0,0,0]){const o=new T.Mesh(geo,m);o.position.set(...pos);o.rotation.set(...rot);g.add(o);owned.add(geo);return o;}
 function tube(g,m,a,b,r,s){let u=new T.Vector3(...a),v=new T.Vector3(...b),d=v.clone().sub(u);if(d.length()<1e-6)return;const o=add(g,new T.CylinderGeometry(r,r,d.length(),s,1),m,u.add(v).multiplyScalar(.5).toArray());o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize());return o;}
 function merge(g){g.updateMatrixWorld(true);let map=new Map();for(let o of [...g.children]){if(!o.isMesh)continue;let a=map.get(o.material)||{p:[],n:[],u:[],i:[],count:0};let x=o.geometry,pa=x.getAttribute('position'),na=x.getAttribute('normal'),ua=x.getAttribute('uv'),nm=new T.Matrix3().getNormalMatrix(o.matrix);for(let k=0;k<pa.count;k++){a.p.push(...new T.Vector3().fromBufferAttribute(pa,k).applyMatrix4(o.matrix).toArray());a.n.push(...new T.Vector3().fromBufferAttribute(na,k).applyNormalMatrix(nm).toArray());a.u.push(ua?.getX(k)??0,ua?.getY(k)??0);}if(x.index)for(let i of x.index.array)a.i.push(i+a.count);else for(let i=0;i<pa.count;i++)a.i.push(i+a.count);a.count+=pa.count;map.set(o.material,a);g.remove(o);owned.delete(x);x.dispose();}for(let [m,a] of map){let b=new T.BufferGeometry();b.setAttribute('position',new T.Float32BufferAttribute(a.p,3));b.setAttribute('normal',new T.Float32BufferAttribute(a.n,3));b.setAttribute('uv',new T.Float32BufferAttribute(a.u,2));b.setIndex(a.i);b.computeBoundingBox();b.computeBoundingSphere();let o=new T.Mesh(b,m);g.add(o);owned.add(b);}return g;}
 const displayRebuilds=new Set(['short_guardrail','mailbox','wood_concrete_bench','square_planter']);
 const rebuilds=new Set(['oil_barrel','park_bin','bollard','tire','chain_link_fence']);
 function rebuilt(p,lod,c,w){let g=new T.Group(),[x,y,z]=p.dims,s=[32,20,12][lod],r=Math.min(x,z)/2,mt=k=>mat(k,c,w);let cyl=(ra,rb,h,m,yy)=>add(g,new T.CylinderGeometry(ra,rb,h,s),mt(m),[0,yy,0]);let ring=(r,t,yy,m)=>add(g,new T.TorusGeometry(r,t,lod===0?8:4,s),mt(m),[0,yy,0],[Math.PI/2,0,0]);
 if(p.name==='oil_barrel'){cyl(r*.96,r*.96,y*.95,'paint',y*.5);for(let yy of [.025,y*.31,y*.67,y-.025])ring(r*.975,r*.025,yy,'steel');cyl(r*.92,r*.92,.012,'steel',y-.018);add(g,new T.CylinderGeometry(r*.10,r*.10,.014,12),mt('black'),[r*.44,y-.006,0]);}
 if(p.name==='park_bin'){cyl(r*.75,r*.78,.05,'steel',.025);cyl(r*.72,r*.72,y*.75,'black',y*.4);let count=[24,16,12][lod];for(let i=0;i<count;i++){let a=i*2*Math.PI/count;let o=add(g,new T.BoxGeometry(r*.14,y*.8,.025),mt('steel'),[Math.sin(a)*r*.80,y*.43,Math.cos(a)*r*.80],[0,a,0]);}ring(r*.9,.018,y-.035,'steel');ring(r*.78,.016,.07,'steel');}
 if(p.name==='bollard'){cyl(r*.91,r*.91,y*.10,'black',y*.05);cyl(r*.68,r*.68,y*.85,'yellow',y*.525);cyl(r*.70,r*.70,y*.055,'black',y*.87);cyl(r*.66,r*.68,y*.05,'yellow',y*.975);}
 if(p.name==='tire'){let rad=x/2,minor=Math.min(z/2,rad*.32),rr=rad-minor;add(g,new T.TorusGeometry(rr,minor,[12,8,6][lod],[48,28,16][lod]),mt('rubber'),[0,rad,0]);if(lod<2){let count=lod===0?36:20;for(let i=0;i<count;i++){let a=i*2*Math.PI/count;for(let sign of [-1,1])add(g,new T.BoxGeometry(.025,.009,z*.36),mt('black'),[Math.cos(a)*(rad-.008),rad+Math.sin(a)*(rad-.008),sign*z*.24],[0,0,a-Math.PI/2]);}}}
 if(p.name==='chain_link_fence'){let width=x-.09,top=y-.09,bot=.10;for(let xx of [-width/2,width/2]){tube(g,mt('galv'),[xx,0,0],[xx,top+.04,0],.033,s);add(g,new T.BoxGeometry(.14,.055,.14),mt('steel'),[xx,.028,0]);}for(let yy of [bot,top])tube(g,mt('galv'),[-width/2,yy,0],[width/2,yy,0],.016,8);let step=[.10,.16,.24][lod];for(let sign of [-1,1])for(let off=-top;off<width+top;off+=step){let a=Math.max(0,sign===1?-off:off-width),b=Math.min(top-bot,sign===1?width-off:off);if(b>a+.003)tube(g,mt('galv'),[-width/2+off+sign*a,bot+a,0],[-width/2+off+sign*b,bot+b,0],lod===0?.0025:.0035,lod===0?5:3);} }
 if(p.name==='short_guardrail'){for(let xx of [-x/2+.08,0,x/2-.08]){tube(g,mt('galv'),[xx,.03,0],[xx,y-.035,0],.035,s);add(g,new T.BoxGeometry(.14,.04,z),mt('steel'),[xx,.02,0]);}for(let yy of [y-.035,y*.48])tube(g,mt('galv'),[-x/2,yy,0],[x/2,yy,0],.035,s);}
 if(p.name==='mailbox'){let box=(a,b,d,yy,zz,m)=>add(g,new T.BoxGeometry(a,b,d),mt(m),[0,yy,zz]);box(x*.95,y*.7,z*.96,y*.57,0,'steel');let cap=new T.CylinderGeometry(z*.48,z*.48,x*.95,s,1,false,0,Math.PI);cap.rotateZ(Math.PI/2);add(g,cap,mt('steel'),[0,y*.92-z*.27,0]);for(let xx of [-x*.35,x*.35])for(let zz of [-z*.33,z*.33])add(g,new T.BoxGeometry(.045,y*.23,.045),mt('steel'),[xx,y*.115,zz]);box(x*.66,.035,.008,y*.77,z*.485,'black');box(x*.42,.09,.008,y*.58,z*.485,'paint');}
 if(p.name==='wood_concrete_bench'){let bx=(a,b,d,pos,m)=>add(g,new T.BoxGeometry(a,b,d),mt(m),pos);for(let xx of [-x*.38,x*.38]){bx(.16,.43,z*.70,[xx,.215,0],'steel');bx(.16,.60,.12,[xx,.80,-z*.35],'steel');}let count=lod===1?5:3;for(let i=0;i<count;i++)bx(x,.04,z*.65/count-.012,[0,.45,-z*.32+(i+.5)*z*.65/count],'wood');for(let i=0;i<3;i++)bx(x,.15,.045,[0,.65+i*.18,-z*.34],'wood');}
 if(p.name==='square_planter'){let t=.065;add(g,new T.BoxGeometry(x,.12,z),mt('steel'),[0,.06,0]);for(let xx of [-x/2+t/2,x/2-t/2])add(g,new T.BoxGeometry(t,y-.12,z),mt('steel'),[xx,(y+.12)/2,0]);for(let zz of [-z/2+t/2,z/2-t/2])add(g,new T.BoxGeometry(x-2*t,y-.12,t),mt('steel'),[0,(y+.12)/2,zz]);add(g,new T.BoxGeometry(x-2*t,.055,z-2*t),mt('wood'),[0,y-.13,0]);}
 return merge(g);}
 function proto(p,lod,c,w,original){let key=[p.name,lod,c,w,original].join(':');if(cache.has(key))return cache.get(key);let g;if(!original&&(rebuilds.has(p.name)||(lod>0&&displayRebuilds.has(p.name))))g=rebuilt(p,lod,c,w);else {g=src.get(p.name).clone(true);g.traverse(o=>{if(o.isMesh)o.material=original?o.material:smat(o.material,c,w,p.name);});}g.traverse(o=>{if(o.isMesh){o.castShadow=!p.name.startsWith('newspaper');o.receiveShadow=true;}});g.updateMatrixWorld(true);let b=new T.Box3().setFromObject(g,true);let d=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());g.position.sub(new T.Vector3(center.x,b.min.y,center.z));g.updateMatrixWorld(true);b=new T.Box3().setFromObject(g,true);let a={g,b,d};cache.set(key,a);return a;}
 function createAsset(cfg={},seed=0,services={}){if(disposed)throw Error('disposed library');const p=parts.find(x=>x.name===cfg.part||x.id===cfg.part);if(!p)throw Error('Unknown asset '+cfg.part);let id=cfg.instanceId;if(!id)throw Error('Stable instanceId required');let group=new T.Group();group.name=id;let lod=Math.max(0,Math.min(2,Math.trunc(cfg.lod??0))),condition=cfg.condition??(hash(seed+id)<.52?'worn':'clean'),wet=Math.round(T.MathUtils.clamp(cfg.wetness??0,0,1)*4)/4,original=!!cfg.original;let model,bounds,placement={status:'UNVERIFIED'};let sockets={},colliderDescriptors=[];
 function refresh(){group.clear();let q=proto(p,lod,condition,wet,original);model=q.g.clone(true);group.add(model);bounds=q.b.clone();let sz=bounds.getSize(new T.Vector3()),ct=bounds.getCenter(new T.Vector3());sockets={ground:{position:[0,0,0]},inspection:{position:ct.toArray()},top:{position:[0,bounds.max.y,0]}};colliderDescriptors=p.solid?[{id:'COL_'+id,position:ct.toArray(),size:sz.toArray(),space:'local',kind:'static',enabled:true}]:[];group.updateMatrixWorld(true);}
 refresh();group.position.fromArray(cfg.position??[0,0,0]);group.rotation.y=cfg.yaw??0;
 function place(x,z,yaw=0){const sample=services.sampleGround;if(typeof sample!=='function'||typeof services.isPlacementClear!=='function')return placement={status:'DEFERRED_NO_HOST_QUERIES'};let sx=Math.max(.005,(bounds.max.x-bounds.min.x)/2),sz=Math.max(.005,(bounds.max.z-bounds.min.z)/2);let coords=[[-sx,-sz],[sx,-sz],[-sx,sz],[sx,sz],[0,0]].map(([a,b])=>[x+a*Math.cos(yaw)+b*Math.sin(yaw),z-a*Math.sin(yaw)+b*Math.cos(yaw)]);let h=coords.map(q=>sample(...q));if(!h.every(Number.isFinite))return placement={status:'REJECTED_GROUND'};let span=Math.max(...h)-Math.min(...h);let paper=p.name.startsWith('newspaper');let y=paper?h[4]+.003:Math.max(...h);if(!paper&&span>.045)return placement={status:'REJECTED_SLOPE',span};let pos=[x,y,z];if(p.decision==='comparison-only'||!services.isPlacementClear({id,part:p.name,position:pos,yaw,bounds:bounds.clone(),solid:p.solid}))return placement={status:'REJECTED_CLEARANCE'};group.position.fromArray(pos);group.rotation.set(0,yaw,0);if(paper){let dx=(h[1]+h[3]-h[0]-h[2])/(4*sx),dz=(h[2]+h[3]-h[0]-h[1])/(4*sz),normal=new T.Vector3(-dx*Math.cos(yaw)-dz*Math.sin(yaw),1,dx*Math.sin(yaw)-dz*Math.cos(yaw)).normalize();group.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),normal).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),yaw));}group.updateMatrixWorld(true);return placement={status:'CANDIDATE',span,position:pos};}
 return {group,part:p,get bounds(){return bounds.clone()},get sockets(){return sockets},get colliderDescriptors(){return colliderDescriptors},get placement(){return placement},place,setLOD(v){if(![0,1,2].includes(v))throw Error('LOD');lod=v;refresh();},setWeather(v){wet=Math.round(T.MathUtils.clamp(Number(v)||0,0,1)*4)/4;refresh();},setCondition(v){if(!['clean','worn'].includes(v))throw Error('condition');condition=v;refresh();},serialize(){return {schema:1,id,part:p.name,lod,condition,wet,position:group.position.toArray(),quaternion:group.quaternion.toArray()};},restore(s){if(s?.schema!==1||s.id!==id||s.part!==p.name||![0,1,2].includes(s.lod)||!['clean','worn'].includes(s.condition)||!Number.isFinite(s.wet)||s.wet<0||s.wet>1||!Array.isArray(s.position)||s.position.length!==3||!s.position.every(Number.isFinite)||!Array.isArray(s.quaternion)||s.quaternion.length!==4||!s.quaternion.every(Number.isFinite))return false;lod=s.lod;condition=s.condition;wet=s.wet;refresh();group.position.fromArray(s.position);group.quaternion.fromArray(s.quaternion).normalize();group.updateMatrixWorld(true);placement={status:'RESTORED_REVALIDATE'};return true;},update(){},dispose(){group.removeFromParent();group.clear();}};
 }
 function createBatch(records){const g=new T.Group(),buckets=new Map();for(const r of records){const p=parts.find(x=>x.name===r.part);if(!p||p.decision==='comparison-only')continue;let q=proto(p,r.lod??2,r.condition??'clean',r.wetness??0,false);q.g.updateMatrixWorld(true);let world=new T.Matrix4().compose(new T.Vector3(...r.position),new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),r.yaw??0),new T.Vector3(1,1,1));q.g.traverse(o=>{if(o.isMesh){let key=o.geometry.uuid+o.material.uuid;let b=buckets.get(key)||{geo:o.geometry,mat:o.material,matrices:[]};b.matrices.push(world.clone().multiply(o.matrixWorld));buckets.set(key,b);}});}let instances=0;for(const b of buckets.values()){let m=new T.InstancedMesh(b.geo,b.mat,b.matrices.length);b.matrices.forEach((x,i)=>m.setMatrixAt(i,x));m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();m.castShadow=true;m.receiveShadow=true;g.add(m);instances+=m.count;}return {group:g,batches:buckets.size,instances,dispose(){g.removeFromParent();for(const m of g.children)m.dispose();g.clear();}};}
 return {parts,createAsset,createBatch,dispose(){if(disposed)return;disposed=true;for(const o of owned)o.dispose();let source=new Set();asset.scene.traverse(o=>{if(o.isMesh){source.add(o.geometry);source.add(o.material);for(let v of Object.values(o.material))if(v?.isTexture)source.add(v);}});for(let o of source)o.dispose();cache.clear();}};
}
const PARTS=[
  {
    "id": "HVR13-12",
    "name": "hydrant",
    "sourceGroup": 12,
    "dims": [
      0.550050337039274,
      1.0999999928794675,
      0.5149692250220879
    ],
    "triangles": 3288,
    "sourceOrigin": [
      1.0006267949798668,
      -1.5963678100638923e-05,
      -4.951333432224061
    ],
    "decision": "comparison-only",
    "solid": true
  },
  {
    "id": "HVR13-33",
    "name": "short_guardrail",
    "sourceGroup": 33,
    "dims": [
      4.000000268220894,
      1.0000305982157465,
      0.15503404370488538
    ],
    "triangles": 1840,
    "sourceOrigin": [
      -7.964920759985128,
      -1.5316934587283892e-05,
      -2.000000017484147
    ],
    "decision": "candidate",
    "solid": true
  },
  {
    "id": "HVR13-39",
    "name": "mailbox",
    "sourceGroup": 39,
    "dims": [
      0.5999450805118525,
      1.2000000765469823,
      0.6000549471484908
    ],
    "triangles": 3381,
    "sourceOrigin": [
      0.999999783933167,
      -5.5679299837407825e-08,
      -2.9999992788807885
    ],
    "decision": "candidate",
    "solid": true
  },
  {
    "id": "HVR13-43",
    "name": "wood_concrete_bench",
    "sourceGroup": 43,
    "dims": [
      1.9999999552965164,
      1.100070191212929,
      0.89992970373723
    ],
    "triangles": 1712,
    "sourceOrigin": [
      18.002016469791155,
      -3.517924908025272e-05,
      -0.99524045454114
    ],
    "decision": "candidate",
    "solid": true
  },
  {
    "id": "HVR13-60",
    "name": "square_planter",
    "sourceGroup": 60,
    "dims": [
      0.8999999560415759,
      0.749977207543254,
      0.9000000641592942
    ],
    "triangles": 154,
    "sourceOrigin": [
      -10.999999843537806,
      1.1348308624203884e-05,
      -6.99999988001265
    ],
    "decision": "candidate",
    "solid": true
  }
];
export {PARTS};
export {createStreetLibrary,preloadStreet};

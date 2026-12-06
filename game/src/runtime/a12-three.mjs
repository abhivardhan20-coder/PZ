import {buildPark} from 'pz/a12-core.mjs';
import {makeMaps} from 'pz/apartment-maps.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export function createAsset(config={},seed=840112,services={}){
 const {THREE:T,terrain,atlas}=services;if(!T||!terrain)throw Error('A12 requires shared Three and A01 sampler');
 const m=buildPark(terrain.sampleGround,seed),group=new T.Group(),materials=new Map(),owned=[],colliderDescriptors=[],benches=[];
 group.name='VIS_HZ100_A12_POCKET_PARK';
 const releaseMaps=[];const state={id:m.id,seed,variant:m.variant,age:21/365,wetness:0};
 const styles={aggregate:[0xc9b699,.94,'stone',.24],paving:[0xb4a48f,.88,'tile',.53],grass:[0x79885a,.97,null,0],wood:[0x886948,.81,'veneer',.42],iron:[0x363833,.68,null,0]};
 let sharedGrass=null;
 terrain.group?.traverse(o=>{if(o.isMesh&&Array.isArray(o.material)&&!sharedGrass)sharedGrass=o.material[0];});
 for(const [id,[tint,rough,kind,bump]] of Object.entries(styles)){
  let maps={};
  if(config.textures!==false&&kind){if(atlas){const l=atlas.acquire(kind);maps=l.maps;releaseMaps.push(l.release);}else{maps=makeMaps(T,kind,seed);owned.push(...Object.values(maps));}}
  if(config.textures!==false&&id==='grass'&&sharedGrass){for(const k of ['map','normalMap','roughnessMap'])if(sharedGrass[k])maps[k]=sharedGrass[k];}
  const mat=new T.MeshStandardMaterial({name:'MAT_A12_'+id,color:tint,roughness:rough,...maps,metalness:id==='iron'?.61:0});
  if(mat.normalMap&&bump)mat.normalScale.setScalar(bump);materials.set(id,mat);owned.push(mat);
 }
 for(const [k,t] of Object.entries(m.layers)){
  const g=new T.BufferGeometry(),pos=new Float32Array(t.positions),ind=new Uint32Array(t.indices);
  g.setAttribute('position',new T.BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(t.uv,2));
  g.setIndex(new T.BufferAttribute(ind,1));g.computeVertexNormals();g.computeBoundingSphere();
  const o=new T.Mesh(g,materials.get(k));o.name='VIS_A12_'+k;o.receiveShadow=true;group.add(o);owned.push(g);
  colliderDescriptors.push({id:'COL_A12_'+k,type:'trimesh',vertices:pos,indices:ind});
 }
 for(const b of m.benches){
  const o=new T.Group();o.name=b.id;o.position.set(b.x,b.y,-b.n);o.rotation.y=b.yaw;group.add(o);
  const slope=Math.max(...[-.65,.65].flatMap(x=>[-.19,.19].map(z=>Math.abs(terrain.sampleGround(b.x+Math.cos(b.yaw)*x+Math.sin(b.yaw)*z,b.n+Math.sin(b.yaw)*x-Math.cos(b.yaw)*z)-b.y))));
  const hv=slope<.09?config.hvr?.best(13,'wood_concrete_bench','A12:'+b.id,[1.72,.86,.55],[0,.43,0],{minScale:.65,yaws:[0,Math.PI],lod:1}):null;if(hv)o.add(hv);else{
  const geo={wood:[],iron:[]};
  const box=(k,w,h,d,x,y,z,rx=0)=>{const q=new T.BoxGeometry(w,h,d);q.rotateX(rx);q.translate(x,y,z);geo[k].push(q);};
  for(let i=0;i<6;i++)box('wood',1.71,.036,.062,0,.446,-.187+i*.073);
  for(let i=0;i<4;i++)box('wood',1.69,.069,.043,0,.584+i*.080,.205+i*.013,-.11);
  for(const x of [-.70,.70]){
   for(const z of [-.177,.17]){
    const a=b.x+Math.cos(b.yaw)*x+Math.sin(b.yaw)*z,n=b.n+Math.sin(b.yaw)*x-Math.cos(b.yaw)*z;
    const y0=terrain.sampleGround(a,n)-b.y+.015;
    box('iron',.062,.42-y0,.068,x,(.42+y0)*.5,z);box('iron',.115,.024,.11,x,y0+.008,z);
   }
   box('iron',.068,.42,.05,x,.653,.209,-.12);box('iron',.056,.056,.47,x,.638,-.011);
  }
  box('iron',1.39,.068,.076,0,.366,.008);
  for(const [k,gs] of Object.entries(geo)){const g=mergeGeometries(gs,false);gs.forEach(a=>a.dispose());const p=new T.Mesh(g,materials.get(k));p.castShadow=p.receiveShadow=true;o.add(p);owned.push(g);}
  }
  const col={id:'COL_'+b.id.slice(4),type:'box',position:[b.x,b.y+.43,-b.n],size:[1.72,.86,.55],yaw:b.yaw};colliderDescriptors.push(col);benches.push(col);
 }
 function walk([x,y,z],ground){
  const foot=Math.max(ground,m.support(x,-z));for(const o of benches){const [u,v,w]=o.position,c=Math.cos(o.yaw),s=Math.sin(o.yaw),dx=x-u,dz=z-w;
  const a=Math.max(0,Math.abs(c*dx-s*dz)-.86),b=Math.max(0,Math.abs(s*dx+c*dz)-.275);
  if(foot<v+.5&&a*a+b*b<.28*.28)return null;
  }return [x,foot,z];
 }
 const sockets=m.sockets;for(const [key,s] of Object.entries(sockets)){const g=new T.Object3D();g.name=key;g.position.set(...s.position);group.add(g);}
 let disposed=false;
 return {group,model:m,state,sockets,colliderDescriptors,lods:[{id:'LOD_A12_SURFACES',mode:'fixed lightweight batched surfaces'}],walk,update(){},
  setWeather(w={}){state.wetness=Math.min(1,Math.max(0,Number(w.wetness)||0));for(const k of ['aggregate','paving','iron','wood']){const f=materials.get(k);f.color.setHex(styles[k][0]).multiplyScalar(1-.25*state.wetness);f.roughness=styles[k][1]-.34*state.wetness;}},
  setAge(v){state.age=Math.max(0,Number(v)||0);},applyDamage(){return {status:'DEFERRED_TO_A28'};},serialize(){return {...state};},
  dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();for(const o of owned)o.dispose();releaseMaps.forEach(f=>f());}
 };
}

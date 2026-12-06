import {makeEnvelope} from 'pz/terrain-extension-core.mjs';
export function createAsset(config={},seed=840250,services={}){
 const {THREE,terrain}=services;
 if(!THREE||!terrain)throw Error('Pass the shared Three.js and A01 instance');
 let grass;terrain.group.traverse(o=>{if(!grass&&o.isMesh&&Array.isArray(o.material))grass=o.material[0];});
 if(!grass)throw Error('A01 shared grass material unavailable');
 const world=makeEnvelope({core:globalThis.HZ100A01,tiles:terrain.tiles,seed}),group=new THREE.Group();
 group.name='VIS_HZ250_T001_TERRAIN_ENVELOPE';
 const colliderDescriptors=[],lods=[],geometries=[];
 const state={id:'HZ250-T001',variant:'core-preserving-meadow',seed,age:0,wetness:0};
 for(const t of world.tiles){
  if(!t.indices.length)continue;
  const g=new THREE.BufferGeometry();geometries.push(g);
  for(const [k,v,n] of [['position',t.positions,3],['normal',t.normals,3],['uv',t.uv,2],['color',t.colors,3]])g.setAttribute(k,new THREE.BufferAttribute(v,n));
  g.setIndex(new THREE.BufferAttribute(t.indices,1));g.computeBoundingSphere();g.computeBoundingBox();
  const m=new THREE.Mesh(g,grass);m.name='VIS_'+t.id;m.receiveShadow=true;group.add(m);
  colliderDescriptors.push({id:'COL_'+t.id,type:'trimesh',vertices:t.positions,indices:t.indices,bounds:t.bounds});
  lods.push({id:'LOD_'+t.id,mode:'fixed outer mesh; frustum-culled',bounds:t.bounds});
 }
 const sockets={};for(const [name,x,n] of [['NW',-75,175],['NE',175,175],['SW',-75,-75],['SE',175,-75]])sockets['SOCKET_HZ250_'+name]={position:[x,world.sample(x,n),-n]};
 let disposed=false;
 return {group,world,state,sockets,lods,colliderDescriptors,sampleGround:world.sample,update(){},setWeather(w={}){state.wetness=Math.min(1,Math.max(0,Number(w.wetness)||0));},setAge(a){state.age=Math.max(0,Number(a)||0);},applyDamage(){return {status:'NOT_APPLICABLE'};},serialize(){return {...state};},dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();for(const g of geometries)g.dispose();}};
}

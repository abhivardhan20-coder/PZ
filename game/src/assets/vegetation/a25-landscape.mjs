import {createNature} from 'pz/nature-runtime.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
const layout=[[62.8,35.7,7.3],[91.9,36.2,7.7],[90.8,9.7,7.9],[30.2,62.2,7.2],[57.8,78.3,7.5],[37.2,33.4,6.8],[64.5,14.9,3.8],[91.5,31.2,3.9],[38.2,84.4,4.0],[59.8,12.2,3.6]];
export const treeLayout=Object.freeze(layout);
export function createAsset(config={},seed=840125,services={}){
 const {THREE:T,terrain,park}=services,ground=terrain.sampleGround,group=new T.Group(),resources=[],trees=[],sockets={},colliderDescriptors=[],movables=[],litter=[];
 group.name='VIS_HZ100_A25_A27_LANDSCAPE';let s=seed>>>0;
 const rng=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 const mat=(name,color,other={})=>{const m=new T.MeshStandardMaterial({name:'MAT_HZ100_'+name,color,roughness:.88,...other});resources.push(m);return m;};
 const card=mat('AGED_CARD',0xa29070),metal=mat('SHOP_TROLLEY',0x6c7372,{metalness:.61,roughness:.58}),rubber=mat('RUBBER',0x34332a),paper=mat('PAPER',0xbfb69c);
 function mesh(p,g,m,x=0,y=0,z=0){const o=new T.Mesh(g,m);o.position.set(x,y,z);o.castShadow=true;o.receiveShadow=true;p.add(o);resources.push(g);return o;}
 const nature=createNature(T,{ground,park,layout,seed});group.add(nature.group);
 for(const [i,[x,n,h]] of layout.entries()){const y=park.model.support(x,n),r=h*.030;colliderDescriptors.push({id:'COL_A25_TREE_'+i,position:[x,y+.5,-n],size:[r*2,1,r*2]});sockets['SOCKET_A25_ROOT_'+i]={position:[x,y,-n],type:'root'};trees.push({x,n,h});}
 colliderDescriptors.push(...nature.colliders);
 function mergeLocal(parent){
  const batches=new Map();
  for(const o of [...parent.children]){
   if(!o.isMesh)continue;
   if(!batches.has(o.material))batches.set(o.material,{gs:[],shadow:o.castShadow,receive:o.receiveShadow});
   o.updateMatrix();o.geometry.applyMatrix4(o.matrix);batches.get(o.material).gs.push(o.geometry);parent.remove(o);
  }
  for(const [m,{gs,shadow,receive}] of batches){
   const g=mergeGeometries(gs,false);
   for(const u of gs){const i=resources.indexOf(u);if(i!==-1)resources.splice(i,1);u.dispose();}
   const q=mesh(parent,g,m);q.name='VIS_A27_BATCH_'+m.name;q.castShadow=shadow;q.receiveShadow=receive;g.computeBoundingBox();g.computeBoundingSphere();
  }
 }
 const loose=(id,x,n,kind)=>{
  const o=new T.Group();o.name='INTERACT_A27_'+id;o.position.set(x,ground(x,n)+.014,-n);group.add(o);
  if(kind==='cart'){
   mesh(o,new T.BoxGeometry(.61,.058,.91),metal,0,.37,0);for(const z of [-.42,.42])for(const x of [-.26,.26]){const m=mesh(o,new T.CylinderGeometry(.076,.076,.053,9),rubber,x,.076,z);m.rotation.z=Math.PI/2;mesh(o,new T.BoxGeometry(.028,.24,.028),metal,x,.225,z);}
   for(const sign of [-1,1])for(let j=0;j<7;j++)mesh(o,new T.BoxGeometry(.017,.31,.018),metal,sign*.309,.538,-.41+j*.138);
   for(const sign of [-1,1])for(let j=0;j<6;j++)mesh(o,new T.BoxGeometry(.018,.025,.901),metal,sign*.309,.415+j*.051,0);
   mesh(o,new T.BoxGeometry(.62,.054,.039),metal,0,.91,.41);for(const x of [-.28,.28])mesh(o,new T.BoxGeometry(.033,.49,.031),metal,x,.686,.41);
  }else{
   mesh(o,new T.BoxGeometry(.38,.31,.27),card,0,.155,0);mesh(o,new T.BoxGeometry(.045,.003,.277),paper,0,.313,0);
  }
  mergeLocal(o);movables.push({id,kind,home:[x,n],offset:0,o});return o;
 };
 loose('BOX_WEST',61.35,67.3,'box');loose('BOX_REAR',89.2,84,'box');loose('CART',83.4,65.0,'cart');
 for(const [x,n] of [[60.1,67.5],[88.65,84.4],[31.5,28.4],[83.4,64.8]]){
  const holder=new T.Group();holder.name='VIS_A27_LITTER_'+x;group.add(holder);
  for(let j=0;j<4;j++){
   const a=x+(rng()-.48)*1.15,b=n+(rng()-.45)*.64,m=mesh(holder,new T.BoxGeometry(.14+rng()*.15,.007,.20),paper,a,ground(a,b)+.012,-b);m.rotation.y=rng()*6.28;m.castShadow=false;litter.push({mesh:m,x:a,n:b,y:m.position.y,yaw:m.rotation.y,phase:rng()*6.28});
  }
  // Keep sixteen non-colliding paper pieces individually movable; no physics bodies.
 }
 const state={id:'HZ100-A25-A27',seed,wetness:0,wind:.21,age:21/365};let phase=0,disposed=false,windDirection=[1,0];
 function update(dt,camera,actor,lighting,quality){if(!camera)return;phase+=dt;for(const p of litter){const near=Math.hypot(camera.x-p.x,camera.z+p.n)<22;const amplitude=near?Math.max(0,state.wind-.35)*(1-state.wetness)*.12:0;const flutter=Math.sin(phase*4.1+p.phase),drift=amplitude*(.45+.55*flutter);p.mesh.position.set(p.x+windDirection[0]*drift,p.y+Math.abs(drift)*.13,-p.n+windDirection[1]*drift);p.mesh.rotation.y=p.yaw+amplitude*flutter*2;p.mesh.rotation.x=amplitude*Math.sin(phase*7+p.phase);}
 paper.roughness=.88-state.wetness*.23;metal.roughness=.58-state.wetness*.18;card.roughness=.88-state.wetness*.12;return nature.update(dt,camera,actor,{...state,windDirection},lighting,quality);}
 function pushNearest(x,n){
  const q=movables.map(v=>[v,Math.hypot(v.o.position.x-x,-v.o.position.z-n)]).sort((a,b)=>a[1]-b[1])[0];
  if(!q||q[1]>2.55)return null;const a=q[0];a.offset+=a.offset>.7?-.66:.33;const next=a.home[0]+a.offset;
  a.o.position.set(next,ground(next,a.home[1])+.014,-a.home[1]);return a.id;
 }
 function walk(p){for(const a of colliderDescriptors){const [x,y,z]=a.position;if(a.id==='COL_NATURE_POND'){if(p[1]<y+a.size[1]*.5+.25&&Math.abs(x-p[0])<a.size[0]*.5+.28&&Math.abs(z-p[2])<a.size[2]*.5+.28)return false;}else if(p[1]<y+.50&&Math.hypot(x-p[0],z-p[2])<a.size[0]*.5+.28)return false;}for(const a of movables){const q=a.o.position,r=a.kind==='cart'?.49:.23;if(p[1]<q.y+.86&&Math.hypot(p[0]-q.x,p[2]-q.z)<r+.28)return false;}return true;}
 return {group,state,nature,trees,sockets,colliderDescriptors,movables,walk,pushNearest,update,lods:[{id:'LOD_A25_CROWNS',enterM:59,exitM:65}],setWeather(w){state.wetness=Number(w.wetness)||0;state.wind=Number.isFinite(w.wind)?Math.min(1,Math.max(0,w.wind)):.21+state.wetness*.67;state.rain=Number(w.rain)||0;if(Array.isArray(w.windDirection)&&w.windDirection.length===2&&w.windDirection.every(Number.isFinite))windDirection=w.windDirection.slice();},setAge(a){state.age=Number(a)||0;},applyDamage(){return {status:'NOT_APPLICABLE'};},
  serialize(){return {...state,movables:Object.fromEntries(movables.map(o=>[o.id,o.offset]))};},restore(a){if(!a||a.id!==state.id||a.seed!==state.seed||!Number.isFinite(a.wetness)||a.wetness<0||a.wetness>1||!Number.isFinite(a.wind)||a.wind<0||a.wind>1||!Number.isFinite(a.age)||a.age<0||(a.rain!==undefined&&(!Number.isFinite(a.rain)||a.rain<0||a.rain>1))||!a.movables||Object.keys(a.movables).length!==movables.length||movables.some(o=>!Number.isFinite(a.movables[o.id])||a.movables[o.id]<0||a.movables[o.id]>1))throw Error('Invalid A25 landscape snapshot');state.wetness=a.wetness;state.wind=a.wind;state.age=a.age;if(a.rain===undefined)delete state.rain;else state.rain=a.rain;nature.reset();for(const o of movables){o.offset=a.movables[o.id];const x=o.home[0]+o.offset;o.o.position.set(x,ground(x,o.home[1])+.014,-o.home[1]);}},dispose(){if(disposed)return;disposed=true;nature.dispose();group.removeFromParent();group.clear();for(const o of resources)o.dispose();}};
}

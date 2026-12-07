import {buildPlanIndex} from 'pz/rig-spatial.mjs';
import {batchStaticHouse} from 'pz/opt-mesh.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {buildLegacy} from 'pz/a11-b007-adapted.mjs';
export {prepareA11Cache,flushA11Cache,a11CacheStats} from 'pz/a11-b007-adapted.mjs';
export function createAsset(config={},seed=840111,services={}){
 const {THREE:T,terrain}=services;
 if(!T||!terrain)throw Error('A11 requires shared Three and ground sampler');
 const house=buildLegacy(config.textures!==false,config,seed),group=new T.Group();
 const x0=22.3,n0=23.5,y0=terrain.sampleGround(x0,n0)-1.05;
 group.name='VIS_HZ100_A11_HILLSIDE_HOUSE';group.position.set(x0,y0,-n0);group.rotation.y=-Math.PI/2;group.add(house.group);group.updateMatrixWorld(true);
 const batchStart=performance.now(),opt=batchStaticHouse(T,mergeGeometries,house);opt.batchMs=performance.now()-batchStart;
 const state={...house.state,id:'HZ100-A11',seed,variant:'B007-V16-Hillview-East'};
 const world=(x,y,z)=>[x0-z,y0+y,-n0+x],local=(x,y,z)=>[z+n0,y-y0,x0-x];
 const near=(x,z)=>x>=12.2&&x<=39&&z<=-14.8&&z>=-32.2;
 const tmp=new T.Vector3(),cells=buildPlanIndex(house.colliderDescriptors,o=>{const [x,,z]=o.center,[w,,d]=o.halfExtents;return [x-w,x+w,z-d,z+d];});
 const decks=buildPlanIndex(house.walkSurfaces,o=>[o.x0,o.x1,o.z0,o.z1],{margin:.015});
 const doors=house.moves.filter(m=>m.collider);
 function nearBox(a,d,w,l,r){const u=Math.max(0,Math.abs(a)-w),v=Math.max(0,Math.abs(d)-l);return u*u+v*v<r*r;}
 function block(x,y,z,height){
  const r=.28;for(const c of cells.at(x,z)){const [a,b,d]=c.center,[w,h,l]=c.halfExtents;if(b+h<=y+.16||b-h>=y+height)continue;if(nearBox(x-a,z-d,w,l,r))return true;}
  const q=world(x,y+.85,z);
  for(const m of doors){
   const k=m.collider,p=m.root.worldToLocal(tmp.set(...q));
   if(p.y>-.02&&p.y<k.h&&nearBox(p.x-k.w*.5,p.z,k.w*.5,k.d*.5,r))return true;
  }
  return false;
 }
 function walk(pos,ground,height=1.75){
  const [x,y,z]=local(...pos);let support=-Infinity;
  for(const q of decks.at(x,z))if(x>=q.x0-.015&&x<=q.x1+.015&&z>=q.z0-.015&&z<=q.z1+.015&&q.y<=y+.21)support=Math.max(support,q.y);
  for(const q of house.stairs){
    const delta=Math.abs(x-q.x),n=Math.max(0,Math.min(18,Math.floor((z-q.z0+1e-6)/q.tread)+1));
    const foot=q.base+n*q.rise,nearZ=z>=q.z0-.011&&z<=q.z1+.011;
    if(nearZ&&delta<=q.width/2+.016&&foot<=y+.215)support=Math.max(support,foot+.008);
    // Refuse a side step that would snap the walker down through the lower railing.
    if(nearZ&&n>=2&&delta>q.width/2-.03&&delta<q.width/2+.29&&y>q.base+.24&&y<foot+.42&&support<y-.21)return null;
  }
  const h=Math.max(ground-y0,support);if(block(x,h,z,height))return null;return [pos[0],h+y0,pos[2]];
 }
 function update(dt){const moving=house.moves.some(m=>Math.abs(m.value-(m.closed+(m.open?m.travel:0)))>.001);house.update(dt);return moving;}
 function pick(ray,limit){
  const origin=ray.ray.origin;if(!near(origin.x,origin.z)&&!(origin.x>=8&&origin.x<=43&&origin.z<=-12&&origin.z>=-35))return null;
  ray.far=limit;group.updateMatrixWorld(true);
  for(const hit of ray.intersectObject(group,true)){
   let visible=true,action=null;for(let o=hit.object;o&&o!==group;o=o.parent){if(!o.visible)visible=false;if(!action&&o.userData.action)action=o.userData.action;}
   if(!visible)continue;return action;
  }
  return null;
 }
 const sockets=Object.fromEntries(Object.entries(house.sockets).map(([id,v])=>['SOCKET_A11_'+id,{position:world(...v.position),rotation:[0,v.rotation[1]-Math.PI/2,0]}]));
 let disposed=false;
 return {group,model:house,state,opt,near,walk,world,local,pick,sockets,colliderDescriptors:house.colliderDescriptors,lods:house.lods,
  update,setWeather(w={}){state.wetness=Number(w.wetness)||0;house.setWeather(state.wetness>.4?'rain':'day');},
  setAge(v){state.age=Number(v)||0;house.setAge(state.age);},applyDamage(e){return house.applyDamage(e);},
  serialize(){return {...house.serialize(),id:'HZ100-A11',source:'HV-B007 V16',position:[x0,y0,-n0],yaw:-Math.PI/2,doors:house.moves.filter(m=>m.collider).map(m=>({name:m.label,open:m.open}))};},
  dispose(){if(disposed)return;disposed=true;house.dispose();group.removeFromParent();group.clear();}
 };
}

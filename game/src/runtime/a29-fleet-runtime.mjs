import {chooseEgress} from 'pz/vehicle-egress.mjs';
import {fleet,installTerrain,mountVehicle,yawQuaternion,parkVehicleCollider,structureVehicleCollider,vehicleCondition,damageVehicleCondition} from 'pz/a29-vehicle-core.mjs';
import {buildVehicle} from 'pz/a29-vehicle-three.mjs';
export function createFleet(config,services){
 const {THREE:T,scene,terrain,parking,access,street,landscape}=services,items={};
 let lastSpeed=0,casterChanged=false,driveTicks=0;const CA={x:0,y:0,z:0,qx:0,qy:0,qz:0,qw:1,id:null};
 let world=null,R=null,init=null,session=null,selected='sedan',step=0,mode=0,disposed=false,wetness=0,contactTime=0;
 let onMessage=config.onMessage||(()=>{});
 const fixed=1/60,dynamics=config.vehicleV2===true,physical=config.physicsV2===true,parked=new Map(),doors=new Map();let staticCount=0;function syncDoors(p){if(!physical||!world||!config.buildingDoors)return;const rows=config.buildingDoors(p[0],p[2]),keep=new Set();for(const d of rows){keep.add(d.id);const key=JSON.stringify([d.position,d.size,d.yaw]);const old=doors.get(d.id);if(old?.key===key)continue;if(old)world.removeCollider(old.collider,true);doors.set(d.id,{key,collider:structureVehicleCollider(R,world,d)});}for(const [id,r] of doors)if(!keep.has(id)){world.removeCollider(r.collider,true);doors.delete(id);}}function removeParked(id){const c=parked.get(id);if(c){world.removeCollider(c,true);parked.delete(id);}}function syncParked(id){if(!physical||!world)return;removeParked(id);if(session?.id===id)return;const o=items[id],p=parkState(o);parked.set(id,parkVehicleCollider(R,world,o.s,p.p,p.yaw));}
 for(const [id,s] of Object.entries(fleet)){
  if(id==='van')continue; // removed from this playable slice; old saves keep their sedan
  const visual=buildVehicle({variant:id,dynamics},id==='sedan'?840129:840130,{THREE:T});scene.add(visual.group);
  const [x,n,yaw]=s.home;visual.group.position.set(x,terrain.sampleGround(x,n)+s.ride,-n);visual.group.quaternion.set(...Object.values(yawQuaternion(yaw)));
  items[id]={visual,s,yaw,load:0};
 }
 // Grade-matched loading spur from the east-side sidewalk to the delivery bay.
 const apron=new T.BufferGeometry(),positions=[],uv=[],indices=[],sizeX=41,sizeZ=11;
 for(let j=0;j<sizeZ;j++)for(let i=0;i<sizeX;i++){
  const x=55.81+33*i/(sizeX-1),n=89.2+5.1*j/(sizeZ-1),h=terrain.sampleGround(x,n)+.018;
  positions.push(x,h,-n);uv.push(x/4,n/4);
 }
 for(let j=0;j<sizeZ-1;j++)for(let i=0;i<sizeX-1;i++){const a=j*sizeX+i,c=a+sizeX;indices.push(a,a+1,c,a+1,c+1,c);}
 apron.setAttribute('position',new T.Float32BufferAttribute(positions,3));apron.setAttribute('uv',new T.Float32BufferAttribute(uv,2));apron.setIndex(indices);apron.computeVertexNormals();
 const existing=services.road?.group?.getObjectByProperty('isMesh',true)?.material;
 const asphalt=new T.MeshStandardMaterial({name:'MAT_A30_SERVICE_SPUR',color:0x656562,roughness:.9,map:existing?.map??null});
 const spur=new T.Mesh(apron,asphalt);spur.name='VIS_A30_SERVICE_SPUR';spur.receiveShadow=true;scene.add(spur);
 const marks=new T.Group();scene.add(marks);const lineGeom=new T.BoxGeometry(5.0,.012,.064),lineMat=new T.MeshStandardMaterial({color:0xdbd3ac,roughness:.9});
 for(let n of [90.25,93.25]){const line=new T.Mesh(lineGeom,lineMat);line.position.set(74,terrain.sampleGround(74,n)+.03,-n);marks.add(line);}
 async function ensure(){
  if(world)return;
  if(!init)init=(async()=>{
   const f=await import('pz/rapier-compat.mjs');R=f.default;await R.init();if(disposed)return;
   world=new R.World({x:0,y:-9.81,z:0});world.timestep=fixed;
   const all=[...terrain.colliderDescriptors,...(parking?.colliderDescriptors??[]),...(access?.colliderDescriptors??[]),...(street?.colliderDescriptors??[]),...(landscape?.colliderDescriptors??[])];
   const coarse=[[29,74,12,16],[74,75,24,18],[22.3,23.5,14,16]];const refined=physical?config.buildingColliders?.():null;
   for(const [x,n,w,l] of refined?coarse.filter(q=>q[0]!==74):coarse){
    all.push({position:[x,terrain.sampleGround(x,n)+1.5,-n],size:[w,3,l]});
   }
   if(refined)all.push(...refined);staticCount=installTerrain(R,world,all,{groups:physical});for(const id of Object.keys(items))syncParked(id);
  })();
  await init;
 }
 // Entry position is defined on the same side and fore-aft span as the front door hinge.
 const seatEye=1.65, radius=.28, doorAlong=-.45;
 const toLocal=(p,car)=>{const dx=p[0]-car.p[0],dz=p[2]-car.p[2],c=Math.cos(car.yaw),s=Math.sin(car.yaw);return [c*dx-s*dz,s*dx+c*dz];};
 const toWorld=(car,x,z)=>[car.p[0]+Math.cos(car.yaw)*x+Math.sin(car.yaw)*z,car.p[2]-Math.sin(car.yaw)*x+Math.cos(car.yaw)*z];
 function walkClear(p,height=1.75){
  if(session&&!physical)return true;
  for(const [id,o] of Object.entries(items)){if(session?.id===id)continue;
   const loc=o.visual.group.position;
   if(Math.abs(p[0]-loc.x)>4||Math.abs(p[2]-loc.z)>4||p[1]>=loc.y+o.s.roof+.025||p[1]+height<=loc.y-o.s.ride)continue;
   const [x,z]=toLocal(p,parkState(o));
   const dx=Math.max(0,Math.abs(x)-o.s.W*.5),dz=Math.max(0,Math.abs(z)-o.s.L*.5);
   if(dx*dx+dz*dz<radius*radius)return false;
  }
  return true;
 }
 function entryAllowed(o,eye,clear){
  if(!Array.isArray(eye)||eye.length!==3||!eye.every(Number.isFinite)||typeof clear!=='function')return false;
  const car=parkState(o), half=o.s.W*.5,[x,z]=toLocal(eye,car),foot=eye[1]-seatEye;
  if(x>-(half+.31)||x<-(half+1.28)||z< -1.12||z>.21||Math.abs(terrain.sampleGround(eye[0],-eye[2])-foot)>.21)return false;
  if(Math.abs(foot-(car.p[1]-o.s.ride))>.38)return false;
  const d=Math.hypot(x+half+.31,z-doorAlong),n=Math.max(1,Math.ceil(d/.085));
  for(let i=0;i<=n;i++){
   const f=i/n,[px,pz]=toWorld(car,x+(-half-.31-x)*f,z+(doorAlong-z)*f),y=terrain.sampleGround(px,-pz);
   if(!Number.isFinite(y)||Math.abs(y-foot)>.21||!clear([px,y,pz]))return false;
  }
  return true;
 }
 function driverApproach(clear){
  if(session)return null;
  const o=items[selected],car=parkState(o),half=o.s.W*.5,[tx,tz]=toWorld(car,-half-.048,-.24);
  for(const [extra,z] of [[.77,doorAlong],[.54,doorAlong],[.96,-.76],[.83,-.07],[.49,-.75]]){
   const [x,w]=toWorld(car,-half-extra,z);
   const eye=[x,terrain.sampleGround(x,-w)+seatEye,w];
   if(entryAllowed(o,eye,clear))return {eye,target:[tx,car.p[1]+.20,tz]};
  }return null;
 }
 async function enter(id=selected,approach){
  if(disposed||session||!items[id])return false;
  const o=items[id];if(dynamics&&o.visual.state.condition.locked){onMessage('Vehicle is locked.');return false;}
  if(!entryAllowed(o,approach?.eye,approach?.canStand)){onMessage('Approach the driver’s door on foot, or choose Find driver’s door.');return false;}
  onMessage('Loading drive physics…');await ensure();if(disposed||!world||session)return false;
  if((dynamics&&o.visual.state.condition.locked)||(approach.canCommit&&!approach.canCommit())||!entryAllowed(o,approach.eye,approach.canStand)){onMessage('Entry canceled. Return to the driver’s door.');return false;}
  selected=id;
  const {p,fuel,yaw}=parkState(o);
  syncDoors(p);removeParked(id);try{session={id,rig:mountVehicle(R,world,o.s,{p,yaw},o.load,{groups:physical,dynamics,condition:o.visual.state.condition})};session.rig.setFuel(fuel);}catch(e){session=null;syncParked(id);throw e;}
  step=0;mode=0;orbitYaw=orbitPitch=0;lastSpeed=0;CA.id=null;contactTime=performance.now();onMessage(o.s.name+' • driving');return true;
 }
 function parkState(o){const p=o.visual.group.position,q=o.visual.group.quaternion,e=new T.Euler().setFromQuaternion(q,'YXZ');return {p:[p.x,p.y,p.z],fuel:o.fuel??1,yaw:e.y};}
 function exit(canStand){
  if(!session)return null;
  const live=session.rig.snapshot(),{x:qx,z:qz}=live.q;
  if(Math.hypot(live.v.x,live.v.z)>.38){onMessage('Come to a full stop (Space to brake) before exiting.');return null;}
  if(1-2*(qx*qx+qz*qz)<.82){onMessage('Exit unavailable on this tilt. Recover the vehicle first.');return null;}
  const id=session.id,o=items[id],{p,fuel,yaw}=parkState(o);
  if(Math.abs(live.v.y)>1.55||Math.abs(p[1]-o.s.ride-terrain.sampleGround(p[0],-p[2]))>.38){onMessage('Wait until the vehicle settles on the ground before exiting.');return null;}
  const exit=chooseEgress({x:p[0],y:p[1],z:p[2],yaw,width:o.s.W,length:o.s.L,ride:o.s.ride},terrain.sampleGround,q=>{
   for(const [key,other] of Object.entries(items))if(key!==id){
    const w=other.visual.group.position,th=new T.Euler().setFromQuaternion(other.visual.group.quaternion,'YXZ').y,c=Math.cos(th),s=Math.sin(th),dx=q[0]-w.x,dz=q[2]-w.z;
    if(Math.abs(c*dx-s*dz)<other.s.W*.5+.30&&Math.abs(s*dx+c*dz)<other.s.L*.5+.30)return false;
   }
   return !canStand||canStand(q);
  });
  if(!exit){onMessage('Exit blocked. Move to level ground with space beside the vehicle.');return null;}
  session.rig.dispose();session=null;syncParked(id);lastSpeed=0;o.fuel=fuel;o.visual.lampState(false,false);onMessage('Vehicle parked');return exit;
 }
 function reset(){
  const o=items[selected], [x,n,yaw]=o.s.home;
  const y=terrain.sampleGround(x,n)+o.s.ride;
  if(session){session.rig.reset([x,y+.08,-n],yaw);}else{o.visual.group.position.set(x,y,-n);o.visual.group.quaternion.set(...Object.values(yawQuaternion(yaw)));syncParked(selected);}
  onMessage(o.s.name+' • recovered');
 }
 function simulate(dt,controls={},now=0){
  const o=items[selected];let moving=false;casterChanged=false;
  if(session&&world){
   step=Math.min(.13,step+Math.max(0,dt));
   if(step>=fixed){if(physical){const pose=session.rig.snapshot().p;syncDoors([pose.x,pose.y,pose.z]);}const pose=session.rig.snapshot().p;const input={...controls,ignition:o.visual.state.ignition,wetness,surfaceGrip:config.surfaceGrip?.(pose.x,pose.z)??1};while(step>=fixed){session.rig.control(fixed,input);world.step();driveTicks++;step-=fixed;}}
   const s=session.rig.snapshot();o.fuel=s.fuel;moving=o.visual.update(dt,s,session.rig);
   if(Math.max(s.p.x,-s.p.z)>103||Math.min(s.p.x,-s.p.z)<-3||s.p.y<terrain.sampleGround(s.p.x,-s.p.z)-1.2){reset();}
   const sp=s.speedMps;lastSpeed=sp;o.visual.lampState(dynamics?s.drive.braking:controls.brake,dynamics?s.drive.reversing:controls.reverse&&!controls.forward);
   const p=o.visual.group.position,q=o.visual.group.quaternion,sq=(p.x-CA.x)**2+(p.y-CA.y)**2+(p.z-CA.z)**2,turn=1-Math.abs(q.x*CA.qx+q.y*CA.qy+q.z*CA.qz+q.w*CA.qw);
   const change=CA.id!==selected||sq>.035**2||turn>.00002;
   if(change){CA.x=p.x;CA.y=p.y;CA.z=p.z;CA.qx=q.x;CA.qy=q.y;CA.qz=q.z;CA.qw=q.w;CA.id=selected;}
   casterChanged=change||moving;
   if(session.previousSpeed!==undefined&&session.previousSpeed-sp>4.6&&now-contactTime>500&&(dynamics?!s.drive.braking:sp>0.7)){const impact=session.previousSpeed-sp;o.visual.applyDamage({hit:impact});if(dynamics){o.visual.state.condition=damageVehicleCondition(o.visual.state.condition,impact);session.rig.setCondition(o.visual.state.condition);}contactTime=now;}
   session.previousSpeed=sp;return true;
  }else{
   for(const v of Object.values(items))moving=v.visual.update(dt)||moving;lastSpeed=0;casterChanged=moving;
  }return moving;
 }
 const tmp=new T.Vector3(),up=new T.Vector3(0,1,0),orbit=new T.Vector3();let orbitYaw=0,orbitPitch=0,orbitAt=-Infinity,camAt=0;
 function camera(camera){
  if(!session)return;const o=items[selected].visual,p=o.group.position,q=o.group.quaternion;
  const e=mode===1?o.sockets.SOCKET_DRIVER_EYE.position:mode===2?[0,1.0,-3.1]:[0,2.05,5.65];
  const target=mode===1?[-.37,e[1]-.18,-10]:mode===2?[0,.42,8]:[0,.46,-2.6];
  tmp.set(...e);if(dynamics&&mode===0){const now=performance.now(),dt=Math.min(.1,Math.max(0,(now-camAt)/1000));if(now-orbitAt>850){orbitYaw*=Math.exp(-dt*3);orbitPitch*=Math.exp(-dt*3);}camAt=now;tmp.applyAxisAngle(up,orbitYaw);tmp.y+=orbitPitch*2;}tmp.applyQuaternion(q).add(p);if(dynamics&&mode!==1&&config.cameraClear){const origin=orbit.set(0,.65,0).applyQuaternion(q).add(p),safe=config.cameraClear(origin,tmp);if(safe)tmp.copy(safe);}
  if(mode!==1){const h=terrain.sampleGround(tmp.x,-tmp.z)+.55;if(tmp.y<h)tmp.y=h;if(dynamics&&config.cameraClear){camera.position.lerp(tmp,.22);const origin=orbit.set(0,.65,0).applyQuaternion(q).add(p),safe=config.cameraClear(origin,camera.position);if(safe)camera.position.copy(safe);}else camera.position.lerp(tmp,.22);}else camera.position.copy(tmp);
  tmp.set(...target).applyQuaternion(q).add(p);camera.up.copy(up);camera.lookAt(tmp);
 }
 function command(k){
  const o=items[selected].visual;
  if(k==='lights')o.lights(!o.state.headlights);
  else if(k==='wipers')o.state.wipers=!o.state.wipers;
  else if(k==='ignition')o.state.ignition=!o.state.ignition;
  else if(k==='repair'){o.repair();if(dynamics&&session)session.rig.setCondition(o.state.condition);}else if(k==='lock'){if(!dynamics||session)return false;o.state.condition.locked=!o.state.condition.locked;}else if(k==='leftSignal'||k==='rightSignal'||k==='hazards'){if(!dynamics)return false;const value=k==='leftSignal'?-1:k==='rightSignal'?1:2;o.state.signal=o.state.signal===value?0:value;}else if(k==='reset')reset();else if(k==='camera'){mode=(mode+1)%3;orbitYaw=orbitPitch=0;}
  else if(k==='load'){if(session)return false;items[selected].load=items[selected].load?0:185;onMessage(selected==='van'&&items[selected].load?'185 kg demo payload':'Cargo unloaded');}
  else if(k==='cargo'){o.toggle('cargoLeft');o.toggle('cargoRight');}
  else return o.toggle(k);return true;
 }
 function pick(id){if(!session&&items[id])selected=id;return selected;}
 return {items,enter,exit,walkClear,orbit(dx,dy){if(!dynamics||!session||mode!==0)return false;orbitYaw=Math.max(-Math.PI,Math.min(Math.PI,orbitYaw-dx*.005));orbitPitch=Math.max(-.45,Math.min(.65,orbitPitch+dy*.003));orbitAt=performance.now();return true;},telemetry:()=>({active:!!session,mode,driveTicks,vehicle:session?.rig.snapshot()??null,condition:vehicleCondition(items[selected].visual.state.condition),state:items[selected].visual.serialize()}),physicsStats:()=>({initialized:!!world,staticCount,parked:parked.size,dynamicDoors:doors.size,active:session?1:0,ccd:!!session,groups:physical}),driverApproach,simulate,camera,pick,command,get active(){return !!session;},get selected(){return selected;},get speed(){return lastSpeed;},get shadowCasterMoved(){return casterChanged;},get fuel(){return items[selected].fuel??1;},
 setWetness(v){wetness=Math.min(1,Math.max(0,Number(v)||0));for(const o of Object.values(items))o.visual.setWeather({wetness});},
 serialize(){return Object.fromEntries(Object.entries(items).map(([k,o])=>[k,{...parkState(o),load:o.load,controls:o.visual.serialize()}]));},
 restore(data){if(session)throw Error('Park and exit the vehicle before loading a save');for(const [k,o] of Object.entries(items)){const p=data?.[k];if(!p||!Array.isArray(p.p)||p.p.some(n=>!Number.isFinite(n))||!Number.isFinite(p.yaw))continue;
  o.visual.group.position.set(...p.p);o.visual.group.quaternion.set(...Object.values(yawQuaternion(p.yaw)));o.fuel=p.fuel;o.load=p.load??0;syncParked(k);
  const a=p.controls;if(a){o.visual.lights(!!a.headlights);o.visual.state.wipers=!!a.wipers;o.visual.state.ignition=a.ignition!==false;if(dynamics)o.visual.restoreCondition(a);for(const [id,v] of o.visual.openers){if(a.doors?.[id])v.opener.restore(a.doors[id]);}}
 }},
 dispose(){if(disposed)return;disposed=true;if(session)session.rig.dispose();world?.free();parked.clear();doors.clear();for(const o of Object.values(items))o.visual.dispose();spur.removeFromParent();marks.removeFromParent();apron.dispose();asphalt.dispose();lineGeom.dispose();lineMat.dispose();}};
}

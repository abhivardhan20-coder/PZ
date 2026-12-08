export const fleet=Object.freeze({
 sedan:{id:'HZ100-A29',name:'Rivanta Vale',L:4.45,W:1.80,H:1.45,base:2.65,track:1.52,r:.317,rest:.35,mass:1280,frontForce:1830,roof:.87,ride:.58,home:[13.5,94.1,-Math.PI/2],color:0x1f4343,bodyHalf:.73},
 van:{id:'HZ100-A30',name:'Solokan Parcel 4',L:4.65,W:1.90,H:2.00,base:2.80,track:1.62,r:.340,rest:.36,mass:1760,frontForce:2150,roof:1.39,ride:.61,home:[74.0,91.75,Math.PI/2],color:0xe2ded0,bodyHalf:.78}
});
const vec=(x,y,z)=>({x,y,z});
export function yawQuaternion(yaw){return{x:0,y:Math.sin(yaw/2),z:0,w:Math.cos(yaw/2)};}
export function installTerrain(R,world,descriptors,{groups=false}={}){
 let n=0;const configure=(c,d)=>{if(groups)c.setCollisionGroups(physicsGroups(d.layer==='structure'?PHYSICS_LAYER.structure:PHYSICS_LAYER.terrain,PHYSICS_LAYER.vehicle));return c;};for(const d of descriptors){
  if(d.vertices?.length&&d.indices?.length){world.createCollider(configure(R.ColliderDesc.trimesh(new Float32Array(d.vertices),new Uint32Array(d.indices)).setFriction(.84),d));n++;}
  else if(d.type==='convexHull'&&d.vertices?.length){const c=R.ColliderDesc.convexHull(new Float32Array(d.vertices));if(c){world.createCollider(configure(c.setFriction(.78),d));n++;}}
  else if(d.position&&d.size){const [x,y,z]=d.position,[w,h,l]=d.size;const c=R.ColliderDesc.cuboid(w/2,h/2,l/2).setTranslation(x,y,z);if(d.yaw)c.setRotation(yawQuaternion(d.yaw));world.createCollider(configure(c,d));n++;}
 }return n;
}
export function mountVehicle(R,world,spec,start,load=0,{groups=false}={}){
 let rig=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...start.p).setRotation(yawQuaternion(start.yaw)).setLinearDamping(.085).setAngularDamping(.45).setCcdEnabled(true));
 const bodyCollider=R.ColliderDesc.cuboid(spec.bodyHalf,.238,spec.L*.447).setTranslation(0,-.075,0).setMass(spec.mass+Math.max(0,load)).setFriction(.61).setRestitution(.075);if(groups)bodyCollider.setCollisionGroups(physicsGroups(PHYSICS_LAYER.vehicle,PHYSICS_LAYER.terrain|PHYSICS_LAYER.structure|PHYSICS_LAYER.vehicle));world.createCollider(bodyCollider,rig);
 const vehicle=world.createVehicleController(rig);vehicle.indexUpAxis=1;vehicle.setIndexForwardAxis=2;
 const axles=[];for(const z of [-spec.base*.5,spec.base*.5])for(const x of [-spec.track*.5,spec.track*.5]){
  const connection=vec(x,-.035,z);vehicle.addWheel(connection,vec(0,-1,0),vec(1,0,0),spec.rest,spec.r);axles.push(connection);
  const i=axles.length-1;vehicle.setWheelSuspensionStiffness(i,spec===fleet.van?31:27);vehicle.setWheelSuspensionCompression(i,2.3);vehicle.setWheelSuspensionRelaxation(i,2.65);vehicle.setWheelMaxSuspensionTravel(i,.23);vehicle.setWheelMaxSuspensionForce(i,spec===fleet.van?14500:11200);vehicle.setWheelSideFrictionStiffness(i,1.45);
 }
 let turn=0,fuel=1,disposed=false;
 function control(dt,input={}){
  const v0=vehicle.currentVehicleSpeed(),speed=Math.abs(v0), throttle=input.ignition===false||fuel<=0?0:(Number(input.forward)||0)-(Number(input.reverse)||0);
  const want=(Number(input.left)||0)-(Number(input.right)||0),limit=.49/(1+speed*.087);
  turn+=(want*limit-turn)*(1-Math.exp(-dt*9));
  fuel=Math.max(0,fuel-Math.abs(throttle)*dt*.00013);
  const boost=Number(input.wetness)||0;
  for(let i=0;i<4;i++){
   const drive=i<2?spec.frontForce*throttle:0;
   vehicle.setWheelEngineForce(i,speed>25&&throttle>0?0:drive);
   vehicle.setWheelSteering(i,i<2?turn:0);vehicle.setWheelBrake(i,input.brake?2350:throttle===0?38:0);
   vehicle.setWheelFrictionSlip(i,1.57-.48*boost);
  }
  vehicle.updateVehicle(dt,undefined,undefined,c=>c.parent()?.handle!==rig.handle);
 }
 const snapshot=()=>({p:rig.translation(),q:rig.rotation(),v:rig.linvel(),fuel,turn,speedMps:Math.abs(vehicle.currentVehicleSpeed())});
 function reset(p,yaw){rig.setTranslation(vec(...p),true);rig.setRotation(yawQuaternion(yaw),true);rig.setLinvel(vec(0,0,0),true);rig.setAngvel(vec(0,0,0),true);turn=0;}
 return {rig,vehicle,axles,spec,control,snapshot,reset,get fuel(){return fuel;},setFuel(v){fuel=Math.min(1,Math.max(0,Number(v)||0));},
 dispose(){if(disposed)return;disposed=true;world.removeVehicleController(vehicle);world.removeRigidBody(rig);}};
}

// Rapier collision groups: upper 16 bits membership, lower 16 filter.
// Character walk queries retain their own authoritative spatial indices.
export const PHYSICS_LAYER=Object.freeze({terrain:1,structure:2,vehicle:4,character:8,loose:16,glass:32,trigger:64,sensor:128});
export function physicsGroups(member,mask){return ((member&65535)<<16|mask&65535)>>>0;}
export function parkVehicleCollider(R,world,spec,p,yaw){return world.createCollider(R.ColliderDesc.cuboid(spec.bodyHalf,.238,spec.L*.447).setTranslation(p[0],p[1]-.075,p[2]).setRotation(yawQuaternion(yaw)).setFriction(.61).setRestitution(.075).setCollisionGroups(physicsGroups(PHYSICS_LAYER.vehicle,PHYSICS_LAYER.vehicle|PHYSICS_LAYER.terrain|PHYSICS_LAYER.structure)));}

export function structureVehicleCollider(R,world,d){const [w,h,l]=d.size;return world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,l/2).setTranslation(...d.position).setRotation(yawQuaternion(d.yaw??0)).setFriction(.78).setCollisionGroups(physicsGroups(PHYSICS_LAYER.structure,PHYSICS_LAYER.vehicle)));}

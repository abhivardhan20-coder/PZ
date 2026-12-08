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
export function mountVehicle(R,world,spec,start,load=0,{groups=false,dynamics=false,condition=null}={}){
 const profile=handlingProfiles[spec===fleet.van?'van':'sedan'],policy=createDrivePolicy(spec,profile);let health=vehicleCondition(condition??{});
 let rig=world.createRigidBody(R.RigidBodyDesc.dynamic().setTranslation(...start.p).setRotation(yawQuaternion(start.yaw)).setLinearDamping(.085).setAngularDamping(.45).setCcdEnabled(true));
 const bodyCollider=R.ColliderDesc.cuboid(spec.bodyHalf,.238,spec.L*.447).setTranslation(0,dynamics?profile.cgY:-.075,0).setMass(spec.mass+Math.max(0,load)).setFriction(.61).setRestitution(.075);if(groups)bodyCollider.setCollisionGroups(physicsGroups(PHYSICS_LAYER.vehicle,PHYSICS_LAYER.terrain|PHYSICS_LAYER.structure|PHYSICS_LAYER.vehicle));world.createCollider(bodyCollider,rig);
 const vehicle=world.createVehicleController(rig);vehicle.indexUpAxis=1;vehicle.setIndexForwardAxis=2;
 const axles=[];for(const z of [-spec.base*.5,spec.base*.5])for(const x of [-spec.track*.5,spec.track*.5]){
  const connection=vec(x,-.035,z);vehicle.addWheel(connection,vec(0,-1,0),vec(1,0,0),spec.rest,spec.r);axles.push(connection);
  const i=axles.length-1;vehicle.setWheelSuspensionStiffness(i,dynamics?profile.stiffness:spec===fleet.van?31:27);vehicle.setWheelSuspensionCompression(i,dynamics?profile.compression:2.3);vehicle.setWheelSuspensionRelaxation(i,dynamics?profile.relaxation:2.65);vehicle.setWheelMaxSuspensionTravel(i,.23);vehicle.setWheelMaxSuspensionForce(i,spec===fleet.van?14500:11200);vehicle.setWheelSideFrictionStiffness(i,1.45);
 }
 let turn=0,fuel=1,disposed=false;
 function control(dt,input={}){
  if(dynamics){const q=rig.rotation(),v=rig.linvel(),signedSpeed=signedVehicleVelocity(q,v),lateralSpeed=(1-2*(q.y*q.y+q.z*q.z))*v.x+2*(q.x*q.z-q.w*q.y)*v.z;const a=policy.update(dt,input,{signedSpeed,lateralSpeed,fuel},health);turn=a.steer;/* Rapier raycast impulses do not wake a sleeping chassis. Wake on an actual driven-wheel request, including reverse from rest. */if(a.wheels.some(w=>Math.abs(w.drive)>1e-6))rig.wakeUp();fuel=Math.max(0,fuel-(Math.abs(a.throttle)*profile.fuelRate+(input.ignition===false?0:.000003))*dt);for(let i=0;i<4;i++){const w=a.wheels[i];vehicle.setWheelEngineForce(i,w.drive);vehicle.setWheelBrake(i,w.brake*dt);vehicle.setWheelSteering(i,w.steer);vehicle.setWheelFrictionSlip(i,w.grip);vehicle.setWheelSideFrictionStiffness(i,w.side);}vehicle.updateVehicle(dt,undefined,undefined,c=>c.parent()?.handle!==rig.handle);return;}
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
 const snapshot=()=>({p:rig.translation(),q:rig.rotation(),v:rig.linvel(),fuel,turn,speedMps:Math.abs(vehicle.currentVehicleSpeed()),signedSpeed:signedVehicleVelocity(rig.rotation(),rig.linvel()),drive:dynamics?{gear:policy.state.gear,rpm:policy.state.rpm,braking:policy.state.braking,reversing:policy.state.reversing,slip:policy.state.slip}:null});
 function reset(p,yaw){rig.setTranslation(vec(...p),true);rig.setRotation(yawQuaternion(yaw),true);rig.setLinvel(vec(0,0,0),true);rig.setAngvel(vec(0,0,0),true);turn=0;policy.reset();}
 return {rig,vehicle,axles,spec,control,snapshot,reset,get fuel(){return fuel;},condition:()=>vehicleCondition(health),setCondition(v){health=vehicleCondition(v);},setFuel(v){fuel=Math.min(1,Math.max(0,Number(v)||0));},
 dispose(){if(disposed)return;disposed=true;world.removeVehicleController(vehicle);world.removeRigidBody(rig);}};
}

// Rapier collision groups: upper 16 bits membership, lower 16 filter.
// Character walk queries retain their own authoritative spatial indices.
export const PHYSICS_LAYER=Object.freeze({terrain:1,structure:2,vehicle:4,character:8,loose:16,glass:32,trigger:64,sensor:128});
export function physicsGroups(member,mask){return ((member&65535)<<16|mask&65535)>>>0;}
export function parkVehicleCollider(R,world,spec,p,yaw){return world.createCollider(R.ColliderDesc.cuboid(spec.bodyHalf,.238,spec.L*.447).setTranslation(p[0],p[1]-.075,p[2]).setRotation(yawQuaternion(yaw)).setFriction(.61).setRestitution(.075).setCollisionGroups(physicsGroups(PHYSICS_LAYER.vehicle,PHYSICS_LAYER.vehicle|PHYSICS_LAYER.terrain|PHYSICS_LAYER.structure)));}

export function structureVehicleCollider(R,world,d){const [w,h,l]=d.size;return world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,l/2).setTranslation(...d.position).setRotation(yawQuaternion(d.yaw??0)).setFriction(.78).setCollisionGroups(physicsGroups(PHYSICS_LAYER.structure,PHYSICS_LAYER.vehicle)));}


// Tunable engineering baselines, not claimed manufacturer specifications.
// The existing geometry and fictional identity remain the source of dimensions.
export const handlingProfiles=Object.freeze({
 sedan:Object.freeze({cgY:-.12,frontShare:.59,driven:[0,1],steer:.49,steerRate:9,steerSpeed:.087,stiffness:27,compression:2.3,relaxation:2.65,travel:.23,maxForce:11200,grip:1.57,sideGrip:1.45,brake:2350,handbrake:2900,topSpeed:25,reverseSpeed:6.5,gears:[0,5,10,16,22],fuelRate:.00013}),
 van:Object.freeze({cgY:-.075,frontShare:.54,driven:[0,1],steer:.43,steerRate:6,steerSpeed:.12,stiffness:31,compression:2.6,relaxation:2.9,travel:.23,maxForce:14500,grip:1.48,sideGrip:1.28,brake:2700,handbrake:3200,topSpeed:20,reverseSpeed:5,gears:[0,4,8,13,17],fuelRate:.00018})
});
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
export function vehicleCondition(v={}){const unit=(n,f=1)=>Number.isFinite(n)?clamp(n,0,1):f;return {engine:unit(v.engine),brakes:unit(v.brakes),tires:Array.from({length:4},(_,i)=>unit(v.tires?.[i])),locked:v.locked===true};}
export function createDrivePolicy(spec,profile=handlingProfiles[spec===fleet.van?'van':'sedan']){
 let steer=0,throttle=0,gear=1;const wheels=Array.from({length:4},()=>({drive:0,brake:0,steer:0,grip:0,side:0}));const state={steer:0,throttle:0,gear:1,rpm:850,braking:false,reversing:false,slip:0,wheels};
 function update(dt,input={},kin={},condition=vehicleCondition()){
  dt=clamp(Number(dt)||0,0,.1);const speed=Number.isFinite(kin.signedSpeed)?kin.signedSpeed:0,abs=Math.abs(speed),wet=clamp(Number(input.wetness)||0,0,1),surface=clamp(Number(input.surfaceGrip)||1,.45,1.1);
  const requested=input.ignition===false||kin.fuel<=0?0:clamp((Number(input.forward)||0)-(Number(input.reverse)||0),-1,1),directionBrake=abs>.45&&requested*speed<0;
  const want=clamp((Number(input.left)||0)-(Number(input.right)||0),-1,1),limit=profile.steer/(1+abs*profile.steerSpeed);
  steer+=(want*limit-steer)*(1-Math.exp(-dt*profile.steerRate));
  const desired=directionBrake||input.brake||input.handbrake?0:requested;
  // A requested direction change at near-zero speed must not retain old throttle.
  if(desired*throttle<0)throttle=0;
  throttle+=(desired-throttle)*(1-Math.exp(-dt*(Math.abs(desired)<Math.abs(throttle)?12:4.5)));
  if(directionBrake||input.brake||input.handbrake||input.ignition===false||kin.fuel<=0)throttle=0;
  if(abs>profile.gears[gear]&&gear<profile.gears.length-1)gear++;else if(gear>1&&abs<profile.gears[gear-1]-1.2)gear--;
  const ratio=clamp(abs/(profile.gears[gear]??profile.topSpeed),0,1.4),rpm=clamp(850+ratio*4700+Math.abs(throttle)*600,850,6200);
  const cap=throttle<0?profile.reverseSpeed:profile.topSpeed,torque=clamp(1-abs/cap,.0,1)*(.86+.14*Math.abs(throttle));
  const braking=!!(input.brake||directionBrake||input.handbrake),lat=Number(kin.lateralSpeed)||0,slip=abs>.5?Math.min(1,Math.abs(lat)/Math.max(1,abs)):0,assist=1-clamp(slip-.12,0,.65);
  const turnRadius=Math.abs(steer)>1e-5?spec.base/Math.tan(Math.abs(steer)):Infinity;
  for(let i=0;i<4;i++){const w=wheels[i],tire=condition.tires[i],front=i<2,inner=(steer>0?i%2===0:i%2===1);
   w.steer=front?Math.sign(steer)*Math.atan(spec.base/Math.max(.1,turnRadius+(inner?-1:1)*spec.track*.5)):0;
   w.grip=profile.grip*(1-.31*wet)*surface*(.38+.62*tire)*(input.handbrake&&!front?.58:1);
   w.side=profile.sideGrip*(.5+.5*tire)*(input.handbrake&&!front?.48:1);
   w.drive=profile.driven.includes(i)?spec.frontForce*throttle*torque*condition.engine*(.45+.55*tire)*assist:0;
   w.brake=(input.brake||directionBrake?profile.brake*(front?1.12:.88):input.handbrake&&!front?profile.handbrake:requested===0&&Math.abs(throttle)<.015?38:0)*(.25+.75*condition.brakes);
  }
  Object.assign(state,{steer,throttle,gear:requested<0&&!directionBrake?-1:gear,rpm,braking,reversing:speed<-.2,slip});return state;
 }
 return {update,state,reset(){steer=throttle=0;gear=1;}};
}
export function signedVehicleVelocity(q,v){const x=2*(q.x*q.z+q.w*q.y),z=1-2*(q.x*q.x+q.y*q.y),y=2*(q.y*q.z-q.w*q.x);return -(x*v.x+y*v.y+z*v.z);}
export function damageVehicleCondition(current,impact,wheel=-1){const c=vehicleCondition(current),d=clamp((Math.max(0,Number(impact)||0)-3)/25,0,.45);c.engine=clamp(c.engine-d*.55,0,1);c.brakes=clamp(c.brakes-d*.20,0,1);if(Number.isInteger(wheel)&&wheel>=0&&wheel<4)c.tires[wheel]=clamp(c.tires[wheel]-d,0,1);return c;}

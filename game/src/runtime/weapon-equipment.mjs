import {assetFor,visualState,syncCosmeticModules} from 'pz/item-assets.mjs';
// Presentation only. B01 owns equipment, storage, reservations and identity.
export const WEAPON_SLOTS=Object.freeze(['primaryHand','secondaryHand','back','leftHip','rightHip']);
const hand=s=>s==='primaryHand'||s==='secondaryHand';
export function createWeaponEquipment(T,hero,library,firstPersonGrip,{craftFixture=false}={}){
 const records=new Map(),v=new T.Vector3(),q=new T.Quaternion(),p=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),worldQ=new T.Quaternion(),restQ=new T.Quaternion(),forward=new T.Vector3(0,0,1),legacyQ=new T.Quaternion().setFromEuler(new T.Euler(1.97,-.10,.10));let engine=null,harvestSample=null;const harvestGoal=new T.Vector3(),harvestOrigin=new T.Vector3(),harvestAxis=new T.Vector3(),harvestContact=new T.Vector3(),harvestPalm=new T.Vector3(),harvestApproach=new T.Vector3(),harvestQ=new T.Quaternion();const basis=new T.Matrix4(),sideAxis=new T.Vector3(),topAxis=new T.Vector3(),fwdAxis=new T.Vector3(),refQ=new T.Quaternion(),muzzlePoint=new T.Vector3();
 const root=new T.Group();root.name='B02 weapon projection';hero.group.add(root);
 const socketFor=slot=>slot==='primaryHand'?hero.sockets.right:slot==='secondaryHand'?hero.sockets.left:slot==='back'?hero.sockets.back:slot==='leftHip'?hero.sockets.leftHip:hero.sockets.rightHip;
 function clear(){for(const r of records.values()){r.model.removeFromParent();r.model.userData.disposeFixture?.();}records.clear();engine=null;harvestSample=null;}
 function align(r,anchor,rotation,marker){r.model.quaternion.copy(rotation);r.model.position.copy((marker==='GRIP_PRIMARY'?r.grip:r.holster).position).applyQuaternion(rotation).negate().add(anchor);}
 function sync(e,registry,{settle=false}={}){
  let changed=false;if(engine!==e){clear();engine=e;settle=true;changed=true;}
  const desired=new Map();const gear=e.equipment();for(const slot of WEAPON_SLOTS){const id=gear[slot],i=id&&e.get(id),d=i&&registry.require(i.definitionId);if(d?.components.weapon&&assetFor(d)||craftFixture&&d?.id==='PZ-TOOL-007')desired.set(id,{i,d,slot});}
  for(const [id,r] of records)if(!desired.has(id)){r.model.removeFromParent();r.model.userData.disposeFixture?.();records.delete(id);changed=true;}
  for(const [id,{i,d,slot}] of desired){let r=records.get(id);if(!r){const model=craftFixture&&d.id==='PZ-TOOL-007'?makeCraftSaw(T):library.instantiate(assetFor(d),'near',visualState(i,d));model.name='EQUIPPED_'+id;model.userData.equipmentInstance=id;root.add(model);r={id,model,d,slot,grip:model.getObjectByName('SOCKET_GRIP_PRIMARY'),second:model.getObjectByName('SOCKET_GRIP_SECONDARY'),contact:model.getObjectByName('SOCKET_CONTACT'),holster:model.getObjectByName('SOCKET_HOLSTER'),condition:i.condition,reloadBlend:0,aimBlend:0,age:settle?1:0,phase:settle?(hand(slot)?'Held':'Holstered'):(hand(slot)?'Drawing':'Holstering')};r.axis=new T.Vector3().copy((r.second??r.contact).position).sub(r.grip.position).normalize();records.set(id,r);changed=true;}else{if(r.slot!==slot){changed=true;r.slot=slot;r.age=settle?1:0;r.phase=hand(slot)?'Drawing':'Holstering';}if(r.condition!==i.condition){changed=true;if(!r.model.userData.disposeFixture)library.apply(r.model,visualState(i,d));r.condition=i.condition;}}
   if(d.components.ranged&&syncCosmeticModules(r.model,e,registry,id,library))changed=true;
   if(settle){r.age=1;r.phase=hand(slot)?'Held':'Holstered';}
  }
  return changed;
 }
 function update(dt,{first=false,busy=false,attack=false,aimedId=null,reloading=false,look=0,foodHands=false,harvest=null,craft=null}={}){
  harvestSample=null;
  for(const r of records.values()){
   const {slot,model,d}=r,two=d.equipmentHands===2,isHand=hand(slot),side=slot==='secondaryHand'?'L':'R',sign=side==='R'?1:-1,harvesting=slot==='primaryHand'&&harvest?.instanceId===r.id&&!foodHands&&!attack&&!reloading&&Number.isFinite(harvest.weight)&&harvest.weight>0&&Array.isArray(harvest.point)&&harvest.point.length===3&&harvest.point.every(Number.isFinite)&&Number.isFinite(harvest.backswing)&&Number.isFinite(harvest.lift),crafting=craftFixture&&slot==='primaryHand'&&craft?.instanceId===r.id&&['PZ-TOOL-007','PZ-TOOL-002'].includes(d.id)&&!engine?.equipment().secondaryHand&&craft.kind===(d.id==='PZ-TOOL-007'?'saw':'hammer')&&Number.isFinite(craft.weight)&&craft.weight>0&&Number.isFinite(craft.progress)&&[craft.point,craft.offhand].every(v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite))&&!foodHands&&!attack&&!reloading,fp=!crafting&&first&&slot==='primaryHand'&&!two&&!!firstPersonGrip&&!harvesting;
   r.age=Math.min(1,r.age+Math.max(0,dt)/.18);const blend=1-r.age*r.age*(3-2*r.age);r.phase=r.age<1?(isHand?'Drawing':'Holstering'):isHand?(busy?'Busy':'Held'):'Holstered';
   const anchor=fp?firstPersonGrip:socketFor(slot);if(!anchor)continue;
   // The same model moves between camera and rig. No second weapon mesh or ownership record.
   if(model.parent!==anchor)anchor.add(model);
   model.visible=!foodHands||!isHand;
   if(!model.visible)continue;
   const {grip,second,contact,holster}=r;
   const axis=r.axis;
   if(isHand&&d.components.ranged){
    // Presentation-only: model X=up and Y=forward. Never feed this pose into the ray query.
    const aiming=aimedId===r.id,loading=reloading&&slot==='primaryHand';
    const smooth=1-Math.exp(-Math.max(0,dt)*14);
    r.reloadBlend+=(Number(loading)-r.reloadBlend)*smooth;r.aimBlend+=(Number(aiming)-r.aimBlend)*smooth;
    r.phase=r.age<1?'Drawing':loading?'Busy':busy?'Busy':'Held';
    if(!fp){p.set(-sign*(two?.17:.22),1.11+.12*r.aimBlend-.14*r.reloadBlend,two?.14:.31);hero.group.localToWorld(p);hero.aimEquipmentPalm?.(side,p,1-blend*.7);}
    anchor.updateWorldMatrix(true,false);
    if(fp){anchor.parent.getWorldQuaternion(refQ);fwdAxis.set(0,-.19+.16*r.aimBlend-.48*r.reloadBlend,-1);}
    else {hero.group.getWorldQuaternion(refQ);fwdAxis.set(two?sign*(.72-.12*r.aimBlend):sign*.08,Math.max(-.55,Math.min(.55,look))*.65-.22+.13*r.aimBlend-.45*r.reloadBlend,two?.72:1);}
    fwdAxis.normalize().applyQuaternion(refQ);topAxis.set(0,1,0).applyQuaternion(refQ);sideAxis.crossVectors(topAxis,fwdAxis).normalize();topAxis.crossVectors(fwdAxis,sideAxis).normalize();
    anchor.getWorldQuaternion(worldQ).invert();fwdAxis.applyQuaternion(worldQ);topAxis.applyQuaternion(worldQ);sideAxis.applyQuaternion(worldQ);
    basis.makeBasis(topAxis,fwdAxis,sideAxis);q.setFromRotationMatrix(basis);
    if(r.reloadBlend>0.001)q.multiply(restQ.setFromAxisAngle(forward,sign*r.reloadBlend*.22));
    align(r,fp?b.set(.011,-.025,.016):b.set(0,0,0),q,'GRIP_PRIMARY');model.updateWorldMatrix(true,false);
    if(two&&second){second.getWorldPosition(p);hero.aimEquipmentPalm?.(side==='R'?'L':'R',p,1-blend*.7);}
   }else if(isHand&&two&&second&&!attack&&(!harvesting||!engine?.equipment().secondaryHand)){
    // Arm-only pose pass in Adventurer's existing animation adapter. Primary palm is kept
    // in front of torso; weapon axis aims across the body, then the other palm follows.
    const span=second.position.distanceTo(grip.position);
    p.set(-sign*Math.min(.22,span*.48+.06),1.05,.28);hero.group.localToWorld(p);
    hero.aimEquipmentPalm?.(side,p,1-blend*.75);anchor.updateWorldMatrix(true,false);
    a.set(sign, .10, .12).normalize();hero.group.getWorldQuaternion(worldQ);a.applyQuaternion(worldQ);anchor.getWorldQuaternion(worldQ);a.applyQuaternion(worldQ.invert());q.setFromUnitVectors(axis,a);
    align(r,b.set(0,0,0),q,'GRIP_PRIMARY');model.updateWorldMatrix(true,false);second.getWorldPosition(p);hero.aimEquipmentPalm?.(side==='R'?'L':'R',p,1-blend*.75);
   }else if(isHand){
    // Keep original crowbar attack orientation; align the actual socket to palm.
    if(fp){q.setFromUnitVectors(axis,a.set(0,1,-.18).normalize());align(r,b.set(.011,-.025,.016),q,'GRIP_PRIMARY');}
    else {if(d.id==='PZ-TOOL-001'&&side==='R')q.copy(legacyQ);else {q.setFromUnitVectors(axis,a.set(sign*.12,-.14,.98).normalize());restQ.setFromUnitVectors(axis,a.set(sign*.10,-.65,.75).normalize());q.slerp(restQ,blend);}align(r,b.set(0,0,0),q,'GRIP_PRIMARY');}
   }else{
    // Holster marker, not an additional item. Plank's original marker lies at its
    // edge so use midpoint of grip and contact for the centreline instead.
    if(slot==='back')a.set(.22,.96,.02).normalize();else a.set(0,-1,-.12).normalize();q.setFromUnitVectors(d.components.ranged?b.set(0,1,0):axis,a);
    if(slot==='back'&&d.id==='PZ-MAT-001'){b.copy(grip.position).lerp(contact.position,.5);model.quaternion.copy(q);model.position.copy(b).applyQuaternion(q).negate();}else align(r,b.set(0,0,0),q,'HOLSTER');
   }
   // Only visual state changes are eased. Grip remains fixed in the palm; a small
   // angular reveal for holsters avoids moving an attached weapon through its hand.
   if(!isHand&&blend>0){model.rotateOnAxis(forward,blend*.16);if(!(slot==='back'&&d.id==='PZ-MAT-001'))model.position.copy(holster.position).applyQuaternion(model.quaternion).negate();}
   if(harvesting&&contact&&grip){
    const w=Math.max(0,Math.min(1,harvest.weight));
    harvestContact.fromArray(harvest.point);hero.group.getWorldPosition(harvestOrigin);harvestOrigin.y+=1.20;
    harvestApproach.copy(harvestContact).sub(harvestOrigin);if(harvestApproach.lengthSq()<1e-6)harvestApproach.set(0,0,1).applyQuaternion(hero.group.getWorldQuaternion(worldQ));harvestApproach.normalize();
    harvestAxis.copy(contact.position).sub(grip.position);const span=harvestAxis.length();
    if(span>.01&&Number.isFinite(span)){
     harvestAxis.divideScalar(span);harvestGoal.copy(harvestContact).addScaledVector(harvestApproach,-span-Math.min(.45,Math.max(0,harvest.backswing)));harvestGoal.y+=Math.min(.30,Math.max(0,harvest.lift));
     // Existing arm CCD clamps to the original joint chain; never stretch bones or move the root.
     hero.aimEquipmentPalm?.('R',harvestGoal,w);anchor.updateWorldMatrix(true,false);anchor.getWorldPosition(harvestPalm);
     a.copy(harvestContact).sub(harvestPalm);if(a.lengthSq()>1e-6){a.normalize().applyQuaternion(anchor.getWorldQuaternion(worldQ).invert());harvestQ.setFromUnitVectors(harvestAxis,a);q.copy(model.quaternion).slerp(harvestQ,w);align(r,b.set(0,0,0),q,'GRIP_PRIMARY');}
     model.updateWorldMatrix(true,false);
     if(two&&second&&!engine?.equipment().secondaryHand){second.getWorldPosition(p);hero.aimEquipmentPalm?.('L',p,w);}
     contact.getWorldPosition(p);harvestSample={id:r.id,progress:harvest.progress,weight:w,contactErrorM:p.distanceTo(harvestContact),contact:p.toArray(),target:[...harvest.point],parent:model.parent?.name,offHand:!!(two&&second&&!engine?.equipment().secondaryHand)};
    }
   }
   if(crafting&&contact&&grip){
    // Retain the same rig-parented model in FP/TP. Orient the blade across the stock.
    const w=Math.max(0,Math.min(1,craft.weight));harvestContact.fromArray(craft.point);
    harvestAxis.copy(contact.position).sub(grip.position);const span=harvestAxis.length();
    // The survivor faces local +Z; the workbench contact is ahead in world -Z in the surveyed fixture.
    harvestApproach.set(0,0,-1);if(craft.kind==='hammer')harvestApproach.set(0,-.65,-.76).normalize();
    harvestGoal.copy(harvestContact).addScaledVector(harvestApproach,-span);hero.aimEquipmentPalm?.('R',harvestGoal,w);anchor.updateWorldMatrix(true,false);anchor.getWorldPosition(harvestPalm);
    a.copy(harvestContact).sub(harvestPalm);if(a.lengthSq()>1e-8){a.normalize();
     // Local +X is blade up; preserve that roll for saw instead of shortest-arc twist.
     if(craft.kind==='saw'){fwdAxis.copy(a);topAxis.set(0,1,0).addScaledVector(fwdAxis,-fwdAxis.y).normalize();sideAxis.crossVectors(topAxis,fwdAxis).normalize();basis.makeBasis(topAxis,fwdAxis,sideAxis);q.setFromRotationMatrix(basis);q.multiply(restQ.setFromUnitVectors(harvestAxis.normalize(),new T.Vector3(0,1,0)));q.premultiply(anchor.getWorldQuaternion(worldQ).invert());}
     else {a.applyQuaternion(anchor.getWorldQuaternion(worldQ).invert());q.setFromUnitVectors(harvestAxis.normalize(),a);}
     align(r,b.set(0,0,0),q,'GRIP_PRIMARY');}
    model.updateWorldMatrix(true,false);hero.aimEquipmentPalm?.('L',p.fromArray(craft.offhand),w);contact.getWorldPosition(p);
    const off=hero.sockets.left.getWorldPosition(new T.Vector3());harvestSample={id:r.id,progress:craft.progress,weight:w,contactErrorM:p.distanceTo(harvestContact),contact:p.toArray(),target:[...craft.point],parent:model.parent?.name,offHandErrorM:off.distanceTo(new T.Vector3().fromArray(craft.offhand))};
   }
   model.visible=true;model.updateWorldMatrix(true,false);
  }
 }
 function snapshot(){return [...records.values()].map(r=>({id:r.id,slot:r.slot,state:r.phase,assetId:r.model.userData.assetId,parent:r.model.parent?.name,reloadVisual:r.reloadBlend}));}
 function stateFor(id){const r=records.get(id);if(r)return r.phase;const l=engine?.location(id);return l?.kind==='world'?'Dropped':l?'Stored':null;}
 return {sync,update,clear,snapshot,stateFor,harvestSample:()=>harvestSample?structuredClone(harvestSample):null,clearHarvestSample:()=>{harvestSample=null;},muzzle:id=>{const r=records.get(id),o=r?.model.getObjectByName('SOCKET_MUZZLE');return o&&hand(r.slot)?o.getWorldPosition(muzzlePoint).toArray():null;},hasSlot:slot=>{for(const r of records.values())if(r.slot===slot)return true;return false;},dispose(){clear();root.removeFromParent();},contactSpan:id=>{const r=records.get(id);return r?.contact&&r?.grip?r.contact.position.distanceTo(r.grip.position):null;},get:id=>records.get(id)?.model};
}

// Fixture-only saw visual: existing canonical tool instance, no new item definition.
function makeCraftSaw(T){const root=new T.Group();root.userData.assetId='B06-fixture-saw';const wood=new T.MeshStandardMaterial({color:0x765137,roughness:.85}),steel=new T.MeshStandardMaterial({color:0x777d80,metalness:.8,roughness:.42});const g=[];
 function box(name,p,size,mat){const geo=new T.BoxGeometry(...size);g.push(geo);const m=new T.Mesh(geo,mat);m.name='VIS_'+name;m.position.fromArray(p);root.add(m);}
 // Local +Y points toward the tooth contact; +X is the blade's upper edge.
 box('blade',[.044,.205,0],[.082,.31,.003],steel);box('handle',[.04,0,0],[.085,.10,.035],wood);
 for(let j=0;j<18;j++){const geo=new T.ConeGeometry(.004,.009,3);g.push(geo);const m=new T.Mesh(geo,steel);m.rotation.z=Math.PI/2;m.position.set(.002,.055+j*.016,0);root.add(m);}
 for(const [name,p] of [['GRIP_PRIMARY',[.04,0,0]],['GRIP_SECONDARY',[.04,.055,0]],['CONTACT',[0,.32,0]],['HOLSTER',[.04,.08,0]]]){const o=new T.Group();o.name='SOCKET_'+name;o.position.fromArray(p);root.add(o);}
 root.userData.disposeFixture=()=>{for(const v of g)v.dispose();wood.dispose();steel.dispose();};return root;}

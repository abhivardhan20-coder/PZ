import * as T from 'three';
import {ADVENTURER as D} from 'pz/adventurer-data.mjs';
const decode=(s,C)=>new C(Uint8Array.from(atob(s),c=>c.charCodeAt(0)).buffer);
const ROT='rotation', POS='translation';
const nodeName=id=>'ADV_'+id;
const names=new Map(D.nodes.map(n=>[n.name,n.id]));
const playerScale=1.75/1.8244664;
let shared=null;
function resources(){
 if(shared)return shared;
 const material=new T.MeshStandardMaterial({name:'Adventurer original palette',vertexColors:true,color:0xffffff,metalness:D.material.metallicFactor,roughness:D.material.roughnessFactor});
 const geometry=D.parts.map(p=>{const g=new T.BufferGeometry();for(const [key,source,C,size] of [['position','position',Float32Array,3],['normal','normal',Float32Array,3],['skinIndex','joint',Uint8Array,4],['skinWeight','weight',Float32Array,4],['color','color',Float32Array,3]])g.setAttribute(key,new T.BufferAttribute(decode(p[source],C),size));g.setIndex(new T.BufferAttribute(decode(p.index,Uint16Array),1));return g;});
 const times=D.times.map(t=>decode(t,Float32Array));
 const union=new Map();for(const clip of D.clips)for(const [id,path] of clip.tracks)union.set(`${id}:${path}`,[id,path]);
 const clips=new Map(),gaitContacts=new Map();
 for(const clip of D.clips){
  const tracks=[],seen=new Set();let duration=0;
  function add(id,path,t,v){const name=nodeName(id)+(path===ROT?'.quaternion':'.position');if(path===ROT){for(let i=0;i<v.length;i+=4){const n=Math.hypot(v[i],v[i+1],v[i+2],v[i+3]);for(let k=0;k<4;k++)v[i+k]/=n;}}tracks.push(path===ROT?new T.QuaternionKeyframeTrack(name,t,v):new T.VectorKeyframeTrack(name,t,v));}
  for(const [id,path,timeIndex,value] of clip.tracks){const t=times[timeIndex];duration=Math.max(duration,t[t.length-1]);add(id,path,t,decode(value,Float32Array));seen.add(`${id}:${path}`);}
  // Native FBX clips omit constant channels. Complete each clip with the node's bind value
  // so crossfades never inherit a previous pose or accumulate procedural offsets.
  for(const [key,[id,path]] of union)if(!seen.has(key)){const v=D.nodes[id][path===ROT?'q':'p'];add(id,path,new Float32Array([0]),Float32Array.from(v));}
  // The forward/side run clips contain frames 0..19 at 24 Hz, but frame
  // 20 (the matching first pose) is absent. Close the cycle instead of
  // wrapping a moving foot abruptly at the final authored sample.
  if(['Run','Run_Left','Run_Right'].includes(clip.name)){
   const end=duration+1/24;
   for(const track of tracks){if(track.times.length<2)continue;const size=track.getValueSize(),ts=new Float32Array(track.times.length+1),vs=new Float32Array(track.values.length+size);ts.set(track.times);ts[ts.length-1]=end;vs.set(track.values);vs.set(track.values.subarray(0,size),track.values.length);track.times=ts;track.values=vs;}
   duration=end;
  }
  if(/^(Walk|Run)/.test(clip.name)){const foot=tracks.find(t=>t.name===nodeName(names.get('Foot.R'))+'.position');if(foot){let low=Infinity,at=0;for(let i=0;i<foot.times.length;i++)if(foot.values[i*3+1]<low){low=foot.values[i*3+1];at=foot.times[i];}gaitContacts.set(clip.name,at/duration);}}
  clips.set(clip.name,new T.AnimationClip(clip.name,duration,tracks).optimize());
 }
 shared={material,geometry,clips,gaitContacts,ib:decode(D.inverseBind,Float32Array)};return shared;
}
export const adventurerClipNames=Object.freeze(D.clips.map(c=>c.name));
export function adventurerLoopDiagnostics(){return ['Run','Run_Left','Run_Right'].map(name=>{const clip=resources().clips.get(name);let maxDegrees=0,maxTranslation=0;for(const track of clip.tracks){const n=track.getValueSize(),v=track.values,last=v.length-n;if(n===4){let dot=0;for(let i=0;i<n;i++)dot+=v[i]*v[last+i];maxDegrees=Math.max(maxDegrees,2*Math.acos(Math.min(1,Math.abs(dot)))*180/Math.PI);}else if(n===3){maxTranslation=Math.max(maxTranslation,Math.hypot(v[0]-v[last],v[1]-v[last+1],v[2]-v[last+2]));}}return {name,duration:clip.duration,maxDegrees,maxTranslation};});}
export function createAdventurer(){
 const r=resources(),group=new T.Group();group.name='PZ-CHR-001 Adventurer';
 const rig=new T.Group();rig.name='Adventurer normalized metre rig';rig.scale.setScalar(playerScale);rig.position.y=.00248516*playerScale;group.add(rig);
 const nodes=D.nodes.map(n=>{const o=n.id>=2?new T.Bone():new T.Group();o.name=nodeName(n.id);o.userData.sourceName=n.name;o.position.fromArray(n.p);o.quaternion.fromArray(n.q).normalize();o.scale.fromArray(n.s);return o;});
 D.nodes.forEach(n=>(n.parent<0?rig:nodes[n.parent]).add(nodes[n.id]));
 const bones=D.joints.map(i=>nodes[i]),inverses=D.joints.map((_,i)=>new T.Matrix4().fromArray(r.ib,i*16)),skeleton=new T.Skeleton(bones,inverses);
 const meshes=r.geometry.map((g,i)=>{const mesh=new T.SkinnedMesh(g,r.material);mesh.name='VIS_ADVENTURER_'+D.parts[i].name;mesh.position.fromArray(D.meshTransform.translation);mesh.quaternion.fromArray(D.meshTransform.rotation).normalize();mesh.scale.fromArray(D.meshTransform.scale);mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;nodes[0].add(mesh);return mesh;});
 group.updateMatrixWorld(true);for(const mesh of meshes)mesh.bind(skeleton,new T.Matrix4());
 // One skeleton and two draw calls; the separate head can be hidden for camera clipping.
 const mixer=new T.AnimationMixer(group),actions=new Map(),weights=new Map();let elapsed=0,gaitPhase=0,current='Idle',dead=false,disposed=false,dirForward=0,dirLateral=0;
 const actionFor=name=>{if(!actions.has(name)){const a=mixer.clipAction(r.clips.get(name));a.play();a.setEffectiveWeight(0);actions.set(name,a);}return actions.get(name);};
 const idle=actionFor('Idle');idle.setEffectiveWeight(1);weights.set('Idle',1);mixer.update(0);group.updateMatrixWorld(true);
 const bone=name=>nodes[names.get(name)];
 const wp=new T.Vector3(),wq=new T.Quaternion(),wm=new T.Matrix4(),inv=new T.Matrix4(),one=new T.Vector3(1,1,1);
 function socket(label,parent,position){const o=new T.Group();o.name='SOCKET_'+label;wm.compose(position,wq.identity(),one);inv.copy(parent.matrixWorld).invert().multiply(wm).decompose(o.position,o.quaternion,o.scale);parent.add(o);return o;}
 function palm(side){const wrist=bone('Wrist.'+side),mid=bone('Middle1.'+side);return socket('HAND_'+side,wrist,wrist.getWorldPosition(new T.Vector3()).lerp(mid.getWorldPosition(new T.Vector3()),.7));}
 const chest=bone('Chest'),backPos=chest.getWorldPosition(new T.Vector3());backPos.z=-.115;const hipPos=bone('Hips').getWorldPosition(new T.Vector3());hipPos.x+=.19;
 const sockets={right:palm('R'),left:palm('L'),back:socket('BACK',chest,backPos),hip:socket('HIP',bone('Hips'),hipPos)};
 sockets.leftHip=socket('HIP_L',bone('Hips'),hipPos.clone().add(new T.Vector3(.065,-.02,-.095)));sockets.rightHip=socket('HIP_R',bone('Hips'),hipPos.clone().add(new T.Vector3(-.445,-.02,-.095)));
 const leftCenter=bone('Middle2.L').getWorldPosition(new T.Vector3()).lerp(bone('Thumb2.L').getWorldPosition(new T.Vector3()),.5).lerp(bone('Middle1.L').getWorldPosition(new T.Vector3()),.25);sockets.left.position.copy(bone('Wrist.L').worldToLocal(leftCenter));
 // Calibrate the grip against the closed native sword hand. The original wrist
 // anchor is too high for this particular finger hierarchy.
 const sword=actionFor('Idle_Sword');idle.setEffectiveWeight(0);sword.setEffectiveWeight(1);sword.time=0;mixer.update(0);group.updateMatrixWorld(true);
 const gripCenter=bone('Middle2.R').getWorldPosition(new T.Vector3()).lerp(bone('Thumb2.R').getWorldPosition(new T.Vector3()),.5).lerp(bone('Middle1.R').getWorldPosition(new T.Vector3()),.25);
 sockets.right.position.copy(bone('Wrist.R').worldToLocal(gripCenter));sword.stop();actions.delete('Idle_Sword');
 // Calibrate flashlight against the actual native pointing pose, rather than the old rig.
 const pointing=actionFor('Idle_Gun_Pointing');idle.setEffectiveWeight(0);pointing.setEffectiveWeight(1);pointing.time=0;mixer.update(0);group.updateMatrixWorld(true);
 const flashlightSocket=new T.Group();flashlightSocket.name='SOCKET_FLASHLIGHT_R';sockets.right.add(flashlightSocket);const pointingQ=sockets.right.getWorldQuaternion(new T.Quaternion());flashlightSocket.quaternion.copy(pointingQ.invert().multiply(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(0,0,1))));sockets.flashlight=flashlightSocket;
 pointing.stop();actions.delete('Idle_Gun_Pointing');idle.enabled=true;idle.setEffectiveWeight(1);mixer.update(0);group.updateMatrixWorld(true);
 // IK for the imported model's missing crouch clips. Keep the original lower-leg support
 // targets while lowering the pelvis. This does not modify Hillview's locomotion/collision.
 const legs=['L','R'].map(side=>({upper:bone('UpperLeg.'+side),lower:bone('LowerLeg.'+side),end:bone('LowerLeg.'+side+'_end'),goal:new T.Vector3(),knee:new T.Vector3()}));
 const forwardBend=new T.Vector3(),h=new T.Vector3(),k=new T.Vector3(),e=new T.Vector3(),v=new T.Vector3(),axis=new T.Vector3(),bend=new T.Vector3(),desired=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3(),parentQ=new T.Quaternion(),inverseParent=new T.Quaternion(),corr=new T.Quaternion();let crouchBlend=0,airBlend=0,landingBlend=0,lean=0,turnLean=0;const poseStats={state:'idle',phase:0,footCorrections:0,maxCorrection:0};
 function aimBone(b,child,target,maxAngle=Math.PI){b.getWorldPosition(from);child.getWorldPosition(to);to.sub(from).normalize();v.copy(target).sub(from).normalize();if(to.lengthSq()<.5||v.lengthSq()<.5)return;corr.setFromUnitVectors(to,v);const angle=2*Math.acos(Math.min(1,Math.abs(corr.w)));if(angle>maxAngle)corr.slerp(identity,1-maxAngle/angle);b.parent.getWorldQuaternion(parentQ);corr.premultiply(inverseParent.copy(parentQ).invert()).multiply(parentQ);b.quaternion.premultiply(corr).normalize();b.updateWorldMatrix(false,true);}
 function crouchPose(amount){if(amount<.0001)return;group.updateMatrixWorld(true);for(const l of legs){l.end.getWorldPosition(l.goal);l.lower.getWorldPosition(l.knee);}const body=bone('Body');body.position.y-=amount*.00305;group.updateMatrixWorld(true);
  for(const l of legs){l.upper.getWorldPosition(h);l.lower.getWorldPosition(k);l.end.getWorldPosition(e);const a=h.distanceTo(k),b=k.distanceTo(e);axis.copy(l.goal).sub(h);const dist=T.MathUtils.clamp(axis.length(),Math.abs(a-b)+.0001,a+b-.0001);axis.normalize();bend.copy(l.knee).sub(h);bend.addScaledVector(axis,-bend.dot(axis));if(bend.lengthSq()<1e-8){bend.set(0,0,1).applyQuaternion(group.quaternion);bend.addScaledVector(axis,-bend.dot(axis));}bend.normalize();forwardBend.set(0,0,1).applyQuaternion(group.quaternion);forwardBend.addScaledVector(axis,-forwardBend.dot(axis)).normalize();bend.lerp(forwardBend,.65*amount).normalize();const along=(a*a+dist*dist-b*b)/(2*dist);desired.copy(h).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));aimBone(l.upper,l.lower,desired);aimBone(l.lower,l.end,l.goal);}
 }
 // Existing animation pass may apply an arm-only equipment target after native pose sampling.
 // CCD uses the same aimBone helper as the crouch adapter; never moves the rig root or legs.
 const equipmentGoal=new T.Vector3(),identity=new T.Quaternion(),footAt=new T.Vector3(),footGoal=new T.Vector3(),footBefore=new T.Vector3(),footDelta=new T.Vector3();const prePose=nodes.map(n=>({p:n.position.clone(),q:n.quaternion.clone()}));let hasOverlay=false,pelvisOffset=0;const supportLegs=legs.map(l=>({...l,plant:new T.Vector3(),planted:false,offset:0}));
 function aimEquipmentPalm(side,target,weight=1){const palm=side==='R'?sockets.right:sockets.left,upper=bone('UpperArm.'+side),lower=bone('LowerArm.'+side);if(!palm||!upper||!lower)return;group.updateMatrixWorld(true);const goal=palm.getWorldPosition(equipmentGoal).lerp(target,weight);for(let j=0;j<14;j++){aimBone(lower,palm,goal);aimBone(upper,palm,goal);if(palm.getWorldPosition(from).distanceToSquared(goal)<.000025)break;}}
 function resetPose(){for(const l of supportLegs){l.planted=false;l.offset=0;}airBlend=landingBlend=lean=turnLean=crouchBlend=pelvisOffset=0;dirForward=dirLateral=0;}
 function groundPose(dt,o,loco){poseStats.footCorrections=0;poseStats.maxCorrection=0;if(!o.world||!o.foot||loco.air){for(const l of supportLegs){l.planted=false;l.offset=0;}return;}group.updateMatrixWorld(true);for(const l of supportLegs){l.end.getWorldPosition(footAt);const support=o.world.footSupportExact?o.world.footSupportExact(o.foot,footAt.x,footAt.z):o.world.footSupport(o.foot,footAt.x,footAt.z);if(!Number.isFinite(support)){l.planted=false;continue;}const low=footAt.y-o.foot[1]<.16,near=low&&Math.abs(support-footAt.y)<.20;if(!near){l.planted=false;l.offset=0;continue;}if(!l.planted){l.plant.copy(footAt);l.planted=true;}if(l.plant.distanceToSquared(footAt)>.018){l.plant.copy(footAt);}l.offset=T.MathUtils.damp(l.offset,T.MathUtils.clamp(support+.025-footAt.y,-.065,.09),20,dt);footBefore.copy(footAt);footGoal.copy(footAt);footGoal.y+=l.offset;if(loco.speed>.08){footGoal.x+=T.MathUtils.clamp((l.plant.x-footAt.x)*.6,-.045,.045);footGoal.z+=T.MathUtils.clamp((l.plant.z-footAt.z)*.6,-.045,.045);}if(footGoal.distanceToSquared(footAt)>.000004){aimBone(l.upper,l.lower,l.lower.getWorldPosition(desired).addScaledVector(footDelta.copy(footGoal).sub(footAt),.35),.12);aimBone(l.lower,l.end,footGoal,.22);l.end.getWorldPosition(footAt);poseStats.footCorrections++;poseStats.maxCorrection=Math.max(poseStats.maxCorrection,footBefore.distanceTo(footAt));}}}
 const alias={'Backpedal':'Run_Back','Strafe Left':'Run_Left','Strafe Right':'Run_Right','Crouch Walk':'Walk','Crouch Idle':'Idle','Jump':'Run','Fall':'Idle','Land':'Idle','Crowbar Swing':'Sword_Slash','Defensive Shove':'Punch_Right'};
 function animate(dt,o={}){
  if(disposed)return;if(hasOverlay){for(let i=0;i<nodes.length;i++){nodes[i].position.copy(prePose[i].p);nodes[i].quaternion.copy(prePose[i].q);}hasOverlay=false;}dt=Math.max(0,Math.min(.1,Number(dt)||0));elapsed+=dt;const loco=o.locomotion;const speed=Math.max(0,Number(loco?.speed??o.speed)||0);const directionResponse=1-Math.exp(-dt*14);dirForward+=( (Number(o.forward)||0)-dirForward)*directionResponse;dirLateral+=( (Number(o.lateral)||0)-dirLateral)*directionResponse;const forward=Math.abs(dirForward)<.025?0:dirForward,lateral=Math.abs(dirLateral)<.025?0:dirLateral;const target=new Map();const add=(n,w)=>{if(w>1e-6&&r.clips.has(n))target.set(n,(target.get(n)||0)+w);};
  const explicit=o.clip&&(alias[o.clip]||o.clip);const strike=o.attack!=null&&Number.isFinite(o.attack)&&o.attack>0&&o.attack<=1;let strikeName=null,interaction=false;
  if(strike){strikeName=o.kind==='shove'?'Punch_Right':'Sword_Slash';add(strikeName,1);current=strikeName;}
  else if(o.dead){add('Death',1);current='Death';}
  else if(loco&&!loco.air&&speed<.35&&Number.isFinite(o.interact)){interaction=true;add('Interact',1);current='Interact';}
  else if(o.air&&!explicit){add(loco?'Idle':'Run',1);current=loco?'Idle':'Run';}
  else if(explicit&&r.clips.has(explicit)){add(explicit,1);current=explicit;}
  else {const movement=Math.max(T.MathUtils.smoothstep(speed,.08,.35),loco?.state==='turn'?.18:0),idleName=o.arm==='crowbar'?'Idle_Sword':o.arm==='flashlight'?'Idle_Gun_Pointing':'Idle';add(idleName,1-movement);const total=Math.abs(forward)+Math.abs(lateral);const fw=total?Math.abs(forward)/total:1,sw=total?Math.abs(lateral)/total:0;const run=T.MathUtils.smoothstep(speed,2.0,3.6);if(forward<0)add('Run_Back',movement*fw);else{add('Walk',movement*fw*(1-run));add('Run',movement*fw*run);}add(lateral<0?'Run_Left':'Run_Right',movement*sw);current=[...target].sort((a,b)=>b[1]-a[1])[0]?.[0]||idleName;}
  const moving=/^(Walk|Run)/;const stride=T.MathUtils.lerp(1.65,2.5,T.MathUtils.smoothstep(speed,2,3.6));gaitPhase=loco&&!explicit?loco.phase:(gaitPhase+dt*(explicit?1/(r.clips.get(explicit)?.duration||1):speed/stride))%1;
  for(const n of target.keys())if(!weights.has(n))weights.set(n,0);
  const response=dt===0&&explicit?1:1-Math.exp(-dt*(strike?30:16));let sum=0;for(const [n,w] of weights){const goal=target.get(n)||0;const next=w+(goal-w)*response;weights.set(n,next<.0001?0:next);sum+=weights.get(n);}
  if(sum<.0001){weights.set(current,1);sum=1;}
  for(const [n,w] of weights){if(w===0){const a=actions.get(n);if(a){a.stop();actions.delete(n);}weights.delete(n);continue;}const a=actionFor(n),clip=r.clips.get(n);a.enabled=true;a.setEffectiveWeight(w/sum);a.time=strikeName===n?Math.min(clip.duration-.00001,Math.max(0,o.attack*clip.duration)):n==='Death'&&o.dead?Math.min(clip.duration-.00001,dead?a.time+dt:0):interaction&&n==='Interact'?Math.min(clip.duration-.00001,o.interact*clip.duration):moving.test(n)?((gaitPhase+(loco?r.gaitContacts.get(n)??0:0))%1)*clip.duration:(!explicit&&!strike&&['Sword_Slash','Punch_Right'].includes(n))?a.time:elapsed%clip.duration;}
  dead=!!o.dead;mixer.update(0);if(loco){for(let i=0;i<nodes.length;i++){prePose[i].p.copy(nodes[i].position);prePose[i].q.copy(nodes[i].quaternion);}hasOverlay=true;}crouchBlend=T.MathUtils.damp(crouchBlend,o.crouch||o.clip==='Crouch Walk'||o.clip==='Crouch Idle'?1:0,14,dt);if(loco&&!explicit&&!o.dead){poseStats.state=loco.state;poseStats.phase=gaitPhase;poseStats.footCorrections=0;poseStats.maxCorrection=0;airBlend=T.MathUtils.damp(airBlend,loco.air?1:0,17,dt);landingBlend=T.MathUtils.damp(landingBlend,loco.landing,20,dt);lean=T.MathUtils.damp(lean,T.MathUtils.clamp(loco.acceleration*.009,-.10,.12),12,dt);turnLean=T.MathUtils.damp(turnLean,T.MathUtils.clamp(loco.turn*.018,-.11,.11),12,dt);crouchPose(Math.max(crouchBlend,.30*landingBlend,.20*(loco.anticipation??0)));const torso=bone('Chest');torso.rotateX(lean+.09*landingBlend);if(strike&&o.heavy){const wind=Math.sin(Math.PI*Math.min(1,o.attack));torso.rotateY(.16*wind);torso.rotateX(-.06*wind);}torso.rotateZ(turnLean+Math.sin(gaitPhase*Math.PI*2)*Math.min(.045,loco.injury*.12));if(airBlend>.005){for(const l of legs){l.upper.rotateX(-.24*airBlend);l.lower.rotateX(.42*airBlend);}torso.rotateX(.07*airBlend);}else{pelvisOffset=T.MathUtils.damp(pelvisOffset,loco.traversal.startsWith('step')?.025:0,12,dt);bone('Body').position.y-=pelvisOffset/(playerScale*100);groundPose(dt,o,loco);}}else crouchPose(crouchBlend);
 }
 return {group,mesh:meshes[0],meshes,bones,sockets,animate,aimEquipmentPalm,motion:{reset:resetPose,summary:()=>({weights:Object.fromEntries(weights),time:elapsed,clip:current,phase:gaitPhase,...poseStats,rootMotion:false,contacts:Object.fromEntries(r.gaitContacts)})},setFirstPerson(active){meshes[1].visible=!active;meshes[1].castShadow=!active;},dispose(){if(disposed)return;disposed=true;mixer.stopAllAction();mixer.uncacheRoot(group);skeleton.dispose();group.removeFromParent();}};
}
export function disposeAdventurerAssets(){if(!shared)return;for(const g of shared.geometry)g.dispose();shared.material.dispose();shared=null;}

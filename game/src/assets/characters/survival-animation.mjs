import * as T from 'three';
import {recordings} from 'pz/survival-motion-asset.mjs';
import {actionPose} from 'pz/survival-motion-core.mjs';

const names=['hips','spine','chest','neck','head','shoulderR','elbowR','handR','shoulderL','elbowL','handL',
 'thighR','kneeR','ankleR','thighL','kneeL','ankleL','toeR','toeL'];
const library=new Map();
const q=new T.Quaternion();
const decode=value=>new Int16Array(Uint8Array.from(atob(value),v=>v.charCodeAt(0)).buffer);
for(const item of recordings){
  const values=decode(item.quat),root=decode(item.root),times=Float32Array.from({length:item.count},(_,i)=>i*item.duration/(item.count-1));
  const tracks=names.map((name,index)=>{
    const rotations=[];
    for(let frame=0;frame<item.count;frame++){
      const o=(frame*names.length+index)*4;
      q.set(values[o],values[o+1],values[o+2],values[o+3]).normalize();
      rotations.push(q.x,q.y,q.z,q.w);
    }
    return new T.QuaternionKeyframeTrack('.bones['+name+'].quaternion',times,rotations);
  });
  const positions=[];
  for(const y of root)positions.push(0,.87+y*.0001,0);
  tracks.push(new T.VectorKeyframeTrack('.bones[hips].position',times,positions));
  library.set(item.name,{clip:new T.AnimationClip(item.name,item.duration,tracks),speed:item.speed});
}
const mirrors=new Map([
  [5,8],[6,9],[7,10],[8,5],[9,6],[10,7],[11,14],[12,15],[13,16],[14,11],[15,12],[16,13],[17,18],[18,17],
]);
const left=library.get('Strafe Left');
if(left){
  const tracks=left.clip.tracks.map(track=>{
    const match=track.name.match(/\[(.*?)\]/);
    const i=names.indexOf(match?.[1]),opposite=mirrors.get(i),values=track.values.slice();
    if(track.ValueTypeName==='quaternion')for(let k=0;k<values.length;k+=4){values[k+1]*=-1;values[k+2]*=-1;}
    else for(let k=0;k<values.length;k+=3)values[k]*=-1;
    const path=opposite===undefined?track.name:track.name.replace(match[1],names[opposite]);
    return new track.constructor(path,track.times,values,track.getInterpolation());
  });
  library.set('Strafe Right',{clip:new T.AnimationClip('Strafe Right',left.clip.duration,tracks),speed:left.speed});
}
export const motionClipNames=Object.freeze([...library.keys()]);

// Match the right-foot support phase across the recorded gait cycles.
const gaitCycles={
  Walk:{contact:.75,distance:1.70},Run:{contact:0,distance:2.43},
  Backpedal:{contact:.58,distance:1.65},'Crouch Walk':{contact:.50,distance:1.17},
  'Strafe Left':{contact:.50,distance:1.54},'Strafe Right':{contact:0,distance:1.54},
};

function footSolver(group,mesh,bones){
  const states=[{ankle:13,knee:12,hip:11,offset:0,elapsed:0,plant:null},{ankle:16,knee:15,hip:14,offset:0,elapsed:0,plant:null}];
  const ankle=new T.Vector3(),joint=new T.Vector3(),target=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3();
  const parent=new T.Quaternion(), correction=new T.Quaternion(),local=new T.Quaternion();
  return (dt,world,p,speed)=>{
    if(!world||!p){for(const state of states){state.plant=null;state.offset=0;}return;}
    group.updateMatrixWorld(true);
    for(const state of states){
      const bone=bones[state.ankle];
      bone.getWorldPosition(ankle);
      state.elapsed+=dt;
      if(state.elapsed>=1/28||state.height===undefined){
        state.elapsed=0;
        state.height=world.footSupport(p,ankle.x,ankle.z);
      }
      const nearGround=ankle.y-p[1]<.144;
      const desired=nearGround?T.MathUtils.clamp(state.height+.093-ankle.y,-.090,.125):0;
      state.offset=T.MathUtils.damp(state.offset,desired,22,dt);
      if(!nearGround||speed<.12||state.plant&&state.plant.distanceToSquared(ankle)>.040)state.plant=null;
      else if(!state.plant)state.plant=ankle.clone();
      target.copy(ankle);
      if(state.plant&&nearGround){
        target.x+=T.MathUtils.clamp((state.plant.x-ankle.x)*.42,-.066,.066);
        target.z+=T.MathUtils.clamp((state.plant.z-ankle.z)*.42,-.066,.066);
      }
      target.y+=state.offset;
      if(target.distanceToSquared(ankle)<.000015)continue;
      for(const j of [state.knee,state.hip,state.knee]){
        const pivot=bones[j];pivot.getWorldPosition(joint);bone.getWorldPosition(ankle);
        a.copy(ankle).sub(joint).normalize();b.copy(target).sub(joint).normalize();
        correction.setFromUnitVectors(a,b);
        pivot.parent.getWorldQuaternion(parent);
        local.copy(parent).invert().multiply(correction).multiply(parent);
        correction.identity().slerp(local,.64);pivot.quaternion.premultiply(correction);
        pivot.updateMatrixWorld(true);
      }
    }
  };
}

export function createMotionDriver(group,mesh,bones,variant){
  const mixer=new T.AnimationMixer(mesh),actions=new Map(),weights=new Map();
  const fixFeet=footSolver(group,mesh,bones);
  const sampledPose=bones.map(bone=>bone.quaternion.clone());
  const swingPose=new Float64Array(11);
  let gaitPhase=0,fallen=0,stance=0,lastClip='Idle';
  function action(name){
    let found=actions.get(name);
    if(!found){
      const bank=library.get(name);found=mixer.clipAction(bank.clip);
      if(variant)found.time=(variant*.267)%bank.clip.duration;
      found.play();actions.set(name,found);
    }
    return found;
  }
  function frame(dt,{speed=0,forward=1,lateral=0,crouch=false,air=false,attack=0,kind='',state='',dead=false,
    world,foot,look=0,arm='',clip:forced}={}){
    // Three skips unchanged bindings. Clear last frame's procedural offsets before sampling.
    for(let i=0;i<bones.length;i++)bones[i].quaternion.copy(sampledPose[i]);
    const step=Math.max(0,Math.min(.15,dt));
    const synchronized=!variant&&!forced;
    let name='Walk',run=0;
    if(variant){
      name=state==='Pursue'?'Zombie Pursuit':variant===1?'Zombie Shuffle':variant===2?'Zombie Limp Left':'Zombie Limp Right';
    }else if(crouch)name='Crouch Walk';
    else if(Math.abs(lateral)>Math.abs(forward)*1.25&&Math.abs(lateral)>.08)name=lateral<0?'Strafe Left':'Strafe Right';
    else if(forward<-.12)name='Backpedal';
    else run=T.MathUtils.smoothstep(speed,2.05,3.45);
    const motion=forced||crouch?1:synchronized?T.MathUtils.smoothstep(speed,.06,.62):Math.min(1,speed/.29);
    const target=new Map();
    if(forced&&library.has(forced))target.set(forced,1);
    else {
      target.set('Idle',1-motion);
      if(motion>0){
        target.set(name,motion*(1-run));
        if(run>0)target.set('Run',motion*run);
      }
    }
    if(!actions.size)for(const [n,w] of target)weights.set(n,w);
    for(const key of target.keys())action(key);
    let sum=0,loudest=-1;
    for(const n of actions.keys()){
      const w=T.MathUtils.damp(weights.get(n)??0,target.get(n)??0,13,step);
      weights.set(n,w);sum+=w;if(w>loudest){loudest=w;lastClip=n;}
    }
    if(synchronized){
      const distance=T.MathUtils.lerp(gaitCycles[name].distance,gaitCycles.Run.distance,run);
      gaitPhase=(gaitPhase+step*Math.min(2.1,speed/distance))%1;
    }
    for(const [n,a] of actions){
      const w=weights.get(n)/Math.max(.0001,sum),record=library.get(n);
      a.enabled=w>.001;
      a.setEffectiveWeight(w);
      const cycle=synchronized?gaitCycles[n]:undefined;
      if(cycle){
        a.time=((gaitPhase+cycle.contact)%1)*record.clip.duration;
        a.setEffectiveTimeScale(0);
      }else{
        const rate=n==='Idle'||forced?1:T.MathUtils.clamp(Math.sqrt(Math.max(.16,speed)/Math.max(.35,record.speed)),.50,1.82);
        a.setEffectiveTimeScale(rate);
      }
    }
    mixer.update(step);
    for(let i=0;i<bones.length;i++)sampledPose[i].copy(bones[i].quaternion);
    stance=T.MathUtils.damp(stance,crouch?.079:0,14,step);
    fallen=T.MathUtils.damp(fallen,dead?1:0,8,step);
    mesh.position.set(0,-stance,fallen*.31);mesh.rotation.x=fallen*Math.PI*.485;
    bones[4].rotateX(T.MathUtils.clamp(look*.30,-.20,.20));
    if(!variant){
      const running=weights.get('Run')??0;
      bones[3].rotateX(-.12*running);
      bones[7].rotateY(-.24*running);bones[10].rotateY(.24*running);
    }
    if(air){bones[11].rotateX(-.19);bones[14].rotateX(-.27);bones[12].rotateX(.53);bones[15].rotateX(.66);}
    if(arm==='crowbar'&&!attack&&!variant){
      bones[5].rotateX(-.11);bones[6].rotateX(-.15);
    }
    if(state==='Stagger')bones[2].rotateX(-.22);
    if(state==='Attack'){
      const lift=Math.max(0,Math.min(1,attack/.43));
      bones[5].rotateX(-.95*lift);bones[8].rotateX(-1.02*lift);
      bones[2].rotateX(.16*lift);
    }
    if(attack>0&&!variant){
      const a=actionPose(kind,attack,swingPose);
      bones[5].rotation.set(a[6],a[7],a[8]);
      bones[6].rotation.x=a[9];
      bones[2].rotateY(a[10]);
      if(kind==='shove')bones[8].rotation.x=a[6]*.83;
    }
    fixFeet(step,air||dead?null:world,foot,speed);
  }
  return {frame,summary:()=>({clip:lastClip,time:actions.get(lastClip)?.time??0,phase:gaitPhase,
    gait:Object.fromEntries([...actions].filter(([name])=>gaitCycles[name]).map(([name,action])=>[name,action.time/action.getClip().duration])),
    weights:Object.fromEntries([...weights].filter(([,w])=>w>.01)),bones:names,rootMotion:false}),
    dispose(){mixer.stopAllAction();mixer.uncacheRoot(mesh);}};
}

// B05-P09: pure, bounded arm overlay. No damage, item mutation or animation event callbacks.
export const HARVEST_RECOVERY_SECONDS=.18;
const poseClamp=x=>Math.max(0,Math.min(1,x));
const poseEase=x=>{x=poseClamp(x);return x*x*(3-2*x);};
const posePoint=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite);
export function harvestPose(active,target,recovery=0){
 if(!target||typeof target.instanceId!=='string'||!posePoint(target.point))return null;
 const pending=active?.id==='useTool'&&active.instanceId===target.instanceId&&Number.isFinite(active.duration)&&active.duration>0&&Number.isFinite(active.remaining);
 if(active&&!pending)return null;
 if(!pending&&!(Number.isFinite(recovery)&&recovery>0))return null;
 const progress=pending?poseClamp(1-active.remaining/active.duration):1;
 const weight=pending?poseEase(progress/.23):poseEase(recovery/HARVEST_RECOVERY_SECONDS);
 if(weight<=0)return null;
 const wind=progress<.40?poseEase(progress/.40):1-poseEase((progress-.40)/.60);
 const collect=target.kind==='claim'||target.kind==='collect';
 return {instanceId:target.instanceId,point:[...target.point],progress,weight,kind:target.kind,backswing:wind*(collect?.10:target.kind==='bamboo'?.24:.40),lift:wind*(collect?.05:target.kind==='bamboo'?.10:.28)};
}
// Conservative stance screen derived from the original arm/contact socket measurements.
// Inspection can remain available further away; never stretch the arm to meet a proxy.
export function harvestContactEligible(point,feet,span){
 if(!posePoint(point)||!posePoint(feet)||!Number.isFinite(span)||span<=.01)return false;
 const height=point[1]-feet[1],planar=Math.hypot(point[0]-feet[0],point[2]-feet[2]);
 return height>=.80&&height<=1.55&&planar>=.30&&Math.hypot(planar,height-1.20)<=span+.42;
}

// B06-P05 bounded fixture overlay. Authoritative action time supplies phase; no commit callback.
export function craftFixturePose(active,station,tool,recovery=0){
 if(station?.live!==false||!tool||!['PZ-TOOL-007','PZ-TOOL-002'].includes(tool.definitionId)||tool.condition<10)return null;
 const saw=tool.definitionId==='PZ-TOOL-007',pending=active?.id===(saw?'fixture:b06:craft':'fixture:b06:hammer-preview')&&active.toolId===tool.instanceId&&Number.isFinite(active.duration)&&active.duration>0&&Number.isFinite(active.remaining)&&active.remaining>=0&&active.remaining<=active.duration;
 if(active&&!pending)return null;
 if(!posePoint(station.sockets?.contact)||!posePoint(station.sockets?.offhand))return null;
 if(!pending&&!(Number.isFinite(recovery)&&recovery>0))return null;
 const progress=pending?poseClamp(1-active.remaining/active.duration):1,weight=pending?poseEase(progress/.05):poseEase(recovery/.18);if(weight<=0)return null;
 const phase=progress*(saw?12:6)*2*Math.PI,stroke=saw?.065*Math.sin(phase):0,lift=saw?0:.10*(1-Math.cos(phase));
 const point=[...station.sockets.contact];point[2]+=stroke;point[1]+=lift;
 return {instanceId:tool.instanceId,kind:saw?'saw':'hammer',point,offhand:[...station.sockets.offhand],progress,weight,axis:saw?[0,0,1]:[0,-1,0]};
}

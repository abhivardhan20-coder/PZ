export const FIXED_DT=1/60;

export function createFixedClock(maxSteps=6){
  let accumulator=0,discarded=0,steps=0;
  return {
    reset(){accumulator=0;discarded=0;steps=0;},
    advance(dt,tick){
      const elapsed=Number.isFinite(dt)?Math.max(0,dt):0;
      const admitted=Math.min(.1,elapsed);
      discarded+=elapsed-admitted;
      accumulator+=admitted;steps=0;
      while(accumulator>=FIXED_DT-1e-10&&steps<maxSteps){
        accumulator=Math.max(0,accumulator-FIXED_DT);steps++;
        if(tick(FIXED_DT)===false){accumulator=0;break;}
      }
      if(accumulator>=FIXED_DT){
        const excess=Math.floor(accumulator/FIXED_DT)*FIXED_DT;
        accumulator-=excess;discarded+=excess;
      }
      return accumulator/FIXED_DT;
    },
    get steps(){return steps;},get discarded(){return discarded;},get accumulator(){return accumulator;},
  };
}

export function createCameraArm(){
  let length=null,clearFor=0;
  return {
    reset(){length=null;clearFor=0;},
    update(desired,allowed,dt){
      const limit=Math.max(0,Math.min(desired,allowed));
      if(length===null||limit<length){length=limit;clearFor=0;return length;}
      if(limit-length<.012){clearFor=0;return length;}
      clearFor+=dt;
      if(clearFor>.05)length+=Math.min(limit-length,4.2*dt,(limit-length)*(1-Math.exp(-11*dt)));
      return length;
    },
  };
}

export function cameraBox(id,p,size,yaw=0,opaque=true){
  const half=size.map(n=>Math.max(.002,n*.5));
  const c=Math.cos(yaw),s=Math.sin(yaw);
  return {id,p,half,c,s,opaque,
    lowX:p[0]-Math.abs(c)*half[0]-Math.abs(s)*half[2],highX:p[0]+Math.abs(c)*half[0]+Math.abs(s)*half[2],
    lowZ:p[2]-Math.abs(s)*half[0]-Math.abs(c)*half[2],highZ:p[2]+Math.abs(s)*half[0]+Math.abs(c)*half[2]};
}

const CELL=2.5;
export function createVolumeIndex(boxes,dynamic=()=>[]){
  const buckets=new Map();
  for(const b of boxes){
    for(let i=Math.floor(b.lowX/CELL);i<=Math.floor(b.highX/CELL);i++){
      for(let j=Math.floor(b.lowZ/CELL);j<=Math.floor(b.highZ/CELL);j++){
        let row=buckets.get(i);if(!row){row=new Map();buckets.set(i,row);}
        let list=row.get(j);if(!list){list=[];row.set(j,list);}
        list.push(b);
      }
    }
  }
  const seen=new Set(),empty=Object.freeze([]);
  function clip(origin,d,box,r,best){
    const x=origin[0]-box.p[0],z=origin[2]-box.p[2],c=box.c,s=box.s;
    const px=c*x-s*z,py=origin[1]-box.p[1],pz=s*x+c*z;
    const vx=c*d[0]-s*d[2],vy=d[1],vz=s*d[0]+c*d[2];
    let near=0,far=best;
    for(let i=0;i<3;i++){
      const h=box.half[i]+r,p=i===0?px:i===1?py:pz,v=i===0?vx:i===1?vy:vz;
      if(Math.abs(v)<1e-10){if(Math.abs(p)>h)return best;continue;}
      const f=(-h-p)/v,g=(h-p)/v;
      near=Math.max(near,Math.min(f,g));far=Math.min(far,Math.max(f,g));
      if(near>far)return best;
    }
    // A player eye can begin within the inflated skin beside a wall. Motion
    // away from the nearest face is safe when the uninflated box is clear.
    if(near<=0&&r>0){
      let axis=-1,gap=0;
      for(let i=0;i<3;i++){
        const p=i===0?px:i===1?py:pz,outside=Math.abs(p)-box.half[i];
        if(outside>gap){gap=outside;axis=i;}
      }
      if(axis!==-1&&(axis===0?px*vx:axis===1?py*vy:pz*vz)>0)return best;
    }
    return Math.min(best,near);
  }
  function sweep(origin,d,r=.17,opaqueOnly=false){
    const x=origin[0],z=origin[2],endX=x+d[0],endZ=z+d[2];
    const a=Math.floor((Math.min(x,endX)-r)/CELL),b=Math.floor((Math.max(x,endX)+r)/CELL);
    const f=Math.floor((Math.min(z,endZ)-r)/CELL),g=Math.floor((Math.max(z,endZ)+r)/CELL);
    let fraction=1,checks=0,id=null;
    seen.clear();
    function consider(box){
      if(opaqueOnly&&!box.opaque)return;
      checks++;
      const t=clip(origin,d,box,r,fraction);
      if(t<fraction){fraction=t;id=box.id;}
    }
    for(let i=a;i<=b;i++)for(let j=f;j<=g;j++)for(const box of buckets.get(i)?.get(j)??empty){
      if(seen.has(box))continue;seen.add(box);consider(box);
    }
    for(const box of dynamic(x,z,Math.hypot(d[0],d[2])+r))consider(box);
    return {fraction,checks,id};
  }
  return {sweep,boxCount:boxes.length};
}

export const CROWBAR_ACTIONS=Object.freeze({
  swing:{duration:.66,contact:.43,frames:[
    [0,.29,-.33,-.63,-.19,-.21,.22,-.27,-.13,-.11,-.22,0],
    [.23,.39,-.23,-.54,-.48,-.46,.65,-.86,-.48,-.67,-.85,.27],
    [.43,.08,-.19,-.77,-.57,.31,-.37,-1.39,.53,-.32,-.58,-.24],
    [.64,-.15,-.31,-.66,-.23,.46,-.65,-.97,.60,.18,-.47,-.39],
    [1,.29,-.33,-.63,-.19,-.21,.22,-.27,-.13,-.11,-.22,0],
  ]},
  shove:{duration:.49,contact:.46,frames:[
    [0,.29,-.33,-.63,-.19,-.21,.22,-.27,-.13,-.11,-.22,0],
    [.26,.25,-.27,-.54,-.03,-.17,.25,-.63,-.14,-.16,-.92,.1],
    [.46,.19,-.26,-.93,-.62,.14,.03,-1.38,.12,-.18,-.22,-.12],
    [.68,.23,-.31,-.78,-.41,-.06,.16,-.95,.04,-.11,-.42,-.04],
    [1,.29,-.33,-.63,-.19,-.21,.22,-.27,-.13,-.11,-.22,0],
  ]},
});
export function actionPose(kind,progress,out=new Float64Array(11)){
  const frames=(CROWBAR_ACTIONS[kind]??CROWBAR_ACTIONS.swing).frames;
  const t=Math.max(0,Math.min(1,progress||0));
  const i=frames.findIndex((f,j)=>j>0&&t<=f[0]);
  const a=frames[i-1],b=frames[i],r=(t-a[0])/(b[0]-a[0]),u=r*r*(3-2*r);
  for(let j=0;j<out.length;j++)out[j]=r===1?b[j+1]:a[j+1]+(b[j+1]-a[j+1])*u;
  return out;
}


// Presentation-only state derived from committed fixed-step movement. This
// never moves the controller, creates a new collider or changes save data.
const clampMotion=(x,a,b)=>Math.max(a,Math.min(b,x));
const angleMotion=(a,b)=>Math.atan2(Math.sin(b-a),Math.cos(b-a));
export function createLocomotionState(){
 let yaw=0,speed=0,phase=0,land=0,wasGrounded=true,previousSpeed=0,vertical=0,accel=0,turn=0,state='idle',traversal='flat',changed=0,previousState='idle';
 const value={state:'idle',previousState:'idle',traversal:'flat',speed:0,forward:0,lateral:0,phase:0,landing:0,air:false,vertical:0,turn:0,acceleration:0,injury:0,yaw:0,changed:0};
 function reset(initialYaw=0){yaw=initialYaw;speed=phase=land=previousSpeed=vertical=accel=turn=changed=0;wasGrounded=true;state=previousState='idle';traversal='flat';Object.assign(value,{state,previousState,traversal,speed,forward:0,lateral:0,phase,landing:0,air:false,vertical,turn,acceleration:0,injury:0,anticipation:0,direction:'forward',yaw,changed});}
 function update(dt,{displacement=[0,0,0],lookYaw=0,grounded=true,verticalVelocity=0,crouch=false,mobility=1,sprint=false,jog=false,intended=false,aim=false,anticipation=0}={}){
  if(!Number.isFinite(dt)||dt<=0||!displacement.every(Number.isFinite)||!Number.isFinite(lookYaw))return value;
  const [dx,dy,dz]=displacement,actual=Math.hypot(dx,dz)/dt,angle=angleMotion(yaw,lookYaw+Math.PI);
  // Retain camera-relative reverse and strafe semantics. Dead zone only at
  // rest; aiming always faces the camera bearing. Limit rotation per tick.
  const maxRate=actual>.15||aim?9:4.2,delta=!aim&&actual<.08&&Math.abs(angle)<.20?0:clampMotion(angle,-maxRate*dt,maxRate*dt);
  yaw+=delta;turn+=(delta/dt-turn)*(1-Math.exp(-dt*14));
  speed=actual;accel+=(clampMotion((speed-previousSpeed)/dt,-16,16)-accel)*(1-Math.exp(-dt*10));previousSpeed=speed;
  const forward=(dx*Math.sin(yaw)+dz*Math.cos(yaw))/dt,lateral=(-dx*Math.cos(yaw)+dz*Math.sin(yaw))/dt;
  if(grounded&&!wasGrounded)land=clampMotion(-vertical/8,.20,1)*.24;else land=Math.max(0,land-dt);
  wasGrounded=grounded;vertical=verticalVelocity;
  const grade=actual>.10?dy/Math.max(.0001,Math.hypot(dx,dz)):0;
  traversal=!grounded?'air':Math.abs(dy)>.035&&actual>.08?(dy>0?'step-up':'step-down'):Math.abs(grade)>.12?(grade>0?'slope-up':'slope-down'):'flat';
  let next;
  if(!grounded)next=verticalVelocity>0?'jump-rise':'fall';
  else if(land>0)next='land';
  else if(anticipation>0)next='jump-anticipation';
  else if(crouch)next=speed>.10?'crouch-walk':'crouch-idle';
  else if(speed<.08)next=Math.abs(turn)>.45?'turn':intended?'blocked':'idle';
  else if(mobility<.94)next='injured';
  else if(forward<-.12&&Math.abs(forward)>=Math.abs(lateral)*.65)next='reverse';
  else if(Math.abs(lateral)>.12&&Math.abs(lateral)>Math.abs(forward)*1.5)next='strafe';
  else if(sprint&&speed>3.5)next='sprint';
  else if(speed>3.15)next='run';
  else if(jog&&speed>2.05)next='jog';
  else next='walk';
  if(next!==state){previousState=state;state=next;changed++;}
  const stride=crouch?1.12:1.65+.85*clampMotion((speed-2)/1.6,0,1);
  if(grounded&&speed>.025)phase=(phase+Math.hypot(dx,dz)/stride)%1;else if(next==='turn')phase=(phase+Math.abs(delta)*.18)%1;
  Object.assign(value,{state,previousState,traversal,speed,forward,lateral,phase,landing:land/.24,air:!grounded,vertical,turn,acceleration:accel,injury:clampMotion(1-mobility,0,1),anticipation:clampMotion(anticipation,0,1),direction:Math.abs(forward)>.12&&Math.abs(lateral)>.12?'diagonal':Math.abs(lateral)>Math.abs(forward)?'lateral':forward<0?'reverse':'forward',yaw,changed});
  return value;
 }
 return {update,reset,value};
}
export function createShoulderOffset(initial=1){let current=initial;return {reset(v=1){current=v;},update(target,dt){current+=(target-current)*(1-Math.exp(-Math.max(0,dt)*11));return current;}};}

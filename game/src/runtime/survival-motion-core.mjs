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

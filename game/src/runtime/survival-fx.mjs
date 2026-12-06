import * as T from 'three';

const PARTICLES=72, DECALS=20, FLOOR_LIFE=12;
const attitude=new T.Vector3();
function blotTexture(){
  const side=64,bytes=new Uint8Array(side*side*4);
  for(let y=0,i=0;y<side;y++)for(let x=0;x<side;x++,i+=4){
    const u=(x+0.5)/side*2-1,v=(y+0.5)/side*2-1;
    const angle=Math.atan2(v,u);
    const edge=.70+.096*Math.sin(angle*5+.4)+.062*Math.cos(angle*9)+.028*Math.sin(angle*17);
    const radial=Math.hypot(u,v*1.12);
    const feather=Math.max(0,Math.min(1,(edge-radial)/.13));
    const grain=.80+.12*Math.sin(u*47+v*25)*Math.cos(v*48-u*22);
    bytes[i]=128;bytes[i+1]=19;bytes[i+2]=27;bytes[i+3]=Math.round(255*feather*grain);
  }
  const texture=new T.DataTexture(bytes,side,side);
  texture.colorSpace=T.SRGBColorSpace;
  texture.magFilter=T.LinearFilter;
  texture.minFilter=T.LinearMipmapLinearFilter;
  texture.generateMipmaps=true;
  texture.needsUpdate=true;
  return texture;
}

export function createBloodEffects(world){
  const group=new T.Group();group.name='Transient combat effects';
  const xyz=new Float32Array(PARTICLES*3),size=new Float32Array(PARTICLES),alpha=new Float32Array(PARTICLES);
  const geo=new T.BufferGeometry();
  for(const [key,buffer,itemSize] of [['position',xyz,3],['radius',size,1],['alpha',alpha,1]]){
    geo.setAttribute(key,new T.BufferAttribute(buffer,itemSize).setUsage(T.DynamicDrawUsage));
  }
  geo.setDrawRange(0,0);
  const material=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      #include <common>
      #include <logdepthbuf_pars_vertex>
      attribute float radius;
      attribute float alpha;
      varying float vAlpha;
      void main(){
        vec4 viewPosition=modelViewMatrix*vec4(position,1.0);
        gl_Position=projectionMatrix*viewPosition;
        #include <logdepthbuf_vertex>
        gl_PointSize=clamp((radius*810.0)/max(.5,-viewPosition.z),1.0,18.0);
        vAlpha=alpha;
      }`,
    fragmentShader:`
      #include <logdepthbuf_pars_fragment>
      varying float vAlpha;
      void main(){
        vec2 local=gl_PointCoord-.5;
        float mask=1.0-smoothstep(.105,.50,length(local)*1.17);
        if(mask<.02)discard;
        #include <logdepthbuf_fragment>
        float light=1.05-dot(local,vec2(.35,.4));
        gl_FragColor=vec4(vec3(.39,.017,.034)*light,vAlpha*mask);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const sprites=new T.Points(geo,material);sprites.frustumCulled=false;sprites.name='Airborne blood';group.add(sprites);
  const texture=blotTexture(),plane=new T.PlaneGeometry(1,1);
  const decals=Array.from({length:DECALS},()=>{
    const mat=new T.MeshBasicMaterial({map:texture,color:0x8a4850,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,opacity:0});
    const mesh=new T.Mesh(plane,mat);mesh.name='Transient blood stain';mesh.visible=false;
    mesh.rotation.order='YXZ';mesh.rotation.x=-Math.PI*.5;group.add(mesh);
    return {mesh,age:Infinity,strength:0};
  });
  const droplets=[];
  let next=0,seed=92731,bursts=0;
  function random(){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    return seed/4294967296;
  }
  function stain(ground,extent,strength){
    const slot=decals[next++%decals.length];
    const {mesh}=slot;
    slot.age=0;slot.strength=strength;
    mesh.visible=true;mesh.position.set(ground[0],ground[1]+.017,ground[2]);
    mesh.rotation.y=random()*Math.PI*2;
    mesh.scale.set(extent,extent*(.54+random()*.46),1);
    mesh.material.opacity=strength;
  }
  function burst(foot,direction,{height=1.28,intensity=1}={}){
    const count=Math.round(14*intensity);
    bursts++;
    for(let i=0;i<count;i++){
      const sideways=(random()-.5)*3.1*intensity,spread=.45+random()*2.1*intensity;
      const force=i%4===0?-spread*.48:spread;
      if(droplets.length===PARTICLES)droplets.shift();
      droplets.push({x:foot[0]-direction[0]*.11+(random()-.5)*.17,y:foot[1]+height+(random()-.5)*.19,z:foot[2]-direction[1]*.11+(random()-.5)*.17,
        dx:direction[0]*force+direction[1]*sideways,dy:.3+random()*1.65,dz:direction[1]*force-direction[0]*sideways,
        ground:[...foot],age:0,size:(.015+random()*.028)*intensity,mark:i%2===0});
    }
  }
  function update(dt){
    if(!droplets.length&&!decals.some(d=>d.mesh.visible))return;
    const elapsed=Math.min(.1,Math.max(0,dt));
    for(let i=droplets.length-1;i>=0;i--){
      const drop=droplets[i];drop.age+=elapsed;
      const nextX=drop.x+drop.dx*elapsed,nextZ=drop.z+drop.dz*elapsed;
      attitude.set(nextX,drop.y+drop.dy*elapsed,nextZ);drop.dy-=8.2*elapsed;
      const support=world.walk(drop.ground,nextX,nextZ);
      if(!support||drop.age>1.38){droplets.splice(i,1);continue;}
      drop.ground=support;
      if(attitude.y<=support[1]+.035){
        if(drop.mark)stain(support,.060+drop.size*3.6,.44+random()*.44);
        droplets.splice(i,1);continue;
      }
      drop.x=attitude.x;drop.y=attitude.y;drop.z=attitude.z;
    }
    for(let i=0;i<droplets.length;i++){
      const d=droplets[i];xyz.set([d.x,d.y,d.z],i*3);
      size[i]=d.size;alpha[i]=Math.min(.94,(1.4-d.age)*1.4);
    }
    for(const a of Object.values(geo.attributes))a.needsUpdate=true;
    geo.setDrawRange(0,droplets.length);
    for(const d of decals){
      if(!d.mesh.visible)continue;
      d.age+=elapsed;d.mesh.visible=d.age<FLOOR_LIFE;
      const fade=Math.min(1,(FLOOR_LIFE-d.age)/2.5);
      d.mesh.material.opacity=d.mesh.visible?d.strength*fade:0;
    }
  }
  function clear(){
    droplets.length=0;geo.setDrawRange(0,0);
    for(const d of decals){d.mesh.visible=false;d.age=Infinity;}
    bursts=0;next=0;
  }
  function dispose(){
    geo.dispose();material.dispose();plane.dispose();texture.dispose();
    decals.forEach(d=>d.mesh.material.dispose());group.removeFromParent();
  }
  return {group,burst,update,clear,dispose,stats:()=>({
    bursts,particles:droplets.length,decals:decals.filter(d=>d.mesh.visible).length,
  })};
}

let contactTexture,contactGeometry,contactMaterial;
export function createInfectedContactShadow(){
  if(!contactTexture){
    const side=64,bytes=new Uint8Array(side*side*4);
    for(let y=0,i=0;y<side;y++)for(let x=0;x<side;x++,i+=4){
      const r=Math.hypot((x+.5)/side*2-1,(y+.5)/side*2-1);
      bytes[i]=bytes[i+1]=bytes[i+2]=0;bytes[i+3]=Math.round(95*Math.pow(Math.max(0,1-r),1.35));
    }
    contactTexture=new T.DataTexture(bytes,side,side);
    contactTexture.minFilter=contactTexture.magFilter=T.LinearFilter;contactTexture.needsUpdate=true;
    contactGeometry=new T.PlaneGeometry(.91,.78);
    contactMaterial=new T.MeshBasicMaterial({map:contactTexture,transparent:true,depthWrite:false,
      polygonOffset:true,polygonOffsetFactor:-2});
  }
  const shadow=new T.Mesh(contactGeometry,contactMaterial);shadow.name='Infected contact shadow';
  shadow.rotation.x=-Math.PI/2;shadow.position.y=.019;return shadow;
}
export function disposeContactShadows(){
  contactGeometry?.dispose();contactMaterial?.dispose();contactTexture?.dispose();
  contactTexture=contactGeometry=contactMaterial=null;
}

// Presentation consumes only an already committed P03/P06 event. The watermark is
// bounded by the immutable target catalogue; reset from the restored snapshot, not zero.
export function createHarvestFeedback(schema,impact,noise){
 const serials=new Map(),defs=new Map(schema.list().map(d=>[d.id,d]));
 function reset(snapshot){serials.clear();for(const [id] of defs)serials.set(id,snapshot?.targets?.[id]?.lastEventSerial??0);}
 function confirmed(p,result,snapshot,actor){
  const d=defs.get(p?.targetId),s=d&&snapshot?.targets?.[d.id],point=result?.point;
  if(d?.permission!=='approved'||!result?.ok||!result.vegetation||!s||!Number.isSafeInteger(result.eventSerial)||result.eventSerial!==p.eventSerial||s.lastEventSerial!==p.eventSerial||s.revision!==p.targetRevision+1||result.eventSerial<=(serials.get(d.id)??0)||!Array.isArray(point)||point.length!==3||!point.every(Number.isFinite))return false;
  try{schema.validate(d.id,s);}catch{return false;}
  const receipt=(snapshot.harvests??[]).find(r=>r.origin.targetId===d.id&&r.origin.eventSerial===p.eventSerial);
  if(result.harvestOutput&&receipt?.instanceId!==result.harvestOutput)return false;
  const gather=receipt?.kind==='claim'||receipt?.kind==='collect';
  const material=gather?'vegetation-rustle':d.kind==='bamboo'?'vegetation-bamboo':'wood';
  const normal=Array.isArray(actor)&&actor.length===3&&actor.every(Number.isFinite)?actor.map((v,i)=>v-point[i]):[0,1,0];
  // One event is shared by the existing audio and sound-event subscriber. AI hears
  // the existing noise queue once, at the verified impact rather than the camera.
  serials.set(d.id,result.eventSerial);
  const event={id:'vegetation:'+d.id+':'+result.eventSerial,material,kind:'vegetation',position:[...point],normal,sourceItemInstance:p.id,intensity:1,surface:false};
  try{impact.emit(event);}catch(err){console.warn('Harvest effect failed',err);}
  try{noise(gather?3:d.kind==='bamboo'?6:10,point);}catch(err){console.warn('Harvest noise failed',err);}
  return true;
 }
 reset();return Object.freeze({reset,confirmed,stats:()=>({targets:serials.size,serials:Object.fromEntries(serials)})});
}

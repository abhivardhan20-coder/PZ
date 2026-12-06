// B02-P07: bounded transient presentation; never mutates gameplay or inventory.
const freeze=o=>Object.freeze(o);
const profile=(color,kind,count,life,speed,freq,seconds,volume,shake,mark=false)=>freeze({color,kind,count,life,speed,freq,seconds,volume,shake,mark});
export const IMPACT_PROFILES=freeze({
 'craft-saw':profile(0xc2a078,'dust',6,.32,.6,1250,.18,.12,0,false),
 'craft-hammer':profile(0xb08b62,'chip',3,.23,.7,780,.10,.13,0,false),
 wood:profile(0xb08b62,'chip',8,.43,1.5,950,.16,.20,.008,true),
 'vegetation-bamboo':profile(0x85945a,'chip',5,.32,1.1,1380,.12,.13,.003,false),
 'vegetation-rustle':profile(0x81945c,'dust',3,.24,.55,1900,.16,.075,0,false),
 metal:profile(0xe4b77c,'chip',5,.24,1.9,3600,.19,.18,.009,true),
 glass:profile(0xb6dce1,'chip',12,.40,1.65,4900,.20,.17,.006,false),
 concrete:profile(0xb4b0a2,'dust',12,.48,1.1,510,.20,.20,.009,true),
 plastic:profile(0x9bada4,'chip',5,.30,1.0,1450,.12,.14,.004,true),
 fabric:profile(0xaca69b,'dust',5,.28,.65,420,.10,.12,.002,false),
 soil:profile(0x9a8064,'dust',10,.45,.9,360,.16,.15,.003,false),
 organic:profile(0x8c8377,'dust',5,.22,.55,520,.13,.19,.007,false),
 training:profile(0xc5bda4,'dust',6,.25,.75,800,.13,.16,.005,false),
 swing:profile(0,'none',0,0,0,850,.16,.12,0),
 draw:profile(0,'none',0,0,0,1300,.09,.11,0),
 holster:profile(0,'none',0,0,0,680,.10,.10,0),
 broken:profile(0,'none',0,0,0,2300,.22,.18,0),
 shot:profile(0xffe0a0,'chip',3,.065,1.4,1450,.17,.22,.012),
 empty:profile(0,'none',0,0,0,1750,.065,.085,0),
 reload:profile(0,'none',0,0,0,1100,.12,.10,0),
 'food-bite':profile(0,'none',0,0,0,780,.11,.063,0),
 'food-sip':profile(0,'none',0,0,0,490,.14,.055,0),
 'food-pour':profile(0,'none',0,0,0,640,.22,.072,0),
 'food-package':profile(0,'none',0,0,0,1760,.11,.056,0),
 'medical-wrap':profile(0,'none',0,0,0,980,.13,.052,0)
});
export const FX_LIMITS=freeze({chips:80,dust:96,marks:16,history:128,voices:12});
const vec=v=>Array.isArray(v)&&v.length===3&&v.every(Number.isFinite);
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
export function spatialMix(position,listener,yaw=0,inside=false){
 if(!vec(position)||!vec(listener)||!Number.isFinite(yaw))return {gain:0,pan:0,lowpass:600};
 const dx=position[0]-listener[0],dy=position[1]-listener[1],dz=position[2]-listener[2],d=Math.hypot(dx,dy,dz);
 return {gain:d>=32?0:1/(1+(d/5)**2)*(1-clamp((d-24)/8,0,1)),pan:clamp((dx*Math.cos(yaw)-dz*Math.sin(yaw))/Math.max(1,d),-1,1),lowpass:Math.max(400,(inside?3300:9600)/(1+d*.07))};
}
export function createImpactEffects(T,{sound=()=>{},stopSound=()=>{}}={}){
 const root=new T.Group();root.name='B02 bounded impact effects';
 const chipGeo=new T.TetrahedronGeometry(1,0),chipMat=new T.MeshBasicMaterial({color:0xffffff});
 const chips=new T.InstancedMesh(chipGeo,chipMat,FX_LIMITS.chips);chips.count=0;chips.frustumCulled=false;chips.instanceMatrix.setUsage(T.DynamicDrawUsage);root.add(chips);
 const dustGeo=new T.BufferGeometry(),xyz=new Float32Array(FX_LIMITS.dust*3),rgb=new Float32Array(xyz.length);dustGeo.setAttribute('position',new T.BufferAttribute(xyz,3).setUsage(T.DynamicDrawUsage));dustGeo.setAttribute('color',new T.BufferAttribute(rgb,3).setUsage(T.DynamicDrawUsage));dustGeo.setDrawRange(0,0);
 const dustMat=new T.PointsMaterial({size:.038,vertexColors:true,transparent:true,opacity:.55,depthWrite:false});const dust=new T.Points(dustGeo,dustMat);dust.frustumCulled=false;root.add(dust);
 const pixels=new Uint8Array(32*32*4);for(let y=0;y<32;y++)for(let x=0;x<32;x++){const i=(y*32+x)*4,r=Math.hypot((x-15.5)/16,(y-15.5)/16);pixels.set([80,72,62,Math.round(155*Math.max(0,1-r)**1.6)],i);}
 const texture=new T.DataTexture(pixels,32,32);texture.needsUpdate=true;texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearFilter;
 const markGeo=new T.PlaneGeometry(1,1),markMat=new T.MeshBasicMaterial({map:texture,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
 const marks=new T.InstancedMesh(markGeo,markMat,FX_LIMITS.marks);marks.count=0;marks.frustumCulled=false;root.add(marks);
 const make=()=>({age:Infinity,life:0,x:0,y:0,z:0,vx:0,vy:0,vz:0,size:0,color:new T.Color(),normal:new T.Vector3()});
 const chipPool=Array.from({length:FX_LIMITS.chips},make),dustPool=Array.from({length:FX_LIMITS.dust},make),markPool=Array.from({length:FX_LIMITS.marks},make),history=[],seen=new Set(),subscribers=new Set();
 const dummy=new T.Object3D(),up=new T.Vector3(0,0,1);let cp=0,dp=0,mp=0,impulse=0,kick=0,seed=840207,accepted=0,duplicates=0,disposed=false,pending=false;
 const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const clearPool=pool=>{for(const p of pool)p.age=Infinity;};
 function publish(e){history.push(e);seen.add(e.id);if(history.length>FX_LIMITS.history){const old=history.shift();seen.delete(old.id);}for(const f of subscribers)try{f(e);}catch(err){console.warn('Impact listener failed',err);}}
 function emit(input){if(disposed||!input||typeof input.id!=='string'||!input.id||!vec(input.position)||!Object.hasOwn(IMPACT_PROFILES,input.material))return false;if(seen.has(input.id)){duplicates++;return false;}const p=IMPACT_PROFILES[input.material],n=vec(input.normal)?input.normal:[0,1,0],len=Math.hypot(...n)||1,normal=n.map(v=>v/len),strength=Number.isFinite(input.intensity)?clamp(input.intensity,.2,1.5):1;
  const event=freeze({id:input.id,material:input.material,kind:input.kind??'impact',position:freeze([...input.position]),normal:freeze(normal),intensity:strength,sourceItemInstance:input.sourceItemInstance??null,amount:Number.isFinite(input.amount)?input.amount:null,surface:input.surface===true,variant:Math.floor(rand()*4),audibleRadius:32,loudness:p.volume*strength});publish(event);accepted++;pending=pending||p.count>0||p.mark&&event.surface;
  try{sound(event,p);}catch(err){console.warn('Impact audio failed',err);}
  for(let j=0;j<Math.round(p.count*strength);j++){const o=p.kind==='chip'?chipPool[cp++%chipPool.length]:dustPool[dp++%dustPool.length];o.age=0;o.life=p.life*(.7+rand()*.6);[o.x,o.y,o.z]=event.position;o.vx=(normal[0]*.6+(rand()-.5)*1.2)*p.speed;o.vy=(normal[1]*.6+rand()*.8)*p.speed;o.vz=(normal[2]*.6+(rand()-.5)*1.2)*p.speed;o.size=(.012+rand()*.018)*strength;o.leaf=event.material==='vegetation-bamboo';o.color.setHex(p.color).multiplyScalar(.8+rand()*.3);}
  if(p.mark&&event.surface&&Math.hypot(...normal)>.9){const o=markPool[mp++%markPool.length];o.age=0;o.life=8;o.normal.set(...normal);o.x=event.position[0]+normal[0]*.006;o.y=event.position[1]+normal[1]*.006;o.z=event.position[2]+normal[2]*.006;o.size=.065*strength;}
  impulse=Math.min(.022,impulse+p.shake*strength);kick=(event.variant%2?1:-1)*impulse*.45;return true;
 }
 function update(dt){if(disposed||!Number.isFinite(dt)||dt<0)return;impulse*=Math.exp(-dt*19);kick*=Math.exp(-dt*19);if(!pending&&!chips.count&&!dustGeo.drawRange.count&&!marks.count)return;pending=false;let i=0;for(const o of chipPool){if(o.age>=o.life)continue;o.age+=dt;if(o.age>=o.life)continue;o.x+=o.vx*dt;o.y+=o.vy*dt-2.5*dt*dt;o.z+=o.vz*dt;o.vy-=5*dt;dummy.position.set(o.x,o.y,o.z);dummy.rotation.set(o.age*8,o.age*11,o.age*5);const scale=o.size*(1-.5*o.age/o.life);if(o.leaf)dummy.scale.set(scale*.65,scale*1.6,scale*.16);else dummy.scale.setScalar(scale);dummy.updateMatrix();chips.setMatrixAt(i,dummy.matrix);chips.setColorAt(i++,o.color);}chips.count=i;chips.instanceMatrix.needsUpdate=true;if(chips.instanceColor)chips.instanceColor.needsUpdate=true;
  i=0;for(const o of dustPool){if(o.age>=o.life)continue;o.age+=dt;if(o.age>=o.life)continue;o.x+=o.vx*dt;o.y+=o.vy*dt;o.z+=o.vz*dt;const fade=1-.65*o.age/o.life;const j=i++*3;xyz[j]=o.x;xyz[j+1]=o.y;xyz[j+2]=o.z;rgb[j]=o.color.r*fade;rgb[j+1]=o.color.g*fade;rgb[j+2]=o.color.b*fade;}dustGeo.setDrawRange(0,i);dustGeo.attributes.position.needsUpdate=true;dustGeo.attributes.color.needsUpdate=true;
  i=0;for(const o of markPool){if(o.age>=o.life)continue;o.age+=dt;if(o.age>=o.life)continue;dummy.position.set(o.x,o.y,o.z);dummy.quaternion.setFromUnitVectors(up,o.normal);dummy.scale.setScalar(o.size*Math.min(1,(o.life-o.age)/.8));dummy.updateMatrix();marks.setMatrixAt(i++,dummy.matrix);}marks.count=i;marks.instanceMatrix.needsUpdate=true;
 }
 function clear({resetHistory=false}={}){clearPool(chipPool);clearPool(dustPool);clearPool(markPool);chips.count=marks.count=0;dustGeo.setDrawRange(0,0);impulse=kick=0;pending=false;try{stopSound();}catch{}if(resetHistory){history.length=0;seen.clear();}}
 return {root,emit,update,clear,impulse:scale=>[impulse*clamp(scale,0,1),kick*clamp(scale,0,1)],history:()=>history.slice(),subscribe:f=>{subscribers.add(f);return()=>subscribers.delete(f);},stats:()=>({chips:chips.count,dust:dustGeo.drawRange.count,marks:marks.count,geometries:disposed?0:3,materials:disposed?0:3,textures:disposed?0:1,accepted,duplicates,history:history.length}),dispose(){if(disposed)return;clear({resetHistory:true});disposed=true;subscribers.clear();root.removeFromParent();chips.dispose();marks.dispose();for(const x of [chipGeo,chipMat,dustGeo,dustMat,markGeo,markMat,texture])x.dispose();}};
}

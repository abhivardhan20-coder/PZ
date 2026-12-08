import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {createOpener} from 'pz/a14-operable-kit.mjs';
import {fleet,vehicleCondition} from 'pz/a29-vehicle-core.mjs';
export function buildVehicle(config={},seed=840129,services={}){
 const {THREE:T}=services,s=fleet[config.variant||'sedan'],van=s===fleet.van,parent=new T.Group();parent.name='VIS_'+s.id.replace('-','_');
 const owned=new Set(),materials={},wheelNodes=[],openers=new Map();
 function mat(k,c,r,m=0,other={}){const a=new T.MeshStandardMaterial({name:'MAT_'+s.id+'_'+k,color:c,roughness:r,metalness:m,...other});materials[k]=a;owned.add(a);}
 mat('paint',s.color,.30,.55,{side:T.DoubleSide});mat('paintShadow',s.color,.48,.45);mat('trim',0x343737,.81,.08);mat('well',0x202020,.96,0);
 mat('rim',0x959c9b,.45,.68);mat('steel',0x666c6c,.63,.63);mat('glass',0xa4bdc0,.12,.16,{transparent:true,opacity:.28,side:T.DoubleSide,depthWrite:false});mat('rubber',0x1c1d1c,.88,.00);
 mat('lamp',0xede1c9,.26,.18);mat('tail',0xa33126,.34,.18);mat('reverse',0xd6dbd7,.24,.12);mat('signal',0xcd9a3a,.43,.12);if(config.dynamics){mat('signalLeft',0xcd9a3a,.43,.12);mat('signalRight',0xcd9a3a,.43,.12);}mat('fabric',0x6b6a63,.88);mat('console',0x383b3a,.74,.1);mat('needle',0xf8ae7f,.48,.06);mat('mirror',0xc4c8ca,.091,.91);
 function use(p,g,k,x=0,y=0,z=0){owned.add(g);const o=new T.Mesh(g,materials[k]);o.position.set(x,y,z);o.castShadow=k!=='glass';o.receiveShadow=true;p.add(o);return o;}
 const box=(p,k,w,h,d,x,y,z)=>use(p,new T.BoxGeometry(w,h,d),k,x,y,z);
 function strip(p,k,quads){const g=new T.BufferGeometry(),v=[],ids=[];for(const q of quads){const o=v.length/3;v.push(...q.flat());ids.push(o,o+1,o+2,o,o+2,o+3);}g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setIndex(ids);g.computeVertexNormals();return use(p,g,k);}
 const L=s.L/2,W=s.W/2;
 const shape=z=> W-(Math.pow(Math.abs(z/L),4)*.13);
 const low=z=>{let d=Math.min(Math.abs(z-s.base/2),Math.abs(z+s.base/2)),r=s.r+.045;return d<r?-.24+Math.sqrt(r*r-d*d):-.327;};
 for(const sign of [-1,1]){
  const qs=[];
  for(let i=0;i<128;i++){const u=-L+.028+(2*L-.056)*i/128,v=-L+.028+(2*L-.056)*(i+1)/128,c=(u+v)*.5;
   const top=(van?c>=-.98&&c<=.02:c>=-.98&&c<=.98)?-.085:.23;
   const a=low(u),b=low(v);if(a>=top&&b>=top)continue;
   qs.push([[sign*shape(u),Math.min(a,top-.0001),u],[sign*shape(v),Math.min(b,top-.0001),v],[sign*shape(v),top,v],[sign*shape(u),top,u]]);
  }
  strip(parent,'paint',qs);
  for(const z of [-s.base/2,s.base/2]){
   const q=[];for(let i=0;i<16;i++){const a=i/16*Math.PI,b=(i+1)/16*Math.PI,r=s.r+.046;
    const p=t=>[sign*(W-.007),-.24+Math.sin(t)*r,z+Math.cos(t)*r],u=t=>[sign*(W-.054),-.24+Math.sin(t)*(r-.031),z+Math.cos(t)*(r-.031)];
    q.push([p(a),p(b),u(b),u(a)]);}
   strip(parent,'paintShadow',q);
  }
  box(parent,'trim',.11,.089,(van?2.82:2.21),sign*(W-.09),-.24,.01);
 }
 const wheelGeo=new T.LatheGeometry([new T.Vector2(s.r-.055,-.105),new T.Vector2(s.r-.017,-.096),new T.Vector2(s.r,-.066),new T.Vector2(s.r,.068),new T.Vector2(s.r-.014,.098),new T.Vector2(s.r-.052,.111)],24);
 wheelGeo.rotateZ(Math.PI/2);
 const rimGeo=new T.CylinderGeometry(.186,.186,.031,16);rimGeo.rotateZ(Math.PI/2);
 for(const z of [-s.base/2,s.base/2])for(const x of [-s.track/2,s.track/2]){
  const steer=new T.Group(),spin=new T.Group();steer.name='HINGE_STEER_AXLE_'+wheelNodes.length;spin.name='VIS_WHEEL_'+wheelNodes.length;steer.position.set(x,-.24,z);steer.add(spin);parent.add(steer);
  use(spin,wheelGeo,'rubber');use(spin,rimGeo,'rim',Math.sign(x)*.079,0,0);
  for(let i=0;i<6;i++){let a=i*Math.PI/3;const o=box(spin,'trim',.022,.051,.103,Math.sign(x)*.099,Math.cos(a)*.107,Math.sin(a)*.107);o.rotation.x=a;}
  const cap=new T.CylinderGeometry(.049,.049,.024,12);cap.rotateZ(Math.PI/2);use(spin,cap,'steel',Math.sign(x)*.104,0,0);
  wheelNodes.push({steer,spin});
 }
 const front=-(L-.045),rear=L-.043;
 for(const [z,m] of [[front,'trim'],[rear,'trim']]){
  box(parent,m,W*1.82,.195,.14,0,-.09,z);
  box(parent,'paint',W*1.84,.15,.115,0,.112,z);
  box(parent,'well',.60,.089,.026,0,-.101,z+(z<0?-.080:.08));
 }
 for(const side of [-1,1]){
  const k=van?.02:0;
  box(parent,'lamp',.376,.14,.049,side*(W-.236),.135+k,front-.061);
  const signal=config.dynamics?(side<0?'signalLeft':'signalRight'):'signal';box(parent,signal,.075,.125,.051,side*(W-.063),.137+k,front-.044);if(config.dynamics)box(parent,signal,.072,.045,.055,side*(W-.067),.19,rear+.059);
  box(parent,'tail',van?.15:.304,van?.36:.132,.05,side*(W-.137),van?.254:.12,rear+.058);
  box(parent,'reverse',van?.10:.092,.049,.052,side*(W-.15),.021,rear+.06);
 }
 for(let i=0;i<4;i++)box(parent,'steel',.77,.019,.02,0,.052+i*.030,front-.069);
 box(parent,'trim',W*1.81,.129,s.L*.80,0,-.272,0);
 for(const side of [-1,1])for(const z of [front+.065,rear-.065]){
  const sg=Math.sign(z),x=side*W;
  strip(parent,'paint',[[[x*.91,.23,z-sg*.195],[x*.83,.20,z+sg*.065],[x*.79,-.14,z+sg*.085],[x*.94,-.15,z-sg*.13]]]);
 }
 const hz=van?-.96:-1.05,hz2=-L+.14;
 const hood=new T.Group();hood.name='HINGE_HOOD';hood.position.set(0,.225,hz);parent.add(hood);
 const hoodQuads=[];for(let j=0;j<7;j++)for(let i=0;i<8;i++){
  const at=(u,v)=>{const t=u*2-1,z=(hz2-hz)*(1-v),rim=W*(.835+.145*v),ridge=.030*(1-Math.pow(Math.abs(t),1.6));
   return[t*rim,-.045+.066*v+ridge,z+(.075*Math.pow(Math.abs(t),1.6))*(1-v)];};
  hoodQuads.push([at(i/8,j/7),at((i+1)/8,j/7),at((i+1)/8,(j+1)/7),at(i/8,(j+1)/7)]);
 }
 strip(hood,'paint',hoodQuads);
 box(parent,'well',W*1.72,.10,1.10,0,.025,(hz2+hz)*.5);
 box(parent,'console',.65,.16,.58,.11,.081,(hz2+hz)*.52);
 for(let r=0;r<6;r++)box(parent,'trim',.057,.019,.48,-.13+r*.08,.165,(hz2+hz)*.5);
 const roofFront=van?-.55:-.462,roofRear=van?L-.114:.60,roofW=van?W*.90:W*.80,baseW=W*.96,frTop=s.roof;
 strip(parent,'glass',[[[-baseW,.244,hz],[baseW,.244,hz],[roofW,frTop-.067,roofFront],[-roofW,frTop-.067,roofFront]]]);
 strip(parent,'paint',[[[-roofW,frTop-.05,roofFront],[roofW,frTop-.05,roofFront],[roofW,frTop-.042,roofRear],[-roofW,frTop-.042,roofRear]],
 [[-roofW*.95,frTop,roofFront+.11],[roofW*.95,frTop,roofFront+.11],[roofW*.95,frTop,roofRear-.09],[-roofW*.95,frTop,roofRear-.09]]]);
 for(const sign of [-1,1]){
  strip(parent,'trim',[[[sign*baseW,.239,hz],[sign*roofW,frTop-.07,roofFront],[sign*roofW,frTop-.016,roofFront+.06],[sign*baseW,.254,hz+.06]]]);
  box(parent,'trim',.059,.043,roofRear-roofFront,sign*roofW,frTop-.07,(roofRear+roofFront)*.5);
  box(parent,'trim',.094,(frTop-.26)*.94,.091,sign*(W-.081),(frTop+.26)*.5,-.034);
 }
 if(!van){
  strip(parent,'glass',[[[-roofW,frTop-.065,roofRear],[roofW,frTop-.065,roofRear],[baseW,.23,1.29],[-baseW,.23,1.29]]]);
  const trunk=new T.Group();trunk.name='HINGE_TRUNK';trunk.position.set(0,.226,1.29);parent.add(trunk);
  strip(trunk,'paint',[[[-baseW,0,0],[baseW,0,0],[.79,.038,L-1.36],[-.79,.038,L-1.36]]]);
  box(parent,'well',1.35,.09,.82,0,-.08,1.70);openers.set('trunk',{group:trunk,axis:'x',sign:-1,opener:createOpener({id:'trunk',kind:'hinge',travel:.93})});
 }else{
  for(const sign of [-1,1]){
   strip(parent,'paint',[[[sign*W,.18,.01],[sign*W,.18,L-.14],[sign*roofW,frTop-.078,L-.12],[sign*roofW,frTop-.07,.01]]]);
   box(parent,'trim',.095,.105,2.02,sign*W,.031,1.05);box(parent,'steel',.038,.025,.77,sign*W,.285,1.14);
   const d=new T.Group();d.name='HINGE_CARGO_'+sign;d.position.set(sign*(W-.10),.54,L-.06);parent.add(d);
   const dx=-sign*.412;box(d,'paint',.812,1.49,.053,dx,.06,0);box(d,'console',.734,.683,.032,dx,-.25,-.04);
   for(const y of [-.24,.49])box(d,'steel',.085,.095,.047,-sign*.034,y,.035);
   box(d,'trim',.105,.043,.072,-sign*.666,.004,.033);openers.set(sign<0?'cargoLeft':'cargoRight',{group:d,axis:'y',sign,opener:createOpener({id:'cargo'+sign,kind:'hinge',travel:1.55})});
  }
  box(parent,'console',1.56,.04,2.16,0,-.13,1.08);box(parent,'trim',1.53,1.05,.044,0,.36,.14);
  for(const x of [-.73,.73])for(let j=0;j<9;j++)box(parent,'steel',.022,.026,.113,x,-.104,.35+j*.20);
 }
 for(const sign of [-1,1])for(const i of van?[0]:[0,1]){
  const z0=i===0?-.972:.022,z1=i===0?-.049:.976,frontDoor=i===0,hinge=new T.Group();hinge.name='HINGE_CAR_DOOR_'+sign+'_'+i;hinge.position.set(sign*(W-.029),0,z0);parent.add(hinge);
  const len=z1-z0,top0=frontDoor?.448:frTop-.095,top1=van?frTop-.132:frTop-.095;
  box(hinge,'paint',.075,.332,len,0,.075,len*.5);
  strip(hinge,'glass',[[[0,.25,.032],[0,.25,len-.052],[-sign*.139,top1,len-.071],[-sign*.094,top0,.063]]]);
  box(hinge,'trim',.044,.040,len,0,.254,len*.5);
  const q=[[0,.25,.035],[-sign*.094,top0,.063],[-sign*.139,top1,len-.071],[0,.25,len-.052]];
  for(let j=0;j<3;j++){const a=new T.Vector3(...q[j]),b=new T.Vector3(...q[j+1]),o=box(hinge,'trim',.033,.039,a.distanceTo(b),...a.clone().lerp(b,.5).toArray());o.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),b.sub(a).normalize());}
  box(hinge,'trim',.037,.047,.18,sign*.058,.202,len-.18);
  box(hinge,'console',.049,.205,len*.86,-sign*.055,.043,len*.5);box(hinge,'steel',.015,.027,.128,-sign*.09,.133,len-.21);
  openers.set(frontDoor?(sign<0?'driver':'passenger'):(sign<0?'rearLeft':'rearRight'),{group:hinge,axis:'y',sign,opener:createOpener({id:'door'+sign+'_'+i,kind:'hinge',travel:1.12})});
 }
 openers.set('hood',{group:hood,axis:'x',sign:1,opener:createOpener({id:'hood',kind:'hinge',travel:.94})});
 // Cockpit, gauges, side mirrors and parked wipers; no extra renderer or camera.
 for(const sign of [-1,1]){
  const x=sign*(van?.455:.41);
  box(parent,'fabric',.45,.137,.47,x,-.024,.10);const o=box(parent,'fabric',.451,.48,.11,x,.219,.316);o.rotation.x=-.19;
  box(parent,'fabric',.247,.170,.089,x,.466,.342);
  box(parent,'trim',van?.21:.15,.14,.19,sign*(W+.059),.316,-.738);box(parent,'mirror',van?.176:.122,.105,.014,sign*(W+.071),.320,-.637);
 }
 if(!van){box(parent,'fabric',1.40,.16,.45,0,-.030,.937);box(parent,'fabric',1.40,.43,.11,0,.208,1.139);}
 box(parent,'console',W*1.67,.174,.281,0,.209,-.687);box(parent,'console',.216,.236,.766,0,.057,-.373);
 box(parent,'trim',.069,.203,.068,0,.205,-.225);box(parent,'steel',.078,.048,.072,0,.323,-.225);
 const swMount=new T.Group(),sw=new T.Group();swMount.position.set(-.427,.248,-.47);swMount.rotation.x=-.33;parent.add(swMount);sw.name='HINGE_STEERING_WHEEL';swMount.add(sw);
 use(sw,new T.TorusGeometry(.177,.018,8,24),'trim');for(let i=0;i<3;i++){const a=i*Math.PI*2/3,o=box(sw,'trim',.121,.031,.030,Math.cos(a)*.066,Math.sin(a)*.066,0);o.rotation.z=a;}box(sw,'console',.102,.083,.049,0,0,.008);
 const needles=[];for(const x of [-.475,-.333]){
  const c=use(parent,new T.CircleGeometry(.061,24),'well',x,.321,-.590);
  const g=new T.Group();g.position.copy(c.position);g.position.z+=.009;parent.add(g);const n=box(g,'needle',.052,.008,.010,.023,0,0);needles.push(g);
  for(let i=0;i<11;i++){const a=(i/10*.76+.12)*Math.PI*2;box(parent,'steel',.007,.007,.011,x+Math.cos(a)*.052,.321+Math.sin(a)*.052,-.582);}
 }
 const wipers=[];for(const [x,z] of [[-.37,hz+.057],[.27,hz+.066]]){
  const p=new T.Group();p.position.set(x,.264,z);p.name='HINGE_WIPER_'+wipers.length;parent.add(p);
  box(p,'trim',.405,.013,.021,.196,.01,.006).rotation.y=.08;wipers.push(p);
 }
 // Moving hinges/wheels keep their own parent, socket and glazing sort order.
 // Batch only compatible opaque children within each local transform.
 const nodes=[];parent.traverse(o=>{if(o.isGroup)nodes.push(o);});
 for(const o of nodes){
  const slots=new Map();
  for(const v of o.children){
   if(!v.isMesh||v.name||v.material.transparent||v.geometry.groups.length>1&&!v.geometry.index)continue;
   const k=v.material.id+'|'+Number(v.castShadow)+'|'+Number(v.receiveShadow)+'|'+Number(!!v.geometry.index)+'|'+Object.entries(v.geometry.attributes).map(([n,a])=>n+':'+a.itemSize+':'+Number(a.normalized)).sort().join(';');
   if(!slots.has(k))slots.set(k,[]);slots.get(k).push(v);
  }
  for(const parts of slots.values()){
   if(parts.length<2)continue;
   const geo=parts.map(v=>{v.updateMatrix();return v.geometry.clone().applyMatrix4(v.matrix);});
   const joined=mergeGeometries(geo,false);geo.forEach(g=>g.dispose());
   if(!joined)continue;
   const first=parts[0],batched=new T.Mesh(joined,first.material);batched.castShadow=first.castShadow;batched.receiveShadow=first.receiveShadow;
   batched.name='VIS_VEHICLE_BATCH_'+first.material.name;joined.computeBoundingBox();joined.computeBoundingSphere();
   o.remove(...parts);o.add(batched);owned.add(joined);
  }
 }
 let used=new Set();parent.traverse(o=>{if(o.isMesh)used.add(o.geometry);});
 for(const o of owned)if(o.isBufferGeometry&&!used.has(o)){o.dispose();owned.delete(o);}
 const sockets={SOCKET_DRIVER_EYE:{position:[-.43,van?.79:.62,-.21]},SOCKET_EXHAUST:{position:[.54,-.24,rear]},SOCKET_RECOVERY:{position:[0,.25,0]}};
 const state={id:s.id,seed,name:s.name,headlights:false,ignition:true,wipers:false,wetness:0,age:.0575,damage:0,load:0,...(config.dynamics?{condition:vehicleCondition(),signal:0}:{})},look={time:0};
 let braking=false,reversing=false;
 materials.tail.emissive.setHex(0xff2113);materials.reverse.emissive.setHex(0xf1f7ff);
 function lampState(brakeValues,reverseValues){
  braking=!!brakeValues;reversing=!!reverseValues;
  materials.tail.emissiveIntensity=braking?2.30:state.headlights?.32:0;
  materials.reverse.emissiveIntensity=reversing?1.6:0;
 }
 function lights(v){state.headlights=!!v;materials.lamp.emissive.setHex(0xffdfac);materials.lamp.emissiveIntensity=v?1.8:0;lampState(braking,reversing);}
 function update(dt,snapshot,controller){look.time+=dt;let moving=false;for(const a of openers.values()){if(a.opener.update(dt))moving=true;a.group.rotation[a.axis]=a.opener.progress*a.sign;}
  if(controller&&snapshot){
   const p=snapshot.p,q=snapshot.q;parent.position.set(p.x,p.y,p.z);parent.quaternion.set(q.x,q.y,q.z,q.w);
   for(const [i,o] of wheelNodes.entries()){const a=controller.axles[i],v=controller.vehicle;o.steer.position.set(a.x,a.y-(v.wheelSuspensionLength(i)??s.rest),a.z);o.steer.rotation.y=v.wheelSteering(i)??0;o.spin.rotation.x=v.wheelRotation(i)??0;}
   sw.rotation.z=-snapshot.turn*(config.dynamics?9.5:2.4);needles[0].rotation.z=.28-snapshot.speedMps*.085;needles[1].rotation.z=config.dynamics?.28-(snapshot.drive?.rpm??850)/6200*4.3:-snapshot.fuel*.75;
  }
  if(config.dynamics){const on=Math.floor(look.time*2)%2===0;for(const [side,key] of [[-1,'signalLeft'],[1,'signalRight']]){materials[key].emissive.setHex(0xffa21b);materials[key].emissiveIntensity=on&&(state.signal===side||state.signal===2)?2.2:0;}if(state.signal)moving=true;}
  for(let i=0;i<wipers.length;i++)wipers[i].rotation.y=state.wipers?(.25+.82*(.5+.5*Math.sin(look.time*5+i*.04))):.08;
  if(state.wipers)moving=true;return moving;
 }
 return {group:parent,spec:s,state,sockets,wheelNodes,openers,update,lights,lampState,toggle(id){return openers.get(id)?.opener.toggle()??false;},setWeather(w={}){state.wetness=Number(w.wetness)||0;materials.paint.roughness=.30-.13*state.wetness;},setAge(v){state.age=Number(v)||0;},
 applyDamage(e={}){state.damage=Math.min(1,state.damage+.12);materials.paint.roughness=Math.min(.73,materials.paint.roughness+.12);return state.damage;},
 repair(){state.damage=0;if(config.dynamics)state.condition=vehicleCondition({locked:state.condition.locked});materials.paint.roughness=.30-.13*state.wetness;},restoreCondition(a){state.damage=Math.max(0,Math.min(1,Number(a.damage)||0));state.condition=vehicleCondition(a.condition??{});state.signal=[-1,0,1,2].includes(a.signal)?a.signal:0;materials.paint.roughness=Math.min(.73,.30-.13*state.wetness+state.damage*.4);},serialize(){return {...state,doors:Object.fromEntries([...openers].map(([k,v])=>[k,v.opener.serialize()]))};},
 dispose(){parent.removeFromParent();parent.clear();for(const o of owned)o.dispose();}};
}

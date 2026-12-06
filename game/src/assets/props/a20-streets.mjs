import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
export const streetPoles=Object.freeze([[43.4,17],[56.5,30],[43.5,75],[56.5,84],[18,43.4],[32,56.8],[78,42.8],[88,56.5]]);
export const parkPoles=Object.freeze([[64.25,20.6],[75.9,39.25],[92.7,24.8],[74.7,11.2]]);
export function createAsset(config={},seed=840120,services={}){
 const {THREE:T,terrain,grid,junction,park}=services,ground=terrain.sampleGround;
 if(!T||!terrain||!grid)throw Error('Street asset requires common scene services');
 const through=config.through??24,group=new T.Group(),buckets=new Map(),owned=[],colliderDescriptors=[],sockets={},lamps=[],targets=[],streamSlots=[];
 group.name='VIS_HZ100_STREET_FIXTURES';
 const palette={sage:0x596151,galv:0x848785,stone:0x9d9583,iron:0x444844,dark:0x292a27,amber:0xb8a76c,lamp:0xffecd1,
  green:0x287647,roadSign:0x353e3d,mark:0xe7dfc6,red:0x8d2e21,brass:0xa28c58,blue:0x3d5863};
 const mats={};for(const[k,value] of Object.entries(palette)){mats[k]=new T.MeshStandardMaterial({name:'MAT_CIV_'+k,color:value,roughness:.75,metalness:['iron','galv','brass'].includes(k)?.57:0});owned.push(mats[k]);}
 const put=(asset,key,geo,x,y,n,yaw=0)=>{const k=asset+'_'+key;if(!buckets.has(k))buckets.set(k,{key,gs:[]});geo.rotateY(yaw);geo.translate(x,y,-n);buckets.get(k).gs.push(geo);};
 const box=(a,k,x,y,n,w,h,d,yaw=0)=>put(a,k,new T.BoxGeometry(w,h,d),x,y,n,yaw);
 const cyl=(a,k,x,y,n,r,h,r1=r)=>put(a,k,new T.CylinderGeometry(r1,r,h,9),x,y,n);
 const link=(a,k,p,q,r)=>{
  const u=new T.Vector3(p[0],p[1],-p[2]),v=new T.Vector3(q[0],q[1],-q[2]),dv=v.clone().sub(u);
  if(dv.length()<.0001)return;const g=new T.CylinderGeometry(r,r,dv.length(),7);
  g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dv.normalize()));
  put(a,k,g,(p[0]+q[0])*.5,(p[1]+q[1])*.5,(p[2]+q[2])*.5);
 };
 const col=(id,x,y,n,w,h,d)=>colliderDescriptors.push({id:'COL_'+id,position:[x,y,-n],size:[w,h,d]});
 const sock=(key,x,y,n)=>{sockets['SOCKET_'+key]={position:[x,y,-n]};const o=new T.Object3D();o.name='SOCKET_'+key;o.position.set(x,y,-n);group.add(o);};
 // Grounded cabinets are outside sidewalk bands and parking lanes.
 for(const [id,x,n,w,h] of [['UTILITY_W',39.15,80.9,1.6,1.2],['UTILITY_E',89.7,78.35,.8,1.1]]){
  const y=ground(x,n),d=w>1?.60:.48;
  box('A20','stone',x,y+.047,n,w+.14,.14,d+.12);box('A20','sage',x,y+.122+h*.5,n,w,h,d);box('A20','sage',x,y+h+.144,n,w+.055,.062,d+.045);
  box('A20','dark',x,y+h*.61,n-d*.51,.015,h*.86,.015);
  for(let i=0;i<4;i++)box('A20','dark',x-w*.24,y+.34+i*.032,n-d*.51,.25,.012,.02);
  box('A20','galv',x-w*.08,y+.68,n-d*.535,.022,.12,.045);
  box('A20','amber',x+w*.20,y+.75,n-d*.511,.13,.14,.020);col(id,x,y+h/2,n,w,h+.16,d);sock(id,x,y+.64,n-d*.5);
 }
 for(const [x,n,v] of [[86.17,79.1,1],[22.81,78.6,-1]]){const y=ground(x,n);box('A20','sage',x,y+1.28,n,.17,.59,.45);box('A20','galv',x+v*.094,y+1.32,n,.023,.18,.19);link('A20','galv',[x,y+.97,n-.093],[x,y+.14,n-.093],.027);sock('SERVICE_METER_'+v,x,y+1.20,n);}
 const poles=[[39.9,85.0],[42.25,94.1]],top=poles.map(([x,n])=>[x,ground(x,n)+5.25,n]);
 for(let i=0;i<poles.length;i++){const [x,n]=poles[i],y=ground(x,n);cyl('A20','galv',x,y+2.65,n,.088,5.30,.066);box('A20','dark',x,y+5.22,n,.56,.062,.085);sock('A20_LINE_'+i,x,y+5.25,n);}
 for(const h of [-.15,.15])for(let i=0;i<16;i++){
  const t=i/16,u=(i+1)/16,at=v=>[top[0][0]+(top[1][0]-top[0][0])*v+h,top[0][1]+(top[1][1]-top[0][1])*v-.28*4*v*(1-v),top[0][2]+(top[1][2]-top[0][2])*v];
  link('A20','dark',at(t),at(u),.010);}
 if(through>=21){
  for(const [i,[x,n]] of streetPoles.entries()){
   const y=ground(x,n),sg=i%2?-1:1;box('A21','stone',x,y+.038,n,.25,.085,.25);cyl('A21','galv',x,y+2.52,n,.083,5.03,.049);
   link('A21','iron',[x,y+4.76,n],[x+sg*.52,y+5.08,n],.05);box('A21','iron',x+sg*.67,y+5.063,n,.55,.13,.29);
   box('A21','lamp',x+sg*.71,y+4.994,n,.34,.024,.20);col('A21_POLE_'+i,x,y+1,n,.18,2,.18);lamps.push({x:x+sg*.70,y:y+4.955,n,type:'street'});sock('A21_LIGHT_'+i,x+sg*.7,y+4.955,n);
  }
  for(const [i,[x,n]] of parkPoles.entries()){
   const y=ground(x,n);cyl('A21','iron',x,y+.48,n,.076,.96,.069);cyl('A21','lamp',x,y+.91,n,.073,.102);cyl('A21','iron',x,y+.984,n,.087,.049);
   lamps.push({x,y:y+.87,n,type:'park'});sock('A21_BOLLARD_'+i,x,y+.85,n);
  }
  for(const [x,n] of [[86.06,75.2],[34.88,77.8]]){const y=ground(x,n)+2.31;box('A21','iron',x,y,n,.123,.192,.235);box('A21','lamp',x,y-.103,n,.111,.018,.19);}
 }
 if(through>=22&&junction)for(const [k,o] of Object.entries(junction.sockets)){
  if(!k.includes('SOCKET_SIGNAL_'))continue;
  const [x,y,z]=o.position,n=-z;
  box('A22','iron',x+.08,y+1.13,n,.135,.23,.124,o.yaw);
  box('A22','amber',x+.095,y+1.093,n-.071,.05,.055,.017);
  sock('A22_CALL_'+k.slice(-1),x+.10,y+1.11,n-.06);
 }
 const labels=[];
 function sign(id,x,n,t,yaw){
  const y=ground(x,n);cyl(id,'iron',x,y+1.03,n,.038,2.05);box(id,'roadSign',x,y+1.79,n,1.05,.25,.045,yaw);
  const front=.028;labels.push({x:x+Math.sin(yaw)*front,y:y+1.79,n:n-Math.cos(yaw)*front,yaw,t});sock(id+'_SIGN_'+x+'_'+n,x,y+1.62,n);
 }
 if(through>=23){
  for(const [i,[x,n]] of [[64,37],[92.7,19.5],[60.7,66],[37.4,76]].entries()){
   const y=ground(x,n);cyl('A23','iron',x,y+.11,n,.22,.21);cyl('A23','dark',x,y+.50,n,.19,.72);cyl('A23','iron',x,y+.89,n,.234,.067);
   for(let k=0;k<12;k++){const a=k*Math.PI/6;box('A23','brass',x+.195*Math.cos(a),y+.48,n+.195*Math.sin(a),.046,.66,.024,a-Math.PI/2);}
   col('A23_BIN_'+i,x,y+.478,n,.45,.946,.45);sock('A23_BIN_'+i,x,y+.65,n);
  }
  for(const [i,[x,n]] of [[42.6,59.6],[57.2,37.5]].entries()){
   const y=ground(x,n),r=config.hvr?.best(13,'hydrant','A23:hydrant:'+i,[.38,.85,.29],[x,y+.425,-n],{minScale:.40,lod:1});if(r)group.add(r);else{cyl('A23','red',x,y+.095,n,.119,.19);cyl('A23','red',x,y+.45,n,.113,.56,.090);cyl('A23','brass',x,y+.76,n,.11,.11,.064);
   box('A23','red',x,y+.54,n,.37,.105,.105);box('A23','brass',x+.195,y+.54,n,.041,.12,.115);}
   col('A23_HYDRANT_'+i,x,y+.4,n,.38,.85,.29);
  }
  for(let k=0;k<3;k++){
   const x=80.5+k*.59,n=37.6,y=ground(x,n);const pts=[];for(let j=0;j<=12;j++){let a=j*Math.PI/12;pts.push([x,y+.55+Math.sin(a)*.30,n+Math.cos(a)*.30]);}
   link('A23','iron',[x,y,n+.30],pts[0],.025);for(let j=1;j<pts.length;j++)link('A23','iron',pts[j-1],pts[j],.025);link('A23','iron',pts.at(-1),[x,y,n-.30],.025);
  }
  col('A23_CYCLE_RACK',81.10,ground(81.1,37.6)+.40,37.6,1.28,.84,.63);
  sign('A23',60.25,24.64,'HILLVIEW PARK',Math.PI);
  sign('A23',76.10,38.15,'EAST MARKET',0);
  sign('A23',39.60,62.8,'GREYSPINE WAY',Math.PI*.5);
  for(const [x,n] of [[86.65,87.2],[88.25,87.2]]){
   const y=ground(x,n),size=[1.4,1.2,.8],center=[x,y+.60,-n],options={minScale:.50,lod:0,scalePolicy:'bounded-axis',axisTolerance:.25},id='A23:waste:'+x,r=config.hvr?.best(14,'dumpster',id,size,center,options);if(r)group.add(r);else if(config.hvr?.isDeferred?.(14)){const fallback=new T.Group();fallback.name='VIS_STREAM_FALLBACK_'+id;const mesh=(g,key,X,Y,Z)=>{const m=new T.Mesh(g,mats[key]);m.position.set(X,Y,Z);m.castShadow=m.receiveShadow=true;fallback.add(m);owned.push(g);};mesh(new T.BoxGeometry(1.35,1.06,.74),'green',x,y+.58,-n);mesh(new T.BoxGeometry(1.41,.088,.79),'dark',x,y+1.15,-n);for(const u of [-.48,.48])mesh(new T.CylinderGeometry(.062,.062,.12,9),'iron',x+u,y+.062,-n);group.add(fallback);streamSlots.push({id,size,center,options,fallback});}else{box('A23','green',x,y+.58,n,1.35,1.06,.74);box('A23','dark',x,y+1.15,n,1.41,.088,.79);
   for(const u of [-.48,.48])cyl('A23','iron',x+u,y+.062,n,.062,.12);}col('A23_REAR_WASTE_'+x,x,y+.6,n,1.4,1.2,.8);
  }
 }
 // Road blockers and fences stay in A08. These are only directional notes, outside the walk envelope.
 if(through>=24){
  for(const [x,n,yaw] of [[58.0,5.6,Math.PI],[42.1,94.4,0],[96.2,57.6,-Math.PI/2],[3.8,42.0,Math.PI/2]])sign('A24',x,n,'ROAD CLOSED',yaw);
  for(const [i,p] of [[58.8,6.3],[41.4,93.8],[95.7,58.0],[4.4,41.3]].entries()){const [x,n]=p,y=ground(x,n);cyl('A24','iron',x,y+.44,n,.083,.88,.072);cyl('A24','amber',x,y+.69,n,.078,.08);col('A24_POST_'+i,x,y+.45,n,.165,.91,.165);}
 }
 if(config.textures!==false)for(const l of labels){
  const c=document.createElement('canvas');c.width=512;c.height=128;const q=c.getContext('2d');q.fillStyle='#37413d';q.fillRect(0,0,512,128);
  q.strokeStyle='#c7c5ad';q.lineWidth=3;q.strokeRect(10,10,492,108);q.fillStyle='#eeead3';q.font='bold 38px sans-serif';q.textAlign='center';q.textBaseline='middle';q.fillText(l.t,256,64,470);
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;const mat=new T.MeshStandardMaterial({map:tx,roughness:.83});const g=new T.PlaneGeometry(1.01,.222);const o=new T.Mesh(g,mat);o.position.set(l.x,l.y,-l.n);o.rotation.y=l.yaw;group.add(o);owned.push(tx,mat,g);
 }
 if(config.hvr?.libs.has(15)){
  const x=27.5,n=94.1,base=ground(x,n),w=4.7,h=1.65,d=2.35,pts=[[-w/2,-d/2],[-w/2,d/2],[w/2,-d/2],[w/2,d/2]].map(([dx,dz])=>ground(x+dx,n-dz));
  if(Math.max(...pts)-Math.min(...pts)<.18){const v=config.hvr.best(15,'wreck','A08:NW_P2:static-wreck',[w,h,d],[x,Math.max(...pts)+h/2,-n],{minScale:.65,lod:0,yaws:[0,Math.PI/2,Math.PI,-Math.PI/2]});if(v){const bb=v.userData.hvrBounds,lo=bb[0],hi=bb[1],size=hi.map((q,i)=>q-lo[i]),center=hi.map((q,i)=>(q+lo[i])/2);group.add(v);colliderDescriptors.push({id:'COL_HVR15_NW_P2',position:center,size});group.userData.hvrWreckPlaced=true;}}
 }
 let disposed=false;
 for(const {key,gs} of buckets.values()){const g=mergeGeometries(gs,false);gs.forEach(o=>o.dispose());const o=new T.Mesh(g,mats[key]);o.name='VIS_HILLVIEW_'+key;o.castShadow=key!=='lamp';o.receiveShadow=true;group.add(o);owned.push(g);}
 let streamStarted=false;const streamStats={slots:streamSlots.length,loaded:0,failed:0};
 function streamVisuals(camera,force=false){if(disposed||streamStarted||!streamSlots.length||!force&&!streamSlots.some(s=>Math.hypot(camera.position.x-s.center[0],camera.position.z-s.center[2])<45))return null;streamStarted=true;return config.hvr.loadFamily(14).then(lib=>{if(disposed)return false;if(!lib){streamStats.failed=streamSlots.length;return false;}for(const s of streamSlots){const r=config.hvr.best(14,'dumpster',s.id,s.size,s.center,s.options);if(r){group.add(r);r.updateWorldMatrix(true,true);s.fallback.removeFromParent();streamStats.loaded++;}else streamStats.failed++;}return streamStats.loaded>0;});}
 function setLightLevel(n){mats.lamp.emissive.setHex(0xffdaba);mats.lamp.emissiveIntensity=grid.live('street')?n*2.3:0;}
 function walk(p){for(const c of colliderDescriptors){const [x,y,z]=c.position,[w,h,d]=c.size,dx=Math.max(0,Math.abs(p[0]-x)-w/2),dz=Math.max(0,Math.abs(p[2]-z)-d/2);if(y+h/2>p[1]+.04&&dx*dx+dz*dz<.28*.28)return false;}return true;}
 return {group,lamps,sockets,colliderDescriptors,state:{id:'HZ100-A20-A22',seed,through},targets,walk,setLightLevel,streamVisuals,streamStats,
  lods:[{id:'LOD_CIVIL_FIXTURES',mode:'material batched'}],update(){},setWeather(){},setAge(){},applyDamage(){return {status:'DEFERRED'};},serialize(){return {grid:grid.serialize(),through,seed};},
  dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();for(const q of owned)q.dispose();}
 };
}

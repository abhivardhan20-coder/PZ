import {createUpperPower,decodeUpperLights} from 'pz/floor-power.mjs';
import {acquireFinish,applyFinish,finish,beveledBox} from 'pz/interior-kit.mjs';
import {makeDoorAngles} from 'pz/rig-spatial.mjs';
import {createOpener,rollerClearance} from 'pz/a14-operable-kit.mjs';
import {compactStaticGeometry,geometryStorage,mergeFixedHardware} from 'pz/render-spatial.mjs';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {makeMaps} from 'pz/apartment-maps.mjs';
import {layout,buildShell,worldPoint,localPoint,doorPoint,canOccupy,supportAt,slabHeadroom,permitsLanding,resolveMXView} from 'pz/a10-core.mjs';

export function createAsset(config={},seed=840110,services={}){
 const {THREE:T,terrain}=services;
 if(!T||!terrain)throw Error('A10 requires the shared Three.js and terrain sampler');
 const m=buildShell(seed),pad=terrain.sampleGround(...layout.center),group=new T.Group();
 group.name='VIS_HZ100_A10_NE_MIXED_USE';group.position.set(...worldPoint(0,0,0,pad));group.rotation.y=Math.PI;
 const state={id:m.id,seed,variant:'B004-derived-ne',wetness:0,age:21/365,doors:{},damage:0};
 const scheme={
  safetyRed:[0xb42722,.48,null,1,.14],boneLinen:[0xded4c1,.92,null,.42],plantLeaf:[0x55723b,.86,null,1],plantLeafLight:[0x78854c,.88,null,1],plantSoil:[0x423a2c,.97,null,1],handrailOak:[0x9f7451,.55,null,.9],lobbyTerrazzo:[0x9e9686,.68,null,1.12],blueDrape:[0x596b75,.91,null,.42],
  switchPlate:[0xe7e0d0,.64,null,1],switchRocker:[0xc1b7a6,.71,null,1],
  softLichen:[0x9fa38d,.92,null,1.5],softClay:[0xb27b60,.91,null,1.5],paperEdge:[0xebe2cc,.94,null,1],
  chalkQuilt:[0xc8b9a6,.87,null,.4],lightTop:[0xcebba0,.68,null,.8],
  ceilingFinish:[0xf0ede6,.93,null,1.7],skirt:[0xc8bba6,.72,null,1],doorLiner:[0x9f8264,.59,null,.95],
  darkOak:[0x87684e,.64,null,.88],printer:[0x444343,.73,null,1],
  upholsterySeam:[0x716851,.93,null,1],dustyBlue:[0x6b7e80,.88,null,.45],satinNickel:[0xa9a39a,.39,null,1,.57],
  hallRunner:[0x9f8f79,.87,null,.72],runnerBinding:[0x6c7566,.92,null,.43],
  lampShade:[0xffe6b9,.71,null,1],mountBoard:[0xded2b5,.86,null,1],printArt:[0xcfc8b2,.88,'art',1],
  linenDrape:[0xd8cbb6,.91,null,.42],ceramicMat:[0xe6d6ba,.71,null,1],
  stucco:[0xffffff,.92,'stucco',1.75],trim:[0xa6967e,.82,'pale',1.3],stone:[0xd4c1aa,.94,'stone',1.75],slate:[0x51585a,.89,'roof',2.2],
  metal:[0x313434,.53,null,1,.68],glass:[0xacd3d9,.2,null,1,.12],upperglass:[0x39474e,.24,null,1,.36],
  recess:[0x2d2925,.96,null,1],concrete:[0x9c9381,.97,'stone',1.6],plaster:[0xeee2d1,.93,'pale',1.4],
  boardFloor:[0xa99172,.64,null,2.4],bedRunner:[0x78868b,.89,null,.45],screenBlank:[0x181b1b,.28,null,1],
  stairMetal:[0x30383b,.74,null,1,.28],stairNose:[0xaf926a,.69,null,1.05],stairStringer:[0x60554a,.64,null,1.2,.36],
  roomglass:[0xbcd4d8,.24,null,1,.025],interiorOak:[0x9e7450,.73,'wood',1.45],
  upholstery:[0x6e766a,.89,'fabric',.85],mutedFabric:[0x777283,.91,'fabric',.85],
  rug:[0x67534b,.96,'rugweave',1.55],cushion:[0xb9997c,.91,'fabric',.52],lamp:[0xffe5b7,.63,null,1],
  step:[0x827767,.93,'stone',1.35],awning:[0x45544a,.91,'fabric',.5],handle:[0xaf8960,.46,null,1,.62]
 };
 const styles={boneLinen:'boneLinen',handrailOak:'honeyOak',lobbyTerrazzo:'speckledTerrazzo',blueDrape:'blueQuilt',softLichen:'lichenPaint',softClay:'clayPaint',chalkQuilt:'chalkQuilt',skirt:'honeyOak',doorLiner:"honeyOak",darkOak:"smokedOak",linenDrape:"boneLinen",hallRunner:"mxWool",dustyBlue:"blueQuilt",plaster:"warmIvory",interiorOak:"honeyOak",upholstery:"mossCloth",mutedFabric:"pebbleCloth",rug:"mxWool",cushion:"ochreCloth",bedRunner:"blueQuilt",stairNose:"honeyOak",step:"speckledTerrazzo",boardFloor:"mxOakBoard"};
 for(const [k,v] of Object.entries(styles))scheme[k][3]=finish[v][0];
 const leases=[];const textures=new Set(),materials=new Map(),geom=new Set(),doorMeshes=new Map(),shutters=new Map();
 const own=g=>(geom.add(g),g);
 const canvas=(w,h)=>{if(typeof OffscreenCanvas==='function')return new OffscreenCanvas(w,h);const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
 const maps=new Map();
 for(const [k,[color,roughness,kind,s,metalness=0]] of Object.entries(scheme)){
  if(config.textures!==false&&kind&&!styles[k]&&!maps.has(kind)){const t=makeMaps(T,kind,seed);maps.set(kind,t);for(const v of Object.values(t))textures.add(v);}
  const mm=new T.MeshStandardMaterial({name:'MAT_A10_'+k,color,roughness,metalness,
   ...(maps.get(kind)??{}),...(['glass','roomglass'].includes(k)?{transparent:true,opacity:k==='glass'?.17:.20,depthWrite:false}:{}),...(['lamp','lampShade'].includes(k)?{emissive:0xffd1a2,emissiveIntensity:k==='lampShade'?.34:.45}:{}),...(['linenDrape','blueDrape'].includes(k)?{side:T.DoubleSide,...(k==='linenDrape'?{transparent:true,opacity:.54,depthWrite:false}:{})}:{}),...(k==='ceilingFinish'?{envMapIntensity:.62}:{}),...(k==='slate'?{side:T.DoubleSide}:{}),
  });if(config.textures!==false&&styles[k]){const q=acquireFinish(T,styles[k]);applyFinish(mm,q);if(k==='boardFloor')mm.normalScale.setScalar(.19);if(['upholstery','mutedFabric','cushion','blueDrape'].includes(k))mm.normalScale.multiplyScalar(1.30);leases.push(q);}mm.userData.baseRough=mm.roughness;mm.userData.baseColor=mm.color.clone();materials.set(k,mm);
 }
 // One shared ambient contact map for the repeated floorplan; approximate bake,
 // separate from direct lighting. Sample only actual nearby solid footprints.
 function bakeContact(base){
  const n=160,a=new Uint8Array(n*n*4);a.fill(255);
  for(const q of m.colliders.filter(v=>v.y-v.h*.5>=base-.025&&v.y-v.h*.5<base+.23&&v.y<base+2.96&&v.h>.045)){
   const r=q.h>1.3?.48:.36,c=Math.cos(q.yaw||0),s=Math.sin(q.yaw||0),hw=q.w/2,hd=q.d/2;
   const xz=(x,start,length)=>Math.floor((x-start)/length*n);
   const sx=Math.abs(c)*hw+Math.abs(s)*hd,sz=Math.abs(s)*hw+Math.abs(c)*hd;
   for(let z=Math.max(0,xz(q.z-sz-r,-9,18));z<=Math.min(n-1,xz(q.z+sz+r,-9,18));z++)for(let x=Math.max(0,xz(q.x-sx-r,-12,24));x<=Math.min(n-1,xz(q.x+sx+r,-12,24));x++){
    const dx=-12+(x+.5)*24/n-q.x,dz=-9+(z+.5)*18/n-q.z,i=(z*n+x)*4;
    const k=Math.hypot(Math.max(0,Math.abs(dx*c-dz*s)-hw),Math.max(0,Math.abs(dx*s+dz*c)-hd));
    const v=Math.round(255*(1-.46*Math.max(0,1-k/r)**2));a[i]=a[i+1]=a[i+2]=Math.min(a[i],v);
   }
  }
  const tex=new T.DataTexture(a,n,n,T.RGBAFormat);tex.name='A10 Upper floor contact';tex.channel=1;tex.colorSpace=T.NoColorSpace;tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true;textures.add(tex);return tex;
 }
 for(let i=1;i<=3;i++){const shade=materials.get('lampShade').clone();shade.name='MAT_A10_lampShadeL'+i;materials.set('lampShadeL'+i,shade);}
 // Original deterministic illustrated mountain print; no supplied photos projected on the scene.
 if(config.textures!==false){const N=192,H=144,data=new Uint8Array(N*H*4);for(let j=0;j<H;j++)for(let i=0;i<N;i++){const x=i/(N-1),y=j/(H-1),a=.38+.10*Math.sin(x*14)+.06*Math.sin(x*29),b=.25+.15*Math.sin(x*9+1.6)+.04*Math.sin(x*43),c=.13+.06*Math.sin(x*17+2);let rgb=y<c?[79,89,78]:y<b?[111,117,108]:y<a?[145,152,147]:[201+20*y,192+20*y,171+26*y];const q=(j*N+i)*4,noise=((i*31+j*17)%7)-3;data[q]=rgb[0]+noise;data[q+1]=rgb[1]+noise;data[q+2]=rgb[2]+noise;data[q+3]=255;}const art=new T.DataTexture(data,N,H,T.RGBAFormat);art.colorSpace=T.SRGBColorSpace;art.magFilter=T.LinearFilter;art.minFilter=T.LinearMipmapLinearFilter;art.generateMipmaps=true;art.needsUpdate=true;textures.add(art);const mat=materials.get('printArt');mat.map=art;mat.color.setHex(0xffffff);mat.needsUpdate=true;}
 const floorMaterial=materials.get('boardFloor');
 layout.levels.slice(1).forEach((base,i)=>{
  const key=i===0?'boardFloor':'boardFloorL'+(i+1),m=i===0?floorMaterial:floorMaterial.clone();
  m.aoMap=bakeContact(base);m.aoMapIntensity=1.0;m.name='MAT_A10_'+key;
  if(i)materials.set(key,m);
 });
 const buckets=new Map(),boxTemplates=new Map();const geometryStats={boxTemplatesBuilt:0,boxTemplateHits:0,staticBatches:0,staticTriangles:0,staticBytesBefore:0,staticBytesAfter:0,verticesBefore:0,verticesAfter:0,hardwareSources:0,hardwareBatches:0,hardwareDrawsSaved:0};
 const get=(id)=>materials.get(id);
 // Opaque static batches are partitioned by height and horizontal sector. Large slabs and transparent geometry remain intact.
 const add=(g,k)=>{let key=k;if(config.spatialBatches!==false&&!get(k).transparent){g.computeBoundingBox();const b=g.boundingBox;if(b.max.y-b.min.y<=3.2){const y=Math.floor(((b.min.y+b.max.y)*.5-.6)/3.2);key=k+'|'+y;}}if(!buckets.has(key))buckets.set(key,{k,gs:[]});buckets.get(key).gs.push(g);};
 function boxGeometry(k,w,h,d,r=0,form='box'){
  const t=scheme[k][3],key=[w,h,d,r,t,form].join(':');if(boxTemplates.has(key)){geometryStats.boxTemplateHits++;return boxTemplates.get(key).clone();}geometryStats.boxTemplatesBuilt++;
  const g=form==='leaf'?new T.SphereGeometry(1,8,4).scale(w/2,h/2,d/2):form==='shade'?new T.CylinderGeometry(.24,.5,1,14,1,true).scale(w,h,d):form==='pot'?new T.CylinderGeometry(.5,.34,1,12).scale(w,h,d):form==='cylinder'?new T.CylinderGeometry(.5,.5,1,12).scale(w,h,d):form==='cup'?new T.LatheGeometry([new T.Vector2(0,-.5),new T.Vector2(.39,-.5),new T.Vector2(.5,.45),new T.Vector2(.46,.5),new T.Vector2(.40,.41),new T.Vector2(.30,-.33),new T.Vector2(0,-.33)],12).scale(w,h,d):beveledBox(T,w,h,d,r,form==='soft'?4:3),uv=g.attributes.uv;
  const p=g.attributes.position,n=g.attributes.normal;
  if(form!=='art')for(let i=0;i<uv.count;i++){const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));
   uv.setXY(i,(a>=b&&a>=c?p.getZ(i):p.getX(i))/t,(b>=a&&b>=c?p.getZ(i):p.getY(i))/t);
  }
  boxTemplates.set(key,g);return g.clone();
 }
 const replaced=new Set(),batch02Instances=[];if(config.batch02){const sets=new Map();for(const slot of [...(m.batch02Slots??[]),...(m.batch05Slots??[])]){const key=slot.replaceGroup??slot.id;if(!sets.has(key))sets.set(key,[]);sets.get(key).push(slot);}for(const slots of sets.values()){const prepared=[];try{for(const slot of slots){const inst=config.batch02.createAsset(slot.asset,{...slot,instanceId:'HZ100-A10:'+slot.id});if(!inst)break;prepared.push(inst);}if(prepared.length===slots.length){for(const inst of prepared){group.add(inst.group);batch02Instances.push(inst);}for(const slot of slots)slot.boxIds.forEach(id=>replaced.add(id));}else for(const inst of prepared)inst.dispose();}catch(e){for(const inst of prepared)inst.dispose();console.warn('Batch02 slot fallback '+slots[0].id,e);}}}if(config.hvr)for(const slot of m.hvrSlots??[]){if(slot.procedural)continue;const picks=slot.kind==='sofa'?[[2,'sofa_two'],[1,'sofa_two']]:slot.kind==='chair'?[[2,'armchair'],[2,'shell_chair_c']]:[[2,'coffee_table']];for(const pick of picks){const r=config.hvr.best(...pick,'A10:'+slot.id,slot.size,slot.center,{minScale:.50,lod:1,yaws:slot.yaw?[slot.yaw+(slot.back===-1?Math.PI:0)]:slot.kind==='sofa'?[slot.back===-1?Math.PI:0]:[slot.back===-1?Math.PI:0],scalePolicy:'bounded-axis',axisTolerance:.32});if(r){group.add(r);slot.boxIds.forEach(id=>replaced.add(id));break;}}}
 for(const b of m.boxes){if(replaced.has(b.id))continue;const g=boxGeometry(b.finishOverride??b.material,b.w,b.h,b.d,b.radius??0,b.form??'box');
  if(b.interiorFinish&&g.index){const src=g.index.array,n=g.attributes.normal,outer=[],inner=[];for(let j=0;j<src.length;j+=3){const ids=[src[j],src[j+1],src[j+2]];(ids.every(i=>n.getZ(i)>.999)?inner:outer).push(...ids);}if(inner.length){const face=g.clone();face.setIndex(inner);g.setIndex(outer);const uv=face.attributes.uv,p=face.attributes.position,r=scheme[b.interiorFinish][3];for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i)/r,p.getY(i)/r);face.rotateY(b.yaw);face.translate(b.x,b.y,b.z);add(face,b.interiorFinish);}}
  if(b.tilt)g.rotateX(b.tilt);g.rotateY(b.yaw);g.translate(b.x,b.y,b.z);
  let key=b.finishOverride??b.material;if(key==='lampShade'){const level=b.y>=10.2?3:b.y>=7?2:b.y>=3.8?1:0;if(level)key+='L'+level;}add(g,key);}
 // Aggregate triangle-soup by the same material/height bin rather than constructing
 // thousands of individual BufferGeometry objects for the curtain and roof triangles.
 const rawTriBins=new Map();
 for(const r of m.tris){const v=r.p,t=scheme[r.material][3],ys=v.map(p=>p[1]),min=Math.min(...ys),max=Math.max(...ys),key=config.spatialBatches!==false&&!get(r.material).transparent&&max-min<=3.2?r.material+'|'+Math.floor(((min+max)*.5-.6)/3.2):r.material;let bin=rawTriBins.get(key);if(!bin){bin={k:r.material,p:[],uv:[]};rawTriBins.set(key,bin);}for(const [x,y,z] of v){bin.p.push(x,y,z);bin.uv.push(x/t,(z+y*.54)/t);}}
 for(const [key,v] of rawTriBins){const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(v.p,3));g.setAttribute('uv',new T.Float32BufferAttribute(v.uv,2));g.computeVertexNormals();g.setIndex(Array.from({length:v.p.length/3},(_,i)=>i));if(!buckets.has(key))buckets.set(key,{k:v.k,gs:[]});buckets.get(key).gs.push(g);}
 const outline=(p,h)=>{const q=h?new T.Path():new T.Shape();p.forEach(([x,z],i)=>i?q.lineTo(x,-z):q.moveTo(x,-z));q.closePath();return q;};
 for(const f of m.floors){
  const sh=outline(f.p,false);sh.holes=f.holes.map(p=>outline(p,true));const a=new T.ExtrudeGeometry(sh,{depth:f.h,bevelEnabled:false});
  a.rotateX(-Math.PI/2);a.translate(0,f.y,0);
  const g=a.index?a:a.clone(),n=g.attributes.position.count;
  if(!g.index)g.setIndex(Array.from({length:n},(_,i)=>i));if(g!==a)a.dispose();
  const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<n;i++)uv.setXY(i,p.getX(i)/1.6,p.getZ(i)/1.6);
  // Keep top floorboards, colour the true bottom face as a ceiling and leave the
  // perimeter/rim structural. No duplicate plane, new ceiling height or clipped void.
  if(f.finish||f.y>=3.5){
   const ix=g.index.array,side=[],top=[],bottom=[],nn=g.attributes.normal;
   for(let j=0;j<ix.length;j+=3){
    const ids=[ix[j],ix[j+1],ix[j+2]];
    if(f.finish&&ids.every(k=>nn.getY(k)>.90))top.push(...ids);
    else if(f.y>=3.5&&ids.every(k=>nn.getY(k)<-.90))bottom.push(...ids);
    else side.push(...ids);
   }
   function finishFace(ids,key,sgn){
    if(!ids.length)return;
    const s=new T.BufferGeometry(),out=[],norm=[],uv0=[],UV1=[],repeat=key.startsWith('boardFloor')?finish.oakBoard[0]:1.7;
    for(const k of ids){
     const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
     out.push(x,y,z);norm.push(0,sgn,0);uv0.push(x/repeat,z/repeat);UV1.push((x+12)/24,(z+9)/18);
    }
    s.setAttribute('position',new T.Float32BufferAttribute(out,3));s.setAttribute('normal',new T.Float32BufferAttribute(norm,3));
    s.setAttribute('uv',new T.Float32BufferAttribute(uv0,2));if(key.startsWith('boardFloor'))s.setAttribute('uv1',new T.Float32BufferAttribute(UV1,2));
    s.setIndex(Array.from({length:out.length/3},(_,i)=>i));add(s,key);
   }
   const i=layout.levels.findIndex(y=>Math.abs(y-(f.y+f.h))<.001),face=i>1?'boardFloorL'+i:f.finish;
   g.setIndex(side);finishFace(top,face,1);finishFace(bottom,'ceilingFinish',-1);
  }
  add(g,f.material);
 }
 // Split only dense material batches, with a hard extra-draw budget. Small bins are merged.
 const materialsBins=new Map();for(const [key,v] of buckets){if(!materialsBins.has(v.k))materialsBins.set(v.k,[]);materialsBins.get(v.k).push({key,...v,tri:v.gs.reduce((n,g)=>n+(g.index?.count??g.attributes.position.count)/3,0)});}
 const ordered=[...materialsBins].sort((a,b)=>b[1].reduce((n,v)=>n+v.tri,0)-a[1].reduce((n,v)=>n+v.tri,0));const finalBuckets=new Map();let extraBudget=12;
 for(const [k,rows] of ordered){const total=rows.reduce((n,v)=>n+v.tri,0),dense=rows.filter(v=>v.key!==k&&v.tri>=1200),rest=rows.filter(v=>!dense.includes(v)),extra=dense.length+(rest.length?1:0)-1;
  if(total>=6000&&dense.length>=2&&extra>0&&extra<=extraBudget){extraBudget-=extra;for(const v of dense)finalBuckets.set(v.key,{k,gs:v.gs});if(rest.length)finalBuckets.set(k,{k,gs:rest.flatMap(v=>v.gs)});}
  else finalBuckets.set(k,{k,gs:rows.flatMap(v=>v.gs)});
 }
 for(const [key,{k,gs}] of finalBuckets){let g=mergeGeometries(gs,false);gs.forEach(q=>q.dispose());if(!g)throw Error('Cannot batch A10 material '+k);geometryStats.staticBytesBefore+=geometryStorage(g);geometryStats.verticesBefore+=g.attributes.position.count;if(config.compactStatic!==false){const c=compactStaticGeometry(T,g);if(c!==g){g.dispose();g=c;}}geometryStats.staticBytesAfter+=geometryStorage(g);geometryStats.verticesAfter+=g.attributes.position.count;g.computeBoundingSphere();geometryStats.staticBatches++;geometryStats.staticTriangles+=(g.index?.count??g.attributes.position.count)/3;
  const o=new T.Mesh(own(g),get(k));o.name='VIS_A10_'+key;o.castShadow=!k.startsWith('lampShade')&&!['glass','roomglass','lamp','ceilingFinish','linenDrape','blueDrape'].includes(k);o.receiveShadow=true;o.updateMatrix();o.matrixAutoUpdate=false;group.add(o);
 }
 function part(parent,k,w,h,d,x,y,z){
  const o=new T.Mesh(own(boxGeometry(k,w,h,d)),get(k));o.position.set(x,y,z);o.castShadow=!['glass','roomglass','lamp'].includes(k);parent.add(o);return o;
 }
 const floorPower=createUpperPower(),floorSwitches=new Map(),switchRay=new T.Raycaster();
 const switchOccluders=group.children.filter(o=>o.isMesh&&!o.material.transparent&&o.visible);
 for(let i=1;i<=3;i++){
  const q=m.sockets['SOCKET_A10_FLOOR_SWITCH_'+i],base=new T.Group();base.name='INTERACT_A10_UPPER_LIGHT_L'+i;base.position.set(...q.position);group.add(base);
  const plate=part(base,'switchPlate',.099,.137,.020,0,0,0);plate.name=base.name+'_PLATE';
  const rocker=part(base,'switchRocker',.049,.075,.013,0,-.001,.020);
  const ledMat=new T.MeshStandardMaterial({name:'MAT_A10_SWITCH_STATUS_L'+i,color:0x886148,roughness:.37,emissive:0xffb373,emissiveIntensity:.35});
  materials.set('floorLed'+i,ledMat);
  const led=new T.Mesh(own(new T.BoxGeometry(.016,.009,.004)),ledMat);led.position.set(0,-.049,.012);base.add(led);
  for(const y of [-.052,.052])part(base,'satinNickel',.009,.007,.004,-.029,y,.011);
  floorSwitches.set(i,{plate,rocker,base,ledMat});
 }
 function syncFloorPower(){
  for(const [level,o] of floorSwitches){
   const v=floorPower.state(level),lamp=materials.get('lampShadeL'+level);
   lamp.emissiveIntensity=v.live?.36:0;
   o.rocker.rotation.x=v.enabled?-.20:.20;o.rocker.updateMatrix();
   o.ledMat.emissiveIntensity=v.live?.62:0;
  }
 }
 function floorSwitchState(level){return floorPower.state(level);}
 function setUpperFeed(power){if(floorPower.setFeed(power))syncFloorPower();}
 function toggleFloorSwitch(level){const v=floorPower.toggle(level);if(v)syncFloorPower();return v;}
 function pickFloorSwitch(ray,limit=1.72){
  const [x,y,z]=localPoint(ray.ray.origin.x,ray.ray.origin.y,ray.ray.origin.z,pad),reach=Math.min(limit,1.72,ray.far);
  if(reach<=0||z<=.704||z>.704+reach||Math.abs(x-6.18)>reach)return null;
  switchRay.ray.copy(ray.ray);switchRay.near=ray.near;switchRay.far=reach;
  group.updateWorldMatrix(true,true);
  for(const [level,o] of floorSwitches){
   if(Math.abs(y-o.base.position.y)>reach)continue;
   const hit=switchRay.intersectObject(o.plate,false)[0];if(!hit)continue;
   const behind=switchRay.intersectObjects(switchOccluders,false)[0];
   if(behind&&behind.distance<hit.distance-.003)continue;
   return {level,distance:hit.distance,label:'Floor '+level+' lights',...floorPower.state(level)};
  }
  return null;
 }
 syncFloorPower();
 if(config.textures!==false)for(let i=1;i<=3;i++){const c=canvas(256,128),ctx=c.getContext('2d');ctx.fillStyle='#303332';ctx.fillRect(0,0,256,128);ctx.fillStyle='#e3d8c2';ctx.font='bold 42px sans-serif';ctx.fillText(i+'F',16,48);ctx.fillRect(16,58,224,2);ctx.font='19px sans-serif';ctx.fillText(['Residence','Reading & work','Residents’ commons'][i-1],16,94,224);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;textures.add(tex);const mat=new T.MeshStandardMaterial({map:tex,roughness:.82});materials.set('floorPlaque'+i,mat);const o=new T.Mesh(own(new T.PlaneGeometry(.43,.215)),mat);o.position.set(5.67,layout.levels[i]+1.65,.704);o.name='VIS_A10_WAYFINDING_'+i;group.add(o);}
 function signTexture(id){
  const c=canvas(1024,168),a=c.getContext('2d');const label={BAKERY:'RIDGEWAY BAKERY',PHARMACY:'HILLVIEW PHARMACY',LOBBY:'RESIDENTIAL LOBBY'}[id];
  a.fillStyle=id==='PHARMACY'?'#2b3c34':'#39312a';a.fillRect(0,0,1024,168);a.strokeStyle='#a69269';a.lineWidth=4;a.strokeRect(10,10,1004,148);
  a.fillStyle='#f6e3b6';a.textBaseline='middle';a.textAlign='center';a.font=(id==='LOBBY'?'600 68px sans-serif':'600 78px Georgia');a.fillText(label,512,88,935);
  const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;textures.add(t);return t;
 }
 for(const s of m.signs){
  const o=new T.Group();o.name='VIS_A10_SIGN_'+s.id;const e=s.e;
  o.position.set(e.a[0]+e.ux*s.u+e.uz*.07,s.h,e.a[1]+e.uz*s.u-e.ux*.07);o.rotation.y=e.yaw;group.add(o);
  part(o,'metal',s.w,.47,.13,0,0,0);
  if(config.textures!==false){
   const mat=new T.MeshStandardMaterial({map:signTexture(s.id),roughness:.73});materials.set('sign'+s.id,mat);
   const label=new T.Mesh(own(new T.PlaneGeometry(s.w-.04,.434)),mat);label.rotation.y=Math.PI;label.position.z=-.066;label.name=o.name+'_LETTERING';o.add(label);
  }
 }
 const fixedHardware=parent=>{if(config.hardwareBatches===false)return;const q=mergeFixedHardware(T,parent,[...parent.children],mergeGeometries,own);geometryStats.hardwareSources+=q.source;geometryStats.hardwareBatches+=q.batches;geometryStats.hardwareDrawsSaved+=q.saved;};
 for(const d of m.doors){
  const hinge=new T.Group(),[x,z]=doorPoint(d,0,.145);hinge.position.set(x,d.y,z);hinge.rotation.y=d.edge.yaw;hinge.name='HINGE_A10_'+d.id;group.add(hinge);
  for(const ax of [.031,d.width-.031])part(hinge,'metal',.062,d.height,.061,ax,d.height*.5,0);
  for(const py of [.083,d.height-.053])part(hinge,'metal',d.width-.12,.100,.069,d.width*.5,py,0);
  part(hinge,'glass',d.width-.13,d.height-.24,.025,d.width*.5,d.height*.515,0);
  const hx=d.width-.16;for(const kz of [-.062,.062])part(hinge,'handle',.042,.29,.043,hx,1.02,kz);
  fixedHardware(hinge);
  const drive=createOpener({id:d.id,kind:'hinge'});
  doorMeshes.set(d.id,{hinge,d,drive,get angle(){return drive.progress;},get target(){return drive.target;}});state.doors[d.id]=false;
  if(d.id==='LOBBY')continue;
  const roller=createOpener({id:d.id+'_SHUTTER',kind:'roller',travel:d.height,initialOpen:true});
  const mount=new T.Group(),[mx,mz]=doorPoint(d,0,-.18);mount.name='VIS_A14_SHUTTER_'+d.id;mount.position.set(mx,d.y,mz);mount.rotation.y=d.edge.yaw;group.add(mount);
  part(mount,'metal',d.width+.13,.13,.19,d.width*.5,d.height+.053,0);
  for(const u of [-.043,d.width+.043])part(mount,'metal',.042,d.height,.066,u,d.height*.5,.01);
  fixedHardware(mount); // bottom rail and slats are added later and remain independently movable
  const pitch=.084,count=Math.ceil(d.height/pitch),slats=new T.InstancedMesh(own(new T.BoxGeometry(d.width+.048,1,.051)),get('metal'),count);
  slats.name='VIS_A14_SLATS_'+d.id;slats.castShadow=true;slats.frustumCulled=false;mount.add(slats);
  const rail=part(mount,'metal',d.width+.052,.036,.083,d.width*.5,0,.003);
  const proxy=new T.Object3D();proxy.position.x=d.width*.5;
  function draw(){
   const p=roller.progress;let n=0;
   for(let x=p;x<d.height-.001;x+=pitch){const h=Math.min(pitch-.003,d.height-x);if(h<=0)continue;proxy.position.y=x+h*.5;proxy.scale.y=h;proxy.updateMatrix();slats.setMatrixAt(n++,proxy.matrix);}
   slats.count=n;slats.instanceMatrix.needsUpdate=true;rail.visible=n>0;rail.position.y=p+.018;
  }
  draw();shutters.set(d.id,{roller,d,mount,draw});
 }
 for(const [key,value] of Object.entries(m.sockets)){const o=new T.Object3D();o.name=key;o.position.set(...value.position);group.add(o);}
 group.updateMatrixWorld(true);
 let disposed=false,player=null;
 const angles=makeDoorAngles(doorMeshes);
 function betweenShutter(d,x,z){
  const [a,b]=doorPoint(d,d.width/2,-.18),u=x-a,v=z-b,c=Math.cos(d.edge.yaw),s=Math.sin(d.edge.yaw);
  return Math.abs(c*u-s*v)<d.width/2+.28&&Math.abs(s*u+c*v)<.32;
 }
 function update(dt){
  if(disposed)return false;let changed=false;const active=angles();
  for(const [id,b] of doorMeshes){
   const moving=b.drive.update(dt,(next,prev)=>{
    if(!player)return false;active.set(id,prev);if(!canOccupy(m,...player,active))return false;
    active.set(id,next);return !canOccupy(m,...player,active);
   });
   active.set(id,b.angle);
   if(moving){b.hinge.rotation.y=b.d.edge.yaw-b.angle;changed=true;}
  }
  for(const a of shutters.values()){
   const moving=a.roller.update(dt,next=>player&&betweenShutter(a.d,player[0],player[2])&&player[1]+1.75-a.d.y>next);
   if(moving){a.draw();changed=true;}
  }
  return changed;
 }
 function toggleDoor(id){const d=doorMeshes.get(id);if(!d||!d.drive.toggle())return false;state.doors[id]=!!d.target;return true;}
 function openShutters(v){for(const d of shutters.values())d.roller.open(v);}
 function restore(snapshot){const upper=decodeUpperLights(snapshot.upperLights);for(const [id,q] of doorMeshes){q.drive.restore(snapshot.operable[id]);q.hinge.rotation.y=q.d.edge.yaw-q.angle;state.doors[id]=!!q.target;}for(const [id,a] of shutters){a.roller.restore(snapshot.operable[id+'_SHUTTER']);a.draw();}floorPower.restore(upper);syncFloorPower();}
 function walk(p,ground,height=1.75){
  const [x,y,z]=localPoint(...p,pad),f=supportAt(m,x,z,y),out=Math.max(ground-pad,f);
  if(!permitsLanding(x,y,z,out)||slabHeadroom(m,x,out,z)<height||!canOccupy(m,x,out,z,angles(),.28,height))return null;
  for(const a of shutters.values())if(betweenShutter(a.d,x,z)&&!rollerClearance(a.roller,out+height-a.d.y))return null;
  return [p[0],out+pad,p[2]];
 }
 for(const g of boxTemplates.values())g.dispose();boxTemplates.clear();
 const bounds=new T.Box3().setFromObject(group);
 return {group,model:m,pad,state,batch02StaticRoots:batch02Instances.filter(i=>!i.clips?.length&&!i.lods?.length).map(i=>i.group),batch02Placements:batch02Instances.map(i=>({id:i.id,instanceId:i.instanceId,dimensions:i.dimensions,position:i.group.position.toArray(),yaw:i.group.rotation.y})),resolveMXView:(v,extra)=>resolveMXView(m,v,extra),geometryStats:Object.freeze({...geometryStats}),localPoint:(...p)=>localPoint(...p,pad),worldPoint:(...p)=>worldPoint(...p,pad),doorMeshes,shutters,restore,openShutters,floorSwitches,pickFloorSwitch,toggleFloorSwitch,floorSwitchState,setUpperFeed,
  colliderDescriptors:m.colliders.map(b=>({id:b.id,kind:'box',position:[b.x,b.y,b.z],size:[b.w,b.h,b.d],yaw:b.yaw})),
  sockets:m.sockets,lods:[{id:'LOD_A10_SHELL',distance:0,mode:'material-batched'}],dimensionLedger:{...layout,worldAABB:[bounds.min.toArray(),bounds.max.toArray()]},update,toggleDoor,walk,
  setPlayer(p){player=p?localPoint(...p,pad):null;},setWeather(w={}){
   state.wetness=Math.max(0,Math.min(1,Number(w.wetness)||0));
   for(const n of ['stucco','slate','metal','trim','stone','awning']){const f=get(n);f.roughness=Math.max(.12,f.userData.baseRough-state.wetness*.25);f.color.copy(f.userData.baseColor).multiplyScalar(1-state.wetness*.19);}
  },setAge(v){state.age=Math.max(0,Number(v)||0);},applyDamage(){return {status:'DEFERRED_TO_A28'};},serialize(){return {...state,upperLights:floorPower.snapshot(),doors:{...state.doors},operable:Object.fromEntries([...doorMeshes].map(([id,q])=>[id,q.drive.serialize()]).concat([...shutters].map(([id,a])=>[id+'_SHUTTER',a.roller.serialize()])))};},
  dispose(){if(disposed)return;disposed=true;batch02Instances.forEach(i=>i.dispose());group.removeFromParent();for(const g of boxTemplates.values())g.dispose();boxTemplates.clear();for(const g of geom)g.dispose();for(const t of textures)t.dispose();for(const f of materials.values())f.dispose();leases.forEach(q=>q.release());group.clear();}
 };
}

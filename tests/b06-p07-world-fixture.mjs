import * as T from 'three';import {prepareHVR,visibleBounds,collectWorldPlacements,chooseAssetView,batchHVRWorld,createHVRDistanceLOD,freezeHVRLocalTransforms} from 'hvr/runtime';import {readFileSync,writeFileSync,existsSync} from 'node:fs';import {sampleGround} from 'pz/deps/terrain-three.mjs';import {createAsset as apt} from 'pz/apartment-three.mjs';import {createAsset as houseFactory} from 'pz/a11-three.mjs';import {createAsset as mixedFactory} from 'pz/a10-three.mjs';import {createAsset as bakeryFactory} from 'pz/a15-bakery-three.mjs';import {createAsset as pharmacyFactory} from 'pz/a16-pharmacy-three.mjs';import {createAsset as street} from 'pz/a20-streets.mjs';import {createAsset as parkFactory} from 'pz/a12-three.mjs';import {createGrid} from 'pz/a20-power.mjs';import {createItemAssetLibrary,ALL_ASSETS} from 'pz/item-assets.mjs';
globalThis.self=globalThis;globalThis.createImageBitmap=async()=>({width:64,height:64,close(){}});globalThis.ProgressEvent??=class{constructor(t,o){Object.assign(this,o);this.type=t}};globalThis.Image=class{set src(v){this.height=1;this.width=1;queueMicrotask(()=>this.onload?.())}};
const noop=()=>{};const grad={addColorStop:noop};const ctx=new Proxy({createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),getImageData:(x,y,w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:()=>grad,createRadialGradient:()=>grad,measureText:s=>({width:String(s).length*8}),createPattern:()=>({})},{get:(t,k)=>k in t?t[k]:noop});globalThis.document={createElement:()=>({width:512,height:512,getContext:()=>ctx})};

import * as terrainFactory from 'pz/deps/terrain-three.mjs';import * as roadFactory from 'pz/deps/road-three.mjs';import * as jFactory from 'pz/junction-three.mjs';import * as sFactory from 'pz/sidewalk-three.mjs';import * as dFactory from 'pz/drainage-three.mjs';import * as acFactory from 'pz/access-three.mjs';import * as pkFactory from 'pz/parking-three.mjs';import * as extFactory from 'pz/terrain-extension-three.mjs';import * as bdFactory from 'pz/backdrop-three.mjs';import * as natureFactory from 'pz/a25-landscape.mjs';
const local=existsSync(new URL('../assets/hvr/payload-manifest.json',import.meta.url)),manifest=local?null:JSON.parse(readFileSync(new URL('../game/manifest.json',import.meta.url)));
const bytes=(n,k)=>{const id=`hvr-${String(n).padStart(2,'0')}-${k}`;return readFileSync(local?new URL(`../assets/hvr/${String(n).padStart(2,'0')}-${k}.bin`,import.meta.url):new URL('../game/'+manifest.assets[id].path,import.meta.url));};
const h=await prepareHVR(T,{bytes,textureFactory:async()=>new T.DataTexture(new Uint8Array([255,255,255,255]),1,1)});
const scene=new T.Scene(), cfg={hvr:h,textures:false}, terrain=terrainFactory.createAsset({THREE:T}), road=roadFactory.createAsset({textureSize:128,maskSize:128},840103,{THREE:T,terrain}), j=jFactory.createAsset({},840104,{THREE:T,terrain,road}), sidewalk=sFactory.createAsset({textureSize:128},840105,{THREE:T,terrain}), drain=dFactory.createAsset({textureSize:128},840106,{THREE:T,terrain,road}), access=acFactory.createAsset({quality:'medium',textureSize:128},840107,{THREE:T,terrain}), parking=pkFactory.createAsset({quality:'medium',textureSize:128},840108,{THREE:T,terrain}), apartment=apt(cfg,840109,{THREE:T}), extension=extFactory.createAsset({},840250,{THREE:T,terrain}), mx=mixedFactory(cfg,840110,{THREE:T,terrain}), ho=houseFactory(cfg,840111,{THREE:T,terrain}), pa=parkFactory(cfg,840112,{THREE:T,terrain}), ba=bakeryFactory(cfg,840115,{THREE:T,mixed:mx}), ph=pharmacyFactory(cfg,840116,{THREE:T,mixed:mx}), st=street({...cfg,through:24},840120,{THREE:T,terrain,grid:createGrid(),junction:j,park:pa}), na=natureFactory.createAsset({},840125,{THREE:T,terrain,park:pa});mx.group.add(ba.group,ph.group);
const bd=bdFactory.createAsset({quality:'medium',spatialForest:true,blockSize:250,edgeHeight:x=>extension.sampleGround(x-75,175),edgeXs:extension.world.northXs.map(x=>x+75),weather:'clear'},1702,{THREE:T});bd.group.position.set(-75,0,75);
const assets={terrain,road,j,sidewalk,drain,access,parking,apartment,extension,mx,ho,pa,ba,ph,st,na,bd};for(const a of Object.values(assets))if(!a.group.parent)scene.add(a.group);

import {chooseWildlifeSites} from 'pz/actor-integration.mjs';import {createPropIndex} from 'pz/opt-runtime.mjs';import {createFleet} from 'pz/a29-fleet-runtime.mjs';
const {sampleGround:g}=extension;const streetFixtures=st,landscape=na,mixed=mx,house=ho,park=pa,bakery=ba,pharmacy=ph;const vehicles=createFleet({}, {THREE:T,scene,terrain,parking,access,street:st,landscape:na,road});
const streetBroadphase=createPropIndex(streetFixtures.colliderDescriptors);
 const entryCivil=createPropIndex([...parking.colliderDescriptors,...access.colliderDescriptors].flatMap(c=>{
  if(!c.vertices?.length||!/COL_A08_(?!ACTIVE_BOUND|wheel_stop)|COL_.*(wall|rail|guard|landing_[wse]_)/i.test(c.id??''))return [];
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<c.vertices.length;i++){const j=i%3;min[j]=Math.min(min[j],c.vertices[i]);max[j]=Math.max(max[j],c.vertices[i]);}
  if(max[1]-min[1]<.21)return [];
  return [{position:min.map((v,i)=>(v+max[i])*.5),size:min.map((v,i)=>max[i]-v)}];
 }));

import * as APC from 'pz/apartment-core.mjs';import {cameraBox,createVolumeIndex} from 'pz/survival-motion-core.mjs';import {createWorldBindings} from 'pz/world-bindings.mjs';import {registry} from 'pz/item-catalogue.mjs';import {createLootService,DEFAULT_LOOT} from 'pz/loot-engine.mjs';import {CAPACITIES,InventoryEngine} from 'pz/inventory-engine.mjs';import {rankTargets} from 'pz/world-items.mjs';import {SPECIES} from 'pz/wildlife-behavior.mjs';import {capsule} from 'pz/a31-player.mjs';import {authoredVegetation,TOOL_RULES} from 'pz/vegetation-schema.mjs';import {createVegetationInteraction} from 'pz/vegetation-interaction.mjs';import assert from 'node:assert/strict';
const THREE=T;scene.updateMatrixWorld(true);
 const inMixed=(x,z)=>x>=60.8&&x<=87.2&&z>=-85.2&&z<=-64.8;
 const inApartment=(x,z)=>x>=22&&x<=36&&z>=-83&&z<=-65;
 const inPark=(x,z)=>x>=55.3&&x<=94.5&&z>=-44.45&&z<=-7.5;
 const roomBoxes=[];
 const addBox=(id,p,size,yaw=0,opaque=true)=>{
  if(p?.every(Number.isFinite)&&size?.every(v=>Number.isFinite(v)&&v>0))roomBoxes.push(cameraBox(id,p,size,yaw,opaque));
 };
 for(const c of apartment.colliderDescriptors)addBox(c.id,c.center,c.halfExtents.map(v=>v*2),0,!c.id.startsWith('COL_A09_window_'));
 for(const c of [...mixed.colliderDescriptors,...bakery.colliderDescriptors,...pharmacy.colliderDescriptors]){
  addBox(c.id,mixed.worldPoint(...c.position),c.size,(c.yaw??0)+Math.PI);
 }
 for(const c of house.colliderDescriptors)addBox(c.id,house.world(...c.center),c.halfExtents.map(v=>v*2),-Math.PI/2);
 for(const c of [...streetFixtures.colliderDescriptors,...landscape.colliderDescriptors])addBox(c.id,c.position,c.size);
 for(const t of mixed.model.treads)addBox('mixed stair',mixed.worldPoint(t.x,t.y-.095,t.z),[t.w,.19,t.d]);
 // Slabs preserve the authored stair aperture. Split the rectangular portion
 // into strips on its sides so the cast can pass into the stairwell itself.
 const shaft=mixed.model.shaft;
 for(const floor of mixed.model.floors){
  const poly=floor.p;if(!Array.isArray(poly)||poly.length<3)continue;
  const xs=poly.map(v=>v[0]),zs=poly.map(v=>v[1]);
  const loX=Math.min(...xs),hiX=Math.max(...xs),loZ=Math.min(...zs),hiZ=Math.max(...zs);
  const strips=floor.holes?.length&&shaft?[
   [loX,shaft.x0,loZ,hiZ],[shaft.x1,hiX,loZ,hiZ],
   [shaft.x0,shaft.x1,loZ,shaft.z0],[shaft.x0,shaft.x1,shaft.z1,hiZ],
  ]:[[loX,hiX,loZ,hiZ]];
  for(const [a,b,c,d] of strips)addBox('mixed slab',mixed.worldPoint((a+b)/2,floor.y+floor.h*.5,(c+d)/2),[b-a,floor.h,d-c]);
 }
 const doorSources=[];
 for(const [id,{d,root,leaves}] of apartment.doorMap)for(const l of leaves){
  const width=d.width/leaves.length-.018;
  doorSources.push({id,origin:root.getWorldPosition(new THREE.Vector3()),object:l.hinge,center:[l.sign*width/2,d.h/2,0],size:[width,d.h,.075],opaque:!d.glass});
 }
 for(const [id,{hinge,d}] of mixed.doorMeshes){
  doorSources.push({id,origin:hinge.getWorldPosition(new THREE.Vector3()),object:hinge,center:[d.width/2,d.height/2,0],size:[d.width,d.height,.073],opaque:false});
 }
 for(const [id,{mount,d,roller}] of mixed.shutters){
  doorSources.push({id:id+' shutter',origin:mount.getWorldPosition(new THREE.Vector3()),object:mount,opaque:true,
    shutter:()=>({remaining:d.height-roller.progress,bottom:roller.progress,width:d.width})});
 }
 for(const d of house.model.moves.filter(m=>m.collider)){
  const {w,h,d:depth}=d.collider;
  doorSources.push({id:d.name,origin:d.root.getWorldPosition(new THREE.Vector3()),object:d.root,center:[w/2,h/2,0],size:[w,h,depth],opaque:true});
 }
 const testPoint=new THREE.Vector3(),testAngles=new THREE.Euler(0,0,0,'YXZ'),testQuat=new THREE.Quaternion();
 const dynamicBoxes=(x,z,reach)=>{
  const result=[];
  for(const source of doorSources){
   if(Math.abs(source.origin.x-x)>reach+3||Math.abs(source.origin.z-z)>reach+3)continue;
   let center=source.center,size=source.size;
   if(source.shutter){
    const {remaining,bottom,width}=source.shutter();
    if(remaining<.035)continue;
    center=[width/2,bottom+remaining/2,.005];size=[width,remaining,.065];
   }
   const p=source.object.localToWorld(testPoint.set(...center)).toArray();
   source.object.getWorldQuaternion(testQuat);
   testAngles.setFromQuaternion(testQuat,'YXZ');
   result.push(cameraBox(source.id,p,size,testAngles.y,source.opaque));
  }
  return result;
 };
 const cameraVolume=createVolumeIndex(roomBoxes,dynamicBoxes);
 let motionQueries=0;
 const apartmentLink=apartment.model.path.map(point=>APC.toWorld(...point));
 const mixedLink=mixed.model.stairLevels.flatMap(q=>[
  mixed.worldPoint(10.57,Math.max(.02,q.from),2.77),mixed.worldPoint(10.57,(q.from+q.to)/2,7.16),
  mixed.worldPoint(8.56,(q.from+q.to)/2,7.16),mixed.worldPoint(8.56,q.to,2.77),
 ]);
 const survivalWorld={
  safe:APC.toWorld(6.7,3.208,4.25),
  labAnchor:[43.55,g(43.55,58.1),-58.1],
  pharmacy:mixed.worldPoint(-6.60,.02,-9.37),
  bakery:mixed.worldPoint(1.90,.02,-9.37),
  loot:[
   {id:'u101-water',item:'water',count:1,pos:APC.toWorld(6.65,3.242,4.73)},
   {id:'u101-crowbar',item:'crowbar',count:1,pos:APC.toWorld(6.29,3.25,4.46)},
   {id:'u101-flashlight',item:'flashlight',count:1,pos:APC.toWorld(7.32,3.26,4.50)},
   {id:'u101-backpack',item:'backpack',count:1,pos:APC.toWorld(6.64,3.43,5.38)},
   {id:'lobby-batteries',item:'battery',count:2,pos:APC.toWorld(10.72,.058,1.48)},
   {id:'pharmacy-medicine',item:'medicine',count:2,pos:mixed.worldPoint(-6.69,.09,-6.72)},
   {id:'bakery-food',item:'food',count:2,pos:mixed.worldPoint(1.94,.063,-6.43)},
   {id:'park-water',item:'water',count:2,pos:[55.02,g(55.02,39.9)+.03,-39.9]},
  ],
  spawnPoints:[[37,73],[44,79],[49,66],[53,57],[51,48],[57,39],[64,47],[73,55],[79,63],[82,58],
   [94,68],[86,84],[73,86],[48,90],[25,92],[44,20],[41,35],[49,29],[57,75],[79,47],
   [57,13],[29,29],[100,53]].map(([x,n])=>[x,g(x,n),-n]).concat([
   mixed.worldPoint(-6.61,7,-.31),mixed.worldPoint(10.57,.02,3.02)]),
  walk(p,x,z,height=1.75){
   motionQueries++;
   if(x<-74.5||x>174.5||z<-174.5||z>74.5)return null;
   const candidate=[x,p[1],z],ground=g(x,-z);
   if(!streetBroadphase.walk(candidate)||!entryCivil.walk(candidate)||!landscape.walk(candidate)||!vehicles.walkClear(candidate))return null;
   let next;
   if(house.near(x,z)||house.near(p[0],p[2]))next=house.walk(candidate,ground,height);
   else if(inMixed(x,z)||inMixed(p[0],p[2])){
    next=mixed.walk(candidate,ground,height);if(next&&next[1]<mixed.pad+3.4&&(!bakery.walk(next)||!pharmacy.walk(next)))return null;
   }else if(inPark(x,z)||inPark(p[0],p[2]))next=park.walk(candidate,ground);
   else if(inApartment(x,z)||inApartment(p[0],p[2]))next=apartment.walk(candidate,ground,height);
   else next=[x,ground,z];
   return next&&Math.abs(next[1]-p[1])<=.24?next:null;
  },
  spawn(p){
   for(const [x,z] of [[0,0],[.4,0],[-.4,0],[0,.4],[0,-.4],[.8,.65],[-.8,.65],[.8,-.65],[-.8,-.65],[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]]){
    const q=this.walk(p,p[0]+x,p[2]+z);
    if(q)return q;
   }
   return null;
  },
  lootVisible(p,target){
   const span=Math.hypot(target[0]-p[0],target[2]-p[2]),floor=p[1];
   let q=p;const parts=Math.ceil(Math.max(0,span-.23)/.17);
   for(let i=1;i<parts;i++){
    const t=i/Math.max(1,parts);
    q=this.walk(q,p[0]+(target[0]-p[0])*t,p[2]+(target[2]-p[2])*t);
    if(!q||Math.abs(q[1]-floor)>.4)return false;
   }
   return true;
  },
  get queries(){return motionQueries;},
  combatSweep(a,b,r=0){return cameraVolume.sweep(a,[b[0]-a[0],b[1]-a[1],b[2]-a[2]],r,false);},
  cameraSweep(eye,offset){
   return cameraVolume.sweep([eye.x,eye.y,eye.z],[offset.x,offset.y,offset.z],.16);
  },
  lineOfSight(from,to){
   const eye=[from[0],from[1]+1.55,from[2]];
   const ray=[to[0]-eye[0],to[1]+1.5-eye[1],to[2]-eye[2]];
   return cameraVolume.sweep(eye,ray,0,true).fraction>=.999;
  },
  routeLinks(from,to){
   if(Math.abs(from[1]-to[1])<.62)return null;
   if(inApartment(from[0],from[2])&&inApartment(to[0],to[2]))return apartmentLink;
   if(inMixed(from[0],from[2])&&inMixed(to[0],to[2]))return mixedLink;
   return null;
  },
  supportName(p){return cameraVolume.sweep([p[0],p[1]+.075,p[2]],[0,-.21,0],0,true).id??'terrain or open support';},
  footSupport(p,x,z){return this.walk(p,x,z)?.[1]??p[1];},
  headroom(p){
   const hit=cameraVolume.sweep([p[0],p[1]+1.66,p[2]],[0,1.10,0],.09);
   return Math.max(0,Math.min(1,hit.fraction*1.10-.012));
  },
 };

const itemWorld=createWorldBindings({T,APC,apartment,mixed,bakery,pharmacy,house,vehicles,roomBoxes,dynamicBoxes,cameraBox,createVolumeIndex,world:survivalWorld});

const worldRows=collectWorldPlacements(T,[apartment.group,house.group,mixed.group,park.group,streetFixtures.group]);
const hvrRows=worldRows.map(r=>({id:r.id,bounds:[r.bounds.min.toArray(),r.bounds.max.toArray()]}));
const animals=chooseWildlifeSites(survivalWorld,g).map(a=>({...a,conservativeRadius:SPECIES[a.id].roam+4+a.radius}));
export {T,scene,roomBoxes,dynamicBoxes,survivalWorld,g,vehicles,landscape,itemWorld,hvrRows,animals,authoredVegetation};
export {apartment,mixed,house,streetFixtures};

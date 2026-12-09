// Hillview Alpha native assembly contract. Uses the supplied coordinate table
// as authority. Exact gameplay migration is separately gated: no old-world
// colliders, save IDs or fixed host coordinates are silently transplanted.
import {districts,plots,roads,streetSection,logicalToWorld,worldToLogical,createChunkIndex,makePlacementFrame,validateBlueprint} from 'pz/hillview-blueprint.mjs';
export const METRES_PER_UNIT=3, WORLD_METRES=300, CELL=10;
export const MATERIALS=Object.freeze(['land','asphalt','verge','sidewalk','estuary-bed']);
export const SOURCE_STATUS=Object.freeze({
 A01:['house','H04',16,10,1],A02:['house','H02',14,10,2],A03:['house','H01',14,10,1],
 A04:['house','H03',14,10,1],A05:['house','H01',14,10,1],A06:['house','H01',14,10,1],
 B01:['apartment',3,4],B02:['apartment',4,4],C01:['blocked','No native clinic building with the specified floor plan'],
 D01:['market',3,6],E01:['workshop',18,16],F01:['utility'],
 G01:['blocked','Chicken habitat and flock/navigation binding incomplete'],'G01-HOUSE':['house','H01',13,9,1]
});
for(const row of Object.values(SOURCE_STATUS))Object.freeze(row);
const byId=new Map(plots.map(p=>[p.id,p])),center=b=>[(b[0]+b[2])/2,(b[1]+b[3])/2],clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),smooth=x=>{x=clamp(x);return x*x*(3-2*x);};
const inside=(b,x,z)=>x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3],overlap=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
const turns={north:0,east:3,south:2,west:1};
// Source-front is local -Z. Use the original metre-sized source; plot scale is
// deliberately not applied to building objects, characters or collider sizes.
export function siteFrame(id,localBounds,clearance=.2){
 const p=byId.get(id);if(!p)throw Error('Unknown site '+id);
 const {min,max}=localBounds;if(!Array.isArray(min)||!Array.isArray(max)||min.length!==3||max.length!==3||![...min,...max].every(Number.isFinite)||min.some((x,i)=>x>=max[i]))throw Error('Invalid measured source '+id);
 const size=[max[0]-min[0],max[2]-min[2]],quarterTurns=turns[p.entrance],frame=makePlacementFrame(id,{scale:METRES_PER_UNIT,groundAt:(x,n)=>sampleGround(x,-n),quarterTurns,size,clearance});
 const b=frame.worldAabb(min,max),[x0,z0,x1,z1]=p.bounds,rect=[x0*3,(z0-100)*3,x1*3,(z1-100)*3];
 if(b.min[0]<rect[0]+clearance-1e-6||b.max[0]>rect[2]-clearance+1e-6||b.min[2]<rect[1]+clearance-1e-6||b.max[2]>rect[3]-clearance+1e-6)throw Error('Actual native envelope leaves plot '+id);
 return {frame,bounds:b,rect};
}
// Keep source carriageway/verge/sidewalk dimensions exact. The printed 3-unit
// strips specify corridor centerlines, not a uniform scale for every detail.
export const roadSections=Object.freeze(roads.map(r=>{const b=r.bounds,vertical=(b[3]-b[1])>(b[2]-b[0]),c=vertical?(b[0]+b[2])/2:(b[1]+b[3])/2;
 const rect=half=>Object.freeze(vertical?[c-half,b[1],c+half,b[3]]:[b[0],c-half,b[2],c+half]),lane=streetSection.carriagewayM/2/METRES_PER_UNIT,verge=lane+streetSection.vergeM/METRES_PER_UNIT,walk=verge+streetSection.sidewalkM/METRES_PER_UNIT;
 return Object.freeze({id:r.id,vertical,center:c,asphalt:rect(lane),verge:rect(verge),sidewalk:rect(walk)});
}));
export function surfaceAt(x,z){
 if(!Number.isFinite(x)||!Number.isFinite(z)||x<0||x>100||z<0||z>100)throw RangeError('Outside blueprint');
 if(roadSections.some(r=>inside(r.asphalt,x,z)))return 'asphalt';
 if(roadSections.some(r=>inside(r.verge,x,z)))return 'verge';
 if(roadSections.some(r=>inside(r.sidewalk,x,z)))return 'sidewalk';
 return x>=88?'estuary-bed':'land';
}
const natural=x=>8*(1-clamp(x/88)),pads=plots.map(p=>({...p,height:natural(center(p.bounds)[0])}));
// Analytic grade shared by visual and future physics. Full site pads are flat;
// a narrow continuous feather outside each plot avoids height cracks.
export function grade(x,z){
 let best=0,h=natural(x);for(const p of pads){const b=p.bounds,d=Math.max(0,b[0]-x,x-b[2],b[1]-z,z-b[3]),w=smooth(1-d/.75);if(w>best){best=w;h=p.height;}}
 return natural(x)*(1-best)+h*best;
}
export function sampleGround(x,z){const [u,v]=worldToLogical(x,0,z,METRES_PER_UNIT);return grade(u,v);}
const breakpoints=(axis)=>{const a=new Set(Array.from({length:101},(_,i)=>i));for(const r of roadSections)for(const b of [r.asphalt,r.verge,r.sidewalk])for(const i of [axis,axis+2])if(b[i]>0&&b[i]<100)a.add(b[i]);for(const p of plots)for(const i of [axis,axis+2])for(const x of [p.bounds[i]-.75,p.bounds[i],p.bounds[i]+.75])if(x>0&&x<100)a.add(x);return [...a].sort((a,b)=>a-b);};
const X=breakpoints(0),Z=breakpoints(1);
export function civilChunkGeometry(T,i,j){
 if(!Number.isInteger(i)||!Number.isInteger(j)||i<0||i>=10||j<0||j>=10)throw RangeError('Invalid blueprint chunk');
 const xs=X.filter(x=>x>=i*CELL&&x<=(i+1)*CELL),zs=Z.filter(z=>z>=j*CELL&&z<=(j+1)*CELL),p=[],n=[],uv=[],bins=MATERIALS.map(()=>[]);
 for(const z of zs)for(const x of xs){const [wx,y,wz]=logicalToWorld(x,z,grade(x,z),3),e=.001,dx=(grade(x+e,z)-grade(x-e,z))/(2*e*3),dz=(grade(x,z+e)-grade(x,z-e))/(2*e*3),l=Math.hypot(dx,1,dz);p.push(wx,y,wz);n.push(-dx/l,1/l,-dz/l);uv.push(wx/4,wz/4);}
 const w=xs.length;for(let b=0;b<zs.length-1;b++)for(let a=0;a<w-1;a++){const q=b*w+a,k=MATERIALS.indexOf(surfaceAt((xs[a]+xs[a+1])/2,(zs[b]+zs[b+1])/2));bins[k].push(q,q+w,q+1,q+1,q+w,q+w+1);}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('normal',new T.Float32BufferAttribute(n,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));const ix=[];for(let k=0;k<bins.length;k++){if(bins[k].length){g.addGroup(ix.length,bins[k].length,k);for(const n of bins[k])ix.push(n);}}
 g.setIndex(ix);g.computeBoundingBox();g.computeBoundingSphere();g.userData.blueprintCell=i+':'+j;return g;
}
function boundsOf(T,object){object.updateWorldMatrix(true,true);const b=new T.Box3().setFromObject(object,true);return {min:b.min.toArray(),max:b.max.toArray()};}
function boxObject(b){return {min:b.min.toArray(),max:b.max.toArray()};}
// Remove *only* standalone viewer grounds/parking; the shared civil mesh owns
// terrain. Retain authored shell, entry stairs, service areas and shop ramps.
export function prepareApartment(A,id){
 const spec=SOURCE_STATUS[id];if(spec?.[0]!=='apartment')throw Error('Not an apartment plot');
 const model=new A.Model({floors:spec[1],unitsPerFloor:spec[2],seed:841001,vegetation:0}).build();
 model.parts=model.parts.filter(p=>!['ground','landscape'].includes(p.zone));model.surfaces=model.surfaces.filter(s=>s.kind!=='grade');
 const valid=model.validate();if(valid.errors.length)throw Error('Native apartment validation '+valid.errors.join('; '));
 return {model,bounds:boxObject(A.measureBlueprintParts(model)),validation:valid};
}
export function prepareMarket(M){
 const model=new M.MarketModel({seed:841002,checkoutCount:3,aisleCount:6,vegetation:0,storeName:'HILLVIEW SUPERMARKET'}).build();
 model.parts=model.parts.filter(p=>p.zone!=='Site'||(!['ground','asphalt','paint','blue','yellow'].includes(p.mat)&&Math.abs(p.z)<18));
 return {model,bounds:boxObject(M.measureBlueprintParts(model))};
}
export function houseModel(H,id){
 const s=SOURCE_STATUS[id];if(s?.[0]!=='house')throw Error('Not a house plot');return H.createHouseModel({id:'HVA:'+id,variant:s[1],width:s[2],depth:s[3],floors:s[4],foundationHeight:.15,seed:841201+plots.findIndex(p=>p.id===id),interior:{enabled:true,furnished:true},roof:{overhang:.4}});
}
const loaders=Object.freeze({house:()=>import('pz/alpha-house-shell-r02.mjs'),apartment:()=>import('pz/alpha-apartment-v16.mjs'),market:()=>import('pz/alpha-market-v5.mjs'),utility:()=>import('pz/alpha-utility-r02.mjs')});
// No renderer, gameplay or DOM host created here. Every live group has one owner
// and an explicit disposer. Donor material libraries are shared inside each site;
// whole sites are constructed only on demand, never at legacy startup.
export async function createNativeSite(T,id,{load=loaders,exploration=false}={}){
 const s=SOURCE_STATUS[id];if(!s)throw Error('Unknown blueprint site '+id);
 if(s[0]==='blocked')return {id,status:'blocked',reason:s[1]};
 const kind=s[0],M=await load[kind==='workshop'?'utility':kind]();let factory,group,metadata,sourceBounds,model,dispose;
 try{
  if(kind==='house'){
   model=houseModel(M,id);factory=new M.SuburbanHouseFactory(T,{seed:841201,textureSize:256});group=factory.attach(model);sourceBounds=boundsOf(T,group);metadata=()=>model.serialize();
  }else if(kind==='apartment'){
   const p=prepareApartment(M,id);model=p.model;factory=new M.ApartmentBuildingFactory({seed:841001});group=factory.register(model,false,'HVA:'+id);sourceBounds=boundsOf(T,group);metadata=()=>model.export();
  }else if(kind==='market'){
   const p=prepareMarket(M);model=p.model;factory=new M.SupermarketAssetFactory(model.cfg);group=new M.MarketGroup(model,factory.materials);factory.instances.add(group);sourceBounds=boundsOf(T,group);metadata=()=>model.export();
  }else{
   factory=new M.UtilityStructuresFactory({THREE:T,seed:841010,quality:'high'});
   if(kind==='workshop'){group=factory.createWorkshop({width:s[1],depth:s[2],wallHeight:4,garageDoorWidth:3.5,garageDoorHeight:2.8,vegetationDensity:0});metadata=()=>group.getWorldMetadata();}
   else{group=new T.Group();const pieces=[factory.createShed({width:4,depth:5,vegetationDensity:0}),factory.createEquipmentCabinet({}),factory.createUtilityEnclosure({}),factory.createEquipmentCabinet({})];const locations=[[-5,0,-4],[4,0,-4],[4,0,3],[-4,0,4]];pieces.forEach((p,i)=>{p.name='HVA:'+id+':utility:'+i;p.position.set(...locations[i]);group.add(p);});metadata=()=>pieces.map(p=>p.getWorldMetadata());}
   sourceBounds=boundsOf(T,group);
  }
  const {frame,rect}=siteFrame(id,sourceBounds);group.name='HVA:'+id;group.position.set(...frame.origin);group.rotation.y=frame.yaw;group.scale.set(1,1,1);group.updateMatrixWorld(true);
  if(kind==='house'){model.position=frame.origin.slice();model.rotation=frame.yaw;if(exploration){for(const [door,i] of model.interactions)if(!i.type.startsWith('W')&&i.type!=='D04')group.setDoorState(door,'open');group.update(1);}}
  const actual=boundsOf(T,group);
  if(actual.min[0]<rect[0]+.19||actual.max[0]>rect[2]-.19||actual.min[2]<rect[1]+.19||actual.max[2]>rect[3]-.19)throw Error('Placed native geometry out of bounds '+id);
  let closed=false;dispose=()=>{if(closed)return;closed=true;group.removeFromParent();factory.dispose();group.clear();};
  const walk=kind==='house'?(p,groundY,height=1.75)=>{const y=Math.max(groundY,M.supportAt([model],p,.24)),next=[p[0],y,p[2]];return Math.abs(y-p[1])<=.24&&M.canOccupy([model],next,.28,height)?next:null;}:null;
  return {id,status:'native-geometry',source:kind,group,model,frame,actual,metadata,walk,dispose};
 }catch(e){group?.removeFromParent();factory?.dispose();throw e;}
}
export function validateNativeLayout(){
 const errors=[...validateBlueprint().errors];for(const p of plots){if(!SOURCE_STATUS[p.id])errors.push('Missing site '+p.id);for(const r of roadSections)if(overlap(p.bounds,r.sidewalk))errors.push('Street section overlaps plot '+p.id+'/'+r.id);}
 return {ok:!errors.length,errors,logical:[100,100],metres:[300,300],sites:plots.length,districts:districts.length,sourceReady:plots.filter(p=>SOURCE_STATUS[p.id][0]!=='blocked').length,blocked:plots.filter(p=>SOURCE_STATUS[p.id][0]==='blocked').map(p=>({id:p.id,reason:SOURCE_STATUS[p.id][1]})),fullGameplay:false};
}
// Existing renderer supplies materials. One serialized update queue, one site
// instance shared by all referencing chunks. A bounded site budget prevents
// eagerly constructing every apartment/market. Unloaded geometry is disposed.
export function createBlueprintAssembly(T,{civilMaterials,siteLoader=createNativeSite,resolveBlocked=false}={}){
 if(!Array.isArray(civilMaterials)||civilMaterials.length!==MATERIALS.length)throw Error('Pass shared civil materials');
 const group=new T.Group(),index=createChunkIndex(10),cells=new Map(),sites=new Map();group.name='HVA_NATIVE_BLUEPRINT_ASSEMBLY';let closed=false,queue=Promise.resolve();
 function update(ids,{maxNewSites=1}={}){
  if(closed)throw Error('Closed blueprint assembly');if(!Array.isArray(ids)||!Number.isInteger(maxNewSites)||maxNewSites<0)throw Error('Invalid cell update');
  const wanted=new Set(ids);for(const id of wanted){if(!/^[0-9]:[0-9]$/.test(id))throw Error('Invalid cell '+id);}
  const task=queue.then(async()=>{if(closed)return;const need=new Set();
   for(const id of wanted){const [i,j]=id.split(':').map(Number);for(const p of index.at(i*10+.5,j*10+.5)?.plots??[])need.add(p);
    if(!cells.has(id)){const g=civilChunkGeometry(T,i,j),m=new T.Mesh(g,civilMaterials);m.name='HVA:CIVIL:'+id;m.receiveShadow=true;m.matrixAutoUpdate=false;group.add(m);cells.set(id,m);}}
   for(const [id,m] of cells)if(!wanted.has(id)){m.removeFromParent();m.geometry.dispose();cells.delete(id);}
   for(const [id,row] of sites)if(!need.has(id)){row.dispose?.();sites.delete(id);}
   let built=0;for(const id of plots.map(p=>p.id).filter(id=>need.has(id))){if(sites.has(id))continue;if(!resolveBlocked&&SOURCE_STATUS[id][0]==='blocked'){sites.set(id,{id,status:'blocked',reason:SOURCE_STATUS[id][1]});continue;}if(built>=maxNewSites)continue;const row=await siteLoader(T,id);if(closed){row.dispose?.();return;}if(row.group?.isObject3D){group.add(row.group);built++;}sites.set(id,row);}
   return {cells:[...cells.keys()],sites:[...sites.values()].map(r=>({id:r.id,status:r.status})),pending:[...need].filter(id=>!sites.has(id)),newSites:built};
  });queue=task.catch(()=>{});return task;
 }
 async function dispose(){if(closed)return;closed=true;await queue;for(const row of sites.values())row.dispose?.();for(const m of cells.values())m.geometry.dispose();sites.clear();cells.clear();group.removeFromParent();group.clear();}
 return {group,update,dispose,getSite:id=>sites.get(id)??null,siteRows:()=>[...sites.values()]};
}

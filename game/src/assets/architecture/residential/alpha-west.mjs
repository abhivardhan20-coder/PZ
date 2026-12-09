// Limited live native-asset pilot; not the complete Hillview map migration.
import {SuburbanHouseFactory,createHouseModel,supportAt,canOccupy} from 'pz/alpha-house-shell-r02.mjs';
import {createWoodlandStructure,createWoodlandStaticBatch} from 'pz/woodland-blueprint.mjs';
const site=Object.freeze({id:'HVA:pilot:nw-ranch',x:15,n:75,pad:[9,66,21,87]});
const treeSites=Object.freeze([[4.2,5,'T3-02'],[6,12,'T4-03'],[4.5,20,'T2-02'],[5.2,28,'T1-04'],[4,36,'T3-05'],[6,60,'T4-03'],[4,68,'T3-02'],[4.5,77,'T4-03'],[4.1,85,'T4-04'],[3.5,96,'T3-02']].map(Object.freeze));
export function planAlphaWest({ground,zone}){
 if(typeof ground!=='function'||typeof zone!=='function')throw Error('Alpha West needs authoritative terrain services');
 const model=createHouseModel({id:site.id,variant:'H01',width:10,depth:8.5,foundationHeight:.15,roof:{type:'gable',overhang:.4},interior:{enabled:true,furnished:true},seed:840201});
 model.position=[site.x,ground(site.x,site.n),-site.n];
 const b=model.recipe.bounds,[x,y,z]=model.position;
 for(let u=b.min[0]-.1;u<=b.max[0]+.101;u+=.25)for(let v=b.min[2]-.1;v<=b.max[2]+.101;v+=.25){
  if(x+u<site.pad[0]||x+u>site.pad[2]||-z-v<site.pad[1]||-z-v>site.pad[3]||zone(x+u,-z-v)!==3||Math.abs(ground(x+u,-z-v)-y)>.012)throw Error('Alpha ranch requires its verified level northwest pad');
 }
 // Fixed open doors: no competing interaction system or unsaved mutable state.
 for(const [id,i] of model.interactions)if(!i.type.startsWith('W')){if(!model.setDoorState(id,'open'))throw Error('Alpha ranch door setup failed');}
 model.update(1);
 if([...model.interactions.values()].some(i=>!i.type.startsWith('W')&&i.state.position!==1))throw Error('Alpha ranch entry not open');
 const windowIds=new Set([...model.interactions].filter(([,i])=>i.type.startsWith('W')).map(([id])=>id));
 const cameraColliders=model.getCollisionShapes().map((c,i)=>({id:site.id+':'+i+':'+c.id,position:model.world(c.center),size:c.size.slice(),yaw:c.yaw??0,opaque:!windowIds.has(c.id)}));
 const vehicleColliders=[{id:site.id+':vehicle',position:[x,y+1.5,z],size:[10,3,8.5]}];
 const placements=treeSites.map(([x,n,variantId],i)=>{
  if(zone(x,n)!==0||x<0||x>=11||n<0||n>100||Math.abs(n-50)<6)throw Error('Alpha woodland overlaps civil or built land');
  return {id:'HVA:H:tree:'+String(i+1).padStart(2,'0'),variantId,x,y:ground(x,n),z:-n,yaw:i*2.399963,scale:1};
 });
 const treeColliders=placements.map(p=>{const g=createWoodlandStructure(p.variantId),h=g.height*.76,r=g.diameter*.5;return {id:p.id,position:[p.x,p.y+h/2,p.z],size:[2*r,h,2*r]};});
 const near=(x,z)=>x>=model.position[0]+b.min[0]-.4&&x<=model.position[0]+b.max[0]+.4&&z>=model.position[2]+b.min[2]-.4&&z<=model.position[2]+b.max[2]+.4;
 function walk(p,groundY,height=1.75){const y=Math.max(groundY,supportAt([model],p,.24));const next=[p[0],y,p[2]];return Math.abs(y-p[1])<=.24&&canOccupy([model],next,.28,height)?next:null;}
 return {model,placements,treeColliders,cameraColliders,vehicleColliders,near,walk};
}
export function createAlphaWest(T,{ground,zone}){
 const plan=planAlphaWest({ground,zone}),factory=new SuburbanHouseFactory(T,{seed:840201,textureSize:256}),group=new T.Group();group.name='VIS_HVA_ALPHA_WEST_NATIVE';
 let house,woodland,disposed=false;
 try{
  house=factory.attach(plan.model);group.add(house);
  const b=new T.Box3().setFromObject(house,true);
  if(b.isEmpty()||b.min.x<site.pad[0]||b.max.x>site.pad[2]||-b.max.z<site.pad[1]||-b.min.z>site.pad[3])throw Error('Alpha ranch render bounds outside verified pad');
  woodland=createWoodlandStaticBatch(T,{placements:plan.placements,chunkSize:16,quality:'medium',shadowDistance:30});group.add(woodland.group);
  woodland.update({x:24,z:-63},0,'medium');
 }catch(e){woodland?.dispose();factory.dispose();group.clear();throw e;}
 const houseBounds=new T.Box3().setFromObject(house,true);let houseMeshes=0,houseTriangles=0;house.traverse(o=>{if(o.isMesh){houseMeshes++;houseTriangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;}});
 return {...plan,group,update(dt,camera,weather,quality){if(disposed)return;woodland.setWind(.27+(weather?.wetness??0)*.9,.6);return woodland.update(camera,dt,quality);},report:()=>({release:'alpha-west-native-pilot-r01',fullBlueprint:false,house:{id:site.id,position:plan.model.position.slice(),bounds:[houseBounds.min.toArray(),houseBounds.max.toArray()],meshes:houseMeshes,triangles:houseTriangles,collisionShapes:plan.cameraColliders.length,doors:'fixed-open'},woodland:{placements:plan.placements.map(p=>({...p})),...woodland.getStats()},limitations:['Legacy district and story spawn preserved','New house has fixed open doors and no registered loot','New woodland trees are static scenery with trunk collisions, not harvest targets']}),dispose(){if(disposed)return;disposed=true;woodland.dispose();factory.dispose();group.removeFromParent();group.clear();}};
}

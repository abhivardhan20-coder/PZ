// Native map exploration adapter. The existing host owns the renderer.
// No alternate survival engine, inventory or save schema.
import {plots,worldToLogical} from 'pz/hillview-blueprint.mjs';
import {sampleGround,surfaceAt,roadSections,createNativeSite,createBlueprintAssembly,validateNativeLayout} from 'pz/hillview-blueprint-assembly.mjs';
import {sampleWoodlandPlacements,createWoodlandStaticBatch,createWoodlandStructure} from 'pz/woodland-blueprint.mjs';
import {cameraBox,createVolumeIndex} from 'pz/survival-motion-core.mjs';
import {groundStep,capsule} from 'pz/a31-player.mjs';
export const RELEASE='hillview-alpha-live-map-r01';
export function chooseWorld(query){
 const q=new URLSearchParams(query);if(q.get('world')==='blueprint')return 'blueprint';
 return q.get('world')==='legacy'||['qa','mxQA','acceptance','engineProfile','hillviewBlueprint'].some(k=>q.has(k))?'legacy':'blueprint';
}
const cells=Array.from({length:100},(_,i)=>(i%10)+':'+Math.floor(i/10)),inside=(b,x,z,pad=0)=>x>=b[0]-pad&&x<=b[2]+pad&&z>=b[1]-pad&&z<=b[3]+pad,byId=new Map(plots.map(p=>[p.id,p]));
const hash=(x,z)=>{let n=Math.imul(x,374761393)+Math.imul(z,668265263);n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295;},mix=(a,b,t)=>a+(b-a)*t;
function noise(x,z){const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,s=u*u*(3-2*u),t=v*v*(3-2*v);return mix(mix(hash(i,j),hash(i+1,j),s),mix(hash(i,j+1),hash(i+1,j+1),s),t);}
export function createCivilMaterials(T){
 const materials=[0x78894f,0x343a3d,0x89936b,0xb6b1a2,0x666854].map(color=>new T.MeshStandardMaterial({color,roughness:.91,vertexColors:true}));
 const size=128,p=new Uint8Array(size*size*4);for(let z=0;z<size;z++)for(let x=0;x<size;x++){const v=Math.round(218+24*noise(x/6,z/6)+13*hash(x,z));p.set([v,v,v,255],(z*size+x)*4);}
 const tex=new T.DataTexture(p,size,size,T.RGBAFormat);tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
 for(const m of materials)m.map=tex;return {materials,dispose(){materials.forEach(m=>m.dispose());tex.dispose();}};
}
function decorateCivil(T,group){for(const m of group.children){if(!m.isMesh||!m.name.startsWith('HVA:CIVIL:')||m.geometry.attributes.color)continue;const p=m.geometry.attributes.position,a=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const x=p.getX(i),z=p.getZ(i),v=.78+.29*noise(x/15,z/15)+.08*noise(x/3,z/3);a.set([v,v,v],i*3);}m.geometry.setAttribute('color',new T.BufferAttribute(a,3));}}
export function createStreetDetails(T){
 const group=new T.Group();group.name='HVA:street-details';const mats=[0xd1bf79,0xe5e1ce,0xada99b,0x747672].map(color=>new T.MeshStandardMaterial({color,roughness:.94})),bins=mats.map(()=>({p:[],ix:[]}));
 function strip(k,x0,z0,x1,z1,lift=.045){if(x1<=x0||z1<=z0)return;const b=bins[k],n=b.p.length/3,cols=Math.max(1,Math.ceil((x1-x0)/1.5)),rows=Math.max(1,Math.ceil((z1-z0)/1.5)),w=cols+1;for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){const x=mix(x0,x1,i/cols),z=mix(z0,z1,j/rows);b.p.push(x,sampleGround(x,z)+lift,z);}for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){const q=n+j*w+i;b.ix.push(q,q+w,q+1,q+1,q+w,q+w+1);}}
 for(const r of roadSections){const b=r.asphalt,axis=r.vertical?1:0,cross=1-axis,lo=b[axis]*3,hi=b[axis+2]*3,c=r.center*3-(r.vertical?0:300),offset=r.vertical?-300:0;
  const valid=(v,h)=>!roadSections.some(q=>q.vertical!==r.vertical&&v+h>=q.asphalt[axis]*3-1.4&&v-h<=q.asphalt[axis+2]*3+1.4&&r.center>=q.asphalt[cross]&&r.center<=q.asphalt[cross+2]);
  for(let v=lo+2;v+3<hi;v+=6){if(!valid(v+1.5,1.6))continue;if(r.vertical)strip(0,c-.065,v+offset,c+.065,v+3+offset);else strip(0,v,c-.065,v+3,c+.065);}
  for(let v=lo+1;v+1<hi;v+=2){if(!valid(v+.5,1.1))continue;for(const s of [-1,1]){const d=c+s*3.12;if(r.vertical)strip(1,d-.045,v+offset,d+.045,v+1+offset);else strip(1,v,d-.045,v+1,d+.045);}}
 }
 for(const p of plots.filter(p=>['house','farmhouse'].includes(p.kind))){const [x0,z0,x1,z1]=p.bounds,x=(x0+x1)*1.5,z=(z0+z1)*1.5-300,front=(p.entrance==='south'?z1:z0)*3-300,inner=z+(p.entrance==='south'?5.2:-5.2);strip(2,x-1.15,Math.min(front,inner),x+1.15,Math.max(front,inner),.035);}
 strip(2,191,-246,193,-210,.035);strip(2,186,-229,198,-227,.035);
 strip(3,51,-138,55.6,-99,.035);for(let z=-136;z<-101;z+=2.8)strip(1,51,z,55.6,z+.07,.075);
 for(let k=0;k<bins.length;k++){const b=bins[k];if(!b.ix.length)continue;const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.p,3));g.setIndex(b.ix);g.computeVertexNormals();g.computeBoundingSphere();const m=new T.Mesh(g,mats[k]);m.name='HVA:street-layer:'+k;m.receiveShadow=true;group.add(m);}
 return {group,dispose(){group.traverse(o=>o.geometry?.dispose());mats.forEach(m=>m.dispose());group.removeFromParent();group.clear();}};
}
export function createEstuary(T){
 const p=[],ix=[];for(let j=0;j<=100;j++){const z=j*3-300,x=264+.75*Math.sin(j*.27)+.3*Math.sin(j*.81);p.push(x,.11,z,300,.11,z);if(j<100){const i=j*2;ix.push(i,i+2,i+1,i+1,i+2,i+3);}}
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingSphere();const m=new T.MeshStandardMaterial({color:0x38686e,roughness:.33,metalness:.05}),group=new T.Mesh(g,m);group.name='HVA:I01:estuary-water';return {group,dispose(){group.removeFromParent();g.dispose();m.dispose();}};
}
export function woodlandPlan(){
 const blocked=(x,z)=>{const [u,v]=worldToLogical(x,0,z,3);return u>86||surfaceAt(u,v)!=='land'||plots.some(p=>inside(p.bounds,u,v,1.1));};
 const a=sampleWoodlandPlacements({bounds:[2,-298,31,-2],count:95,seed:841250,sampleGround,blocked,minDistance:6}),b=sampleWoodlandPlacements({bounds:[35,-298,258,-2],count:95,seed:841251,sampleGround,blocked,minDistance:7,existing:a,classify:(x,z)=>{const [u,v]=worldToLogical(x,0,z,3);return v<11||v>95||u>80?'woodland':'edge';}});
 const variants=['T1-04','T2-02','T3-02','T4-03','T4-04'];return [...a,...b].map((p,i)=>({...p,id:'HVA:H01:tree:'+i,variantId:variants[i%variants.length],seed:undefined}));
}
// Newly authored provisional exteriors: not source originals, interiors or
// functioning clinic/habitat. Report their status explicitly.
export function createReservedShell(T,id){
 if(!['C01','G01'].includes(id))throw Error('Unknown reserved shell '+id);
 const p=byId.get(id),cx=(p.bounds[0]+p.bounds[2])*1.5,cz=(p.bounds[1]+p.bounds[3])*1.5-300,y=sampleGround(cx,cz),group=new T.Group();group.position.set(cx,y,cz);group.name='HVA:'+id+':layout-shell';
 const mats=[0xd5d1bd,0x53606a,0x4d707a,0x883c32,0x9b825e,0x455039,0xa49f8d].map(color=>new T.MeshStandardMaterial({color,roughness:.86})),geometry=new T.BoxGeometry(1,1,1),bins=mats.map(()=>[]),box=(k,...row)=>bins[k].push(row);
 if(id==='C01'){
  const w=30,d=13.5,h=3.65;box(6,0,.09,0,w+.6,.18,d+.6);box(0,0,1.84,0,w,h,d);box(1,0,3.79,0,w+.45,.34,d+.45);
  for(const x of [-11,-6,6,11])for(const z of [-d/2-.025,d/2+.025])box(2,x,1.92,z,2.5,1.32,.055);
  for(const x of [-w/2-.025,w/2+.025])for(const z of [-3.8,2.8])box(2,x,1.92,z,.055,1.32,2.5);
  box(2,0,1.24,d/2+.045,2.4,2.48,.08);box(1,0,2.81,d/2+1,5,.22,2);box(6,0,.09,d/2+1.45,5,.18,2.9);box(0,0,3.08,d/2+.06,3.8,.65,.1);box(3,0,3.08,d/2+.125,.25,.5,.035);box(3,0,3.08,d/2+.15,.5,.25,.035);
 }else{
  const w=24,d=24;box(4,-6,1.25,3,6,2.5,4.8);box(1,-6,2.65,3,6.5,.30,5.3);box(1,-6,.78,5.43,1.25,1.56,.06);box(4,1,.6,4,3,1.2,2.6);box(1,1,1.28,4,3.4,.18,3);
  for(let x=-w/2;x<=w/2;x+=2)for(const z of [-d/2,d/2])box(4,x,.78,z,.12,1.56,.12);
  for(let z=-d/2+2;z<d/2;z+=2)for(const x of [-w/2,w/2])box(4,x,.78,z,.12,1.56,.12);
  for(const z of [-d/2,d/2])for(const h of [.35,.88,1.35])box(5,0,h,z,w,.055,.045);
  for(const x of [-w/2,w/2])for(const h of [.35,.88,1.35])box(5,x,h,0,.045,.055,d);
  for(let i=0;i<4;i++)box(6,5,.10,-7+i*3,8,.2,1.7);
 }
 const dummy=new T.Object3D();for(let k=0;k<bins.length;k++){const list=bins[k];if(!list.length)continue;const m=new T.InstancedMesh(geometry,mats[k],list.length);m.castShadow=m.receiveShadow=true;for(let i=0;i<list.length;i++){const [x,y,z,w,h,d]=list[i];dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();group.add(m);}
 group.updateMatrixWorld(true);const b=new T.Box3().setFromObject(group),actual={min:b.min.toArray(),max:b.max.toArray()};let disposed=false;return {id,status:'layout-shell',source:'new blueprint exterior shell',group,actual,dispose(){if(disposed)return;disposed=true;group.removeFromParent();for(const m of group.children)m.dispose();group.clear();geometry.dispose();mats.forEach(m=>m.dispose());}};
}
export function createBlueprintWorld(T,{loadNative=createNativeSite}={}){
 const validation=validateNativeLayout();if(!validation.ok)throw Error(validation.errors.join('; '));
 const civil=createCivilMaterials(T),street=createStreetDetails(T),water=createEstuary(T),group=new T.Group();group.name='HVA:LIVE_BLUEPRINT_WORLD';group.add(street.group,water.group);
 const assembly=createBlueprintAssembly(T,{civilMaterials:civil.materials,resolveBlocked:true,siteLoader:(T,id)=>['C01','G01'].includes(id)?createReservedShell(T,id):loadNative(T,id,{exploration:true})});group.add(assembly.group);
 let forest=null,trees=[],treeIndex=createVolumeIndex([]),disposed=false,last={cells:[],sites:[],pending:[]},state='loading',error=null;
 async function next(){if(disposed)return last;last=await assembly.update(cells,{maxNewSites:1});decorateCivil(T,assembly.group);if(!last.pending.length)state=forest?'complete':'landscaping';return last;}
 function addWoodland(){if(disposed||forest)return;trees=woodlandPlan();forest=createWoodlandStaticBatch(T,{placements:trees,chunkSize:54,quality:'low',viewDistance:450,overviewLOD:true,shadowDistance:28});group.add(forest.group);treeIndex=createVolumeIndex(trees.map(p=>{const s=createWoodlandStructure(p.variantId),r=s.diameter*p.scale,h=s.height*p.scale*.76;return cameraBox(p.id,[p.x,p.y+h/2,p.z],[r,h,r]);}));state=last.pending.length?'loading':'complete';}
 function locate(x,z){const [u,v]=worldToLogical(x,0,z,3);return plots.filter(p=>inside(p.bounds,u,v,.16));}
 function moveFoot(p,x,z){
  if(![...p,x,z].every(Number.isFinite)||x<.3||x>263.4||z< -299.7||z>-.3)return null;
  if(treeIndex.sweep([p[0],p[1]+.85,p[2]],[x-p[0],0,z-p[2]],capsule.radius).fraction<1)return null;
  const ground=sampleGround(x,z),target=locate(x,z),ids=new Set([...target,...locate(p[0],p[2])].map(r=>r.id));let walked=null;
  for(const id of ids){const row=assembly.getSite(id);if(!row){if(target.some(p=>p.id===id))return null;continue;}const b=row.actual,near=(a,c)=>a>b.min[0]-.4&&a<b.max[0]+.4&&c>b.min[2]-.4&&c<b.max[2]+.4;
   if(row.walk&&(near(x,z)||near(p[0],p[2]))){const q=row.walk([x,p[1],z],ground,capsule.height);if(!q)return null;walked=q;}else if(!row.walk&&near(x,z))return null;
  }
  if(walked)return walked;const y=groundStep(p[1],ground);return y===null?null:[x,y,z];
 }
 const spawn=()=>{const p=byId.get('A01'),x=(p.bounds[0]+p.bounds[2])*1.5,z=p.bounds[3]*3-300+2;return [x,sampleGround(x,z),z];};
 function update(camera,dt,overview){if(disposed)return;forest?.update(camera.position,dt,overview?'low':'medium');for(const row of assembly.siteRows()){const g=row.group;if(!g)continue;const d=g.position.distanceTo(camera.position);if(['apartment','market'].includes(row.source))g.updateLOD?.(camera,overview?2:'auto');else if(row.source==='house'){const lod=overview||d>95?2:d>42?1:0;if(g.userData.hvaLOD!==lod){g.setLOD(lod);g.userData.hvaLOD=lod;}}}}
 return {group,next,addWoodland,moveFoot,spawn,update,site:id=>assembly.getSite(id),report:()=>({release:RELEASE,state,error,fullGameplay:false,logical:validation.logical,metres:validation.metres,cells:last.cells.length,sites:last.sites,pending:last.pending,trees:trees.length,woodland:forest?.getStats()??null,spawn:spawn()}),fail(e){error=String(e);state='error';},async dispose(){if(disposed)return;disposed=true;await assembly.dispose();forest?.dispose();street.dispose();water.dispose();civil.dispose();group.removeFromParent();group.clear();}};
}

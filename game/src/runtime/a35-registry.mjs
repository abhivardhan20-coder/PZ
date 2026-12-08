export const tileOf=(x,n)=>[Math.min(4,Math.max(0,Math.floor((x+75)/50))),Math.min(4,Math.max(0,Math.floor((n+75)/50)))];
export function activeCells(x,n){const [c,r]=tileOf(x,n),a=[];for(let j=Math.max(0,r-1);j<=Math.min(4,r+1);j++)for(let i=Math.max(0,c-1);i<=Math.min(4,c+1);i++)a.push(i+':'+j);return a;}
export function createRegistry(assets){
 const unique=new Map();let cells=[],previousColumn=-1,previousRow=-1;
 for(const a of assets){if(!a?.group?.isObject3D)throw Error('Missing asset group');const id=a.group.name||a.state?.id;if(!id||unique.has(id))throw Error('Asset ID collision '+id);unique.set(id,a);}
 const catalogs=new Map();return {registerCatalog(id,catalog){if(catalogs.has(id))throw Error("Duplicate catalogue "+id);catalogs.set(id,catalog);},catalogManifest(){return [...catalogs].map(([id,c])=>({id,...c.manifest()}));},get size(){return unique.size;},update(x,n){const [c,r]=tileOf(x,n);if(c!==previousColumn||r!==previousRow){cells=activeCells(x,n);previousColumn=c;previousRow=r;}return cells.slice();},manifest(){return [...unique].map(([id,a])=>({id,colliders:a.colliderDescriptors?.length??0,sockets:Object.keys(a.sockets??{}).length}));},get cells(){return cells.slice();}};
}

 // One generation graph for the current approved district. Each factory still
 // owns its existing scene and collision descriptors. No new world instances.
 export const DISTRICT_GENERATORS=Object.freeze([
 ['A01','terrain',840100,[]],['A03','road-material',840103,['A01']],['A04','junction',840104,['A01','A03']],['A05','sidewalk',840105,['A01']],['A06','drainage',840106,['A01','A03']],['A07','access',840107,['A01']],['A08','parking',840108,['A01']],['A09','building',840109,[]],['T001','outer-terrain',840250,['A01']],['A10','building',840110,['A01']],['A11','building',840111,['A01']],['A12','park',840112,['A01']],['A15','retail-fitout',840115,['A10']],['A16','retail-fitout',840116,['A10']],['A20','street-fixtures',840120,['A01','A04','A12']],['A25','vegetation',840125,['A01','A12']]
 ].map(([id,kind,seed,deps])=>Object.freeze({id,kind,seed,deps:Object.freeze(deps)})));
 export function createDistrictGeneration(defs=DISTRICT_GENERATORS){
  const definitions=new Map(defs.map(d=>[d.id,d])),built=new Map();if(definitions.size!==defs.length)throw Error('Duplicate district definition');
  function generate(id,factory){const d=definitions.get(id);if(!d||built.has(id)||typeof factory!=='function'||d.deps.some(k=>!built.has(k)))throw Error('Invalid district generation dependency '+id);
   const asset=factory(d.seed,Object.fromEntries(d.deps.map(k=>[k,built.get(k)])));if(!asset?.group?.isObject3D)throw Error('Missing generated asset '+id);built.set(id,asset);return asset;
  }
  function manifest(){return defs.map(d=>({id:d.id,kind:d.kind,seed:d.seed,deps:[...d.deps],generated:built.has(d.id),assetId:built.get(d.id)?.group.name??null}));}
  function chunks(boundsFor,routes=[],{cellSize=64,regionCells=4}={}){
   if(!Number.isFinite(cellSize)||cellSize<=0||!Number.isInteger(regionCells)||regionCells<1)throw Error('Invalid district spatial size');
   const cells=new Map(),owners=[];const ensure=(x,n)=>{const id=x+':'+n;if(!cells.has(id))cells.set(id,{id,bounds:[cellSize*x,cellSize*n,cellSize*(x+1),cellSize*(n+1)],assets:[],roads:[]});return cells.get(id);};
   for(const d of defs){const asset=built.get(d.id);if(!asset)continue;const b=boundsFor(d,asset);if(!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite)||b[2]<b[0]||b[3]<b[1]||Math.max(b[2]-b[0],b[3]-b[1])>1000)continue;
    const cellIds=[];for(let n=Math.floor(b[1]/cellSize);n<=Math.floor(b[3]/cellSize);n++)for(let x=Math.floor(b[0]/cellSize);x<=Math.floor(b[2]/cellSize);x++){const c=ensure(x,n);c.assets.push(d.id);cellIds.push(c.id);}owners.push({id:d.id,kind:d.kind,seed:d.seed,bounds:b.slice(),cells:cellIds,deps:[...d.deps],assetReferences:[asset.group.name||d.id],collisionOwners:(asset.colliderDescriptors??[]).map(x=>x.id).filter(x=>typeof x==='string'),persistentAuthority:'existing district/survival save',lifecycle:'fixed-owner'});
   }
   // Authored road route samples remain in the existing A03 graph; these are
   // spatial references, never a second road surface or collider.
   routes.forEach((route,i)=>{const visited=new Set();for(const p of route){if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('Invalid road route');const cell=ensure(Math.floor(p[0]/cellSize),Math.floor(p[1]/cellSize));if(!visited.has(cell.id)){cell.roads.push('A03:route:'+i);visited.add(cell.id);}}});
   return {version:2,cellSize,scope:'current authored district',owners,cells:[...cells.values()].sort((a,b)=>a.id.localeCompare(b.id)),hierarchy:createChunkIndex(owners,{cellSize,regionCells}).manifest()};
  }
  return {generate,manifest,chunks};
 }


// Spatial metadata is independent of the stable 64m save-delta partition.
// Only the registered adapter owns its presentation payload and activation.
export const CHUNK_STATES=Object.freeze(['UNLOADED','REQUESTED','PREPARING','READY','ACTIVE','SUSPENDED','EVICTING','FAILED']);
const boundsOK=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]<=b[2]&&b[1]<=b[3];
export function createChunkIndex(records,{cellSize=25,regionCells=4}={}){
 if(!Number.isFinite(cellSize)||cellSize<=0||!Number.isInteger(regionCells)||regionCells<1)throw Error('Invalid spatial index policy');
 const cells=new Map(),regions=new Map(),ids=new Set(),key=(x,z)=>x+':'+z;
 function visit(b,fn){for(let z=Math.floor(b[1]/cellSize);z<=Math.floor(b[3]/cellSize);z++)for(let x=Math.floor(b[0]/cellSize);x<=Math.floor(b[2]/cellSize);x++)fn(x,z);}
 for(const r of records){if(!r.id||ids.has(r.id)||!boundsOK(r.bounds))throw Error('Invalid/duplicate chunk '+r.id);ids.add(r.id);
  visit(r.bounds,(x,z)=>{const k=key(x,z),region=key(Math.floor(x/regionCells),Math.floor(z/regionCells));if(!cells.has(k))cells.set(k,new Set());cells.get(k).add(r);if(!regions.has(region))regions.set(region,new Set());regions.get(region).add(k);});}
 function query(b){if(!boundsOK(b))throw Error('Invalid query bounds');const found=new Set();visit(b,(x,z)=>{for(const r of cells.get(key(x,z))??[])if(r.bounds[0]<=b[2]&&r.bounds[2]>=b[0]&&r.bounds[1]<=b[3]&&r.bounds[3]>=b[1])found.add(r);});return [...found];}
 return {query,manifest:()=>({cellSize,regionSize:cellSize*regionCells,regions:[...regions].map(([id,rows])=>({id,cells:[...rows].sort()})),cells:[...cells].map(([id,rows])=>({id,owners:[...rows].map(r=>r.id).sort()}))})};
}
export const DEFAULT_STREAM_POLICY=Object.freeze({visual:70,collision:32,interactive:45,ai:55,simulation:155,prefetch:110,evict:155,predictSeconds:2.5,maxPrediction:100});
const rectDistance=(b,x,z)=>Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-z,0,z-b[3]));
function segmentDistance(b,x,z,px,pz){
 // Conservative swept AABB: can over-prefetch on diagonals, never omit a
 // chunk intersecting the trajectory corridor.
 return Math.hypot(Math.max(b[0]-Math.max(x,px),0,Math.min(x,px)-b[2]),Math.max(b[1]-Math.max(z,pz),0,Math.min(z,pz)-b[3]));
}
export function chunkDemand(record,{position,velocity=[0,0],direction=[0,0],visible=false,enabled=true,retained=false},policy=DEFAULT_STREAM_POLICY){
 const [x,z]=position,[vx,vz]=velocity,speed=Math.hypot(vx,vz),look=Math.min(policy.maxPrediction,speed*policy.predictSeconds),px=x+(speed?vx/speed*look:0),pz=z+(speed?vz/speed*look:0);
 const b=record.bounds,d=rectDistance(b,x,z),sweep=segmentDistance(b,x,z,px,pz),cx=(b[0]+b[2])/2-x,cz=(b[1]+b[3])/2-z,dist=Math.hypot(cx,cz),facing=dist?(cx*direction[0]+cz*direction[1])/dist:0;
 const required=!enabled||visible||d<=policy.visual||sweep<=policy.collision;
 const wanted=required||sweep<=policy.prefetch||retained&&d<=policy.evict;
 return {id:record.id,required,wanted,priority:(required?100000:0)+(visible?10000:0)+Math.max(0,500-sweep)+Math.max(0,facing)*50,distance:d,collision:d<=policy.collision||sweep<=policy.collision,interactive:d<=policy.interactive,ai:d<=policy.ai,simulation:d<=policy.simulation};
}
// Ref-counts exact resource identities. Borrowed resources are never disposed
// by a chunk; their original authoritative owner controls their lifetime.
export function createResourceLeases(){
 const rows=new Map(),owners=new Map();let cpu=0,gpu=0;
 function acquire(owner,entries){if(owners.has(owner))throw Error('Duplicate lease '+owner);const unique=new Map();for(const e of entries){if(!e.resource||!Number.isFinite(e.cpuBytes)||e.cpuBytes<0||!Number.isFinite(e.gpuBytes)||e.gpuBytes<0)throw Error('Invalid resource lease');const old=unique.get(e.resource)??rows.get(e.resource);if(old&&(old.cpuBytes!==e.cpuBytes||old.gpuBytes!==e.gpuBytes||old.borrowed!==!!e.borrowed))throw Error('Resource ownership mismatch');unique.set(e.resource,{...e,borrowed:!!e.borrowed});}
  owners.set(owner,[...unique.keys()]);for(const [resource,e] of unique){let r=rows.get(resource);if(!r){r={...e,refs:0};rows.set(resource,r);cpu+=r.cpuBytes;gpu+=r.gpuBytes;}r.refs++;}}
 function release(owner){const resources=owners.get(owner);if(!resources)return false;owners.delete(owner);for(const resource of resources){const r=rows.get(resource);if(--r.refs===0){rows.delete(resource);cpu-=r.cpuBytes;gpu-=r.gpuBytes;if(!r.borrowed)r.dispose?.(resource);}}return true;}
 return {acquire,release,stats:()=>({owners:owners.size,resources:rows.size,cpuBytes:cpu,gpuBytes:gpu})};
}
// Lifecycle coordinator. Required data uses a synchronous, validated fallback;
// speculative jobs are bounded and may be cancelled without resurrecting a
// chunk. Active safety dependencies take precedence over residency budgets.
export function createChunkCoordinator(defs,{prepare,build,validate=()=>{},mount,release,setActive=()=>{},discard=()=>{},request=()=>{},maxPending=2,maxEvictions=2,cpuBudget=64*1024*1024,gpuBudget=64*1024*1024,retryMs=2000,now=()=>performance.now()}={}){
 if(![maxPending,maxEvictions].every(v=>Number.isInteger(v)&&v>=1)||![cpuBudget,gpuBudget,retryMs].every(v=>Number.isFinite(v)&&v>=0)||typeof build!=='function'||typeof mount!=='function'||typeof release!=='function')throw Error('Invalid chunk coordinator policy');
 const records=new Map(),jobs=new Set(),stats={transitions:0,requests:0,workerCompleted:0,syncRestores:0,failures:0,cancelled:0,discarded:0,evicted:0,peakPending:0,peakCPUBytes:0,peakGPUBytes:0,overCPUBytes:0,overGPUBytes:0};
 let closed=false,cpu=0,gpu=0;
 for(const d of defs){if(!d.id||records.has(d.id)||!boundsOK(d.bounds))throw Error('Invalid chunk '+d.id);records.set(d.id,{def:{...d,bounds:[...d.bounds],deps:[...(d.deps??[])]},state:'UNLOADED',handle:null,token:null,lastWanted:0,failedAt:-Infinity,wanted:false,required:false,priority:0,cpu:0,gpu:0,error:null});}
 const order=[],visiting=new Set(),visited=new Set();
 function visit(r){if(visited.has(r))return;if(visiting.has(r))throw Error('Chunk dependency cycle');visiting.add(r);for(const id of r.def.deps){const dep=records.get(id);if(!dep)throw Error('Unknown chunk dependency '+id);visit(dep);}visiting.delete(r);visited.add(r);order.push(r);}
 for(const r of records.values())visit(r);
 const state=(r,s)=>{if(r.state!==s){r.state=s;stats.transitions++;}};
 function cancel(r){if(!r.token)return;const token=r.token;r.token=null;token.controller.abort();stats.cancelled++;if(!r.handle)state(r,'UNLOADED');}
 function failure(r,e){r.error=String(e?.message??e);r.failedAt=now();stats.failures++;state(r,'FAILED');}
 function install(r,payload,worker){validate(r.def,payload);const h=mount(r.def,payload);if(!h||!Number.isFinite(h.cpuBytes)||h.cpuBytes<0||!Number.isFinite(h.gpuBytes)||h.gpuBytes<0)throw Error('Invalid mounted chunk');r.handle=h;r.cpu=h.cpuBytes;r.gpu=h.gpuBytes;cpu+=r.cpu;gpu+=r.gpu;stats.peakCPUBytes=Math.max(stats.peakCPUBytes,cpu);stats.peakGPUBytes=Math.max(stats.peakGPUBytes,gpu);r.error=null;state(r,'READY');setActive(r.def,h,r.required);if(r.required)state(r,'ACTIVE');stats[worker?'workerCompleted':'syncRestores']++;}
 function evict(r){cancel(r);if(!r.handle){state(r,'UNLOADED');return;}state(r,'EVICTING');release(r.def,r.handle);cpu-=r.cpu;gpu-=r.gpu;r.handle=null;r.cpu=r.gpu=0;stats.evicted++;state(r,'UNLOADED');}
 function ensure(r){if(r.handle){if(r.state!=='ACTIVE'){setActive(r.def,r.handle,true);state(r,'ACTIVE');}return;}
  cancel(r);state(r,'REQUESTED');stats.requests++;state(r,'PREPARING');let payload;try{payload=build(r.def);install(r,payload,false);}catch(e){if(payload&&!r.handle)discard(payload);failure(r,e);throw e;}}
 function queue(r){if(typeof prepare!=='function'||r.token||r.handle||jobs.size>=maxPending||r.state==='FAILED'&&now()-r.failedAt<retryMs)return;
  if(r.def.deps.some(id=>!records.get(id).handle))return;const token={controller:new AbortController()};r.token=token;jobs.add(token);stats.requests++;stats.peakPending=Math.max(stats.peakPending,jobs.size);state(r,'REQUESTED');
  Promise.resolve().then(()=>{if(token.controller.signal.aborted)return null;state(r,'PREPARING');return prepare(r.def,token.controller.signal);}).then(payload=>{if(payload==null){if(!token.controller.signal.aborted)throw Error('Empty prepared chunk');return;}if(closed||r.token!==token||!r.wanted||r.handle){discard(payload);stats.discarded++;return;}try{install(r,payload,true);request();}catch(e){if(!r.handle)discard(payload);throw e;}}).catch(e=>{if(!closed&&r.token===token)failure(r,e);}).finally(()=>{jobs.delete(token);if(r.token===token)r.token=null;});
 }
 function update(demands){if(closed)return;const map=new Map(demands.map(d=>[d.id,d]));
  for(const r of records.values()){const d=map.get(r.def.id);r.required=!!d?.required;r.wanted=r.required||!!d?.wanted;r.priority=d?.priority??0;}
  for(const r of [...order].reverse())if(r.wanted)for(const id of r.def.deps){const d=records.get(id);d.wanted=true;d.required||=r.required;d.priority=Math.max(d.priority,r.priority);}
  for(const r of order){if(r.wanted)r.lastWanted=now();else if(r.token)cancel(r);if(r.required)ensure(r);else if(r.handle&&r.state==='ACTIVE'){setActive(r.def,r.handle,false);state(r,'SUSPENDED');}}
  // Reverse dependency order prevents evicting a parent's resources while a
  // resident child still uses them. Never evict required or in-use data.
  const consumers=new Map();for(const r of records.values())if(r.handle||r.token)for(const id of r.def.deps)consumers.set(id,(consumers.get(id)??0)+1);
  let count=0;const candidates=order.filter(r=>r.handle&&!r.required&&!consumers.has(r.def.id)).sort((a,b)=>Number(a.wanted)-Number(b.wanted)||a.priority-b.priority||a.lastWanted-b.lastWanted||a.def.id.localeCompare(b.def.id));
  for(const r of candidates){if(count>=maxEvictions)break;if(r.wanted&&cpu<=cpuBudget&&gpu<=gpuBudget)continue;evict(r);count++;}
  // Avoid queueing more speculative work when the active set exceeds budget.
  if(cpu<cpuBudget&&gpu<gpuBudget)for(const r of order.filter(r=>r.wanted&&!r.required&&!r.handle).sort((a,b)=>b.priority-a.priority||a.def.id.localeCompare(b.def.id)))queue(r);
  stats.overCPUBytes=Math.max(0,cpu-cpuBudget);stats.overGPUBytes=Math.max(0,gpu-gpuBudget);
 }
 return {update,retained:id=>!!records.get(id)?.handle,manifest:()=>order.map(r=>({...r.def,state:r.state,required:r.required,wanted:r.wanted,error:r.error,cpuBytes:r.cpu,gpuBytes:r.gpu})),stats:()=>({...stats,pending:jobs.size,resident:order.filter(r=>r.handle).length,cpuBytes:cpu,gpuBytes:gpu,states:Object.fromEntries(CHUNK_STATES.map(s=>[s,order.filter(r=>r.state===s).length]))}),dispose(){if(closed)return;closed=true;for(const r of [...order].reverse())evict(r);}};
}

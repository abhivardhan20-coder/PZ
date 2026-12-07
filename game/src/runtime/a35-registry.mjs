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
  function chunks(boundsFor,routes=[]){
   const cells=new Map(),owners=[];const ensure=(x,n)=>{const id=x+':'+n;if(!cells.has(id))cells.set(id,{id,bounds:[64*x,64*n,64*(x+1),64*(n+1)],assets:[],roads:[]});return cells.get(id);};
   for(const d of defs){const asset=built.get(d.id);if(!asset)continue;const b=boundsFor(d,asset);if(!Array.isArray(b)||b.length!==4||!b.every(Number.isFinite)||b[2]<b[0]||b[3]<b[1]||Math.max(b[2]-b[0],b[3]-b[1])>1000)continue;
    const cellIds=[];for(let n=Math.floor(b[1]/64);n<=Math.floor(b[3]/64);n++)for(let x=Math.floor(b[0]/64);x<=Math.floor(b[2]/64);x++){const c=ensure(x,n);c.assets.push(d.id);cellIds.push(c.id);}owners.push({id:d.id,kind:d.kind,seed:d.seed,bounds:b.slice(),cells:cellIds});
   }
   // Authored road route samples remain in the existing A03 graph; these are
   // spatial references, never a second road surface or collider.
   routes.forEach((route,i)=>{const visited=new Set();for(const p of route){if(!Array.isArray(p)||p.length!==2||!p.every(Number.isFinite))throw Error('Invalid road route');const cell=ensure(Math.floor(p[0]/64),Math.floor(p[1]/64));if(!visited.has(cell.id)){cell.roads.push('A03:route:'+i);visited.add(cell.id);}}});
   return {version:1,cellSize:64,scope:'current authored district',owners,cells:[...cells.values()].sort((a,b)=>a.id.localeCompare(b.id))};
  }
  return {generate,manifest,chunks};
 }

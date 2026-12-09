// Hillview Alpha blueprint reservations. Do not activate until live gameplay migration is accepted.
function createBlueprintAPI(){
  const freezeRows=rows=>Object.freeze(rows.map(row=>Object.freeze({...row,bounds:Object.freeze([...row.bounds])})));
  // Logical X east, Z south, origin NW. These are plot reservations, not building dimensions.
  const districts=freezeRows([
    {id:'A',kind:'residential',bounds:[16,16,46,45]},
    {id:'B',kind:'apartments',bounds:[52,16,75,33]},
    {id:'C',kind:'clinic',bounds:[53,35,74,45]},
    {id:'D',kind:'supermarket',bounds:[16,51,46,72]},
    {id:'E',kind:'workshop',bounds:[52,51,65,72]},
    {id:'F',kind:'utilities',bounds:[67,53,75,71]},
    {id:'G',kind:'rural',bounds:[18,80,43,94]},
    {id:'H',kind:'woodland',bounds:[0,0,11,100]},
    {id:'I',kind:'estuary',bounds:[88,0,99,100]}
  ]);
  const plots=freezeRows([
    {id:'A01',district:'A',kind:'house',bounds:[17,20,25,29],role:'player-start',entrance:'south'},
    {id:'A02',district:'A',kind:'house',bounds:[28,20,36,29],entrance:'south'},
    {id:'A03',district:'A',kind:'house',bounds:[39,20,46,29],entrance:'south'},
    {id:'A04',district:'A',kind:'house',bounds:[17,37,25,44],entrance:'north'},
    {id:'A05',district:'A',kind:'house',bounds:[28,37,36,44],entrance:'north'},
    {id:'A06',district:'A',kind:'house',bounds:[39,37,46,44],entrance:'north'},
    {id:'B01',district:'B',kind:'apartment',bounds:[53,17,62,31],entrance:'south'},
    {id:'B02',district:'B',kind:'apartment',bounds:[66,17,75,31],entrance:'south'},
    {id:'C01',district:'C',kind:'clinic',bounds:[54,36,73,44],entrance:'south'},
    {id:'D01',district:'D',kind:'supermarket',bounds:[19,53,42,70],entrance:'south'},
    {id:'E01',district:'E',kind:'workshop',bounds:[53,53,64,71],entrance:'south'},
    {id:'F01',district:'F',kind:'utilities',bounds:[68,54,74,70],entrance:'west'},
    {id:'G01',district:'G',kind:'chicken-habitat',bounds:[31,82,42,93],entrance:'north'},
    {id:'G01-HOUSE',district:'G',kind:'farmhouse',bounds:[19,82,29,93],entrance:'north'}
  ]);
  const roads=freezeRows([
    {id:'main-ns',bounds:[48,0,51,100]},
    {id:'main-ew',bounds:[11,47,88,50]},
    {id:'loop-west',bounds:[12,12,15,76]},
    {id:'loop-east',bounds:[76,12,79,76]},
    {id:'loop-north',bounds:[12,12,79,15]},
    {id:'loop-south',bounds:[12,73,79,76]},
    {id:'residential-access',bounds:[15,32,48,35]},
    {id:'rural-access',bounds:[15,76,18,94]}
  ]);
  const streetSection=Object.freeze({laneM:3.25,carriagewayM:6.5,vergeM:1,sidewalkM:2});
  const byId=new Map(plots.map(p=>[p.id,p]));
  const dimensions=b=>[b[2]-b[0],b[3]-b[1]];
  const overlaps=(a,b)=>a[0]<b[2]&&a[2]>b[0]&&a[1]<b[3]&&a[3]>b[1];
  const contains=(a,b)=>a[0]<=b[0]&&a[1]<=b[1]&&a[2]>=b[2]&&a[3]>=b[3];
  const validBounds=b=>Array.isArray(b)&&b.length===4&&b.every(Number.isFinite)&&b[0]>=0&&b[1]>=0&&b[2]<=100&&b[3]<=100&&b[2]>b[0]&&b[3]>b[1];
  const inside=(b,x,z)=>x>=b[0]&&x<b[2]&&z>=b[1]&&z<b[3];
  function validateBlueprint(){
    const errors=[], ids=new Set(), districtsById=new Map(districts.map(d=>[d.id,d]));
    for(const row of [...districts,...plots,...roads]){
      if(ids.has(row.id))errors.push('Duplicate ID: '+row.id);
      ids.add(row.id);
      if(!validBounds(row.bounds))errors.push('Invalid bounds: '+row.id);
    }
    for(const p of plots){
      const d=districtsById.get(p.district);
      if(!d||!contains(d.bounds,p.bounds))errors.push('Outside district: '+p.id);
      for(const r of roads)if(overlaps(p.bounds,r.bounds))errors.push('Road overlap: '+p.id+'/'+r.id);
      if(!['north','south','east','west'].includes(p.entrance))errors.push('Missing entrance direction: '+p.id);
    }
    for(let i=0;i<plots.length;i++)for(let j=i+1;j<plots.length;j++)if(overlaps(plots[i].bounds,plots[j].bounds))errors.push('Plot overlap: '+plots[i].id+'/'+plots[j].id);
    if(plots.filter(p=>p.role==='player-start').length!==1)errors.push('Exactly one player-start reservation required');
    // Every road must be connected to the main route, allowing edge contact.
    const adjacent=(a,b)=>a[0]<=b[2]&&a[2]>=b[0]&&a[1]<=b[3]&&a[3]>=b[1];
    const connected=new Set([roads[0].id]);
    let changed=true;
    while(changed){changed=false;for(const r of roads)if(!connected.has(r.id)&&roads.some(q=>connected.has(q.id)&&adjacent(r.bounds,q.bounds))){connected.add(r.id);changed=true;}}
    for(const r of roads)if(!connected.has(r.id))errors.push('Disconnected road: '+r.id);
    return {ok:errors.length===0,errors,plots:plots.length,districts:districts.length,roads:roads.length};
  }
  function scaleCheck(scale){if(!Number.isFinite(scale)||scale<=0)throw new RangeError('Explicit positive metres per logical unit required');return scale;}
  function logicalToWorld(x,z,y,scale){
    scaleCheck(scale);
    if(![x,z,y].every(Number.isFinite))throw new TypeError('Non-finite coordinate');
    return [x*scale,y,(z-100)*scale];
  }
  function worldToLogical(x,y,z,scale){
    scaleCheck(scale);
    if(![x,y,z].every(Number.isFinite))throw new TypeError('Non-finite coordinate');
    return [x/scale,z/scale+100,y];
  }
  function plotFit(id,size,scale,clearance=0){
    const p=byId.get(id);
    if(!p)throw new Error('Unknown plot: '+id);
    scaleCheck(scale);
    if(!Array.isArray(size)||size.length!==2||!size.every(v=>Number.isFinite(v)&&v>0)||!Number.isFinite(clearance)||clearance<0)throw new RangeError('Invalid physical footprint');
    const [w,d]=dimensions(p.bounds), [a,b]=size;
    const direct=Math.max((a+2*clearance)/w,(b+2*clearance)/d);
    const rotated=Math.max((b+2*clearance)/w,(a+2*clearance)/d);
    return {id,physicalPlotM:[w*scale,d*scale],assetM:[a,b],fits:Math.min(direct,rotated)<=scale+1e-9,minimumScale:Math.min(direct,rotated),quarterTurns:rotated<direct?1:0};
  }
  function makePlacementFrame(id,{scale,groundAt,quarterTurns=0,clearance=0,size}){
    const p=byId.get(id);
    if(!p)throw new Error('Unknown plot: '+id);
    scaleCheck(scale);
    if(!Number.isInteger(quarterTurns)||quarterTurns<0||quarterTurns>3||typeof groundAt!=='function')throw new TypeError('Invalid placement frame');
    // Unscaled local metres are mandatory. Never shrink an existing asset to fit.
    plotFit(id,size,scale,clearance);
    const [w,d]=dimensions(p.bounds).map(v=>v*scale);
    const [sw,sd]=quarterTurns%2?[size[1],size[0]]:size;
    if(sw+2*clearance>w+1e-9||sd+2*clearance>d+1e-9)throw new RangeError('Asset does not fit plot without scaling: '+id);
    const [x,,z]=logicalToWorld((p.bounds[0]+p.bounds[2])/2,(p.bounds[1]+p.bounds[3])/2,0,scale);
    const y=groundAt(x,-z);
    if(!Number.isFinite(y))throw new RangeError('Non-finite ground');
    const c=[1,0,-1,0][quarterTurns],s=[0,1,0,-1][quarterTurns];
    const direction=([a,b,d])=>[c*a+s*d,b,-s*a+c*d];
    const toWorld=local=>{const [a,b,d]=direction(local);return [x+a,y+b,z+d];};
    const toLocal=([a,b,d])=>[c*(a-x)-s*(d-z),b-y,s*(a-x)+c*(d-z)];
    const worldAabb=(min,max)=>{
      if(![...min,...max].every(Number.isFinite)||min.length!==3||max.length!==3||min.some((v,i)=>v>max[i]))throw new RangeError('Invalid collider bounds');
      const corners=[];
      for(const a of [min[0],max[0]])for(const b of [min[1],max[1]])for(const d of [min[2],max[2]])corners.push(toWorld([a,b,d]));
      return {min:[0,1,2].map(i=>Math.min(...corners.map(v=>v[i]))),max:[0,1,2].map(i=>Math.max(...corners.map(v=>v[i])))};
    };
    return Object.freeze({id:'HVA:'+id,origin:Object.freeze([x,y,z]),yaw:quarterTurns*Math.PI/2,toWorld,toLocal,direction,worldAabb,namespace:localId=>'HVA:'+id+':'+String(localId)});
  }
  function createChunkIndex(cellSize=10){
    if(!Number.isInteger(cellSize)||cellSize<1||100%cellSize!==0)throw new RangeError('Chunk size must divide 100');
    const count=100/cellSize, cells=new Map(), owner=new Map();
    function key(x,z){return x+':'+z;}
    function ensure(x,z){const id=key(x,z);if(!cells.has(id))cells.set(id,{id,plots:[],roads:[],districts:[],owners:[]});return cells.get(id);}
    for(const [kind,rows] of [['plots',plots],['roads',roads],['districts',districts]]){
      for(const row of rows){
        const [a,b,c,d]=row.bounds;
        for(let j=Math.floor(b/cellSize);j<Math.ceil(d/cellSize);j++)for(let i=Math.floor(a/cellSize);i<Math.ceil(c/cellSize);i++)ensure(i,j)[kind].push(row.id);
        if(kind==='plots'){
          const i=Math.floor((a+c)/2/cellSize),j=Math.floor((b+d)/2/cellSize);
          owner.set(row.id,key(i,j));ensure(i,j).owners.push(row.id);
        }
      }
    }
    for(const cell of cells.values()){for(const k of ['plots','roads','districts','owners'])Object.freeze(cell[k]);Object.freeze(cell);}
    const at=(x,z)=>Number.isFinite(x)&&Number.isFinite(z)&&x>=0&&z>=0&&x<100&&z<100?cells.get(key(Math.floor(x/cellSize),Math.floor(z/cellSize)))??null:null;
    return Object.freeze({cellSize,count,at,ownerOf:id=>owner.get(id)??null,queryPlots(x,z){return (at(x,z)?.plots??[]).filter(id=>inside(byId.get(id).bounds,x,z));},cells:()=>[...cells.values()].sort((a,b)=>a.id.localeCompare(b.id))});
  }
  function auditExistingAssets(THREE,entries,scale){
    scaleCheck(scale);
    const rows=[];
    for(const {plotId,sourceId,group} of entries){
      if(!group?.isObject3D)throw new TypeError('Expected a native Three.js asset group');
      group.updateWorldMatrix(true,true);
      const box=new THREE.Box3().setFromObject(group),size=box.getSize(new THREE.Vector3());
      if(box.isEmpty()||!Number.isFinite(size.x)||!Number.isFinite(size.z)||size.x<=0||size.z<=0){
        rows.push({plotId,sourceId,fits:false,reason:'Invalid source bounds'});continue;
      }
      rows.push({...plotFit(plotId,[size.x,size.z],scale),sourceId,existingWorldBounds:[box.min.x,box.min.y,box.min.z,box.max.x,box.max.y,box.max.z]});
    }
    return {scope:'read-only source footprint audit; not gameplay acceptance',scale,carriagewayScale:streetSection.carriagewayM/3,rows};
  }
  return {districts,plots,roads,streetSection,validateBlueprint,logicalToWorld,worldToLogical,plotFit,makePlacementFrame,createChunkIndex,auditExistingAssets};
}
export const {districts,plots,roads,streetSection,validateBlueprint,logicalToWorld,worldToLogical,plotFit,makePlacementFrame,createChunkIndex,auditExistingAssets}=createBlueprintAPI();

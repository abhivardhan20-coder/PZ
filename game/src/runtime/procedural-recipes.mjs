// Versioned, renderer-independent geometry recipes. Authoritative descriptors
// are emitted through the existing shell builder; no parallel world or collider store.
export const GENERATOR_VERSION=1;
export function streamSeed(seed,...scope){if(!Number.isSafeInteger(seed))throw Error('Invalid world seed');let h=2166136261;for(const ch of JSON.stringify([seed,...scope])){h=Math.imul(h^ch.charCodeAt(0),16777619);}return h>>>0;}
export function seededStream(seed,...scope){let n=streamSeed(seed,...scope);return ()=>{n=(n+0x6d2b79f5)|0;let x=Math.imul(n^(n>>>15),n|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296;};}
export function tableRecipe({width:w,depth:d,height:h=.745,top='interiorOak',frame='darkOak',feet='satinNickel'}){
 if(![w,d,h].every(Number.isFinite)||w<.30||d<.30||h<.18||w>8||d>5||h>2)throw Error('Invalid table dimensions');
 if(![top,frame,feet].every(x=>typeof x==='string'&&x.length>0))throw Error('Invalid material key');
 const parts=[{id:'top',material:top,x:0,z:0,w,h:.052,d,y:h-.026,solid:true}];
 for(const u of [-1,1])for(const v of [-1,1]){
  const x=u*(w*.5-.108),z=v*(d*.5-.103),key=(u<0?'left':'right')+'-'+(v<0?'front':'rear');
  parts.push({id:'leg-'+key,material:frame,x,z,w:.048,h:h-.052,d:.046,y:(h-.052)/2,solid:false},{id:'foot-'+key,material:feet,x,z,w:.050,h:.012,d:.049,y:.006,solid:false});
 }
 parts.push({id:'apron-front',material:frame,x:0,z:-.5*d+.055,w:w-.16,h:.076,d:.051,y:h-.082,solid:false});
 return {version:GENERATOR_VERSION,parts,sockets:{surface:[0,h,0],approach:[0,0,d/2+.65]},bounds:{min:[-w/2,0,-d/2],max:[w/2,h,d/2]}};
}
export function emitTable(recipe,x,z,solid,visual){
 if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Invalid placement');
 for(const p of recipe.parts)(p.solid?solid:visual)(p.material,x+p.x,p.id==='apron-front'?z-.5*recipe.bounds.max[2]*2+.055:z+p.z,p.w,p.h,p.d,p.y);
}

// Emit the authored cabinet grammar in the original order. The caller owns
// collider, rotation, replacement slots and persistent identity. A continuous
// carcass collision remains intact even when render parts are replaced.
export function emitCabinet({x,z,width:w,depth:d,height:h,open=false},B){
 if(![x,z,w,d,h].every(Number.isFinite)||w<.22||d<.12||h<.25||w>8||d>3||h>4||typeof open!=='boolean')throw Error('Invalid cabinet definition');
 B('darkOak',x,.055,z,w-.08,.11,d-.06);
 for(const u of [-1,1])B('interiorOak',x+u*(w/2-.024),h/2,z,.048,h,d);
 B('darkOak',x,h/2,z-d/2+.025,w-.096,h,.05);
 B('interiorOak',x,h-.022,z,w,.044,d);
 if(open){for(let j=0;j<4;j++){const Y=.13+j*(h-.23)/4;B('interiorOak',x,Y,z,w-.096,.033,d-.06);for(let a=0;a<Math.floor(w/.13);a++){const hh=.13+(a%5)*.025;if(Y+hh>h-.06)continue;B(['paperEdge','dustyBlue','darkOak','cushion'][a%4],x-w/2+.11+a*.125,Y+.017+hh/2,z+.035,.075+(a%3)*.012,hh,d*.59);}}}
 else{const N=Math.max(2,Math.round(w/.48));for(let j=0;j<N;j++){const X=x-w/2+(j+.5)*w/N;B('interiorOak',X,h*.52,z+d/2-.018,w/N-.025,h-.16,.036);B('metal',X,h*.72,z+d/2+.014,.105,.022,.027);}}
}

// A10 upholstered seating grammar, version 1. The caller retains collision,
// placement IDs, donor slots and rotation; the descriptor callback owns details.
export function emitUpholsteredSeat({x,z,width:w,depth:d,back=1,fabric:fab='upholstery',seatCount},B){
 if(![x,z,w,d].every(Number.isFinite)||w<.6||w>4||d<.5||d>2||![-1,1].includes(back)||typeof fab!=='string'||!fab||typeof B!=='function')throw Error('Invalid upholstered seat definition');
   B('darkOak',x,.16,z,w-.10,.11,d-.062);
   for(const u of [-1,1])for(const v of [-1,1])B('darkOak',x+u*(w*.5-.145),.057,z+v*(d*.5-.13),.068,.114,.074);
   const basePad=B(fab,x,.278,z,w-.018,.18,d);basePad.radius=.025;
   const n=seatCount??(w<1?1:2);if(!Number.isInteger(n)||n<1||n>4)throw Error('Invalid seat count');const a=(w-.27)/n;
   for(let j=0;j<n;j++){
    const cx=x+(j-(n-1)/2)*a;
    const seatPad=B(fab,cx,.420,z-back*d*.095,a-.014,.141,d*.66);seatPad.radius=.026;
    const pad=B(fab,cx,.658,z+back*d*.35,a-.010,.403,.198);pad.tilt=back*.07;pad.radius=.024;
    B('upholsterySeam',cx,.422,z-back*d*.429,a-.078,.010,.009);
   }
   for(const j of [-1,1]){const arm=B(fab,x+j*(w*.5-.084),.479,z,.165,.235,d);arm.radius=.025;B('upholsterySeam',x+j*(w*.5-.084),.598,z,.10,.007,d*.81);}
   B('cushion',x-w*.24,.586,z+back*d*.175,Math.min(.33,w*.30),.251,.167,.12).radius=.035;
   if(n>1)B('dustyBlue',x+w*.25,.591,z+back*d*.206,.300,.252,.166,-.16).radius=.036;
}

// A10 authored switchback grammar v1. Its descriptor emitter is the shell's
// existing box owner; support queries use the exact same treads and landing records.
// This is a fixed architectural template, not a generic stair compliance solver.
export function emitA10Switchback({layout,boxes,treads,box}){
 if(!layout||!Array.isArray(layout.levels)||layout.levels.length!==4||!layout.levels.every(Number.isFinite)||layout.levels[0]!==0||layout.levels.some((v,i,a)=>i>0&&(v-a[i-1]<2.8||v-a[i-1]>4.2))||!Array.isArray(boxes)||!Array.isArray(treads)||typeof box!=='function')throw Error('Invalid A10 switchback definition');
 const dx=layout.stairCoreOffset??0;if(!Number.isFinite(dx))throw Error('Invalid stair translation');const rawBox=box;box=(mat,x,...rest)=>rawBox(mat,x+dx,...rest);
 const run=.295,stairRailRuns=[],stairLevels=[],stairLandings=[];
 let land=null,top=null;const landingPosts=new Set();
 function bandInYZ(mat,x,y0,z0,y1,z1,w,h){
  const z=z1-z0,y=y1-y0,b={material:mat,x:x+dx,y:(y0+y1)/2,z:(z0+z1)/2,w,h,d:Math.hypot(z,y),yaw:0,tilt:Math.atan2(-y*z,z*z)};
  boxes.push({...b,id:'VIS_A10_PITCHED_'+boxes.length});
 }
 function flatGuard(x0,z0,x1,z1,y){
  const w=Math.abs(x1-x0),d=Math.abs(z1-z0),x=(x0+x1)/2,z=(z0+z1)/2,N=Math.max(1,Math.ceil((w+d)/.13));
  box('stairMetal',x,y+1.03,z,Math.max(w+.048*(w>0),.048),.052,Math.max(d+.048*(d>0),.048));
  const cap=box('handrailOak',x,y+1.061,z,Math.max(w+.050*(w>0),.070),.032,Math.max(d+.050*(d>0),.070));cap.radius=.008;
  for(let j=0;j<=N;j++){const end=j===0||j===N,X=x0+(x1-x0)*j/N,Z=z0+(z1-z0)*j/N,key=[X,y,Z].map(v=>Math.round(v*1000)).join(':');if(landingPosts.has(key))continue;landingPosts.add(key);box('stairMetal',X,y+.51,Z,end?.046:.026,1.02,end?.046:.026);}
  box('metal',x,y+.52,z,Math.max(w,.055),1.04,Math.max(d,.055),0,true,false);
 }
 const addLanding=(x,y,z,w,d,role,storey)=>{
  const q={x,y,z,w,d,thickness:.20,role,storey};
  box('step',x,y-q.thickness/2,z,w,q.thickness,d);
  stairLandings.push(q);return q;
 };
 for(let storey=0;storey<layout.levels.length-1;storey++){
  const base=layout.levels[storey],dest=layout.levels[storey+1],half=(dest-base)/2,r=half/12;
  stairLevels.push({from:base,to:dest,risers:24,riser:r,tread:run,insideWidth:1.45});
  const runs=[{x:10.57,z0:3.16,dir:1,base},{x:8.56,z0:6.70,dir:-1,base:base+half}];
  for(const [i,f] of runs.entries()){
   const w=1.45,yAt=j=>f.base+(j+1)*r,zAt=j=>f.z0+f.dir*run*j;
   for(let j=0;j<12;j++){
    const z=zAt(j+.5),y=yAt(j);treads.push({x:f.x,y,z,w,d:run,storey,flight:i,thickness:.21});
    // Separate finish volumes instead of intersecting nosing and concrete.
    const nose=.072,remaining=run-nose;
    box('step',f.x,y-.105,zAt(j)+f.dir*(nose+remaining*.5),w,.21,remaining);
    box('step',f.x,y-.119,zAt(j)+f.dir*nose*.5,w,.182,nose);
    box('stairNose',f.x,y-.012,zAt(j)+f.dir*nose*.5,w,.028,nose);
   }
   for(const side of [-1,1]){
    const x=f.x+side*(w*.5-.058);
    const z0=zAt(0),z1=zAt(12),y0=f.base+1.03,y1=f.base+half+1.03;
    stairRailRuns.push({x,z0,z1,y0,y1,flight:i,side,storey});
    const railY=z=>y0+(y1-y0)*(z-z0)/(z1-z0);
    bandInYZ('stairMetal',x,y0,z0,y1,z1,.058,.052);
    bandInYZ('handrailOak',x,y0+.031,z0,y1+.031,z1,.072,.032);boxes.at(-1).radius=.009;
    bandInYZ('stairStringer',x,f.base-.10,zAt(0),f.base+half-.15,zAt(12),.115,.23);
    for(let j=0;j<12;j++)for(const t of [.24,.73]){
     const z=zAt(j+t),a=yAt(j),b=railY(z);box('stairMetal',x,(a+b)/2,z,.022,b-a,.026);
    }
    for(const j of [0,4,8,11]){
     const z=zAt(j+.5),a=yAt(j),b=railY(z);box('stairMetal',x,(a+b)/2,z,.046,b-a,.05);
     box('stairMetal',x,a+.009,z,.087,.018,.096);
    }
    for(let j=0;j<12;j++)box('metal',x,yAt(j)+.47,zAt(j+.5),.058,1.02,run,0,true,false);
   }
  }
  const upperOnly=storey===layout.levels.length-2;
  const mid=addLanding(9.56,base+half,7.16,3.49,.92,'half-landing',storey);
  const bridge=upperOnly?
   addLanding(8.40,dest,2.755,1.69,.81,'return-only landing',storey):
   addLanding(9.635,dest,2.755,4.17,.81,'arrival and departure bridge',storey);
  if(storey===0){top=bridge;land=mid;}
  // The common bridge touches the stair nosings at z=3.16 and the slab at
  // z=2.35; guard the gap between the two flights without barring either opening.
  // Match the actual flight rail axes exactly at the switchback.
  flatGuard(7.893,7.595,11.237,7.595,base+half);
  flatGuard(7.893,6.70,7.893,7.595,base+half);
  flatGuard(11.237,6.70,11.237,7.595,base+half);
  // Close the central void from the half landing without crossing either flight.
  flatGuard(9.227,6.70,9.903,6.70,base+half);
  // Compact engraved wayfinding plaques fixed to the known front partition.
  const level=storey+1,location=layout.levels[level]+1.72;
  const digits=[[],[1,2],[0,1,6,4,3],[0,1,6,2,3]];
  const bars=[[0,.061,.060,.012],[.033,.033,.012,.050],[.033,-.033,.012,.050],[0,-.061,.060,.012],[-.033,-.033,.012,.050],[-.033,.033,.012,.050],[0,0,.060,.012]];
  for(const x of [4.24,-8.8]){
   rawBox('darkOak',x,location,.696,.219,.197,.024);
   rawBox('mountBoard',x,location,.711,.184,.163,.008);
   for(const n of digits[level]){const [dx,dy,w,h]=bars[n];rawBox('runnerBinding',x+dx,location+dy,.716,w,h,.004);}
  }
  flatGuard(7.505,2.37,7.505,7.66,dest);flatGuard(11.76,2.37,11.76,7.66,dest);
  flatGuard(7.505,7.66,11.76,7.66,dest);
  if(upperOnly){
   flatGuard(9.29,2.33,11.76,2.33,dest);
   flatGuard(9.29,2.37,9.29,3.16,dest);
  }else{
   flatGuard(7.505,3.16,7.893,3.16,dest);
   flatGuard(9.227,3.16,9.903,3.16,dest);
   flatGuard(11.237,3.16,11.76,3.16,dest);
  }
 }
 for(const v of [...treads,...stairRailRuns,...stairLandings])v.x+=dx;
 return {stairRailRuns,stairLevels,stairLandings,land,top};
}

// Preserve the authored slab elevation/shaft schedule. Caller owns floor collection.
export function emitA10Slabs({layout,footprint:P,floors}){
 if(!layout||!Array.isArray(layout.levels)||layout.levels.length!==4||!layout.levels.every(Number.isFinite)||layout.levels[0]!==0||layout.levels.some((v,i,a)=>i>0&&(v-a[i-1]<2.8||v-a[i-1]>4.2))||!Array.isArray(P)||P.length<3||!P.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))||!Array.isArray(floors))throw Error('Invalid A10 slab definition');
 floors.push({y:-.33,h:.33+(layout.groundSlabTop??-.004),material:'concrete',p:P,holes:[]});
 const dx=layout.stairCoreOffset??0,shaft={x0:7.55+dx,x1:11.72+dx,z0:2.35,z1:7.62};
 for(let i=1;i<4;i++)floors.push({y:layout.levels[i]-.20,h:.20,material:'concrete',p:P,holes:[[[shaft.x0,shaft.z0],[shaft.x1,shaft.z0],[shaft.x1,shaft.z1],[shaft.x0,shaft.z1]]]});
 floors.push({y:13.19,h:.20,material:'concrete',p:P,holes:[]});
 return shaft;
}

// A10 upper-floor structural template. Zones describe authored room programs,
// not sealed visibility cells. Collision and navigation remain authoritative in a10-core.
export const A10_UPPER_PORTALS=Object.freeze([
 ['south-west',-7.45,-6.03,.62,2.24],['south-east',1.37,2.40,.62,2.24],
 ['north-west',-5.975,-4.135,3.18,2.28],['north-east',3.45,6.20,3.18,2.32]
].map(Object.freeze));
export function emitA10UpperPartitions(B,trimPaint){
 if(typeof B!=='function'||!['plaster','softLichen','softClay'].includes(trimPaint))throw Error('Invalid A10 partition definition');
  const south=(x,w)=>{B('plaster',x,1.54,.62,w,3.08,.13,0,true).finishOverride=trimPaint;};
  south(-9.6,4.3);south(-2.33,7.4);south(4.75,4.7);
  B('plaster',-.08,1.54,-3.99,.15,3.08,9.02,0,true);
  B('plaster',-8.8,1.54,3.18,5.65,3.08,.13,0,true);
  B('plaster',-3.6675,1.54,3.18,.935,3.08,.13,0,true);
  B('plaster',2.40,1.54,3.18,2.10,3.08,.13,0,true);
  B('plaster',8.975,1.54,3.18,5.55,3.08,.13,0,true);
}
export function buildA10RoomTopology({layout,roomPolish,firstFloorPlan}){
 if(!layout||!Array.isArray(layout.levels)||layout.levels.length!==4||!layout.levels.every(Number.isFinite)||!Array.isArray(roomPolish)||roomPolish.length!==3)throw Error('Invalid A10 room topology inputs');
 const nodes=[],portals=[];const seen=new Set();
 for(const row of [...roomPolish].sort((a,b)=>a.level-b.level)){
  const level=row.level;if(![1,2,3].includes(level)||seen.has(level)||!Array.isArray(row.zones)||row.zones.length!==5||row.zones.some(v=>typeof v!=='string'||!v))throw Error('Invalid A10 room program');seen.add(level);
  const prefix=layout.id+':L'+level+':',floor=layout.levels[level],hall=prefix+'hall';
  nodes.push({id:hall,level,floor,label:row.zones[0],kind:'circulation',anchor:[6,floor,1.88]});
  for(const [i,[slot,a,b,z,head]] of (level<=2&&firstFloorPlan?firstFloorPlan.portals:A10_UPPER_PORTALS).entries()){
   const id=prefix+slot,x=(a+b)/2,dir=z<1?-1:1;
   nodes.push({id,level,floor,label:row.zones[i+1],kind:'program-zone',anchor:[x,floor,z+dir*.75]});
   portals.push({id:prefix+'portal:'+slot,from:hall,to:id,kind:'cased-opening',level,center:[x,floor+head/2,z],span:[a,b],head,width:b-a,axis:'z',bidirectional:true});
  }
 }
 return {version:1,scope:'upper-floor-program-zones',nodes,portals,visibilityCells:false};
}

// Room program ownership is conservative: only complete upper-floor AABBs
// inside an authored zone qualify. Shared/north split ambiguity stays unassigned.
// This is metadata for later streaming planning, never a visibility proof.
export function classifyA10ProgramBounds(topology,min,max){
 if(!Array.isArray(min)||!Array.isArray(max)||min.length!==3||max.length!==3||!min.every(Number.isFinite)||!max.every(Number.isFinite)||min.some((v,i)=>v>max[i]))throw Error('Invalid program bounds');
 const floor=topology.nodes.find(n=>n.kind==='circulation'&&min[1]>=n.floor&&max[1]<=n.floor+2.99);
 if(!floor)return null;
 if(floor.level<=2)return null; // Changed L1 ownership is deliberately conservative until spatial cells are validated.
 const prefix=floor.id.slice(0,-4);
 // Upper hall and south partition edges; exclude wall/shaft/chamfer and north open plan.
 if(min[0]<-11.7||max[0]>7.35||min[2]<-8.7||max[2]>8.7||max[0]-min[2]>15.6)return null;
 let slot=null;
 if(min[2]>=.82&&max[2]<=2.94)slot='hall';
 else if(max[2]<=.50&&max[0]<=-.18)slot='south-west';
 else if(max[2]<=.50&&min[0]>=.02)slot='south-east';
 return slot?prefix+slot:null;
}
export function assignA10ProgramSlots(topology,slots){
 const seen=new Set();return slots.map(s=>{
  if(!s||typeof s.id!=='string'||seen.has(s.id))throw Error('Invalid or duplicate placement ID');seen.add(s.id);
  const [x,y,z]=s.position??s.center??[],[w,h,d]=s.size??[];
  if(![x,y,z,w,h,d].every(Number.isFinite)||Math.min(w,h,d)<=0)throw Error('Invalid placement bounds');
  // A circumscribed horizontal radius covers every yaw; origin differs for
  // donor bottom anchors and HVR centers, use a conservative vertical union.
  const r=Math.hypot(w,d)/2,bottom=s.position?y:y-h/2,top=s.position?y+h:y+h/2;
  return {id:s.id,programId:classifyA10ProgramBounds(topology,[x-r,bottom,z-r],[x+r,top,z+r])};
 });
}

 // Architectural zones retain the original wall bands. Open rear program zones
 // share a cell, because a semantic name is not evidence for an opaque partition.
 function clipZone(poly,A,B,C){
  const out=[];for(let i=0;i<poly.length;i++){const a=poly[i],b=poly[(i+1)%poly.length],da=A*a[0]+B*a[1]-C,db=A*b[0]+B*b[1]-C;
   if(da<=0)out.push(a);if((da<0&&db>0)||(da>0&&db<0)){const t=da/(da-db);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}
  return out;
 }
 export function buildA10NavigationTopology({layout,roomTopology,doors,treads,stairLandings,shaft,firstFloorPlan,interiorDoors=[]}){
  const nodes=[],links=[],prefix=layout.id+':nav:',id=(level,slot)=>prefix+'L'+level+':'+slot;
  const boundary=(x0,z0,x1,z1)=>[[1,0,x1],[-1,0,-x0],[0,1,z1],[0,-1,-z0],[1,-1,16-.25*Math.SQRT2]].reduce((p,[a,b,c])=>clipZone(p,a,b,c),layout.footprint.map(p=>p.slice()));
  const cell=(level,slot,label,rect,programIds=[],holes=[])=>{const n={id:id(level,slot),level,floor:layout.levels[level],label,kind:'cell',polygon:boundary(...rect),holes,programIds};nodes.push(n);return n.id;};
  const shaftHole=[[shaft.x0,shaft.z0],[shaft.x1,shaft.z0],[shaft.x1,shaft.z1],[shaft.x0,shaft.z1]];
  const exterior=prefix+'exterior';nodes.push({id:exterior,kind:'exterior',level:0,polygon:null});
  cell(0,'pharmacy','Hillview Pharmacy',[1.45,-8.75,11.75,5.175]);cell(0,'bakery','Ridgeway Bakery',[-11.75,-8.75,-3.3,5.175]);
  cell(0,'bakery-rear','Bakery preparation',[-7.425,5.325,-3.3,8.75]);cell(0,'bakery-storage','Bakery storage',[-11.75,5.325,-7.575,8.75]);cell(0,'pharmacy-storage','Pharmacy storage',[6.175,5.325,11.75,8.75]);cell(0,'dispensary','Dispensary',[1.45,5.325,6.025,8.75]);cell(0,'lobby','Stair lobby',[-3.1,-8.75,1.25,8.75]);
  const link=(from,to,kind,extra={})=>links.push({id:from+'>'+to+':'+kind+(extra.portalId?':'+extra.portalId:''),from,to,kind,bidirectional:true,...extra});
  for(const [a,b] of [['bakery','bakery-rear'],['bakery','bakery-storage'],['pharmacy','pharmacy-storage'],['pharmacy','dispensary'],['lobby','pharmacy'],['lobby','bakery']])link(id(0,a),id(0,b),'cased-opening');
  for(const d of doors){const slot=d.id.toLowerCase();if(!['pharmacy','bakery','lobby'].includes(slot))throw Error('Unknown A10 exterior door');link(exterior,id(0,slot),'operable-door',{doorId:d.id,width:d.width,requiresOpen:true});}
  for(let L=1;L<=3;L++){
   const programs=roomTopology.nodes.filter(n=>n.level===L),p=slot=>programs.find(n=>n.id.endsWith(':'+slot))?.id;
   if(L<=2&&firstFloorPlan){
    const hall=cell(L,'hall','Circulation corridor',[-11.75,.685,11.75,3.115],[p('hall')],[shaftHole]);const node=nodes.find(n=>n.id===hall);node.polygon=[[-11.75,.685],[-2.725,.685],[-2.725,-8.75],[-.875,-8.75],[-.875,.685],[11.75,.685],[11.75,3.115],[-11.75,3.115]];
    const cells={'south-west':cell(L,'south-west',programs.find(n=>n.id.endsWith(':south-west')).label,[-11.75,-8.75,-2.875,.555],[p('south-west')]),'south-east':cell(L,'south-east',programs.find(n=>n.id.endsWith(':south-east')).label,[-.725,-8.75,11.75,.555],[p('south-east')]),'north-west':cell(L,'north-west',programs.find(n=>n.id.endsWith(':north-west')).label,[-11.75,3.245,-3.275,8.75],[p('north-west')]),'north-east':cell(L,'north-east',programs.find(n=>n.id.endsWith(':north-east')).label,[1.425,3.245,11.75,8.75],[p('north-east')])};
    for(const portal of roomTopology.portals.filter(n=>n.level===L)){const slot=portal.to.split(':').at(-1),door=interiorDoors.find(d=>d.slot===slot&&d.level===L);link(hall,cells[slot],door?'operable-door':'cased-opening',{portalId:portal.id,doorId:door?.id,width:portal.width,requiresOpen:!!door});}continue;
   }
   const hall=cell(L,'hall','Circulation corridor',[-11.75,.685,11.75,3.115],[p('hall')],[shaftHole]);
   const sw=cell(L,'south-west',programs[1].label,[-11.75,-8.75,-.155,.555],[p('south-west')]);
   const se=cell(L,'south-east',programs[2].label,[-.005,-8.75,11.75,.555],[p('south-east')]);
   const nw=cell(L,'north-west',programs[3].label,[-11.75,3.245,-3.275,8.75],[p('north-west')]),ne=cell(L,'north-east',programs[4].label,[1.425,3.245,11.75,8.75],[p('north-east')]);
   for(const portal of roomTopology.portals.filter(n=>n.level===L)){const slot=portal.to.split(':').at(-1),target=slot==='south-west'?sw:slot==='south-east'?se:slot==='north-west'?nw:ne;link(hall,target,'cased-opening',{portalId:portal.id,center:portal.center,width:portal.width,head:portal.head});}
  }
  const vertical=[];
  for(let i=0;i<3;i++){
   const a=treads.filter(t=>t.storey===i&&t.flight===0),b=treads.filter(t=>t.storey===i&&t.flight===1),mid=stairLandings.find(l=>l.storey===i&&l.role==='half-landing'),arrival=stairLandings.find(l=>l.storey===i&&l.role!=='half-landing');if(a.length!==12||b.length!==12||!mid||!arrival)throw Error('Incomplete A10 stair schedule');
   const route=[[a[0].x,2.77],[a[0].x,mid.z],[b[0].x,mid.z],[b[0].x,2.77]];
   const from=id(i,i===0?'lobby':'hall'),to=id(i+1,'hall'),edge={id:prefix+'stair:'+i,from,to,kind:'switchback',bidirectional:true,storey:i,fromFloor:layout.levels[i],toFloor:layout.levels[i+1],route,arrivalRole:arrival.role,treads:a.length+b.length};
   links.push(edge);vertical.push(edge);
  }
  return {version:1,scope:'A10-authored-architectural-navigation',nodes,links,vertical,visibilityCells:false,notes:'Polygon zones are structural partitions, not an exact walk mesh. Collision and dynamic door angles remain authoritative; shaft holes are excluded.'};
 }
 export function a10StairRoute(topology){return topology.vertical.flatMap(e=>e.route.map(p=>p.slice()));}

// Authored retail grammar. Keep descriptor emission and RNG encounter order stable.
export function emitBakeryCounter({id,x,z,w,d,h},b){b(id,'oak',x,h*.48,z,w,h*.94,d,true);b(id+'_toe','walnut',x,.052,z,w-.03,.105,d-.045);b(id+'_countertop','limestone',x,h-.014,z,w+.04,.038,d+.035);for(let o=x-w/2+.18;o<x+w/2-.12;o+=.46){
  b(id+'_panel','oak',o,h*.42,z-d*.5-.01,.33,h*.56,.023);b(id+'_pull','bronze',o,h*.61,z-d*.5-.033,.10,.016,.021);
 }}
export function emitPharmacyShelf({id,x,z,w,d,rows=4},add,rng){
  add(id+'_base','sage',x,.45,z,w,.89,d,true);
  add(id+'_back','sage',x,1.65,z+d/2-.02,w,1.5,.04);
  for(const u of [-1,1])add(id+'_upright','metal',x+u*(w/2-.02),1.65,z,.04,1.5,d);
  for(let j=0;j<rows;j++){const y=1.08+j*.32;add(id+'_shelf','cream',x,y,z,w,.04,d-.04);for(let n=0;n<Math.floor(w/.22);n++)if(rng()>.23){const h=.1+rng()*.13;add('fictional_pack','pack'+n%4,x-w/2+.12+n*.22,y+.02+h/2,z,.16,h,.18);}}
 }

export const COMPONENT_SCHEMA_VERSION=1;
// The authoritative legacy descriptor arrays are retained. This audit view
// is deterministic, does not alter save keys or duplicate collision ownership.
export function componentManifest(assetId,model,seed,finishMap={}){
 if(typeof assetId!=='string'||!assetId||!Number.isSafeInteger(seed)||!Array.isArray(model?.boxes))throw Error('Invalid component composition');
 const occurrences=new Map(),solidRefs=new Set(model.solids??[]),solidIds=new Set((model.colliders??[]).map(x=>x.id));
 const parts=model.boxes.map((b,index)=>{
  const sourceId=b.id??'box-'+index,count=occurrences.get(sourceId)??0;occurrences.set(sourceId,count+1);
  const dims=[b.w,b.h,b.d],center=[b.x,b.y,b.z],material=b.finishOverride??b.material??b.mat;
  // Some existing descriptors intentionally use sub-millimetre trim; keep exact dimensions.
  if(!dims.every(v=>Number.isFinite(v)&&v>0)||!center.every(Number.isFinite)||typeof material!=='string')throw Error('Invalid source component '+sourceId);
  const id=assetId+':'+sourceId+':'+count;
  return {id,sourceId,sourceIndex:index,dimensions:dims,position:center,material,finish:finishMap[material]??material,geometry:{form:b.form??'box',radius:b.radius??b.round??0,yaw:b.yaw??0,tilt:b.tilt??0,profile:assetId},attachments:[],collisionOwners:solidRefs.has(b)||solidIds.has(sourceId)?[sourceId]:[],lodPolicy:'existing asset policy',interactionSockets:[],variationSeed:streamSeed(seed,id),generatorVersion:GENERATOR_VERSION,schemaVersion:COMPONENT_SCHEMA_VERSION,ownership:'existing asset; independently mutable render geometry'};
 });
 return {assetId,seed,schemaVersion:COMPONENT_SCHEMA_VERSION,generatorVersion:GENERATOR_VERSION,parts,assetSockets:Object.entries(model.sockets??{}).map(([id,socket])=>({id,...socket})),compatibility:'legacy identity and save schema retained; descriptor audit IDs are not save IDs'};
}

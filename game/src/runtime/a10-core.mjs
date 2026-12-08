import {tableRecipe,emitTable,emitCabinet,emitUpholsteredSeat,emitA10Switchback,emitA10Slabs,emitA10UpperPartitions,A10_UPPER_PORTALS,buildA10RoomTopology,assignA10ProgramSlots,buildA10NavigationTopology} from 'pz/procedural-recipes.mjs';
import {buildPlanIndex} from 'pz/rig-spatial.mjs';
import {framingPieces,eaveStations,drainPieces,emitGlazedOpening} from 'pz/a13-facade-kit.mjs';
/* HZ100-A10 | adapted dimensions, pentagon, eave and hipped ridge from user-owned HV-B004 V2. */
// Authoritative shell schedule: user reference pinned at 1a2f1de.
// Local +X is west and +Z north; the global transform rotates 180 degrees.
const freezeRows=rows=>Object.freeze(rows.map(Object.freeze));
export const layout=Object.freeze({id:'HZ100-A10',center:Object.freeze([74,75]),width:24,depth:18,stairCoreOffset:-10.56,bevelLeg:5,wallThickness:.25,groundSlabTop:-.004,levels:Object.freeze([0,3.8,7,10.2]),eave:13.4,ridge:16.2,footprint:freezeRows([[-12,-9],[7,-9],[12,-4],[12,9],[-12,9]])});
const P=layout.footprint,W=layout.wallThickness, EPS=.00001;
export const worldPoint=(x,y,z,pad)=>[layout.center[0]-x,pad+y,-layout.center[1]-z];
export const localPoint=(x,y,z,pad)=>[layout.center[0]-x,y-pad,-layout.center[1]-z];
const edges=freezeRows(P.map((a,i)=>{const b=P[(i+1)%5],dx=b[0]-a[0],dz=b[1]-a[1],len=Math.hypot(dx,dz);return {a,b,len,ux:dx/len,uz:dz/len,yaw:Math.atan2(-dz,dx),id:['S','SW','W','N','E'][i]};}));
const along=(e,u,v=0)=>[e.a[0]+u*e.ux-v*e.uz,e.a[1]+u*e.uz+v*e.ux];
const co=(x,z,m=0)=>edges.every(e=>(x-e.a[0])*(-e.uz)+(z-e.a[1])*e.ux>=m-1e-10);
const ground=Object.freeze([
 freezeRows([[1.7,2,'window'],[4.7,2.4,'door','BAKERY'],[7.55,1.45,'window'],[11,1.6,'door','LOBBY'],[14.6,2.4,'door','PHARMACY'],[17.5,1.8,'window']]),
 freezeRows([[edges[1].len/2,4.2,'window']]),
 freezeRows([[2.2,2.75,'window'],[6.35,1.65,'window'],[10.5,1.58,'window']]),
 freezeRows([[3,1.5,'window'],[8,1.1,'window'],[17,1.4,'window'],[21,1.55,'window']]),
 freezeRows([[3,1.35,'window'],[8,1.4,'window'],[14,1.35,'window']])
]);
const upper=Object.freeze([
 freezeRows([[2,2.9,'balcony'],[6,2.35,'balcony'],[9.05,1.4,'window'],[12,1.35,'window'],[15,1.65,'window'],[17.45,1.65,'balcony']]),
 freezeRows([[edges[1].len/2,2.6,'balcony']]),
 freezeRows([[2,2.2,'window'],[6.4,1.65,'window'],[10.4,2.65,'window']]),
 freezeRows([[2.1,1.75,'window'],[7.1,1.55,'window'],[12,1.35,'window'],[17,1.6,'window'],[22,1.55,'window']]),
 freezeRows([[2.5,1.35,'window'],[7.5,1.5,'window'],[13.6,1.4,'window']])
]);
// L1 reference-specific facade. Existing L2/L3 schedules remain unchanged.
const firstUpper=Object.freeze([
 freezeRows([[4.7,4.8,'balcony','B4'],[9.35,.7,'window'],[14.85,5,'balcony','B3']]),
 freezeRows([[edges[1].len/2,4.2,'window']]),
 upper[2],
 freezeRows([[2,1.5,'window'],[8,4.8,'balcony','B1'],[13.2,1.1,'window'],[19.5,3.8,'balcony','B2']]),
 upper[4]
]);
const firstDecks=Object.freeze({B1:Object.freeze({start:4.7,end:11.3,depth:2}),B2:Object.freeze({start:17,end:22,depth:2}),B3:Object.freeze({start:10.95,end:18.75,depth:1.6}),B4:Object.freeze({start:1.2,end:8.2,depth:1.6})});
export const firstFloorPlan=Object.freeze({datum:3.8,axis:'production +X west, +Z rear; reference X east = 12-x',hall:[.685,3.115],stem:[-2.8,-.8],rearDivider:Object.freeze([-3.2,1.35]),portals:Object.freeze([['south-west',-5.0,-3.8,.62,2.24],['south-east',3.3,4.5,.62,2.24],['north-west',-5.0,-3.8,3.18,2.24],['north-east',1.55,2.75,3.18,2.24]].map(Object.freeze)),decks:firstDecks,stairStatus:'central shared core, translated accepted switchback geometry'});
const commonsUpper=Object.freeze([
 freezeRows([[4.7,3.6,'balcony','SE'],[9.35,1.1,'window'],[14.85,3.6,'balcony','SW']]),
 freezeRows([[edges[1].len/2,4.2,'window']]),upper[2],
 freezeRows([[2,1.5,'window'],[8,3.6,'balcony','NW'],[13.2,1.1,'window'],[19.5,3.6,'balcony','NE']]),upper[4]
]);
const commonsDecks=Object.freeze(Object.fromEntries([['SE',4.7],['SW',14.85],['NW',8],['NE',19.5]].map(([id,u])=>[id,Object.freeze({start:u-2,end:u+2,depth:1.2})])));
const heights=Object.freeze({groundWindow:Object.freeze([.28,2.71]),groundDoor:Object.freeze([.015,2.71]),upperWindow:Object.freeze([.86,2.39]),balcony:Object.freeze([.12,2.44])});
const roofEaves=freezeRows([[-12.42,-9.42],[7.174,-9.42],[12.42,-4.174],[12.42,9.42],[-12.42,9.42]]);
const roofRidge=freezeRows([[-4.1,0],[4.1,0]]);
// A single planar triangle on the chamfer meets the eastern ridge endpoint
// (local +X/west); never make a twisted four-corner roof face.
const roofFaces=freezeRows([[0,1,6,5],[1,2,6],[2,3,6],[3,4,5,6],[4,0,5]]);
export const a10Blueprint=Object.freeze({layout,edges,ground,upper,firstUpper,firstDecks,commonsUpper,commonsDecks,heights,roofEaves,roofRidge,roofFaces});
const retreat=(a,b)=>W*Math.abs(a.ux*b.uz-a.uz*b.ux)/(1+a.ux*b.ux+a.uz*b.uz);
export function doorPoint(d,u,v){return along(d.edge,d.u-d.width/2+u,v);}
export function balconyPoint(d,u,v){return along(d.edge,u,v);}
const balconyUV=(d,x,z)=>[(x-d.edge.a[0])*d.edge.ux+(z-d.edge.a[1])*d.edge.uz,(x-d.edge.a[0])*(-d.edge.uz)+(z-d.edge.a[1])*d.edge.ux];
export function buildShell(seed=840110){
 let guardCounter=0;const retired=new Set(),boxes=[],tris=[],floors=[],colliders=[],doors=[],interiorDoors=[],balconies=[],signs=[],treads=[],openings=[],sockets={};
 const box=(material,x,y,z,w,h,d,yaw=0,solid=false,draw=true)=>{if(Math.min(w,h,d)<EPS)return;const b={id:draw?(solid?'COL_':'VIS_')+layout.id+'_'+boxes.length:'COL_A10_STAIR_GUARD_'+guardCounter++,material,x,y,z,w,h,d,yaw};if(draw)boxes.push(b);if(solid)colliders.push(b);return b;};
 const band=(e,mat,a,b,y,h,d=W,v=d/2,solid=false)=>{const [x,z]=along(e,(a+b)/2,v);const q=box(mat,x,y+h/2,z,b-a,h,d,e.yaw,solid);if(q&&solid&&d===W&&v===W/2&&['stone','stucco'].includes(mat)){q.interiorFinish=y>=10.2?'softClay':y>=7?'softLichen':'plaster';const i=edges.indexOf(e);q.wallMitre={start:Math.abs(a)<EPS?retreat(edges[(i+4)%5],e):0,end:Math.abs(b-e.len)<EPS?retreat(e,edges[(i+1)%5]):0};q.shellWall={face:e.id,start:a,end:b,bottom:y,top:y+h,thickness:d};}return q;};
 const tri=(material,p,uvMeters)=>tris.push(uvMeters?{material,p,uvMeters}:{material,p});
 for(const e of edges){
  const i=edges.indexOf(e);
  for(let L=0;L<4;L++){
   const y=layout.levels[L],hi=(layout.levels[L+1]??layout.eave)-y,mat=L?'stucco':'stone';
   const row=(L===3?commonsUpper:L?firstUpper:ground)[i];
   let cursor=0;
   for(const [u,w,k,id] of row){
    const a=u-w/2,b=u+w/2,kind=k,recessed=kind==='balcony'&&e.id==='N'&&L>0&&L<3,deck=recessed?firstDecks[id]:null,outerA=deck?.start??a,outerB=deck?.end??b,glazeEdge=recessed?{...e,a:along(e,0,2),b:along(e,e.len,2)}:e,[sill,zTop]=heights[!L?(kind==='door'?'groundDoor':'groundWindow'):(kind==='balcony'?'balcony':'upperWindow')];
    if(outerA<cursor||outerB>e.len)throw Error('A10 opening outside the bay');
    band(e,mat,cursor,outerA,y,hi,W,W/2,true);
    if(recessed){
      band(e,mat,outerA,outerB,y+zTop,hi-zTop,W,W/2,true);
      for(const [lo,hiU] of [[outerA,a],[b,outerB]])band(e,mat,lo,hiU,y,hi,W,2+W/2,true);
      band(e,mat,a,b,y+zTop,hi-zTop,W,2+W/2,true);
      for(const u1 of [outerA+.075,outerB-.075]){const [x,z]=along(e,u1,1);box(mat,x,y+hi/2,z,.15,hi,2,e.yaw,true);}
    }
    const threshold=band(e,mat,a,b,y,sill,W,(recessed?2:0)+W/2,kind!=='door');if(kind==='balcony'&&threshold)threshold.walkThreshold=true;
    if(!recessed)band(e,mat,a,b,y+zTop,hi-zTop,W,W/2,true);cursor=outerB;
    openings.push({face:e.id,level:L,u,w,sill,height:zTop-sill,kind,...(recessed?{recess:2,outerStart:outerA,outerEnd:outerB}:{})});
    for(const p of framingPieces({u,width:w,y,sill,top:zTop,level:L,isDoor:kind==='door'}))
     band(e,p.material,p.start,p.end,p.base,p.height,p.depth,p.v+(recessed?2:0),p.collider);
    if(kind==='door'){
     const door={id,width:w-.104,y:y+sill,height:zTop-sill-.065,edge:e,u};doors.push(door);
     const v=doorPoint(door,door.width*.5,-.38);sockets['SOCKET_A10_'+id]={position:[v[0],y+.02,v[1]],kind:'retail-or-lobby-door'};
     band(e,'trim',a-.1,b+.1,y+.008,.017,.42,.025);
     if(id!=='BAKERY')signs.push({id,e,u,h:y+3.18,w:id==='LOBBY'?2.35:4.20});
    }else{
     emitGlazedOpening({u,width:w,y,sill,top:zTop,level:L,kind,edgeLength:e.len,balconySpec:L===3?commonsDecks[id]:firstDecks[id]},(...args)=>{
      if(recessed){args[6]+=2;if(args[0]==='trim'&&Math.abs(args[3]-(y-.13))<EPS){args[3]=y+.04;args[4]=.02;}}
      const q=band(e,...args);
      // Reserve legacy IDs, but replace the former non-operable pane/mullion
      // with actual sliding glazing on two tracks.
      if(kind==='balcony'&&q&&(args[0]==='roomglass'||args[0]==='metal'&&Math.abs(args[1]-(u-.029))<EPS&&Math.abs(args[2]-(u+.029))<EPS&&Math.abs(args[5]-.064)<EPS)){
       retired.add(q);const i=colliders.indexOf(q);if(i>=0)colliders.splice(i,1);
      }
     });
     if(kind==='balcony'){const width=w/2-.056;balconies.push({id:'BALCONY_L'+L+'_'+id,level:L,edge:glazeEdge,recessed,u,width,travel:width,y:y+sill+.055,height:zTop-sill-.11,floor:y,sill,slabY:y+.06,start:(L===3?commonsDecks:firstDecks)[id].start,end:(L===3?commonsDecks:firstDecks)[id].end,depth:(L===3?commonsDecks:firstDecks)[id].depth,openingStart:a,openingEnd:b});}
    }
   }
   band(e,mat,cursor,e.len,y,hi,W,W/2,true);
   band(e,'trim',.035,e.len-.035,y+hi-.137,.105,.11,-.035);
  }
  if(e.id==='S')signs.push({id:'BAKERY',e,u:4.7,h:3.18,w:3.30});
  if(e.id==='S'||e.id==='W'){for(const u of e.id==='S'?[1.8,8.2,17.0]:[2.2]){const [x,z]=along(e,u,-.49),w=e.id==='S'&&u>14?2.88:2.06;box('awning',x,2.84,z,w,.053,.91,e.yaw);band(e,'awning',u-w/2,u+w/2,2.72,.13,.046,-.9);}}
  // Junction corner mitres: outer solid strips use 0.25 m wall thickness. This extra full-height
  // corner pier overlaps only inboard walls and closes the inner tips at obtuse joints.
  const corner=along(e,.09,.10);
  retired.add(box('stone',corner[0],1.9,corner[1],.20,3.8,.20,e.yaw)); // reserve original downstream IDs
  for(const u of eaveStations({start:.5,end:e.len-.35,spacing:.80}))band(e,'metal',u-.015,u+.015,13.19,.073,.16,-.35);
  band(e,'metal',.04,e.len-.04,13.24,.112,.12,-.43);
 }
 // Five planar roof faces with one continuous 8.2 m ridge; fascia and
 // underside are separate non-overlapping surfaces, not an invented attic.
 const roofVertices=[...roofEaves.map(([x,z])=>[x,layout.eave,z]),...roofRidge.map(([x,z])=>[x,layout.ridge,z])];
 for(const face of roofFaces){
  const a=roofVertices[face[0]],b=roofVertices[face[1]],c=roofVertices[face[2]],len=Math.hypot(b[0]-a[0],b[2]-a[2]),ux=(b[0]-a[0])/len,uz=(b[2]-a[2])/len,dy=c[1]-a[1],dv=(c[0]-a[0])*(-uz)+(c[2]-a[2])*ux,slope=Math.hypot(dy,dv);
  const uv=p=>[(p[0]-a[0])*ux+(p[2]-a[2])*uz,((p[1]-a[1])*dy+((p[0]-a[0])*(-uz)+(p[2]-a[2])*ux)*dv)/slope];
  for(let j=1;j<face.length-1;j++){const p=[a,roofVertices[face[j+1]],roofVertices[face[j]]];tri('slate',p,p.map(uv));}
 }
 for(let i=0;i<5;i++){const j=(i+1)%5,a=roofVertices[i],b=roofVertices[j],a0=[a[0],layout.eave-.16,a[2]],b0=[b[0],layout.eave-.16,b[2]],p=[P[i][0],layout.eave-.16,P[i][1]],q=[P[j][0],layout.eave-.16,P[j][1]];
  tri('metal',[a,b,a0]);tri('metal',[b,b0,a0]);tri('trim',[a0,b0,q]);tri('trim',[a0,q,p]);
 }
 // Retire decorative dormer/stack geometry not supported by the shell
 // reference; reserve its old descriptor IDs for all subsequent fit-outs.
 for(const z of [-6.55,6.55])for(const x of [-8,-4,0,4]){
  if(z<0&&x>2)continue;
  const by=13.4+(9.42-Math.abs(z))*2.8/9.42;
  retired.add(box('metal',x,by+.40,z,1.46,.82,.78));
  retired.add(box('upperglass',x,by+.46,z+Math.sign(z)*.402,1.08,.54,.028));
  retired.add(box('slate',x,by+.85,z,1.56,.07,.92));
  retired.add(box('trim',x,by+.15,z+Math.sign(z)*.42,1.43,.06,.12));
 }
 for(const x of [-5.4,5.2]){retired.add(box('stone',x,15.55,1,.52,1.36,.62));retired.add(box('trim',x,16.26,1,.65,.09,.75));}
 for(const [x,z] of [[-11.82,-9.18],[6.62,-9.18],[12.18,8.6],[-11.82,9.18]])for(const p of drainPieces({x,z}))box(p.material,p.x,p.y,p.z,p.width,p.height,p.depth);
 const shaft=emitA10Slabs({layout,footprint:P,floors});
 // Shared central core: full front-to-rear lobby, open commercial access.
 const partitionX=(x,z0,z1)=>box('plaster',x,1.9,(z0+z1)/2,.20,3.78,z1-z0,0,true);
 for(const x of [-3.2,1.35]){partitionX(x,-8.75,-2.7);partitionX(x,-1.3,8.75);box('plaster',x,3.035,-2,.20,1.51,1.4,0,true);}
 const rearWall=(x0,x1,door)=>{for(const [a,b] of [[x0,door-.65],[door+.65,x1]])if(b>a)box('plaster',(a+b)/2,1.9,5.25,b-a,3.78,.15,0,true);box('plaster',door,3.035,5.25,1.3,1.51,.15,0,true);};
 rearWall(1.45,6.1,3.9);rearWall(6.1,11.75,8.8);partitionX(6.1,5.325,8.75);
 rearWall(-11.75,-7.5,-9.5);rearWall(-7.5,-3.3,-5.0);partitionX(-7.5,5.325,8.75);
 const {stairRailRuns,stairLevels,stairLandings,land,top}=emitA10Switchback({layout,boxes,treads,box});
 const batch02Slots=[],batch05Slots=[];
 box('lobbyTerrazzo',-.925,-.004,0,4.35,.008,17.5);
 const extinguisher=box('safetyRed',1.12,.765,1.12,.20,.55,.28,0,true);extinguisher.form='cylinder';
 box('metal',1.22,.88,1.12,.085,.11,.16);
 batch02Slots.push({id:'G:lobby-extinguisher',asset:'A10-74-fire-extinguisher',position:[1.12,.49,1.12],size:[.20,.55,.28],yaw:0,boxIds:[extinguisher.id]});
 // Warm, human-scale upper-floor reading lounge and two furnished units off a clear hall.
 const furnishedRooms=[],roomPolish=[],roomPrograms=[],hvrSlots=[],libraryPlacements=[],commonsPlacements=[];
 function fit(i){
  const y=layout.levels[i],B=(m,x,dy,z,w,h,d,yaw=0,solid=false)=>box(m,x,y+dy,z,w,h,d,yaw,solid);
  // No wall or furniture crosses the stair opening or the 2.45 m circulation corridor.
  const trimPaint=i===2?'softLichen':i===3?'softClay':'plaster';
  if(i===3){emitA10UpperPartitions(B,trimPaint);for(const x of [-3.2,1.35])B('plaster',x,1.54,5.40,.15,3.08,4.44,0,true).finishOverride=trimPaint;}
  const timber='interiorOak',fab=i<=2?'upholstery':'mutedFabric';
  const detail=(mat,x,dy,z,w,h,d,form='box',yaw=0)=>{const q=B(mat,x,dy,z,w,h,d,yaw);if(q){q.form=form;if(form==='box')q.radius=Math.min(.008,h*.18,w*.12,d*.12);}return q;};
  const mug=(x,z,top)=>{const q=detail('ceramicMat',x,top+.046,z,.085,.092,.085,'cup');if(i===3&&Math.abs(top-.745)<1e-6&&z< -3)batch05Slots.push({id:'L3:dining-cup:'+x+':'+z,asset:'A10-58-cup',position:[x,y+top,z],size:[.085,.092,.085],yaw:0,shadow:false,boxIds:[q.id]});};
  // Small, supported decorative assets share the static material batches.
  const plant=(x,z,top,scale=1,seed=0)=>{
   const start=boxes.length;const f=(mat,X,Y,Z,w,h,d,form,yaw=0)=>detail(mat,X,Y,Z,w*scale,h*scale,d*scale,form,yaw);
   f('ceramicMat',x,top+.080*scale,z,.16,.16,.16,'pot');
   f('plantSoil',x,top+.150*scale,z,.132,.012,.132,'cylinder');
   f('plantLeaf',x,top+.222*scale,z,.022,.14,.022,'cylinder');
   for(let j=0;j<7;j++){
    const a=j*2.399963+seed*.41,r=(.040+(j%3)*.014)*scale,dx=Math.sin(a)*r,dz=Math.cos(a)*r;
    const q=f(j%3===0?'plantLeafLight':'plantLeaf',x+dx,top+(.205+j%3*.036)*scale,z+dz,.074,.012,.15,'leaf',a);q.tilt=-.30-(j%3)*.18;
   }
   if(i===1&&x===-11.49)batch02Slots.push({id:'L1:sideboard-plant',asset:'A10-73-monstera',position:[x,y+top,z],size:[.18,.32,.18],yaw:0,boxIds:boxes.slice(start).map(b=>b.id)});
  };
  const lamp=(x,z,top,scale=1)=>{detail('metal',x,top+.015*scale,z,.17*scale,.03*scale,.17*scale,'cylinder');detail('metal',x,top+.14*scale,z,.025*scale,.24*scale,.025*scale,'cylinder');detail('lampShade',x,top+.30*scale,z,.22*scale,.14*scale,.22*scale,'shade');};
  const wallArtX=(x,z,dy,sign,w=.62,h=.46)=>{const a=boxes.length,b=colliders.length;detail('darkOak',x,dy,z,w,h,.025,'box');detail('mountBoard',x,dy,z+.015,w-.045,h-.045,.006,'box');detail('printArt',x,dy,z+.020,w-.12,h-.12,.004,'art');rotate(a,b,x,z,sign*Math.PI/2);};
  const book=(x,z,top,w=.23,d=.16,yaw=.08)=>{const start=boxes.length;detail('paperEdge',x,top+.014,z,w,.028,d,'box',yaw);detail('dustyBlue',x,top+.030,z,w+.008,.005,d+.008,'box',yaw);if(i===2&&x===4.26)batch02Slots.push({id:'L2:work-desk-book',asset:'A10-46-book01',position:[x,y+top,z],size:[w,.036,d],yaw,boxIds:boxes.slice(start).map(b=>b.id)});};
  const rotate=(start,cs,x,z,yaw)=>{const a=Math.cos(yaw),b=Math.sin(yaw);for(const o of new Set([...boxes.slice(start),...colliders.slice(cs)])){const dx=o.x-x,dz=o.z-z;o.x=x+a*dx+b*dz;o.z=z-b*dx+a*dz;o.yaw+=yaw;}};
  const table=(x,z,w,d)=>{const start=boxes.length;
   B(timber,x,.43,z,w,.054,d,0,true);boxes.at(-1).radius=.012;
   for(const a of [-1,1])for(const b of [-1,1])B('darkOak',x+a*w*.41,.202,z+b*d*.38,.052,.404,.052);
   B('darkOak',x,.13,z,w-.18,.025,d-.14);
   hvrSlots.push({id:'L'+i+':table:'+x+':'+z,kind:'table',level:i,center:[x,y+.2285,z],size:[w,.457,d],procedural:true,boxIds:boxes.slice(start).map(b=>b.id)});
  };
  const seat=(x,z,w,d,back=1,yaw=0)=>{const start=boxes.length,cs=colliders.length;
   box(timber,x,y+.12,z,w-.07,.21,d-.04,0,true,false);
   emitUpholsteredSeat({x,z,width:w,depth:d,back,fabric:fab,...(i===2&&w>=2?{seatCount:3}:{})},B);
   if(yaw)rotate(start,cs,x,z,yaw);
   hvrSlots.push({id:'L'+i+':seat:'+x+':'+z,kind:w<1?'chair':'sofa',level:i,center:[x,y+.44,z],size:Math.abs(yaw)>1?[d,.88,w]:[w,.88,d],back,yaw,procedural:true,boxIds:boxes.slice(start).map(b=>b.id)});
  };
  // MX6 fitout kit: explicit floor-supported footprints; trim and contents remain visual.
  const cabinet=(x,z,w,d,h,yaw=0,open=false)=>{const start=boxes.length,cs=colliders.length;
   box('darkOak',x,y+h/2,z,w,h,d,0,true,false);
   emitCabinet({x,z,width:w,depth:d,height:h,open},B);
   if(yaw)rotate(start,cs,x,z,yaw);
   if(open&&x===-10.0&&i===1){const fallback=boxes.slice(start).map(b=>b.id);for(const n of [-1,1])batch05Slots.push({id:'L1:bookcase:'+n,asset:'A10-23-bookcase',position:[x+n*.65,y,z+.11],size:[1.30,h,d],yaw,boxIds:fallback,replaceGroup:'b05-l1-bookcases'});}
  };
  const loungeChair=(x,z,yaw=0)=>{const start=boxes.length,cs=colliders.length;
   box('darkOak',x,y+.35,z,.78,.70,.79,0,true,false);
   for(const u of [-1,1]){B('darkOak',x+u*.32,.30,z,.052,.60,.69);for(const v of [-1,1])B('darkOak',x+u*.30,.14,z+v*.29,.054,.28,.054);}
   const pad=B(i===2?'dustyBlue':'mutedFabric',x,.43,z,.62,.16,.63);pad.radius=.032;
   const back=B(i===2?'dustyBlue':'mutedFabric',x,.68,z+.285,.64,.41,.15);back.radius=.026;back.tilt=.10;
   for(const u of [-1,1]){const a=B('interiorOak',x+u*.35,.63,z,.068,.052,.73);a.radius=.009;}
   if(yaw)rotate(start,cs,x,z,yaw);
   batch02Slots.push({id:'L'+i+':armchair:'+x+':'+z,asset:'A10-25-armchair',position:[x,y,z],size:[.78,.89,.79],yaw:yaw+Math.PI,boxIds:boxes.slice(start).map(b=>b.id)});
  };
  const floorLamp=(x,z)=>{box('metal',x,y+.15,z,.34,.30,.34,0,true,false);detail('metal',x,.025,z,.33,.05,.33,'cylinder');detail('metal',x,.72,z,.032,1.36,.032,'cylinder');detail('lampShade',x,1.43,z,.36,.28,.36,'shade');detail('lampShade',x,1.30,z,.24,.016,.24,'cylinder');};
  const tallPlant=(x,z)=>{box('ceramicMat',x,y+.16,z,.37,.32,.37,0,true,false);plant(x,z,0,2.1,4);for(let j=0;j<6;j++){const a=j*2.39996;const q=detail('plantLeaf',x+Math.sin(a)*.16,.60+(j%3)*.13,z+Math.cos(a)*.16,.16,.018,.34,'leaf',a);q.tilt=-.57;}};
  const artZ=(x,z,sign,w=.65,h=.49,dy=1.64)=>{B('darkOak',x,dy,z,w,h,.025);B('mountBoard',x,dy,z+sign*.016,w-.04,h-.04,.006);B('printArt',x,dy,z+sign*.021,w-.12,h-.12,.004).form='art';};
  const rug=(x,z,w,d)=>{B('rug',x,.009,z,w,.016,d);B('interiorOak',x,.018,z-d*.5+.05,w-.14,.005,.024);B('interiorOak',x,.018,z+d*.5-.05,w-.14,.005,.024);};
  if(i<=2){
   // Replace the entire original L1 fitout. Retain the accepted common shaft
   // until ground/L2/L3 core migration is validated together.
   const wallX=(x,z0,z1)=>B('plaster',x,1.54,(z0+z1)/2,.15,3.08,z1-z0,0,true);
   const wallZ=(z,a,b,portal)=>{
    const [slot,lo,hi,,head]=portal;
    for(const [u,v] of [[a,lo],[hi,b]])if(v>u)B('plaster',(u+v)/2,1.54,z,v-u,3.08,.13,0,true);
    B('plaster',(lo+hi)/2,(head+3.08)/2,z,hi-lo,3.08-head,.13,0,true);
    for(const x of [lo+.018,hi-.018])B('doorLiner',x,head/2,z,.036,head,.16,0,true);
    B('doorLiner',(lo+hi)/2,head-.018,z,hi-lo,.036,.16);
    const dir=z>1?1:-1,edge={a:[dir>0?lo:hi,z-dir*.065],ux:dir,uz:0,yaw:dir>0?0:Math.PI,len:hi-lo,id:'L'+i+'_'+slot};
    const d={id:'L'+i+'_'+slot.toUpperCase().replace('-','_'),width:hi-lo-.084,y:y+.008,height:head-.052,edge,u:(hi-lo)/2,interior:true,slot,level:i};
    interiorDoors.push(d);
   };
   const pp=firstFloorPlan.portals;
   wallZ(.62,-11.75,-2.8,pp[0]);wallZ(.62,-.8,11.75,pp[1]);
   wallZ(3.18,-11.75,-3.275,pp[2]);wallZ(3.18,1.425,11.75,pp[3]);
   wallX(-2.8,-8.75,.685);wallX(-.8,-8.75,.685);wallX(-3.2,3.18,7.62);wallX(1.35,3.18,7.62);
   // Terrazzo finish is raised 2 mm, not a coplanar slab or collision obstacle.
   B('lobbyTerrazzo',0,.001,1.52,23.5,.002,1.67);
   B('lobbyTerrazzo',-1.8,.001,-4.03,1.85,.002,9.30);
   const roundTable=(x,z,w,h)=>{const q=B('interiorOak',x,h-.025,z,w,.05,w,0,true);q.form='cylinder';B('darkOak',x,(h-.05)/2,z,.095,h-.05,.095).form='cylinder';B('darkOak',x,.025,z,w*.50,.05,w*.50).form='cylinder';};
   if(i===1){
   // NW reading area: sage sofa, beige chair, rug, coffee table and books.
   rug(4.1,5.65,3.50,2.65);seat(4.85,5.90,2.35,.84,1);table(4.85,4.65,1.12,.58);
   book(4.55,4.65,.457,.20,.14);plant(5.10,4.65,.457,.67,1);
   loungeChair(2.0,5.65,-Math.PI/2);roundTable(2.0,4.55,.43,.52);lamp(2.0,4.55,.52,.8);
   const shelfStart=boxes.length;cabinet(7.05,4.78,1.75,.40,1.77,Math.PI/2,true);const shelfFallback=boxes.slice(shelfStart).map(b=>b.id);for(const n of [-1,1])batch05Slots.push({id:'L1:bookcase:'+n,asset:'A10-23-bookcase',position:[7.05,y,4.78+n*.4375],size:[.875,1.77,.40],yaw:Math.PI/2,boxIds:shelfFallback,replaceGroup:'b05-l1-bookcases'});cabinet(4.5,3.52,1.05,.36,1.65,Math.PI,true);
   tallPlant(6.95,6.4);
   // NE study, west-facing bookcase and east wall storage.
   rug(-7.3,5.65,3.1,2.72);
   B(timber,-7.3,.725,4.95,2.25,.05,.75,0,true);
   for(const x of [-8.31,-6.29])for(const z of [4.65,5.25])B('darkOak',x,.35,z,.048,.70,.048);
   B('darkOak',-7.3,.65,5.25,2.09,.10,.045);book(-7.35,4.92,.75,.30,.22);lamp(-6.55,5.07,.75,1);plant(-8.08,5.02,.75,.65,2);
   seat(-7.3,5.88,.64,.62,1);cabinet(-3.65,4.60,1.65,.40,1.82,-Math.PI/2,true);cabinet(-11.38,5.15,2.12,.50,1.89,Math.PI/2,false);
   tallPlant(-10.3,6.45);
   // SW bedroom: headboard points toward corridor, foot toward frontage.
   rug(3.00,-3.76,3.7,3.65);
   B(timber,3,.185,-3.5,1.76,.34,2.16,0,true);
   let q=B('chalkQuilt',3,.47,-3.5,1.68,.25,2.10);q.radius=.044;
   q=B('chalkQuilt',3,.63,-3.83,1.70,.105,1.43);q.radius=.025;q.form='soft';
   B(timber,3,.63,-2.38,1.85,1.26,.12);
   for(const n of [-1,1]){q=B('cushion',3+n*.40,.65,-2.85,.65,.13,.40);q.form='soft';q.radius=.025;
    const x=3+n*1.30;B(timber,x,.29,-2.45,.52,.58,.46,0,true);lamp(x,-2.45,.58,.72);}
   q=B('bedRunner',3,.455,-4.99,1.45,.13,.47,0,true);q.form='soft';q.radius=.026;
   for(const x of [2.38,3.62])for(const z of [-5.15,-4.83])B('darkOak',x,.19,z,.048,.38,.048);
   cabinet(8.85,-2.55,2.3,.47,.85,-Math.PI/2,false);const plantStart=boxes.length;plant(8.85,-2.90,.85,1.05,2);batch02Slots.push({id:'L1:sideboard-plant',asset:'A10-73-monstera',position:[8.85,y+.85,-2.90],size:[.18,.32,.18],yaw:0,boxIds:boxes.slice(plantStart).map(b=>b.id)});
   cabinet(-.43,-4.08,2.78,.55,2.0,Math.PI/2,false);tallPlant(6.15,-6.62);
   // SE living room: sofa facing round coffee table, angled armchair and media wall.
   rug(-7.75,-4.00,4.6,3.80);seat(-7.6,-1.90,2.80,.87,1);
   loungeChair(-10.25,-3.10,Math.PI/3);roundTable(-7.65,-3.90,1.04,.45);plant(-7.68,-3.90,.45,.82,4);
   roundTable(-5.75,-1.90,.45,.49);lamp(-5.75,-1.90,.49,.8);
   cabinet(-11.42,-5.2,2.55,.45,.68,Math.PI/2,false);
   const tv=B('screenBlank',-11.18,1.25,-5.2,.055,.70,1.35);tv.radius=.008;
   cabinet(-3.12,-5.35,1.50,.42,1.60,-Math.PI/2,true);tallPlant(-4.25,-7.3);
   }else{
    // L2 independent placements, common L1/L2 structure. Each major furniture
    // record references the actual emitted descriptors rather than a second model.
    const major=(room,kind,id,x,z,fn)=>{const a=boxes.length,c=colliders.length;fn();libraryPlacements.push({id:'L2:'+id,room,kind,x,z,boxIds:boxes.slice(a).map(b=>b.id),colliderIds:colliders.slice(c).map(b=>b.id)});};
    const shelf=(x,z,w,d,h,yaw)=>{const a=boxes.length;cabinet(x,z,w,d,h,yaw,true);let n=0;for(const b of boxes.slice(a))if(['paperEdge','dustyBlue','darkOak','cushion'].includes(b.material)&&b.h<.27&&b.h>.10&&b.w<.13){b.material=['paperEdge','dustyBlue','runnerBinding','cushion','mountBoard','darkOak'][(n++*7+Math.round(Math.abs(x)*10))%6];}};
    const desk=(x,z,w,d)=>emitTable(tableRecipe({width:w,depth:d,height:.75}),x,z,(m,X,Z,W,H,D,Y)=>B(m,X,Y,Z,W,H,D,0,true),(m,X,Z,W,H,D,Y)=>B(m,X,Y,Z,W,H,D));
    const officeChair=(x,z,dir)=>{box('metal',x,y+.46,z,.58,.92,.58,0,true,false);const q=B('dustyBlue',x,.455,z,.49,.095,.48);q.form='soft';q.radius=.025;
     B('metal',x,.23,z,.055,.36,.055).form='cylinder';for(let j=0;j<5;j++){const a=j*Math.PI*2/5;B('metal',x+Math.sin(a)*.145,.072,z+Math.cos(a)*.145,.048,.045,.29,a);B('metal',x+Math.sin(a)*.27,.037,z+Math.cos(a)*.27,.065,.072,.065).form='cylinder';}
     B('metal',x,.62,z+dir*.20,.035,.37,.045);const b=B('dustyBlue',x,.75,z+dir*.22,.47,.39,.09);b.form='soft';b.radius=.023;
     for(const n of [-1,1]){B('metal',x+n*.23,.59,z,.028,.22,.027);B('darkOak',x+n*.23,.70,z,.065,.035,.27);}
    };
    const readingChair=(x,z,yaw)=>{const a=boxes.length,c=colliders.length;box('interiorOak',x,y+.43,z,.57,.86,.57,0,true,false);B('boneLinen',x,.45,z,.48,.055,.47);for(const n of [-1,1])for(const k of [-1,1])B('interiorOak',x+n*.213,.21,z+k*.208,.04,.42,.04);for(const n of [-1,1])B('interiorOak',x+n*.22,.65,z-.22,.045,.43,.045);B('boneLinen',x,.735,z-.22,.44,.25,.04);rotate(a,c,x,z,yaw);};
    const monitor=(x,z,n)=>{const a=boxes.length;B('metal',x,.765,z,.30,.03,.18);B('metal',x,.87,z,.045,.20,.045);B('metal',x,1.045,z,.55,.32,.035);B('screenBlank',x,1.045,z-.021,.516,.288,.006);
     batch02Slots.push({id:'L2:monitor:'+n,asset:'A10-46-monitor',position:[x,y+.75,z],size:[.55,.455,.22],yaw:0,boxIds:boxes.slice(a).map(b=>b.id)});
     const k=boxes.length;B('metal',x,.765,z-.34,.43,.026,.15);for(let row=0;row<4;row++)for(let col=0;col<13;col++)B('screenBlank',x+(col-6)*.029,.781,z-.39+row*.028,.024,.006,.022);
     batch02Slots.push({id:'L2:keyboard:'+n,asset:'A10-46-keyboard',position:[x,y+.75,z-.34],size:[.43,.035,.15],yaw:0,boxIds:boxes.slice(k).map(b=>b.id)});
     const m=boxes.length;const q=B('metal',x-.32,.772,z-.34,.067,.044,.112);q.form='soft';q.radius=.012;batch02Slots.push({id:'L2:mouse:'+n,asset:'A10-46-mouse',position:[x-.32,y+.75,z-.34],size:[.067,.044,.112],yaw:0,boxIds:boxes.slice(m).map(b=>b.id)});
    };
    const r='Rear Reference Nook',s='Quiet Individual Study',w='Shared Workspace',m='Main Reading Room';
    rug(4.1,5.65,3.5,2.65);
    major(r,'sofa','reference-sofa',4.85,5.90,()=>seat(4.85,5.90,2.35,.84,1));
    major(r,'coffee-table','reference-table',4.85,4.65,()=>{table(4.85,4.65,1.12,.58);const a=boxes.length;for(let j=0;j<3;j++)book(4.55,4.65,.457+j*.035,.23-j*.015,.16-j*.008,j*.13);batch02Slots.push({id:'L2:reference-books',asset:'A10-44-book-pile',position:[4.55,y+.457,4.65],size:[.26,.11,.18],yaw:0,boxIds:boxes.slice(a).map(b=>b.id)});plant(5.10,4.65,.457,.67,1);});
    major(r,'armchair','reference-armchair',2.0,5.65,()=>loungeChair(2.0,5.65,-Math.PI/2));
    major(r,'side-table','reference-side',2.0,4.55,()=>{roundTable(2.0,4.55,.43,.52);lamp(2.0,4.55,.52,.8);});
    major(r,'bookshelf','reference-wall-shelf',7.05,4.78,()=>shelf(7.05,4.78,1.75,.40,1.77,Math.PI/2));
    major(r,'bookshelf','reference-free-shelf',8.5,4.1,()=>shelf(8.5,4.1,1.12,.32,1.48,Math.PI/2));
    tallPlant(6.95,6.4);
    rug(-7.3,5.65,3.1,2.72);
    major(s,'desk','study-desk',-7.3,4.95,()=>{desk(-7.3,4.95,2.25,.75);B('metal',-7.3,.765,4.95,.30,.03,.22);lamp(-6.55,5.07,.75,1);plant(-8.08,5.02,.75,.65,2);B('screenBlank',-6.76,.762,5.10,.11,.024,.10);});
    major(s,'office-chair','study-chair',-7.3,5.88,()=>officeChair(-7.3,5.88,1));
    major(s,'bookshelf','study-shelf',-3.65,4.60,()=>shelf(-3.65,4.60,1.65,.40,1.82,-Math.PI/2));
    major(s,'cabinet','study-cabinet',-11.38,5.15,()=>{cabinet(-11.38,5.15,2.12,.50,1.1,Math.PI/2,false);plant(-11.38,6.2,1.1,1.2,2);});
    rug(4.0,-3.76,4.2,3.45);
    for(const [n,x] of [3.2,4.8].entries()){
     major(w,'desk','workspace-desk-'+n,x,-3.7,()=>desk(x,-3.7,1.6,.94));
     major(w,'display','workspace-display-'+n,x,-3.7,()=>monitor(x,-3.7,n));
     for(const dir of [-1,1])major(w,'office-chair','workspace-chair-'+n+':'+dir,x,-3.7+dir*.90,()=>officeChair(x,-3.7+dir*.90,dir));
     plant(x+.55,-3.54,.75,.65,n);lamp(x+.55,-3.94,.75,.7);
    }
    major(w,'bookshelf','workspace-shelf',8.85,-2.8,()=>shelf(8.85,-2.8,1.95,.40,1.8,-Math.PI/2));
    major(w,'filing-storage','workspace-filing',-.43,-4.08,()=>{const x=-.43,z=-4.08;
     B('runnerBinding',x,.57,z,.50,1.14,2.65,0,true);for(let j=0;j<5;j++){const Z=z+(j-2)*.51;B('runnerBinding',x+.265,.58,Z,.035,1.03,.48);for(const Y of [.28,.60,.91]){B('satinNickel',x+.29,Y,Z,.025,.05,.17);B('paperEdge',x+.292,Y+.10,Z,.006,.045,.13);}}
    });tallPlant(6.15,-6.62);
    rug(-7.75,-4,4.6,3.8);
    major(m,'sofa','main-sofa',-7.6,-1.9,()=>seat(-7.6,-1.9,2.8,.87,1));
    major(m,'armchair','main-armchair',-10.25,-3.10,()=>loungeChair(-10.25,-3.10,Math.PI/3));
    major(m,'coffee-table','main-table',-7.65,-3.90,()=>{table(-7.65,-3.90,1.28,.77);plant(-7.68,-3.90,.457,.82,4);book(-8.02,-3.97,.457);});
    for(const n of [-1,1])major(m,'reading-chair','main-chair-'+n,-7.65+n*.86,-4.90,()=>readingChair(-7.65+n*.86,-4.90,n*.25));
    major(m,'side-table','main-side',-5.75,-1.90,()=>{roundTable(-5.75,-1.90,.45,.49);lamp(-5.75,-1.90,.49,.8);});
    major(m,'bookshelf','main-west-shelf',-3.12,-5.35,()=>shelf(-3.12,-5.35,1.50,.42,1.60,-Math.PI/2));
    for(const n of [-1,1])major(m,'bookshelf','main-east-shelf-'+n,-11.42,-5.2+n*.96,()=>shelf(-11.42,-5.2+n*.96,1.80,.42,1.80,Math.PI/2));
    tallPlant(-4.25,-7.3);
   }
   for(const [x,z] of [[-8,1.55],[-4,1.55],[0,1.55],[4,1.55],[8,1.55],[-7.5,-4],[3,-4],[-7.3,5.5],[4.1,5.5],[-1.8,-4]]){B('metal',x,2.965,z,.22,.035,.22).form='cylinder';B('lampShade',x,2.940,z,.18,.018,.18).form='cylinder';}
   // Four balcony furniture pairs. Place against outer rail, leave inner walking strip.
   for(const d of balconies.filter(d=>d.level===i)){
    const e=d.edge,mid=(d.start+d.end)/2,at=(u,v)=>along(e,u,v),v=-d.depth+.40;
    for(const n of [-1,1]){const [x,z]=at(n<0?d.start+.55:d.end-.55,v);const a=boxes.length,c=colliders.length;
     B('interiorOak',x,.06+.225,z,.45,.45,.45,0,true,false);
     B('interiorOak',x,.06+.42,z,.45,.065,.45);B('boneLinen',x,.06+.478,z,.40,.055,.40);
     for(const U of [-1,1])for(const V of [-1,1])B('darkOak',x+U*.18,.06+.20,z+V*.18,.035,.40,.035);
     B('interiorOak',x,.06+.69,z+.205,.45,.40,.045);rotate(a,c,x,z,e.yaw+n*Math.PI/2);if(i===2)libraryPlacements.push({id:d.id+':chair:'+n,room:d.id,kind:'outdoor-chair',x,z,boxIds:boxes.slice(a).map(b=>b.id),colliderIds:colliders.slice(c).map(b=>b.id)});
    }
    if(i===2&&d.id.endsWith('_B1')){for(const n of [-1,1]){const [x,z]=at(mid+n*1.6,v);plant(x,z,.06,1.4,n);}continue;}const [x,z]=at(d.start+1.32,v),a=boxes.length,c=colliders.length;B('interiorOak',x,.06+.47,z,.44,.045,.44,0,true).form='cylinder';B('darkOak',x,.06+.224,z,.075,.448,.075).form='cylinder';B('darkOak',x,.06+.023,z,.30,.046,.30).form='cylinder';if(i===2)libraryPlacements.push({id:d.id+':table',room:d.id,kind:'outdoor-table',x,z,boxIds:boxes.slice(a).map(b=>b.id),colliderIds:colliders.slice(c).map(b=>b.id)});
   }
   const zones=i===1?['Living room','Bedroom','Study','Reading area']:['Main Reading Room','Shared Workspace','Quiet Individual Study','Rear Reference Nook'],label=i===1?'First residential floor':'Residents library and workspace';
   roomPrograms.push({level:i,floor:y,label,zones,paint:'plaster',temperature:0xfff1dd});
   roomPolish.push({level:i,zones:['Hall',...zones],ceilingLightInset:.035,minClearHeadM:2.24,fixtureRole:'flush luminaires'});
   furnishedRooms.push({level:i,label,roles:zones,mainHallZ:[.685,3.115],floor:y});
   return;
  } else{
  const program=i===2
   ?{label:'Reading and work floor',zones:['Reading room','Shared workspace','Reference nook','Quiet study'],paint:'softLichen',temperature:0xfff1dd}
   :{label:'Residents’ commons',zones:['Communal Dining Room','Dry Pantry','Linen Store','Residents’ Lounge'],paint:'softClay',temperature:0xffe5c7};
  roomPrograms.push({level:i,floor:y,...program});
  const solid=(mat,x,z,w,h,d,dy=h/2)=>B(mat,x,dy,z,w,h,d,0,true);
  const s=(mat,x,z,w,h,d,dy=h/2,yaw=0)=>B(mat,x,dy,z,w,h,d,yaw);
  const groundedTable=(x,z,w,d,h=.745)=>emitTable(tableRecipe({width:w,depth:d,height:h}),x,z,solid,s);
  const books=(x,z,w,count,dy,orient=1)=>{
   for(let j=0;j<count;j++){
    const sz=(j%5)*.024+.144,xc=x+(j+.5-count/2)*w/count;
    s(['dustyBlue','cushion','runnerBinding','mountBoard'][j%4],xc,z,w/count-.008,sz,.112-(j%3)*.009,dy+sz*.5);
    s('paperEdge',xc,z+.056*orient,w/count-.015,.013,.008,dy+sz-.016);
   }
  };
  const timberChair=(x,z,dir,material='dustyBlue')=>{
   // The closed side is the chair back; front aligns with desk approach.
   const w=.462,d=.46;
   solid('darkOak',x,z,w,.115,d,.348);
   const seatPad=B(material,x,.429,z,w,.094,d);seatPad.radius=.025;seatPad.form='soft';
   for(const u of [-1,1])for(const v of [-1,1])s('darkOak',x+u*.192,z+v*.184,.039,.316,.040,.158);
   for(const x1 of [x-.198,x+.198])s('darkOak',x1,z+dir*.213,.035,.466,.037,.633);
   const backPad=B(material,x,.780,z+dir*.214,.454,.186,.065);backPad.radius=.018;backPad.form='soft';
  };
  const counter=(x,z,w,d,h,mat='darkOak')=>{
   solid(mat,x,z,w-.065,h-.10,d-.033,(h-.10)/2+.065);
   s(mat,x,z,w-.08,.075,d-.062,.038);
   s('lightTop',x,z,w+.014,.035,d+.019,h-.018);
   const N=Math.round(w/.56);
   for(let j=0;j<N;j++){
    const u=x-w/2+(j+.5)*w/N;
    s(mat,u,z-d*.5,.91*w/N,.615,.027,h*.47);
    s('satinNickel',u,z-d*.5-.019,.105,.017,.023,h*.66);
   }
  };
  const notice=(x,z,w,h,hy)=>{s('darkOak',x,z,w,h,.031,hy);s('mountBoard',x,z-.019,w-.044,h-.042,.009,hy);
   for(let j=0;j<6;j++){
    const X=x+(j%3-1)*w*.245,Y=hy+(Math.floor(j/3)-.50)*h*.38;
    s(['chalkQuilt','dustyBlue','softClay'][j%3],X,z-.026,w*.18,h*.26,.004,Y);
    s('satinNickel',X,z-.029,.014,.012,.009,Y+h*.10);
   }
  };
  if(i===3){
   const major=(room,kind,id,x,z,fn,size)=>{const a=boxes.length,c=colliders.length;fn();commonsPlacements.push({id:'L3:'+id,room,kind,x,z,size,boxIds:boxes.slice(a).map(b=>b.id),colliderIds:colliders.slice(c).map(b=>b.id)});};
   const lounge='Residents’ Lounge',linen='Linen Store',pantry='Dry Pantry',dining='Communal Dining Room';
   const topTable=(x,z,w,h)=>{B('interiorOak',x,h-.025,z,w,.05,w,0,true).form='cylinder';B('darkOak',x,(h-.05)/2,z,.09,h-.05,.09).form='cylinder';B('darkOak',x,.025,z,w*.5,.05,w*.5).form='cylinder';};
   const upholstered=(x,z,w,d,yaw,mat)=>{const a=boxes.length,c=colliders.length;box('darkOak',x,y+.42,z,w,.84,d,0,true,false);emitUpholsteredSeat({x,z,width:w,depth:d,back:1,fabric:mat,seatCount:w>2?3:1},B);for(const b of boxes.slice(a))if(b.material==='dustyBlue')b.material='softClay';if(yaw)rotate(a,c,x,z,yaw);};
   const textileShelf=(x,z,w,d,h,yaw=0)=>{const a=boxes.length,c=colliders.length;box('darkOak',x,y+h/2,z,w,h,d,0,true,false);B('darkOak',x,h/2,z-d/2+.022,w,h,.044);
    const N=Math.max(2,Math.round(w/.48)),rows=h>1.2?4:2;
    for(let j=0;j<=N;j++)B('interiorOak',x-w/2+j*w/N,h/2,z,.036,h,d);
    for(let k=0;k<=rows;k++)B('interiorOak',x,.06+k*(h-.09)/rows,z,w,.035,d);
    for(let j=0;j<N;j++)for(let k=0;k<rows;k++){const X=x-w/2+(j+.5)*w/N,Y=.078+k*(h-.09)/rows;for(let n=0;n<3;n++){const q=B(['chalkQuilt','boneLinen','cushion'][(j+k)%3],X,Y+.032+n*.061,z+.02,w/N-.09,.06,d*.67);q.form='soft';q.radius=.018;}}
    if(yaw)rotate(a,c,x,z,yaw);
   };
   const island=(x,z,w,d)=>{solid('interiorOak',x,z,w-.10,.85,d-.10,.425);const q=B('lightTop',x,.875,z,w,.05,d,0,true);q.radius=.012;for(let j=0;j<Math.round(w/.6);j++){const N=Math.round(w/.6),X=x+(j+.5-N/2)*w/N;B('boneLinen',X,.43,z-d/2+.04,w/N-.04,.75,.035);B('satinNickel',X,.69,z-d/2+.017,.11,.018,.025);}};
   // Preserve accepted six-seat dining table and shift storage away from sliding glazing.
   rug(-6.57,-4.45,4.09,3.28);
   major(dining,'dining-table','dining-table',-6.59,-4.42,()=>groundedTable(-6.59,-4.42,2.76,1.06),[2.76,.745,1.06]);
   for(const x of [-7.42,-6.60,-5.79])for(const n of [-1,1]){const z=-4.42+n*.93;major(dining,'dining-chair','dining-chair:'+x+':'+n,x,z,()=>timberChair(x,z,n,'boneLinen'));mug(x+.23,-4.42+n*.29,.745);}
   plant(-6.59,-4.42,.745,.82,2);
   const sbStart=boxes.length;
   major(dining,'sideboard','dining-sideboard',-11.475,-5.06,()=>{solid('darkOak',-11.475,-5.06,.433,.629,2.13,.382);s('darkOak',-11.475,-5.06,.401,.076,2.085,.038);s('lightTop',-11.470,-5.06,.467,.034,2.173,.710);for(const z of [-5.77,-5.06,-4.35]){s('darkOak',-11.242,z,.033,.510,.688,.375);s('satinNickel',-11.215,z,.024,.018,.118,.541);}});
   const fallback=boxes.slice(sbStart).map(b=>b.id);for(const n of [-1,1])batch05Slots.push({id:'L3:sideboard:'+n,asset:'A10-55-sideboard',position:[-11.475,y,-5.06+n*.535],size:[1.07,.727,.433],yaw:Math.PI/2,boxIds:fallback,replaceGroup:'b05-sideboard-pair'});
   lamp(-11.47,-5.68,.727,.7);plant(-11.46,-4.42,.727,.78,7);tallPlant(-10.75,-7.4);
   batch05Slots.push({id:'L3:wall-clock',asset:'A10-50-clock',position:[-9.45,y+1.88,.5405],size:[.045,.32,.32],yaw:Math.PI/2,shadow:false,boxIds:[]});
   major(dining,'storage','dining-east-storage',-11.35,-2.65,()=>cabinet(-11.35,-2.65,1.75,.35,1.1,Math.PI/2,false));
   // Pantry: 3.60x1.00 island, textile/food storage, two donor cupboard modules.
   major(pantry,'prep-counter','pantry-island',4.2,-4.45,()=>{island(4.2,-4.45,3.6,1);plant(5.48,-4.45,.9,.82,2);},[3.6,.9,1]);
   major(pantry,'shelf','pantry-north-shelf',5.65,-.15,()=>textileShelf(5.65,-.15,2.6,.42,.9,Math.PI));
   const pa=boxes.length;
   major(pantry,'tall-cabinet','pantry-west-cabinet',9.15,-1.4,()=>cabinet(9.15,-1.4,1.8,.45,1.84,-Math.PI/2,false));
   const pf=boxes.slice(pa).map(b=>b.id);for(const n of [-1,1])batch02Slots.push({id:'L3:pantry-cupboard:'+n,asset:'A10-29-cupboard',position:[9.15,y,-1.4+n*.45],size:[.90,1.84,.45],yaw:-Math.PI/2,boxIds:pf,replaceGroup:'pantry-cupboards'});
   major(pantry,'base-cabinet','pantry-base-east',.55,-6.9,()=>{const a=boxes.length;cabinet(.55,-6.9,2.4,.50,.88,Math.PI/2,false);for(const q of boxes.slice(a))if(q.material==='interiorOak')q.material='boneLinen';});
   major(pantry,'base-cabinet','pantry-base-south',5.55,-8.1,()=>{const a=boxes.length;cabinet(5.55,-8.1,1.15,.48,.88,0,false);for(const q of boxes.slice(a))if(q.material==='interiorOak')q.material='boneLinen';});
   // Lounge: reference west room, cream and clay seating, clear north access.
   rug(4.15,5.5,3.9,2.65);
   major(lounge,'sofa','lounge-sofa',4.15,6.22,()=>upholstered(4.15,6.22,2.67,.87,0,'boneLinen'));
   major(lounge,'armchair','lounge-cream-chair',6.25,4.65,()=>upholstered(6.25,4.65,.80,.78,Math.PI*.73,'boneLinen'));
   major(lounge,'armchair','lounge-clay-chair',2.6,5.1,()=>upholstered(2.6,5.1,.80,.78,-Math.PI*.73,'softClay'));
   major(lounge,'coffee-table','lounge-coffee-table',4.15,4.94,()=>{groundedTable(4.15,4.94,1.25,.62,.455);plant(4.40,4.94,.455,.7,4);book(3.85,4.94,.455);});
   for(const x of [2.45,5.87])major(lounge,'side-table','lounge-side:'+x,x,6.22,()=>{topTable(x,6.22,.43,.52);lamp(x,6.22,.52,.75);});
   major(lounge,'bookshelf','lounge-west-shelf',7.05,5.73,()=>cabinet(7.05,5.73,1.6,.36,1.75,Math.PI/2,true));
   major(lounge,'bookshelf','lounge-east-shelf',1.75,6.3,()=>cabinet(1.75,6.3,1.65,.36,1.75,-Math.PI/2,true));
   major(lounge,'low-cabinet','lounge-low-cabinet',3.05,3.51,()=>cabinet(3.05,3.51,1.5,.38,.65,Math.PI,true));
   tallPlant(6.85,7.9);
   // Linen store: rounded stacks and support, no loose inventory duplication.
   major(linen,'sorting-counter','linen-island',-6.65,5.75,()=>{island(-6.65,5.75,2.4,1);for(let j=0;j<4;j++){const q=B('chalkQuilt',-7.3,.93+j*.06,5.75,.43,.06,.33);q.form='soft';q.radius=.018;}},[2.4,.9,1]);
   major(linen,'shelf','linen-north-shelf',-3.65,8.02,()=>textileShelf(-3.65,8.02,2.85,.45,1.45,Math.PI));
   major(linen,'shelf','linen-east-shelf',-11.30,6.1,()=>textileShelf(-11.30,6.1,2.7,.44,1.9,Math.PI/2));
   major(linen,'shelf','linen-south-shelf',-8.1,3.52,()=>textileShelf(-8.1,3.52,2.5,.40,.85,0));
   // All four compact decks: two chairs and plant, no table. Door opening lane reserved.
   for(const d of balconies.filter(b=>b.level===3)){const e=d.edge,mid=(d.start+d.end)/2,v=-.80;
    for(const n of [-1,1]){const [x,z]=along(e,mid+n*1.55,v);major(d.id,'outdoor-chair',d.id+':chair:'+n,x,z,()=>{const a=boxes.length,c=colliders.length;box('interiorOak',x,y+.06+.24,z,.44,.48,.44,0,true,false);B('boneLinen',x,.06+.455,z,.41,.055,.41);for(const U of [-1,1])for(const V of [-1,1])B('darkOak',x+U*.17,.06+.20,z+V*.17,.035,.4,.035);B('interiorOak',x,.06+.68,z+.19,.44,.38,.045);rotate(a,c,x,z,e.yaw+n*Math.PI/2);});}
    const [x,z]=along(e,mid-.45,v);major(d.id,'outdoor-plant',d.id+':plant',x,z,()=>plant(x,z,.06,1.45,3));
   }
  }
  }
  // Exact wall and opening anchors, matching the existing partitions.
  const ceiling=i===3?2.99:3.0;
  // Apply floor-specific finishes to both faces of every interior partition and its header.
  if(i>1)for(const q of boxes)if(q.y>=y+.1&&q.y<y+3.08&&q.material==='plaster'&&q.w<12.1&&q.d<9.1)q.finishOverride=trimPaint;
  const skirting=(x,z,w,yaw=0)=>B('skirt',x,.047,z,w,.094,.017,yaw);
  for(const [x,z,w] of [[-9.6,.62,4.3],[-2.33,.62,7.4],[4.75,.62,4.70],[-8.8,3.18,5.65],[-.3425,3.18,7.585],[6.645,3.18,.89]]){
   for(const d of [-1,1])skirting(x,z+d*.0735,w);
  }
  for(const d of [-1,1])skirting(-.08+d*.0825,-3.99,9.02,Math.PI/2);
  for(const z of [-8.75,8.75])skirting(z<0?-2.65:0,z,z<0?18.36:23.42);
  skirting(-11.746,0,17.45,Math.PI/2);skirting(11.746,2.48,12.45,Math.PI/2);
  const jamb=(a,b,z,head,w=0.063)=>{
   // Cover the open end grain of the partition and finish the opening below the slab.
   for(const x of [a,b]){
    B('doorLiner',x,head/2,z,.035,head,.149);
    for(const e of [-1,1])B('skirt',x,head*.5+.009,z+e*.080,w,head+.018,.021);
   }
   B('doorLiner',(a+b)/2,head+.014,z,b-a+.055,.029,.151);
   B('plaster',(a+b)/2,(head+.03+3.08)/2,z,b-a,3.08-head-.03,.13,0,true).finishOverride=trimPaint;
   for(const e of [-1,1])B('skirt',(a+b)/2,head+.039,z+e*.080,b-a+.107,w,.021);
  };
  for(const [,a,b,z,head] of A10_UPPER_PORTALS)jamb(a,b,z,head);
  const side=(x,y,z,w,h,depth,mat='darkOak',yaw=0,solid=false)=>B(mat,x,y,z,w,h,depth,yaw,solid);
  const sconce=(x,z,side=1)=>{
   B('metal',x,1.90,z,.112,.18,.028);
   detail('metal',x,1.91,z+side*.079,.105,.184,.105,'cylinder');
   detail('lampShade',x,1.999,z+side*.079,.081,.012,.081,'cylinder');
   detail('lampShade',x,1.82,z+side*.079,.081,.012,.081,'cylinder');
  };
  for(const x of [-9.38,-4.18,3.47,6.18])sconce(x,.7005,1);
  for(const x of [-7.60,-.96,1.74])sconce(x,3.0995,-1);
  const fixture=(x,z)=>{
   const above=ceiling-.036;
   detail('metal',x,above+.012,z,.204,.036,.204,'cylinder');
   detail('lampShade',x,above-.013,z,.174,.016,.174,'cylinder');
  };
  for(const [x,z] of [[-8.3,1.85],[-2.8,1.85],[3.3,1.85],[-6.7,-4.25],[3.05,-4.45],[-2.3,5.78],[4.92,6.35]])fixture(x,z);
  const runnerZ=1.887,runnerX=-2.3,runnerW=13.35,runnerD=.95;
  for(const [x,z] of [[-10.5,2.62],[6.65,1.03]])tallPlant(x,z);
  for(const x of [-6.5,4.5]){const a=boxes.length;B('hallRunner',x,.008,runnerZ,2.7,.012,.85);commonsPlacements.push({id:'L3:runner:'+x,room:'Corridor',kind:'runner',x,z:runnerZ,boxIds:boxes.slice(a).map(b=>b.id),colliderIds:[]});}
  const art=(x,z,w,h,sign=1)=>{
   B('darkOak',x,1.58,z,w,h,.020);
   B('mountBoard',x,1.58,z+sign*.012,w-.041,h-.040,.005);
   B('printArt',x,1.58,z+sign*.016,w-.135,h-.127,.006).form='art';
  };
  art(-3.05,.699,.58,.45,1);art(4.60,3.101,.62,.46,-1);art(-9.36,3.101,.51,.39,-1);
  // Linen drapes mounted to the inner jambs of selected living and bedroom windows.
  for(const o of openings.filter(q=>q.level===i&&['S','N','SW'].includes(q.face))){
   const e=edges.find(v=>v.id===o.face),u=o.u,w=o.w,near=.38,top=Math.min(ceiling-.12,o.sill+o.height+.18),bottom=.085;
   const [tx,tz]=along(e,u,near);
   B('metal',tx,top+.036,tz,w+.22,.029,.029,e.yaw);
   for(const j of [-1,1]){
    const [a,z]=along(e,u+j*(w*.5+.064),.267);B('satinNickel',a,top+.033,z,.039,.04,.249,e.yaw);
    const small=Math.min(.55,w*.23),start=u+j*(w*.5-.07)-small/2;
    const rows=4,cols=14,v=[];
    for(let k=0;k<=rows;k++)for(let c=0;c<=cols;c++){
     const f=c/cols,r=k/rows,du=start+f*small+Math.sin(r*Math.PI)*.016*j,vv=near+.030*Math.cos(f*8*Math.PI)*(1.13+.19*r);
     const p=along(e,du,vv);v.push([p[0],y+bottom+(top-bottom)*r-.011*Math.sin(f*5*Math.PI)*(1-r)**4,p[1]]);
    }
    for(let k=0;k<rows;k++)for(let c=0;c<cols;c++){
     const q=k*(cols+1)+c;tri('blueDrape',[v[q],v[q+1],v[q+cols+1]]);tri('blueDrape',[v[q+1],v[q+cols+2],v[q+cols+1]]);
    }
    // Narrow sheer panel alongside, not over the centre of any operable opening.
    const su=u+j*(w*.5-small*.80),sw=Math.min(.24,w*.12),sv=[];for(let row=0;row<=3;row++)for(let col=0;col<=8;col++){const f=col/8,p=along(e,su+(f-.5)*sw,.345+.013*Math.cos(f*Math.PI*6));sv.push([p[0],y+bottom+(top-bottom)*row/3,p[1]]);}for(let row=0;row<3;row++)for(let col=0;col<8;col++){const q=row*9+col;tri('linenDrape',[sv[q],sv[q+1],sv[q+9]]);tri('linenDrape',[sv[q+1],sv[q+10],sv[q+9]]);}
   }
  }
  // Built-in low oak storage. Shelves meet two side gables; nothing blocks the window.
  if(i===1){
  const lowX=1.70,lowZ=7.82,lowW=1.46,lowD=.34;
  side(lowX,.052,lowZ,lowW-.06,.104,lowD-.04);
  side(lowX,.370,lowZ,lowW,.59,lowD,'darkOak',0,true);
  side(lowX,.675,lowZ,lowW+.028,.035,lowD+.022);
  for(const j of [-1,1]){
   side(lowX+j*.34,.381,lowZ-.177,.656,.48,.03);
   side(lowX+j*.34,.512,lowZ-.196,.103,.026,.018,'satinNickel');
  }
  for(let j=0;j<3;j++)side(lowX-.43,.706+j*.025,lowZ,.265-j*.037,.023,.187,j%2?'dustyBlue':'cushion',.11-j*.08);
  // Furnish the room that was empty on the right: desk and an upholstered reading chair.
  rug(4.86,6.48,2.72,2.41);
  side(4.91,.724,8.02,1.89,.058,.61,'interiorOak',0,true);
  for(const x of [4.06,5.76])for(const z of [7.785,8.255])side(x,.35,z,.049,.70,.041);
  side(4.91,.682,7.75,1.80,.083,.064);
  side(5.57,.770,7.96,.255,.028,.179,'dustyBlue');
  side(5.63,.802,7.91,.154,.018,.133,'mountBoard',.12);
  side(4.41,.784,8.13,.15,.05,.16,'ceramicMat');
  side(4.41,.908,8.13,.023,.214,.023,'satinNickel');
  B('lampShade',4.41,1.039,8.13,.143,.131,.148).form='shade';plant(5.52,8.14,.753,.68,9);
  seat(4.88,7.14,.74,.69,-1);
  // Low, wall-side linen chest; no visual clutter in the walkway or stair landing.
  side(6.87,.32,5.44,.37,.63,1.12,'darkOak',0,true);
  side(6.86,.651,5.44,.40,.050,1.16,'interiorOak');
  for(let j=0;j<2;j++){
   side(6.676,.38,5.17+j*.54,.025,.48,.51);
   side(6.651,.515,5.17+j*.54,.034,.018,.110,'satinNickel');
  }
  const loungeShelf={x:-10.48,z:.362,w:1.72,d:.345};
  side(loungeShelf.x,1.003,loungeShelf.z,loungeShelf.w,2.005,loungeShelf.d,'darkOak',0,true);
  for(const j of [-1,1])side(loungeShelf.x+j*.866,1.005,loungeShelf.z,.05,2.01,.355,'interiorOak');
  for(let row=0;row<4;row++){
   const top=.24+.428*row;
   side(loungeShelf.x,top,loungeShelf.z-.083,1.682,.036,.405,'interiorOak');
   for(let j=0;j<6;j++){
    const h=.15+.045*((3*row+j*2)%4),x=loungeShelf.x-.72+j*.119;
    side(x,top+.018+h/2,loungeShelf.z-.259,.061+(j%2)*.021,h,.119,['dustyBlue','runnerBinding','mountBoard','cushion'][j%4]);
   }
  }
  }
  // Covered existing corridor: every light is wall or ceiling supported.
  roomPolish.push({level:i,zones:['Hall',...(roomPrograms.find(v=>v.level===i)?.zones??['Living room','Bedroom','Reading room','Study'])],ceilingLightInset:.036,minClearHeadM:2.22,fixtureRole:'wall sconces and flush luminaires'});
  const sp=roomPrograms.find(v=>v.level===i);furnishedRooms.push({level:i,label:sp?.label??'Furnished apartment floor',roles:sp?.zones??['sitting room','bedroom','reading room','study'],mainHallZ:[.82,2.94],floor:y});
 }
 for(let i=1;i<=3;i++)fit(i);
 // Continuous side top rails and independent collision-only guarding, with
 // stable new IDs after all existing authored fit-out descriptors.
 for(const d of balconies){const e=d.edge;for(const u of [d.start+.07,d.end-.07]){const [x,z]=along(e,u,-d.depth/2);box('metal',x,d.floor+1.064,z,.055,.048,d.depth-.13,e.yaw);colliders.push({id:'COL_'+d.id+'_SIDE_'+(u<d.u?'A':'B'),material:'metal',x,y:d.slabY+.52,z,w:.06,h:1.04,d:d.depth-.06,yaw:e.yaw});}const [x,z]=along(e,(d.start+d.end)/2,-d.depth+.07);colliders.push({id:'COL_'+d.id+'_FRONT',material:'metal',x,y:d.slabY+.52,z,w:d.end-d.start,h:1.04,d:.08,yaw:e.yaw});}
 for(const o of boxes)if(o.y>=3.8&&['upholstery','mutedFabric','cushion','bedRunner','rug'].includes(o.material))o.radius??=Math.max(o.w,o.h,o.d)<.25?0:Math.min(o.material==='rug'?.004:.032,o.h*.22);
 for(const o of boxes)if(o.y>=3.8&&['interiorOak','darkOak','doorLiner'].includes(o.material)&&Math.min(o.w,o.h,o.d)>.085&&Math.max(o.w,o.h,o.d)>.35&&Math.max(o.w,o.h,o.d)<3)o.radius??=Math.min(.012,Math.min(o.w,o.h,o.d)*.18);
 for(const f of floors)if(f.y>=3.59&&f.y<13)f.finish='boardFloor';
 for(const [id,x,z] of [['BAKERY_DISPLAY',-7,-7.75],['PHARMACY_DISPLAY',4.6,-7.75],['STAIR_BOTTOM',.01,3.05]])sockets['SOCKET_A10_'+id]={position:[x,.02,z],kind:'fit-out'};
 for(let l=1;l<=3;l++)sockets['SOCKET_A10_FLOOR_SWITCH_'+l]={position:[6.18,layout.levels[l]+1.18,.695],kind:'floor-light-switch'};
 const mxViews=[{"id":"R01","from":[10.45,1.65,2.08],"to":[10.45,1.85,5.4]},{"id":"R02","from":[10.57,1.67,2.89],"to":[10.57,2,6.45]},{"id":"R03","from":[10.57,3.55,7.16],"to":[8.56,3.62,6.2]},{"id":"R04","from":[8.56,5.45,2.755],"to":[4.6,5.35,1.88]},{"id":"R05","from":[3.1,1.65,-7.8],"to":[6.5,1.4,-4.1]},{"id":"R06","from":[6.35,1.65,5.78],"to":[4.3,1.25,7.65]},{"id":"R07","from":[-6.81,1.65,-8.14],"to":[-6.8,1.3,1.15]},{"id":"R08","from":[-6.9,1.65,2.4],"to":[-8.65,1.4,4.55]},{"id":"R09","from":[6.1,5.45,1.9],"to":[-5.8,5.38,1.9]},{"id":"R10","from":[-6.63,5.45,-0.21],"to":[-3.42,4.5,-5.15]},{"id":"R11","from":[1.9,5.45,-0.21],"to":[1.29,4.65,-5.55]},{"id":"R12","from":[-5.05,5.45,3.95],"to":[-2.3,4.5,6.05]},{"id":"R13","from":[4.78,5.45,4.39],"to":[4.95,4.9,7.73]},{"id":"R14","from":[6.1,8.65,1.9],"to":[-5.8,8.58,1.9]},{"id":"R15","from":[-6.61,8.65,-0.31],"to":[-6.82,8.01,-5.5]},{"id":"R16","from":[1.9,8.65,-0.21],"to":[4.68,7.8,-6.5]},{"id":"R17","from":[-5.05,8.65,3.95],"to":[-2.3,7.6,6.05]},{"id":"R18","from":[4.78,8.65,4.39],"to":[4.85,7.75,8.04]},{"id":"R19","from":[6.1,11.85,1.9],"to":[-5.8,11.78,1.9]},{"id":"R20","from":[-6.61,11.85,-0.31],"to":[-6.59,11,-4.42]},{"id":"R21","from":[1.9,11.85,-0.21],"to":[5.94,11.1,-5.43]},{"id":"R22","from":[-5.05,11.85,3.95],"to":[-2.42,10.9,5.66]},{"id":"R23","from":[4.78,11.85,4.39],"to":[4.85,11.1,8.04]}];
 const stairViews={R01:[[.01,1.65,2.08],[.01,1.85,5.4]],R02:[[.01,1.67,2.89],[.01,2,6.45]],R03:[[.01,3.55,7.16],[-2,3.62,6.2]],R04:[[-2,5.45,2.755],[4.6,5.35,1.88]],R05:[[-5.4,1.65,-7.8],[-7,1.4,-4.1]],R06:[[-5.4,1.65,5.78],[-5,1.25,7.65]],R07:[[4.5,1.65,-8.14],[5,1.3,1.15]],R08:[[4.5,1.65,2.4],[3.9,1.4,6.5]]};for(const v of mxViews)if(stairViews[v.id]){[v.from,v.to]=stairViews[v.id];}
 const firstViews={R09:[[6.1,5.45,1.9],[-5.8,5.38,1.9]],R10:[[-4.3,5.45,-.55],[-7.6,4.55,-3.9]],R11:[[4.0,5.45,-.55],[3,4.55,-3.5]],R12:[[-4.3,5.45,3.9],[-7.3,4.55,5.55]],R13:[[2.0,5.45,3.85],[4.1,4.55,6.65]]};for(const v of mxViews)if(firstViews[v.id]){[v.from,v.to]=firstViews[v.id];}
 const libraryViews={R14:[[6.1,8.65,1.9],[-5.8,8.58,1.9]],R15:[[-4.3,8.65,-.55],[-7.6,7.75,-3.9]],R16:[[4.0,8.65,-.55],[4,7.75,-3.7]],R17:[[-4.3,8.65,3.9],[-7.3,7.75,5.55]],R18:[[2.0,8.65,3.85],[4.1,7.75,6.65]]};for(const v of mxViews)if(libraryViews[v.id]){[v.from,v.to]=libraryViews[v.id];}
 const commonsViews={R22:[[-5.05,11.85,3.95],[-6.65,11.1,5.75]],R23:[[4.78,11.85,3.85],[4.15,10.9,6.22]]};for(const v of mxViews)if(commonsViews[v.id]){[v.from,v.to]=commonsViews[v.id];}
 const roomTopology=buildA10RoomTopology({layout,roomPolish,firstFloorPlan});
 const navigationTopology=buildA10NavigationTopology({layout,roomTopology,doors,treads,stairLandings,shaft,firstFloorPlan,interiorDoors});
 // Namespace donor and fallback placement IDs: no change to canonical instance IDs.
 const roomPlacementOwnership=assignA10ProgramSlots(roomTopology,[...hvrSlots.map(s=>({...s,id:'hvr:'+s.id})),...batch02Slots.map(s=>({...s,id:'b02:'+s.id})),...batch05Slots.map(s=>({...s,id:'b05:'+s.id}))]);
 const allDoors=[...doors,...interiorDoors];
 // Whole-building movable glazing broadphase includes the complete swing/slide
 // envelope, with conservative margin for rotated capsule-inflated boxes.
 const circleBounds=(x,z,r)=>[x-r,x+r,z-r,z+r];
 const doorBroadphase=buildPlanIndex(allDoors,d=>{const [x,z]=doorPoint(d,0,.145);return circleBounds(x,z,d.width+.05);},{margin:.40});
 const balconyBroadphase=buildPlanIndex(balconies,d=>{const [x,z]=along(d.edge,d.u,.14);return circleBounds(x,z,d.width+.25);},{margin:.40});
 // Shared support/headroom index. The largest normal capsule radius is
 // .28; support's tread/landing tolerances are smaller than this margin.
 const stairBounds=b=>[b.x-b.w/2,b.x+b.w/2,b.z-b.d/2,b.z+b.d/2];
 const treadBroadphase=buildPlanIndex(treads,stairBounds,{cell:1.25,margin:.28});
 const landingBroadphase=buildPlanIndex(stairLandings,stairBounds,{cell:1.25,margin:.28});
 const balconySupportBroadphase=buildPlanIndex(balconies,d=>{
  const corners=[along(d.edge,d.start,-d.depth),along(d.edge,d.end,-d.depth),along(d.edge,d.openingStart,W),along(d.edge,d.openingEnd,W),along(d.edge,d.start,0),along(d.edge,d.end,0)];
  return [Math.min(...corners.map(p=>p[0])),Math.max(...corners.map(p=>p[0])),Math.min(...corners.map(p=>p[1])),Math.max(...corners.map(p=>p[1]))];
 },{margin:.04});
 const collisionBroadphase=buildPlanIndex(colliders,b=>{const c=Math.abs(Math.cos(b.yaw)),s=Math.abs(Math.sin(b.yaw)),dx=(b.w*c+b.d*s)/2,dz=(b.w*s+b.d*c)/2;return [b.x-dx,b.x+dx,b.z-dz,b.z+dz];});
 return {id:layout.id,seed,architecture:a10Blueprint,roofVertices,boxes:boxes.filter(b=>!retired.has(b)),tris,floors,colliders,collisionBroadphase,treadBroadphase,landingBroadphase,balconySupportBroadphase,doors,interiorDoors,allDoors,doorBroadphase,balconyBroadphase,balconies,signs,treads,land,top,stairRailRuns,stairLevels,stairLandings,shaft,furnishedRooms,roomPolish,roomPrograms,roomTopology,navigationTopology,roomPlacementOwnership,libraryPlacements,commonsPlacements,openings,sockets,hvrSlots,batch02Slots,batch05Slots,mxViews};
}
function inBox(x,z,b,r){
 const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw||0),s=Math.sin(b.yaw||0);
 const a=Math.max(0,Math.abs(c*dx-s*dz)-b.w/2),e=Math.max(0,Math.abs(s*dx+c*dz)-b.d/2);return a*a+e*e<r*r;
}
export function canOccupy(m,x,y,z,angles=new Map(),r=.28,h=1.75){
 for(const b of (r<=.28&&m.collisionBroadphase?m.collisionBroadphase.at(x,z):m.colliders))if(!(b.walkThreshold&&b.y+b.h/2<=y+.205)&&b.y+b.h/2>y+.03&&b.y-b.h/2<y+h&&inBox(x,z,b,r))return false;
 for(const d of (r<=.28?m.doorBroadphase?.at(x,z):null)??m.allDoors??m.doors){if(d.y+d.height<=y||d.y>=y+h)continue;
  const [a,b]=doorPoint(d,0,.145),ang=d.edge.yaw-(angles.get(d.id)||0),[x1,z1]=[a+Math.cos(ang)*d.width/2,b-Math.sin(ang)*d.width/2];
  if(inBox(x,z,{x:x1,z:z1,w:d.width,d:.065,yaw:ang},r))return false;
 }
 for(const d of (r<=.28?m.balconyBroadphase?.at(x,z):null)??m.balconies??[]){if(d.y+d.height<=y||d.y>=y+h)continue;const p=Math.max(0,Math.min(d.travel,angles.get(d.id)||0));
  for(const [u,v] of [[d.u-d.width/2,.10],[d.u+d.width/2-p,.18]]){const [X,Z]=along(d.edge,u,v);if(inBox(x,z,{x:X,z:Z,w:d.width,d:.065,yaw:d.edge.yaw},r))return false;}
 }
 return true;
}
export function supportAt(m,x,z,y){
 const inside=co(x,z,.005),f=m.shaft,hole=x>f.x0&&x<f.x1&&z>f.z0&&z<f.z1;
 let out=inside?layout.levels[0]:-Infinity;
 if(inside&&!hole)for(const floor of layout.levels)if(floor<=y+.205)out=Math.max(out,floor);
 for(const d of m.balconySupportBroadphase?.at(x,z)??m.balconies??[]){const [u,v]=balconyUV(d,x,z);if(d.slabY<=y+.205&&u>=d.start&&u<=d.end&&v>=-d.depth&&v<=0)out=Math.max(out,d.slabY);if(d.floor+d.sill<=y+.205&&u>=d.openingStart&&u<=d.openingEnd&&v>=-.035&&v<=W)out=Math.max(out,d.floor+d.sill);}
 for(const b of m.treadBroadphase?.at(x,z)??m.treads)if(Math.abs(x-b.x)<=b.w/2+.018&&Math.abs(z-b.z)<=b.d/2+.027&&b.y<=y+.205)out=Math.max(out,b.y);
 for(const b of m.landingBroadphase?.at(x,z)??m.stairLandings)if(Math.abs(x-b.x)<=b.w/2+.015&&Math.abs(z-b.z)<=b.d/2+.024&&b.y<=y+.205)out=Math.max(out,b.y);
 return out;
}
export function slabHeadroom(m,x,y,z,radius=.28){
 if(!co(x,z,-radius))return Infinity;
 const f=m.shaft,inHole=x-radius>=f.x0&&x+radius<=f.x1&&z-radius>=f.z0&&z+radius<=f.z1;
 let h=Infinity;
 for(const slab of m.floors)if(slab.y>y+.035&&(!slab.holes.length||!inHole))h=Math.min(h,slab.y-y);
 for(const l of (radius<=.28?m.landingBroadphase?.at(x,z):null)??m.stairLandings){
   if(l.y-l.thickness<=y+.035)continue;
   if(inBox(x,z,l,radius))h=Math.min(h,l.y-l.thickness-y);
 }
 for(const t of (radius<=.28?m.treadBroadphase?.at(x,z):null)??m.treads)if(t.y-t.thickness>y+.035&&inBox(x,z,t,radius))h=Math.min(h,t.y-t.thickness-y);
 return h;
}
export function permitsLanding(x,y,z,supported){
 return !(y>.42&&co(x,z,-.13)&&supported<y-.225);
}

// Resolve a developer inspection eye against the authoritative walk-support model.
// No gameplay teleport, save mutation, or collision bypass; fail closed when no safe pose exists.
export function resolveMXView(m,v,extraClear=()=>true,{maxOffset=1.45}={}){
 const [x,y,z]=v.from,feet=y-1.65,base=layout.levels.filter(q=>q<=feet+.21).at(-1)??0;
 const candidates=[[0,0]];
 for(let r=.15;r<=maxOffset+.001;r+=.15)for(let i=0;i<16;i++){const a=i*Math.PI/8;candidates.push([Math.cos(a)*r,Math.sin(a)*r]);}
 for(const [dx,dz] of candidates){const X=x+dx,Z=z+dz,Y=supportAt(m,X,Z,feet);
  if(!co(X,Z,.29)||!Number.isFinite(Y)||Math.abs(Y-feet)>.225||Y<base-.225||!canOccupy(m,X,Y,Z)||slabHeadroom(m,X,Y,Z)<1.75||!extraClear(X,Y,Z))continue;
  return {...v,from:[X,Y+1.65,Z],offset:Math.hypot(dx,dz),support:Y};
 }return null;
}
// Flood fill the actual upper-floor capsule walkability, checking both orthogonal
// transitions for diagonals (we use cardinal adjacency here). Grid evidence only.
export function auditMXRoutes(m,{step=.20}={}){
 const results=[];
 for(const y of layout.levels.slice(1)){
  const starts=y<=7?[[-4.4,-.25],[3.9,-.25],[-4.4,3.8],[2.15,3.8]]:[[-6.74,-.25],[1.88,-.25],[-5.05,3.8],[4.8,3.8]],angles=new Map((m.interiorDoors??[]).map(d=>[d.id,Math.PI/2]));
  const w=Math.round(24/step)+1,d=Math.round(18/step)+1,mask=new Uint8Array(w*d),seen=new Uint8Array(w*d),queue=new Int32Array(w*d);
  const xy=(i,j)=>[-12+i*step,-9+j*step],idx=(x,z)=>Math.round((z+9)/step)*w+Math.round((x+12)/step);
  for(let j=0;j<d;j++)for(let i=0;i<w;i++){const [x,z]=xy(i,j);if(co(x,z,.29)&&Math.abs(supportAt(m,x,z,y)-y)<.04&&canOccupy(m,x,y,z,angles)&&slabHeadroom(m,x,y,z)>=1.75)mask[j*w+i]=1;}
  let head=0,tail=0;const start=idx(6,1.88);if(mask[start]){queue[tail++]=start;seen[start]=1;}
  while(head<tail){const q=queue[head++],i=q%w,j=Math.floor(q/w);for(const [di,dj] of [[1,0],[-1,0],[0,1],[0,-1]]){const I=i+di,J=j+dj;if(I<0||J<0||I>=w||J>=d)continue;const n=J*w+I;if(!mask[n]||seen[n])continue;const [x,z]=xy(i+di*.5,j+dj*.5);if(!canOccupy(m,x,y,z,angles)||Math.abs(supportAt(m,x,z,y)-y)>.04||slabHeadroom(m,x,y,z)<1.75)continue;seen[n]=1;queue[tail++]=n;}}
  const targets=starts.map(([x,z])=>({x,z,reachable:!!seen[idx(x,z)]}));const disconnected=[];for(let q=0;q<mask.length;q++)if(mask[q]&&!seen[q])disconnected.push(xy(q%w,Math.floor(q/w)).map(v=>Math.round(v*100)/100));results.push({floor:y,walkable:mask.reduce((a,b)=>a+b,0),reachable:tail,targets,disconnected});
 }return results;
}

// Numeric audit of the generated shell. This reports actual descriptors and
// separately records intentional/noncompliant finish or gameplay limitations.
export function auditA10Blueprint(m){
 const polygon=layout.footprint,area=Math.abs(polygon.reduce((s,p,i)=>{const q=polygon[(i+1)%polygon.length];return s+p[0]*q[1]-q[0]*p[1];},0))/2;
 const expected=edges.flatMap((e,i)=>layout.levels.flatMap((y,L)=>(L===3?commonsUpper:L?firstUpper:ground)[i].map(([u,w,kind])=>{const [sill,top]=heights[!L?(kind==='door'?'groundDoor':'groundWindow'):(kind==='balcony'?'balcony':'upperWindow')];return {face:e.id,level:L,u,w,kind,sill,height:top-sill};})));
 let maxCenter=0,maxWidth=0,maxHeight=0,missing=0;for(const o of expected){const a=m.openings.find(q=>q.face===o.face&&q.level===o.level&&Math.abs(q.u-o.u)<.01);if(!a||a.kind!==o.kind){missing++;continue;}maxCenter=Math.max(maxCenter,Math.abs(a.u-o.u));maxWidth=Math.max(maxWidth,Math.abs(a.w-o.w));maxHeight=Math.max(maxHeight,Math.abs(a.sill-o.sill),Math.abs(a.height-o.height));}
 const walls=m.boxes.filter(b=>b.shellWall),roof=m.tris.filter(t=>t.material==='slate'),signedProjected=roof.reduce((s,t)=>{const [a,b,c]=t.p;return s+((b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2]))/2;},0);
 const eaveArea=Math.abs(roofEaves.reduce((s,p,i)=>{const q=roofEaves[(i+1)%roofEaves.length];return s+p[0]*q[1]-q[0]*p[1];},0))/2;
 const maxWallError=Math.max(...walls.map(b=>Math.abs(b.d-W))),roofY=roof.flatMap(t=>t.p.map(p=>p[1])),slabTops=m.floors.slice(0,4).map(f=>f.y+f.h);
 const pass=area===419.5&&missing===0&&m.openings.length===expected.length&&maxCenter<=.01&&maxWidth<=.005&&maxHeight<=.005&&maxWallError<=.005&&Math.abs(signedProjected-eaveArea)<1e-8&&Math.max(...roofY)===layout.ridge&&Math.min(...roofY)===layout.eave&&slabTops.every((y,i)=>Math.abs(y-layout.levels[i])<=.005);
 return {status:pass?'SHELL_SCHEDULE_PASS':'FAIL',footprint:polygon,area,edgeLengths:edges.map(e=>[e.id,e.len]),levels:layout.levels,slabTops,groundFinishDatum:layout.levels[0],groundStructuralTop:slabTops[0],wallThickness:W,maxWallError,openingCount:m.openings.length,doorCount:m.doors.length,balconyGlazingCount:m.openings.filter(o=>o.kind==='balcony').length,operableBalconies:m.balconies.length,maxCenter,maxWidth,maxHeight,missing,roof:{vertices:m.roofVertices,eaveArea,projectedArea:signedProjected,triangles:roof.length,minY:Math.min(...roofY),maxY:Math.max(...roofY),ridgeLength:roofRidge[1][0]-roofRidge[0][0]},limitations:['Ground structural slab is recessed 4 mm beneath Y=0 finished-floor datum','Balcony sliding leaves and guarding require integrated live traversal acceptance','Shell audit does not certify visual realism, live gameplay, or hardware FPS']};
}


// Evidence-only schedule: use structural cells, not guessed blueprint labels.
// Recessed balconies are inside the envelope but not interior rooms.
// Clip the actual recess/shaft rectangles against each zone, rather than
// subtracting a full shaft from a corridor that only partly overlaps it.
const scheduleArea=p=>p.length<3?0:Math.abs(p.reduce((n,q,i)=>{const r=p[(i+1)%p.length];return n+q[0]*r[1]-q[1]*r[0];},0))/2;
function scheduleClip(p,axis,bound,sign){const out=[];for(let i=0;i<p.length;i++){const a=p[i],b=p[(i+1)%p.length],u=sign*(a[axis]-bound),v=sign*(b[axis]-bound);if(u<=0)out.push(a);if((u<0&&v>0)||(u>0&&v<0)){const t=u/(u-v);out.push([a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t]);}}return out;}
function rectangleIntersectionArea(p,x0,z0,x1,z1){for(const [a,b,s] of [[0,x0,-1],[0,x1,1],[1,z0,-1],[1,z1,1]])p=scheduleClip(p,a,b,s);return scheduleArea(p);}
export function auditA10Reconciliation(m){
 const shell=auditA10Blueprint(m),levels=layout.levels.map((datum,level)=>{
  const decks=m.balconies.filter(d=>d.level===level),recesses=decks.filter(d=>d.recessed).map(d=>{const q=[balconyPoint(d,d.start,-d.depth),balconyPoint(d,d.end,0)];return [Math.min(q[0][0],q[1][0]),Math.min(q[0][1],q[1][1]),Math.max(q[0][0],q[1][0]),Math.max(q[0][1],q[1][1])];});
  const rooms=m.navigationTopology.nodes.filter(n=>n.level===level&&n.polygon).map(n=>{
   const raw=scheduleArea(n.polygon),shaft=level?rectangleIntersectionArea(n.polygon,m.shaft.x0,m.shaft.z0,m.shaft.x1,m.shaft.z1):0,recess=recesses.reduce((a,r)=>a+rectangleIntersectionArea(n.polygon,...r),0);
   return {id:n.id,label:n.label,polygon:n.polygon,structuralZoneArea:raw,shaftOverlap:shaft,recessOverlap:recess,netZoneArea:Math.max(0,raw-shaft-recess)};
  });
  const openings=m.openings.filter(o=>o.level===level).map((o,i)=>({...o,registerId:'L'+level+':'+o.face+':'+o.u,worldCenter:worldPoint(...(()=>{const [x,z]=along(edges.find(e=>e.id===o.face),o.u,o.recess??0);return [x,datum+o.sill+o.height/2,z,0]})())}));
  const doors=m.allDoors.filter(d=>d.y>=datum&&d.y<(layout.levels[level+1]??layout.eave)).map(d=>({id:d.id,kind:d.interior?'interior':'exterior',leafWidth:d.width,leafHeight:d.height,base:d.y,hinge:doorPoint(d,0,.145)}));
  return {level,datum,structuralGrossArea:shell.area,shaftArea:level?(m.shaft.x1-m.shaft.x0)*(m.shaft.z1-m.shaft.z0):0,rooms,netScheduledZoneArea:rooms.reduce((n,r)=>n+r.netZoneArea,0),balconies:decks.map(d=>({id:d.id,recessed:d.recessed,width:d.end-d.start,depth:d.depth,area:(d.end-d.start)*d.depth,openingWidth:d.openingEnd-d.openingStart,slideTravel:d.travel})),openings,doors};
 });
 const angles=new Map(m.allDoors.map(d=>[d.id,Math.PI/2]));for(const d of m.balconies)angles.set(d.id,d.travel);
 const balconyApproaches=m.balconies.map(d=>{let total=0,clear=0;for(let u=d.u+.32;u<d.openingEnd-.32;u+=.04){total++;let prev=d.floor,ok=true;for(let v=.6;v>=-d.depth+.40;v-=.04){const [x,z]=balconyPoint(d,u,v),y=supportAt(m,x,z,prev);if(!Number.isFinite(y)||Math.abs(y-prev)>.225||!canOccupy(m,x,y,z,angles)||slabHeadroom(m,x,y,z)<1.75){ok=false;break;}prev=y;}if(ok)clear++;}return {id:d.id,clear,total};});
 return {shell,shaft:m.shaft,levels,stairFlights:m.stairLevels.map((r,i)=>({...r,landings:m.stairLandings.filter(l=>l.storey===i),minTreadHeadroom:Math.min(...m.treads.filter(t=>t.storey===i).map(t=>slabHeadroom(m,t.x,t.y,t.z)))})),balconyApproaches,limitations:['Net structural zone estimates exclude overlapping shaft/recess areas; not surveyed usable room area, not furniture-subtracted, and open rear circulation is not fully partitioned.','Opening center coordinates are local datum transformed with pad=0; actual installed elevation includes terrain pad.','Balcony sample lines use opened doors and authoritative query geometry; not live traversal.']};
}

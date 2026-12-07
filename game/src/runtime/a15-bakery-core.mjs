/* Ridgeway Bakery: fixtures inside A10; no extra shell, storefront or runtime. */
export function buildBakery(seed=840115){
 const boxes=[],solids=[],sockets={};let s=seed>>>0;
 const rng=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 const b=(id,mat,x,y,z,w,h,d,solid=false)=>{const q={id:'VIS_A15_'+id,mat,x,y,z,w,h,d};boxes.push(q);if(solid)solids.push(q);};
 const wood=(id,x,y,z,w,h,d)=>b(id,'oak',x,y,z,w,h,d);
 const cab=(id,x,z,w,d,h)=>{b(id,'oak',x,h*.48,z,w,h*.94,d,true);b(id+'_toe','walnut',x,.052,z,w-.03,.105,d-.045);b(id+'_countertop','limestone',x,h-.014,z,w+.04,.038,d+.035);for(let o=x-w/2+.18;o<x+w/2-.12;o+=.46){
  wood(id+'_panel',o,h*.42,z-d*.5-.01,.33,h*.56,.023);b(id+'_pull','bronze',o,h*.61,z-d*.5-.033,.10,.016,.021);
 }};
 const counterStart=boxes.length;
 cab('pastry_case',6.47,-4.12,3.14,.77,.83);
 cab('till',8.44,-4.12,.71,.77,1.01);cab('accessible_counter',9.36,-4.12,1.13,.77,.825);
 b('counter_plinth','walnut',7.64,.053,-4.12,5.48,.083,.76);
 for(const x of [5.15,6.04,6.93,7.82]){b('case_panel_rail','walnut',x,.41,-4.514,.69,.035,.016);b('case_panel_stile','walnut',x-.35,.405,-4.514,.026,.55,.016);}
 for(const z of [-4.41,-3.80])for(const x of [4.94,6.46,7.99])b('case_frame','steel',x,1.11,z,.027,.54,.030);
 for(const y of [.95,1.10,1.27]){
  b('glazed_deck','glass',6.47,y,-4.105,3.09,.011,.57);
  for(let i=0;i<5;i++){const x=5.07+i*.554;b('empty_tray','steel',x,y+.025,-4.115,.435,.023,.396);
   for(const z of [-4.31,-3.92])b('rolled_lip','steel',x,y+.042,z,.438,.025,.012);
   for(const a of [-.211,.211])b('rolled_lip','steel',x+a,y+.042,-4.115,.014,.025,.39);}
 }
 b('case_front_pane','glass',6.47,1.096,-4.426,3.07,.494,.012);
 b('case_top','glass',6.47,1.375,-4.105,3.065,.012,.622);
 // Seat the transparent display panes in real continuous joints rather than painting trim over the glass.
 for(const z of [-4.432,-3.801]){b('glazing_gasket','rubber',6.47,.845,z,3.075,.016,.018);b('glazing_gasket','rubber',6.47,1.351,z,3.075,.012,.012);}
 for(const x of [4.937,8.003])b('glazing_gasket_corner','bronze',x,1.111,-4.432,.013,.505,.013);
 b('quiet_bag_stack','paper',8.37,1.03,-4.07,.22,.034,.15);
 
 for(const x of [4.934,8.005])b('case_side','glass',x,1.096,-4.105,.011,.494,.626);
 for(let i=0;i<45;i++)b('case_louver','steel',5.15+i*.06,.765,-4.516,.018,.057,.015);
 b('pos_foot','rubber',8.46,1.04,-4.10,.27,.053,.18);b('pos_stand','rubber',8.47,1.18,-4.09,.076,.25,.094);
 b('pos_back','rubber',8.46,1.39,-4.14,.34,.264,.043);b('pos_screen','screen',8.46,1.39,-4.113,.313,.231,.008);
 b('drawer_station','steel',8.44,.914,-4.12,.53,.14,.45);
 sockets.SOCKET_A15_DRAWER={position:[8.44,.91,-3.89]};sockets.SOCKET_A15_POWER={position:[3.12,1.18,-8.12]};
 for(const q of boxes.slice(counterStart)){q.x-=14.25;q.z+=5;}
 sockets.SOCKET_A15_DRAWER.position=[-5.81,.91,1.11];sockets.SOCKET_A15_POWER.position=[-4.55,1.18,-8.12];
 for(const [x,z,w,d] of [[-5.35,8.12,3.1,.72],[-3.85,6.7,.62,1.2]]){
  b('bench','oak',x,.405,z,w,.80,d,true);b('stainless_worktop','steel',x,.833,z,w+.04,.052,d+.03);
 }
 for(const [a,z,w] of [[-9.63,8.25,3.65],[-10.9,3.78,1.15],[-10.9,-.65,1.15]]){
  b('shelf_clearance','oak',a,.09,z,w,.18,.38,true);
  for(const y of [.38,.79,1.26,1.72,2.12]){b('shelf','walnut',a,y,z,w,.041,.40);
   for(let x=a-w/2+.18;x<a+w/2-.16;x+=.31)if(rng()>.32){const h=.097+rng()*.16;b('paper_dry_stock','paper',x,y+h/2+.023,z+.01,.155,h,.15);}}
  for(const x of [a-w/2+.041,a+w/2-.041])b('shelf_upright','bronze',x,1.14,z,.040,2.29,.035);
 }
 for(const x of [-5.2,-7.5,-9.8]){
  b('pendant_cap','bronze',x,3.61,-5.05,.13,.09,.13);
  b('pendant_stem','bronze',x,3.17,-5.05,.023,.82,.023);
  b('visible_bulb','lamp',x,2.80,-5.05,.10,.062,.10);
 }
 // Rear reference: wall-aligned shelf brackets, stacked trays and mixing bowls (decorative only).
 for(const x of [-11.0,-10.1,-9.2,-8.3])for(const y of [.79,1.72])b('shelf_bracket','steel',x,y-.09,8.19,.034,.15,.27);
 for(let j=0;j<5;j++)b('prep_tray','steel',-5.5,.868+j*.018,8.12,.46,.014,.31);
 for(const x of [-4.9,-4.55]){const q=b('prep_bowl','steel',x,.943,8.12,.24,.17,.24);boxes.at(-1).form='bowl';}
 b('entry_mat','rubber',-7.3,.007,-8.19,1.15,.014,.69);
 // Reference seating grammar: four round tables, four inward-facing chairs each.
 // Retain legacy shop boundaries until the central stair/retail shell migration.
 const seating=[{id:'T1',x:-5.5,z:-6.25},{id:'T2',x:-9.5,z:-6.25},{id:'T3',x:-5.5,z:-2.85},{id:'T4',x:-9.5,z:-2.85}];
 const round=(id,mat,x,y,z,w,h,solid=false)=>{b(id,mat,x,y,z,w,h,w,solid);boxes.at(-1).form='cylinder';};
 for(const t of seating){
  const {id,x,z}=t;round(id+'_tabletop','oak',x,.72,z,.90,.06,true);
  round(id+'_pedestal','walnut',x,.33,z,.11,.66);round(id+'_base','walnut',x,.027,z,.43,.054);
  round(id+'_planter','ceramic',x,.79,z,.115,.08);round(id+'_soil','walnut',x,.834,z,.096,.008);
  for(let j=0;j<5;j++){const a=j*2.399963;b(id+'_foliage_'+j,'leaf',x+Math.cos(a)*.035,.87+j%2*.018,z+Math.sin(a)*.035,.039,.071,.039);}
  for(const [i,[dx,dz]] of [[1,0],[-1,0],[0,1],[0,-1]].entries()){
   const u=x+dx*.73,v=z+dz*.73,p=id+'_chair_'+i,tx=dz,tz=-dx;
   // Cardinal-facing chairs keep their seat and back dimensions identical in render and collision.
   b(p+'_seat','woven',u,.445,v,dx?.46:.44,.055,dx?.44:.46,true);
   for(const a of [-1,1])for(const c of [-1,1])b(p+'_leg_'+a+'_'+c,'oak',u+tx*a*.177+dx*c*.18,.207,v+tz*a*.177+dz*c*.18,.036,.414,.036);
   for(const a of [-1,1])b(p+'_backpost_'+a,'oak',u+dx*.205+tx*a*.185,.65,v+dz*.205+tz*a*.185,.038,.43,.038);
   b(p+'_back','woven',u+dx*.205,.75,v+dz*.205,dx?.05:.40,.22,dx?.40:.05);
  }
 }
 // Display-only stock, supported by existing trays. No new inventory or spoilage simulation.
 // The first tray is reserved for the existing imported tray candidate.
 let displayCount=0;
 for(const tray of boxes.filter(o=>o.id==='VIS_A15_empty_tray').slice(1)){
  const top=tray.y+tray.h/2;
  for(let j=0;j<4;j++){
   const x=tray.x+(j%2-.5)*.155,z=tray.z+(Math.floor(j/2)-.5)*.145;
   const h=.047+(j%2)*.008,w=.117+(j%2)*.015,d=.088+(Math.floor(j/2))*.013;
   b('display_pastry_'+displayCount,j%3===0?'crust':'pastry',x,top+h/2,z,w,h,d);
   boxes.at(-1).form=j%3===0?'croissant':'pastry';boxes.at(-1).yaw=(j-1.5)*.17;displayCount++;
  }
 }
 return {seating,displayCount,id:'HZ100-A15',variant:'Ridgeway Bakery | evacuated',seed,boxes,solids,sockets,pendants:[-5.2,-7.5,-9.8].map(x=>[x,2.88,-5.05]),floor:[[-11.75,-8.746],[-3.3,-8.746],[-3.3,8.74],[-11.75,8.74]]};
}
export function isBakeryClear(m,x,z,r=.28){
 for(const o of m.solids){const a=Math.max(0,Math.abs(x-o.x)-o.w/2),b=Math.max(0,Math.abs(z-o.z)-o.d/2);if(a*a+b*b<r*r)return false;}return true;
}

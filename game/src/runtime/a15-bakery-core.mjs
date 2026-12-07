/* Ridgeway Bakery: fixtures inside A10; no extra shell, storefront or runtime. */
export function buildBakery(seed=840115){
 const boxes=[],solids=[],sockets={};let s=seed>>>0;
 const rng=()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};
 const b=(id,mat,x,y,z,w,h,d,solid=false)=>{const q={id:'VIS_A15_'+id,mat,x,y,z,w,h,d};boxes.push(q);if(solid)solids.push(q);};
 const wood=(id,x,y,z,w,h,d)=>b(id,'oak',x,y,z,w,h,d);
 const cab=(id,x,z,w,d,h)=>{b(id,'oak',x,h*.48,z,w,h*.94,d,true);b(id+'_toe','walnut',x,.052,z,w-.03,.105,d-.045);b(id+'_countertop','limestone',x,h-.014,z,w+.04,.038,d+.035);for(let o=x-w/2+.18;o<x+w/2-.12;o+=.46){
  wood(id+'_panel',o,h*.42,z-d*.5-.01,.33,h*.56,.023);b(id+'_pull','bronze',o,h*.61,z-d*.5-.033,.10,.016,.021);
 }};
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
 for(const [x,z,w,d] of [[5.55,4.8,2.8,.72],[.62,2.6,.84,2.4],[4.54,6.72,4.91,.64]]){
  b('bench','oak',x,.405,z,w,.80,d,true);b('stainless_worktop','steel',x,.833,z,w+.04,.052,d+.03);
 }
 for(const [a,z,w] of [[4.85,8.25,4.48],[.95,5.9,1.45],[10.68,-.1,1.45]]){
  b('shelf_clearance','oak',a,.09,z,w,.18,.38,true);
  for(const y of [.38,.79,1.26,1.72,2.12]){b('shelf','walnut',a,y,z,w,.041,.40);
   for(let x=a-w/2+.18;x<a+w/2-.16;x+=.31)if(rng()>.32){const h=.097+rng()*.16;b('paper_dry_stock','paper',x,y+h/2+.023,z+.01,.155,h,.15);}}
  for(const x of [a-w/2+.041,a+w/2-.041])b('shelf_upright','bronze',x,1.14,z,.040,2.29,.035);
 }
 for(const x of [5.5,7.7,9.3]){
  b('pendant_cap','bronze',x,3.61,-5.05,.13,.09,.13);
  b('pendant_stem','bronze',x,3.17,-5.05,.023,.82,.023);
  b('visible_bulb','lamp',x,2.80,-5.05,.10,.062,.10);
 }
 // Rear reference: wall-aligned shelf brackets, stacked trays and mixing bowls (decorative only).
 for(const x of [3.1,4.2,5.3,6.4])for(const y of [.79,1.72])b('shelf_bracket','steel',x,y-.09,8.19,.034,.15,.27);
 for(let j=0;j<5;j++)b('prep_tray','steel',4.05,.868+j*.018,6.72,.46,.014,.31);
 for(const x of [4.83,5.15]){const q=b('prep_bowl','steel',x,.943,6.72,.24,.17,.24);boxes.at(-1).form='bowl';}
 b('entry_mat','rubber',1.92,.007,-8.19,1.15,.014,.69);
 return {id:'HZ100-A15',variant:'Ridgeway Bakery | evacuated',seed,boxes,solids,sockets,pendants:[5.5,7.7,9.3].map(x=>[x,2.88,-5.05]),floor:[[.10,-8.745],[6.7,-8.745],[11.72,-3.72],[11.72,1.36],[7.23,1.36],[7.23,8.72],[.10,8.72]]};
}
export function isBakeryClear(m,x,z,r=.28){
 for(const o of m.solids){const a=Math.max(0,Math.abs(x-o.x)-o.w/2),b=Math.max(0,Math.abs(z-o.z)-o.d/2);if(a*a+b*b<r*r)return false;}return true;
}

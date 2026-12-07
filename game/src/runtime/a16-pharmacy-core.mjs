/* HZ100-A16: Hillview Pharmacy fit-out only. Stock is fictional inert geometry. */
export function buildPharmacy(seed=840116){
 let rand=seed>>>0;const rng=()=>{rand=(Math.imul(1664525,rand)+1013904223)>>>0;return rand/4294967296;};
 const boxes=[],solids=[],sockets={SOCKET_A16_DISPENSARY:{position:[-7.1,.86,.15]},SOCKET_A16_CABINET:{position:[-4.35,.98,2.55]},SOCKET_A16_CROSS:{position:[-9.62,2.24,-8.83]}};
 const add=(name,mat,x,y,z,w,h,d,solid)=>{const b={id:'VIS_A16_'+name,mat,x,y,z,w,h,d};boxes.push(b);if(solid)solids.push(b);};
 for(const x of [-9.35,-3.45]){
  const z=-4.76,w=.95,depth=3.32;
  add('gondola_base','sage',x,.093,z,w,.185,depth,true);
  add('gondola_spine','sage',x,.675,z,.057,1.24,depth-.025);
  add('gondola_top','cream',x,1.304,z,.96,.048,depth+.015);
  for(const n of [-1,1])add('gondola_end','metal',x,.685,z+n*1.65,.95,1.275,.036);
  for(const end of [-1,1])for(const side of [-1,1]){
   add('shelf_standard','metal',x+side*.032,.705,z+end*1.52,.019,1.08,.036);
   for(let j=0;j<17;j++)add('shelf_slot','dark',x+side*.043,.23+j*.056,z+end*1.52,.002,.019,.015);
  }
  for(const y of [.31,.60,.91,1.18]){
   add('gondola_shelf','cream',x,y,z,w,.045,depth);
   for(const side of [-1,1]){
    add('label_rail','metal',x+side*.467,y+.022,z,.022,.035,depth-.02);
    for(let k=0;k<9;k++)if(rng()<.60){const z2=z+(k-4)*.341,h=.076+.119*rng(),d=.105+.058*rng();add('fictional_pack','pack'+Math.floor(4*rng()),x+side*.237,y+.024+h*.5,z2,.162,h,d);}
   }
  }
 }
 for(const [x,z,w,d] of [[-8.75,.37,3.45,.80],[-6.32,.37,1.36,.83],[-3.72,.66,1.80,.66]]){
  const h=x===-6.32?.82:.96;add('counter','sage',x,h*.47,z,w,h*.93,d,true);
  add('counter_surface','cream',x,h,z,w+.05,.043,d+.064);
  add('counter_toe','metal',x,.065,z,w-.045,.082,d-.025);
  for(let j=0;j<Math.max(1,Math.round(w/.6));j++){const n=Math.max(1,Math.round(w/.6)),X=x-w/2+(j+.5)*w/n;add('counter_panel','sage',X,h*.46,z-d/2-.008,w/n-.023,h*.72,.016);}
 }
 for(const x of [-10.45,-8.70,-7.07])add('dispensary_stile','metal',x,1.64,.19,.045,1.36,.05);
 for(const x of [-9.59,-7.88])add('screen','glass',x,1.73,.19,1.64,1.16,.018);
 for(const x of [-10.15,-8.43,-6.72,-5.01,-3.30]){
  add('back_wall_unit','sage',x,.45,4.90,1.58,.89,.61,true);
  add('shelf_back','sage',x,1.65,5.115,1.55,1.50,.038);for(const u of [-.752,.752])add('shelf_upright','metal',x+u,1.65,4.86,.034,1.51,.56);
  add('back_unit_toe','metal',x,.064,4.90,1.52,.086,.58);for(const dx of [-.39,.39]){add('back_door','sage',x+dx,.48,4.582,.75,.72,.018);add('back_handle','metal',x+dx,.66,4.559,.16,.019,.028);}
  for(let y=1.15;y<2.46;y+=.298){add('wall_shelf','cream',x,y,4.86,1.55,.040,.55);
   for(let i=0;i<=4;i++)if(rng()<.61){const h=.1+rng()*.08;add('fictional_pack','pack'+(i%4),x+(i-2)*.27,y+h/2+.025,4.94,.124,h,.19);}}
 }
 for(const x of [-10.46,-9.86,-9.26]){
  add('supply_cabinet','sage',x,.49,2.89,.59,.972,.51,true);
  add('supply_pull','metal',x+.21,.59,2.615,.041,.085,.035);
 }
 add('dispensary_header','sage',-7.48,2.65,4.58,7.60,.32,.10);
 add('pos','metal',-3.55,1.15,.73,.32,.345,.09);
 add('pos_screen','dark',-3.55,1.25,.674,.289,.207,.024);
 for(const x of [-9.1,-5.8,-2.43])for(const z of [-6.65,-2.5,2.35]){
  add('luminaire_surround','metal',x,3.548,z,.995,.112,.32);
  add('luminaire_diffuser','lamp',x,3.486,z,.901,.016,.262);
 }
 // Append rather than renumber legacy fixture descriptors: earlier saves retain their existing indices.
 const additionalRows=[{id:'G2',x:-7.3833333333,z:-4.76},{id:'G3',x:-5.4166666667,z:-4.76}];
 for(const {id,x,z} of additionalRows){
  const w=.86,d=3.32;add(id+'_gondola_base','sage',x,.093,z,w,.185,d,true);
  add(id+'_spine','sage',x,.675,z,.057,1.24,d-.025);
  add(id+'_top','cream',x,1.304,z,w+.01,.048,d+.015);
  for(const end of [-1,1])add(id+'_end','metal',x,.685,z+end*1.65,w,1.275,.036);
  for(const y of [.31,.60,.91,1.18]){
   add(id+'_gondola_shelf','cream',x,y,z,w,.045,d);
   for(const side of [-1,1]){
    add(id+'_label_rail','metal',x+side*(w/2-.018),y+.022,z,.022,.035,d-.02);
    for(let j=0;j<9;j++)if(rng()<.65){const h=.076+.119*rng(),depth=.105+.058*rng();add(id+'_pack','pack'+Math.floor(4*rng()),x+side*.21,y+.024+h/2,z+(j-4)*.341,.145,h,depth);}
   }
  }
 }
 // Second checkout terminal on the retained customer counter; no cloned transaction system.
 add('pos_second_foot','dark',-4.18,1.007,.72,.22,.041,.17);
 add('pos_second_stand','metal',-4.18,1.088,.72,.065,.125,.065);
 add('pos_second_body','metal',-4.18,1.219,.72,.32,.22,.065);
 add('pos_second_screen','dark',-4.18,1.219,.682,.286,.186,.012);
 add('pos_payment','dark',-4.43,1.018,.54,.09,.073,.155);
 return {additionalRows,id:'HZ100-A16',variant:'Hillview Pharmacy | evacuated',seed,boxes,solids,sockets,floor:[[-11.75,-8.746],[-.095,-8.746],[-.095,8.74],[-11.75,8.74]]};
}
export function isPharmacyClear(m,x,z,r=.28){
 for(const o of m.solids){const a=Math.max(0,Math.abs(x-o.x)-o.w/2),b=Math.max(0,Math.abs(z-o.z)-o.d/2);if(a*a+b*b<r*r)return false;}return true;
}

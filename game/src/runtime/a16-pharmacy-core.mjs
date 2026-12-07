/* HZ100-A16: Hillview Pharmacy fit-out only. Stock is fictional inert geometry. */
export function buildPharmacy(seed=840116){
 let rand=seed>>>0;const rng=()=>{rand=(Math.imul(1664525,rand)+1013904223)>>>0;return rand/4294967296;};
 const boxes=[],solids=[],sockets={SOCKET_A16_DISPENSARY:{position:[3.9,.86,7.4]},SOCKET_A16_CABINET:{position:[8.8,.98,7.7]},SOCKET_A16_CROSS:{position:[4.6,2.24,-8.83]}};
 const add=(name,mat,x,y,z,w,h,d,solid)=>{const b={id:'VIS_A16_'+name,mat,x,y,z,w,h,d};boxes.push(b);if(solid)solids.push(b);};
 for(const x of [3.0,9.45]){
  const z=-3.65,w=.95,depth=3.32;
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
 // Reference checkout and rear-room stock using the same static descriptor pipeline.
 const checkoutX=3.85,checkoutZ=1.7;
 add('counter','sage',checkoutX,.465,checkoutZ,4,.93,1.2,true);
 add('counter_surface','cream',checkoutX,.96,checkoutZ,4.05,.06,1.23);
 for(let j=0;j<10;j++)add('counter_panel','sage',checkoutX-1.8+j*.4,.46,checkoutZ-.61,.35,.8,.025);
 for(const [n,x] of [2.75,4.75].entries()){add(n?'pos_second_foot':'pos_foot','dark',x,1.01,checkoutZ,.22,.04,.18);add(n?'pos_second_stand':'pos_stand','metal',x,1.10,checkoutZ,.07,.14,.07);add(n?'pos_second_body':'pos','metal',x,1.25,checkoutZ,.32,.22,.065);add(n?'pos_second_screen':'pos_screen','dark',x,1.25,checkoutZ-.039,.29,.19,.012);}
 const shelf=(id,x,z,w,d,rows=4)=>{
  add(id+'_base','sage',x,.45,z,w,.89,d,true);
  add(id+'_back','sage',x,1.65,z+d/2-.02,w,1.5,.04);
  for(const u of [-1,1])add(id+'_upright','metal',x+u*(w/2-.02),1.65,z,.04,1.5,d);
  for(let j=0;j<rows;j++){const y=1.08+j*.32;add(id+'_shelf','cream',x,y,z,w,.04,d-.04);for(let n=0;n<Math.floor(w/.22);n++)if(rng()>.23){const h=.1+rng()*.13;add('fictional_pack','pack'+n%4,x-w/2+.12+n*.22,y+.02+h/2,z,.16,h,.18);}}
 };
 shelf('rear_stock_a',7.7,8.27,2.05,.58);shelf('rear_stock_b',10.35,8.27,2.25,.58);
 shelf('dispensary_stock',3.65,8.27,3.5,.58);shelf('retail_north',10.3,3.95,2.0,.50);shelf('retail_free',8.4,1.2,2.5,.65);
 add('dispensary_worktop','cream',2.0,.9,7.03,.65,.06,1.2,true);
 add('dispensary_sink','metal',2.0,.95,7.03,.47,.04,.52);
 add('supply_cabinet','sage',8.8,.49,7.8,.59,.972,.51,true);
 add('supply_pull','metal',9.01,.59,7.525,.041,.085,.035);
 for(const [x,z] of [[7.1,-7.55],[8.7,-6.55]]){add('waiting_chair','cream',x,.4,z,.68,.8,.68,true);add('waiting_back','sage',x,.78,z+.25,.65,.43,.16);}
 add('waiting_table','cream',7.95,.50,-6.95,.46,.06,.46,true);
 for(const x of [3.4,6.5,9.5])for(const z of [-6.65,-2.5,2.35]){
  add('luminaire_surround','metal',x,3.548,z,.995,.112,.32);
  add('luminaire_diffuser','lamp',x,3.486,z,.901,.016,.262);
 }
 // Append rather than renumber legacy fixture descriptors: earlier saves retain their existing indices.
 const additionalRows=[{id:'G2',x:5.15,z:-3.65},{id:'G3',x:7.3,z:-3.65}];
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
 return {additionalRows,id:'HZ100-A16',variant:'Hillview Pharmacy | evacuated',seed,boxes,solids,sockets,floor:[[1.45,-8.746],[6.89,-8.746],[11.75,-3.886],[11.75,8.74],[1.45,8.74]]};
}
export function isPharmacyClear(m,x,z,r=.28){
 for(const o of m.solids){const a=Math.max(0,Math.abs(x-o.x)-o.w/2),b=Math.max(0,Math.abs(z-o.z)-o.d/2);if(a*a+b*b<r*r)return false;}return true;
}

/* HZ100-A16: Hillview Pharmacy fit-out only. Stock is fictional inert geometry. */
export function buildPharmacy(seed=840116){
 let rand=seed>>>0;const rng=()=>{rand=(Math.imul(1664525,rand)+1013904223)>>>0;return rand/4294967296;};
 const boxes=[],solids=[],modelSlots=[],sockets={SOCKET_A16_DISPENSARY:{position:[3.9,.86,7.4]},SOCKET_A16_CABINET:{position:[8.8,.98,7.7]},SOCKET_A16_CROSS:{position:[4.6,2.24,-8.83]}};
 const add=(name,mat,x,y,z,w,h,d,solid)=>{const b={id:'VIS_A16_'+name,mat,x,y,z,w,h,d};boxes.push(b);if(solid)solids.push(b);return b;};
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
 for(const [i,[x,z]] of [[7.02,-7.3],[8.42,-6.48]].entries()){
  const start=boxes.length,b=add('waiting_chair','cream',x,.42,z,.90,.84,.90,true);
  add('waiting_back','sage',x,.66,z+.33,.78,.38,.20);
  modelSlots.push({id:'waiting-seat-'+i,asset:'PZ-PROP-FUR-ARMCHAIR-001',hvr:[2,'armchair'],center:[x,.42,z],size:[.90,.84,.90],yaw:i===0?Math.PI/2:-Math.PI/2,replace:[start,start+1]});
  b.visualOnlyShape='seat';
 }
 const tableIndex=boxes.length;add('waiting_table','cream',7.88,.265,-7.22,.48,.53,.48,true).visualOnlyShape='table';
 modelSlots.push({id:'waiting-side-table',asset:'A10-28-round-coffee-table',hvr:[2,'side_table'],center:[7.88,.265,-7.22],size:[.48,.53,.48],yaw:0,replace:[tableIndex]});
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
 // Full fallback geometry is separate from the stable navigation envelopes.
 for(const slot of modelSlots.filter(s=>s.id.startsWith('waiting-'))){
  const [x,,z]=slot.center,start=boxes.length;
  if(slot.id.startsWith('waiting-seat')){
   add('seat_cushion','cream',x,.46,z,.77,.16,.75);
   for(const u of [-1,1]){add('seat_arm','cream',x+u*.37,.60,z,.13,.28,.74);for(const v of [-1,1])add('seat_leg','metal',x+u*.29,.16,z+v*.29,.045,.32,.045);}
  }else{
   add('side_table_top','cream',x,.50,z,.48,.045,.48).form='cylinder';
   add('side_table_post','metal',x,.25,z,.055,.46,.055).form='cylinder';
   add('side_table_foot','metal',x,.025,z,.32,.05,.32).form='cylinder';
  }
  slot.replace.push(...Array.from({length:boxes.length-start},(_,i)=>start+i));
 }
 // Low-profile stock display against solid sections of the dispensary partition.
 for(const [id,x,w] of [['care',2.30,1.30],['wellness',5.25,1.15]]){
  add('wall_display_base_'+id,'sage',x,.36,4.91,w,.72,.42,true);
  add('wall_display_back_'+id,'sage',x,1.51,5.06,w,1.58,.055);
  for(const u of [-1,1])add('wall_display_side_'+id,'metal',x+u*(w/2-.02),1.48,4.91,.035,1.52,.37);
  for(const y of [.78,1.11,1.44,1.77,2.10]){
   add('wall_display_board_'+id,'cream',x,y,4.91,w,.035,.39);
   for(let k=0;k<Math.floor(w/.16);k++){const h=.09+rng()*.10;add('wall_display_pack_'+id,'pack'+(k%4),x-w/2+.09+k*.16,y+.018+h/2,4.92,.12,h,.12);}
  }
  add('wall_display_header_'+id,'sage',x,2.28,4.89,w,.27,.045);
 }
 // Add finishes and inert dressing after all legacy storage indices. No new loot sources.
 for(const b of boxes.slice()){
  if(/gondola_shelf$/.test(b.id)){
   for(const side of [-1,1])for(let k=0;k<7;k++)add('price_ticket','ticket',b.x+side*(b.w/2+.008),b.y+.034,b.z+(k-3)*.43,.014,.038,.11);
  }
  if(/(?:rear_stock|dispensary_stock|retail_north|retail_free).*_base$/.test(b.id)){
   for(let k=0;k<Math.floor(b.w/.45);k++){const x=b.x-b.w/2+.225+k*.45;add('cabinet_seam','dark',x,.44,b.z-b.d/2-.004,.006,.72,.008);add('cabinet_handle','metal',x+.13,.67,b.z-b.d/2-.022,.09,.018,.034);}
  }
 }
 // Counter details remain within the existing collision envelope.
 for(const x of [2.75,4.75]){
  add('cash_drawer','dark',x,1.025,1.73,.34,.075,.29);
  add('receipt_printer','dark',x+.34,1.055,1.89,.14,.13,.16);
  add('receipt_slot','metal',x+.34,1.122,1.89,.10,.008,.025);
  add('payment_terminal','dark',x+.35,1.035,1.27,.10,.085,.17);
  add('payment_screen','glass',x+.35,1.08,1.27,.073,.009,.08);
  for(let r=0;r<3;r++)for(let k=0;k<3;k++)add('terminal_key','ticket',x+.35+(k-1)*.021,1.082,1.30+r*.021,.015,.006,.015);
  const scannerStart=boxes.length;add('scanner_foot','dark',x-.30,1.008,1.58,.105,.032,.10);
  add('scanner_stem','dark',x-.30,1.09,1.58,.044,.15,.044);
  add('scanner_head','dark',x-.30,1.175,1.58,.09,.055,.09);
  modelSlots.push({id:'checkout-scanner-'+x,asset:'PZ-PROP-COM-SCANNER-001',center:[x-.30,1.095,1.58],size:[.105,.210,.10],yaw:0,replace:[scannerStart,scannerStart+1,scannerStart+2]});
 }
 // Transparent sneeze guards mounted directly over the counter, with transaction gaps.
 for(const x of [2.15,3.85,5.55])add('screen_post','metal',x,1.39,2.15,.035,.80,.035);
 for(const x of [3.0,4.7])add('counter_glass','glass',x,1.51,2.15,1.63,.53,.013);
 // Rear dispensary worktop has a real floor-standing base, faucet and leg clearance.
 add('worktop_base','sage',2.0,.43,7.03,.58,.84,1.12,true);
 add('sink_faucet','metal',2.16,1.045,7.23,.035,.22,.035);
 add('sink_spout','metal',2.05,1.14,7.23,.22,.032,.035);
 // V0 HVR05 already contains the basin, tap, soap dispenser and waste bin.
 // Only their render counterparts are replaced; the existing worktop and collision stay.
 const sinkIndex=boxes.findIndex(b=>b.id==='VIS_A16_dispensary_sink');
 const faucetIndices=boxes.map((b,i)=>/VIS_A16_sink_(faucet|spout)$/.test(b.id)?i:-1).filter(i=>i>=0);
 modelSlots.push({id:'dispensary-basin',asset:'PZ-PROP-PLB-SINK-001',hvr:[5,'sink'],center:[2,.99,7.03],size:[.47,.12,.52],yaw:0,replace:[sinkIndex]});
 modelSlots.push({id:'dispensary-tap',hvr:[5,'tap'],center:[2.16,1.06,7.23],size:[.24,.22,.18],yaw:0,replace:faucetIndices});
 const soap=boxes.length;add('soap_dispenser','cream',2.0,1.04,6.63,.075,.16,.075);
 modelSlots.push({id:'dispensary-soap',hvr:[5,'soap'],center:[2,1.04,6.63],size:[.075,.16,.075],yaw:0,replace:[soap]});
 const bin=boxes.length;add('staff_bin','dark',5.55,.19,7.66,.30,.38,.30,true).form='cylinder';
 modelSlots.push({id:'dispensary-bin',asset:'PZ-PROP-MED-WASTE-001',hvr:[5,'bin'],center:[5.55,.19,7.66],size:[.30,.38,.30],yaw:0,replace:[bin]});
 const stoolStart=boxes.length;add('staff_stool','sage',3.0,.32,6.88,.46,.64,.46,true);
 modelSlots.push({id:'dispensary-stool',asset:'PZ-PROP-FUR-CLINICAL-001',hvr:[2,'bar_stool'],center:[3,.32,6.88],size:[.46,.64,.46],yaw:Math.PI,replace:[stoolStart]});
 for(const [i,[x,z]] of [[7.08,7.22],[10.82,6.45]].entries()){
  const carton=boxes.length;add('stock_carton','cardboard',x,.18,z,.37,.36,.31,true);
  add('carton_tape','ticket',x,.362,z,.045,.004,.31);
  modelSlots.push({id:'b05-stock-carton-'+i,asset:'PZ-PROP-IND-BOX-005',center:[x,.182,z],size:[.37,.364,.312],yaw:0,replace:[carton,carton+1]});
 }
 // HVR09 three-tier medical cart, with its own stable collision envelope.
 const cartStart=boxes.length;
 add('medical_cart_collision','metal',5.18,.55,6.55,.96,1.1,.55,true).visualOnlyShape='cart';
 for(const y of [.24,.587,.931])add('medical_cart_tray','metal',5.18,y,6.55,.91,.045,.51);
 for(const u of [-1,1])for(const v of [-1,1]){
  add('medical_cart_post','metal',5.18+u*.42,.50,6.55+v*.22,.035,.96,.035);
  add('medical_cart_wheel','dark',5.18+u*.42,.05,6.55+v*.22,.10,.10,.10).form='cylinder';
 }
 modelSlots.push({id:'dispensary-medical-cart',hvr:[9,'cart'],center:[5.18,.55,6.55],size:[.96,1.1,.55],yaw:0,replace:Array.from({length:boxes.length-cartStart},(_,i)=>cartStart+i)});
 const tray=boxes.length;add('medical_tray','metal',5.18,.955,6.55,.395,.024,.284);
 modelSlots.push({id:'dispensary-instrument-tray',hvr:[9,'supply_31'],center:[5.18,.955,6.55],size:[.395,.025,.284],yaw:0,replace:[tray]});
 // Props supermarket components, in metre-scale envelopes, never loot entities.
 const marketSlots=[];
 for(const [i,[id,x,z,y,w,h,d]] of [
  ['SM-06',2.10,4.91,.78,.17,.15,.17],['SM-06',2.30,4.91,.78,.17,.15,.17],
  ['SM-14',5.05,4.91,1.11,.09,.055,.09],['SM-14',5.24,4.91,1.11,.09,.055,.09],
  ['SM-08',10.50,3.95,2.04,.16,.42,.09],['SM-09',10.84,3.95,2.04,.17,.31,.17],
  ['SM-26',10.90,7.10,0,.33,.14,.51]
 ].entries()){
  // Use real source models in spare display space; avoid adding new solid blockers.
  const center=[x,y+h/2+(y===0?0:.023),z],size=[w,h,d];const replace=boxes.map((b,j)=>b.mat.startsWith('pack')&&Math.abs(b.x-x)<(b.w+w)/2+.015&&Math.abs(b.y-center[1])<(b.h+h)/2&&Math.abs(b.z-z)<(b.d+d)/2+.015?j:-1).filter(j=>j>=0);if(y===0){replace.push(boxes.length);add('wooden_stock_crate','cardboard',x,h/2,z,w,h,d,true);}marketSlots.push({id,instance:'market-'+i,center,size,replace});
 }
 add('waiting_rug','rug',7.45,.009,-6.94,1.45,.014,1.15);
 for(const [i,[x,z]] of [[5.95,-8.15],[11.22,4.53]].entries()){
  const start=boxes.length;add('plant_pot','cream',x,.15,z,.27,.30,.27,true);add('plant_foliage','foliage',x,.42,z,.32,.32,.32);
  modelSlots.push({id:'plant-'+i,asset:'A10-73-monstera',hvr:[3,'plant'],center:[x,.37,z],size:[.34,.74,.34],yaw:0,replace:[start,start+1]});
 }
 // Replace only existing personal-care stock volumes that are not occupied by another donor.
 // Preserve all authoritative stock and collision descriptors and their legacy indices.
 const marketReserved=new Set(marketSlots.flatMap(s=>s.replace));
 for(const [zone,asset,cap] of [['care','PZ-PROP-HOU-COSMETIC-001',[.062,.155,.043]],['wellness','PZ-PROP-MED-TUBE-001',[.051,.123,.039]]]){
  const candidates=boxes.map((b,i)=>({b,i})).filter(({b,i})=>b.id==='VIS_A16_wall_display_pack_'+zone&&!marketReserved.has(i)).slice(0,2);
  for(const {b,i} of candidates){const size=[Math.min(b.w,cap[0]),Math.min(b.h,cap[1]),Math.min(b.d,cap[2])];modelSlots.push({id:'b04-stock-'+i,asset,center:[b.x,b.y-b.h/2+size[1]/2,b.z],size,yaw:Math.PI,replace:[i]});}
 }
 return {modelSlots,marketSlots,additionalRows,id:'HZ100-A16',variant:'Hillview Pharmacy | evacuated',seed,boxes,solids,sockets,floor:[[1.45,-8.746],[6.89,-8.746],[11.75,-3.886],[11.75,8.74],[1.45,8.74]]};
}
export function isPharmacyClear(m,x,z,r=.28){
 for(const o of m.solids){const a=Math.max(0,Math.abs(x-o.x)-o.w/2),b=Math.max(0,Math.abs(z-o.z)-o.d/2);if(a*a+b*b<r*r)return false;}return true;
}

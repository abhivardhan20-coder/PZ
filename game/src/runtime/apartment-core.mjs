import {cabinetParts,tableParts} from 'pz/a18-furniture.mjs';
import {buildPlanIndex} from 'pz/rig-spatial.mjs';
// HZ100-A09: local metres, u along facade, z into building; world x=35-z,n=82-u.
export const spec={id:'HZ100-A09',width:16,depth:12,storey:3.2,levels:4,pad:2.405,front:35,north:82,entrance:12,roofPitch:18,overhang:.6,stairWidth:1.35,riser:3.2/22,tread:.30};
export const toWorld=(u,y,z)=>[35-z,2.405+y,u-82];
export const toLocal=(x,y,z)=>[z+82,y-2.405,35-x];
export function build(seed=840109){const boxes=[],rods=[],triangles=[],colliders=[],doors=[],windows=[],curtains=[],furniture=[],supports=[],sockets={},path=[];let seq=0;
function box(mat,x,y,z,w,h,d,solid=false,level=0,name=''){if(Math.min(w,h,d)<.00001)return;let o={id:name||`${mat}_${seq++}`,mat,x,y,z,w,h,d,level};boxes.push(o);if(solid)colliders.push({...o});return o;}
function slab(x0,x1,z0,z1,y,level,mat='concrete',t=.20){let b=box(mat,(x0+x1)/2,y-t/2,(z0+z1)/2,x1-x0,t,z1-z0,true,level);b.walkable=true;colliders[colliders.length-1].walkable=true;supports.push({x0,x1,z0,z1,y});}
function rod(mat,a,b,r,level=0){rods.push({mat,a,b,r,level});}
function wall(axis,at,start,end,y,h,openings,mat,level,thick=.24){let cur=start;function piece(a,b,lo,hi,m=mat){if(b-a<.00001||hi-lo<.00001)return;let x=axis==='x'?(a+b)/2:at,z=axis==='x'?at:(a+b)/2;box(m,x,(lo+hi)/2,z,axis==='x'?b-a:thick,hi-lo,axis==='x'?thick:b-a,true,level);if(mat==='plaster'&&Math.abs(lo-y)<1e-6&&hi-lo>.09){for(let sign of [-1,1]){let off=sign*(thick/2+.008);box('baseboard',x+(axis==='z'?off:0),lo+.046,z+(axis==='x'?off:0),axis==='x'?b-a:.016,.088,axis==='x'?.016:b-a,false,level);}}if(mat==='stone'||mat==='stucco'){let inside=axis==='x'?(at<6?1:-1):(at<8?1:-1);let shift=inside*(thick/2+.006);box('plaster',x+(axis==='z'?shift:0),(lo+hi)/2,z+(axis==='x'?shift:0),axis==='x'?b-a:.012,hi-lo,axis==='x'?.012:b-a,false,level);if(Math.abs(lo-y)<1e-6&&hi-lo>.085){let off=inside*(thick/2+.019);box('baseboard',x+(axis==='z'?off:0),lo+.043,z+(axis==='x'?off:0),axis==='x'?b-a:.014,.086,axis==='x'?.014:b-a,false,level);}}}
for(const o of [...openings].sort((a,b)=>a.a-b.a)){piece(cur,o.a,y,y+h);piece(o.a,o.b,y,y+o.sill);piece(o.a,o.b,y+o.sill+o.h,y+h);if(o.type==='door'){let width=o.b-o.a;doors.push({id:o.id,axis,at,a:o.a,b:o.b,y:y+o.sill,h:o.h,width,locked:!!o.locked,level,glass:!!o.glass});}else{let w=o.b-o.a,hh=o.h,cy=y+o.sill+hh/2,mid=(o.a+o.b)/2;let b=(a,yy,ww,hhh,depth,offset,m)=>box(m,axis==='x'?a:at+offset,yy,axis==='x'?at+offset:a,axis==='x'?ww:depth,hhh,axis==='x'?depth:ww,false,level);for(const q of [o.a+.045,o.b-.045])b(q,cy,.09,hh,.16,0,'frame');for(const q of [cy-hh/2+.045,cy+hh/2-.045])b(mid,q,w,.09,.16,0,'frame');b(mid,cy,.055,hh-.16,.12,0,'frame');b(mid,cy,w-.12,hh-.12,.018,0,'glass');b(mid,y+o.sill-.055,w+.18,.10,.34,0,'coping');b(mid,y+o.sill+hh+.055,w+.15,.10,.30,0,'coping');let inDir=axis==='x'?(at<6?1:-1):(at<8?1:-1);let c={id:'window_'+windows.length,axis,at,a:o.a,b:o.b,y:y+o.sill,h:hh,level};windows.push(c);if(o.type==='window'&&!(axis==='z'&&at<.25)&&!(axis==='x'&&at>11.7&&mid<3.65))curtains.push({id:'curtain_'+c.id,windowId:c.id,axis,at,a:o.a,b:o.b,y:y+o.sill,h:hh,level,inDir,defaultOpen:level===0?.65:.96});colliders.push({id:c.id,x:axis==='x'?mid:at,y:cy,z:axis==='x'?at:mid,w:axis==='x'?w:.08,h:hh,d:axis==='x'?.08:w,level});}cur=o.b;}piece(cur,end,y,y+h);}
const win=(c,sill=.82,h=1.60,w=1.72)=>({a:c-w/2,b:c+w/2,sill,h,type:'window'});
const door=(id,c,w=1.10,locked=false,glass=false)=>({a:c-w/2,b:c+w/2,sill:0,h:2.20,type:'door',id,locked,glass});
function rail(x0,z0,x1,z1,y0,y1,L){let len=Math.hypot(x1-x0,z1-z0),N=Math.ceil(len/.12);for(let i=0;i<=N;i++){let f=i/N,x=x0+(x1-x0)*f,z=z0+(z1-z0)*f,y=y0+(y1-y0)*f;box('frame',x,y+.52,z,.022,1.04,.022,false,L);}
for(let h of [.10,1.08])rod('frame',[x0,y0+h,z0],[x1,y1+h,z1],.022,L);for(let i=0;i<=Math.ceil(len/1.2);i++){let f=i/Math.ceil(len/1.2),x=x0+(x1-x0)*f,z=z0+(z1-z0)*f,y=y0+(y1-y0)*f;box('frame',x,y+.54,z,.048,1.08,.048,false,L);box('frame',x,y+.018,z,.105,.026,.105,false,L);} // conservative continuous guard proxy
let dy=Math.abs(y1-y0);colliders.push({id:'rail_'+seq++,x:(x0+x1)/2,y:(y0+y1)/2+.55,z:(z0+z1)/2,w:Math.max(.07,Math.abs(x1-x0)),h:1.1+dy,d:Math.max(.07,Math.abs(z1-z0)),level:L});}
// Foundation footprint; no separate slab below existing terrain. Ground finish 12 mm above grade.
slab(0,16,0,12,.012,0,'tile',.012);box('stone',8,.16,11.97,16,.32,.10,false,0);
for(let L=0;L<4;L++){let y=L*3.2;
 if(L>0){ // floor opening matches actual stair envelope
 slab(0,16,0,3.4,y,L,'concrete');slab(0,.24,3.4,8.1,y,L);slab(3.86,16,3.4,8.1,y,L);slab(0,16,8.1,12,y,L);for(const [a,b,c,d] of [[0,16,0,3.4],[0,.24,3.4,8.1],[3.86,16,3.4,8.1],[0,16,8.1,12]])box('ceiling',(a+b)/2,y-.206,(c+d)/2,b-a,.012,d-c,false,L-1);
 // interior finish avoids stair hole, raised only 8mm
 for(const r of [[0,4.36,0,1.62],[7.64,8.36,0,1.62],[11.64,16,0,1.62],[0,16,1.62,3.4],[0,.24,3.4,8.1],[3.86,16,3.4,8.1],[0,16,8.1,12]])slab(...r,y+.008,L,'wood',.008);for(const [a,b] of [[4.36,7.64],[8.36,11.64]])slab(a,b,0,1.62,y+.008,L,'tile',.008);
 }
 let material=L===0?'stone':'stucco';let front=[];
 for(let c of [2,6,10,14]){if(L===0&&c===10)continue;if(L>0&&(c===6||c===10))continue;front.push(win(c,L===0?.70:.82,L===0?1.72:1.60));}
 if(L===0){front.push(door('ENTRY',12,1.8,false,true));front=front.filter(o=>o.type==='door'||o.b<11.1||o.a>12.9);}
 else { // recess in the two central facade bays: front wall stops at piers, glazing 1.5 m behind
 for(let c of [6,10])front.push({a:c-1.64,b:c+1.64,sill:0,h:2.85,type:'balconyOpening'});
 }
 // Recess openings are real voids, not window colliders.
 if(L===0)wall('x',.12,0,16,y,3.2,front,material,L);else{
 wall('x',.12,0,4.36,y,3.2,[win(2)],material,L);wall('x',.12,7.64,8.36,y,3.2,[],material,L);wall('x',.12,11.64,16,y,3.2,[win(14)],material,L);
 for(let c of [6,10]){box('coping',c,y+2.98,.015,3.42,.19,.14,false,L);for(let s of [-1,1])box('pale',c+s*1.68,y+1.6,.008,.15,2.95,.12,false,L);wall('x',1.62,c-1.64,c+1.64,y,3.2,[door(`BAL_${L}_${c}`,c,1.72,true,true)],'stucco',L);for(let a of [c-1.64,c+1.64])box('stucco',a,y+1.6,.87,.14,3.2,1.5,true,L);rail(c-1.54,.17,c+1.54,.17,y+.008,y+.008,L);box('coping',c,y-.07,.13,3.3,.12,.30,false,L);box('stone',c-1.05,y+.19,.385,.66,.36,.34,false,L);box('soil',c-1.05,y+.373,.385,.58,.014,.26,false,L);for(let j=0;j<9;j++){let a=(j*2.399963+L+c),r=.12+.025*(j%3);let xx=c-1.05+Math.cos(a)*r,zz=.385+Math.sin(a)*r*.7,hh=.22+.045*(j%4);rod('leaf',[c-1.05,y+.38,.385],[xx,y+.38+hh,zz],.027,L);box('leaf',xx,y+.38+hh,zz,.09,.055,.08,false,L);}furniture.push({id:`L${L}_balcony_planter_${c}`,level:L,min:[c-1.40,y+.01,.205],max:[c-.70,y+.75,.565],solid:true});colliders.push({id:`L${L}_balcony_planter_${c}`,level:L,mat:'furniture',x:c-1.05,y:y+.38,z:.385,w:.70,h:.74,d:.36});rod('frame',[c+1.36,y+.025,.22],[c+1.36,y-.11,-.10],.027,L);sockets[`BAL_DRAIN_${L}_${c}`]={position:toWorld(c+1.36,y-.11,-.10)};}
 }
 wall('x',11.88,0,16,y,3.2,[win(2),win(6),win(10),win(14)],material,L);
 for(let at of [.12,15.88])wall('z',at,.24,11.76,y,3.2,[win(2.4,.92,1.48,1.35),win(6.3,1.05,1.35,1.25),win(9.8,.92,1.48,1.35)],material,L);
 // Floor bands, pilasters, dark drip edges. Keep entrance threshold unobstructed.
 for(let c of [0,4,8,12,16])if(L>0||c!==12)box('pale',Math.max(.10,Math.min(15.90,c)),y+1.60,.015,.20,3.2,.09,false,L);
 box('coping',8,y+3.12,.05,16,.10,.19,false,L);box('coping',8,y+3.12,11.95,16,.10,.19,false,L);
 // Lobby / upper corridor, door openings to real enclosed rooms. Upper dwelling U101 unlocked.
 wall('x',3.30,3.86,15.88,y,3.00,[door(`UNIT_${L}_A`,6.7,1.15,L!==1),door(`UNIT_${L}_B`,12.6,1.10,true)],'plaster',L,.12);
 wall('z',8.85,3.30,11.88,y,3.00,[],'plaster',L,.12);
 wall('z',3.92,3.30,11.88,y,3.00,[door(`CORE_${L}`,9.4,1.10,true)],'plaster',L,.12);
 // Explicit furniture groups. Every visible component, including decorations and rods,
 // participates in clearance QA. Group proxy encloses the physical object, not its rug.
 let item=null;
 const B=(m,x,h,z,w,hh,d,solid=false,r=0)=>{let o=box(m,x,y+h,z,w,hh,d,false,L);if(o&&r)o.round=r;if(o&&item)o.furnitureId=item;return o;};
 const R=(m,a,b,r)=>{rod(m,[a[0],y+a[1],a[2]],[b[0],y+b[1],b[2]],r,L);if(item)rods.at(-1).furnitureId=item;};
 const F=(id,fn,solid=true)=>{item='L'+L+'_'+id;let bi=boxes.length,ri=rods.length,ti=triangles.length;fn();let low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity];const add=(a,b)=>{for(let i=0;i<3;i++){low[i]=Math.min(low[i],a[i]);high[i]=Math.max(high[i],b[i]);}};for(let o of boxes.slice(bi))add([o.x-o.w/2,o.y-o.h/2,o.z-o.d/2],[o.x+o.w/2,o.y+o.h/2,o.z+o.d/2]);for(let o of rods.slice(ri))add(o.a.map((v,i)=>Math.min(v,o.b[i])-o.r),o.a.map((v,i)=>Math.max(v,o.b[i])+o.r));for(let o of triangles.slice(ti)){o.furnitureId=item;for(let v of o.p)add(v,v);}let f={id:item,level:L,min:low,max:high,solid};furniture.push(f);if(solid){let [x,h,z]=low.map((v,i)=>(v+high[i])/2),[w,hh,d]=high.map((v,i)=>v-low[i]);colliders.push({id:item,x,y:h,z,w,h:hh,d,level:L,mat:'furniture'});}item=null;};
 const rotateKit=(x,z,fn)=>{let bi=boxes.length,ri=rods.length,ti=triangles.length;fn();const rot=(a,b)=>[x+b-z,z-(a-x)];for(let o of boxes.slice(bi)){[o.x,o.z]=rot(o.x,o.z);[o.w,o.d]=[o.d,o.w];}for(let o of rods.slice(ri))for(let a of [o.a,o.b]){[a[0],a[2]]=rot(a[0],a[2]);}for(let o of triangles.slice(ti))for(let a of o.p){[a[0],a[2]]=rot(a[0],a[2]);}};
 const legs=(x,z,w,d,h,m='veneer')=>{for(let i of [-1,1])for(let j of [-1,1]){let a=x+i*(w/2-.065),b=z+j*(d/2-.065);R(m,[a+i*.018,.024,b+j*.018],[a,h,b],.021);B('frame',a+i*.018,.014,b+j*.018,.036,.022,.036,false,.005);}};
 // Art is explicitly mounted on a real wall plane, facing into its room.
 const art=(x,z,w,h,axis='x',sign=1)=>{B('veneer',x,1.72,z,axis==='x'?w:.028,h,axis==='x'?.028:w);let o=B('art',x+(axis==='z'?sign*.020:0),1.72,z+(axis==='x'?sign*.020:0),axis==='x'?w-.055:.008,h-.055,axis==='x'?.008:w-.055);o.localUV=true;};
 const cabinet=(...args)=>{for(const a of cabinetParts(...args))B(...a);};
 const plant=(x,z)=>{B('ceramic',x,.19,z,.29,.38,.29,false,.04);B('soil',x,.383,z,.24,.014,.24);for(let i=0;i<10;i++){let a=i*2.399963,dx=Math.cos(a),dz=Math.sin(a),hh=.25+.055*(i%4),xx=x+dx*.095,zz=z+dz*.095;R('leaf',[x,.38,z],[xx,.38+hh,zz],.004);let root=[xx,y+.38+hh,zz],prev=null;for(let j=0;j<=8;j++){let t=j/8,span=.052*Math.sin(Math.PI*t),center=[root[0]+dx*.19*t,root[1]+.115*Math.sin(t*Math.PI*.9),root[2]+dz*.19*t];let row=[[center[0]-dz*span,center[1]-.012*Math.sin(t*Math.PI),center[2]+dx*span],center,[center[0]+dz*span,center[1]-.012*Math.sin(t*Math.PI),center[2]-dx*span]];if(prev)for(let k=0;k<2;k++){for(let pp of [[prev[k],row[k],row[k+1]],[prev[k],row[k+1],prev[k+1]]]){const aa=pp[1].map((v,i)=>v-pp[0][i]),bb=pp[2].map((v,i)=>v-pp[0][i]);if(Math.hypot(aa[1]*bb[2]-aa[2]*bb[1],aa[2]*bb[0]-aa[0]*bb[2],aa[0]*bb[1]-aa[1]*bb[0])>1e-8)triangles.push({mat:'leaf',p:pp,level:L});}}prev=row;}}};
 const sofa=(x,z)=>{B('seat',x,.245,z,2.12,.31,.84,false,.070);B('seam',x,.104,z-.005,1.94,.028,.72,false,.012);legs(x,z,2.04,.76,.09);for(let i of [-1,1]){B('seat',x+i*.48,.48,z-.07,.91,.19,.61,false,.075);B('seat',x+i*.48,.79,z+.28,.91,.48,.24,false,.07);B('seat',x+i*.97,.60,z,.18,.40,.83,false,.065);R('seam',[x+i*.48-.40,.555,z-.365],[x+i*.48+.40,.555,z-.365],.0028);R('seam',[x+i*.48-.39,.55,z-.36],[x+i*.48-.39,.55,z+.16],.0022);R('seam',[x+i*.48+.39,.55,z-.36],[x+i*.48+.39,.55,z+.16],.0022);R('seam',[x+i*.48-.40,.99,z+.26],[x+i*.48+.40,.99,z+.26],.0025);}B('linen',x-.61,.78,z+.10,.33,.30,.15,false,.065);B('accent',x+.60,.78,z+.10,.33,.30,.15,false,.065);};
 // Bed headboard along +u (internal partition), not the rear window or core door.
 const bed=(x,z)=>{B('veneer',x,.23,z,2.04,.32,1.58,false,.022);legs(x,z,1.96,1.50,.07);B('linen',x,.45,z,2.0,.18,1.54,false,.055);B('seat',x+.99,.76,z,.13,.80,1.65,false,.055);quilt(x,z);B('duvet',x-.91,.43,z,.045,.22,1.52,false,.014);for(let i of [-1,1])B('linen',x+.64,.60,z+i*.35,.42,.14,.62,false,.055);};
 const table=(x,z,w,d,h)=>{const [top,apron]=tableParts(x,z,w,d,h);B(...top);legs(x,z,w,d,h-.03);B(...apron);};
 const chair=(x,z,sign)=>{legs(x,z,.43,.43,.43);B('seat',x,.46,z,.46,.09,.45,false,.026);for(let a of [-.19,.19])B('veneer',x+a,.69,z+sign*.19,.045,.46,.045,false,.009);B('veneer',x,.77,z+sign*.19,.40,.20,.055,false,.02);};
 const lamp=(x,z,h)=>{B('brass',x,h+.014,z,.15,.028,.15,false,.018);R('brass',[x,h+.025,z],[x,h+.25,z],.012);for(let i=0;i<24;i++){let a=i*Math.PI/12,b=(i+1)*Math.PI/12;let pt=(t,r,yy)=>[x+Math.cos(t)*r,y+yy,z+Math.sin(t)*r];let p0=pt(a,.11,h+.185),p1=pt(b,.11,h+.185),p2=pt(b,.076,h+.375),p3=pt(a,.076,h+.375);triangles.push({mat:'linen',p:[p0,p1,p2],level:L},{mat:'linen',p:[p0,p2,p3],level:L});}B('lamp',x,h+.19,z,.126,.015,.126,false,.008);};
 // Revolved ceramic profiles: actual hollow vessels with rounded rims, not solid cubes.
 const lathe=(mat,x,z,profile,n=32)=>{for(let j=0;j<profile.length-1;j++)for(let i=0;i<n;i++){const a=i*2*Math.PI/n,b=(i+1)*2*Math.PI/n;let pt=(r,h,t)=>[x+r*Math.cos(t),y+h,z+r*Math.sin(t)];let [r0,h0]=profile[j],[r1,h1]=profile[j+1];let q=[pt(r0,h0,a),pt(r0,h0,b),pt(r1,h1,b),pt(r1,h1,a)];for(let k of [[0,2,1],[0,3,2]]){let pp=k.map(i=>q[i]);let a=pp[1].map((v,i)=>v-pp[0][i]),b=pp[2].map((v,i)=>v-pp[0][i]);if(Math.hypot(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0])>1e-9)triangles.push({mat,p:pp,level:L,smooth:true});}}};
 const plate=(x,z,h)=>lathe('porcelain',x,z,[[0,h+.003],[.075,h+.003],[.095,h+.014],[.10,h+.024],[.096,h+.028],[.078,h+.014],[0,h+.012]],28);
 const mug=(x,z,h)=>{lathe('porcelain',x,z,[[0,h],[.034,h],[.041,h+.009],[.043,h+.088],[.040,h+.092],[.036,h+.088],[.035,h+.012],[0,h+.012]],24);for(let i=0;i<16;i++){let a=-Math.PI*.64+i*Math.PI*1.28/16,b=-Math.PI*.64+(i+1)*Math.PI*1.28/16;R('porcelain',[x+.041+.025*Math.cos(a),h+.047+.033*Math.sin(a),z],[x+.041+.025*Math.cos(b),h+.047+.033*Math.sin(b),z],.005);}};
 // Continuous quilt, with drape down both mattress sides. Woven UVs follow fabric surface.
 const quilt=(x,z)=>{const cols=32,rows=24;let v=[];for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){let t=i/cols,q=j/rows,xx=x-.94+1.30*t,zz=z+(q-.5)*1.57;let dr=Math.pow(Math.max(0,(Math.abs(q-.5)-.40)/.10),1.6),wr=.014*Math.sin(t*22+q*8)*Math.sin(q*Math.PI)+.008*Math.sin(q*36+t*9);v.push([xx,y+.579-.20*dr+wr,zz]);}for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){let k=j*(cols+1)+i;for(let ids of [[k,k+cols+1,k+1],[k+1,k+cols+1,k+cols+2]])triangles.push({mat:'duvet',p:ids.map(i=>v[i]),level:L,smooth:true});}for(let side of [-1,1])R('seam',[x-.91,.572,z+side*.60],[x+.34,.572,z+side*.60],.0018);};
 const pendant=(x,z)=>{R('frame',[x,2.96,z],[x,2.55,z],.009);B('frame',x,2.975,z,.11,.035,.11,false,.015);lathe('shade',x,z,[[.045,2.57],[.061,2.52],[.224,2.275],[.235,2.275],[.23,2.29],[.072,2.52],[.048,2.57]],36);lathe('lamp',x,z,[[0,2.35],[.078,2.35],[.078,2.36],[0,2.36]],32);};
 const rug=(x,z,w,d)=>F('rug_'+x+'_'+z,()=>{B('rug',x,.016,z,w,.012,d,false,.004);for(let a of [-1,1]){B('rugedge',x,.019,z+a*(d/2-.011),w-.015,.010,.016,false,.003);B('rugedge',x+a*(w/2-.011),.019,z,.016,.010,d-.015,false,.003);}},false);
 if(L===1){
  wall('x',7.45,3.86,8.85,y,3.00,[door('BEDROOM',7.0,.95,false)],'plaster',L,.12);
  F('living_sofa',()=>sofa(5.18,6.77));
  // Pillow stays entirely inside the sofa envelope; no free-standing throw or displaced collider.
  F('living_cushion',()=>{B('pillowAccent',5.80,.687,6.955,.38,.38,.19,false,.065);B('pillowAccent',4.64,.640,6.91,.28,.285,.17,false,.063);},false);rug(5.27,5.85,2.30,1.65);
  F('living_coffee',()=>{table(5.12,5.78,1.04,.48,.43);mug(4.96,5.78,.46);B('bookcover',5.33,.478,5.78,.19,.036,.13,false,.004);B('pages',5.33,.478,5.78,.183,.024,.125,false,.002);B('black',5.18,.472,5.65,.12,.018,.042,false,.008);});
  F('media',()=>{cabinet(5.03,3.72,1.55,.40,.43);B('black',5.03,.92,3.72,1.22,.68,.055,false,.018);B('screen',5.03,.92,3.76,1.15,.61,.009);});
  F('kitchen',()=>{
  for(let i=0;i<3;i++){let z=4.73+i*.60;B('cabinetpaint',8.43,i===0?.42:.48,z,.52,i===0?.64:.78,.58,false,.01);B('cabinetpaint',8.15,.49,z,.035,.70,.55,false,.006);B('frame',8.12,.76,z,.025,.018,.14);}
  B('frame',8.43,.055,5.33,.45,.10,1.76); // recessed plinth
  // Counter cutout, not a black square painted over the worktop.
  for(let [x,z,w,d] of [[8.175,5.33,.12,1.84],[8.685,5.33,.12,1.84],[8.43,4.52,.39,.22],[8.43,5.62,.39,1.26]])B('worktop',x,.91,z,w,.065,d,false,.006);
  B('steel',8.43,.775,4.81,.40,.017,.34,false,.008);for(let a of [-1,1]){B('steel',8.43+a*.193,.85,4.81,.016,.15,.36);B('steel',8.43,.85,4.81+a*.175,.39,.15,.014);}
  R('steel',[8.66,.95,4.81],[8.66,1.16,4.81],.014);R('steel',[8.66,1.16,4.81],[8.49,1.22,4.81],.014);R('steel',[8.49,1.22,4.81],[8.42,1.18,4.81],.014);B('frame',8.43,.787,4.81,.064,.008,.064,false,.014);
  B('black',8.43,.951,5.94,.48,.018,.48,false,.012);for(let i of [-1,1])for(let j of [-1,1]){let cx=8.43+i*.115,cz=5.94+j*.115;for(let k=0;k<20;k++){let a=k*Math.PI/10,b=(k+1)*Math.PI/10;R('hobmark',[cx+Math.cos(a)*.081,.963,cz+Math.sin(a)*.081],[cx+Math.cos(b)*.081,.963,cz+Math.sin(b)*.081],.0017);}}
  // Oven integrated into base, glass window and handle facing the room.
  B('black',8.125,.46,5.93,.020,.56,.51,false,.008);B('screen',8.111,.43,5.93,.009,.32,.43,false,.012);B('steel',8.099,.66,5.93,.03,.023,.43,false,.005);for(let k of [-1,1])B('steel',8.10,.73,5.93+k*.17,.027,.043,.043,false,.013);
  for(let i=0;i<3;i++){let z=4.73+i*.60;B('cabinetpaint',8.59,2.10,z,.33,.63,.58,false,.01);B('frame',8.40,1.91,z,.02,.015,.12);}B('backsplash',8.773,1.38,5.33,.012,.84,1.84);B('frame',8.58,1.76,5.33,.14,.024,1.7);B('lamp',8.58,1.742,5.33,.045,.012,1.55);
  B('frame',8.160,.073,4.42,.024,.116,.034,false,.004);B('frame',8.160,.073,6.24,.024,.116,.034,false,.004);
  B('oak',8.48,.953,5.35,.22,.018,.28,false,.008);lathe('ceramic',8.50,5.36,[[0,.963],[.045,.963],[.048,1.10],[.043,1.10],[.039,.98],[0,.98]],24);for(let k=0;k<3;k++)R('veneer',[8.49+k*.011,1.02,5.36],[8.48+k*.014,1.20,5.35+k*.013],.005);B('bookcover',8.45,.957,5.58,.19,.018,.14,false,.006);
  });
  F('fridge',()=>{B('appliance',8.41,.95,6.75,.66,1.88,.58,false,.022);B('steel',8.065,1.42,6.75,.027,.91,.55,false,.012);B('steel',8.065,.49,6.75,.027,.90,.55,false,.012);B('frame',8.033,1.12,6.54,.028,.28,.028,false,.008);B('frame',8.033,.73,6.54,.028,.26,.028,false,.008);});
  rug(11.65,6.45,2.08,1.80);F('dining_table',()=>{table(11.65,6.45,1.45,.82,.75);for(let x of [11.27,12.03])for(let z of [6.25,6.65]){plate(x,z,.781);B('steel',x+.135,.786,z,.015,.008,.13,false,.003);}lathe('ceramic',11.65,6.45,[[0,.78],[.047,.78],[.063,.82],[.052,.94],[.028,.98],[.023,.98],[.025,.94],[.042,.82],[0,.79]],28);});
  for(let x of [11.27,12.03])for(let sign of [-1,1])F('chair_'+x+'_'+sign,()=>chair(x,6.45+sign*.73,sign));
  F('sideboard',()=>cabinet(9.63,4.95,1.02,.40,.88));
  F('dining_sofa',()=>rotateKit(13.12,9.84,()=>sofa(13.12,9.84)));rug(12.20,9.84,2.12,2.30);F('dining_coffee',()=>table(11.92,9.84,.52,1.05,.43));
  F('dining_plant',()=>plant(15.42,7.82));
  F('dining_art',()=>art(10.65,3.374,.96,.58,'x',1),false);
  F('dining_art2',()=>art(8.924,8.10,.80,.48,'z',1),false);
  F('bed',()=>bed(7.28,10.23));
  F('bedroom_pillow_bevel',()=>{B('pillowAccent',7.63,.679,10.18,.225,.144,.38,false,.058);},false);
  F('bedside',()=>{rotateKit(7.96,9.08,()=>cabinet(7.96,9.08,.48,.40,.47,-1));lamp(7.96,9.08,.515);});
  F('dresser',()=>cabinet(4.60,11.34,.75,.45,.74,-1));
  F('bedroom_plant',()=>plant(4.45,7.98));
  F('bedroom_art',()=>art(5.12,7.524,.84,.48,'x',1),false);
  F('living_art',()=>art(3.994,5.0,.75,.48,'z',1),false);
  F('living_outlet',()=>{B('outlet',4.02,.34,5.40,.018,.08,.14,false,.004);for(let i of [-1,1])B('frame',4.032,.34,5.40+i*.038,.006,.018,.008);},false);
  F('dining_media',()=>{B('cabinetpaint',9.17,.34,9.78,.42,.54,1.40,false,.012);B('black',9.08,.96,9.78,.055,.65,1.14,false,.01);B('screen',9.112,.96,9.78,.010,.58,1.07,false,.006);B('oak',9.18,.625,9.78,.45,.04,1.42,false,.006);});
  F('dining_reading_lamp',()=>{B('frame',10.07,.026,10.76,.26,.05,.26,false,.026);R('frame',[10.07,.05,10.76],[10.07,1.44,10.76],.013);B('linen',10.07,1.49,10.76,.27,.22,.27,false,.055);B('lamp',10.07,1.38,10.76,.18,.016,.18,false,.02);});
  F('bedroom_outlet',()=>{B('outlet',8.765,.34,11.36,.018,.08,.13,false,.004);for(let i of [-1,1])B('frame',8.753,.34,11.36+i*.032,.006,.018,.008);},false);
  F('dining_books',()=>{B('veneer',9.08,1.57,5.00,.24,.035,.85,false,.004);for(let i=0;i<5;i++)B(i%2?'accent':'linen',9.13,1.69,4.70+i*.11,.16,.20,.065,false,.004);},false);
  pendant(11.65,6.45);
  for(const [x,z] of [[5.2,5.0],[7.9,5.5],[6.6,9.5],[13.12,9.84]]){B('frame',x,2.96,z,.27,.055,.27);B('lamp',x,2.92,z,.23,.036,.23,false,.025);}
 }
 if(L>=2){
  F('upper_sofa',()=>sofa(5.18,6.77));rug(5.27,5.85,2.30,1.65);F('upper_coffee',()=>{table(5.12,5.78,1.04,.48,.43);mug(4.96,5.78,.46);});F('upper_media',()=>{cabinet(5.03,3.72,1.55,.40,.43);B('black',5.03,.92,3.72,1.22,.68,.055,false,.018);B('screen',5.03,.92,3.76,1.15,.61,.009);});
  F('upper_bed',()=>bed(7.28,10.23));F('upper_bedside',()=>{rotateKit(7.96,9.08,()=>cabinet(7.96,9.08,.48,.40,.47,-1));lamp(7.96,9.08,.515);});F('upper_dresser',()=>cabinet(4.60,11.34,.75,.45,.74,-1));
  F('upper_dining_table',()=>{table(11.65,6.45,1.45,.82,.75);for(let x of [11.27,12.03])for(let z of [6.25,6.65])plate(x,z,.781);});for(let x of [11.27,12.03])for(let sign of [-1,1])F('upper_chair_'+x+'_'+sign,()=>chair(x,6.45+sign*.73,sign));
  F('upper_living_sofa',()=>rotateKit(13.12,9.84,()=>sofa(13.12,9.84)));F('upper_living_table',()=>table(11.92,9.84,.52,1.05,.43));F('upper_living_plant',()=>plant(15.42,7.82));rug(11.65,6.45,2.08,1.80);pendant(11.65,6.45);
  for(const [x,z] of [[5.2,5],[6.6,9.5],[13.12,9.84]]){B('frame',x,2.96,z,.27,.055,.27);B('lamp',x,2.92,z,.23,.036,.23,false,.025);}
 }
 if(L===0){rug(12,1.25,1.85,1.10);for(let x of [9.8,14.35])F('lobby_bench_'+x,()=>{B('seat',x,.46,2.83,1.52,.17,.40,false,.045);legs(x,2.83,1.45,.36,.37);B('seat',x,.72,2.99,1.45,.32,.10,false,.035);});for(let i=0;i<10;i++){B('frame',4.45+i%5*.26,.95+Math.floor(i/5)*.22,3.18,.245,.20,.10);B('brass',4.45+i%5*.26,.95+Math.floor(i/5)*.22,3.12,.055,.018,.018);}F('lobby_plant1',()=>plant(15.20,1.15));F('lobby_plant2',()=>plant(9.0,1.15));}
 for(let c of [2,6,10,14]){B('frame',c,2.965,2.72,.24,.044,.24);B('lamp',c,2.938,2.72,.20,.015,.20);}
 // Continuous reinforced-concrete switchback stair flights. One closed stepped prism per flight.
 if(L<3){
  const r=spec.riser,step=spec.tread,run=11*step,thick=.18;
  function flight(x0,x1,start,dir,base,label){
   const pt=(x,s,h)=>[x,h,start+dir*s], id=`STAIR_${L}_${label}`;
   function face(mat,a,b,c,out){const u=b.map((v,i)=>v-a[i]),v=c.map((v,i)=>v-a[i]);const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];if(Math.hypot(...n)<1e-9)return;if(n.reduce((sum,v,i)=>sum+v*out[i],0)<0)[b,c]=[c,b];triangles.push({mat,p:[a,b,c],level:L,stair:id});}
   function quad(mat,a,b,c,d,out){face(mat,a,b,c,out);face(mat,a,c,d,out);}
   const lower=s=>base-thick+s*r/step;
   for(let i=0;i<11;i++){
    const a=i*step,b=(i+1)*step,top=base+(i+1)*r,previous=base+i*r,za=start+dir*a,zb=start+dir*b;
    // Real tread support and conservative solid volume extend down to the sloping underside.
    const low=lower(a),z0=Math.min(za,zb),z1=Math.max(za,zb);
    colliders.push({id:id+'_T'+i,mat:'concrete',x:(x0+x1)/2,y:(top+low)/2,z:(z0+z1)/2,w:x1-x0,h:top-low,d:z1-z0,level:L,walkable:true});
    supports.push({x0,x1,z0,z1,y:top});
    quad('concrete',pt(x0,a,top),pt(x1,a,top),pt(x1,b,top),pt(x0,b,top),[0,1,0]);
    quad('concrete',pt(x0,a,lower(a)),pt(x1,a,lower(a)),pt(x1,b,lower(b)),pt(x0,b,lower(b)),[0,-1,0]);
    quad('concrete',pt(x0,a,previous),pt(x1,a,previous),pt(x1,a,top),pt(x0,a,top),[0,0,-dir]);
    for(const [x,sgn] of [[x0,-1],[x1,1]]){
     const q0=pt(x,a,lower(a)),q1=pt(x,b,lower(b)),q2=pt(x,b,top),q3=pt(x,a,top),q4=pt(x,a,previous);
     face('concrete',q1,q2,q3,[sgn,0,0]);face('concrete',q1,q3,q4,[sgn,0,0]);face('concrete',q1,q4,q0,[sgn,0,0]);
    }
    box('frame',(x0+x1)/2,top+.003,start+dir*(a+.026),x1-x0-.12,.006,.034,false,L,id+'_NOSING_'+i);
   }
   quad('concrete',pt(x0,0,lower(0)),pt(x1,0,lower(0)),pt(x1,0,base),pt(x0,0,base),[0,0,-dir]);
   quad('concrete',pt(x0,run,lower(run)),pt(x1,run,lower(run)),pt(x1,run,base+1.6),pt(x0,run,base+1.6),[0,0,dir]);
   // Rails anchored to actual tread tops, not interpolated positions in midair.
   for(const [x,outer] of (label==='UP'?[[.40,true],[1.90,false]]:[[2.10,false],[3.60,true]])){
    const topAt=s=>base+r/2+s*r/step+1.02;
    rod('railOak',pt(x,.035,topAt(.035)),pt(x,run-.035,topAt(run-.035)),.023,L);
    if(!outer)rod('frame',pt(x,.035,topAt(.035)-.83),pt(x,run-.035,topAt(run-.035)-.83),.015,L);
    for(let i=0;i<11;i++)for(let j=0;j<(outer?1:3);j++){
     if(outer&&i%3!==0&&i!==10)continue;
     const station=(i+(outer?.5:(j+.5)/3))*step,foot=base+(i+1)*r,top=topAt(station),zz=start+dir*station,main=outer||j===1&&i%3===0;
     box('frame',x,(foot+top)/2,zz,main?.040:.020,top-foot,main?.040:.020,false,L,id+'_POST_'+i+'_'+j+'_'+x);
     if(main)box('frame',x,foot+.009,zz,.080,.018,.080,false,L);
    }
    colliders.push({id:id+'_GUARD_'+x,x,y:base+1.35,z:start+dir*run/2,w:.065,h:2.70,d:run,level:L});
   }
  }
  flight(.24,1.98,3.4,1,y,'UP');flight(2.02,3.86,6.7,-1,y+1.6,'RETURN');
  // Landing spans between the actual side walls; no disconnected bridge or floating trim.
  slab(.24,3.86,6.7,8.1,y+1.6,L,'concrete',.18);
  const gy=y+1.6,gz=8.035,gx0=.34,gx1=3.76,span=(gx1-gx0)/3;
  for(let j=0;j<=3;j++){let x=gx0+span*j;box('frame',x,gy+.54,gz,.042,1.08,.042,false,L);box('frame',x,gy+.01,gz,.09,.020,.09,false,L);}
  for(let j=0;j<3;j++){let x=gx0+span*(j+.5);box('guardglass',x,gy+.555,gz,span-.053,.95,.014,false,L);for(let a of [-1,1])box('frame',x+a*(span/2-.05),gy+.18,gz,.044,.06,.038,false,L);}
  box('railOak',(gx0+gx1)/2,gy+1.09,gz,gx1-gx0+.045,.035,.045,false,L);
  colliders.push({id:'STAIR_HALF_GUARD_'+L,mat:'frame',x:(gx0+gx1)/2,y:gy+.55,z:gz,w:gx1-gx0+.045,h:1.1,d:.065,level:L});
 }
 if(L>0){rail(.35,8.16,3.65,8.16,y+.008,y+.008,L);}
 // Top storey has no next ascending flight: close the unused edge with a guard.
 if(L===3){rail(.35,3.34,1.98,3.34,y+.008,y+.008,L);}

 }
 // Roof at wall-plate 12.8, 18° pitch; ridge height derived from 6m half span.
 slab(0,16,0,12,12.8,3,'concrete',.20);box('ceiling',8,12.594,6,16,.012,12,false,3);
 const pitch=Math.tan(18*Math.PI/180),e=12.8-.6*pitch,ridge=12.8+6*pitch;
 const A=[-.6,e,-.6],B=[16.6,e,-.6],C=[16.6,e,12.6],D=[-.6,e,12.6],E=[6,ridge,6],F=[10,ridge,6];
 for(let t of [[A,E,F],[A,F,B],[B,F,C],[C,F,E],[C,E,D],[D,E,A]])triangles.push({mat:'roof',p:t,level:4});
 // Decorative ventilated dormer: main roof is continuous, attic remains non-playable.
 const d0=1.4,d1=4.28,du0=6.85,du1=9.15,de=14.19,dr=14.68,baseH=12.8+d0*pitch;
 box('stucco',8,(de+baseH)/2,d0,du1-du0,de-baseH,.14,false,4);
 function triFace(mat,a,b,c){triangles.push({mat,p:[a,b,c],level:4});}
 triFace('stucco',[du0,de,d0],[8,dr,d0],[du1,de,d0]);
 triFace('stucco',[du0,baseH,d0],[du0,12.8+d1*pitch,d1],[du0,de,d0]);triFace('stucco',[du1,baseH,d0],[du1,de,d0],[du1,12.8+d1*pitch,d1]);
 let dl=[du0-.18,de-.025,d0-.20],dm=[8,dr,d0-.20],dd=[du1+.18,de-.025,d0-.20],bl=[du0,de,d1],bm=[8,12.8+5.5*pitch,5.5],br=[du1,de,d1];
 triFace('roof',dl,bl,bm);triFace('roof',dl,bm,dm);triFace('roof',dm,bm,br);triFace('roof',dm,br,dd);rod('coping',dm,bm,.048,4);rod('frame',dl,dm,.047,4);rod('frame',dm,dd,.047,4);
 box('frame',8,baseH+.47,d0-.085,1.04,.63,.045,false,4);for(let i=0;i<6;i++)box('coping',8,baseH+.22+i*.09,d0-.122,.85,.035,.045,false,4);
 for(const [a,b] of [[A,B],[B,C],[C,D],[D,A]]){rod('frame',a,b,.075,4);rod('wood',a.map((v,i)=>i===1?v-.11:v),b.map((v,i)=>i===1?v-.11:v),.047,4);}rod('coping',E,F,.095,4);
 for(let u of [.18,15.82])for(let z of [-.23,12.23]){rod('frame',[u,e-.07,z],[u,.18,z],.05,4);rod('frame',[u,e-.07,z],[u,e-.07,z<0?-.6:12.6],.05,4);for(let y=1;y<12;y+=2.4)box('frame',u,y,z,.14,.035,.14,false,4);sockets[`ROOF_DRAIN_${u}_${z}`]={position:toWorld(u,.18,z)};}
 // Door canopy entirely overhead, not in pedestrian reservation.
 box('frame',12,2.33,.03,.30,.12,.12,false,0);box('lamp',12,2.31,-.035,.20,.06,.045,false,0);box('coping',12,2.57,-.40,2.75,.14,.95,false,0);for(let u of [10.8,13.2])rod('frame',[u,2.1,.02],[u,2.53,-.80],.025,0);
 // HZ100-A17: mounted lobby fixtures outside the tested circulation envelope.
 box('veneer',8.13,1.295,3.125,1.30,.67,.23,true,0,'COL_A17_MAIL_BANK');
 for(let i=0;i<8;i++){const u=7.67+(i%4)*.306,yy=1.155+Math.floor(i/4)*.292;
  box('frame',u,yy,2.998,.286,.258,.027,false,0,'A17_MAIL_LEAF_'+i);
  box('brass',u,yy+.045,2.979,.152,.016,.014,false,0,'A17_MAIL_SLOT_'+i);
  box('coping',u,yy-.056,2.980,.064,.026,.011,false,0,'A17_MAIL_TAG_'+i);
 }
 box('frame',13.26,1.39,.282,.162,.260,.046,false,0,'A17_INTERCOM_BACK');
 box('steel',13.26,1.399,.307,.135,.223,.017,false,0,'A17_INTERCOM_FRONT');
 for(let i=0;i<5;i++)box('black',13.26,1.435+i*.012,.316,.074,.003,.007,false,0,'A17_INTERCOM_LATTICE_'+i);
 box('brass',13.26,1.328,.318,.039,.037,.016,false,0,'A17_INTERCOM_KEY');
 sockets.SOCKET_A17_MAILBOX={position:toWorld(8.13,1.295,2.99),kind:'mail-bank'};
 sockets.SOCKET_A17_LOBBY_INTERCOM={position:toWorld(13.26,1.39,.327),kind:'local-only-intercom'};
 sockets.ENTRY={position:toWorld(12,.012,0),heading:Math.PI/2};sockets.LOBBY={position:toWorld(12,.012,2.65)};sockets.UNIT_101={position:toWorld(6.7,3.208,3.3)};sockets.STAIR_GROUND={position:toWorld(1.155,.012,3.35)};
 // Actual stepped route: local [u,footY,z], with a distinct upper corridor and doorway.
 path.push([12,.012,-2],[12,.012,1.0],[12,.012,2.35],[1.155,.012,2.35],[1.155,.012,3.35]);for(let i=0;i<11;i++)path.push([1.155,(i+1)*spec.riser,3.4+(i+.5)*.3]);path.push([1.155,1.6,7.35],[2.845,1.6,7.35]);for(let i=0;i<11;i++)path.push([2.845,1.6+(i+1)*spec.riser,6.7-(i+.5)*.3]);path.push([2.845,3.208,3.25],[2.845,3.208,2.6],[6.7,3.208,2.6],[6.7,3.208,4.3]);
// V2 exterior finishes: true soffits, shadow lines and layered reveals. No change to walkable solids.
 for (const w of windows) {
  const {axis,at,a,b,y,h,level:L}=w;
  const out=axis==='x'?(at<6?-1:1):(at<8?-1:1), mid=(a+b)/2, width=b-a;
  const trim=(mat,u,yy,ww,hh,depth,off)=>box(mat,axis==='x'?u:at+out*off,yy,axis==='x'?at+out*off:u,axis==='x'?ww:depth,hh,axis==='x'?depth:ww,false,L);
  const inner=(mat,u,yy,ww,hh,depth,off)=>box(mat,axis==='x'?u:at-out*off,yy,axis==='x'?at-out*off:u,axis==='x'?ww:depth,hh,axis==='x'?depth:ww,false,L);
  // Broad lintel and sill with an actual drip lip; layered sides stand off the facade.
  for(const u of [a-.065,b+.065])trim('pale',u,y+h/2,.115,h+.11,.048,.145);
  trim('pale',mid,y+h+.075,width+.30,.125,.082,.164);
  trim('coping',mid,y-.085,width+.32,.065,.37,.09);
  trim('frame',mid,y-.12,width+.22,.018,.035,.275);
  // Interior reveals and stool so windows read as full-depth openings, not clipped voids.
  for(const u of [a-.025,b+.025])inner('plaster',u,y+h/2,.08,h-.05,.19,.145);
  inner('plaster',mid,y+h+.015,width-.02,.06,.18,.145);
  inner('baseboard',mid,y-.07,width-.06,.03,.20,.10);
  inner('coping',mid,y-.02,width-.02,.06,.24,.12);
 }
 for(let L=1;L<4;L++){
  let y=L*3.2;
  for(let c of [6,10]){
   // Balcony ceilings close against the upper slab; small soffit lamp and drip edge.
   box('ceiling',c,y+2.985,.81,3.23,.020,1.59,false,L);
   box('pale',c,y-.09,.035,3.24,.18,.14,false,L);
   box('frame',c,y-.155,-.047,3.18,.018,.035,false,L);
   box('frame',c,y+2.957,.90,.21,.035,.21,false,L);
   box('lamp',c,y+2.93,.90,.17,.018,.17,false,L);
   // Fascia-mounted narrow planter lip and vertical fascia returns, outside walking route.
   box('coping',c-1.05,y+.38,.385,.70,.044,.36,false,L);
   for(let u of [c-1.64,c+1.64])box('pale',u,y+1.51,.048,.09,2.92,.10,false,L);
  }
  // Side and rear horizontal belt courses, subtle rather than oversized bands.
  for(let u of [.015,15.985])box('pale',u,y-.045,6,.09,.105,11.90,false,L);
  box('pale',8,y-.045,11.985,15.92,.105,.09,false,L);
 }
 // Ground floor masonry termination and entrance identification, all flush to exterior.
 box('coping',8,3.17,.015,16,.14,.14,false,0);
 box('coping',8,3.17,11.985,16,.14,.14,false,0);
 for(let u of [.015,15.985])box('coping',u,3.17,6,.14,.14,12,false,0);
 box('frame',12,2.79,.002,1.12,.23,.065,false,0);
 for(let u of [11.54,12.46])box('brass',u,2.79,-.037,.035,.15,.012,false,0);
 // Closed roof build-up. Reverse-wound underside is visible from street; fascia covers roof thickness.
 for(const t of [[A,E,F],[A,F,B],[B,F,C],[C,F,E],[C,E,D],[D,E,A]]){
  triangles.push({mat:'soffit',p:[...t].reverse().map(v=>[v[0],v[1]-.11,v[2]]),level:4});
 }
 for(const [a,b] of [[A,B],[B,C],[C,D],[D,A]]){
  const aa=[a[0],a[1]-.11,a[2]],bb=[b[0],b[1]-.11,b[2]];
  triangles.push({mat:'fascia',p:[a,b,bb],level:4},{mat:'fascia',p:[a,bb,aa],level:4});
 }
 // Flat soffit panels with narrow shadow gap at the wall, underside below roof skin.
 for(const z of [-.30,12.30])box('soffit',8,e-.105,z,17.14,.055,.60,false,4);
 for(const u of [-.30,16.30])box('soffit',u,e-.105,6,.60,.055,12,false,4);
 for(let u=0;u<=16;u+=.8)for(const z of [-.30,12.30])box('fascia',u,e-.136,z,.026,.012,.58,false,4);
 for(let z=.4;z<12;z+=.8)for(const u of [-.30,16.30])box('fascia',u,e-.136,z,.58,.012,.026,false,4);
 // Remove skirting on void-facing wall segments above ground; retain it on actual floors.
 for(let i=boxes.length-1;i>=0;i--){const b=boxes[i];if(b.mat!=='baseboard'||b.level===0||b.w>.025||b.d<.10||!((b.x>.24&&b.x<.29)||(b.x>3.82&&b.x<3.87)))continue;const a=b.z-b.d/2,c=b.z+b.d/2;if(c<=3.4||a>=8.1)continue;boxes.splice(i,1);for(const [lo,hi] of [[a,Math.min(c,3.4)],[Math.max(a,8.1),c]])if(hi-lo>1e-5)boxes.push({...b,id:b.id+'_'+lo,z:(lo+hi)/2,d:hi-lo});}
  const solidIndex=buildPlanIndex(colliders,b=>[b.x-b.w*.5,b.x+b.w*.5,b.z-b.d*.5,b.z+b.d*.5]);
  const supportIndex=buildPlanIndex(supports,b=>[b.x0,b.x1,b.z0,b.z1],{margin:.001});
  // Include the complete swept leaf envelope, not just the closed opening.
  const doorIndex=buildPlanIndex(doors,d=>{const mid=(d.a+d.b)/2,x=d.axis==='x'?mid:d.at,z=d.axis==='x'?d.at:mid,R=1.5*d.width+.10;return [x-R,x+R,z-R,z+R];});
  return {boxes,rods,triangles,colliders,doors,windows,curtains,furniture,supports,sockets,path,ridge,solidIndex,supportIndex,doorIndex};}
export function supportAt(model,u,z,foot,step=.20){let best=-Infinity;for(const s of model.supportIndex?.at(u,z)??model.supports)if(u>=s.x0-1e-6&&u<=s.x1+1e-6&&z>=s.z0-1e-6&&z<=s.z1+1e-6&&s.y<=foot+step+1e-6)best=Math.max(best,s.y);return best;}
export function canOccupy(model,u,y,z,r=.28,h=1.75,open=new Set()){for(const b of (r<=.28?model.solidIndex?.at(u,z):null)??model.colliders){if(b.y+b.h/2<=y+(b.walkable?.16:.021)||b.y-b.h/2>=y+h-.02)continue;let dx=Math.max(Math.abs(u-b.x)-b.w/2,0),dz=Math.max(Math.abs(z-b.z)-b.d/2,0);if(dx*dx+dz*dz<r*r-1e-8)return false;}for(const d of (r<=.28?model.doorIndex?.at(u,z):null)??model.doors){if(open.has(d.id))continue;let x=d.axis==='x'?(d.a+d.b)/2:d.at,zz=d.axis==='x'?d.at:(d.a+d.b)/2,w=d.axis==='x'?d.width:.10,dd=d.axis==='x'?.10:d.width;if(y+h>d.y&&y<d.y+d.h){let dx=Math.max(Math.abs(u-x)-w/2,0),dz=Math.max(Math.abs(z-zz)-dd/2,0);if(dx*dx+dz*dz<r*r)return false;}}return true;}

// Cloth edges are anchored to the track: open stacks sit outside the centre of the glass.
export function curtainProfile(width,openness,sign,t,v){const o=Math.max(0,Math.min(1,openness)),edge=width/2+.045,closed=edge+.018,stack=Math.min(.18,width*.16),span=closed+(stack-closed)*o;const x=sign*(edge-span*t),amp=.038+.018*o;const taper=Math.min(1,(1-t)*12);const z=(amp*Math.sin(t*Math.PI*12+.22*v)*(0.80+.20*v)+.006*Math.sin(v*Math.PI)*Math.sin(t*9))*taper;return [x,v,z];}


// Door leaf position and player-circle overlap in local metres; shared by preview and regression tests.
export function doorLeafHit(d,angle,u,foot,z,r=.28,h=1.75){if(foot+h<=d.y||foot>=d.y+d.h)return false;let n=(d.id==='ENTRY'||d.id.startsWith('BAL_'))?2:1,w=d.width/n-.018;for(let i=0;i<n;i++){let sign=i===0?1:-1,hinge=i===0?.008:d.width-.008;let lx=d.axis==='x'?u-d.a-hinge:z-d.a-hinge,lz=d.axis==='x'?z-d.at:d.at-u;let a=sign*angle*(d.id==='ENTRY'?1:-1),co=Math.cos(a),si=Math.sin(a),x=co*lx-si*lz,zz=si*lx+co*lz;let dx=Math.max(Math.abs(x-sign*w/2)-w/2,0),dz=Math.max(Math.abs(zz)-.046,0);if(dx*dx+dz*dz<r*r)return true;}return false;}

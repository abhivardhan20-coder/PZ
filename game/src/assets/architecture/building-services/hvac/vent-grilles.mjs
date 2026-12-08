// Original texture-free louver profiles; source node names identify two nominal sizes.
export const definitions=Object.freeze([
 {id:'PZ-ARCH-HVAC-GRILLE-001',dimensions:[.30,.15,.020]},
 {id:'PZ-ARCH-HVAC-GRILLE-002',dimensions:[.30,.30,.020]}
].map(d=>Object.freeze({...d,version:1,category:'architecture/building-services/hvac/grilles',tags:['hvac','ventilation','mountable','architecture'],sourceUid:'b4af8f4a8be04afb86a4a1503bc3a65b',state:'static-visual',mount:'wall-or-ceiling',forward:'+Z',lods:3})));
export function build(k,tier,id){
 const {T,box,mat}=k,p=new T.Group(),[w,h,d]=definitions.find(x=>x.id===id).dimensions,t=.014,frame=mat(0xd3d8d4,.58,.25),back=mat(0x323a38,.91),slat=mat(0xbfc7c3,.64,.2);
 box(p,back,w-2*t,h-2*t,.004,0,h/2,-d/2+.002);
 for(const x of [-w/2+t/2,w/2-t/2])box(p,frame,t,h,d,x,h/2,0);
 for(const y of [t/2,h-t/2])box(p,frame,w-2*t,t,d,0,y,0);
 const n=tier===2?3:tier===1?5:Math.max(6,Math.floor((h-2*t)/.020));
 for(let i=0;i<n;i++){const o=box(p,slat,w-2*t,.007,.012,0,t+(h-2*t)*(i+.5)/n,.002);o.rotation.x=-.36;}
 return p;
}

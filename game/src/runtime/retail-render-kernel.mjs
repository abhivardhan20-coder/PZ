// Exact retail static geometry kernels shared by initial assembly and workers.
export function bakeryBox(T,beveledBox,b,scale){
  const g=b.form==='pastry'?new T.SphereGeometry(.5,12,8).scale(b.w,b.h,b.d):b.form==='croissant'?new T.TorusGeometry(.34,.16,6,14,Math.PI*1.52).rotateX(-Math.PI/2).scale(b.w,b.h/.32,b.d):b.form==='cylinder'?new T.CylinderGeometry(b.w/2,b.w/2,b.h,24,1,false).scale(1,1,b.d/b.w):b.form==='bowl'?new T.LatheGeometry([new T.Vector2(0,-.5),new T.Vector2(.23,-.5),new T.Vector2(.49,.46),new T.Vector2(.5,.5),new T.Vector2(.46,.5),new T.Vector2(.18,-.39),new T.Vector2(0,-.39)],16).scale(b.w,b.h,b.d):beveledBox(T,b.w,b.h,b.d,/countertop|_pull/.test(b.id)?.007:0,3);if(b.yaw)g.rotateY(b.yaw);g.translate(b.x,b.y,b.z);
  const uv=g.attributes.uv;for(let i=0;i<uv.count;i++){const n=g.attributes.normal,w=Math.abs(n.getX(i))>.7?b.d:b.w,h=Math.abs(n.getY(i))>.7?b.d:b.h,k=scale;uv.setXY(i,uv.getX(i)*w/k,uv.getY(i)*h/k);}
return g;
}
export function pharmacyBox(T,beveledBox,o,scale){
const g=o.form==='cylinder'?new T.CylinderGeometry(o.w/2,o.w/2,o.h,12,1,false).scale(1,1,o.d/o.w):beveledBox(T,o.w,o.h,o.d,/supply_cabinet|counter_surface|back_door|seat_cushion|seat_arm/.test(o.id)?Math.min(.025,o.w/5,o.h/5,o.d/5):0,3),uv=g.attributes.uv,d=scale;
 if(!o.mat.startsWith('pack'))for(let i=0;i<uv.count;i++){const k=g.attributes.normal;const x=Math.abs(k.getX(i)),y=Math.abs(k.getY(i));uv.setXY(i,uv.getX(i)*(x>.7?o.d:o.w)/d,uv.getY(i)*(y>.7?o.d:o.h)/d);}g.translate(o.x,o.y,o.z);
return g;
}
export function retailFloor(T,points,scale){const f=new T.Shape();points.forEach(([x,z],i)=>i?f.lineTo(x,-z):f.moveTo(x,-z));f.closePath();const g=new T.ShapeGeometry(f);g.rotateX(-Math.PI/2);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/scale,uv.getY(i)/scale);g.computeBoundingSphere();return g;}
export function regenerateRetail(T,beveledBox,merge,compact,spec){
 const {kind,rows,scale,compactEnabled,floor}=spec;
 if(!['A15','A16'].includes(kind)||!Number.isFinite(scale)||scale<=0)throw Error('Invalid retail recipe');
 if(floor){if(!Array.isArray(floor)||floor.length<3||floor.length>1000)throw Error('Invalid retail floor');return retailFloor(T,floor,scale);}
 if(!Array.isArray(rows)||!rows.length||rows.length>20000)throw Error('Invalid retail rows');
 const emit=kind==='A15'?bakeryBox:pharmacyBox,gs=[];let g;
 try{for(const r of rows)gs.push(emit(T,beveledBox,r,scale));g=merge(T,gs);if(compactEnabled){const c=compact(T,g);if(c!==g){g.dispose();g=c;}}g.computeBoundingSphere();return g;}finally{for(const p of gs)p.dispose();}
}
export function packRetail(T,beveledBox,merge,compact,spec){const g=regenerateRetail(T,beveledBox,merge,compact,spec);try{return {attributes:Object.entries(g.attributes).map(([name,a])=>({name,itemSize:a.itemSize,array:a.array,normalized:a.normalized})),index:g.index?.array??null};}finally{g.dispose();}}

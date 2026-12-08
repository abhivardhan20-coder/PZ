// Reference HV-B023: YXZ, yaw -= movementX*.0022, pitch -= movementY*.0022.
export const sensitivity=.0022, pitchLimit=1.49;
export function lookStep(yaw,pitch,dx,dy){return [yaw-dx*sensitivity,Math.max(-pitchLimit,Math.min(pitchLimit,pitch-dy*sensitivity))];}
export function direction(yaw,pitch){return [-Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch)];}
// Slab intersection with a local AABB, ray direction must be unit length.
export function hitBox(o,d,b,limit=Infinity){let lo=0,hi=limit;for(let k=0;k<3;k++){const c=k===0?b.x:k===1?b.y:b.z,h=(k===0?b.w:k===1?b.h:b.d)/2,min=c-h,max=c+h,axis=d[k],origin=o[k];if(Math.abs(axis)<1e-9){if(origin<min||origin>max)return Infinity;continue;}let a=(min-origin)/axis,v=(max-origin)/axis;if(a>v){const tmp=a;a=v;v=tmp;}lo=Math.max(lo,a);hi=Math.min(hi,v);if(lo>hi)return Infinity;}return lo;}
export function doorBox(d){return {x:d.axis==='x'?(d.a+d.b)/2:d.at,y:d.y+d.h/2,z:d.axis==='x'?d.at:(d.a+d.b)/2,w:d.axis==='x'?d.width:.085,h:d.h,d:d.axis==='x'?.085:d.width};}
// Closed and locked doors are batched; intersect their exact opening bounds, not a nearest-door radius.
export function selectTarget(origin,dir,targets,obstacles,maxDistance=2.6){let best=null,dist=maxDistance;for(const t of targets){const limit=Math.min(maxDistance,t.maxDistance??maxDistance);const h=t.distance??hitBox(origin,dir,t.box,limit);if(Number.isFinite(h)&&h>=0&&h<=limit&&(!best||h<dist)){best=t;dist=h;}}if(!best)return null;for(const b of obstacles){const h=hitBox(origin,dir,b,dist);if(h<dist-.025)return null;}return {...best,distance:dist};}

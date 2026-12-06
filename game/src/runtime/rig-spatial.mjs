// Immutable 2D broadphase. Keep original narrow phase/order. A radius-expanded
// insertion prevents misses at boundaries; queries return existing arrays.
const NONE=Object.freeze([]);
export function buildPlanIndex(values,bounds,{cell=2.25,margin=.28}={}){
 const rows=new Map();let maxBucket=0,entries=0;
 for(const v of values){
  const [a,b,c,d]=bounds(v),x0=Math.floor((a-margin)/cell),x1=Math.floor((b+margin)/cell),z0=Math.floor((c-margin)/cell),z1=Math.floor((d+margin)/cell);
  for(let x=x0;x<=x1;x++){
   let row=rows.get(x);if(!row){row=new Map();rows.set(x,row);}
   for(let z=z0;z<=z1;z++){let bag=row.get(z);if(!bag){bag=[];row.set(z,bag);entries++;}
    bag.push(v);maxBucket=Math.max(maxBucket,bag.length);
   }
  }
 }
 return {at(x,z){return rows.get(Math.floor(x/cell))?.get(Math.floor(z/cell))??NONE;},maxBucket,entries};
}
export function makeDoorAngles(doorMeshes){
 const shared=new Map();
 return ()=>{for(const [id,d] of doorMeshes)shared.set(id,d.angle);return shared;};
}
export function createShadowInvalidator(interval=120){
 let last=-Infinity,dirty=false,updates=0;
 return {mark(){dirty=true;},consume(now,castersMoving=false){
  if(!dirty||(castersMoving&&now-last<interval))return false;
  last=now;dirty=false;updates++;return true;
 },get updates(){return updates;}};
}

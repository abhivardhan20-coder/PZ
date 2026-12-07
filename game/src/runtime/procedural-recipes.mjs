// Versioned, renderer-independent geometry recipes. Authoritative descriptors
// are emitted through the existing shell builder; no parallel world or collider store.
export const GENERATOR_VERSION=1;
export function streamSeed(seed,...scope){if(!Number.isSafeInteger(seed))throw Error('Invalid world seed');let h=2166136261;for(const ch of JSON.stringify([seed,...scope])){h=Math.imul(h^ch.charCodeAt(0),16777619);}return h>>>0;}
export function seededStream(seed,...scope){let n=streamSeed(seed,...scope);return ()=>{n=(n+0x6d2b79f5)|0;let x=Math.imul(n^(n>>>15),n|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296;};}
export function tableRecipe({width:w,depth:d,height:h=.745,top='interiorOak',frame='darkOak',feet='satinNickel'}){
 if(![w,d,h].every(Number.isFinite)||w<.30||d<.30||h<.18||w>8||d>5||h>2)throw Error('Invalid table dimensions');
 if(![top,frame,feet].every(x=>typeof x==='string'&&x.length>0))throw Error('Invalid material key');
 const parts=[{id:'top',material:top,x:0,z:0,w,h:.052,d,y:h-.026,solid:true}];
 for(const u of [-1,1])for(const v of [-1,1]){
  const x=u*(w*.5-.108),z=v*(d*.5-.103),key=(u<0?'left':'right')+'-'+(v<0?'front':'rear');
  parts.push({id:'leg-'+key,material:frame,x,z,w:.048,h:h-.052,d:.046,y:(h-.052)/2,solid:false},{id:'foot-'+key,material:feet,x,z,w:.050,h:.012,d:.049,y:.006,solid:false});
 }
 parts.push({id:'apron-front',material:frame,x:0,z:-.5*d+.055,w:w-.16,h:.076,d:.051,y:h-.082,solid:false});
 return {version:GENERATOR_VERSION,parts,sockets:{surface:[0,h,0],approach:[0,0,d/2+.65]},bounds:{min:[-w/2,0,-d/2],max:[w/2,h,d/2]}};
}
export function emitTable(recipe,x,z,solid,visual){
 if(!Number.isFinite(x)||!Number.isFinite(z))throw Error('Invalid placement');
 for(const p of recipe.parts)(p.solid?solid:visual)(p.material,x+p.x,p.id==='apron-front'?z-.5*recipe.bounds.max[2]*2+.055:z+p.z,p.w,p.h,p.d,p.y);
}

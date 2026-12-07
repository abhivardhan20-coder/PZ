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

// Emit the authored cabinet grammar in the original order. The caller owns
// collider, rotation, replacement slots and persistent identity. A continuous
// carcass collision remains intact even when render parts are replaced.
export function emitCabinet({x,z,width:w,depth:d,height:h,open=false},B){
 if(![x,z,w,d,h].every(Number.isFinite)||w<.22||d<.12||h<.25||w>8||d>3||h>4||typeof open!=='boolean')throw Error('Invalid cabinet definition');
 B('darkOak',x,.055,z,w-.08,.11,d-.06);
 for(const u of [-1,1])B('interiorOak',x+u*(w/2-.024),h/2,z,.048,h,d);
 B('darkOak',x,h/2,z-d/2+.025,w-.096,h,.05);
 B('interiorOak',x,h-.022,z,w,.044,d);
 if(open){for(let j=0;j<4;j++){const Y=.13+j*(h-.23)/4;B('interiorOak',x,Y,z,w-.096,.033,d-.06);for(let a=0;a<Math.floor(w/.13);a++){const hh=.13+(a%5)*.025;if(Y+hh>h-.06)continue;B(['paperEdge','dustyBlue','darkOak','cushion'][a%4],x-w/2+.11+a*.125,Y+.017+hh/2,z+.035,.075+(a%3)*.012,hh,d*.59);}}}
 else{const N=Math.max(2,Math.round(w/.48));for(let j=0;j<N;j++){const X=x-w/2+(j+.5)*w/N;B('interiorOak',X,h*.52,z+d/2-.018,w/N-.025,h-.16,.036);B('metal',X,h*.72,z+d/2+.014,.105,.022,.027);}}
}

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

// A10 upholstered seating grammar, version 1. The caller retains collision,
// placement IDs, donor slots and rotation; the descriptor callback owns details.
export function emitUpholsteredSeat({x,z,width:w,depth:d,back=1,fabric:fab='upholstery'},B){
 if(![x,z,w,d].every(Number.isFinite)||w<.6||w>4||d<.5||d>2||![-1,1].includes(back)||typeof fab!=='string'||!fab||typeof B!=='function')throw Error('Invalid upholstered seat definition');
   B('darkOak',x,.16,z,w-.10,.11,d-.062);
   for(const u of [-1,1])for(const v of [-1,1])B('darkOak',x+u*(w*.5-.145),.057,z+v*(d*.5-.13),.068,.114,.074);
   const basePad=B(fab,x,.278,z,w-.018,.18,d);basePad.radius=.025;
   const n=w<1?1:2,a=(w-.27)/n;
   for(let j=0;j<n;j++){
    const cx=x+(j-(n-1)/2)*a;
    const seatPad=B(fab,cx,.420,z-back*d*.095,a-.014,.141,d*.66);seatPad.radius=.026;
    const pad=B(fab,cx,.658,z+back*d*.35,a-.010,.403,.198);pad.tilt=back*.07;pad.radius=.024;
    B('upholsterySeam',cx,.422,z-back*d*.429,a-.078,.010,.009);
   }
   for(const j of [-1,1]){const arm=B(fab,x+j*(w*.5-.084),.479,z,.165,.235,d);arm.radius=.025;B('upholsterySeam',x+j*(w*.5-.084),.598,z,.10,.007,d*.81);}
   B('cushion',x-w*.24,.586,z+back*d*.175,Math.min(.33,w*.30),.251,.167,.12).radius=.035;
   if(n>1)B('dustyBlue',x+w*.25,.591,z+back*d*.206,.300,.252,.166,-.16).radius=.036;
}

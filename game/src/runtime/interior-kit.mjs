import {createResourceOwner} from 'pz/resource-owner.mjs';
// Offline material set constructed from Hillview's generated photographic reference palette.
// UV scales are metres per repeat; image pixels are NOT projected on the architecture.
export const finish=Object.freeze({
 oakBoard:[2.4,'plank',164,130,96,.59,.22],mxOakBoard:[2.4,'plank',139,97,60,.47,.20],honeyOak:[.90,'wood',168,126,82,.51,.20],walnut:[.88,'wood',121,85,59,.53,.19],
 olive:[.89,'plaster',110,115,96,.66,.13],lichenPaint:[1.2,'plaster',149,151,125,.88,.12],clayPaint:[1.2,'plaster',166,111,83,.88,.12],warmIvory:[1.2,'plaster',219,209,192,.87,.19],boneLinen:[.42,'weave',222,212,193,.92,.31],
 mossCloth:[.34,'weave',117,115,91,.88,.37],pebbleCloth:[.29,'weave',144,136,121,.89,.38],blueQuilt:[.45,'weave',103,121,128,.90,.36],
 caramelWool:[.72,'rug',158,126,98,.95,.41],mxWool:[.72,'rug',137,115,92,.95,.36],chalkQuilt:[.42,'weave',206,195,177,.94,.31],
 pearlTile:[1.2,'square',215,205,188,.41,.22],bathTile:[1.2,'tile',177,166,146,.69,.23],
 speckledTerrazzo:[1.12,'terrazzo',139,139,131,.54,.18],bakeryPaver:[1.6,'brick',144,129,112,.72,.28],limestone:[.90,'stone',196,183,159,.51,.16],
 resilient:[1.3,'plaster',170,168,155,.54,.22],mxPharmacyTile:[1.8,'tile',145,139,126,.52,.19],shopLaminate:[.85,'plaster',135,139,118,.65,.14],mxShopLaminate:[.85,'plaster',104,120,105,.64,.09],brushedSteel:[.64,'brush',195,197,195,.37,.16],
 smokedOak:[.88,'wood',111,82,60,.58,.18],ochreCloth:[.31,'weave',157,117,62,.90,.36]
});
const cache=new WeakMap(),clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),tau=Math.PI*2;
function hash(x,y,seed){let z=(Math.imul(x+743,374761393)+Math.imul(y-237,668265263)+seed)|0;z=Math.imul(z^(z>>>13),1274126177);return ((z^(z>>>16))>>>0)/4294967296;}
function tileNoise(x,y,f,seed){
 const a=x*f,b=y*f,i=Math.floor(a),j=Math.floor(b),x0=a-i,y0=b-j,u=x0*x0*(3-2*x0),v=y0*y0*(3-2*y0);
 const at=(x,y)=>hash((x%f+f)%f,(y%f+f)%f,seed);
 return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;
}
function make(T,key){
 const [,,r0,g0,b0,rgh,strength]=finish[key],kind=finish[key][1],n=(key==='oakBoard'||key==='mxOakBoard')||kind==='brick'||kind==='tile'?512:256,seed=[...key].reduce((a,c)=>a*31+c.charCodeAt(0)|0,628435);
 const p=new Uint8Array(n*n*4),nr=new Uint8Array(p.length),rough=new Uint8Array(p.length),he=new Float32Array(n*n);
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const u=(x+.5)/n,v=(y+.5)/n,at=y*n+x,k=at*4;
  const a=tileNoise(u,v,4,seed)-.5,b=tileNoise(u,v,17,seed+4)-.5,c=hash(x,y,seed)-.5;
  let color=a*7+b*5+c*2,h=a*.08+b*.09+c*.035,rv=rgh+a*.038+b*.030;
  if(kind==='weave'||kind==='rug'){
   const f=kind==='weave'?48:38,w=Math.cos(tau*f*u),q=Math.cos(tau*f*v),i=Math.floor(u*f),j=Math.floor(v*f);
   const qx=((i+j)%2===0)?w:q,thread=hash(i,j,seed+86)-.5;
   color=a*8+b*4+qx*5.5+thread*12+(w+q)*1.5+c*2;h=.15*qx+.05*(w+q)+.08*thread;
   rv=rgh+thread*.07-qx*.024;
   if(key==='mxWool'){const U=tau*u,V=tau*v,pattern=Math.cos(4*U+1.6*Math.sin(4*V))*Math.cos(4*V+1.6*Math.sin(4*U));color+=Math.max(0,(Math.abs(pattern)-.48))*34-5;}
  }else if(kind==='plank'||kind==='wood'){
   const warp=v+.018*Math.sin(tau*u)+.008*Math.sin(4*tau*u),fibre=Math.sin(tau*(warp*36+tileNoise(u,v,3,seed+13)*.65));
   const streak=tileNoise(u*.24,v,42,seed+25)-.5; color=a*6+b*8+fibre*3.0+streak*13+c*1.3;h=fibre*.030+streak*.08;
   if(kind==='plank'){
    const j=Math.floor(v*13),xShift=u*2.0+(j%5)*.16,fx=xShift-Math.floor(xShift),fy=v*13-j;
    const seam=Math.min(Math.min(fx,1-fx)*2.0,Math.min(fy,1-fy)*.18);
    const joint=1-clamp((seam-.001)/.0028,0,1);
    color+=(hash(Math.floor(xShift)%2,j,seed)-.5)*24-joint*33;h-=joint*.23;rv+=joint*.09;
   }
  }else if(kind==='square'||kind==='tile'||kind==='brick'){
   const row=Math.floor(v*(kind==='brick'?5:4)),cols=kind==='square'?8:kind==='brick'?6:3,cy=v*(kind==='brick'?5:4)-row;
   const dx=u*cols+(kind==='brick'?(row%2)*.5:0),cx=dx-Math.floor(dx),joint=1-clamp((Math.min(cx,1-cx,cy,1-cy)-.008)/.022,0,1);
   const grain=kind==='square'?5:12; color=a*6+b*grain+c*2+(hash((Math.floor(dx)+cols)%cols,row,seed)-.5)*13-joint*(kind==='square'?23:28);
   h-=joint*.21;rv+=joint*.17;
  }else if(kind==='stone'||kind==='terrazzo'){
   const grit=tileNoise(u,v,89,seed+171),chips=grit>.67?(grit-.67)*70:grit<.33?(grit-.33)*88:0;
   color+=a*6+b*3+chips*(kind==='terrazzo'?1.45:.60);h+=chips*.002;
  }else if(kind==='brush'){
   const line=hash(Math.floor(x/16),y,seed+21)-.5;color=a*4+line*11+c*1.3;h=line*.04;rv+=line*.08;
  }
  p[k]=clamp(r0+color,0,255);p[k+1]=clamp(g0+color,0,255);p[k+2]=clamp(b0+color,0,255);p[k+3]=255;
  he[at]=h;const s=clamp(rv,.22,1)*255;rough[k]=rough[k+1]=rough[k+2]=s;rough[k+3]=255;
 }
 const value=(x,y)=>he[((y+n)%n)*n+((x+n)%n)];
 for(let y=0;y<n;y++)for(let x=0;x<n;x++){
  const k=(y*n+x)*4,a=value(x-1,y)-value(x+1,y),b=value(x,y-1)-value(x,y+1),l=Math.hypot(a,b,1);
  nr[k]=127.5*(1+a/l);nr[k+1]=127.5*(1+b/l);nr[k+2]=127.5*(1+1/l);nr[k+3]=255;
 }
 const makeTex=(a,s,usage)=>{const t=new T.DataTexture(a,n,n,T.RGBAFormat);t.name='HZ Interior '+key+' '+usage;t.colorSpace=s?T.SRGBColorSpace:T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;return t;};
 return {map:makeTex(p,true,'albedo'),normalMap:makeTex(nr,false,'normal'),roughnessMap:makeTex(rough,false,'roughness')};
}
function owner(T){let m=cache.get(T);if(!m){m=createResourceOwner({limit:Object.keys(finish).length});cache.set(T,m);}return m;}
export function finishResourceStats(T){return owner(T).stats();}
export function acquireFinish(T,key){
 if(!Object.hasOwn(finish,key))throw Error('Unknown interior finish '+key);
 const lease=owner(T).acquire('finish-v1:'+key,()=>{const maps=make(T,key),textures=Object.values(maps);return {value:maps,bytes:textures.reduce((n,t)=>n+Math.ceil(t.image.data.byteLength*4/3),0),dispose(){for(const t of textures)t.dispose();}};});
 return {maps:lease.value,scale:finish[key][0],strength:finish[key].at(-1),release:lease.release};
}
export function applyFinish(material,lease){
 Object.assign(material,lease.maps);material.color.setHex(0xffffff);material.roughness=1;material.normalScale.setScalar(lease.strength);material.bumpMap=null;material.needsUpdate=true;
}
export function beveledBox(T,w,h,d,r,segments=4){
 const bevel=Math.min(r,w*.33,h*.33,d*.33);
 if(bevel<.002)return new T.BoxGeometry(w,h,d);
 const steps=segments===3?3:4,g=new T.BoxGeometry(1,1,1,steps,steps,steps),p=g.getAttribute('position'),n=g.getAttribute('normal'),half=[w/2,h/2,d/2];
 function fit(v,a){return Math.sign(v)*(Math.abs(v)>.499?(a):(Math.abs(v)>(steps===3?.1:.249)?a-bevel:0));}
 for(let i=0;i<p.count;i++){
  const src=[p.getX(i),p.getY(i),p.getZ(i)].map((v,k)=>fit(v,half[k])),c=src.map((v,k)=>clamp(v,-half[k]+bevel,half[k]-bevel)),q=src.map((v,k)=>v-c[k]);
  const norm=Math.hypot(...q)||1,j=q.map(v=>v/norm);p.setXYZ(i,...c.map((v,k)=>v+j[k]*bevel));n.setXYZ(i,...j);
 }
 return g;
}

// Shared metre-scale primitive kernel. Preserve authored topology and UV rules.
// Returns a fresh mutable geometry; callers may cache immutable templates.
export function createInteriorPrimitive(T,w,h,d,r=0,t=1,form='box'){
 if(![w,h,d,r,t].every(Number.isFinite)||w<=0||h<=0||d<=0||r<0||t<=0)throw Error('Invalid interior primitive dimensions');
  const g=form==='leaf'?new T.SphereGeometry(1,8,4).scale(w/2,h/2,d/2):form==='shade'?new T.CylinderGeometry(.24,.5,1,14,1,true).scale(w,h,d):form==='pot'?new T.CylinderGeometry(.5,.34,1,12).scale(w,h,d):form==='cylinder'?new T.CylinderGeometry(.5,.5,1,12).scale(w,h,d):form==='cup'?new T.LatheGeometry([new T.Vector2(0,-.5),new T.Vector2(.39,-.5),new T.Vector2(.5,.45),new T.Vector2(.46,.5),new T.Vector2(.40,.41),new T.Vector2(.30,-.33),new T.Vector2(0,-.33)],12).scale(w,h,d):beveledBox(T,w,h,d,r,form==='soft'?4:3),uv=g.attributes.uv;
  const p=g.attributes.position,n=g.attributes.normal;
  if(form!=='art')for(let i=0;i<uv.count;i++){const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));
   uv.setXY(i,(a>=b&&a>=c?p.getZ(i):p.getX(i))/t,(b>=a&&b>=c?p.getZ(i):p.getY(i))/t);
  }
 return g;
}

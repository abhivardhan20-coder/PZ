/* A03; shared road surface ownership, deterministic continuous materials. Adapted from user-owned HV-C009 aggregate fields and HV-C002 crown profile. */
(function(root){'use strict';const A=root.HZ100A01;const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,x)=>{let t=clamp((x-a)/(b-a));return t*t*(3-2*t)},mod=(x,n)=>((x%n)+n)%n;
const arms=[{id:'S',axis:'n',from:0,to:44},{id:'N',axis:'n',from:56,to:100},{id:'W',axis:'x',from:0,to:44},{id:'E',axis:'x',from:56,to:100}];
function periodic(u,v,k,seed){let x=u*k,y=v*k,a=Math.floor(x),b=Math.floor(y),i=x-a,j=y-b;i=i*i*(3-2*i);j=j*j*(3-2*j);return mix(mix(A.hash(mod(a,k),mod(b,k),seed),A.hash(mod(a+1,k),mod(b,k),seed),i),mix(A.hash(mod(a,k),mod(b+1,k),seed),A.hash(mod(a+1,k),mod(b+1,k),seed),i),j)}
// Precompute lattice hashes and exact interpolation weights for regular
// texture grids; preserve periodic wrapping, arithmetic order and RNG calls.
function periodicGrid(size,k,seed){const h=Float64Array.from({length:k*k},(_,i)=>A.hash(i%k,Math.floor(i/k),seed)),lo=new Int32Array(size),hi=new Int32Array(size),w=new Float64Array(size);for(let x=0;x<size;x++){const p=x/size*k,a=Math.floor(p),t=p-a;lo[x]=mod(a,k);hi[x]=mod(a+1,k);w[x]=t*t*(3-2*t);}return (x,y)=>{const a=lo[x],b=hi[x],c=lo[y]*k,d=hi[y]*k;return mix(mix(h[c+a],h[c+b],w[x]),mix(h[d+a],h[d+b],w[x]),w[y]);};}
function maps(seed=840103,size=1024){const h=new Float32Array(size*size),base=new Uint8Array(size*size*4),rough=new Uint8Array(base.length),normal=new Uint8Array(base.length);const rng=A.rng(seed),B=periodicGrid(size,5,seed),M=periodicGrid(size,23,seed+3),F=periodicGrid(size,140,seed+7),S=periodicGrid(size,300,seed+11);for(let y=0;y<size;y++)for(let x=0;x<size;x++){let p=y*size+x,i=p*4,grain=rng(),broad=B(x,y),medium=M(x,y),fine=F(x,y),stone=S(x,y),aggregate=stone>.60?25+(stone-.6)*100:stone<.34?-15:0;let value=38+broad*13+medium*11+fine*10+grain*16+aggregate;if(grain>.995)value+=45;h[p]=.22+stone*.44+fine*.18+grain*.16;base[i]=clamp(value*1.025,0,255);base[i+1]=clamp(value,0,255);base[i+2]=clamp(value*.97,0,255);rough[i]=rough[i+1]=rough[i+2]=clamp(184+grain*30+fine*10,0,255);base[i+3]=rough[i+3]=255;}
for(let y=0;y<size;y++)for(let x=0;x<size;x++){let dx=(h[y*size+(x+1)%size]-h[y*size+(x+size-1)%size])*1.1,dy=(h[((y+1)%size)*size+x]-h[((y+size-1)%size)*size+x])*1.1,len=Math.hypot(dx,dy,1),i=(y*size+x)*4;normal[i]=128-dx/len*127;normal[i+1]=128-dy/len*127;normal[i+2]=128+127/len;normal[i+3]=255;}return {size,base,rough,normal};}
function coords(x,n){let dx=x-50,dn=n-50;return Math.abs(dx)<=Math.abs(dn)?{d:dx,s:n}:{d:dn,s:x};}
const PATCHES=[[49,17,1.1,2.1],[51.9,77,.7,2.4],[21,49,2.2,.9],[79,51.7,2.6,.75],[50.9,89,.9,1.3]];
function masks(x,n,seed=840103,atlasOnly=false){let {d,s}=coords(x,n),ad=Math.abs(d),a=Math.abs(s-50),on=a>=15.55&&ad<3.25;let phase=mod(s+1.5,9),dash=phase<3;let paint=on&&((ad<.05&&dash)||(Math.abs(ad-3.05)<.05))?1:0;paint=Math.max(paint,globalThis.HZ100A04?.paint(x,n)??0,globalThis.HZ100A08Layout.paint(x,n));if(paint!==0)paint*=.80+.20*smooth(.18,.65,A.noise(x*8,n*8,seed+27));let patch=0,patchNoise;
 // Noise displacement is bounded to +/- .03. Beyond 1.06 on either
 // normalized axis the clamped patch contribution is exactly zero.
 for(const p of PATCHES){const dx=(x-p[0])/p[2],dn=(n-p[1])/p[3];if(Math.abs(dx)>1.06||Math.abs(dn)>1.06)continue;patchNoise??=.06*(A.noise(x*2,n*2,seed)-.5);patch=Math.max(patch,1-smooth(.9,1.02,Math.hypot(dx,dn)+patchNoise));}
 const edge=smooth(2.65,3.24,ad),water=smooth(2.1,3.2,ad);
 const dirt=edge===0?0:edge*(.25+.75*A.noise(x*1.3,n*1.3,seed+5)),puddle=water===0?0:water*smooth(.48,.8,A.noise(x*.55,n*.55,seed+9))*(1-paint*.3);
 if(atlasOnly)return {paint,patch,dirt,puddle};
 const track=Math.exp(-((ad-0.83)**2)/.11)+Math.exp(-((ad-2.43)**2)/.15),crack=patch>.1?Math.max(0,1-Math.abs(patch-.5)*4):0;return {paint,track:clamp(track),patch,crack,dirt,puddle};}
// Atlas is linear data, not colour. Continuous absolute metre coordinate space, no per-tile reset.
function atlas(seed=840103,size=2048){
 const a=new Uint8Array(size*size*4),axis=Float64Array.from({length:size},(_,i)=>(i+.5)*100/size);
 // Conservative candidate intervals: all junction asphalt lies within the
 // union of the two 9.25 m center strips, plus authored parking rectangles.
 // A.zone remains authoritative for all surviving pixels (including pads).
 const parking=globalThis.HZ100A08Layout?.rects;
 const known=Array.isArray(parking)&&parking.every(o=>Array.isArray(o.r)&&o.r.length===4&&o.r.every(Number.isFinite));
 let zoneChecks=0;
 for(let y=0;y<size;y++){const N=axis[y],intervals=[];
 if(known&&Math.abs(N-50)>9.25){intervals.push([40.75,59.25]);for(const {r} of parking)if(N>=Math.min(r[1],r[3])&&N<=Math.max(r[1],r[3]))intervals.push([Math.min(r[0],r[2]),Math.max(r[0],r[2])]);}
 else intervals.push([-Infinity,Infinity]);
 // Merge row intervals in pixel coordinates; preserve authored sample formula.
 const lower=v=>{let l=0,h=size;while(l<h){const m=(l+h)>>1;if(axis[m]<v)l=m+1;else h=m;}return l;},upper=v=>{let l=0,h=size;while(l<h){const m=(l+h)>>1;if(axis[m]<=v)l=m+1;else h=m;}return l;};
 const spans=intervals.map(([l,h])=>[lower(l),upper(h)]).sort((a,b)=>a[0]-b[0]);let last=0;
 for(const [l,h] of spans){for(let x=Math.max(l,last);x<h;x++){const X=axis[x],i=(y*size+x)*4;zoneChecks++;if(A.zone(X,N)!==1)continue;const m=masks(X,N,seed,true);a[i]=m.paint*255;a[i+1]=m.patch*255;a[i+2]=m.dirt*255;a[i+3]=m.puddle*255;}last=Math.max(last,h);}
 }
 return {size,data:a,zoneChecks};
}
function sockets(){let out={};for(let a of arms){for(let s of [a.from,a.to]){let x=a.axis==='n'?50:s,n=a.axis==='n'?s:50;out[`SOCKET_${a.id}_${s}`]={position:[x,A.sample(x,n),-n],axis:a.axis,carriageway:6.5};}}return out;}
function routePoints(){let routes=[];for(let a of arms){let path=[];for(let s=a.from;s<=a.to+.001;s+=.25){let x=a.axis==='n'?51.625:s,n=a.axis==='n'?s:51.625;path.push([x,n]);}routes.push(path);} // turn arcs, all contained in junction/approach; four approach directions
for(let i=0;i<4;i++){let path=[];for(let k=0;k<=80;k++){let t=k/80*Math.PI/2,x=53.25-4.875*Math.cos(t),n=53.25-4.875*Math.sin(t);let dx=x-50,dn=n-50;for(let j=0;j<i;j++)[dx,dn]=[-dn,dx];path.push([50+dx,50+dn]);}routes.push(path);}return routes;}
root.HZ100A03={arms,coords,masks,maps,atlas,sockets,routePoints,clamp,mix,smooth,mod};})(globalThis);

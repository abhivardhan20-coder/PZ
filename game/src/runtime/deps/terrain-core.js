/* HZ100-A01: deterministic grading, world x east / -z north / y up.
 * Reused seeded noise functions from user-owned HV-T001 V4; no external terrain code. */
(function(root){'use strict';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
function rng(seed){let a=seed>>>0;return()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t^=t+Math.imul(t^(t>>>7),61|t);return((t^(t>>>14))>>>0)/4294967296}}
function hash(x,z,s=2026){let t=Math.imul(x|0,374761393)^Math.imul(z|0,668265263)^Math.imul(s,1597334677);t=Math.imul(t^(t>>>13),1274126177);return((t^(t>>>16))>>>0)/4294967295}
function noise(x,z,s=2026){let a=Math.floor(x),b=Math.floor(z),u=x-a,v=z-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return mix(mix(hash(a,b,s),hash(a+1,b,s),u),mix(hash(a,b+1,s),hash(a+1,b+1,s),u),v)}
function fbm(x,z,s=2026){let v=0,a=.55;for(let i=0;i<5;i++){v+=a*noise(x,z,s+i*29);x=x*2.03+11;z=z*2.03-7;a*=.48}return v}
const smooth=(a,b,v)=>{let t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const H=(x,n)=>.005*x+.03*n;
const pads=[{id:'NW',bounds:[9,66,35,87]},{id:'NE',bounds:[60,64,88,86]},{id:'SW',bounds:[10,15,32,32]}].map(p=>({...p,y:H((p.bounds[0]+p.bounds[2])/2,(p.bounds[1]+p.bounds[3])/2)}));
const inside=(x,n,b)=>x>=b[0]&&x<=b[2]&&n>=b[1]&&n<=b[3];
const rectDist=(x,n,b)=>Math.hypot(Math.max(b[0]-x,0,x-b[2]),Math.max(b[1]-n,0,n-b[3]));
const palette=[['grass',[.40,.48,.25],.9],['asphalt',[.24,.25,.25],.75],['paver',[.62,.60,.55],.65],['foundation',[.66,.61,.53],.83],['gravel',[.45,.43,.38],.86],['soil',[.43,.32,.23],.95],['curb',[.70,.68,.60],.5],['tactile',[.80,.57,.17],.59]];
const bays=[[6,89,34,96],[65,89,94,96]]; const drives=[[34,89,44.35,94],[55.65,89,65,94],[32,20,44.35,24]];
// Civil reservation is one continuous surface: road, curb, walk and ground share edges.
function legacyCivil(x,n){const dx=Math.abs(x-50),dn=Math.abs(n-50),d=Math.min(dx,dn),along=Math.max(dx,dn);
 const junction=1-smooth(6,10,along); const crown=-.02*Math.min(d,3.25)*(1-junction); const crossSlope=dx<=dn?.005*(x-50):.03*(n-50); const transverseCorrection=-crossSlope*(1-junction); // crown fades through central junction
 const ramp=1-(1-smooth(1.35,2.5,Math.abs(along-7.3))); // dropped curb across crossing approaches
 const access=Math.max(...drives.map(b=>1-smooth(0,.8,rectDist(x,n,[b[0]-2.6,b[1],b[2]+2.6,b[3]]))));
 const curb=.15*smooth(3.25,3.43,d)*(1-access)*ramp;
 return {d,along,offset:(crown+curb+transverseCorrection)*(1-smooth(5.65,7,d)),ramp};}
function oldCivil(x,n){const j=globalThis.HZ100A04,old=legacyCivil(x,n);if(!j)return old;const a=Math.max(Math.abs(x-50),Math.abs(n-50)),t=1-smooth(17,21,a),v=j.civil(x,n);return {...v,offset:mix(old.offset,v.offset,t)};}
function civil(x,n){return globalThis.HZ100A05?globalThis.HZ100A05.surface(x,n,oldCivil,H):oldCivil(x,n);}
const A07=globalThis.HZ100A07Layout,A08=globalThis.HZ100A08Layout;
const routeBounds=A07.routes.map(r=>[r.r[0]-.35,r.r[1]-.35,r.r[2]+.35,r.r[3]+.35]);
const bayBounds=A08.rects.map(r=>[r.r[0]-1,r.r[1]-1,r.r[2]+1,r.r[3]+1]);
function hitsBounds(rects,x,n){for(let i=0;i<rects.length;i++){const b=rects[i];if(x>=b[0]&&x<=b[2]&&n>=b[1]&&n<=b[3])return true;}return false;}
function height(x,n){
 let h=H(x,n),dx=Math.abs(x-50),dn=Math.abs(n-50);
 // The legacy road and sidewalk offsets are exactly zero beyond both axis reservations.
 if(Math.min(dx,dn)<=7.5||Math.max(dx,dn)<=21)h+=civil(x,n).offset;
 for(const p of pads){const b=p.bounds;if(x<b[0]-3||x>b[2]+3||n<b[1]-3||n>b[3]+3)continue;let d=rectDist(x,n,b);if(d<3)h=mix(p.y,h,smooth(0,3,d));}
 if(hitsBounds(routeBounds,x,n))h=A07.modify(h,x,n);
 if(hitsBounds(bayBounds,x,n))h=A08.modify(h,x,n);
 return h;
}
function zone(x,n){const a7=globalThis.HZ100A07Layout.zone(x,n);if(a7!==null&&globalThis.HZ100A04.distance(x,n)>2.55)return a7;const w=globalThis.HZ100A05?.zone(x,n);if(w!==null&&w!==undefined)return w;const j=globalThis.HZ100A04,a=Math.max(Math.abs(x-50),Math.abs(n-50));if(j&&a<19){let z=j.zone(x,n);if(z!==null)return z;}const {d,along}=legacyCivil(x,n);if(d<3.25|| (Math.max(Math.abs(x-50),Math.abs(n-50))<5.65&&d<3.43))return 1;if(d<3.43)return 6;if(d<5.65)return 2;if(pads.some(p=>inside(x,n,p.bounds)))return 3;const pk=globalThis.HZ100A08Layout.zone(x,n);if(pk!==null)return pk;if(bays.some(b=>inside(x,n,b))||drives.some(b=>inside(x,n,b)))return 4;
 // Park remains graded, with a reserved permeable path loop and two connected approaches.
 if((Math.abs(n-23)<.95&&x>=55.65&&x<67)||(Math.abs(x-78)<.95&&n>32&&n<=44.35))return 4;
 if(inside(x,n,[62,8,94,38])){let q=Math.hypot((x-78)/12,(n-23)/10);if(Math.abs(q-1)<.09 || (Math.abs(n-23)<.95&&x<67)||(Math.abs(x-78)<.95&&n>32))return 4;}
 if(pads.some(p=>rectDist(x,n,p.bounds)<.8))return 5;return 0;}
// 0.25 m regular mesh plus critical exact breakpoints. Same global axes used by all tiles.
const criticalX=[0,6,9,10,32,34,35,42,43,44,44.35,46.57,46.75,50,53.25,53.43,55.65,56,57,58,60,62,65,88,94,96,100];
const criticalN=[0,6,8,15,20,24,32,38,42,44,44.35,46.57,46.75,50,53.25,53.43,55.65,56,58,64,66,86,87,89,94,96,100];
function axis(extra){return Array.from(new Set([...Array.from({length:401},(_,i)=>i/4),...extra,...Array.from({length:153},(_,i)=>40.5+i/8),43.95,44.2,55.8,56.05,46.725,46.705,53.275,53.295,46.6,53.4,44.35,55.65,34.7,34.85,35,37.5,40.5,40.75,44.2,44.35,45.95,46.15,46.55,46.6,46.75,53.25,53.4,53.45,53.85,54.05,55.65,55.8,59.25,59.5,62.5,65,65.15,65.3])).sort((a,b)=>a-b)}
const X=axis([...criticalX,...globalThis.HZ100A07Layout.xs,...globalThis.HZ100A08Layout.xs]),N=axis([...criticalN,...globalThis.HZ100A07Layout.ns,...globalThis.HZ100A08Layout.ns]);
function bracket(a,v){let l=0,r=a.length-1;while(l+1<r){let m=(l+r)>>1;if(a[m]<=v)l=m;else r=m}return l;}
// V2: conforming contour cuts, not whole-cell material classification.
// Every cut is interpolated along the original triangle edges; all subfaces share the same vertices.
const levels=[0,.025,.045,.15,.20,.80,2.55];
function point(x,n){return [x,n,globalThis.HZ100A04.distance(x,n)];}
function clip(poly,l,high){let out=[];for(let i=0;i<poly.length;i++){let a=poly[i],b=poly[(i+1)%poly.length],ia=high?a[2]>=l:a[2]<=l,ib=high?b[2]>=l:b[2]<=l;if(ia)out.push(a);if(ia!==ib){let t=(l-a[2])/(b[2]-a[2]);out.push([mix(a[0],b[0],t),mix(a[1],b[1],t),l]);}}return out;}
function area(a,b,c){return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);}
function classify(d,x,n){if(d<0)return 1;if(d<.15)return 6;if(d<2.55)return globalThis.HZ100A04.tactile(x,n)?7:2;return zone(x,n);}
function splitTri(tri,out){let lo=Math.min(...tri.map(v=>v[2])),hi=Math.max(...tri.map(v=>v[2])),cuts=levels.filter(l=>lo<l-1e-10&&hi>l+1e-10),rest=tri;function add(poly){for(let j=1;j+1<poly.length;j++){let a=poly[0],b=poly[j],c=poly[j+1];if(area(a,b,c)<1e-12)continue;let d=(a[2]+b[2]+c[2])/3,x=(a[0]+b[0]+c[0])/3,n=(a[1]+b[1]+c[1])/3;out.push({v:[a,b,c],k:classify(d,x,n)});}}for(let l of cuts){add(clip(rest,l,false));rest=clip(rest,l,true);}add(rest);}
function cellPoints(a,b,c,d){const out=[];splitTri([a,b,c],out);splitTri([b,d,c],out);return out;}
function cell(x0,x1,n0,n1){return cellPoints(point(x0,n0),point(x1,n0),point(x0,n1),point(x1,n1));}
function sample(x,n){x=clamp(x,0,100);n=clamp(n,0,100);let i=bracket(X,x),j=bracket(N,n),p=[x,n];for(let {v:[a,b,c]} of cell(X[i],X[i+1],N[j],N[j+1])){let ar=area(a,b,c),u=area(p,b,c)/ar,v=area(a,p,c)/ar,w=1-u-v;if(Math.min(u,v,w)>=-1e-6)return u*height(a[0],a[1])+v*height(b[0],b[1])+w*height(c[0],c[1]);}return height(x,n);}
function normal(x,n){let e=.006,dx=(height(x+e,n)-height(x-e,n))/(2*e),dn=(height(x,n+e)-height(x,n-e))/(2*e),l=Math.hypot(dx,1,dn);return [-dx/l,1/l,dn/l];}
function tile(tx,tn,seed=840100){const xs=X.filter(x=>x>=tx*25&&x<=(tx+1)*25),ns=N.filter(n=>n>=tn*25&&n<=(tn+1)*25),w=xs.length;let p=[],norm=[],uv=[],c=[],groups=palette.map(()=>[]),lookup=new Map();
 const key=(x,n)=>Math.round(x*1e8)+','+Math.round(n*1e8);
 function vertex(x,n){let k=key(x,n),id=lookup.get(k);if(id!==undefined)return id;id=p.length/3;lookup.set(k,id);p.push(x,height(x,n),-n);norm.push(...normal(x,n));uv.push(x/4,n/4);let v=.83+.24*fbm(x/8,n/8,seed);c.push(v,v,v);return id;}
 // Each lattice corner belongs to up to four cells. Reuse its immutable
 // contour sample across neighbours; clipped points still use original math.
 const grid=[];for(const n of ns)for(const x of xs){vertex(x,n);grid.push(point(x,n));}
 for(let j=0;j<ns.length-1;j++)for(let i=0;i<w-1;i++){const q=j*w+i;for(let {v,k} of cellPoints(grid[q],grid[q+1],grid[q+w],grid[q+w+1])){const a=vertex(v[0][0],v[0][1]),b=vertex(v[1][0],v[1][1]),c=vertex(v[2][0],v[2][1]);if(a!==b&&b!==c&&a!==c)groups[k].push(a,b,c);}}
 let ids=[],ranges=[];groups.forEach((g,k)=>{if(g.length){ranges.push({start:ids.length,count:g.length,materialIndex:k});ids.push(...g)}});
 return {id:`A01_${tx}_${tn}`,tx,tn,xs,ns,positions:new Float32Array(p),normals:new Float32Array(norm),uv:new Float32Array(uv),colors:new Float32Array(c),indices:new Uint32Array(ids),ranges};}
function build(seed=840100){let tiles=[];for(let j=0;j<4;j++)for(let i=0;i<4;i++)tiles.push(tile(i,j,seed));return tiles;}
function markings(){let arr=[];function r(x0,n0,x1,n1,k){arr.push({bounds:[x0,n0,x1,n1],k})}for(let p=1;p<100;p+=4){if(p>39&&p<61)continue;r(49.94,p,50.06,Math.min(p+2,100),'yellow');r(p,49.94,Math.min(p+2,100),50.06,'yellow');}for(let p=0;p<6;p++){let a=47+p*.98;r(a,56.4,a+.48,58.2,'white');r(a,41.8,a+.48,43.6,'white');r(56.4,a,58.2,a+.48,'white');r(41.8,a,43.6,a+.48,'white');}return arr;}
// Shared edge actual Float32 mesh tests, including 101 samples via edge interpolation.
function validate(tiles){let errors=[],maxSeam=0,maxNormal=0,count=0,edgeCount=0,padErr=0,maxRoadErr=0,maxRoadAbove=0,triangles=0,verts=0;const get=(i,j)=>tiles[j*4+i];
 function edge(t,vertical,high,u){let a=vertical?t.ns:t.xs,idx=bracket(a,u),f=(u-a[idx])/(a[idx+1]-a[idx]),w=t.xs.length;let v0=vertical?idx*w+(high?w-1:0):(high?(t.ns.length-1)*w:0)+idx,v1=vertical?v0+w:v0+1;return [mix(t.positions[3*v0+1],t.positions[3*v1+1],f),...Array.from({length:3},(_,k)=>mix(t.normals[3*v0+k],t.normals[3*v1+k],f))];}
 for(let j=0;j<4;j++)for(let i=0;i<4;i++){let t=get(i,j);verts+=t.positions.length/3;triangles+=t.indices.length/3;for(let v of [true,false]){if(v?i===3:j===3)continue;let q=v?get(i+1,j):get(i,j+1),start=25*(v?j:i);edgeCount++;for(let k=0;k<=100;k++){let u=start+k*.25,a=edge(t,v,true,u),b=edge(q,v,false,u);maxSeam=Math.max(maxSeam,Math.abs(a[0]-b[0]));maxNormal=Math.max(maxNormal,Math.hypot(a[1]-b[1],a[2]-b[2],a[3]-b[3]));count++;}}}
 let outerCount=0,maxOuterError=0;for(let i=0;i<4;i++)for(let side of [0,1,2,3]){let v=side<2,high=side%2===1,t=v?get(high?3:0,i):get(i,high?3:0);for(let k=0;k<=100;k++){let u=25*i+k*.25,a=edge(t,v,high,u),x=v?(high?100:0):u,n=v?u:(high?100:0);maxOuterError=Math.max(maxOuterError,Math.abs(a[0]-sample(x,n)));outerCount++;}}
 for(const p of pads)for(let j=0;j<=20;j++)for(let i=0;i<=20;i++)padErr=Math.max(padErr,Math.abs(sample(mix(p.bounds[0],p.bounds[2],i/20),mix(p.bounds[1],p.bounds[3],j/20))-p.y));
 for(let t of tiles)for(let i=0;i<t.positions.length;i+=3){let x=t.positions[i],n=-t.positions[i+2];if(zone(x,n)===1){let e=t.positions[i+1]-sample(x,n);maxRoadErr=Math.max(maxRoadErr,Math.abs(e));maxRoadAbove=Math.max(maxRoadAbove,e)}}
 if(maxSeam>.01||maxOuterError>.01||padErr>.001||maxRoadErr>.01)errors.push('Tolerance exceeded');return {status:errors.length?'FAIL':'PASS',tiles:tiles.length,vertices:verts,triangles,sharedEdges:edgeCount,seamSamples:count,maxSeamM:maxSeam,maxNormalVectorDelta:maxNormal,outerSamples:outerCount,maxOuterErrorM:maxOuterError,padSamples:1323,maxPadErrorM:padErr,maxRoadMeshSampleErrorM:maxRoadErr,maxRoadAboveSamplerM:maxRoadAbove,errors};}
root.HZ100A01={cell,levels,H,pads,palette,bays,drives,X,N,height,sample,zone,normal,tile,build,markings,validate,rng,hash,noise,fbm,clamp,mix};
})(typeof globalThis!=='undefined'?globalThis:this);

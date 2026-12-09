const GEOM=(()=>{
/* HVR09 R03 procedural mesh kernel. Authoring coordinates in millimetres. */
const TAU=2*Math.PI;
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const mul=(a,s)=>a.map(x=>x*s);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const norm=a=>{const l=Math.hypot(...a);return l>1e-10?mul(a,1/l):[0,1,0]};
function group(name,position=[0,0,0],rotation=[0,0,0]){return {name,position,rotation,children:[]};}
function child(parent,node){parent.children.push(node);return node;}
function mesh(parent,name,material,geometry,position=[0,0,0],rotation=[0,0,0]){return child(parent,{...group(name,position,rotation),material,geometry});}
function finish(p,i,uv){
 const n=new Float32Array(p.length);
 for(let j=0;j<i.length;j+=3){const a=i[j]*3,b=i[j+1]*3,c=i[j+2]*3;const N=cross([p[b]-p[a],p[b+1]-p[a+1],p[b+2]-p[a+2]],[p[c]-p[a],p[c+1]-p[a+1],p[c+2]-p[a+2]]);for(const k of [a,b,c])for(let q=0;q<3;q++)n[k+q]+=N[q];}
 for(let j=0;j<n.length;j+=3){const v=norm([n[j],n[j+1],n[j+2]]);n.set(v,j);}
 return {position:new Float32Array(p.map(x=>x*.001)),normal:n,uv:new Float32Array(uv),index:new Uint32Array(i)};
}
function cap(p,idx,uv,ring,top){const start=p.length/3;let cx=0,cy=0,cz=0;for(const a of ring){cx+=a[0];cy+=a[1];cz+=a[2];}cx/=ring.length;cy/=ring.length;cz/=ring.length;p.push(cx,cy,cz);uv.push(.5,.5);const maxX=Math.max(...ring.map(a=>Math.abs(a[0]-cx)),1e-5),maxZ=Math.max(...ring.map(a=>Math.abs(a[2]-cz)),1e-5);for(const a of ring){p.push(...a);uv.push(.5+(a[0]-cx)/(2*maxX),.5+(a[2]-cz)/(2*maxZ));}for(let j=0;j<ring.length;j++){const a=start+1+j,b=start+1+(j+1)%ring.length;idx.push(start,...(top?[b,a]:[a,b]));}}
/* Cross sections are ordered counterclockwise in XZ, bottom to top (then inward for cavities). */
function loft(rings,{capStart=true,capEnd=true}={}){
 const p=[],i=[],uv=[],n=rings[0].length;for(let k=0;k<rings.length;k++){for(let j=0;j<=n;j++){p.push(...rings[k][j%n]);uv.push(j/n,k/(rings.length-1));}}
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){const a=k*(n+1)+j,b=a+n+1;i.push(a,b,b+1,a,b+1,a+1);}
 if(capStart)cap(p,i,uv,rings[0],false);if(capEnd)cap(p,i,uv,rings.at(-1),true);const out=finish(p,i,uv);
 for(let k=0;k<rings.length;k++){const a=k*(n+1)*3,b=a+n*3;const v=norm(add(Array.from(out.normal.slice(a,a+3)),Array.from(out.normal.slice(b,b+3))));out.normal.set(v,a);out.normal.set(v,b);}
 if(rings.length>2 && rings[0].every((v,j)=>Math.hypot(...sub(v,rings.at(-1)[j]))<1e-7)){for(let j=0;j<=n;j++){const a=j*3,b=((rings.length-1)*(n+1)+j)*3;const v=norm(add(Array.from(out.normal.slice(a,a+3)),Array.from(out.normal.slice(b,b+3))));out.normal.set(v,a);out.normal.set(v,b);}}
 return out;
}
function roundedRing(w,d,r,y,segments=4){r=clamp(r,.01,Math.min(w,d)/2-.001);const out=[];for(let k=0;k<4;k++){const angle=k*Math.PI/2,cx=(k===0||k===3?1:-1)*(w/2-r),cz=(k<2?1:-1)*(d/2-r);for(let j=0;j<=segments;j++){const a=angle+j*Math.PI/2/segments;out.push([cx+Math.cos(a)*r,y,cz+Math.sin(a)*r]);}}return out;}
function roundedBox(w,h,d,r=2,s=4){const b=clamp(r,.01,Math.min(w,h,d)/2-.001),r0=Math.max(.01,r-b*.6);return loft([roundedRing(w-2*b,d-2*b,r0,0,s),roundedRing(w,d,r,b,s),roundedRing(w,d,r,h-b,s),roundedRing(w-2*b,d-2*b,r0,h,s)]);}
function shell(w,h,d,{wall=3,r=7,taper=0,s=4}={}){const wb=w-2*taper,db=d-2*taper;return loft([roundedRing(wb,db,r,0,s),roundedRing(w,d,r,h,s),roundedRing(w-2*wall,d-2*wall,Math.max(.1,r-wall),h,s),roundedRing(wb-2*wall,db-2*wall,Math.max(.1,r-wall),wall,s)]);}
function ellipseRing(rx,rz,y,n=24,cx=0,cz=0){return Array.from({length:n},(_,i)=>[cx+rx*Math.cos(i*TAU/n),y,cz+rz*Math.sin(i*TAU/n)]);}
function lathe(profile,n=24,opts={}){return loft(profile.map(([r,y,rz=r])=>ellipseRing(Math.max(.001,r),Math.max(.001,rz),y,n)),opts);}
function cylinder(r,h,n=24,rTop=r){return lathe([[r,0],[rTop,h]],n);}
function ringCylinder(r,inner,h,n=24){return lathe([[r,0],[r,h],[inner,h],[inner,0],[r,0]],n,{capStart:false,capEnd:false});}
/* Path tube with two independent cross-section radii; no per-frame tessellation. */
function tube(path,radius,n=12,flatten=1,closed=false){
 // Parallel-transport frames avoid sudden 90-degree twists at steep bends.
 const count=path.length,ts=[],us=[];
 for(let i=0;i<count;i++){
   const before=path[i===0?(closed?count-2:0):i-1],after=path[i===count-1?(closed?1:i):i+1],t=norm(sub(after,before));ts.push(t);
   let u;if(i===0)u=norm(cross(t,Math.abs(t[1])>.94?[0,0,1]:[0,1,0]));else{const prev=us[i-1],dot=prev.reduce((a,v,j)=>a+v*t[j],0);const q=sub(prev,mul(t,dot));u=Math.hypot(...q)>1e-6?norm(q):norm(cross(t,Math.abs(t[1])>.94?[0,0,1]:[0,1,0]));}us.push(u);
 }
 if(closed&&count>2){const t=ts[0],a=us.at(-1),b=us[0],ang=Math.atan2(t.reduce((v,x,j)=>v+x*cross(a,b)[j],0),a.reduce((v,x,j)=>v+x*b[j],0));for(let k=1;k<count;k++){const u=us[k],q=ang*k/(count-1);us[k]=norm(add(mul(u,Math.cos(q)),mul(cross(ts[k],u),Math.sin(q))));}us[count-1]=us[0];ts[count-1]=ts[0];}
 const rings=path.map((pt,i)=>{const u=us[i],v=norm(cross(u,ts[i])),rad=Array.isArray(radius)?radius[i]:radius;return Array.from({length:n},(_,j)=>{const a=j*TAU/n;return add(pt,add(mul(u,Math.cos(a)*rad),mul(v,Math.sin(a)*rad*flatten)));});});
 return loft(rings,{capStart:!closed,capEnd:!closed});
}
function beam(a,b,r,n=12){return tube([a,b],r,n);}
function loopPath(cx,cy,cz,rx,rz,n=24){return Array.from({length:n+1},(_,i)=>[cx+Math.cos(i*TAU/n)*rx,cy,cz+Math.sin(i*TAU/n)*rz]);}
function roundedPath(w,d,r,y,n=5){const a=roundedRing(w,d,r,y,n);return [...a,a[0]];}
function labelPlane(w,h){return finish([-w/2,-h/2,0,w/2,-h/2,0,w/2,h/2,0,-w/2,h/2,0],[0,1,2,0,2,3],[0,1,1,1,1,0,0,0]);}
function wrapLabel(r,h,angle=2.6,n=24,standOff=.22){
 // Follow the same facet boundaries as the underlying lathe. A smooth cylinder decal
 // otherwise cuts through low-poly bottle walls as the LOD changes.
 const p=[],i=[],uv=[],a0=-angle/2,a1=angle/2,step=TAU/n;
 const angles=[a0,a1];for(let j=-n;j<=n;j++){const a=Math.PI/2-j*step;if(a>a0+1e-8&&a<a1-1e-8)angles.push(a);}angles.sort((a,b)=>a-b);
 for(const a of angles){const theta=Math.PI/2-a,mid=(Math.floor(theta/step)+.5)*step,rad=r*Math.cos(step/2)/Math.cos(theta-mid)+standOff;for(let k=0;k<2;k++){p.push(rad*Math.sin(a),k*h,rad*Math.cos(a));uv.push((a-a0)/angle,1-k);}}
 for(let j=0;j<angles.length-1;j++){const a=j*2;i.push(a,a+2,a+3,a,a+3,a+1);}return finish(p,i,uv);
}
/* Convex horizontal shape, extruded along Y. Points in XZ order. */
function polygon(points,h){let a=points.slice();let area=0;for(let j=0;j<a.length;j++){const b=a[(j+1)%a.length];area+=a[j][0]*b[1]-b[0]*a[j][1];}if(area<0)a.reverse();return loft([a.map(([x,z])=>[x,0,z]),a.map(([x,z])=>[x,h,z])]);}
function finalize(node){const f={...node,position:node.position.map(x=>x*.001),rotation:[...node.rotation],children:node.children.map(finalize)};return f;}
function walk(node,fn){fn(node);for(const c of node.children)walk(c,fn);}
function triCount(node){let count=0;walk(node,n=>{if(n.geometry)count+=n.geometry.index.length/3;});return count;}
function quaternion([x,y,z]){const a=Math.cos(x/2),b=Math.cos(y/2),c=Math.cos(z/2),d=Math.sin(x/2),e=Math.sin(y/2),f=Math.sin(z/2);return [d*b*c+a*e*f,a*e*c-d*b*f,a*b*f+d*e*c,a*b*c-d*e*f];}
function rotate(v,q){const u=q.slice(0,3),t=mul(cross(u,v),2);return add(v,add(mul(t,q[3]),cross(u,t)));}
function qmul(a,b){return [a[3]*b[0]+a[0]*b[3]+a[1]*b[2]-a[2]*b[1],a[3]*b[1]-a[0]*b[2]+a[1]*b[3]+a[2]*b[0],a[3]*b[2]+a[0]*b[1]-a[1]*b[0]+a[2]*b[3],a[3]*b[3]-a[0]*b[0]-a[1]*b[1]-a[2]*b[2]];}
function bounds(root){const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];function visit(n,p,q){if(n.visible===false)return;const pos=add(p,rotate(n.position,q)),rot=qmul(q,quaternion(n.rotation));if(n.geometry){const a=n.geometry.position;for(let i=0;i<a.length;i+=3){const v=add(pos,rotate([a[i],a[i+1],a[i+2]],rot));for(let j=0;j<3;j++){min[j]=Math.min(min[j],v[j]);max[j]=Math.max(max[j],v[j]);}}}n.children.forEach(c=>visit(c,pos,rot));}visit(root,[0,0,0],[0,0,0,1]);return {min,max,size:max.map((x,i)=>x-min[i])};}

return {TAU,clamp,add,sub,mul,cross,group,child,mesh,finish,loft,roundedRing,roundedBox,shell,ellipseRing,lathe,cylinder,ringCylinder,tube,beam,loopPath,roundedPath,labelPlane,wrapLabel,polygon,finalize,walk,triCount,quaternion,rotate,qmul,bounds};
})();

/* HVR14 R05 candidate. Geometry authored in mm and converted once by GEOM. */
const G=GEOM,PI=Math.PI,TAU=2*PI,clamp=G.clamp;
const CATALOG={HVR14_Dumpster_R05:'Complete dumpster',HVR14_DumpsterBody:'Hollow steel body',HVR14_DumpsterLid_L:'Left molded lid',HVR14_DumpsterLid_R:'Right molded lid',HVR14_HingeAssembly:'Hinge assembly',HVR14_CasterAssembly:'Industrial caster',HVR14_LiftingPocket:'Side lifting sleeve',HVR14_Underframe:'Undercarriage',HVR14_ReinforcementRib:'Formed reinforcement rib',HVR14_DrainAssembly:'Drain collar and plug',HVR14_DecalSet:'Municipal decal study',HVR14_ForkPocket:'Lower fork pocket',HVR14_UpperRim:'Sloped folded rim',HVR14_FoldedPanel:'Dented steel panel study',HVR14_Bolt:'Bolt and washer',HVR14_WeldSeam:'Weld seam study',HVR14_LidSection:'Molded lid section',HVR14_WasteBag:'Garbage bag',HVR14_WasteCardboard:'Crumpled cardboard',HVR14_WasteCan:'Discarded can',HVR14_WasteBottle:'Discarded bottle'};
const ASSET='HVR14_Dumpster_R05',ID='HVR14-DUMPSTER-001';
const PRESETS={clean:[.08,.025,.06,0],dirty:[.32,.14,.58,0],rusted:[.68,.82,.54,0],damaged:[.78,.45,.64,.85]};
const clamp01=v=>clamp(v,0,1);const cache=new Map(),templates=new Map();
function cached(k,fn){if(!cache.has(k))cache.set(k,fn());return cache.get(k);}
const group=(p,n,pos=[0,0,0],r=[0,0,0])=>G.child(p,G.group(n,pos,r));
const mesh=(p,n,m,g,pos=[0,0,0],r=[0,0,0])=>G.mesh(p,n,m,g,pos,r);
function plainBox(w,h,d){let p=[],u=[],ix=[];let x=w/2,z=d/2;for(let face of [[[-x,0,z],[x,0,z],[x,h,z],[-x,h,z]],[[x,0,-z],[-x,0,-z],[-x,h,-z],[x,h,-z]],[[x,0,z],[x,0,-z],[x,h,-z],[x,h,z]],[[-x,0,-z],[-x,0,z],[-x,h,z],[-x,h,-z]],[[-x,h,z],[x,h,z],[x,h,-z],[-x,h,-z]],[[-x,0,-z],[x,0,-z],[x,0,z],[-x,0,z]]]){let a=p.length/3;face.forEach(v=>p.push(...v));u.push(0,0,1,0,1,1,0,1);ix.push(a,a+1,a+2,a,a+2,a+3);}return G.finish(p,ix,u);}
function box(p,n,m,w,h,d,x,y,z,l=0,b=2){let k=['box',w,h,d,l,b].join(':');return mesh(p,n,m,cached(k,()=>l===2||Math.min(w,h,d)<10||l===1&&Math.min(w,h,d)<35?plainBox(w,h,d):G.roundedBox(w,h,d,Math.min(b,w*.2,h*.2,d*.2),1)),[x,y,z]);}
function cyl(p,n,m,r,h,x,y,z,l=0,rot=[0,0,0],r2=r){let N=r<18?[12,8,6][l]:[24,12,8][l];return mesh(p,n,m,cached(['cyl',r,h,N,r2].join(':'),()=>G.cylinder(r,h,N,r2)),[x,y,z],rot);}
function ring(p,n,m,r,inner,h,x,y,z,l=0,rot=[0,0,0]){let N=[28,14,8][l];return mesh(p,n,m,cached(['ring',r,inner,h,N].join(':'),()=>G.ringCylinder(r,inner,h,N)),[x,y,z],rot);}
function tube(p,n,m,path,r,l=0,closed=false){return mesh(p,n,m,cached('tube:'+JSON.stringify([path,r,l,closed]),()=>G.tube(path,r,[10,6,4][l],1,closed)));}
function axial(p,n,m,r,len,x,y,z,l=0){return cyl(p,n,m,r,len,x-len/2,y,z,l,[0,0,-PI/2]);}
function bolt(p,x,y,z,l=0,axis='z',name='bolt'){if(l===2)return;const q=group(p,name,[x,y,z],axis==='x'?[0,0,-PI/2]:axis==='-x'?[0,0,PI/2]:axis==='-z'?[-PI/2,0,0]:axis==='z'?[PI/2,0,0]:[0,0,0]);cyl(q,'washer','steel',9,1.8,0,0,0,l);mesh(q,'hex_head','hardware',cached('hexbolt',()=>G.cylinder(6.6,5,6)),[0,1.8,0]);}
// Quad grid: front/back and thickness are one closed mesh. UVs follow surface deformation.
function sheetGrid(nx,nz,point,thickness,offset=[0,0,-1],reverse=false){let p=[],uv=[],ix=[],N=(nx+1)*(nz+1);for(let s=0;s<2;s++)for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){let u=i/nx,v=j/nz,a=point(u,v);p.push(...a.map((x,k)=>x+s*thickness*offset[k]));uv.push(u,v);}const tri=(a,b,c,flip)=>ix.push(a,...(flip?[c,b]:[b,c]));for(let s=0;s<2;s++)for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){let a=s*N+j*(nx+1)+i,b=a+1,c=a+nx+1,d=c+1;let flip=!!s!==reverse;tri(a,b,d,flip);tri(a,d,c,flip);}let edge=[];for(let i=0;i<nx;i++)edge.push(i);for(let j=0;j<nz;j++)edge.push(j*(nx+1)+nx);for(let i=nx;i>0;i--)edge.push(nz*(nx+1)+i);for(let j=nz;j>0;j--)edge.push(j*(nx+1));for(let k=0;k<edge.length;k++){let a=edge[k],b=edge[(k+1)%edge.length];tri(a,a+N,b+N,reverse);tri(a,b+N,b,reverse);}return G.finish(p,ix,uv);}
function dent(u,v,seed,amount){let a=0;for(let [x,y,rx,ry,dep] of [[.73,.40,.17,.24,33],[.23,.20,.13,.16,21]]){let t=((u-x)/rx)**2+((v-y)/ry)**2;if(t<1)a+=dep*(1-t)**2;}return -a*amount;}
const Y0=233.5,FRONT=1160,REAR=1220,FRONTZ=418,REARZ=-418,HALFX=878;
const rimY=z=>1190-z*(60/836);const SLOPE=Math.atan(60/836),PIVOT=[1220,-444],LIDW=889,LIDD=884;
function pressedSteel(u,v,side){
 // Low-amplitude oil canning between the formed stiffeners; zero at welds and rim.
 let t=(u*3)%1, bay=Math.sin(PI*t)**2, vertical=Math.sin(PI*v)**2;
 return (side==='front'||side==='rear'?3.8:2.6)*bay*vertical*(.68+.32*Math.cos(PI*(v+.4*u)));
}
function panel(p,name,side,l,dmg){let key=['panel',side,l,dmg].join(':');let dented=dmg>0&&(side==='front'||side==='right'),n=dented?[24,12,6][l]:[12,6,3][l],m=dented?[16,8,4][l]:[8,4,2][l];let geo=cached(key,()=>{if(side==='front'||side==='rear'){let sign=side==='front'?1:-1;return sheetGrid(n,m,(u,v)=>[(u-.5)*1756*sign,Y0+v*((sign===1?FRONT:REAR)-Y0),sign*(418+pressedSteel(u,v,side)+(side==='front'?dent(u,v,1404,dmg):0))],3.5,[0,0,-sign]);}let sign=side==='right'?1:-1;return sheetGrid(n,m,(u,v)=>{let z=(.5-u)*836*sign;return [sign*(878+pressedSteel(u,v,side)+(side==='right'?dent(u,v,1404,dmg)*.65:0)),Y0+v*(rimY(z)-Y0),z];},3.5,[-sign,0,0]);});if(side==='front'){let a=cached(key+':outer',()=>({...geo,index:geo.index.slice(0,n*m*6)})),b=cached(key+':inner',()=>({...geo,index:geo.index.slice(n*m*6)}));mesh(p,name,'frontPaint',a);mesh(p,name+'_inside','panelPaint',b);}else mesh(p,name,'panelPaint',geo);}
// Floor is a rectangular annular mesh around an actual circular drain opening, with a 3.5 mm thickness.
function floorGeo(l){let n=[40,20,12][l],cx=-620,cz=0,r=13,outer=[],inner=[];let angles=Array.from({length:n},(_,i)=>i*TAU/n);for(let x of [-874,874])for(let z of [-414,414])angles.push((Math.atan2(z-cz,x-cx)+TAU)%TAU);angles.sort((a,b)=>a-b);angles=angles.filter((a,i)=>!i||a-angles[i-1]>1e-6);for(let a of angles){let x=Math.cos(a),z=Math.sin(a),t=Math.min(x>0?(874-cx)/x:x<0?(-874-cx)/x:Infinity,z>0?(414-cz)/z:z<0?(-414-cz)/z:Infinity);outer.push([cx+x*t,0,cz+z*t]);inner.push([cx+x*r,0,cz+z*r]);}let P=[],U=[],I=[];function quad(a,b,c,d){let k=P.length/3;for(let pt of [a,b,c,d]){P.push(...pt);U.push((pt[0]+874)/1748,(pt[2]+414)/828);}I.push(k,k+1,k+2,k,k+2,k+3);}const y=(p,t)=>[p[0],t,p[2]];for(let j=0;j<outer.length;j++){let k=(j+1)%outer.length,a=outer[j],b=outer[k],c=inner[k],d=inner[j];quad(y(a,3.5),y(d,3.5),y(c,3.5),y(b,3.5));quad(y(a,0),y(b,0),y(c,0),y(d,0));quad(y(a,0),y(a,3.5),y(b,3.5),y(b,0));quad(y(d,0),y(c,0),y(c,3.5),y(d,3.5));}return G.finish(P,I,U);}
// Oriented formed rectangular channels. A hollow sleeve is a closed ring cross-section extruded along Z.
function sleeveGeo(w,h,len,t,l){let corners=(ww,hh,y)=>[[-ww/2,y,-hh/2],[ww/2,y,-hh/2],[ww/2,y,hh/2],[-ww/2,y,hh/2]];return G.loft([corners(w,h,0),corners(w,h,len),corners(w-2*t,h-2*t,len),corners(w-2*t,h-2*t,0),corners(w,h,0)],{capStart:false,capEnd:false});}
function sleeve(p,n,m,w,h,d,t,x,y,z,l){let key=['sleeve',w,h,d,t].join(':'),g=cached(key,()=>sleeveGeo(w,h,d,t,l)),q=group(p,n,[x,y,z-d/2],[PI/2,0,0]);
 // Four cross-section strips: outside, exit rim, bore, entry rim. Split material faces, never duplicate them.
 let outer=cached(key+':outer',()=>({...g,index:g.index.slice(0,24)})),inner=cached(key+':inner',()=>({...g,index:g.index.slice(48,72)})),ends=cached(key+':ends',()=>({...g,index:new Uint32Array([...g.index.slice(24,48),...g.index.slice(72,96)])}));
 mesh(q,'outer_welded_steel',m,outer);mesh(q,'worn_bore','pocketInterior',inner);mesh(q,'cut_edge','pocketLip',ends);return q;}
function pocket(p,l,side=1){let m=group(p,side<0?'leftPocket':'rightPocket',[side*947,862,0]);sleeve(m,'open_welded_channel','pocketPaint',136,126,510,5.5,0,0,0,l);for(let z of [-228,228])box(m,'weld_attachment','edgePaint',10,143,36,-side*67,-70,z,l,1);if(l<2)for(let z of [-204,204])tube(m,'weld','weld',[[ -side*69,-61,z],[-side*69,61,z]],2,l);return m;}
function rib(p,n,m,w,h,d,x,y,z,l){ // formed hat-section (web + angled flanges) extending along Y
 let k=['hat',w,h,d,l].join(':');let geo=cached(k,()=>{let A=[[-w/2,0],[-w*.34,0],[-w*.27,d],[w*.27,d],[w*.34,0],[w/2,0],[w/2,-3], [w*.30,-3],[w*.23,d-3],[-w*.23,d-3],[-w*.30,-3],[-w/2,-3]];let p=[],uv=[],idx=[];for(let k=0;k<A.length;k++){let j=(k+1)%A.length,a=A[k],b=A[j],i=p.length/3;p.push(a[0],0,a[1],b[0],0,b[1],b[0],h,b[1],a[0],h,a[1]);uv.push(0,0,1,0,1,1,0,1);idx.push(i,i+1,i+2,i,i+2,i+3);} // thin section end caps, decomposed across six strips
 for(let y of [0,h])for(let k=0;k<5;k++){let a=A[k],b=A[k+1],c=A[10-k],d=A[11-k],i=p.length/3;p.push(a[0],y,a[1],b[0],y,b[1],c[0],y,c[1],d[0],y,d[1]);uv.push(0,0,1,0,1,1,0,1);if(y===0)idx.push(i,i+1,i+2,i,i+2,i+3);else idx.push(i,i+2,i+1,i,i+3,i+2);}return G.finish(p,idx,uv);});return mesh(p,n,m,geo,[x,y,z]);}
function rim(p,l){let g=group(p,'upperRim');box(g,'front_formed_rail','edgePaint',1800,45,42,0,FRONT-45,419,l,3);box(g,'rear_formed_rail','edgePaint',1800,45,42,0,REAR-45,-419,l,3);for(let s of [-1,1]){let q=group(g,'sloped_side_rail',[s*879,1190-45,0],[SLOPE,0,0]);box(q,'folded_side','edgePaint',42,45,797,0,0,0,l,3);}return g;}
function underframe(p,l){let g=group(p,'underframe');// Leave the two 260 x 100 mm fork passages clear all the way through. Their upper walls also support the floor.
 for(let z of [-387,387])for(let [a,b] of [[-877,-622.5],[-351.5,351.5],[622.5,877]])box(g,'longitudinal_channel','frame',b-a,58,52,(a+b)/2,172,z,l,2);
 for(let x of [-724,0,724])box(g,'crossmember','frame',52,48,720,x,182,0,l,2);for(let x of [-724,724])box(g,'caster_mount_crossrail','frame',126,22,720,x,208,0,l,2);for(let x of [-487,487]){sleeve(g,'open_lower_fork_pocket','frame',271,111,860,5.5,x,175.5,0,l);if(l===0)for(let z of [-396,396])tube(g,'pocket_weld','weld',[[x-134,230,z],[x+134,230,z]],1.5,l);}return g;}
function drain(p,l){let g=group(p,'drainAssembly',[-620,233.5,0]);ring(g,'drain_collar','steel',19,13,6,0,0,0,l);let plug=group(g,'drainPlug',[55,3.5,0]);cyl(plug,'plug_body','rubber',15,7,0,0,0,l);cyl(plug,'plug_grip','rubber',9,5,0,7,0,l);return g;}
function body(p,l,dmg){let g=group(p,'bodyRoot'),s=group(g,'shell');for(let side of ['front','rear','left','right'])panel(s,side+'Panel',side,l,dmg);mesh(s,'floorPanel','interior',cached('floor:'+l,()=>floorGeo(l)),[0,230,0]);rim(g,l);let r=group(g,'reinforcement');for(let z of [-429,429])box(r,'lower_horizontal','edgePaint',1800,47,22,0,234,z,l,2);for(let x of [-890,890])box(r,'lower_side','edgePaint',20,47,836,x,234,0,l,2);for(let side of [-1,1]){let q=group(r,'face_ribs',[0,0,0],[0,side<0?PI:0,0]);for(let x of [-854,-297,297,854])rib(q,'vertical_stiffener','edgePaint',x===-854||x===854?49:35,side>0?837:897,19,x,278,419,l);if(side<0)box(q,'rear_cross_rail','edgePaint',1710,30,16,0,705,427,l,2);}
 for(let side of [-1,1]){let q=group(r,'side_stiffeners',[side*878,0,0],[0,side*PI/2,0]);for(let z of [-176,176])rib(q,'side_press_stiffener','edgePaint',34,463,13,z,280,0,l);}
 for(let x of [-884,884])for(let z of [-394,394])box(r,'corner_angle','edgePaint',20,rimY(z)-280,26,x,280,z,l,2);
 if(l===0){let w=group(g,'welds');for(let x of [-877,877])for(let z of [-417,417])tube(w,'corner_fillet','weld',[[x,265,z],[x,rimY(z)-42,z]],2.1,l);for(let x of [-297,297])for(let z of [-421,421])for(let y of [310,570,830])tube(w,'intermittent_stitch','weld',[[x-17,y,z],[x-17,y+44,z]],1.4,l);}
 let pockets=group(g,'liftingPockets');pocket(pockets,l,-1);pocket(pockets,l,1);underframe(g,l);drain(g,l);return g;}
// Continuous molded lid. The ribs are heightfield features of a single 5 mm sheet, not floating strips.
function lidGeo(l){let nx=[48,36,12][l],nz=[14,8,4][l];return sheetGrid(nx,nz,(u,v)=>{
 let vv=v<.5?.5*(2*v)**1.18:1-.5*(2*(1-v))**1.18;
 let x=(u-.5)*LIDW,z=7+vv*LIDD,edge=Math.min(u,1-u),end=Math.min(vv,1-vv);
 let border=clamp(Math.min(edge/.045,end/.055),0,1),phase=(u*6)%1;
 // Broad plateau, angled shoulders, recessed channels and tapered rib ends.
 let shoulder=clamp((.34-Math.abs(phase-.5))/.15,0,1);shoulder=shoulder*shoulder*(3-2*shoulder);
 let ribmask=clamp((Math.min(vv,1-vv)-.045)/.075,0,1);ribmask=ribmask*ribmask*(3-2*ribmask);
 let rim=10*Math.exp(-(((Math.min(edge,end)-.025)/.018)**2)),crown=1.8*Math.sin(PI*u)*Math.sin(PI*vv);
 let height=29+16.8*shoulder*ribmask*border+crown+rim;
 let round=(Math.max(0,.035-end)/.035)**2*Math.max(0,.038-edge)/.038;
 return [x*(1-.023*round),height,z+(v<.5?8:-8)*round];
 },5,[0,-1,0],true);}
function lid(p,l,side){let g=group(p,side==='L'?'leftLidShell':'rightLidShell');mesh(g,'continuous_molded_ribbed_sheet','lidPlastic',cached('lid:'+l,()=>lidGeo(l))); // rounded molded perimeter return; connects to sheet at 11mm edge
 let x=LIDW/2-7,z1=19,z2=LIDD-5;for(let s of [-1,1])box(g,'side_perimeter_return','lidEdge',13,32,z2-z1,s*x,-1,(z1+z2)/2,l,3);for(let z of [z1,z2])box(g,'end_perimeter_return','lidEdge',LIDW-26,32,13,0,-1,z,l,3);
 // underside structure and front recessed grip silhouette
 if(l<2)for(let z of [145,438,722])box(g,'underside_cross_web','lidPlastic',LIDW-80,14,10,0,18,z,l,1.6);
 tube(g,'front_molded_grip','lidEdge',[[-105,27,z2-13],[-105,40,z2-1],[105,40,z2-1],[105,27,z2-13]],10,l);
 for(let x of [-300,300]){box(g,'moving_hinge_ear','lidEdge',54,34,50,x,-5,20,l,2);axial(g,'moving_barrel','hardware',12,46,x,0,0,l);}
 return g;}
function fixedHinges(p,l){let g=group(p,'hingeRoot');for(let s of [-1,1]){let f=group(g,s<0?'leftHingeFixed':'rightHingeFixed',[s*450,PIVOT[0],PIVOT[1]]);for(let x of [-300,300]){box(f,'fixed_mount_plate','hardware',78,82,6,x,-82,10,l,2);for(let a of [-30,30]){box(f,'fixed_hinge_ear','steel',10,35,35,x+a,-30,1,l,2);axial(f,'fixed_barrel','hardware',12,10,x+a,0,0,l);}axial(f,'hinge_pin','steel',7,84,x,0,0,l);if(l<2)for(let a of [-45,45])axial(f,'pin_end','hardware',10,4,x+a,0,0,l);if(l<2)for(let a of [-24,24])bolt(f,x+a,-60,4,l,'-z');}}return g;}
function caster(p,l,name,x,z){let c=group(p,name,[x,0,z]);box(c,'mount_plate','hardware',126,8,112,0,200,0,l,3);if(l<2)for(let a of [-46,46])for(let b of [-40,40])bolt(c,a,208,b,l,'y');let s=group(c,'casterSwivelPivot',[0,0,0]);cyl(s,'swivel_race','steel',38,12,0,188,0,l);if(l<2)cyl(s,'swivel_bearing','hardware',28,12,0,176,0,l);else cyl(s,'swivel_bearing','hardware',28,12,0,176,0,l);box(s,'fork_bridge','hardware',83,12,64,0,164,0,l,3);for(let a of [-1,1]){ // curved yoke silhouette with a broad shoulder and two separated legs
 let profile=[[-34,178], [32,178],[33,133],[21,80],[10,68],[-22,70],[-38,100],[-39,152]];let geo=cached('yoke:'+l,()=>sheetGrid(1,1,(u,v)=>[0,70+v*98,(u-.5)*66*(.60+.40*v)],6,[1,0,0],true)); // replace with polygonal closed yoke using broad profile
 let gp=cached('yokepoly',()=>{let a=profile.map(([z,y])=>[z,y]);let P=[],U=[],I=[];let c=[-3,129];for(let xx of [-3,3]){let k=P.length/3;P.push(xx,c[1],c[0]);U.push(.5,.5);for(let [z,y] of a){P.push(xx,y,z);U.push((z+40)/80,(y-68)/110);}for(let j=0;j<a.length;j++){let h=k+1+j,t=k+1+(j+1)%a.length;I.push(k,...(xx<0?[t,h]:[h,t]));}}for(let j=0;j<a.length;j++){let k=P.length/3,[za,ya]=a[j],[zb,yb]=a[(j+1)%a.length];P.push(-3,ya,za,3,ya,za,3,yb,zb,-3,yb,zb);U.push(0,0,1,0,1,1,0,1);I.push(k,k+1,k+2,k,k+2,k+3);}for(let i=0;i<I.length;i+=3){let b=I[i+1];I[i+1]=I[i+2];I[i+2]=b;}let o=G.finish(P,I,U);return o;});mesh(s,'yoke_leg','hardware',gp,[a*33,0,0]);}
 let wheel=group(s,'wheelAxlePivot',[0,80,0]);let tire=cached('tire:'+l,()=>G.lathe([[54,0],[70,0],[77,4],[80,9],[80,39],[77,44],[70,48],[54,48],[54,0]],[40,20,12][l],{capStart:false,capEnd:false}));mesh(wheel,'rubber_tread','tireRubber',tire,[-24,0,0],[0,0,-PI/2]);axial(wheel,'hub','steel',54,48,0,0,0,l);if(l<2)for(let a of [-1,1]){let q=group(wheel,'pressed_hub_face',[a*24,0,0],[0,0,a>0?-PI/2:PI/2]);ring(q,'hub_flange','steel',48,32,2.5,0,0,0,l);ring(q,'recessed_hub_ring','hardware',31,16,2.1,0,.1,0,l);cyl(q,'bearing_cap','steel',15,5,0,2,0,l);}
 axial(s,'through_axle','steel',7,86,0,80,0,l);for(let a of [-1,1])bolt(s,a*43,80,0,l,a>0?'x':'-x','axle_nut');let b=group(s,'brakePivot',[0,151,-30]);box(b,'brake_pedal','hardware',50,6,60,0,-3,-24,l,2);return c;}
function rand(seed){let s=seed>>>0;return ()=>{s=(Math.imul(s,1664525)+1013904223)>>>0;return s/4294967296;};}
function bag(p,l,x=0,y=0,z=0,seed=1404){let r=rand(seed),N=[20,12,8][l],rings=[];let prof=[[.25,0],[.72,14],[.97,45],[1,90],[.88,155],[.63,213],[.20,252],[.10,268]];for(let [a,h] of prof){rings.push(Array.from({length:N},(_,i)=>{let t=i*TAU/N,q=a*(1+.07*Math.sin(t*5+seed)+.04*Math.cos(t*9+h));return [q*156*Math.cos(t),h,q*123*Math.sin(t)];}));}let g=group(p,'waste_bag',[x,y,z]);mesh(g,'wrinkled_bag','bagPlastic',G.loft(rings));cyl(g,'tied_knot','bagPlastic',17,18,0,263,0,l);return g;}
function cardboard(p,l,x=0,y=0,z=0){let g=group(p,'cardboard',[x,y,z]);mesh(g,'crushed_corrugated_sheet','cardboard',cached('cardboard:'+l,()=>sheetGrid(7,5,(u,v)=>[(u-.5)*245,5+28*Math.sin(u*PI*2)**2+24*Math.sin(v*PI), (v-.5)*170],4,[0,-1,0],true)));return g;}
function can(p,l){let g=group(p,'can');mesh(g,'tin_body','tin',cached('tin:'+l,()=>G.lathe([[34,0],[34,103],[31,103],[31,3]], [24,12,8][l],{capEnd:true})));ring(g,'rim','steel',35,30,3,0,102,0,l);return g;}
function bottle(p,l){let g=group(p,'bottle');mesh(g,'crushed_bottle','bottle',cached('bottle:'+l,()=>G.lathe([[28,0],[34,7],[33,100],[28,154],[13,180],[11,200]], [20,12,8][l])));cyl(g,'cap','lidEdge',14,14,0,198,0,l);return g;}
function contents(p,l,seed){let g=group(p,'contentsRoot'),r=rand(seed);for(let layer=0;layer<3;layer++)for(let j=0;j<3;j++)for(let k=0;k<2;k++){let x=(j-1)*465+(r()-.5)*65,z=(k-.5)*360+(r()-.5)*28;let y=234+layer*268;let b=bag(g,l,x,y,z,seed+layer*6+j*2+k);b.name='fill_'+(layer*6+j*2+k);b.rotation.y=(r()-.5)*.6;}
 // Small props in clear side pockets of the interior, not intersecting the walls.
 for(let i=0;i<2;i++){let q=cardboard(g,l,-235+i*470,234,0);q.name='debris_'+i;q.rotation.y=PI/2;}return g;}
function buildTemplate(id,l,dmg,seed){let p=G.group(id);switch(id){case ASSET:body(p,l,dmg);fixedHinges(p,l);for(let s of [-1,1]){let q=group(p,s<0?'lidLeftPivot':'lidRightPivot',[s*450,PIVOT[0],PIVOT[1]],[SLOPE,0,0]);lid(q,l,s<0?'L':'R');}let c=group(p,'casterRoot');for(let [n,x,z] of [['casterFrontLeft',-724,310],['casterFrontRight',724,310],['casterRearLeft',-724,-310],['casterRearRight',724,-310]])caster(c,l,n,x,z);contents(p,l,seed);break;
 case 'HVR14_DumpsterBody':body(p,l,dmg);break;
 case 'HVR14_DumpsterLid_L':case 'HVR14_DumpsterLid_R':lid(p,l,id.endsWith('L')?'L':'R');break;
 case 'HVR14_HingeAssembly':{let f=fixedHinges(p,l);f.children.splice(1);let g=f.children[0];g.children=g.children.filter(n=>n.position[0]<0);g.position=[300,82,0];axial(p,'moving_barrel','hardware',12,46,0,82,0,l);box(p,'moving_ear','lidEdge',54,34,50,0,77,20,l,2);break;}
 case 'HVR14_CasterAssembly':caster(p,l,'caster',0,0);break;
 case 'HVR14_LiftingPocket':pocket(p,l);break;
 case 'HVR14_ForkPocket':sleeve(p,'fork_channel','frame',271,111,860,5.5,0,55.5,0,l);break;
 case 'HVR14_Underframe':underframe(p,l);break;
 case 'HVR14_UpperRim':rim(p,l);break;
 case 'HVR14_ReinforcementRib':rib(p,'rib','edgePaint',49,837,11,0,0,0,l);break;
 case 'HVR14_DrainAssembly':drain(p,l);break;
 case 'HVR14_DecalSet':panel(p,'frontPanel','front',l,0);break;
 case 'HVR14_FoldedPanel':panel(p,'frontPanel','front',l,.85);break;
 case 'HVR14_Bolt':bolt(p,0,0,0,0,'y');break;
 case 'HVR14_WeldSeam':box(p,'plate','panelPaint',300,180,4,0,0,0,l,1);box(p,'return','edgePaint',4,180,100,-150,0,50,l,1);tube(p,'fillet','weld',[[-147,0,3],[-147,180,3]],3,l);break;
 case 'HVR14_LidSection':lid(p,l,'L');break;
 case 'HVR14_WasteBag':bag(p,l,0,0,0,seed);break;
 case 'HVR14_WasteCardboard':cardboard(p,l);break;
 case 'HVR14_WasteCan':can(p,l);break;
 case 'HVR14_WasteBottle':bottle(p,l);break;
 default:throw Error('Unknown asset '+id);}
 let o=G.finalize(p);return o;}
function copy(n){return {...n,position:[...n.position],rotation:[...n.rotation],children:n.children.map(copy)};}
function find(n,name){if(n.name===name)return n;for(let c of n.children){let q=find(c,name);if(q)return q;}return null;}
function visibleNodes(root,fn){function walk(n,p,q){if(n.visible===false)return;let a=G.add(p,G.rotate(n.position,q)),b=G.qmul(q,G.quaternion(n.rotation));if(n.geometry)fn(n,a,b);for(let c of n.children)walk(c,a,b);}walk(root,[0,0,0],[0,0,0,1]);}
function measure(raw){let b=G.bounds(raw),tris=0,nodes=0;visibleNodes(raw,n=>{tris+=n.geometry.index.length/3;nodes++;});return {...b,center:b.min.map((v,i)=>(v+b.max[i])/2),tris,nodes};}
const ANCHORS={ground_origin:[0,0,0],body_center:[0,.73,0],front_access:[0,.85,.65],left_access:[-1.18,.85,0],right_access:[1.18,.85,0],rear_hinge_axis:[0,1.22,-.444],lid_left_pivot:[-.45,1.22,-.444],lid_right_pivot:[.45,1.22,-.444],lid_left_grip:[-.45,1.22,.43],lid_right_grip:[.45,1.22,.43],lifting_pocket_left:[-.947,.862,0],lifting_pocket_right:[.947,.862,0],caster_front_left:[-.724,.08,.31],caster_front_right:[.724,.08,.31],caster_rear_left:[-.724,.08,-.31],caster_rear_right:[.724,.08,-.31],drain_port:[-.62,.234,0],loot_volume:[0,.70,0],interior_floor:[0,.2335,0]};
function defaults(opt={}){let condition=Object.hasOwn(PRESETS,opt.condition)?opt.condition:'dirty',p=PRESETS[condition];let s={assetId:opt.assetId||ASSET,instanceId:opt.instanceId||'dumpster-'+Math.random().toString(36).slice(2,11),version:5,seed:Number.isInteger(opt.seed)?opt.seed:1404,condition,wear:p[0],rust:p[1],dirt:p[2],damage:p[3],leftLidOpenness:0,rightLidOpenness:0,fillFraction:0,movable:false,casterBrakesEnabled:false,swivel:0,roll:0,drainPlug:false,missingComponentIds:[],containedItemIds:[],lod:0,...opt};for(let k of ['wear','rust','dirt','damage','leftLidOpenness','rightLidOpenness','fillFraction','swivel'])s[k]=Number.isFinite(s[k])?clamp01(s[k]):0;s.lod=clamp(Math.round(Number(s.lod)||0),0,2);if(!CATALOG[s.assetId])throw Error('Unknown asset');if(!Object.hasOwn(PRESETS,s.condition))throw Error('Unknown condition');s.missingComponentIds=[...new Set(s.missingComponentIds||[])];s.containedItemIds=[...new Set(s.containedItemIds||[])];return s;}
function createRawInstance(id=ASSET,opt={}){let s=defaults({...opt,assetId:id}),raw,revision=0,pose={left:s.leftLidOpenness,right:s.rightLidOpenness},explode=0,disposed=false;let bCache=null,templateKey='';function rebuild(){let d=Math.round(s.damage*4)/4,seed=1404+((s.seed%8+8)%8),key=[id,s.lod,d,seed].join(':');if(key===templateKey&&raw)return;if(!templates.has(key))templates.set(key,buildTemplate(id,s.lod,d,seed));raw=copy(templates.get(key));templateKey=key;applyPose();}
 function applyPose(){if(!raw)return;let base=templates.get(templateKey);if(!base)return;function reset(n,b){n.position=[...b.position];n.rotation=[...b.rotation];n.visible=b.visible!==false;for(let j=0;j<n.children.length;j++)reset(n.children[j],b.children[j]);}reset(raw,base);
 let L=find(raw,'lidLeftPivot'),R=find(raw,'lidRightPivot');if(L)L.rotation[0]=SLOPE-pose.left*PI/2;if(R)R.rotation[0]=SLOPE-pose.right*PI/2;
 let waste=find(raw,'contentsRoot');if(waste){let count=Math.round(s.fillFraction*18);for(let c of waste.children)c.visible=c.name.startsWith('fill_')?+c.name.slice(5)<count:count>0;}
 G.walk(raw,n=>{if(n.name==='casterSwivelPivot')n.rotation[1]=s.swivel*TAU;if(n.name==='wheelAxlePivot')n.rotation[0]=s.roll;if(n.name==='brakePivot')n.rotation[0]=s.casterBrakesEnabled?.35:0;if(n.name==='drainPlug'){n.position=s.drainPlug?[0,.0035,0]:[.055,.0035,0];}if(s.missingComponentIds.includes(n.name))n.visible=false;});
 if(explode){for(let [name,offset] of [['lidLeftPivot',[-.42,.55,0]],['lidRightPivot',[.42,.55,0]],['hingeRoot',[0,.12,-.35]],['upperRim',[0,.23,0]],['reinforcement',[0,0,.28]],['leftPocket',[-.35,0,0]],['rightPocket',[.35,0,0]],['underframe',[0,-.32,0]],['casterRoot',[0,-.64,0]],['drainAssembly',[.35,-.18,0]]]){let n=find(raw,name);if(n)n.position=G.add(n.position,G.mul(offset,explode));}}
 bCache=null;revision++;}
 rebuild();let i={id,instanceId:s.instanceId,position:[0,0,0],get raw(){return raw;},get revision(){return revision;},get lod(){return s.lod;},get condition(){return `${s.condition}|${Math.round(s.rust*8)}|${Math.round(s.dirt*8)}`;},get wear(){return s.wear;},get state(){return {...s};},getBounds(){return bCache??=measure(raw);},getSockets(){return Object.entries(ANCHORS).map(([id,position])=>({id,position:[...position],quaternion:[0,0,0,1]}));},serialize(){return JSON.parse(JSON.stringify(s));},setExploded(v){if(!Number.isFinite(v))return false;explode=clamp01(v);applyPose();return true;},setLOD(v){if(![0,1,2].includes(v)||disposed)return false;s.lod=v;rebuild();return true;},command(c){if(disposed||!c)return {ok:false,reason:'Disposed or missing command'};const actions={openLeftLid:['leftLidOpenness',1],closeLeftLid:['leftLidOpenness',0],openRightLid:['rightLidOpenness',1],closeRightLid:['rightLidOpenness',0],setLeftLidOpenness:['leftLidOpenness',c.value],setRightLidOpenness:['rightLidOpenness',c.value],setWear:['wear',c.value],setRust:['rust',c.value],setDirt:['dirt',c.value],setDamage:['damage',c.value],setFillFraction:['fillFraction',c.value],setSwivel:['swivel',c.value]};if(c.type==='openBothLids'||c.type==='closeBothLids'){s.leftLidOpenness=s.rightLidOpenness=c.type==='openBothLids'?1:0;}else if(c.type==='setCondition'){if(!Object.hasOwn(PRESETS,c.value))return {ok:false,reason:'Invalid condition'};s.condition=c.value;[s.wear,s.rust,s.dirt,s.damage]=PRESETS[c.value];}else if(c.type==='setCasterBrake')s.casterBrakesEnabled=!!c.value;else if(c.type==='setDrainPlug')s.drainPlug=!!c.value;else if(c.type==='setSeed'){if(!Number.isInteger(c.value))return {ok:false,reason:'Invalid seed'};s.seed=c.value;}else if(c.type==='rollDistance'){if(s.casterBrakesEnabled||!Number.isFinite(c.value))return {ok:false,reason:'Brakes enabled or invalid distance'};s.roll=(s.roll+c.value/.08)%TAU;}else if(c.type==='searchContainer')return {ok:false,reason:'Host scavenging adapter required'};else if(actions[c.type]){let [k,v]=actions[c.type];if(!Number.isFinite(v)||v<0||v>1)return {ok:false,reason:'Value outside 0–1'};s[k]=v;}else return {ok:false,reason:'Unknown command'};let old=raw;rebuild();if(old===raw)applyPose();return {ok:true};},update(dt){if(disposed)return;let k=1-Math.exp(-8*Math.max(0,Math.min(dt,.3))),a=pose.left,b=pose.right;pose.left+= (s.leftLidOpenness-pose.left)*k;pose.right+=(s.rightLidOpenness-pose.right)*k;if(Math.abs(pose.left-s.leftLidOpenness)<.0001)pose.left=s.leftLidOpenness;if(Math.abs(pose.right-s.rightLidOpenness)<.0001)pose.right=s.rightLidOpenness;if(a!==pose.left||b!==pose.right)applyPose();},snap(){pose.left=s.leftLidOpenness;pose.right=s.rightLidOpenness;applyPose();},restore(v){if(v?.assetId==='HVR14_Dumpster_R04'&&id===ASSET&&v.version===4)v={...v,assetId:ASSET,version:5};if(v.assetId!==id||v.instanceId!==s.instanceId||v.version!==5)return false;s=defaults(v);pose={left:s.leftLidOpenness,right:s.rightLidOpenness};rebuild();applyPose();return true;},getCollisionDescriptors(mode='exterior'){let b=mode==='interior'?[{id:'front',center:[0,.695,.418],size:[1.756,.923,.004]},{id:'rear',center:[0,.725,-.418],size:[1.756,.983,.004]},{id:'left',center:[-.878,.71,0],size:[.004,.956,.836]},{id:'right',center:[.878,.71,0],size:[.004,.956,.836]},{id:'floor',center:[0,.232,0],size:[1.75,.004,.83]}]:[{id:'body',center:[0,.73,0],size:[1.8,1,.88]}];for(let side of [-1,1]){let x=side*.45,ang=SLOPE-(side<0?pose.left:pose.right)*PI/2,q=G.quaternion([ang,0,0]);b.push({id:side<0?'lid_left':'lid_right',center:G.add([x,1.22,-.444],G.rotate([0,.02,.447],q)),size:[.889,.05,.884],quaternion:q});}return b;},dispose(){disposed=true;},get disposed(){return disposed;}};return i;}

/* Cached material channel generators: directional dirt, localized corrosion, decal paint, separate polymer wear. */
const texCanvases=new Map(),sampleCache=new Map(),channelCache=new Map();
const MAT={frontPaint:[0x376451,0,.60,'paint'],panelPaint:[0x376451,0,.60,'paint'],edgePaint:[0x38604e,0,.58,'edge'],pocketPaint:[0x365a48,0,.69,'pocket'],pocketInterior:[0x3a3d37,.55,.82,'frame'],pocketLip:[0x83857a,.72,.52,'hardware'],interior:[0x4a6250,0,.76,'interior'],frame:[0x404944,.35,.67,'frame'],weld:[0x6e6860,.45,.72,'weld'],steel:[0x909a99,.88,.42,'steel'],hardware:[0x676c69,.78,.58,'hardware'],lidPlastic:[0x34383a,0,.64,'plastic'],lidEdge:[0x393d3e,0,.66,'plasticEdge'],rubber:[0x242626,0,.89,'rubber'],tireRubber:[0x282a29,0,.86,'tire'],bagPlastic:[0x242827,0,.53,'bag'],cardboard:[0xa18c66,0,.9,'paper'],tin:[0xb6b9ae,.85,.48,'steel'],bottle:[0x4c8071,0,.52,'plastic'],ground:[0x5e605a,0,.95,'concrete'],brick:[0x9b6d58,0,.87,'brick'],shadow:[0x1d2426,0,.95,'concrete']};
function hash(x,y,s){let a=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,1446647);a=Math.imul(a^(a>>>13),1274126177);return ((a^(a>>>16))>>>0)/4294967295;}
const mix=(a,b,t)=>a+(b-a)*t;
function noise(x,y,s){let a=Math.floor(x),b=Math.floor(y),u=x-a,v=y-b;u=u*u*(3-2*u);v=v*v*(3-2*v);return mix(mix(hash(a,b,s),hash(a+1,b,s),u),mix(hash(a,b+1,s),hash(a+1,b+1,s),u),v);}
function stages(condition,wear){let [c,r,d]=String(condition).split('|'),p=PRESETS[c]??PRESETS.clean;return [Math.round(clamp01(wear??p[0])*8),Number.isFinite(+r)?clamp(+r,0,8):Math.round(p[1]*8),Number.isFinite(+d)?clamp(+d,0,8):Math.round(p[2]*8)];}
function stageFor(c,w){return stages(c,w).join('_');}
function materialInfo(slot,condition='clean',wear=.1,clay=false){let a=MAT[slot]??MAT.steel;if(clay)return {color:0xbfc4be,metal:0,rough:.77,alpha:1,wear:0,surface:null};let stage=stageFor(condition,wear);return {color:a[0],metal:a[1],rough:a[2],alpha:1,wear:clamp01(wear??0),surface:'color:'+slot+':'+stage,graphic:slot==='frontPaint'};}
function channels(slot,stage){let key=slot+':'+stage;if(channelCache.has(key))return channelCache.get(key);
 let [w,r,d]=stage.split('_').map(x=>+x/8),def=MAT[slot]??MAT.steel,type=def[3],color=def[0],base=[color>>16&255,color>>8&255,color&255];
 let major=['frontPaint','panelPaint','interior','lidPlastic'].includes(slot),N=slot==='frontPaint'?1024:major?512:256,H=slot==='frontPaint'?544:N;
 let a=new Uint8ClampedArray(N*H*4),rough=new Uint8ClampedArray(a.length),metal=new Uint8ClampedArray(a.length),height=new Uint8ClampedArray(a.length);
 let paint=['paint','edge','pocket','interior','frame'].includes(type),hardware=['steel','hardware','weld'].includes(type),plastic=['plastic','plasticEdge','rubber','tire','bag'].includes(type);
 for(let y=0;y<H;y++)for(let x=0;x<N;x++){
  let u=x/(N-1),v=y/(H-1),edge=Math.min(u,1-u,v,1-v),fine=hash(x,y,9),patch=noise(u*8,v*6,70),n=noise(u*34,v*31,17),micro=noise(u*128,v*137,73),streak=noise(u*63,v*2.2,18);
  let rgb=base.map(q=>q*(.95+.10*n)+3*(fine-.5)+5*(patch-.5)),rr=def[2],mm=def[1],hh=128+12*(fine-.5)+10*(micro-.5);
  let corner=Math.exp(-edge*39),lower=v**4;
  let water=Math.max(0,(streak-.55)*1.45)*Math.exp(-v*1.6)*(.35+.65*noise(u*28,v*4,48));
  let grime=d*(.50*lower+.14*patch+.20*water+(type==='interior'?.26+.10*lower:0));
  if(type==='frame'||type==='pocket')grime*=1.28;
  if(paint||hardware){
   let high=['edge','pocket','frame','weld'].includes(type),seams=slot==='frontPaint'||slot==='panelPaint'?Math.exp(-Math.min(Math.abs(u-1/3),Math.abs(u-2/3))*145):0;
   let contact=clamp(corner*.86+seams*.42+lower*.22+(high?.22:0),0,1);
   let cluster=noise(u*15,v*12,71),pit=noise(u*83,v*79,35),fragment=n*.28+pit*.25+cluster*.47;
   let score=fragment+contact*(.23+w*.25)+r*.11;
   let chip=clamp((score-(1.02-w*.30-r*.25))*9,0,1);
   let corrosion=chip*clamp((r*.82+.03)*(cluster*.85+n*.15)*2.1,0,1);
   if(hardware){chip=1;corrosion=clamp((n*.30+cluster*.70-.92+r*.62+(high?.08:0))*4,0,1);}
   if(r<.08)corrosion*=.04;
   if(type==='interior')corrosion*=.65;
   let fade=w*.14*patch;
   if(paint)rgb=rgb.map((q,j)=>mix(q,[113,123,110][j],fade));
   let bare=[138+31*n,143+28*n,138+27*n],oxid=[101+68*cluster+11*pit,47+37*cluster,25+15*cluster];
   if(paint){let exposed=chip*(1-corrosion);rgb=rgb.map((q,j)=>mix(q,bare[j],exposed));mm=mix(mm,.92,exposed);rr=mix(rr,.43,exposed);}
   rgb=rgb.map((q,j)=>mix(q,oxid[j],corrosion));mm*=1-corrosion;rr=mix(rr,.89,corrosion);hh+=-15*chip+18*corrosion-12*pit*corrosion;
   let rustStreak=r*clamp((streak-.70)*2.4,0,.55)*Math.pow(v,.7)*(.3+.7*cluster)*clamp(contact+.35,0,1);
   rgb=rgb.map((q,j)=>mix(q,oxid[j],rustStreak));mm*=1-rustStreak;rr=mix(rr,.85,rustStreak);
  }
  if(plastic){let fade=w*(.14+.18*corner+.08*patch),scuff=w*clamp((n-.69)*2.8,0,.6);rgb=rgb.map(q=>mix(q,102,clamp(fade+scuff,0,.75)));mm=0;rr=clamp(rr+.09*w,.1,1);hh=126+(fine-.5)*19+(micro-.5)*15;
   if(type==='rubber'||type==='tire'){grime*=1.35;rr=.87;}
   if(type==='tire'){let tread=Math.exp(-(((v-.50)/.23)**2));rgb=rgb.map((q,j)=>mix(q,[99,94,83][j],tread*(.10+.28*d)));hh+=7*noise(u*90,v*5,12);}
   if(type==='plastic'||type==='plasticEdge'){let draw=noise(u*100,v*12,69);hh+=7*(draw-.5);}
  }
  if(type==='paper'){rgb=rgb.map(q=>q*(.88+.24*n)+6*(fine-.5));hh=120+(fine-.5)*50;}
  if(type==='brick'){let row=Math.floor(v*8),bv=(v*8)%1,bu=(u*6+row*.5)%1;if(bv<.055||bu<.045)rgb=[117,112,101];else rgb=rgb.map(q=>q*(.86+.25*n));}
  rgb=rgb.map((q,j)=>mix(q,[82,72,55][j],clamp(grime,0,.68)));rr=mix(rr,.92,clamp(grime,0,1));mm*=1-clamp(grime*.7,0,1);
  let k=(y*N+x)*4;for(let j=0;j<3;j++){a[k+j]=clamp(Math.round(rgb[j]),0,255);rough[k+j]=rr*255;metal[k+j]=mm*255;height[k+j]=clamp(hh,0,255);}a[k+3]=rough[k+3]=metal[k+3]=height[k+3]=255;
 }
 let result={width:N,height:H,color:a,rough,metal,heightMap:height};channelCache.set(key,result);return result;
}
function artwork(ctx,c,slot,stage){let [w,r,d]=stage.split('_').map(x=>+x/8);let W=c.width,H=c.height;function rect(x,y,ww,hh,fill,stroke='#d7d8ca'){ctx.fillStyle=fill;ctx.fillRect(x,y,ww,hh);ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.strokeRect(x,y,ww,hh);}function text(t,x,y,size,col,weight=800){ctx.fillStyle=col;ctx.textAlign='center';ctx.textBaseline='middle';ctx.font=`${weight} ${size}px Arial,sans-serif`;ctx.fillText(t,x,y);}
 // Centered within the three bays of the steel panel; paint follows the panel UVs and all dents.
 rect(80,62,111,66,'#d1d3c9','#d1d3c9');text('HVR14',135,95,33,'#30473a',900);
 rect(372,166,280,145,'#d0d1bf');rect(380,174,264,129,'#315747','#315747');text('PROJECT Z',512,217,40,'#eeeee0');ctx.fillStyle='#e2e2d6';ctx.fillRect(392,243,240,2);text('WASTE SERVICES',512,269,23,'#eeeee0',700);
 rect(791,62,155,91,'#deb23c','#2d2d25');rect(797,68,143,27,'#252b25','#252b25');text('CAUTION',869,82,18,'#e0b438',900);text('KEEP LIDS',869,111,16,'#242b24',900);text('CLOSED',869,133,17,'#242b24',900);
 text('SERVICE  014-072',862,485,15,'#ccd0bb',700);
 if(w+r+d>0){let stageSum=(w+r+d)/3;for(let i=0;i<Math.round(1400*stageSum);i++){let x=hash(i,1,413)*W,y=hash(i,2,413)*H;if(!((x>80&&x<191&&y>62&&y<128)||(x>372&&x<652&&y>166&&y<311)||(x>791&&x<946&&y>62&&y<153)))continue;ctx.fillStyle=`rgba(51,74,56,${.24+.43*hash(i,3,413)})`;ctx.fillRect(x,y,1+hash(i,4,413)*9,1+hash(i,5,413)*2.5);}}
}
function textureCanvas(key){if(texCanvases.has(key))return texCanvases.get(key);let [kind,slot,stage]=key.split(':'),d=channels(slot,stage),c=document.createElement('canvas');c.width=d.width;c.height=d.height;let ctx=c.getContext('2d');let data=kind==='height'?d.heightMap:d[kind]??d.color;ctx.putImageData(new ImageData(data,d.width,d.height),0,0);if(kind==='color'&&slot==='frontPaint')artwork(ctx,c,slot,stage);
 if(kind==='color'&&['frontPaint','panelPaint','edgePaint','pocketPaint'].includes(slot)){
  let [wear,rust,dirt]=stage.split('_').map(x=>+x/8),W=c.width,H=c.height;
  // Long, translucent runoff trails start below the top rim. Fine scratches stay sparse.
  for(let j=0;j<Math.round(22*dirt+10*rust);j++){let x=hash(j,1,617)*W,y=H*(.03+hash(j,2,617)*.10),len=H*(.12+hash(j,3,617)*.58),width=1+hash(j,4,617)*3;
   let g=ctx.createLinearGradient(0,y,0,y+len);g.addColorStop(0,`rgba(64,53,39,${.07+dirt*.12})`);g.addColorStop(1,'rgba(64,53,39,0)');ctx.fillStyle=g;ctx.fillRect(x,y,width,len);
  }
 }if(kind==='color'){let [w,r,dirt]=stage.split('_').map(x=>+x/8);if(['frontPaint','panelPaint','edgePaint','pocketPaint','lidPlastic','lidEdge','hardware','steel'].includes(slot)){for(let i=0;i<Math.floor(70*w+12);i++){let x=hash(i,1,82)*c.width,y=hash(i,2,82)*c.height,edge=Math.min(x/c.width,1-x/c.width,y/c.height,1-y/c.height);if(edge>.18&&hash(i,3,91)>.23)continue;ctx.strokeStyle=slot.startsWith('lid')?'rgba(155,155,150,.22)':'rgba(192,187,166,.31)';ctx.lineWidth=.5+hash(i,4,83)*1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+5+hash(i,6,83)*c.width*.032,y+(hash(i,8,12)-.5)*8);ctx.stroke();}}}texCanvases.set(key,c);return c;}
function maskPixels(key){if(!key)return null;if(!sampleCache.has(key)){let c=textureCanvas(key);sampleCache.set(key,{w:c.width,h:c.height,data:c.getContext('2d').getImageData(0,0,c.width,c.height).data});}return sampleCache.get(key);}

/* Native renderer and reusable factory. A host supplies the same THREE runtime as Project Z. */
function createUrbanDumpsterLibrary({THREE:T,inventoryAdapter=null}={}){if(!T)throw Error('Pass existing THREE runtime');let geo=new Map(),mats=new Map(),textures=new Map(),live=new Map(),closed=false;
 function geom(g){if(!geo.has(g)){let a=new T.BufferGeometry();a.setAttribute('position',new T.BufferAttribute(g.position,3));a.setAttribute('normal',new T.BufferAttribute(g.normal,3));a.setAttribute('uv',new T.BufferAttribute(g.uv,2));a.setIndex(new T.BufferAttribute(g.index,1));a.computeBoundingBox();a.computeBoundingSphere();geo.set(g,a);}return geo.get(g);}
 function tex(key){if(!textures.has(key)){let t=new T.CanvasTexture(textureCanvas(key));t.colorSpace=key.startsWith('color:')?T.SRGBColorSpace:T.NoColorSpace;t.anisotropy=4;textures.set(key,t);}return textures.get(key);}
 function material(slot,condition,wear,opts={}){let stage=stageFor(condition,wear),k=[slot,stage,!!opts.clay,!!opts.wireframe,opts.quality||'high'].join(':');if(mats.has(k))return mats.get(k);let d=materialInfo(slot,condition,wear,opts.clay),p={color:opts.clay?d.color:0xffffff,metalness:d.metal,roughness:d.rough,wireframe:!!opts.wireframe,side:T.FrontSide,dithering:true};if(!opts.clay){p.map=tex(d.surface);if(opts.quality!=='low'){p.roughness=1;p.roughnessMap=tex('rough:'+slot+':'+stage);p.metalness=1;p.metalnessMap=tex('metal:'+slot+':'+stage);p.bumpMap=tex('height:'+slot+':'+stage);p.bumpScale=slot.includes('Paint')?.0011:slot==='frame'?.0012:slot==='lidPlastic'?.00045:.00035;}}let m=new T.MeshStandardMaterial(p);m.name=slot;mats.set(k,m);return m;}
 function bind(i){let root=new T.Group(),visual=new T.Group(),anchors=new T.Group(),nodes=[],raw=null,materialKey='',poseRevision=-1,released=false;root.name=i.instanceId;visual.name='visual';anchors.name='semanticAnchors';root.add(visual,anchors);for(let a of i.getSockets?.()??[]){let g=new T.Group();g.name=a.id;g.position.fromArray(a.position);anchors.add(g);}function sync(opts={}){if(released)return;let mk=[i.condition,stageFor(i.condition,i.wear),opts.clay,opts.wireframe,opts.quality].join(':');let dirtyMaterial=mk!==materialKey;if(raw!==i.raw){visual.clear();nodes=[];raw=i.raw;function add(n,p){let g=n.geometry?new T.Mesh(geom(n.geometry),material(n.material,i.condition,i.wear,opts)):new T.Group();g.name=n.name;g.castShadow=!!n.geometry;g.receiveShadow=!!n.geometry;nodes.push([n,g]);p.add(g);for(let c of n.children)add(c,g);}add(raw,visual);poseRevision=-1;dirtyMaterial=false;}if(poseRevision!==i.revision||dirtyMaterial){for(let [n,g] of nodes){g.position.fromArray(n.position);g.rotation.set(...n.rotation);g.visible=n.visible!==false;if(n.geometry&&dirtyMaterial)g.material=material(n.material,i.condition,i.wear,opts);}poseRevision=i.revision;materialKey=mk;}}function dispose(){if(released)return;released=true;root.removeFromParent();visual.clear();nodes=[];live.delete(i.instanceId);}sync();return {root,syncVisual:sync,dispose,getSocket:id=>anchors.getObjectByName(id)};}
 function create(id=ASSET,opt={}){if(closed)throw Error('Disposed library');let i=createRawInstance(id,opt);if(live.has(i.instanceId))throw Error('Duplicate instance identity');let b=bind(i);live.set(i.instanceId,i);i.root=b.root;i.group=b.root;i.getSocket=b.getSocket;i.syncVisual=b.syncVisual;let oldUpdate=i.update.bind(i),oldCmd=i.command.bind(i),oldLOD=i.setLOD.bind(i),oldRestore=i.restore.bind(i),oldDispose=i.dispose.bind(i);i.update=dt=>{oldUpdate(dt);b.syncVisual();};i.command=c=>{if(c.type==='searchContainer'){if(i.state.leftLidOpenness<.25&&i.state.rightLidOpenness<.25)return {ok:false,reason:'Open a lid before searching'};return inventoryAdapter?.requestExistingAction?.('searchContainer',{instanceId:i.instanceId,assetId:ID})??{ok:false,reason:'Host scavenging adapter required'};}let r=oldCmd(c);if(r.ok)b.syncVisual();return r;};i.setLOD=l=>{let r=oldLOD(l);if(r)b.syncVisual();return r;};i.restore=s=>{let r=oldRestore(s);if(r)b.syncVisual();return r;};i.dispose=()=>{oldDispose();b.dispose();};return i;}
 // Batch a detached list of static raw objects. Caller owns the batch and removes the
 // equivalent individual visual objects before adding this group to the host scene.
 function createStaticBatch(items,opts={quality:'low'}){let root=new T.Group(),buckets=new Map(),idMap=[];for(let i of items)visibleNodes(i.raw,(n,p,q)=>{let g=geom(n.geometry),m=material(n.material,i.condition,i.wear,opts),key=g.uuid+'|'+m.uuid;let b=buckets.get(key);if(!b)buckets.set(key,b={g,m,rows:[]});b.rows.push({p:G.add(p,i.position??[0,0,0]),q,id:i.instanceId});});let o=new T.Object3D();for(let b of buckets.values()){let mesh=new T.InstancedMesh(b.g,b.m,b.rows.length);mesh.name='static_'+b.m.name;mesh.castShadow=false;mesh.receiveShadow=true;b.rows.forEach((r,j)=>{o.position.fromArray(r.p);o.quaternion.fromArray(r.q);o.updateMatrix();mesh.setMatrixAt(j,o.matrix);});mesh.instanceMatrix.needsUpdate=true;mesh.computeBoundingSphere();root.add(mesh);idMap.push({mesh,ids:b.rows.map(r=>r.id)});}return {root,idMap,dispose(){root.removeFromParent();for(let m of root.children)m.dispose();root.clear();}};}
 return {create,bind,createStaticBatch,resources:()=>({geometries:geo.size,materials:mats.size,textures:textures.size,instances:live.size}),dispose(){if(closed)return;for(let i of [...live.values()])i.dispose();for(let g of geo.values())g.dispose();for(let m of mats.values())m.dispose();for(let t of textures.values())t.dispose();geo.clear();mats.clear();textures.clear();closed=true;}};
}
function createUrbanDumpster(opt={}){let {THREE:T,inventoryAdapter,...config}=opt;let lib=createUrbanDumpsterLibrary({THREE:T,inventoryAdapter});let i=lib.create(config.assetId??ASSET,config);let dispose=i.dispose;i.dispose=()=>{dispose();lib.dispose();};return i;}

export {CATALOG,createUrbanDumpster,createUrbanDumpsterLibrary,createRawInstance,measure,ANCHORS};

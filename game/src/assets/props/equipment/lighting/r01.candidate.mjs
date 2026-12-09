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

return {TAU,clamp,add,sub,mul,group,child,mesh,finish,loft,roundedRing,roundedBox,shell,ellipseRing,lathe,cylinder,ringCylinder,tube,beam,loopPath,roundedPath,labelPlane,wrapLabel,polygon,finalize,walk,triCount,quaternion,rotate,qmul,bounds};
})();
const MODEL=(()=>{
const {TAU,clamp,group,child,mesh,loft,roundedRing,roundedBox,shell,ellipseRing,lathe,cylinder,ringCylinder,tube,beam,loopPath,roundedPath,labelPlane,wrapLabel,finalize,walk,bounds,triCount,quaternion,rotate,add,qmul}=GEOM;
const VERSION='HVR10 R01';
const D=(key,title,dims,battery,count,range,angle,intensity,color,mechanical)=>({id:'LIGHT_'+key,title,dimensionsMm:dims,battery,count,profile:{range,fullBeamAngle:angle,intensity,color},mechanical});
const CATALOG=Object.freeze(Object.fromEntries([
D('HandheldFlashlight','Handheld flashlight',[34,34,154],'AA',1,28,20,110,0xfff0dc,'tailcap'),
D('HeavyDutyFlashlight','Heavy-duty flashlight',[64,64,223],'D',2,52,15,420,0xf4f6ff,'tailcap'),
D('PocketTorch','Compact pocket torch',[18,18,102],'AAA',1,12,34,38,0xfff6e5,'tailcap'),
D('Headlamp','Headlamp',[62,40,null],'AA',3,19,48,100,0xfff4e2,'tilt'),
D('RechargeableWorkLight','Rechargeable work light',[92,138,35],'Pack',1,7,108,220,0xf3f6ff,'stand'),
D('CampingLantern','Camping lantern',[100,168,100],'AA',3,5,360,25,0xffdfaa,'handle'),
D('EmergencyLantern','Emergency lantern',[140,230,140],'D',2,8,360,55,0xfff0d6,'handle'),
D('InspectionLight','Battery-powered inspection light',[40,312,null],'AA',2,5,100,120,0xf4f7ff,'hook')
].map(x=>[x.id,x])));
const CELL={AAA:{r:5.15,h:44.5},AA:{r:7.25,h:50.5},D:{r:17,h:61.5},Pack:{w:37,h:72,d:10}};
const MATERIALS={
 anodized:[0x343b3b,.78,.36,'machined'],rubber:[0x171c1e,0,.83,'knurl'],plastic:[0x292e32,0,.52,'grain'],steel:[0x9da8ad,1,.29,'machined'],reflector:[0xe0e7ea,1,.13],black:[0x0d1214,0,.66],seal:[0x131719,0,.88],gold:[0xcaa14a,.68,.35],cellBlack:[0x252e32,.12,.49],cellBlue:[0x356789,.15,.42],yellow:[0xe8b32b,0,.44,'grain'],olive:[0x686e46,.18,.57,'grain'],strap:[0x2c3030,0,.90,'fabric'],strapStripe:[0x9c862e,0,.82,'fabric'],glass:[0xdceff5,0,.075,null,.13],coated:[0xc3e0ec,0,.09,null,.22],frosted:[0xe4e6df,0,.43,'grain'],panelGlass:[0xe2e8e5,0,.17,null,.19],led:[0xe8c65e,0,.32],ledBase:[0xe7e6da,.02,.58],pcb:[0x344c42,.08,.68],white:[0xe4e5dd,0,.55],label:[0xcad2d0,0,.7],port:[0x080c0e,0,.7],magnet:[0x535b5c,.85,.42]};
const R=Math.PI/2, seg=l=>[32,16,8][l], corners=l=>[3,2,1][l], sides=l=>[8,6,4][l];
const g=(p,n,pos=[0,0,0],rot=[0,0,0])=>child(p,group(n,pos,rot));
const m=(p,n,mat,geo,pos=[0,0,0],rot=[0,0,0])=>mesh(p,n,mat,geo,pos,rot);
const box=(p,n,mat,w,h,d,pos,l=0,r=1)=>m(p,n,mat,roundedBox(w,h,d,r,corners(l)),pos);
const cyl=(p,n,mat,r,h,pos,l,rot=[0,0,0],rt=r)=>m(p,n,mat,cylinder(r,h,seg(l),rt),pos,rot);
const ring=(p,n,mat,r,inner,h,pos,l,rot=[0,0,0])=>m(p,n,mat,ringCylinder(r,inner,h,seg(l)),pos,rot);
const path=(p,n,mat,pts,r,l,flatten=1,closed=false)=>m(p,n,mat,tube(pts,r,sides(l),flatten,closed));
const pivot=(p,n,pos,rot=[0,0,0])=>g(p,n,pos,rot);
const socket=(p,n,pos,rot=[0,0,0])=>{let o=g(p,'SOCKET_'+n,pos,rot);o.socket=true;return o;};
const emit=(p,pos,point=false)=>{let e=socket(p,'EMITTER',pos);e.emitter=true;e.point=point;return e;};
const tagged=(obj,key)=>{obj.role=key;return obj;};
const axisZ=(p,n,pos)=>g(p,n,pos,[R,0,0]);
const roundPanel=(p,n,mat,w,h,depth,z,y,l,r=3)=>m(p,n,mat,roundedBox(w,depth,h,r,corners(l)),[0,y,z],[R,0,0]);
function rrFrame(w,h,depth,wall,l,r=4){let n=corners(l);return loft([roundedRing(w,h,r,0,n),roundedRing(w,h,r,depth,n),roundedRing(w-wall*2,h-wall*2,Math.max(.3,r-wall),depth,n),roundedRing(w-wall*2,h-wall*2,Math.max(.3,r-wall),0,n),roundedRing(w,h,r,0,n)],{capStart:false,capEnd:false});}
function framePanel(p,n,mat,w,h,d,wall,z,y,l,r=4){return m(p,n,mat,rrFrame(w,h,d,wall,l,r),[0,y,z],[R,0,0]);}
function panelShell(p,n,mat,w,h,d,z,y,l,reverse=false,wall=2,r=4){return m(p,n,mat,shell(w,d,h,{wall,r,s:corners(l)}),[0,y,z],[reverse?-R:R,0,0]);}
function fastener(p,n,pos,l,rot=[0,0,0],r=1.2){if(l===2)return;cyl(p,n,'steel',r,.55,pos,l,rot);if(l===0){const q=g(p,n+'_slot',pos,rot);box(q,'slot','black',r*1.15,.12,.36,[0,.53,0],l,.05);}}
function battery(p,n,kind,l,pos=[0,0,0],rot=[0,0,0]){const q=g(p,n,pos,rot),b=CELL[kind];q.battery=true;if(kind==='Pack'){box(q,'rechargeable_pack','cellBlue',b.w,b.h,b.d,[0,0,0],l,1.5);box(q,'pack_connector','black',10,3,5,[0,b.h,0],l,.7);return q;}
 const {r,h}=b;const cap=Math.min(2,h*.035);cyl(q,'cell_jacket','gold',r,h-cap*2,[0,cap,0],l);cyl(q,'negative_terminal','steel',r*.97,cap,[0,0,0],l);cyl(q,'insulator','cellBlack',r*.996,cap*.6,[0,h-cap,0],l);cyl(q,'positive_terminal','steel',r*.45,cap*1.4,[0,h-cap*.4,0],l);if(l<2){let band=ring(q,'polarity_band','cellBlack',r+.04,r-.08,h*.18,[0,h*.62,0],l);let lab=m(q,'cell_marking','label:'+kind,wrapLabel(r+.05,h*.15,1.25,seg(l),.12),[0,h*.635,0]);}return q;}
function contact(p,n,r,l,pos,rot=[0,0,0]){const q=g(p,n,pos,rot);cyl(q,'contact_plate','gold',r,0.65,[0,0,0],l);if(l!==2){const pts=[];for(let i=0;i<=24;i++){let t=i/24;pts.push([r*.64*Math.cos(t*TAU*2),.6+t*2.4,r*.64*Math.sin(t*TAU*2)]);}path(q,'spring_contact','steel',pts,.28,l);}return q;}
function optical(p,n,r,depth,l,{lens='glass',emitLight=true,head=true}={}){const q=g(p,n),s=seg(l);const inner=r*.82,th=Math.min(.75,r*.10); // axial Y; open end at depth
 // Reflector has real curved inner and outer walls, no disk covering its aperture.
 m(q,'reflector_cup','reflector',lathe([[r*.18,1],[r*.30,depth*.20],[r*.52,depth*.43],[r*.76,depth*.72],[inner,depth-.9],[inner-th,depth-.9],[r*.70,depth*.72],[r*.45,depth*.43],[r*.22,depth*.20],[r*.12,1],[r*.18,1]],s,{capStart:false,capEnd:false}));
 cyl(q,'led_mount','pcb',r*.28,.65,[0,.10,0],l);box(q,'led_ceramic','ledBase',r*.35,.55,r*.35,[0,.79,0],l,.13);tagged(box(q,'led_die','led',r*.19,.40,r*.19,[0,1.37,0],l,.10),'emissive');
 ring(q,'rubber_seal','seal',r*.91,inner-.3,0.65,[0,depth-.83,0],l);
 // Single thin transparent cover, separated from reflector and bezel faces.
 const lensNode=cyl(q,'optical_lens',lens,inner-.38,.45,[0,depth-.10,0],l);lensNode.lens=true;
 if(head)ring(q,'protective_bezel','anodized',r,inner+.15,depth*.21,[0,depth-depth*.21+.6,0],l);
 return q;
}
function tailcap(p,r,inner,len,l,switchType=true){const q=g(p,'tailcap_pivot');const s=seg(l);m(q,'tailcap_shell','anodized',lathe([[r*.86,0],[r*.98,.7],[r,1.7],[r,len-.7],[r*.96,len],[inner,len],[inner,2.0],[r*.25,2.0],[r*.25,0],[r*.86,0]],s,{capStart:false,capEnd:false}));
 if(switchType){cyl(q,'tail_switch','rubber',r*.50,1.8,[0,.12,0],l);ring(q,'switch_guard','rubber',r*.73,r*.53,1.15,[0,.2,0],l);}contact(q,'tail_contact',Math.min(inner*.65,4.5),l,[0,2.1,0]);return q;}
function flashlight(id,l){const d=CATALOG[id],L=d.dimensionsMm[2],Rhead=d.dimensionsMm[0]/2,Rbody=d.battery==='D'?22:d.battery==='AAA'?8:14,heavy=d.battery==='D',pocket=d.battery==='AAA',s=seg(l),root=group(id),a=axisZ(root,'axial_body',[0,Rhead,-L/2]),tail=heavy?15:pocket?10:12,headLen=heavy?53:pocket?23:36,headStart=L-headLen,inner=CELL[d.battery].r+(heavy?1.2:.8),gripStart=tail+4,gripEnd=headStart-7;
 const profile=[[Rbody*.93,tail],[Rbody,tail+2],[Rbody,gripStart],[Rbody*.95,gripStart+1.2]];let grooves=[5,2,0][l];for(let i=0;i<grooves;i++){let z=gripStart+4+(gripEnd-gripStart-7)*(i+.35)/grooves;profile.push([Rbody*.95,z-1.1],[Rbody,z],[Rbody,z+1],[Rbody*.95,z+2]);}profile.push([Rbody*.95,gripEnd],[Rbody,gripEnd+2],[Rbody,headStart+1],[Rhead*.80,headStart+headLen*.23],[Rhead*.94,headStart+headLen*.38],[Rhead,headStart+headLen*.45],[Rhead,L-4],[Rhead*.96,L-3.94],[Rhead*.88,L-3.94],[Rhead*.84,headStart+headLen*.40],[inner,headStart+2],[inner,tail],[Rbody*.93,tail]);
 m(a,'hollow_body','anodized',lathe(profile,s,{capStart:false,capEnd:false}));
 // Separate grip sleeve lies in the machined relief; no coincident overlay with housing.
 if(heavy)for(let j=0;j<[5,3,1][l];j++){let z=tail+7+j*(gripEnd-tail-10)/[5,3,1][l];ring(a,'grip_band_'+j,'rubber',Rbody+.40,Rbody-.70,2.1,[0,z,0],l);}
 if(!heavy){const gripLen=Math.min(gripEnd-gripStart-3,pocket?26:43);ring(a,'textured_grip_sleeve','rubber',Rbody*.952,Rbody*.90,gripLen,[0,gripStart+2,0],l);}
 const opt=optical(a,'optical_head',Rhead-.02,headLen*.53,l,{head:false});opt.position=[0,L-4-headLen*.53,0];
 ring(a,'bezel','anodized',Rhead,Rhead*.85,3.75,[0,L-3.75,0],l);ring(a,'machined_rim','steel',Rhead*.856,Rhead*.833,.6,[0,L-.65,0],l);
 const cap=tailcap(a,Rbody*.98,inner,tail-.32,l,!heavy);cap.position=[0,0,0];cap.pose='tailcap';cap.offset=tail+CELL[d.battery].h*d.count*.30+8;
 const bay=g(a,'battery_bay',[0,tail+3,0]);bay.pose='battery';const total=CELL[d.battery].h*d.count;for(let i=0;i<d.count;i++){battery(bay,'cell_'+i,d.battery,l,[0,total*i/d.count+i*.1,0]);socket(bay,'BATTERY_'+i,[0,CELL[d.battery].h*i,0]);}contact(a,'front_contact',Math.min(inner*.8,5),l,[0,tail+total+4,0],[Math.PI,0,0]);
 if(heavy){const sw=g(a,'switch_mount',[0,headStart-9,-Rbody+.4],[-R,0,0]);ring(sw,'switch_collar','steel',6.2,5,1.6,[0,0,0],l);tagged(cyl(sw,'side_power_switch','rubber',4.9,1.9,[0,.35,0],l),'switch');}
 // Lanyard lug sits inside the rear envelope; pocket clip arches around the tube.
 const lug=g(cap,'lanyard_mount',[Rbody-2.1,4,0],[0,0,-R]);ring(lug,'lanyard_eye','steel',2.1,1.05,1.2,[0,0,0],l);
 if(pocket){const clip=g(a,'pocket_clip');clip.pose='clip';path(clip,'spring_steel_clip','steel',[[0,tail+3,-Rbody+.6],[0,tail+6,-Rbody-2.0],[0,tail+12,-Rbody-2.4],[0,headStart-12,-Rbody-1.7],[0,headStart-8,-Rbody+.2],[0,headStart-5,-Rbody-1.2]],1.1,l,.48);ring(a,'clip_band','steel',Rbody+.34,Rbody-.3,2.4,[0,tail+3,0],l);}
 socket(root,'GRIP',[0,Rhead,-L*.13]);socket(root,'PICKUP',[0,Rhead,0]);socket(root,'LANYARD',[Rbody-1.4,Rhead,-L/2+4]);if(heavy)socket(root,'SECONDARY_GRIP',[0,Rhead,L*.18]);emit(root,[0,Rhead,L/2+.5]);return root;
}
function strapGeometry(circ,l){const rx=circ/(TAU)*.94,rz=circ/(TAU)*1.06,n=[64,32,16][l],h=23;const er=(a,b,y)=>ellipseRing(a,b,y,n);return loft([er(rx,rz,0),er(rx,rz,h),er(rx-1.5,rz-1.5,h),er(rx-1.5,rz-1.5,0),er(rx,rz,0)],{capStart:false,capEnd:false});}
function headlamp(l){const root=group('LIGHT_Headlamp'),n=seg(l),circ=600,rx=circ/TAU*.94,rz=circ/TAU*1.06;
 let strap=m(root,'elastic_headband','strap',strapGeometry(circ,l),[0,8,0]);strap.pose='strap';
 // narrow contrasting woven stripe, within outer strap envelope but separated from its surface.
 const strapSeg=[64,32,16][l];const stripe=loft([ellipseRing(rx+.12,rz+.12,0,strapSeg),ellipseRing(rx+.12,rz+.12,2.5,strapSeg)],{capStart:false,capEnd:false});let stripeNode=m(root,'woven_yellow_stripe','strapStripe',stripe,[0,25.6,0]);stripeNode.pose='strap';
 const mount=g(root,'front_mount',[0,20,rz-2]);mount.pose='frontMount';box(mount,'forehead_pad','rubber',58,31,5,[0,-15.5,-5],l,2.4);box(mount,'tilt_mount_back','plastic',60,36,7,[0,-18,0],l,2);
 const tilt=pivot(mount,'tilt_hinge',[0,-2,8]);tilt.pose='tilt';panelShell(tilt,'front_housing','plastic',62,40,18,-3,0,l,false,2,5);framePanel(tilt,'front_protective_frame','rubber',61.8,39.8,3,4.5,14.7,0,l,5);roundPanel(tilt,'optical_carrier','anodized',48,29,1.4,14.1,0,l,2.5);
 const op=g(tilt,'optical_module',[0,0,16.0],[-R,0,0]); // corrected below: +Y to +Z
 op.rotation=[R,0,0];optical(op,'reflector',12.9,7.1,l,{head:true});
 box(tilt,'top_button','yellow',14,2.0,9,[0,19.6,4],l,0.9);for(let x of [-30,30])cyl(mount,'hinge_pin_'+x,'steel',3,1.6,[x,-2,8],l,[0,0,-R]);emit(tilt,[0,0,24.5]);socket(mount,'HEAD_MOUNT',[0,0,-5]);socket(tilt,'TILT',[0,0,0]);
 const rear=g(root,'rear_battery_housing',[0,25,-rz+2]);rear.pose='rearMount';panelShell(rear,'rear_pack_shell','plastic',58,56,21,-2,0,l,true,1.7,4);const bay=g(rear,'rear_cells',[0,-25,-13]);bay.pose='battery';for(let i=0;i<3;i++){battery(bay,'AA_'+i,'AA',l,[(i-1)*16,0,0]);socket(bay,'BATTERY_'+i,[(i-1)*16,0,0]);}const door=g(rear,'battery_door',[0,27,-23.2]);door.pose='door';roundPanel(door,'rear_cover','rubber',57.7,55.4,2.1,-2.0,-27,l,3.2);socket(rear,'REAR_BATTERY',[0,0,-10]);
 const buckle=g(root,'adjuster',[rx,8,-18]);buckle.pose='buckle';box(buckle,'buckle_body','plastic',4,24,23,[0,0,0],l,1.5);box(buckle,'adjustment_bar','yellow',4.3,24,3,[0,0,0],l,1);socket(root,'PICKUP',[0,20,0]);root.children.forEach(o=>o.position[1]+=3);return root;}
function ledPanel(p,w,h,z,y,l,cols,rows){const q=g(p,'led_panel',[0,y,z]);roundPanel(q,'reflective_back','reflector',w,h,.8,0,0,l,1.8);roundPanel(q,'led_board','ledBase',w-2,h-2,.4,1.0,0,l,1);
 if(l===2){tagged(roundPanel(q,'led_array_low','led',w-5,h-5,.35,1.65,0,l,1),'emissive');}
 else {const cw=(w-6)/cols,ch=(h-6)/rows;for(let iy=0;iy<rows;iy++)for(let ix=0;ix<cols;ix++){const led=m(q,'die_'+ix+'_'+iy,'led',roundedBox(cw*.52,.42,ch*.50,.12,1),[0,((iy+.5)/rows-.5)*(h-6),1.65],[R,0,0]);led.position[0]=((ix+.5)/cols-.5)*(w-6);tagged(led,'emissive');}}
 const cover=roundPanel(q,'panel_cover','panelGlass',w-.55,h-.55,.72,2.35,0,l,1.9);cover.lens=true;return q;}
function worklight(l){const root=group('LIGHT_RechargeableWorkLight'),body=g(root,'supported_housing');body.pose='support';
 panelShell(body,'rear_open_housing','plastic',88,134,23.4,8.9,69,l,true,2.1,5);framePanel(body,'rubber_perimeter','rubber',92,138,6,5,-1.5,69,l,6);framePanel(body,'front_bezel','plastic',90,136,7,8,7.7,69,l,5.8);
 ledPanel(body,72,111,10,69,l,5,l===0?10:5);for(let y of [7.5,130.5])roundPanel(body,'yellow_bumper_'+y,'yellow',44,6,2,12.2,y,l,1.5);
 const bay=g(body,'pack_bay',[0,27,-5]);bay.pose='battery';battery(bay,'internal_pack','Pack',l);socket(bay,'BATTERY_0',[0,35,0]);const door=g(body,'battery_door',[0,135,-15.6]);door.pose='door';roundPanel(door,'rear_cover','plastic',86,130,2.0,-1.0,-66,l,4.5);
 for(let i=0;i<[6,4,2][l];i++)box(door,'rear_rib_'+i,'rubber',55,2.5,1.0,[0,-40-i*9,-1.85],l,.4); // open door towards negative Z
 const stand=g(body,'stand_hinge',[0,110,-17.4]);stand.pose='stand';path(stand,'folding_u_stand','steel',[[-35,0,0],[-35,-98,0],[-30,-108,0],[30,-108,0],[35,-98,0],[35,0,0]],1.65,l);for(let x of [-35,35])cyl(body,'kickstand_axle_'+x,'steel',2.6,2,[x,110,-17.4],l,[0,0,-R]);
 const port=g(body,'usb_c_port',[0,9,-15.9]);framePanel(port,'port_rim','steel',11,5,1.1,1.15,-1.0,0,l,1.8);roundPanel(port,'port_recess','port',8.5,2.7,.5,-1.65,0,l,1);roundPanel(port,'connector_tongue','plastic',6.1,.55,.38,-2.0,0,l,.18);const flap=g(port,'port_flap',[0,3,-1.4]);flap.pose='flap';roundPanel(flap,'rubber_port_cover','rubber',14,7,1.4,-1,-3,l,1.2);
 const button=g(body,'power_button',[0,132,-3]);box(button,'mode_switch','yellow',12,3.3,8,[0,2,0],l,1.4);emit(body,[0,69,16.8]);socket(body,'GRIP',[0,69,0]);socket(body,'HANG',[0,135,-5]);socket(body,'STAND',[0,110,-17.4]);socket(port,'CHARGING',[0,0,-2]);return root;}
function lantern(id,l){const d=CATALOG[id],big=d.battery==='D',r=d.dimensionsMm[0]/2,H=d.dimensionsMm[1],s=seg(l),base=big?57:45,top=big?61:54,globeLow=base+2,globeHigh=H-top,globeR=r*(big?.79:.80),color=big?'yellow':'olive',root=group(id),a=root;
 // Hollow base with a removable underside; batteries are accessible from below.
 const wall=3.0;m(a,'base_housing',color,lathe([[r*.83,4],[r*.96,4],[r,9],[r,base-6],[r*.96,base],[r*.90,base],[r*.90-wall,base-3],[r-wall,base-9],[r-wall,8],[r*.83,4]],s,{capStart:false,capEnd:false}));ring(a,'rubber_bottom_bumper','rubber',r*.98,r*.84,4,[0,0,0],l);if(big){ring(a,'lower_impact_belt','rubber',r*.99,r*.92,8,[0,4.1,0],l);for(let k=0;k<4;k++){let an=k*Math.PI/2+.78,rad=r*.955;let b=box(a,'reinforced_corner_'+k,'rubber',15,18,6.0,[rad*Math.cos(an),8,rad*Math.sin(an)],l,2);b.rotation[1]=Math.PI/2-an;}}else{ring(a,'base_collar','olive',r*.98,r*.93,3,[0,base-7,0],l);}
 cyl(a,'battery_bay_ceiling','plastic',r*.87,2,[0,base-3,0],l);const bay=g(a,'battery_bay');bay.pose='battery';if(big){for(let i of [-1,1]){battery(bay,'D_'+i,'D',l,[i*18.8,24,-30.75],[R,0,0]);socket(bay,'BATTERY_'+i,[i*18.8,24,-30.75]);}}
 else {for(let i=-1;i<=1;i++){battery(bay,'AA_'+i,'AA',l,[i*18,21,-25.25],[R,0,0]);socket(bay,'BATTERY_'+i,[i*18,21,-25.25]);}}
 const door=g(a,'battery_door',[0,0,0]);door.pose='bottomDoor';cyl(door,'removable_base_cover','plastic',r*.83,3.75,[0,0,0],l);ring(door,'base_cover_trim',color,r*.845,r*.83,1.5,[0,1,0],l);
 ring(a,'globe_lower_seat','black',globeR+2,globeR-1.7,2,[0,base,0],l);const globe=tagged(m(a,'frosted_diffuser','frosted',lathe([[globeR-.6,globeLow],[globeR,globeLow+1],[globeR,globeHigh-1],[globeR-.6,globeHigh],[globeR-1.7,globeHigh],[globeR-1.7,globeLow],[globeR-.6,globeLow]],s,{capStart:false,capEnd:false})),'diffuser');globe.lens=true;
 cyl(a,'inner_led_core','ledBase',globeR*.29,globeHigh-globeLow-3,[0,globeLow+1.5,0],l);tagged(cyl(a,'internal_emitter','led',globeR*.31,globeHigh-globeLow-5,[0,globeLow+2.5,0],l),'emissive');
 const capTop=H-(big?36:29);m(a,'upper_housing',color,lathe([[globeR+2,globeHigh],[r*.92,globeHigh+3],[r*.96,globeHigh+6],[r*.96,capTop-4],[r*.83,capTop],[0.01,capTop]],s));ring(a,'upper_rubber_rim','rubber',r*.96,r*.90,3,[0,globeHigh+4,0],l);
 for(let i=0;i<(big?4:3);i++){let ang=i*TAU/(big?4:3)+.45,x=(globeR+2.1)*Math.cos(ang),z=(globeR+2.1)*Math.sin(ang);box(a,'globe_guard_'+i,big?'rubber':'olive',big?7:4,globeHigh-globeLow+6,big?6:4,[x,globeLow-3,z],l,1.2).rotation=[0,-ang,0];}
 const hingeY=capTop-2,hingeR=r*.76,handle=g(a,'carry_handle',[0,hingeY,0]);handle.pose='handle';const raise=big?34.5:28.5;path(handle,'folding_handle','steel',[[-hingeR,0,0],[-hingeR,raise*.58,0],[-hingeR*.76,raise,0],[hingeR*.76,raise,0],[hingeR,raise*.58,0],[hingeR,0,0]],big?3:2.2,l);path(handle,'comfort_grip','rubber',[[-hingeR*.42,raise,0],[hingeR*.42,raise,0]],big?3.8:2.7,l);for(let x of [-hingeR,hingeR])cyl(a,'handle_hinge_'+x,'steel',big?5:3.6,3,[x,hingeY,0],l,[0,0,-R]);
 const sw=g(a,'mode_button',[0,base*.48,r-.6], [R,0,0]);ring(sw,'button_bezel','black',big?7.2:5.7,big?5.8:4.6,1.3,[0,0,0],l);tagged(cyl(sw,'power_button','rubber',big?5.5:4.35,1.8,[0,.55,0],l),'switch');
 // Point source near globe center; nonshadowing diffuser/core avoids self-occlusion.
 emit(a,[0,(globeLow+globeHigh)/2,0],true);socket(handle,'CARRY',[0,raise,0]);socket(a,'BASE',[0,0,0]);socket(a,'PICKUP',[0,H*.5,0]);return root;}
function inspection(l){const root=group('LIGHT_InspectionLight'),body=g(root,'wand_body');
 panelShell(body,'handle_shell','plastic',40,119,24,12,59.5,l,true,2.2,5);framePanel(body,'handle_bumper','rubber',39.8,118.8,7,4,3,59.5,l,4.5);roundPanel(body,'front_handle','rubber',34,106,2.7,9,59,l,3.2);for(let i=0;i<[8,4,2][l];i++)roundPanel(body,'grip_rib_'+i,'plastic',28,2,1.2,11.85,13+i*8,l,.5);
 const bay=g(body,'battery_bay',[0,7,-4.5]);bay.pose='battery';for(let i=0;i<2;i++)battery(bay,'cell_'+i,'AA',l,[0,i*CELL.AA.h+.1,0]);const door=g(body,'battery_door',[0,118,-12.15]);door.pose='door';roundPanel(door,'rear_battery_cover','plastic',38.6,116,1.8,-1.8,-58,l,4);
 roundPanel(body,'yellow_neck','yellow',35,17,22,-10,119,l,2.6);roundPanel(body,'wand_back','plastic',28,166,18,-9,207,l,3);framePanel(body,'strip_bezel','rubber',28,166,4,3.8,8.8,207,l,3);ledPanel(body,19,152,9.1,207,l,1,l===0?15:7);
 const button=g(body,'power_switch',[0,114,12]);roundPanel(button,'yellow_button_frame','yellow',18,12,1.8,0,0,l,2.2);roundPanel(button,'mode_button','rubber',11,7,1.2,1.9,0,l,1.4);
 const hook=g(body,'hook_pivot',[0,289,0]);hook.pose='hook';const pts=[[0,0,0],[0,7,0],[0,13,0],[-2,18,0],[-7,20.5,0],[-12,18,0],[-14,13,0],[-14,10,0]];path(hook,'rotating_hanging_hook','steel',pts,1.6,l);cyl(body,'hook_swivel','steel',4,4,[0,287,0],l);cyl(body,'magnetic_base','magnet',13,2.5,[0,0,0],l);socket(body,'MAGNET',[0,0,0],[Math.PI,0,0]);socket(hook,'HANG',[-7,20,0]);socket(body,'GRIP',[0,60,0]);emit(body,[0,207,14.5]);return root;}
const extra={
 OpticalExploded:(p,l)=>{const q=optical(p,'optical_exploded',17,20,l,{head:true});let offsets={reflector_cup:22,led_mount:0,led_ceramic:5,led_die:5,rubber_seal:41,optical_lens:47,protective_bezel:53};q.children.forEach(n=>n.position[1]+=offsets[n.name]??0);},
 FlashlightBody:(p,l)=>m(p,'hollow_body','anodized',ringCylinder(14,9,100,seg(l))),
 ProtectiveBezel:(p,l)=>ring(p,'bezel','anodized',17,14,5,[0,0,0],l),
 ReflectorCup:(p,l)=>optical(p,'reflector_assembly',17,20,l,{head:false}),
 ClearLens:(p,l)=>cyl(p,'clear_lens','glass',15,.8,[0,0,0],l),CoatedLens:(p,l)=>cyl(p,'coated_lens','coated',15,.8,[0,0,0],l),FrostedDiffuser:(p,l)=>ring(p,'diffuser','frosted',40,38.5,85,[0,0,0],l),
 LEDEmitter:(p,l)=>{box(p,'ceramic','ledBase',10,1.1,10,[0,0,0],l,.35);tagged(box(p,'die','led',4,1,4,[0,1.2,0],l,.2),'emissive');},LEDMountingPlate:(p,l)=>cyl(p,'pcb','pcb',9,1.3,[0,0,0],l),SealingRing:(p,l)=>ring(p,'seal','seal',14,12.7,1.4,[0,0,0],l),BatteryTailcap:(p,l)=>tailcap(p,14,9,12,l),SpringContact:(p,l)=>contact(p,'spring',5,l,[0,0,0]),BatteryDoor:(p,l)=>roundPanel(p,'door','plastic',45,56,2.5,0,28,l,3),TailSwitch:(p,l)=>cyl(p,'rubber_button','rubber',8,3,[0,0,0],l),SideSwitch:(p,l)=>{ring(p,'collar','steel',6,4.8,1.4,[0,0,0],l);cyl(p,'button','rubber',4.6,2,[0,.3,0],l);},ModeButton:(p,l)=>box(p,'button','yellow',14,2.5,10,[0,0,0],l,1),PocketClip:(p,l)=>path(p,'clip','steel',[[0,0,0],[0,5,3],[0,40,3],[0,46,0],[0,50,1.5]],1.1,l,.5),LanyardLoop:(p,l)=>ring(p,'eye','steel',4,2.5,2,[0,0,0],l),HeadlampStrap:(p,l)=>m(p,'band','strap',strapGeometry(600,l)),StrapBuckle:(p,l)=>m(p,'buckle','plastic',rrFrame(28,25,4,4,l,4)),HeadlampTiltMount:(p,l)=>{box(p,'back','plastic',60,35,6,[0,0,0],l,2);for(let x of [-29,29])cyl(p,'hinge_'+x,'steel',3,3,[x,18,4],l,[0,0,-R]);},RearBatteryHousing:(p,l)=>panelShell(p,'rear','plastic',58,56,21,0,28,l),RechargeablePack:(p,l)=>battery(p,'pack','Pack',l),PortCover:(p,l)=>box(p,'flap','rubber',15,3,8,[0,0,0],l,1),USBCPort:(p,l)=>{framePanel(p,'port','steel',12,5,4,1.2,0,3,l,2);roundPanel(p,'tongue','plastic',7,1,.8,2,3,l,.3);},FoldingStand:(p,l)=>path(p,'stand','steel',[[-35,100,0],[-35,5,0],[-30,0,0],[30,0,0],[35,5,0],[35,100,0]],1.7,l),LanternHandle:(p,l)=>path(p,'handle','steel',[[-38,0,0],[-38,22,0],[-26,29,0],[26,29,0],[38,22,0],[38,0,0]],2.5,l),LanternGlobe:(p,l)=>ring(p,'globe','frosted',40,38.5,90,[0,0,0],l),InspectionHook:(p,l)=>path(p,'hook','steel',[[0,0,0],[0,15,0],[-5,21,0],[-13,17,0],[-14,11,0]],1.7,l),MagneticPad:(p,l)=>cyl(p,'magnet','magnet',14,3,[0,0,0],l),AAA:(p,l)=>battery(p,'AAA','AAA',l),AA:(p,l)=>battery(p,'AA','AA',l),DCell:(p,l)=>battery(p,'D','D',l)
};
const COMPONENTS=Object.freeze(Object.keys(extra).map(k=>'PART_'+k));
function buildModel(id,lod=0){if(![0,1,2].includes(lod))throw Error('Invalid LOD');let raw;if(id.startsWith('PART_')){raw=group(id);const f=extra[id.slice(5)];if(!f)throw Error('Unknown part');f(raw,lod);}else if(/Flashlight|PocketTorch/.test(id))raw=flashlight(id,lod);else if(id==='LIGHT_Headlamp')raw=headlamp(lod);else if(id==='LIGHT_RechargeableWorkLight')raw=worklight(lod);else if(/Lantern/.test(id))raw=lantern(id,lod);else if(id==='LIGHT_InspectionLight')raw=inspection(lod);else throw Error('Unknown asset '+id);const out=finalize(raw);let batteryIndex=0;walk(out,n=>{if(n.battery)n.batteryIndex=batteryIndex++; n.basePosition=[...n.position];n.baseRotation=[...n.rotation];if(n.offset)n.offset*=.001;});return out;}
function cloneTree(n){return {...n,position:[...n.position],rotation:[...n.rotation],basePosition:[...n.basePosition],baseRotation:[...n.baseRotation],children:n.children.map(cloneTree)};}
const BASE_STATE=()=>({mode:'off',charge:100,installed:true,door:0,tilt:0,stand:0,handle:1,hook:0,flap:0,strap:600,clip:true,condition:'clean',lod:0,charging:false});
function applyPose(model,state,display=state){const id=model.name;walk(model,n=>{n.position=[...n.basePosition];n.rotation=[...n.baseRotation];n.scale=[1,1,1];n.visible=true;const v=display;switch(n.pose){case 'tailcap':n.position[1]-=v.door*n.offset;n.rotation[1]+=v.door*TAU*1.25;break;case 'battery':n.visible=true;if(/Flashlight|PocketTorch/.test(id))n.position[1]-=v.door*.020;break;case 'door':n.rotation[0]+=v.door*(id==='LIGHT_Headlamp'?1.85:2.0);break;case 'bottomDoor':n.position[1]-=.052*v.door;n.rotation[1]+=v.door*TAU*.8;break;case 'tilt':n.rotation[0]+=v.tilt*Math.PI/180;break;case 'stand':n.rotation[0]+=v.stand*Math.PI/180;break;case 'handle':n.rotation[0]=(1-v.handle)*R;break;case 'hook':n.rotation[1]=v.hook*Math.PI/180;break;case 'flap':n.rotation[0]=v.flap*R*1.2;break;case 'strap':n.scale=[v.strap/600,1,v.strap/600];break;case 'frontMount':case 'rearMount':n.position[2]*=v.strap/600;break;case 'buckle':n.position[0]*=v.strap/600;break;case 'clip':n.visible=state.clip;break;case 'support':{const a=v.stand*Math.PI/180,dy=.110-.108*Math.cos(a),dz=-.0174-.108*Math.sin(a)+.0156;const theta=v.stand>0?Math.max(0,Math.atan2(dy,Math.max(.001,-dz))-Math.asin(Math.min(.95,.00165/Math.hypot(dy,dz)))):0;n.rotation[0]=-theta;n.position[1]=.0156*Math.sin(theta);break;}}if(n.battery&&state.cells?.length)n.visible=state.cells[n.batteryIndex]?.installed??false;});if(id==='LIGHT_RechargeableWorkLight'&&display.stand>0){const body=model.children.find(n=>n.pose==='support'),bottom=bounds(model).min[1];if(body&&Number.isFinite(bottom))body.position[1]-=bottom;}return model;}

return {VERSION,CATALOG,CELL,MATERIALS,COMPONENTS,buildModel,cloneTree,BASE_STATE,applyPose,bounds,triCount,walk};
})();
const STATE=(()=>{
const {CATALOG,COMPONENTS,CELL,BASE_STATE}=MODEL;
const copy=x=>JSON.parse(JSON.stringify(x)),bad=reason=>({ok:false,reason}),clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),finite=(x,a,b)=>Number.isFinite(x)&&x>=a&&x<=b;
const SUPPORTED_MODES=['off','low','high'];
function newState(id,instanceId,opts={}){if(!CATALOG[id]&&!COMPONENTS.includes(id))throw Error('Unknown asset: '+id);if(typeof instanceId!=='string'||!instanceId)throw Error('Missing instance ID');const d=CATALOG[id];const s={...BASE_STATE(),assetId:id,instanceId,version:1,seed:opts.seed??42,condition:opts.condition??'clean',lod:opts.lod??0,mode:'off',cells:Array.from({length:d?.count??0},(_,i)=>({id:instanceId+':cell:'+i,type:d.battery,charge:100,installed:true})),intensity:1,beamAngle:d?.profile.fullBeamAngle??0,range:d?.profile.range??0,color:d?.profile.color??0xffffff};if(!validState(s,s))throw Error('Invalid initial state');return s;}
function powerCharge(s){return s.cells.length&&s.cells.every(c=>c.installed)?Math.min(...s.cells.map(c=>c.charge)):0;}
function powerActive(s){return s.mode!=='off'&&s.door===0&&powerCharge(s)>0;}
function refresh(s){s.installed=s.cells.length===0||s.cells.every(c=>c.installed);s.charge=powerCharge(s);if(!s.installed||s.charge===0||s.door>0)s.mode='off';if(!s.installed||s.door>0||s.charge===100)s.charging=false;return s;}
function validState(s,reference){const d=CATALOG[reference.assetId];return !!s&&s.version===1&&s.assetId===reference.assetId&&s.instanceId===reference.instanceId&&Number.isInteger(s.seed)&&['clean','used','worn'].includes(s.condition)&&[0,1,2].includes(s.lod)&&SUPPORTED_MODES.includes(s.mode)&&[0,1].includes(s.door)&&finite(s.tilt,-60,60)&&finite(s.stand,0,120)&&finite(s.handle,0,1)&&finite(s.hook,-180,180)&&finite(s.flap,0,1)&&finite(s.strap,520,680)&&typeof s.clip==='boolean'&&typeof s.charging==='boolean'&&finite(s.intensity,0,3)&&finite(s.beamAngle,0,360)&&finite(s.range,0,80)&&Number.isInteger(s.color)&&finite(s.color,0,0xffffff)&&Array.isArray(s.cells)&&s.cells.length===(d?.count??0)&&s.cells.every((c,i)=>c.id===reference.instanceId+':cell:'+i&&c.type===d.battery&&finite(c.charge,0,100)&&typeof c.installed==='boolean')&&!(s.mode!=='off'&&(s.door!==0||powerCharge(s)<=0))&&!(s.charging&&(d?.battery!=='Pack'||!s.cells[0]?.installed||s.door!==0||s.mode!=='off'));}
function transition(prev,c){if(!c||typeof c.type!=='string')return bad('Invalid command');const s=copy(prev),d=CATALOG[s.assetId],v=c.value;const mechanical=d?.mechanical;switch(c.type){
 case 'setMode':case 'setLightMode':{const mode=c.mode??v;if(!d||!SUPPORTED_MODES.includes(mode))return bad('Unsupported mode');if(mode!=='off'&&(s.door||powerCharge(s)<=0||s.charging))return bad('Close battery compartment and install charged batteries first');s.mode=mode;break;}
 case 'togglePower':return transition(prev,{type:'setMode',mode:s.mode==='off'?'high':'off'});
 case 'openBatteryCompartment':if(!d)return bad('No battery compartment');s.door=1;s.mode='off';s.charging=false;break;
 case 'closeBatteryCompartment':if(!d)return bad('No battery compartment');s.door=0;break;
 case 'removeBattery':case 'installBattery':{if(!d||s.door!==1)return bad('Open the compartment first');const indices=c.index===undefined?s.cells.map((_,i)=>i):[c.index];if(indices.some(i=>!Number.isInteger(i)||!s.cells[i]))return bad('Unknown battery slot');for(let i of indices)s.cells[i].installed=c.type==='installBattery';break;}
 case 'setCharge':if(!d||!finite(v,0,100))return bad('Invalid preview charge');s.cells.forEach(c=>c.charge=v);break;
 case 'startCharging':if(d?.battery!=='Pack'||s.door||!s.cells[0].installed)return bad('Close the installed pack compartment first');s.mode='off';s.charging=s.cells[0].charge<100;s.flap=1;break;
 case 'stopCharging':s.charging=false;break;
 case 'setHeadlampTilt':if(mechanical!=='tilt'||!finite(v,-60,60))return bad('Tilt requires a headlamp, +/-60 degrees');s.tilt=v;break;
 case 'setStrap':if(mechanical!=='tilt'||!finite(v,520,680))return bad('Strap 520-680 mm');s.strap=v;break;
 case 'setStandAngle':if(mechanical!=='stand'||!finite(v,0,120))return bad('Stand 0-120 degrees');s.stand=v;break;
 case 'setHandleAngle':if(mechanical!=='handle'||!finite(v,0,1))return bad('Handle fraction 0-1');s.handle=v;break;
 case 'setHookRotation':if(mechanical!=='hook'||!finite(v,-180,180))return bad('Hook rotation -180 to 180');s.hook=v;break;
 case 'setPortFlap':if(mechanical!=='stand'||!finite(v,0,1))return bad('Only the work light has a port flap');if(s.charging&&v===0)return bad('Stop charging before closing port cover');s.flap=v;break;
 case 'setClip':if(s.assetId!=='LIGHT_PocketTorch'||typeof v!=='boolean')return bad('Pocket torch clip only');s.clip=v;break;
 case 'setCondition':if(!['clean','used','worn'].includes(v))return bad('Invalid cosmetic condition');s.condition=v;break;
 case 'setLOD':if(![0,1,2].includes(c.level??v))return bad('LOD 0, 1 or 2');s.lod=c.level??v;break;
 case 'setIntensity':if(!d||!finite(v,0,3))return bad('Intensity 0-3');s.intensity=v;break;
 case 'setBeamAngle':if(!d||d.profile.fullBeamAngle===360||!finite(v,4,150))return bad('Directional beam 4-150 degrees only');s.beamAngle=v;break;
 case 'setReach':if(!d||!finite(v,.5,80))return bad('Reach .5-80 m');s.range=v;break;
 case 'setColor':if(!d||!Number.isInteger(v)||!finite(v,0,0xffffff))return bad('Invalid color');s.color=v;break;
 default:return bad('Unknown command '+c.type);
 }refresh(s);if(!validState(s,prev))return bad('Invalid result');return {ok:true,state:s};}
// Preview units only: %/simulation second, not a real runtime estimate.
function advance(s,seconds){if(!Number.isFinite(seconds)||seconds<0)throw Error('Invalid elapsed game time');if(!s.charging&&!powerActive(s))return s;const n=copy(s);if(n.charging)n.cells.forEach(c=>c.charge=clamp(c.charge+seconds*2,0,100));else{let drain=n.mode==='high'?.12:.035;n.cells.forEach(c=>{if(c.installed)c.charge=clamp(c.charge-seconds*drain,0,100);});}return refresh(n);}
function restoreState(s,reference){if(!validState(s,reference))return null;return refresh(copy(s));}

return {newState,powerCharge,powerActive,validState,transition,advance,restoreState,SUPPORTED_MODES};
})();
const ADAPTER=(()=>{
const {CATALOG,COMPONENTS,MATERIALS,buildModel,cloneTree,applyPose,walk,triCount}=MODEL;
const {newState,powerActive,powerCharge,transition,advance,restoreState}=STATE;
const copy=x=>JSON.parse(JSON.stringify(x));
class PortableLightManager{
 constructor(T,scene,{budget=6,shadowBudget=1}={}){this.T=T;this.scene=scene;this.devices=new Set();this.pool=[];this.budget=budget;this.shadowBudget=shadowBudget;this.active=new Map();this.shadowResolution=512;this.stats={active:0,spots:0,points:0,shadows:0};}
 register(asset){this.devices.add(asset);}
 unregister(asset){this.devices.delete(asset);const p=this.active.get(asset);if(p){this.release(p);this.active.delete(asset);}}
 release(p){p.owner=null;p.light.visible=false;p.light.intensity=0;p.light.castShadow=false;p.light.removeFromParent();p.target?.removeFromParent();}
 acquire(type){let p=this.pool.find(x=>!x.owner&&x.type===type);if(!p){const T=this.T,light=type==='point'?new T.PointLight(0xffffff,0,1,2):new T.SpotLight(0xffffff,0,1,.3,.55,2),target=type==='spot'?new T.Object3D():null;if(target)light.target=target;p={type,light,target,owner:null};this.pool.push(p);}if(!p.light.parent)this.scene.add(p.light);if(p.target&&!p.target.parent)this.scene.add(p.target);return p;}
 update(cameraPosition,preferred=null){const T=this.T;const candidates=[];for(const a of this.devices){if(a.disposed||!a.emitter||!a.isPowered||!a.root.visible)continue;const pos=a.emitter.getWorldPosition(new T.Vector3());const distance=pos.distanceToSquared(cameraPosition);const score=(a===preferred?-10000:0)+distance-(this.active.has(a)?Math.min(1,distance*.12):0);candidates.push({a,pos,score});}candidates.sort((a,b)=>a.score-b.score||a.a.instanceId.localeCompare(b.a.instanceId));const chosen=candidates.slice(0,this.budget);const selected=new Set(chosen.map(x=>x.a));for(const [a,p] of this.active){if(!selected.has(a)){this.release(p);this.active.delete(a);}}
 let shadowCount=0,points=0,spots=0;
 for(const {a,pos} of chosen){const s=a.state,d=a.definition,type=d.profile.fullBeamAngle===360?'point':'spot';let p=this.active.get(a);if(!p){p=this.acquire(type);p.owner=a;this.active.set(a,p);}const light=p.light;light.visible=true;light.position.copy(pos);light.color.setHex(s.color);light.intensity=d.profile.intensity*(s.mode==='low'?.26:1)*s.intensity;light.distance=s.range;light.decay=2;
  if(type==='spot'){spots++;const q=a.emitter.getWorldQuaternion(new T.Quaternion()),forward=new T.Vector3(0,0,1).applyQuaternion(q);p.target.position.copy(pos).add(forward);p.target.updateMatrixWorld(true);light.angle=T.MathUtils.degToRad(Math.min(150,s.beamAngle)/2);light.penumbra=.55;const cast=shadowCount<this.shadowBudget;if(cast)shadowCount++;light.castShadow=cast;if(cast){light.shadow.mapSize.set(this.shadowResolution,this.shadowResolution);light.shadow.camera.near=.018;light.shadow.camera.far=s.range;light.shadow.bias=-.00008;light.shadow.normalBias=.002;light.shadow.camera.updateProjectionMatrix();}}
  else{points++;light.castShadow=false;}
  light.updateMatrixWorld(true);
 }
 this.stats={active:chosen.length,spots,points,shadows:shadowCount,pool:this.pool.length};}
 dispose(){for(const p of this.pool){this.release(p);p.light.shadow?.map?.dispose();p.light.shadow?.mapPass?.dispose();p.light.dispose?.();}this.pool.length=0;this.active.clear();this.devices.clear();}
}
function createPortableLightingKit({THREE:T,scene,lightManager,mode='preview',services={}}={}){
 if(!T?.BufferGeometry||!T?.MeshStandardMaterial)throw Error('Pass the existing Three.js namespace');if(!['preview','host'].includes(mode))throw Error('Invalid mode');const templates=new Map(),geometries=new Map(),materials=new Map(),textures=new Map(),live=new Map();let disposed=false;const manager=lightManager??(scene?new PortableLightManager(T,scene):null),ownsManager=!lightManager&&!!manager;
 function texture(kind){if(textures.has(kind))return textures.get(kind);let t;if(kind.startsWith('label:')){if(typeof document==='undefined')return null;const c=document.createElement('canvas');c.width=128;c.height=64;const x=c.getContext('2d');x.fillStyle='#20292c';x.fillRect(0,0,128,64);x.fillStyle='#e4e3d7';x.font='bold 31px sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(kind.slice(6)+'  +',64,33);t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;}else{const n=128,a=new Uint8Array(n*n*4);let seed=1771;for(let y=0;y<n;y++)for(let x=0;x<n;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const noise=((seed>>>24)-127)*.15;let v=128+noise;if(kind==='knurl'){v+=32*Math.cos((x+y)*Math.PI/5)*Math.cos((x-y)*Math.PI/5);}else if(kind==='fabric'){v+=24*Math.cos(x*Math.PI/2)*Math.sin(y*Math.PI/2)+12*Math.cos(y*Math.PI/2);}else if(kind==='machined'){v+=15*Math.cos(y*Math.PI/2)+4*Math.cos(x*.43);}else if(kind==='scratch'){v+=Math.abs((x*19+y*7)%127)<1?55:0;}let j=(y*n+x)*4;a[j]=a[j+1]=a[j+2]=Math.max(0,Math.min(255,v));a[j+3]=255;}t=new T.DataTexture(a,n,n,T.RGBAFormat);t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(kind==='knurl'?5:2,kind==='fabric'?4:2);t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;}textures.set(kind,t);return t;}
 function getMaterial(key,condition='clean',mode='off',role=''){const mk=[key,condition,mode,role].join(':');if(materials.has(mk))return materials.get(mk);const data=MATERIALS[key]??MATERIALS.label;const [color,metalness,roughness,bump,opacity]=data;const c=new T.Color(color),wear=condition==='used'?.38:condition==='worn'?1:0;
 if(wear&&key==='anodized')c.lerp(new T.Color(0x6b7069),wear*.36);else if(wear&&['plastic','rubber','strap','olive','yellow'].includes(key))c.lerp(new T.Color(0x80796d),wear*.18);
 const params={name:key+' '+condition,color:c,metalness,roughness:Math.min(.97,roughness+wear*.13)};if(bump){params.bumpMap=texture(bump);params.bumpScale=key==='rubber'?.00012:key==='strap'?.00022:.000045;}if(key.startsWith('label:')){params.map=texture(key);params.color=new T.Color(0xffffff);params.polygonOffset=true;params.polygonOffsetFactor=-1;params.polygonOffsetUnits=-1;}
 if(opacity!==undefined){params.transparent=true;params.opacity=Math.min(.88,opacity+wear*.065);params.depthWrite=false;params.side=T.FrontSide;if(wear>.4){params.bumpMap=texture('scratch');params.bumpScale=.000018;}}
 if(role==='emissive'||role==='diffuser'){params.emissive=new T.Color(role==='diffuser'?0xffe4b9:0xfff0c8);params.emissiveIntensity=mode==='off'?0:mode==='low'?(role==='diffuser'?.85:1.7):(role==='diffuser'?2.0:4.5);}
 const m=opacity!==undefined?new T.MeshPhysicalMaterial({...params,clearcoat:key==='glass'||key==='coated'?1:.1,clearcoatRoughness:.12}):new T.MeshStandardMaterial(params);materials.set(mk,m);return m;}
 function geometry(d){if(geometries.has(d))return geometries.get(d);const b=new T.BufferGeometry();b.setAttribute('position',new T.BufferAttribute(d.position,3));b.setAttribute('normal',new T.BufferAttribute(d.normal,3));b.setAttribute('uv',new T.BufferAttribute(d.uv,2));b.setIndex(new T.BufferAttribute(d.index,1));b.computeBoundingBox();b.computeBoundingSphere();geometries.set(d,b);return b;}
 function template(id,lod){const k=id+':'+lod;if(!templates.has(k))templates.set(k,buildModel(id,lod));return cloneTree(templates.get(k));}
 function create(id,options={}){if(disposed)throw Error('Disposed kit');const instanceId=options.instanceId??('preview:'+id+':'+live.size);if(live.has(instanceId))throw Error('Duplicate instance ID');let state=newState(id,instanceId,options),display=copy(state),spec,visual,entries=[],emitterNode=null,dead=false,wire=false;let powerOverride=null;const root=new T.Group();root.name=instanceId;root.position.fromArray(options.position??[0,0,0]);root.rotation.y=options.yaw??0;const semantic=new T.Group();semantic.name='SEMANTIC_SOCKETS';root.add(semantic);const sockets=new Map();
 const activeMode=()=>mode==='host'?(powerOverride?.lit?'high':'off'):(powerActive(state)?state.mode:'off');
 function updateMaterials(){const lit=activeMode();for(const [n,o] of entries)if(o.isMesh){const mat=getMaterial(n.material,state.condition,n.role==='emissive'||n.role==='diffuser'?lit:'off',n.role??'');if(wire){if(!o.userData.wireMaterial||o.userData.wireBase!==mat){o.userData.wireMaterial?.dispose();o.userData.wireMaterial=mat.clone();o.userData.wireMaterial.wireframe=true;o.userData.wireBase=mat;}o.material=o.userData.wireMaterial;}else o.material=mat;}}
 function releaseVisual(){if(!visual)return;visual.traverse(o=>o.userData.wireMaterial?.dispose());visual.removeFromParent();entries=[];}
 function rebuild(){releaseVisual();spec=template(id,state.lod);visual=new T.Group();visual.name='VISUAL_LOD_'+state.lod;root.add(visual);emitterNode=null;function visit(n,parent){const o=n.geometry?new T.Mesh(geometry(n.geometry),getMaterial(n.material,state.condition,'off',n.role??'')):new T.Group();o.name=n.name;parent.add(o);if(o.isMesh){o.castShadow=!o.material.transparent&&n.role!=='emissive'&&n.role!=='diffuser'&&!n.material.startsWith('label:');o.receiveShadow=!o.material.transparent&&!n.material.startsWith('label:');if(o.material.transparent)o.renderOrder=6;if(n.lens)o.renderOrder=7;}entries.push([n,o]);n.children.forEach(c=>visit(c,o));}visit(spec,visual);apply();updateMaterials();}
 function apply(){applyPose(spec,state,display);for(const [n,o] of entries){o.position.fromArray(n.position);o.rotation.set(...n.rotation);o.scale.fromArray(n.scale??[1,1,1]);o.visible=n.visible!==false;}root.updateMatrixWorld(true);const inverseRoot=root.getWorldQuaternion(new T.Quaternion()).invert();const wp=new T.Vector3(),wq=new T.Quaternion();for(const [n,o] of entries){if(!n.socket)continue;let anchor=sockets.get(n.name);if(!anchor){anchor=new T.Object3D();anchor.name=n.name;semantic.add(anchor);sockets.set(n.name,anchor);}o.getWorldPosition(wp);anchor.position.copy(root.worldToLocal(wp));o.getWorldQuaternion(wq);anchor.quaternion.copy(inverseRoot).multiply(wq);anchor.userData={point:!!n.point};if(n.emitter)emitterNode=anchor;}semantic.updateMatrixWorld(true);}
 function command(c){if(dead)return {ok:false,reason:'Disposed'};if(mode==='host'&&['setMode','setLightMode','togglePower','removeBattery','installBattery','setCharge','startCharging','stopCharging','openBatteryCompartment','closeBatteryCompartment'].includes(c.type))return {ok:false,reason:'Host owns power and inventory. Use requestAction or syncHost.'};const r=transition(state,c);if(!r.ok)return r;const prev=state;state=r.state;if(prev.lod!==state.lod)rebuild();else{if(prev.condition!==state.condition||prev.mode!==state.mode||prev.installed!==state.installed)updateMaterials();apply();}return {ok:true,state:copy(state)};}
 const channels=['door','tilt','stand','handle','hook','flap','strap'];
 function update(dt){if(dead)return;let prevMode=activeMode(),moving=false;if(mode==='preview')state=advance(state,dt);for(const k of channels){let value=display[k],goal=state[k];const next=Math.abs(value-goal)<.0004?goal:value+(goal-value)*(1-Math.exp(-Math.max(0,dt)*15));if(next!==value)moving=true;display[k]=next;}display.clip=state.clip;display.installed=state.installed;if(moving)apply();if(activeMode()!==prevMode)updateMaterials();}
 function restore(s){if(mode==='host'||dead)return false;const n=restoreState(s,state);if(!n)return false;const prev=state;state=n;display=copy(n);if(prev.lod!==n.lod)rebuild();else{apply();updateMaterials();}return true;}
 function syncHost(s){if(mode!=='host'||id!=='LIGHT_HandheldFlashlight'||s?.definitionId!=='PZ-ELEC-002'||s?.instanceId!==instanceId)return false;const charge=Math.max(0,Math.min(100,Number(s.charge)||0));powerOverride={lit:s.equipped===true&&s.light===true&&charge>0,charge};state.cells[0].charge=charge;state.charge=charge;state.mode=powerOverride.lit?'high':'off';if(Number.isFinite(s.condition))state.condition=s.condition<45?'worn':s.condition<75?'used':'clean';updateMaterials();return true;}
 function visibleBounds(){root.updateMatrixWorld(true);const b=new T.Box3();visual.traverseVisible(o=>{if(o.isMesh){const bb=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld);b.union(bb);}});return b;}
 const asset={assetId:id,instanceId,root,group:root,get disposed(){return dead;},get definition(){return CATALOG[id]??null;},get state(){return copy(state);},get emitter(){return emitterNode;},get isPowered(){return activeMode()!=='off';},get sockets(){return Object.fromEntries(sockets);},get components(){return entries.map(([n,o])=>({name:n.name,object:o}));},get triangles(){return triCount(spec);},get measuredBounds(){return visibleBounds();},get colliderDescriptors(){root.updateMatrixWorld(true);const inv=root.matrixWorld.clone().invert(),b=new T.Box3();visual.traverseVisible(o=>{if(o.isMesh)b.union(o.geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld)));});const size=b.getSize(new T.Vector3()),center=b.getCenter(new T.Vector3());return [{id:instanceId+':query',kind:'queryBox',center:center.toArray(),halfExtents:size.multiplyScalar(.5).toArray(),movement:false}];},command,update,restore,syncHost,serialize:()=>copy(state),setLOD:level=>command({type:'setLOD',level}),setCondition:value=>command({type:'setCondition',value}),setWireframe(value){wire=!!value;updateMaterials();},requestAction(action,context={}){if(mode!=='host'||id!=='LIGHT_HandheldFlashlight'||typeof services.requestExistingAction!=='function')return {ok:false,reason:'No host binding'};if(!['equip','unequip','drop','pickup','recharge'].includes(action))return {ok:false,reason:'Unsupported existing action'};return services.requestExistingAction(action,{instanceId,definitionId:'PZ-ELEC-002',context});},dispose(){if(dead)return;dead=true;manager?.unregister(asset);releaseVisual();root.removeFromParent();root.clear();live.delete(instanceId);}};
 rebuild();live.set(instanceId,asset);if(asset.definition)manager?.register(asset);return asset;}
 return {catalog:CATALOG,components:COMPONENTS,create,manager,update(dt,cameraPosition,preferred){for(const a of live.values())a.update(dt);if(cameraPosition)manager?.update(cameraPosition,preferred);},get resources(){return {instances:live.size,geometries:geometries.size,materials:materials.size,textures:textures.size};},dispose(){if(disposed)return;for(const a of [...live.values()])a.dispose();disposed=true;if(ownsManager)manager.dispose();for(const g of geometries.values())g.dispose();for(const m of materials.values())m.dispose();for(const t of textures.values())t.dispose();templates.clear();geometries.clear();materials.clear();textures.clear();}};}

return {PortableLightManager,createPortableLightingKit};
})();

const {CATALOG,COMPONENTS,VERSION}=MODEL; const {createPortableLightingKit,PortableLightManager}=ADAPTER; export {CATALOG,COMPONENTS,VERSION,createPortableLightingKit,PortableLightManager,MODEL};

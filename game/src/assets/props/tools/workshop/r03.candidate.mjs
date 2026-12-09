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
/* Project Z Workshop Tools R03. Geometry in mm, runtime in metres. */
const WORKSHOP=(()=>{
const G=GEOM, PI=Math.PI, TAU=2*PI, rad=d=>d*PI/180;
const clamp=G.clamp;
const catalog={};
const add=(id,name,panel,dim,controls={},host=null,extra={})=>catalog['TOOL_'+id]={id:'TOOL_'+id,name,panel,dimensions:dim.map(v=>v/1000),controls,hostDefinition:host,...extra};
const sl=(label,min,max,value,step=1)=>({label,min,max,value,step,type:'range'}), tog=(label,value=0)=>({label,min:0,max:1,value,step:1,type:'toggle'});
add('ClawHammer','Claw hammer','01',[330,32,130],{wood:tog('Wooden handle')},'PZ-TOOL-002');
add('AdjustableWrench','Adjustable wrench','02',[250,15,72],{jaw:sl('Jaw opening (mm)',0,36,20)},'PZ-TOOL-004');
add('FlatheadScrewdriver','Flathead screwdriver','03A',[200,30,30],{},'PZ-TOOL-003');
add('PhillipsScrewdriver','Phillips screwdriver','03B',[220,32,32]);
add('CombinationPliers','Combination pliers','04',[200,20,57],{hinge:sl('Hinge opening (degrees)',0,38,0)});
add('RatchetWrench','Ratchet wrench','05A',[250,20,44],{socket:{label:'Socket size (mm)',type:'select',options:[0,8,10,12,13,14,17,19,21,24],value:0},reverse:tog('Reverse selector'),spin:sl('Drive rotation (rpm)',0,70,0)});
add('SocketSet','Socket set / organizer','05B',[270,38,45]);
add('HandSaw','Hand saw','06',[500,27,130]);
add('MeasuringTape','Measuring tape','07',[80,70,40],{extension:sl('Tape extension (cm)',0,500,0,1),lock:tog('Lock tape')});
add('SpiritLevel','Spirit level','08',[400,60,24],{tilt:sl('Tilt (degrees)',-90,90,0,1)});
add('GardenShears','Garden shears','09',[550,30,65],{hinge:sl('Hinge opening (degrees)',0,45,0)});
add('CordlessDrill','Cordless drill','10',[75,220,200],{battery:tog('Battery installed',1),bit:{label:'Bit preview',type:'select',options:[0,1,2,3],value:0},speed:sl('Chuck speed (rpm)',0,360,0),reverse:tog('Reverse direction'),trigger:tog('Trigger pressed'),torque:sl('Torque collar position',0,12,0),charge:sl('Battery charge (%)',0,100,100)});
add('Toolbox','Toolbox','11',[460,230,240],{latchL:tog('Release left latch'),latchR:tog('Release right latch'),lid:sl('Lid opening (degrees)',0,105,0),handle:sl('Carry handle (degrees)',0,90,0),tray:tog('Organizer installed',1),stock:tog('Stocked contents',1)});
add('FClamp','F-clamp','12',[300,26,120],{jaw:sl('Jaw opening (mm)',0,200,140),screw:sl('Fine adjustment (mm)',0,18,0)});
add('PaintRoller','Paint roller','13',[230,280,48],{sleeve:tog('Sleeve installed',1),spin:sl('Roller rotation (rpm)',0,90,0),paint:tog('Paint-stained sleeve')});
add('RepairSupplies','Repair supplies collection','14',[700,200,440]);
const sizes=[8,10,12,13,14,17,19,21,24];sizes.forEach(v=>add('Socket_'+v,`${v} mm socket`,'05B',[v+8,30+(v-8)*.35,v+8],{},null,{component:true}));
add('UtilityKnife','Retractable utility knife','14A',[160,18,34],{blade:sl('Blade preview (mm)',0,24,0)},null,{component:true});
add('PuttyScraper','Putty scraper','14B',[190,24,75],{},null,{component:true});
add('FastenerBox','Fastener organizer','14C',[160,60,100],{lid:sl('Lid opening (degrees)',0,100,0),quantity:sl('Visible contents (%)',0,100,100)},null,{component:true});
add('Nail','Representative nail','14D',[52,6,6],{},null,{component:true});
add('Screw','Representative screw','14E',[43,8,8],{},null,{component:true});
add('RepairTapeRoll','Blue repair tape','14F',[110,48,110],{quantity:sl('Roll fullness (%)',0,100,100)},'PZ-MAT-005',{component:true});
add('SandpaperSheet','Sandpaper sheet','14G',[230,1.2,280],{grit:{label:'Abrasive grade',type:'select',options:[80,120,240],value:120}},null,{component:true});
add('SealantCartridge','Sealant cartridge','14H',[50,305,50],{},null,{component:true});
add('PaintTray','Paint tray','14I',[320,60,260],{liner:tog('Liner installed'),paint:sl('Paint fill (%)',0,100,0)},null,{component:true});
add('PaintTrayLiner','Paint-tray liner','14I',[309,51,249],{},null,{component:true});
add('RollerRefill','Roller sleeve','14J',[230,48,48],{},null,{component:true});
add('SocketExtension','Socket extension','05B',[125,16,16],{},null,{component:true});
add('DrillBit','Drill bit / visual prop','10',[8,90,8],{},null,{component:true});
add('DrillBattery','Slide-mount drill battery','10',[75,40,108],{},null,{component:true});
add('DrillCharger','Drill charger','10',[140,48,145],{battery:tog('Battery on charger',1),charge:sl('Pack charge (%)',0,100,35),charging:tog('Charge preview')},null,{component:true});
add('ToolboxOrganizer','Toolbox organizer','11',[434,43,214],{},null,{component:true});
add('ScrewdriverRack','Screwdriver storage rack','03',[300,65,65],{},null,{component:true});
add('FastenerInsert','Fastener divider insert','14C',[150,43,90],{},null,{component:true});
add('RollerFrame','Roller frame and handle','13',[230,280,24],{},null,{component:true});
add('RollerInsert','Tray roller ramp insert','14I',[296,25,235],{},null,{component:true});
add('GripRubber','Rubber overmold grip','A',[115,31,29],{},null,{component:true});
add('GripWood','Wooden replacement handle','A',[270,29,30],{},null,{component:true});
add('GripKnurled','Knurled metal grip','A',[100,23,23],{},null,{component:true});
add('GripABS','Textured ABS grip','A',[110,28,28],{},null,{component:true});
const M={steel:[0xaeb4b8,.95,.32,'metal'],chrome:[0xc4ccd3,1,.15,'metal'],forge:[0x767d80,.94,.50,'forge'],edge:[0xd8dcdd,.97,.21,'metal'],darksteel:[0x464d50,.84,.42,'metal'],black:[0x25292b,0,.56,'plastic'],rubber:[0x171a1b,0,.84,'grip'],yellow:[0xe0aa19,0,.44,'plastic'],red:[0xbf3928,0,.48,'plastic'],green:[0x5a7159,0,.60,'plastic'],wood:[0xae7c46,0,.60,'wood'],foam:[0xd7d0be,0,.94,'fiber'],paintfoam:[0xbcc8c7,0,.90,'fiber'],blue:[0x295d9c,0,.69,'plastic'],paper:[0xcab58a,0,.84,'paper'],abrasive:[0x7e4f39,0,.96,'abrasive'],white:[0xe5e4dc,0,.50,'plastic'],glass:[0xb7d7df,0,.08,null,.18],vial:[0xa5c745,0,.15,null,.58],bubble:[0xf1f8d6,0,.10,null,.72],shadow:[0x101416,0,.91],paint:[0xb9d1d1,0,.34,'paint'],led:[0x81c67e,0,.24],copper:[0xa87d42,.8,.4,'metal'],label:[0xf1efe8,0,.72,'paper'],tapeMarks:[0xffffff,0,.57,'tape'],labelBattery:[0xffffff,0,.57,'battery'],labelSeal:[0xffffff,0,.57,'seal'],labelDrill:[0xffffff,0,.57,'drill']};
Object.assign(M,{greaseSteel:[0x52534b,.82,.39,'grease'],contactSteel:[0xb7bfc0,.98,.25,'contact'],recess:[0x24292a,.35,.78,'plastic'],knurl:[0x303536,.75,.48,'knurl'],caseRib:[0x34393b,0,.58,'plastic'],liner:[0x292b29,0,.92,'fiber'],gripEdge:[0x333638,0,.75,'grip'],dustPlastic:[0x353a3b,0,.66,'plastic'],fastenerSteel:[0x9fa7aa,.96,.32,'metal'],phosphate:[0x53575a,.80,.49,'forge']});
const cache=new Map();
const P=(g,n,p=[0,0,0],r=[0,0,0])=>G.child(g,G.group(n,p,r));
const mesh=(g,n,m,geo,p=[0,0,0],r=[0,0,0])=>G.mesh(g,n,m,geo,p,r);
function box(g,n,m,w,h,d,x,y,z,bevel=1,s=3){return mesh(g,n,m,G.roundedBox(w,h,d,bevel,s),[x,y,z]);}
function cyl(g,n,m,r,h,x,y,z,N,rot=[0,0,0],r2=r){return mesh(g,n,m,G.cylinder(r,h,N,r2),[x,y,z],rot);}
function ring(g,n,m,r,i,h,x,y,z,N,rot=[0,0,0]){return mesh(g,n,m,G.ringCylinder(r,i,h,N),[x,y,z],rot);}
function tube(g,n,m,path,r,N,flatten=1,closed=false){return mesh(g,n,m,G.tube(path,r,N,flatten,closed));}
function lathe(g,n,m,profile,N,p=[0,0,0],r=[0,0,0],opts){return mesh(g,n,m,G.lathe(profile,N,opts),p,r);}
function shell(g,n,m,w,h,d,p,opts,rot=[0,0,0]){return mesh(g,n,m,G.shell(w,h,d,opts),p,rot);}
const area=pts=>pts.reduce((s,p,i)=>{let q=pts[(i+1)%pts.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
const det=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function triangulate(pts){let v=pts.map((_,i)=>i),out=[];let watchdog=0;while(v.length>3&&watchdog++<pts.length*pts.length){let cut=false;for(let j=0;j<v.length;j++){let a=v[(j+v.length-1)%v.length],b=v[j],c=v[(j+1)%v.length];if(det(pts[a],pts[b],pts[c])<=1e-8)continue;let inside=v.some(i=>i!==a&&i!==b&&i!==c&&det(pts[a],pts[b],pts[i])>1e-7&&det(pts[b],pts[c],pts[i])>1e-7&&det(pts[c],pts[a],pts[i])>1e-7);if(inside)continue;out.push(a,b,c);v.splice(j,1);cut=true;break;}if(!cut)throw Error('Non-simple profile');}if(v.length===3)out.push(...v);return out;}
function plateGeo(points,h,bevel=0){let a=points.map(p=>p.slice());if(area(a)<0)a.reverse();let n=a.length,tri=triangulate(a),p=[],uv=[],idx=[];const maxX=Math.max(...a.map(x=>x[0])),minX=Math.min(...a.map(x=>x[0])),maxZ=Math.max(...a.map(x=>x[1])),minZ=Math.min(...a.map(x=>x[1]));
 // An inset only at the end surfaces gives a continuous small forged edge. Concave profiles retain their outline.
 function inset(v,i){if(!bevel)return v;const prev=a[(i+n-1)%n],next=a[(i+1)%n],l1=Math.hypot(v[0]-prev[0],v[1]-prev[1]),l2=Math.hypot(next[0]-v[0],next[1]-v[1]);const n1=[-(v[1]-prev[1])/l1,(v[0]-prev[0])/l1],n2=[-(next[1]-v[1])/l2,(next[0]-v[0])/l2];const dot=Math.max(.45,1+n1[0]*n2[0]+n1[1]*n2[1]);return [v[0]+bevel*(n1[0]+n2[0])/dot,v[1]+bevel*(n1[1]+n2[1])/dot];}
 const b=Math.min(h*.3,bevel),inner=a.map(inset),rings=b>0?[[inner,0],[a,b],[a,h-b],[inner,h]]:[[a,0],[a,h]];
 for(let k=0;k<rings.length;k++){const [r,y]=rings[k];for(let j=0;j<=n;j++){let q=r[j%n];p.push(q[0],y,q[1]);uv.push(j/n,k/(rings.length-1));}}
 for(let k=0;k<rings.length-1;k++)for(let j=0;j<n;j++){let q=k*(n+1)+j,r=q+n+1;idx.push(q,r,r+1,q,r+1,q+1);}
 for(let side=0;side<2;side++){let st=p.length/3,r=side?rings.at(-1):rings[0];for(const q of r[0]){p.push(q[0],r[1],q[1]);uv.push((q[0]-minX)/(maxX-minX||1),(q[1]-minZ)/(maxZ-minZ||1));}for(let k=0;k<tri.length;k+=3){let t=tri.slice(k,k+3).map(i=>i+st);if(side)t.reverse();idx.push(...t);}}
 return G.finish(p,idx,uv);
}
function plate(g,n,m,points,h,y=0,bevel=.6){return mesh(g,n,m,plateGeo(points,h,bevel),[0,y,0]);}
function xshaft(g,n,m,profile,N,x,y,z){return lathe(g,n,m,profile,N,[x,y,z],[0,0,-PI/2]);}
function zshaft(g,n,m,profile,N,x,y,z,opts){return lathe(g,n,m,profile,N,[x,y,z],[PI/2,0,0],opts);}
function grip(g,n,x,y,z,L,r,N,material='yellow',kind='rubber'){
 const p=P(g,n,[x,y,z]); // Noncoincident axial bands are part of a single continuous profile.
 const rr=(a,b)=>[r*a,L*b,r*a*.90];
 xshaft(p,'moldedCore',material,[rr(.68,0),rr(.89,.035),rr(1,.12),rr(.92,.29),rr(.83,.61),rr(.88,.82),rr(.68,.97),rr(.54,1)],N,0,0,0);
 // Side grip strips conform to a mildly inset curved body, rather than a second coplanar shell.
 if(kind==='rubber')for(let side of [-1,1]){let pts=[[L*.09,side*r*.56],[L*.20,side*r*.80],[L*.49,side*r*.73],[L*.78,side*r*.70],[L*.89,side*r*.40]];tube(p,'rubber_side_'+side,'rubber',pts.map(([a,b])=>[a,r*.30,b]),r*.17,Math.max(6,N/2|0),.72);}
 return p;
}
function pivot(g,n,p){return P(g,n,p);}
function socket(g,n,p,r=[0,0,0]){let o=P(g,'SOCKET_'+n,p,r);o.socket=true;return o;}
function polyRadius(apothem,sides,t){const a=((t+PI/sides)%(TAU/sides)+TAU/sides)%(TAU/sides)-PI/sides;return apothem/Math.cos(a);}
function socketGeo(size,N){N=Math.max(12,Math.ceil(N/12)*12);const out=Math.max(11,size/2+4),H=30+(size-8)*.35;const rr=(y,fn)=>Array.from({length:N},(_,j)=>{let t=j*TAU/N,r=fn(t);return [r*Math.cos(t),y,r*Math.sin(t)];});const rings=[rr(0,t=>out-.7),rr(.8,t=>out),rr(H-.8,t=>out),rr(H,t=>out-.6),rr(H,t=>polyRadius(size/2,6,t)),rr(H-12,t=>polyRadius(size/2,6,t)),rr(H-13,t=>Math.min(out-2,Math.max(3.5,size*.25))),rr(10,t=>Math.min(out-2,Math.max(3.5,size*.25))),rr(9,t=>polyRadius(6.45,4,t)),rr(0,t=>polyRadius(6.45,4,t)),rr(0,t=>out-.7)];return G.loft(rings,{capStart:false,capEnd:false});}
function makeSocket(g,size,N,lod){mesh(g,'socket_shell','chrome',socketGeo(size,N));if(lod===0){let H=30+(size-8)*.35;ring(g,'machined_band','darksteel',Math.max(11,size/2+4)+.06,Math.max(11,size/2+4)-.05,1.5,0,5,0,N);}}
function ringRect(g,n,m,w,d,h,wall,r,x,y,z,s){let a=G.roundedRing(w,d,r,0,s),b=G.roundedRing(w,d,r,h,s),c=G.roundedRing(w-2*wall,d-2*wall,Math.max(.1,r-wall),h,s),e=G.roundedRing(w-2*wall,d-2*wall,Math.max(.1,r-wall),0,s);return mesh(g,n,m,G.loft([a,b,c,e,a],{capStart:false,capEnd:false}),[x,y,z]);}

// R03: drive recesses and threads are actual indexed geometry, not dark decals.
function driveHead(g,name,r,h,N,position,rotation=[0,0,0],kind='cross',mat='fastenerSteel'){
 const n=Math.max(12,Math.ceil(N/8)*8),w=r*.19,arm=r*.58;
 const angles=Array.from({length:n},(_,j)=>j*TAU/n);
 if(kind==='cross')for(let a=0;a<4;a++){for(const t of [Math.atan2(w,arm),Math.atan2(arm,w),PI/4]){angles.push(a*PI/2+t,a*PI/2-t+TAU);}}
 let aa=[...new Set(angles.map(t=>Math.round(((t%TAU+TAU)%TAU)*1e7)/1e7))].sort((a,b)=>a-b);
 const cavity=t=>{let a=Math.abs(Math.cos(t)),b=Math.abs(Math.sin(t));if(kind==='hex')return polyRadius(r*.38,6,t);return Math.max(Math.min(arm/Math.max(a,1e-8),w/Math.max(b,1e-8)),Math.min(w/Math.max(a,1e-8),arm/Math.max(b,1e-8)));};
 const ringAt=(y,fn)=>aa.map(t=>[Math.cos(t)*fn(t),y,Math.sin(t)*fn(t)]);
 const rings=[ringAt(0,()=>r*.78),ringAt(h*.25,()=>r),ringAt(h*.76,()=>r),ringAt(h,()=>r*.83),ringAt(h,t=>cavity(t)),ringAt(h*.38,t=>cavity(t)*.92)];
 return mesh(g,name,mat,G.loft(rings),position,rotation);
}
function rivet(g,name,r,h,N,p,rot=[0,0,0],mat='fastenerSteel'){
 return lathe(g,name,mat,[[r*.85,0],[r,.12*h],[r,.35*h],[r*.85,.74*h],[r*.56,h],[.02,h]],N,p,rot);
}
function threadGeo(r,major,start,end,pitch,N){
 // Continuous helical crest with two flanks, small lead-in/out taper.
 const turns=(end-start)/pitch,steps=Math.max(12,Math.ceil(turns*Math.max(8,N))),p=[],uv=[],idx=[];
 for(let j=0;j<=steps;j++){let a=j/steps*turns*TAU,x=start+(end-start)*j/steps,taper=Math.min(1,(x-start)/pitch+.15,(end-x)/pitch+.12),outer=r+(major-r)*taper;
 for(let [rr,off] of [[r-.04,-pitch*.32],[outer,-pitch*.055],[outer,pitch*.055],[r-.04,pitch*.32]]){p.push(x+off,rr*Math.cos(a),rr*Math.sin(a));uv.push(j/steps,(off/pitch+.5));}}
 for(let j=0;j<steps;j++)for(let k=0;k<3;k++){let a=j*4+k,b=a+4;idx.push(a,b+1,a+1,a,b,b+1);}return G.finish(p,idx,uv);
}
function addThread(g,name,mat,r,major,start,end,pitch,N,p=[0,0,0],rot=[0,0,0]){return mesh(g,name,mat,threadGeo(r,major,start,end,pitch,N),p,rot);}
function splitSurface(g,name,geometry,fn,quadIndices=0){let buckets={};for(let j=0;j<geometry.index.length;){let count=j<quadIndices?6:3,ids=Array.from(geometry.index.subarray(j,j+count)),c=[0,0,0],n=[0,0,0];for(let k of ids)for(let a=0;a<3;a++){c[a]+=geometry.position[k*3+a]*1000/count;n[a]+=geometry.normal[k*3+a]/count;}let slot=fn(c,n);(buckets[slot]??=[]).push(...ids);j+=count;}for(let [slot,ix] of Object.entries(buckets))mesh(g,name+'_'+slot,slot,{...geometry,index:new Uint32Array(ix)});}
function motorRadius(profile,z){for(let i=1;i<profile.length;i++){let [r,a]=profile[i-1],[s,b]=profile[i];if(z<=b+1e-7)return r+(s-r)*clamp((z-a)/(b-a),0,1);}return profile.at(-1)[0];}
function ventedMotor(g,profile,n,lod){
 const slots=lod===0?[-76,-67,-58,-49,-40,-31]:lod===1?[-73,-59,-45,-31]:[-66,-43];const w=lod===2?3.6:3.0,ang=.255;
 const uniq=a=>[...new Set(a.map(v=>Math.round(v*1e7)/1e7))].sort((a,b)=>a-b),zs=uniq([...profile.map(p=>p[1]),...slots.flatMap(z=>[z-w/2,z+w/2])]);
 const as=uniq([...Array.from({length:n+1},(_,i)=>i*TAU/n),ang,TAU-ang,PI-ang,PI+ang]);let p=[],uv=[],idx=[],walls=[],wu=[],wi=[];
 const point=(a,z,off=0)=>{let r=motorRadius(profile,z)-off;return [r*Math.cos(a),r*Math.sin(a),z];};
 const isVent=(a,z)=>slots.some(k=>Math.abs(z-k)<w/2-1e-5)&&(Math.min(a,TAU-a)<ang-1e-5||Math.abs(a-PI)<ang-1e-5);
 for(let z of zs)for(let a of as){p.push(...point(a,z));uv.push(a/TAU,(z-profile[0][1])/(profile.at(-1)[1]-profile[0][1]));}
 let m=as.length;const wall=(a,z,b,t)=>{let q=walls.length/3;walls.push(...point(a,z),...point(b,t),...point(b,t,2.2),...point(a,z,2.2));wu.push(0,0,1,0,1,1,0,1);wi.push(q,q+2,q+1,q,q+3,q+2);};
 for(let j=0;j<zs.length-1;j++)for(let k=0;k<m-1;k++){let a=(as[k]+as[k+1])/2,z=(zs[j]+zs[j+1])/2,base=j*m+k;if(!isVent(a,z)){idx.push(base,base+1,base+m+1,base,base+m+1,base+m);continue;}
 if(k===0?!isVent(TAU-.001,z):!isVent((as[k-1]+as[k])/2,z))wall(as[k],zs[j],as[k],zs[j+1]);
 if(k===m-2?!isVent(.001,z):!isVent((as[k+1]+as[k+2])/2,z))wall(as[k+1],zs[j+1],as[k+1],zs[j]);
 if(j===0||!isVent(a,(zs[j-1]+zs[j])/2))wall(as[k+1],zs[j],as[k],zs[j]);
 if(j===zs.length-2||!isVent(a,(zs[j+1]+zs[j+2])/2))wall(as[k],zs[j+1],as[k+1],zs[j+1]);}
 let skin=G.finish(p,idx,uv);for(let j=0;j<zs.length;j++){let a=j*m*3,b=(j*m+m-1)*3;let na=Array.from(skin.normal.slice(a,a+3)),nb=Array.from(skin.normal.slice(b,b+3)),v=na.map((x,i)=>x+nb[i]),l=Math.hypot(...v)||1;skin.normal.set(v.map(x=>x/l),a);skin.normal.set(v.map(x=>x/l),b);}splitSurface(g,'vented_motor_shell',skin,(c,n)=>c[2]<-77&&c[1]>12?'rubber':c[2]>-20&&c[2]<-6&&c[1]<-12?'gripEdge':'yellow',skin.index.length);if(wi.length)mesh(g,'vent_inner_wall','dustPlastic',G.finish(walls,wi,wu));
 zshaft(g,'recessed_motor_liner','recess',profile.map(([r,z])=>[r-3.4,z]),n,0,0,0);
 // Two real mating end rings cover the shell/liner gap, without coplanar end caps.
 for(let [r,z] of [profile[0],profile.at(-1)])ring(g,'motor_end_'+z,'yellow',r,r-3.35,.4,0,0,z,n,[PI/2,0,0]);
}
function curvedMotorLabel(g,profile,n){let p=[],uv=[],ix=[],N=Math.max(8,n/2),z0=-65,z1=-31;for(let j=0;j<=N;j++){let a=PI/2-.31+.62*j/N;for(let [k,z] of [[0,z0],[1,z1]]){let r=motorRadius(profile,z)+.3;p.push(r*Math.cos(a),r*Math.sin(a),z);uv.push(k,1-j/N);}}for(let j=0;j<N;j++){let a=j*2;ix.push(a,a+2,a+3,a,a+3,a+1);}mesh(g,'conforming_motor_label','labelDrill',G.finish(p,ix,uv));}
function roundedContour(a,r,steps){if(!steps)return a;let out=[];for(let i=0;i<a.length;i++){let p=a[(i+a.length-1)%a.length],q=a[i],n=a[(i+1)%a.length],d1=Math.hypot(p[0]-q[0],p[1]-q[1]),d2=Math.hypot(n[0]-q[0],n[1]-q[1]),f1=Math.min(.27,r/d1),f2=Math.min(.27,r/d2),b=[q[0]+(p[0]-q[0])*f1,q[1]+(p[1]-q[1])*f1],c=[q[0]+(n[0]-q[0])*f2,q[1]+(n[1]-q[1])*f2];for(let j=0;j<=steps;j++){let t=j/steps,k=1-t;out.push([k*k*b[0]+2*k*t*q[0]+t*t*c[0],k*k*b[1]+2*k*t*q[1]+t*t*c[1]]);}}return out;}
function shapedPliersHalf(g,side,N,lod){
 const mirror=arr=>arr.map(([x,z])=>[x,z*side]);
 let profile=[[-139,16],[-133,10],[-115,9],[-79,7],[-45,3],[-24,-2],[-12,-10],[1,-12],[14,-13],[30,-14],[48,-11],[58,-8],[58,-.9]];
 let count=lod===0?7:lod===1?4:0;for(let j=0;j<count;j++){let x=55-j*(30/count);profile.push([x,-.9-j*.31],[x-1.1,-2.35-j*.31],[x-2,-.9-j*.31]);}
 profile.push([23,-3.6],[18,-5.4],[11,2],[3,10],[-16,13],[-39,14],[-78,18],[-117,26],[-137,27]);
 let geom=plateGeo(mirror(profile),14,.8),a=Array.from(geom.position,x=>x*1000);
 for(let j=0;j<a.length;j+=3){let x=a[j],t=clamp(a[j+1]/14,0,1),blend=clamp(Math.min((x+42)/22,(29-x)/12),0,1);let low=side===1?10.25:.75,high=side===1?19.25:9.75;a[j+1]=(3.2+(low-3.2)*blend)+(13.6+(high-low-13.6)*blend)*t;}
 let warped=G.finish(a,Array.from(geom.index),Array.from(geom.uv));
 splitSurface(g,'forged_lap_joint',warped,(c,n)=>c[0]>22?(Math.abs(n[1])>.47?'contactSteel':'edge'):Math.abs(c[0])<14?'greaseSteel':'forge');
 let gripOutline=mirror([[-142,17],[-139,11],[-125,10],[-99,8],[-73,6],[-43,3],[-31,4],[-31,14],[-48,18],[-79,22],[-115,28.5],[-136,28.5]]);
 plate(g,'molded_safety_grip','yellow',roundedContour(gripOutline,3.2,lod===0?3:lod===1?1:0),18.4,.8,1.8);
 let pad=mirror([[-137,18],[-131,13],[-113,13],[-85,11],[-59,9],[-42,8],[-40,12],[-55,15],[-84,19],[-116,25.5],[-133,25.5]]);
 // Only the shallow exposed pads are rubber; the underlying steel tang is concealed.
 let softPad=roundedContour(pad,2,lod===0?3:lod===1?1:0);plate(g,'upper_inset_grip','rubber',softPad,.7,18.55,.22);plate(g,'lower_inset_grip','rubber',softPad,.7,.65,.22);
 if(lod<2)for(let j=0;j<(lod===0?6:3);j++){let x=-124+j*(lod===0?12:24),z=side*(18-(x+124)*.10);box(g,'molded_traction_'+j,'gripEdge',3,.55,6.1,x,19.22,z,.22,2);}
 socket(g,'GRIP_'+side,[-94,10,side*17]);
}

function buildRaw(id,lod=0){if(!catalog[id])throw Error('Unknown asset '+id);const d=catalog[id],key=id+':'+lod;if(cache.has(key))return cache.get(key);const n=[32,16,8][lod],s=[4,2,1][lod],f=[16,10,6][lod],root=G.group(id),g=P(root,'construction');const addAsset=(parent,asset,name,p,r=[0,0,0])=>{let sub=P(parent,name,p,r);let copy=cloneRaw(buildRaw('TOOL_'+asset,lod));sub.children.push(copy);return sub;};
 const flat=L=>{g.position[0]=-L/2;};
 switch(id.slice(5)){
 case 'ClawHammer':{
 flat(330);let core=P(g,'handle_core');xshaft(core,'fiberglass_shaft','yellow',[[8.5,116,10],[8.5,240,10],[9,287,11],[8,309,10]],n,0,16,0);grip(g,'rubber_grip',0,16,0,118,15,n,'yellow');
 let wood=P(g,'wood_handle');xshaft(wood,'hickory','wood',[[10,0,11],[14,12,14],[13,56,12],[10,180,10],[8.5,260,10],[10,309,11]],n,0,16,0);wood.visible=false;
 plate(g,'forged_center','forge',[[285,-22],[290,-38],[311,-39],[321,-25],[330,-13],[328,19],[318,32],[298,31],[286,17]],28,2,2.2);
 zshaft(g,'striking_face','steel',[[14,-65],[16,-63],[16,-45],[13,-42],[11,-39],[11,-27]],n,310,16,0);
 for(let i=0;i<2;i++){let y=i?18:3;plate(g,'split_claw_'+i,'forge',[[291,15],[322,18],[322,31],[315,46],[302,59],[291,65],[285,62],[296,49],[303,35],[301,24]],11,y,1.5);}
 // Two claw branches separated by a real slot along the thickness axis.
 socket(g,'GRIP',[57,16,0]);socket(g,'WORK_HEAD',[310,16,-65]);break;}
 case 'AdjustableWrench':{
 flat(250);let body=plate(g,'forged_handle','chrome',[[0,-9],[8,-13],[70,-11],[128,-10],[164,-17],[180,-22],[205,-20],[215,-8],[211,8],[194,23],[174,22],[154,15],[72,11],[9,13],[0,9]],11,2,1.4);
 // Suspension hole is a genuine annulus at the butt end, attached via a small neck.
 body.geometry=plateGeo([[12,-11],[70,-11],[128,-10],[164,-17],[180,-22],[205,-20],[215,-8],[211,8],[194,23],[174,22],[154,15],[72,11],[12,11]],11,1.4);ring(g,'hanging_eye','chrome',12,5.5,11,12,2,0,n);
 plate(g,'fixed_jaw','steel',[[174,10],[195,12],[214,17],[249,17],[250,27],[239,36],[218,34],[194,28],[175,22]],15,0,1);
 plate(g,'jaw_guide','forge',[[184,-15],[218,-15],[219,-4],[185,-4]],9,3,.5);
 let jaw=pivot(g,'jaw_slide',[0,0,0]);plate(jaw,'moveable_jaw','steel',[[197,-16],[219,-18],[237,-16],[250,-12],[250,-3],[220,-3],[208,-6],[197,-7]],13,1,1);
 let wheel=pivot(g,'worm_wheel',[198,7.5,-7]);zshaft(wheel,'adjuster','darksteel',[[7,-6],[7,6]],n,0,0,0);if(lod<2)addThread(wheel,'worm_helix','contactSteel',6.95,7.5,-5,5,2.5,lod===0?20:10,[0,0,0],[0,-PI/2,0]);
 socket(g,'GRIP',[77,7.5,0]);socket(g,'JAW',[237,7.5,7]);break;}
 case 'FlatheadScrewdriver':case 'PhillipsScrewdriver':{
 let ph=id.includes('Phillips'),L=ph?220:200,H=ph?105:94,R=ph?16:15;flat(L);grip(g,'handle',0,R,0,H,R,n,'yellow');xshaft(g,'steel_shaft','chrome',[[4.8,H-2],[4,H+5],[3,L-14]],n,0,R,0);
 if(ph){xshaft(g,'tapered_tip','steel',[[3,L-14],[2.6,L-5],[.9,L]],n,0,R,0);for(let j=0;j<4;j++){let a=j*PI/2;let p=P(g,'cross_flute_'+j,[L-10,R,0],[a,0,0]);plate(p,'cross_tip','edge',[[0,-1],[7,-1],[10,-.4],[10,.4],[7,1],[0,1]],1,-.5,.12);}}
 else plate(g,'flat_tip','edge',[[L-14,-3],[L-6,-3],[L,-3],[L,3],[L-6,3],[L-14,3]],1.8,R-.9,.25);
 socket(g,'GRIP',[H*.48,R,0]);socket(g,'TIP',[L,R,0]);break;}
 case 'CombinationPliers':{
 flat(200);for(let side of [-1,1]){let p=P(g,side===1?'hinge_A':'hinge_B',[142,0,0]);shapedPliersHalf(p,side,n,lod);}
 // Interleaved forged halves are separated by a small running clearance at the lap joint.
 ring(g,'pivot_bushing','greaseSteel',9.7,5.3,.38,142,9.78,0,n);
 rivet(g,'pivot_cap_top',8.6,1.05,n,[142,18.98,0]);rivet(g,'pivot_cap_bottom',8.4,.7,n,[142,.8,0],[PI,0,0]);
 if(lod<2){ring(g,'pivot_machined_edge','contactSteel',7.15,6.92,.23,142,19.9,0,n);}
 socket(g,'PIVOT',[142,10,0]);break;}
 case 'GardenShears':{
 let garden=id.includes('Shears'),L=garden?550:200,piv=garden?370:142,tail=garden?-370:-142,tip=L-piv,hh=garden?30:20,half=garden?13:8,handleWidth=garden?32.5:28.5;flat(L);
 for(let side of [-1,1]){let p=P(g,side===1?'hinge_A':'hinge_B',[piv,0,0]);let mir=a=>a.map(([x,z])=>[x,z*side]);let y=side===1?hh/2:0.4;
 if(garden){plate(p,'continuous_blade_tang','forge',mir([[tail+5,handleWidth-15],[-130,5],[-30,1],[-9,-9],[14,-9],[65,-9],[tip-28,-18],[tip,-12],[tip,-5],[tip-30,2],[65,6],[14,10],[-8,12],[-30,13],[-130,15],[tail+10,handleWidth-2]]),half,y,1.0);plate(p,'blade_face','edge',mir([[18,-7],[65,-7],[tip-28,-17],[tip,-12],[tip,-5],[tip-30,1],[65,5],[18,7]]),2,Math.min(hh-2.15,y+half+.12),.3);}
 else{plate(p,'forged_half','forge',mir([[tail+3,handleWidth-17],[-90,5],[-40,2],[-12,-6],[0,-10],[14,-11],[tip-9,-15],[tip,-11],[tip,-5],[tip-9,0],[14,5],[0,12],[-12,12],[-40,12],[-90,16],[tail+8,handleWidth-2]]),half,y,.8);plate(p,'jaw_face','steel',mir([[14,-9],[tip-9,-14],[tip,-11],[tip,-5],[tip-9,-.2],[14,4]]),3,Math.min(hh-2.15,y+half+.12),.3);if(lod===0)for(let k=0;k<6;k++){let x=18+k*5;plate(p,'serration'+k,'darksteel',mir([[x,-6-k*.8],[x+1.7,-6-k*.8],[x+1.7,-9-k*.8],[x,-9-k*.8]]),.35,Math.min(hh-.4,y+half+3.25),0);}}
 let coords=mir([[tail,handleWidth-11],[tail+5,handleWidth-17],[tail+25,handleWidth-15],[-(garden?100:43),garden?7:5],[-(garden?70:34),garden?6:5],[-(garden?68:35),garden?16:14],[-(garden?100:50),garden?19:16],[tail+24,handleWidth],[tail+8,handleWidth]]);plate(p,'ergonomic_overmold',garden?'green':'yellow',coords,hh-2,1,Math.min(3,hh*.13));let rib=mir([[tail+6,handleWidth-9],[tail+15,handleWidth-12],[-(garden?110:52),garden?10:9],[-(garden?95:49),garden?14:14],[tail+17,handleWidth-2],[tail+7,handleWidth-2]]);plate(p,'rubber_inset','rubber',rib,.9,hh-1.35,.15);socket(p,'GRIP_'+side,[tail*.68,hh/2,side*(handleWidth-8)]);}
 rivet(g,'pivot_rivet_bottom',10,1.2,n,[piv,.7,0],[PI,0,0]);ring(g,'pivot_washer','greaseSteel',9.4,4.5,.8,piv,hh-.2,0,n);driveHead(g,'pivot_recessed_bolt',6.5,1.9,n,[piv,hh+.6,0],[0,0,0],'hex');socket(g,'PIVOT',[piv,hh/2,0]);break;}
 case 'RatchetWrench':{
 flat(250);grip(g,'ratchet_grip',0,11,0,111,11,n,'yellow');xshaft(g,'extension_shank','chrome',[[6,109],[7,124],[7,202],[10,218]],n,0,11,0);plate(g,'ratchet_head','chrome',Array.from({length:n},(_,j)=>[228+22*Math.cos(j*TAU/n),22*Math.sin(j*TAU/n)]),12,5,1.8);let drive=P(g,'drive_pivot',[228,17.4,0]);cyl(drive,'drive_face','darksteel',15,2.2,0,0,0,n);box(drive,'square_drive','chrome',12.7,7,12.7,0,2.2,0,.6,s);let selector=P(g,'reverse_selector',[228,4.7,0]);box(selector,'selector','black',14,3,5,0,-3,5,.8,s);for(let sz of sizes){let p=P(drive,'installed_socket_'+sz,[0,2.45,0]);makeSocket(p,sz,n,lod);p.visible=false;}socket(drive,'DRIVE',[0,9.2,0]);socket(g,'GRIP',[60,11,0]);break;}
 case 'SocketSet':{
 box(g,'organizer_rail','black',270,6,42,0,0,0,3,s);for(let j=0;j<sizes.length;j++){let p=P(g,'socket_'+sizes[j],[-120+j*29,6,0]);makeSocket(p,sizes[j],n,lod);}break;}
 case 'HandSaw':{
 flat(500);const pts=[[83,56],[470,12],[500,-12],[500,-35]];const teeth=[88,44,15][lod];for(let j=0;j<teeth;j++){let x=500-j*403/teeth;pts.push([x-403/teeth*.68,-35-(j/teeth)*20+3],[x-403/teeth,-35-(j+1)/teeth*20]);}pts.push([83,-55]);plate(g,'tapered_saw_blade','steel',pts,1.3,12.6,0);ringRect(g,'handle_loop','yellow',110,130,24,15,22,55,1,0,s);let inner=G.roundedRing(79,99,12,0,s);let path=[...inner,inner[0]].map(([x,y,z])=>[x+55,13,z]);tube(g,'inner_rubber_grip','rubber',path,4,Math.max(6,n/2|0),1,true);for(let z of [-31,31]){rivet(g,'mounting_rivet_'+z,5,1.8,n,[96,24.8,z]);rivet(g,'rear_rivet_'+z,5,1.1,n,[96,1,z],[PI,0,0]);}socket(g,'GRIP',[19,13,0]);break;}
 case 'MeasuringTape':{
 // Axial shell faces separated along Z; the exit slot is a narrow molded tunnel.
 box(g,'main_rubber_housing','rubber',80,70,34,0,0,0,12,s);for(let side of [-1,1]){box(g,'yellow_face_'+side,'yellow',71,62,3,0,4,side*18.5,1.2,s);box(g,'black_badge_'+side,'black',50,43,1.1,0,13,side*20.1,.5,s);}box(g,'top_lock_track','black',22,3,18,20,67,0,1,s);let lock=P(g,'lock_slide',[20,68,0]);box(lock,'lock_button','yellow',15,3,16,0,0,0,1,s);
 box(g,'tape_exit_upper','black',5,4,28,37.5,15,0,.6,s);box(g,'tape_exit_lower','black',5,4,28,37.5,5,0,.6,s);box(g,'tape_exit_side_l','black',5,6,2,37.5,9,-13,.4,s);box(g,'tape_exit_side_r','black',5,6,2,37.5,9,13,.4,s);
 let tape=P(g,'tape_extension',[40,10.5,0]);let pp=[],uu=[],ii=[];let segs=500;for(let k=0;k<=segs;k++)for(let j=0;j<5;j++){let z=-12.5+j*6.25;pp.push(k*10,.95*(1-(z/12.5)**2),z);uu.push(k/segs,j/4);}for(let k=0;k<segs;k++)for(let j=0;j<4;j++){let a=k*5+j,b=a+5;ii.push(a,a+1,b+1,a,b+1,b);}let bl=mesh(tape,'measuring_blade','tapeMarks',G.finish(pp,ii,uu));bl.tapeBlade=true;let hook=P(tape,'tape_hook',[0,0,0]);box(hook,'end_hook','steel',2,10,25,1,-7,0,.5,s);box(hook,'hook_flange','chrome',7,1.1,24,-2,.9,0,.25,s);tube(g,'belt_clip','steel',[[-21,21,-21],[-18,45,-24],[13,45,-25],[18,32,-24]],2.3,8,.65);socket(g,'BLADE_EXIT',[40,10.5,0]);socket(g,'GRIP',[0,35,0]);break;}
 case 'SpiritLevel':{
 let p=P(g,'level_orientation',[0,30,0]);let body=P(p,'level_body',[0,-30,0]);
 box(body,'lower_rail','yellow',380,12,24,0,0,0,1.5,s);box(body,'upper_rail','yellow',380,12,24,0,48,0,1.5,s);
 let windows=[[-132,39,PI/2],[0,76,0],[132,39,PI/4]],last=-190;for(let [x,w,a] of windows){let l=x-w/2,r=x+w/2;if(l>last)box(body,'web_'+x,'yellow',l-last,36,24,(last+l)/2,12,0,.7,s);let vg=P(body,'vial_'+x,[x,30,0],[0,0,a]);ring(vg,'viewing_ring_front','rubber',13,11,1.7,0,0,11.8,n,[PI/2,0,0]);ring(vg,'viewing_ring_rear','rubber',13,11,1.7,0,0,-13.5,n,[PI/2,0,0]); // side-view aperture holds an independently oriented horizontal capsule
 let capsule=P(vg,'tube_axis',[0,0,0],[0,PI/2,0]);zshaft(capsule,'fluid_tube','vial',[[5,-15],[5,15]],n,0,0,0);let b=P(capsule,'bubble_'+x,[0,0,0]);zshaft(b,'air_bubble','bubble',[[2.8,-3],[4.1,-1.4],[4.1,1.4],[2.8,3]],n,0,0,0);for(let z of [-5,5])ring(capsule,'vial_mark_'+z,'darksteel',5.1,4.9,.5,0,0,z,n,[PI/2,0,0]);last=r;}
 if(last<190)box(body,'end_web','yellow',190-last,36,24,(190+last)/2,12,0,.7,s);for(let x of [-195,195])box(body,'rubber_end','rubber',10,60,24,x,0,0,1,s);socket(body,'SUPPORT',[0,0,0]);socket(body,'GRIP',[65,30,0]);break;}
 case 'CordlessDrill':{
 const motor=P(g,'motor',[0,182,0]);
 const profile=[[29,-90],[33.6,-85],[37.1,-67],[37.5,-61],[37.5,-25],[35.2,-12],[33,-5],[29,6],[25,17],[24,25]];
 ventedMotor(motor,profile,n,lod);
 zshaft(motor,'rear_rubber_cap','rubber',[[22,-100],[26.5,-98],[28.2,-95],[29,-90.35]],n,0,0,0);
 zshaft(motor,'rear_case_gasket','recess',[[29,-90.35],[29,-90]],n,0,0,0);
 zshaft(motor,'machined_gearcase','darksteel',[[23.9,25.4],[25.4,27],[25.4,29.8]],n,0,0,0);
 // Continuous loft, split by material rather than stacking rubber slabs on plastic.
 let gripRings=[],rows=[[40,50,50,-29],[44,52,52,-29],[51,49,49,-31],[63,43,44,-36],[77,38,40,-40],[92,37,39,-42],[107,38,40,-44],[121,39,43,-46],[137,42,49,-48],[151,49,58,-49],[163,53,65,-49],[173,55,67,-49]];
 if(lod===1)rows=rows.filter((v,i)=>i%2===0||i===rows.length-1);if(lod===2)rows=rows.filter((v,i)=>i%3===0||i===rows.length-1);
 for(let [y,w,d,z] of rows)gripRings.push(G.roundedRing(w,d,Math.min(w,d)*.43,y,s).map(a=>[a[0],a[1],a[2]+z]));
 splitSurface(g,'contoured_pistol_grip',G.loft(gripRings),(c,no)=>{let center=rows.reduce((a,b)=>Math.abs(a[0]-c[1])<Math.abs(b[0]-c[1])?a:b)[3];return c[1]>52&&c[1]<153&&(c[2]<center+1&&Math.abs(no[1])<.88)?'rubber':'yellow';},(gripRings.length-1)*gripRings[0].length*6);
 // Small molded finger guards and textured rear contact patch, integrated into the grip profile.
 if(lod<2)for(let j=0;j<(lod===0?5:3);j++){let y=72+j*(lod===0?12:24);let row=rows.reduce((a,b)=>Math.abs(a[0]-y)<Math.abs(b[0]-y)?a:b);let z=row[3]-row[2]/2+.8;box(g,'backstrap_rib_'+j,'gripEdge',13,2.3,1.2,0,y,z,.55,2);}
 // Case assembly screws sit below the maximum shell envelope, away from the vents.
 if(lod<2)for(let side of [-1,1])for(let [z,y] of [[-86,0],[-14,0],[8,0]]){let r=motorRadius(profile,z),x=side*(r-.8);driveHead(motor,'motor_case_screw_'+side+'_'+z,2.6,1.0,n,[x,y,z],[0,0,-side*PI/2],'cross','fastenerSteel');}
 let torque=P(motor,'torque_ring',[0,0,0]);zshaft(torque,'indexed_torque_ring','rubber',[[25.5,30.2],[27,32],[27,51.5],[23,57.6]],n,0,0,0);
 for(let j=0;j<(lod===0?12:lod===1?6:0);j++){let a=j*TAU/(lod===0?12:6),p=P(torque,'torque_index_'+j,[26.55*Math.cos(a),26.55*Math.sin(a),41],[0,0,a]);box(p,'index_rib','knurl',1.8,5.5,12,0,-2.75,0,.45,s);let q=P(torque,'mark_'+j,[26.8*Math.cos(a),26.8*Math.sin(a),48],[0,0,a]);box(q,'index_mark','white',.6,1.4,3,0,-.7,0,.15,1);}
 let chuck=P(motor,'chuck_pivot',[0,0,58]);zshaft(chuck,'chuck_hollow','knurl',[[22,0],[24,4],[23,13],[19,25],[13,38],[11,42],[5,42],[5,7],[14,7],[22,0]],n,0,0,0,{capStart:false,capEnd:false});
 if(lod<2){for(let j=0;j<(lod===0?16:8);j++){let a=j*TAU/(lod===0?16:8);let p=P(chuck,'molded_chuck_flute_'+j,[22.8*Math.cos(a),22.8*Math.sin(a),8],[0,0,a]);box(p,'flute','darksteel',1.1,4.2,9,0,-2.1,0,.34,2);}for(let j=0;j<3;j++){let a=j*TAU/3,p=P(chuck,'recessed_jaw_'+j,[0,0,0],[0,0,a]);box(p,'jaw_insert','contactSteel',1.15,3.2,6,4.15,-1.6,36,.27,2);}}
 curvedMotorLabel(motor,profile,n);
 for(let i=1;i<=3;i++){let bit=P(chuck,'bit_'+i,[0,0,39],[PI/2,0,0]);makeBit(bit,n,lod,i);bit.visible=false;}socket(chuck,'BIT',[0,0,42]);
 let tr=P(g,'trigger',[0,130,-6]);box(tr,'trigger_control','black',20,25,12,0,0,0,4,s);if(lod<2)for(let y of [135,141,147])box(tr,'trigger_groove_'+y,'gripEdge',12,1.1,1.1,0,y-130,5.6,.3,2);
 box(g,'direction_switch','black',59,7,13,0,153,-18,2,s);box(g,'work_light_bezel','recess',19,6,8,0,143,1,1.2,s);box(g,'work_light','glass',14,3.8,2,0,144,5.3,.8,s);
 box(g,'mount_shoe','yellow',69,9,93,0,37,-31,3,s);
 let pack=P(g,'battery_slide',[0,0,-26]);makeBattery(pack,n,s,lod);socket(g,'BATTERY_MOUNT',[0,39,-26]);socket(g,'GRIP',[0,93,-39]);break;}
 case 'Toolbox':{
 shell(g,'base_shell','black',460,181,240,[0,0,0],{wall:5,r:12,taper:5,s});
 let inner=P(g,'base_inside');box(inner,'base_non_slip_liner','liner',431,1.2,211,0,5.15,0,4,s);
 for(let side of [-1,1]){box(inner,'tray_support_ledge_'+side,'caseRib',9,7,202,side*218,123,0,1.4,s);for(let x of [-184,-92,92,184])box(inner,'external_rib_'+x+'_'+side,'caseRib',10,122,3.2,x,18,side*118.25,1.2,s);}
 for(let x of [-210,210])for(let z of [-94,94]){box(g,'reinforced_corner_'+x+'_'+z,'dustPlastic',17,55,18,x,3,z,4,s);box(g,'foot_pad_'+x+'_'+z,'rubber',34,2.5,26,x,0,z,3,s);}
 ringRect(g,'reinforced_rim','caseRib',461,241,7.5,5.8,12,0,173,0,s);
 let lid=P(g,'lid_pivot',[0,181,-120]);shell(lid,'hollow_lid','black',460,41,240,[0,41,120],{wall:4,r:11,taper:2,s},[PI,0,0]);
 // Raised molded rails give the lid an industrial ribbed silhouette and frame the handle recess.
 for(let x of [-192,-154,154,192])box(lid,'lid_structural_rib_'+x,'caseRib',15,3.4,184,x,40.7,120,1.5,s);
 for(let z of [28,83,205]){box(lid,'lid_cross_rib_'+z,'caseRib',290,3.2,8,0,40.8,z,1.2,s);}
 for(let x of [-115,115])box(lid,'handle_recess_side_'+x,'dustPlastic',17,2.1,84,x,40.7,128,2,s);
 if(lod<2){for(let x of [-155,155]){box(lid,'inner_lid_stiffener_'+x,'caseRib',12,4,171,x,32,120,1,s);for(let z of [43,198])driveHead(lid,'lid_screw_'+x+'_'+z,3.1,1.15,n,[x,41,z],[0,0,0],'cross');}}
 for(let x of [-174,174]){let baseH=P(g,'base_hinge_'+x,[x,181,-120]);box(baseH,'hinge_lower_leaf','caseRib',43,19,7,0,-19,-.6,2,s);cyl(baseH,'pin','contactSteel',4.4,45,-22.5,0,0,n,[0,0,-PI/2]);
 let lidH=P(lid,'lid_hinge_'+x,[x,0,0]);box(lidH,'hinge_upper_leaf','caseRib',25,12,7,0,1,0,1.5,s);ring(lidH,'hinge_knuckle','darksteel',6,4.6,23,-11.5,0,0,n,[0,0,-PI/2]);if(lod<2)for(let dx of [-13,13])driveHead(baseH,'hinge_screw_'+dx,2.5,1.0,n,[dx,-10,-4.2],[ -PI/2,0,0]);}
 for(let side of [-1,1]){let x=side*145,mount=P(g,'fixed_latch_mount_'+side,[x,163,120.4]);box(mount,'mounting_bracket','caseRib',36,18,5.6,0,-15,.4,2,s);cyl(mount,'fixed_hinge_pin','contactSteel',2.9,33,-16.5,0,2.4,n,[0,0,-PI/2]);
 let l=P(g,side<0?'latch_left':'latch_right',[x,163,122.8]);box(l,'red_lever','red',30,28,6,0,.6,1.2,2,s);box(l,'latch_thumb_relief','rubber',23,5,3.2,0,8,4.5,1,s);box(l,'latch_hook','darksteel',24,4,5,0,25.8,-.8,1,s);box(lid,'lid_latch_keeper_'+side,'caseRib',31,8,5,x,5.5,240.4,1,s);
 if(lod<2)for(let dx of [-10,10])driveHead(mount,'mounting_screw_'+dx,2.5,.9,n,[dx,-7,3.4],[PI/2,0,0]);}
 let handle=P(lid,'handle_pivot',[0,41,120]);tube(handle,'folding_handle','red',[[-74,0,1],[-74,0,27],[-69,0,35],[-60,0,40],[60,0,40],[69,0,35],[74,0,27],[74,0,1]],4.5,f,1);
 tube(handle,'handle_grip_overmold','rubber',[[-49,0,40],[49,0,40]],4.75,f);
 for(let x of [-74,74]){box(lid,'handle_mount','caseRib',19,5,20,x,38,120,2,s);if(lod<2)rivet(lid,'handle_pin_'+x,2.8,.9,n,[x,43.05,120]);}
 let tray=P(g,'organizer_tray',[0,130,0]);makeOrganizer(tray,n,s,lod);
 let upper=P(tray,'upper_contents',[0,3.85,0]);
 addAsset(upper,'RatchetWrench','stored_ratchet',[-82,0,-55]);for(let [sz,x] of [[10,68],[13,99],[17,132],[21,169]])addAsset(upper,'Socket_'+sz,'stored_socket_'+sz,[x,0,-54]);
 addAsset(upper,'PhillipsScrewdriver','cross_driver',[-100,0,29]);addAsset(upper,'FlatheadScrewdriver','flat_driver',[-102,0,77]);addAsset(upper,'UtilityKnife','utility_knife',[120,0,56]);
 let lower=P(g,'lower_contents',[0,6.5,0]);
 addAsset(lower,'ClawHammer','stored_hammer',[-42,0,-42]);addAsset(lower,'AdjustableWrench','stored_wrench',[-68,0,72]);addAsset(lower,'CombinationPliers','stored_pliers',[174,.2,0],[0,PI/2,0]);addAsset(lower,'MeasuringTape','stored_tape',[101,20.8,30.5],[PI/2,0,0]);
 socket(handle,'CARRY_HANDLE',[0,0,40]);socket(g,'STORAGE',[0,6.5,0]);socket(tray,'ORGANIZER',[0,3.8,0]);break;}
 case 'FClamp':{
 flat(300);box(g,'steel_rail','steel',300,11,12,150,7.5,-54,1,s);plate(g,'fixed_jaw','darksteel',[[277,-60],[300,-60],[300,52],[293,60],[277,60],[270,49],[277,35]],24,1,.8);box(g,'fixed_pad','rubber',5,24,32,269.5,1,41,1,s);
 let slide=P(g,'sliding_jaw',[50,0,0]);plate(slide,'jaw_arm','darksteel',[[0,-60],[26,-60],[26,46],[20,60],[0,60],[-6,46],[0,32]],24,1,1);let screw=P(slide,'screw_slide',[0,13,42]);xshaft(screw,'threaded_rod','steel',[[5,-43],[5,68]],n,0,0,0);if(lod<2)addThread(screw,'visual_helix','contactSteel',4.95,5.6,-17,38,5,lod===0?16:8);let knob=P(screw,'adjustment_handle',[-40,0,0]);xshaft(knob,'red_handle','red',[[8,-35],[12,-30],[12,-7],[8,0]],n,0,0,0);cyl(screw,'pressure_pad','steel',14,5,66,0,0,n,[0,0,-PI/2]);socket(g,'FIXED_JAW',[266,13,42]);socket(slide,'MOVABLE_JAW',[71,13,42]);break;}
 case 'PaintRoller':case 'RollerFrame':{
 makeRollerFrame(g,n,s,lod);let sleeve=P(g,'roller_pivot',[0,256,0]);if(id==='TOOL_PaintRoller'){makeSleeve(sleeve,n,lod,'foam');let stain=P(sleeve,'stained_sleeve');makeSleeve(stain,n,lod,'paintfoam');stain.visible=false;}socket(g,'GRIP',[-48,49,0]);socket(sleeve,'SLEEVE_AXIS',[0,0,0]);break;}
 case 'UtilityKnife':{
 flat(160);plate(g,'molded_shell','yellow',[[0,-9],[5,-15],[110,-17],[140,-13],[160,-6],[160,5],[140,12],[55,15],[9,13],[0,8]],18,0,2);plate(g,'rubber_grip','rubber',[[8,-8],[14,-11],[70,-13],[104,-11],[121,-7],[119,6],[78,10],[18,10],[8,6]],1.2,17.55,.3);let blade=P(g,'blade_slide',[0,0,0]);plate(blade,'retractable_visual','steel',[[124,-4],[156,-4],[160,0],[154,5],[124,5]],1,8.5,.15);box(g,'slider_track','black',38,1.2,7,115,18.1,0,.4,s);let slider=P(g,'blade_slider',[115,19.3,0]);box(slider,'thumb_slider','black',15,3,10,0,0,0,1,s);socket(g,'GRIP',[52,9,0]);break;}
 case 'PuttyScraper':{
 flat(190);grip(g,'scraper_grip',0,12,0,110,12,n,'yellow');plate(g,'thin_scraper','steel',[[104,-8],[125,-11],[149,-37.5],[190,-37.5],[190,37.5],[149,37.5],[125,11],[104,8]],1.8,11.1,.25);socket(g,'GRIP',[48,12,0]);break;}
 case 'Nail':{flat(52);xshaft(g,'cold_formed_nail','fastenerSteel',[[2.7,1.4],[1.45,2],[1.35,45],[.12,52]],n,0,3,0);rivet(g,'flat_nail_head',3,1.55,n,[1.55,3,0],[0,0,PI/2]);if(lod===0)for(let j=0;j<3;j++)ring(g,'shank_mark_'+j,'contactSteel',1.48,1.37,.55,4+j*1.45,3,0,n,[0,0,-PI/2]);break;}
 case 'Screw':{flat(43);xshaft(g,'tapered_screw_core','phosphate',[[3.25,2.6],[2.0,6],[2.0,38.5],[.1,43]],n,0,4,0);driveHead(g,'recessed_screw_head',4,2.7,n,[2.7,4,0],[0,0,PI/2],'cross');if(lod<2)addThread(g,'continuous_helical_thread','fastenerSteel',1.96,2.85,7,37.8,3.35,lod===0?20:9,[0,4,0]);else xshaft(g,'low_detail_thread_profile','fastenerSteel',[[2.55,7],[2.55,37.8],[.8,41]],n,0,4,0);break;}
 case 'FastenerBox':{
 shell(g,'translucent_bin','glass',160,51,100,[0,0,0],{wall:2.4,r:6,s});let insert=P(g,'divider_insert',[0,2.7,0]);makeInsert(insert,s);let lid=P(g,'lid_pivot',[0,51,-50]);shell(lid,'lid','glass',160,9,100,[0,9,50],{wall:1.8,r:6,s},[PI,0,0]);let content=P(g,'fastener_contents',[0,4,0]);for(let j=0;j<(lod===0?18:lod===1?12:6);j++){let col=j%3,row=(j/3|0)%2,layer=j/6|0;let p=addAsset(content,j%2?'Screw':'Nail','fastener_'+j,[-50+col*50,layer*8,-24+row*48],[0,(j%2?1:-1)*PI/4+(layer-1)*.07,0]);p.fastenerIndex=j;}break;}
 case 'RepairTapeRoll':{
 ring(g,'cardboard_core','paper',33,27,48,0,0,0,n);let roll=P(g,'tape_roll');for(let k=1;k<=5;k++){let q=P(roll,'fullness_'+k);ring(q,'wound_tape','blue',33.2+21.8*k/5,33.12,48,0,0,0,n);q.visible=k===5;}break;}
 case 'SandpaperSheet':{box(g,'paper_backing','paper',230,.55,280,0,0,0,.08,s);box(g,'abrasive_face','abrasive',230,.6,280,0,.56,0,.08,s);break;}
 case 'SealantCartridge':{
 lathe(g,'cartridge','white',[[22,0],[25,2],[25,206],[23,211],[11,214],[11,219]],n);ring(g,'red_end_band','red',25.18,25.04,15,0,7,0,n);mesh(g,'printed_label','labelSeal',G.wrapLabel(25,142,4.5,n,.22),[0,40,0]);lathe(g,'generic_nozzle','white',[[10,218],[10,225],[6,233],[2.3,305]],n);break;}
 case 'PaintTray':case 'PaintTrayLiner':{
 let linerOnly=id.endsWith('Liner');let scale=linerOnly?.965:1;makePaintTray(g,n,s,lod,scale,linerOnly?'white':'black');if(!linerOnly){let p=P(g,'tray_liner',[0,2.8,0]);makePaintTray(p,n,s,lod,.965,'white');p.visible=false;let fill=P(g,'paint_surface',[0,5,53]);box(fill,'liquid_visual','paint',294,1,128,0,0,0,.45,s);fill.visible=false;}break;}
 case 'RollerRefill':makeSleeve(P(g,'sleeve',[0,24,0]),n,lod,'foam');break;
 case 'SocketExtension':flat(125);xshaft(g,'extension','chrome',[[8,0],[8,14],[5,17],[5,101],[7,104],[7,120]],n,0,8,0);box(g,'square_tip','chrome',5,12.7,12.7,122.5,1.65,0,.6,s);break;
 case 'DrillBit':makeBit(g,n,lod,1);break;
 case 'DrillBattery':makeBattery(g,n,s,lod);break;
 case 'DrillCharger':{
 box(g,'charger_base','black',140,20,145,0,0,0,5,s);box(g,'charger_slot','darksteel',90,15,118,0,20,-7,3,s);for(let x of [-36,36])box(g,'mount_rail_'+x,'yellow',6,9,101,x,35,-7,1,s);box(g,'status_light','led',11,2,5,50,20,47,.5,s);let p=P(g,'charger_pack',[0,37,-7]);makeBattery(p,n,s,lod);tube(g,'power_cable','rubber',[[0,11,-72],[0,11,-100],[14,8,-131],[45,5,-155],[65,5,-177]],2,f);break;}
 case 'ToolboxOrganizer':makeOrganizer(g,n,s,lod);break;
 case 'FastenerInsert':makeInsert(g,s);break;
 case 'ScrewdriverRack':{
 box(g,'rack_base','darksteel',300,11,65,0,0,0,2,s);box(g,'rack_rear','black',300,54,8,0,11,-28,2,s);for(let j=0;j<7;j++)ring(g,'driver_socket_'+j,'steel',7,4.5,5,-126+j*42,54,0,n);break;}
 case 'RollerInsert':for(let j=0;j<7;j++)box(g,'ramp_rib_'+j,'black',296,2,4,0,2+j*2,-100+j*32,.5,s);break;
 case 'GripRubber':flat(115);grip(g,'sample',0,15.5,0,115,15.5,n,'yellow');break;
 case 'GripWood':flat(270);xshaft(g,'wooden_handle','wood',[[10,0],[14,12],[15,38],[12,99],[10,205],[9,270]],n,0,15,0);break;
 case 'GripKnurled':flat(100);xshaft(g,'knurled_shaft','steel',[[9,0],[11.5,5],[11.5,95],[9,100]],n,0,11.5,0);break;
 case 'GripABS':flat(110);grip(g,'sample',0,14,0,110,14,n,'black','none');break;
 case 'RepairSupplies':{
 const layout=[['UtilityKnife',-280,-190],['PuttyScraper',-280,-112],['FastenerBox',-260,25],['RepairTapeRoll',-82,-183],['SandpaperSheet',239,30],['SealantCartridge',-304,152],['PaintTray',-30,50],['RollerRefill',205,-165]];layout.forEach(([k,x,z])=>addAsset(g,k,k,[x,0,z]));break;}
 default:if(id.startsWith('TOOL_Socket_'))makeSocket(g,+id.split('_').at(-1),n,lod);else throw Error(id);
 }
 socket(root,'GROUND',[0,0,0]);const raw=root;cache.set(key,raw);return raw;
}
function cloneRaw(n){return {...n,position:n.position.slice(),rotation:n.rotation.slice(),children:n.children.map(cloneRaw)};}
function makeBattery(g,n,s,lod){
 box(g,'battery_base','black',75,24.6,108,0,0,0,4,s);box(g,'battery_case_joint','recess',72.6,1,104.4,0,24.6,0,2,s);box(g,'battery_upper','yellow',70,12,101,0,25.6,0,3,s);
 for(let x of [-24,24]){box(g,'slide_rail_'+x,'darksteel',7,2.4,83,x,37.6,0,.7,s);box(g,'rail_edge_'+x,'contactSteel',4.6,.65,71,x,39.9,-1,.25,2);}
 box(g,'release_recess','recess',35,10,7.2,0,25,-52.5,2,s);box(g,'release_button','red',30,7,4.4,0,26.6,-56.5,1.4,s);
 mesh(g,'battery_label','labelBattery',G.labelPlane(42,12),[0,12,54.25]);
 if(lod<2){for(let side of [-1,1]){for(let z of [-33,-19,-5,9,23]){let q=P(g,'battery_side_grip_'+side+'_'+z,[side*36.7,9,z],[0,0,-side*PI/2]);box(q,'molded_rib','gripEdge',13,1.05,3,0,0,0,.4,2);}for(let z of [-37,37])driveHead(g,'battery_screw_'+side+'_'+z,2.4,1.1,n,[side*26,.85,z],[PI,0,0]);}for(let j=0;j<4;j++)box(g,'recessed_contact_'+j,'copper',4.1,1.15,8,-10+j*6.5,37.7,-32,.3,2);for(let j=0;j<3;j++)box(g,'charge_indicator_'+j,j===0?'led':'recess',4.1,1.2,4,-5+j*5,34.8,47,.4,2);}
}
function makeBit(g,n,lod,type=1){lathe(g,'visual_bit','steel',type===2?[[3.7,0],[3.7,10],[2.8,13],[2.8,55],[1,65]]:type===3?[[3.7,0],[3.7,12],[3.7,46],[1.6,56]]:[[3.7,0],[3.7,10],[2.5,13],[2.5,73],[.8,90]],n);if(lod===0&&type===1)for(let k=0;k<2;k++){let path=Array.from({length:24},(_,j)=>{let a=k*PI+j*.68;return [2.45*Math.cos(a),18+j*2.3,2.45*Math.sin(a)]});tube(g,'visual_flute_'+k,'darksteel',path,.35,6);}}
function makeOrganizer(g,n,s,lod){
 shell(g,'tray_shell','darksteel',434,43,214,[0,0,0],{wall:3,r:8,s});
 box(g,'organizer_grip_liner','liner',423,.65,203,0,3.12,0,4,s);
 box(g,'lengthwise_divider','black',425,29,3,0,3.8,0,.65,s);
 box(g,'transverse_divider','black',3,29,100,25,3.8,52,.65,s);
 // Low rails keep socket pieces separated without consuming usable tray depth.
 for(let x of [53,83,115,150,187])box(g,'socket_separator_'+x,'caseRib',2.5,9,32,x,3.8,-54,.6,s);
 for(let x of [-196,196])box(g,'lift_tab_'+x,'caseRib',24,3,27,x,39.5,0,2,s);
}
function makeInsert(g,s){box(g,'long_divider','white',150,43,2,0,0,0,.4,s);for(let x of [-25,25])for(let z of [-23,23])box(g,'short_divider_'+x+'_'+z,'white',2,43,44,x,0,z,.4,s);}
function makeRollerFrame(g,n,s,lod){let h=P(g,'roller_handle',[-48,0,0]);lathe(h,'handle_core','yellow',[[9,0],[12,7],[12,28],[10,75],[8,108],[6,118]],n);lathe(h,'rubber_grip','rubber',[[10.8,8],[11.3,16],[11.2,25],[9.7,75],[9.4,90]],n);tube(g,'bent_frame','steel',[[-48,116,0],[-48,161,0],[-51,176,0],[-108,183,0],[-121,196,0],[-121,244,0],[-115,256,0],[114,256,0]],3.8,[14,10,6][lod]);}
function makeSleeve(g,n,lod,mat){lathe(g,'sleeve_outer',''+mat,[[21,0],[24,2],[24,228],[21,230],[13,230],[13,0],[21,0]],n,[-115,0,0],[0,0,-PI/2],{capStart:false,capEnd:false});ring(g,'inner_core','white',12.9,5.5,230,-115,0,0,n,[0,0,-PI/2]);}
function makePaintTray(g,n,s,lod,scale,material){let w=320*scale,d=260*scale,h=60*scale,wall=3*scale;let outer=G.roundedRing(w,d,12*scale,h,s),base=G.roundedRing(w-12*scale,d-12*scale,10*scale,0,s),inTop=G.roundedRing(w-2*wall,d-2*wall,9*scale,h,s),inBot=G.roundedRing(w-14*scale,d-14*scale,7*scale,3*scale,s);mesh(g,'formed_tray_shell',material,G.loft([base,outer,inTop,inBot]));const ramp=G.finish([-148*scale,29*scale,-120*scale,148*scale,29*scale,-120*scale,148*scale,4*scale,-5*scale,-148*scale,4*scale,-5*scale],[0,2,1,0,3,2],[0,0,1,0,1,1,0,1]);mesh(g,'sloped_ramp',material,ramp);for(let j=0;j<(lod===0?8:lod===1?5:2);j++){let z=(-115+j*14)*scale;let y=(29-((z/scale+120)/115)*25)*scale;box(g,'ramp_tread_'+j,material,295*scale,1.8*scale,3*scale,0,y,z,.4,s);}}
function build(id,lod=0){let r=G.finalize(cloneRaw(buildRaw(id,lod)));function apply(n){for(let ch of n.children)apply(ch);if(catalog[n.name])setRawState(n,n.name,defaults(n.name));}apply(r);return r;}
function defaults(id){let d=catalog[id];return Object.fromEntries(Object.entries(d.controls).map(([k,v])=>[k,v.value]));}
function find(root,name){if(root.name===name)return root;for(const ch of root.children){const p=find(ch,name);if(p)return p;}return null;}
function setRawState(root,id,state){let node=(name)=>find(root,name),vis=(name,b)=>{let o=node(name);if(o)o.visible=!!b;},rot=(name,axis,v)=>{let o=node(name);if(o)o.rotation[axis]=v;},pos=(name,axis,v)=>{let o=node(name);if(o)o.position[axis]=v/1000;};
 switch(id){case 'TOOL_ClawHammer':vis('wood_handle',state.wood);vis('handle_core',!state.wood);vis('rubber_grip',!state.wood);break;
 case 'TOOL_AdjustableWrench':pos('jaw_slide',2,20-state.jaw);rot('worm_wheel',2,state.jaw*.22);break;
 case 'TOOL_CombinationPliers':case 'TOOL_GardenShears':rot('hinge_A',1,rad(state.hinge/2));rot('hinge_B',1,-rad(state.hinge/2));break;
 case 'TOOL_RatchetWrench':for(let s of sizes)vis('installed_socket_'+s,state.socket===s);rot('reverse_selector',1,state.reverse?PI:0);break;
 case 'TOOL_MeasuringTape':pos('lock_slide',0,state.lock?15:20);pos('tape_hook',0,state.extension*10);vis('measuring_blade',state.extension>0);node('measuring_blade').drawCount=state.extension*24;node('measuring_blade').visibleLength=state.extension*.01;break;
 case 'TOOL_SpiritLevel':rot('level_orientation',2,rad(state.tilt));for(const [x,a] of [[-132,PI/2],[0,0],[132,PI/4]])pos('bubble_'+x,2,Math.sin(rad(state.tilt)+a)*7);break;
 case 'TOOL_CordlessDrill':pos('battery_slide',2,state.battery?-26:-154);rot('torque_ring',2,rad(state.torque*30));pos('trigger',2,state.trigger?-8:-6);pos('direction_switch',0,state.reverse?-4:4);for(let i=1;i<=3;i++)vis('bit_'+i,state.bit===i);break;
 case 'TOOL_Toolbox':rot('latch_left',0,state.latchL?rad(70):0);rot('latch_right',0,state.latchR?rad(70):0);rot('lid_pivot',0,-rad(state.lid));rot('handle_pivot',0,-rad(state.handle));pos('organizer_tray',1,state.tray?130:0);pos('organizer_tray',0,state.tray?0:470);vis('upper_contents',state.stock);vis('lower_contents',state.stock);break;
 case 'TOOL_FClamp':pos('sliding_jaw',0,196-state.jaw);pos('screw_slide',0,state.screw);rot('adjustment_handle',0,state.screw*.5);break;
 case 'TOOL_PaintRoller':vis('sleeve_outer',state.sleeve&&!state.paint);vis('inner_core',state.sleeve&&!state.paint);vis('stained_sleeve',state.sleeve&&state.paint);break;
 case 'TOOL_UtilityKnife':pos('blade_slide',0,state.blade);pos('blade_slider',0,115+state.blade*.55);break;
 case 'TOOL_FastenerBox':rot('lid_pivot',0,-rad(state.lid));let c=node('fastener_contents');if(c)c.children.forEach((p,i)=>p.visible=i<c.children.length*state.quantity/100);break;
 case 'TOOL_RepairTapeRoll':for(let i=1;i<=5;i++)vis('fullness_'+i,Math.ceil(state.quantity/20)===i);break;
 case 'TOOL_PaintTray':vis('tray_liner',state.liner);vis('paint_surface',state.paint>0);pos('paint_surface',1,4+state.paint*.16+(state.liner?3:0));break;
 case 'TOOL_DrillCharger':vis('charger_pack',state.battery);break;}
}
function transition(id,state,key,value){const def=catalog[id]?.controls[key];if(!def||!Number.isFinite(value))return {ok:false,reason:'Unsupported control'};if(def.type==='select'&&!def.options.includes(value))return {ok:false,reason:'Unsupported option'};if(def.type!=='select'&&(value<def.min||value>def.max))return {ok:false,reason:'Out of range'};if(id==='TOOL_Toolbox'){if(key==='lid'&&value>0&&(!state.latchL||!state.latchR))return {ok:false,reason:'Release both latches first'};if((key==='latchL'||key==='latchR')&&value===0&&state.lid>0)return {ok:false,reason:'Close the lid first'};if(key==='tray'&&state.lid<50)return {ok:false,reason:'Open lid at least 50 degrees'};}
 if(id==='TOOL_MeasuringTape'&&key==='extension'&&state.lock)return {ok:false,reason:'Unlock the tape before extending'};
 if(id==='TOOL_FClamp'&&key==='screw'&&value>state.jaw)return {ok:false,reason:'Pad would meet fixed jaw'};
 let next={...state,[key]:value};if(id==='TOOL_FClamp'&&key==='jaw')next.screw=Math.min(next.screw,value);return {ok:true,state:next};}
return {catalog,M,build,defaults,transition,setRawState,find,cache,mm:v=>v*.001};
})();

/* Shared geometry, material and state adapters. Project Z Workshop R03. */
const W=WORKSHOP,G=GEOM,TAU=Math.PI*2,clamp=G.clamp;
const MAIN=Object.values(W.catalog).filter(d=>!d.component), ALL=Object.values(W.catalog);
function visibleNodes(root,fn){function f(n,p,q){if(n.visible===false)return;let a=G.add(p,G.rotate(n.position,q)),b=G.qmul(q,G.quaternion(n.rotation));if(n.geometry)fn(n,a,b);n.children.forEach(c=>f(c,a,b));}f(root,[0,0,0],[0,0,0,1]);}
function measure(raw){let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity],tris=0,meshes=0;visibleNodes(raw,(n,p,q)=>{let g=n.geometry,count=Math.min(g.index.length,n.drawCount??g.index.length);if(!count)return;tris+=count/3;meshes++;let v=g.position;if(n.tapeBlade&&n.visibleLength!==undefined){let limit=Math.min(v.length,(Math.ceil(n.visibleLength/.01)+1)*5*3);v=v.subarray(0,limit);}for(let i=0;i<v.length;i+=3){let x=G.add(p,G.rotate([v[i],v[i+1],v[i+2]],q));for(let k=0;k<3;k++){min[k]=Math.min(min[k],x[k]);max[k]=Math.max(max[k],x[k]);}}});if(!Number.isFinite(min[0]))min=max=[0,0,0];return {min,max,size:max.map((x,i)=>x-min[i]),center:max.map((x,i)=>(x+min[i])/2),tris,meshes};}
function validState(id,state){let d=W.catalog[id],out=W.defaults(id);for(const [k,v] of Object.entries(state??{})){let c=d.controls[k];if(c&&Number.isFinite(v)&&(c.type==='select'?c.options.includes(v):v>=c.min&&v<=c.max))out[k]=v;}if(id==='TOOL_Toolbox'){if(out.lid>0){out.latchL=out.latchR=1;}if(!out.tray)out.lid=Math.max(50,out.lid),out.latchL=out.latchR=1;}if(id==='TOOL_FClamp')out.screw=Math.min(out.screw,out.jaw);return out;}
let nextIdentity=1;
function createInstance(id,{lod=0,condition='clean',wear=.25,seed=42,instanceId=`workshop-${nextIdentity++}`,state={}}={}){let raw=W.build(id,lod),s=validState(id,state);let o={id,instanceId,definition:W.catalog[id],lod,condition,wear,seed,state:s,raw,phase:0,disposed:false};W.setRawState(raw,id,s);o.command=(command,value)=>{let key=typeof command==='object'?command.key??command.type:command,v=typeof command==='object'?command.value:value;const aliases={setJawOpening:'jaw',setHingeAngle:'hinge',attachSocket:'socket',extendTape:'extension',lockTape:'lock',setChuckRotation:'speed',openToolbox:'lid',releaseLatch:'latchL',removeTray:'tray',adjustClamp:'jaw',attachRollerSleeve:'sleeve'};key=aliases[key]??key;if(typeof command==='object'&&command.type==='detachSocket')key='socket',v=0;if(typeof command==='object'&&command.type==='removeBattery')key='battery',v=0;if(typeof command==='object'&&command.type==='installBattery')key='battery',v=1;if(typeof command==='object'&&command.type==='closeToolbox')key='lid',v=0;if(typeof command==='object'&&command.type==='retractTape')key='extension',v=0;if(id==='TOOL_Toolbox'&&key==='lid'&&v<50&&!o.state.tray)return {ok:false,reason:'Reinsert the organizer before closing.'};let result=W.transition(id,o.state,key,Number(v));if(result.ok){o.state=result.state;W.setRawState(o.raw,id,o.state);}return result;};o.setLOD=n=>{n=Number(n);if(![0,1,2].includes(n))throw Error('Invalid LOD');if(n===o.lod)return;o.lod=n;o.raw=W.build(id,n);W.setRawState(o.raw,id,o.state);};o.serialize=()=>({assetId:id,instanceId:o.instanceId,version:1,lod:o.lod,cosmeticCondition:o.condition,wear:o.wear,seed:o.seed,mechanicalControls:{...o.state}});o.update=dt=>{let s=o.state,r=o.raw,rot=(name,axis,v)=>{let n=W.find(r,name);if(n)n.rotation[axis]=v;};if(id==='TOOL_CordlessDrill'){let running=s.battery&&s.charge>0&&s.trigger&&s.speed>0;if(running){o.phase=(o.phase+dt*s.speed*TAU/60*(s.reverse?-1:1))%TAU;s.charge=Math.max(0,s.charge-dt*s.speed/360*.12);}rot('chuck_pivot',2,o.phase);let sw=W.find(r,'direction_switch');if(sw)sw.position[0]=s.reverse?-.004:.004;}if(id==='TOOL_RatchetWrench'){o.phase=(o.phase+dt*s.spin*TAU/60*(s.reverse?-1:1))%TAU;rot('drive_pivot',1,o.phase);}if(id==='TOOL_PaintRoller'&&s.sleeve){o.phase=(o.phase+dt*s.spin*TAU/60)%TAU;rot('roller_pivot',0,o.phase);}if(id==='TOOL_DrillCharger'&&s.battery&&s.charging)s.charge=Math.min(100,s.charge+dt*2);};o.getBounds=()=>measure(o.raw);o.dispose=()=>{o.disposed=true;};return o;}
function rand(seed){return ()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};}
const texCanvases=new Map(),sampleCache=new Map();
function maskPixels(key){if(!key)return null;if(!sampleCache.has(key)){let c=textureCanvas(key);sampleCache.set(key,{w:c.width,h:c.height,data:c.getContext("2d").getImageData(0,0,c.width,c.height).data});}return sampleCache.get(key);}
function textureCanvas(kind){if(texCanvases.has(kind))return texCanvases.get(kind);let c=document.createElement('canvas'),r=rand(9478),x=c.getContext('2d');if(kind.startsWith('surface:')){const [_,slot,stageStr]=kind.split(':');return makeSurfaceMap(kind,slot,+stageStr,c,x); }if(kind==='tape'){c.width=4096;c.height=128;x.fillStyle='#e7bd38';x.fillRect(0,0,c.width,c.height);x.fillStyle='#22221a';for(let mm=0;mm<=5000;mm+=10){let p=mm/5000*c.width,h=mm%100===0?51:mm%50===0?32:17;x.fillRect(p,0,mm%100===0?2:1,h);x.fillRect(p,c.height-h,1,h);}x.font='bold 18px sans-serif';for(let i=0;i<=500;i+=10)x.fillText(String(i),i/500*c.width+4,76);for(let i=1;i<5;i++){x.fillStyle='#a62720';x.fillText(i+' m',i/5*c.width+6,102);}}else if(['battery','drill','seal'].includes(kind)){c.width=1024;c.height=512;x.fillStyle=kind==='seal'?'#e8e6dd':'#25292a';x.fillRect(0,0,1024,512);let grad=x.createLinearGradient(0,0,1024,0);grad.addColorStop(0,kind==='seal'?'#c63c32':'#f0ba22');grad.addColorStop(.5,kind==='seal'?'#a72b24':'#d99f17');grad.addColorStop(1,kind==='seal'?'#c63c32':'#f0ba22');x.fillStyle=grad;x.fillRect(0,0,1024,92);x.fillRect(0,438,1024,74);x.fillStyle='rgba(255,255,255,.06)';for(let i=0;i<60;i++){x.fillRect(r()*1024,r()*512,18+r()*60,1+r()*2);}x.fillStyle=kind==='seal'?'#2a3031':'#f2f1eb';x.font='bold 96px sans-serif';x.fillText(kind==='seal'?'PZ SEALANT':kind==='battery'?'18V  LI-ION':'PZ  WORKSHOP',34,228);x.font='48px sans-serif';x.fillText(kind==='seal'?'310 mL  •  MULTI-PURPOSE':kind==='battery'?'SLIDE PACK  •  R03':'CORDLESS  •  R03',34,334);x.font='28px monospace';x.fillText('PROJECT Z  /  VISUAL PROP',34,406);}else{c.width=c.height=512;let d=x.createImageData(512,512);for(let j=0;j<512;j++)for(let i=0;i<512;i++){let z=r(),v=128; if(kind==='metal'){v=128+16*Math.sin(i*.18)+8*Math.sin(i*.9)+6*(z-.5)+4*Math.sin((i+j)*.08);} else if(kind==='forge'){v=112+18*Math.sin(i*.14)+14*Math.sin(j*.17)+10*Math.sin((i+j)*.06)+22*(z-.5);} else if(kind==='wood'||kind==='paper'){v=126+34*Math.sin(i*.055+Math.sin(j*.02)*2.1)+8*Math.sin(i*.21)+8*(z-.5);} else if(kind==='grip'){let a=Math.sin(i*.18+j*.18),b=Math.sin(i*.18-j*.18);v=108+24*a*b+14*Math.sin(i*.5)*Math.sin(j*.5)+10*(z-.5);} else if(kind==='plastic'){v=126+7*Math.sin(i*.35)+6*Math.sin(j*.29)+10*(z-.5);} else if(kind==='fiber'){v=118+42*(Math.sin(i*.85)*.5+.5)*(Math.sin(j*.12)*.5+.5)+18*(z-.5);} else if(kind==='abrasive'){v=92+65*z+28*Math.sin(i*.45+j*.35);} else if(kind==='paint'){v=138+8*Math.sin(i*.2)+10*Math.sin(j*.16)+12*(z-.5);} else if(kind==='wear'){v=136+18*(z-.5);}else if(kind==='grease'){v=118+17*Math.sin(i*.07+j*.025)+13*(z-.5);}else if(kind==='contact'){v=136+9*Math.sin(i*.88)+7*(z-.5);}else if(kind==='knurl'){v=116+37*Math.sin((i+j)*.34)*Math.sin((i-j)*.34)+8*(z-.5);} else {v=128+18*(z-.5);} v=Math.max(0,Math.min(255,Math.round(v))); let k=(j*512+i)*4; d.data[k]=d.data[k+1]=d.data[k+2]=v; d.data[k+3]=255;} x.putImageData(d,0,0); if(kind==='metal'||kind==='forge'||kind==='wear'){x.strokeStyle=kind==='wear'?'rgba(225,225,225,.65)':'rgba(255,255,255,.22)';x.lineWidth=kind==='wear'?1.0:.6;for(let i=0;i<(kind==='wear'?170:90);i++){let a=r()*512,b=r()*512,l=kind==='wear'?(8+r()*68):(6+r()*24),ang=(r()-.5)*.45;x.beginPath();x.moveTo(a,b);x.lineTo(a+Math.cos(ang)*l,b+Math.sin(ang)*l);x.stroke();}} if(kind==='grip'){x.strokeStyle='rgba(255,255,255,.06)';for(let i=0;i<40;i++){x.beginPath();x.moveTo(r()*512,0);x.lineTo(512,r()*512);x.stroke();}} if(kind==='paper'){x.strokeStyle='rgba(80,65,40,.12)';for(let i=0;i<16;i++){x.beginPath();x.moveTo(0,r()*512);x.lineTo(512,r()*512);x.stroke();}} }texCanvases.set(kind,c);return c;}

function makeSurfaceMap(kind,slot,stage,c,x){
 const N=256;c.width=c.height=N;let rng=rand(43193+Array.from(slot).reduce((a,s)=>a+s.charCodeAt(0),0)),data=x.createImageData(N,N),strength=stage/4;
 const metal=['steel','chrome','forge','edge','darksteel','contactSteel','greaseSteel','fastenerSteel','phosphate','knurl','copper'].includes(slot),rubber=['rubber','gripEdge','liner'].includes(slot),poly=['black','yellow','red','green','white','caseRib','dustPlastic'].includes(slot),contact=['greaseSteel','contactSteel','edge','fastenerSteel','knurl'].includes(slot);
 let patches=Array.from({length:8},(_,i)=>({x:rng(),y:rng(),rx:.028+rng()*.12,ry:.035+rng()*.14,amount:.25+rng()*.75}));
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){let u=i/(N-1),v=j/(N-1),noise=rng(),edge=Math.max(Math.exp(-Math.min(u,1-u)*26),Math.exp(-Math.min(v,1-v)*23));let cloud=0;for(let a of patches)cloud=Math.max(cloud,a.amount*Math.exp(-(((u-a.x)/a.rx)**2+((v-a.y)/a.ry)**2)*1.2));let breakup=.55+.45*Math.sin(i*.117+j*.062)*Math.cos(j*.09-i*.04);
 let dirt=strength*(cloud*.34+edge*.12+noise*.035)*breakup;let grease=metal&&contact?strength*cloud*.37:0,oxid=metal&&['forge','steel','darksteel','phosphate'].includes(slot)?Math.max(0,strength-.40)*cloud*breakup*.42:0;
 let base=251-noise*4;let r=base*(1-dirt-grease),g=r*(1-oxid*.28),b=r*(1-oxid*.62);r=Math.min(255,r+oxid*33);
 if(rubber){r+=strength*edge*16;g+=strength*edge*11;b+=strength*edge*7;}if(poly){r+=strength*edge*15;g+=strength*edge*10;b+=strength*edge*6;}
 const k=(j*N+i)*4;data.data.set([clamp(r,0,255),clamp(g,0,255),clamp(b,0,255),255],k);}
 x.putImageData(data,0,0);
 if(stage>0&&(metal||poly||rubber)){const n=metal?Math.floor(42*strength):Math.floor(18*strength);for(let j=0;j<n;j++){let a=rng()*N,b=rng()*N,len=2+rng()*(metal?21:9);x.strokeStyle=metal?`rgba(38,35,29,${.07+.12*strength})`:`rgba(233,224,204,${.12+.12*strength})`;x.lineWidth=.4+rng()*.65;x.beginPath();x.moveTo(a,b);x.lineTo(a+len,b+(rng()-.5)*3);x.stroke();if(metal){x.strokeStyle=`rgba(255,255,250,${.34+.3*strength})`;x.lineWidth=.6;x.beginPath();x.moveTo(a,b+.75);x.lineTo(a+len,b+.75);x.stroke();}}}
 texCanvases.set(kind,c);return c;
}
function surfaceKey(slot,wear){return 'surface:'+slot+':'+Math.round(clamp(wear,0,1)*4);}

function materialInfo(key,condition='clean',wear=.25,clay=false){let d=W.M[key]??W.M.steel;let t={color:d[0],metal:d[1],rough:d[2],pattern:d[3],alpha:d[4]??1};if(clay)return {color:0xb9bdc1,metal:0,rough:.78,pattern:null,alpha:1,wear:0};if(key==='tapeMarks')t.color=0xe5b82b;let n=({clean:0,used:.32,worn:.72,abandoned:1}[condition]??0)*(.4+.6*wear);let rgb=[t.color>>16&255,t.color>>8&255,t.color&255];let neutral=t.metal>.5?[132,127,116]:[117,111,99];rgb=rgb.map((v,i)=>Math.round(v*(1-.13*n)+neutral[i]*.13*n));t.color=(rgb[0]<<16)|(rgb[1]<<8)|rgb[2];t.rough=clamp(t.rough+.12*n,0,1);t.wear=n;t.surface=n>.08&&t.alpha>=1&&!['tape','battery','drill','seal'].includes(t.pattern)?surfaceKey(key,n):null;return t;}
function createWorkshopToolKit({THREE:T,resources=null,inventoryAdapter=null,equipmentAdapter=null}={}){if(!T)throw Error('Pass your existing THREE runtime');const geo=new Map(),mat=new Map(),textures=new Map(),instances=new Map();function texture(kind){if(!textures.has(kind)){let t=new T.CanvasTexture(textureCanvas(kind));if(['tape','battery','drill','seal'].includes(kind)||kind.startsWith('surface:'))t.colorSpace=T.SRGBColorSpace;else t.colorSpace=T.NoColorSpace;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.anisotropy=4;textures.set(kind,t);}return textures.get(kind);}
 function geometry(g){if(!geo.has(g)){let z=new T.BufferGeometry();z.setAttribute('position',new T.BufferAttribute(g.position,3));z.setAttribute('normal',new T.BufferAttribute(g.normal,3));z.setAttribute('uv',new T.BufferAttribute(g.uv,2));z.setIndex(new T.BufferAttribute(g.index,1));z.computeBoundingSphere();geo.set(g,z);}return geo.get(g);}
 function material(key,condition,wear,clay=false,wire=false){let k=[key,condition,Math.round(wear*10),clay,wire].join(':');if(mat.has(k))return mat.get(k);let v=materialInfo(key,condition,wear,clay),p={color:v.color,metalness:v.metal,roughness:v.rough,wireframe:wire,side:key==='tapeMarks'||key==='glass'||key==='vial'||key==='bubble'?T.DoubleSide:T.FrontSide,transparent:v.alpha<1,opacity:v.alpha,depthWrite:v.alpha>=1,dithering:true};
 if(!clay&&v.pattern){if(['tape','battery','drill','seal'].includes(v.pattern)){p.map=texture(v.pattern);p.color=0xffffff;}else{p.bumpMap=texture(v.pattern);p.bumpScale=['rubber','gripEdge','liner'].includes(key)?.00024:key==='wood'?.00019:key==='abrasive'?.00022:.000065;}}
 if(v.surface)p.map=texture(v.surface);
 // Roughness values are not multiplied by grayscale height data; contact metals retain a readable specular response.
 let physical=['glass','vial','bubble','chrome','black','yellow','red','green','white','paint','caseRib'].includes(key)&&!clay&&!wire;
 if(physical){if(['black','yellow','red','green','white','paint','caseRib'].includes(key)){p.clearcoat=.16*(1-v.wear*.65);p.clearcoatRoughness=.36;}if(key==='chrome'){p.clearcoat=.10;p.clearcoatRoughness=.12;}if(['glass','vial','bubble'].includes(key)){p.ior=1.4;p.depthWrite=false;p.clearcoat=.24;p.clearcoatRoughness=.12;}let m=new T.MeshPhysicalMaterial(p);mat.set(k,m);return m;}let m=new T.MeshStandardMaterial(p);mat.set(k,m);return m;}
 function attach(i){const root=new T.Group();root.name=i.instanceId;let links=[],owned=[],visual;function rebuild(){if(visual){root.remove(visual);owned.forEach(g=>g.dispose());}links=[];owned=[];function make(n){let obj;if(n.geometry){let g=geometry(n.geometry);if(n.tapeBlade){g=g.clone();owned.push(g);}obj=new T.Mesh(g,material(n.material,i.condition,i.wear,i.clay,i.wireframe));obj.castShadow=!obj.material.transparent;obj.receiveShadow=true;}else obj=new T.Group();obj.name=n.name;obj.userData.rawNode=n;links.push([n,obj]);for(const c of n.children)obj.add(make(c));return obj;}visual=make(i.raw);root.add(visual);sync();}function sync(){for(const [n,a] of links){a.position.fromArray(n.position);a.rotation.fromArray([...n.rotation,'XYZ']);a.visible=n.visible!==false;if(n.drawCount!==undefined&&a.isMesh)a.geometry.setDrawRange(0,Math.min(n.drawCount,n.geometry.index.length));if(a.isMesh){a.material=material(n.material,i.condition,i.wear,i.clay,i.wireframe);a.castShadow=!a.material.transparent;}}}const old=i.setLOD;i.setLOD=v=>{let prev=i.lod;old(v);if(prev!==i.lod)rebuild();};const oldcmd=i.command;i.command=(...args)=>{let r=oldcmd(...args);if(r.ok)sync();return r;};const oldup=i.update;i.update=dt=>{oldup(dt);sync();};i.root=root;i.sync=sync;i.getSocket=name=>root.getObjectByName(name.startsWith('SOCKET_')?name:'SOCKET_'+name);i.getCollisionDescriptors=()=>{let b=i.getBounds();return [{type:'box',size:b.size,position:b.center,role:'approximate_pick_and_placement',movingParts:true}];};i.restore=data=>{if(data.assetId!==i.id)throw Error('Mismatched asset');i.state=validState(i.id,data.mechanicalControls);i.condition=data.cosmeticCondition??i.condition;i.wear=Number(data.wear??i.wear);i.seed=data.seed??i.seed;i.setLOD(data.lod??i.lod);W.setRawState(i.raw,i.id,i.state);sync();};i.dispose=()=>{root.removeFromParent();owned.forEach(g=>g.dispose());instances.delete(i.instanceId);i.disposed=true;};rebuild();return i;}
 return {create(id,opt){let i=attach(createInstance(id,opt));if(instances.has(i.instanceId))throw Error('Duplicate instance identity');instances.set(i.instanceId,i);return i;},catalog:W.catalog,resources:()=>({geometries:geo.size,materials:mat.size,textures:textures.size,instances:instances.size}),dispose(){for(const i of [...instances.values()])i.dispose();for(const g of geo.values())g.dispose();for(const m of mat.values())m.dispose();for(const t of textures.values())t.dispose();geo.clear();mat.clear();textures.clear();},material,geometry,inventoryAdapter,equipmentAdapter};}

const catalog=W.catalog, buildModel=W.build, transition=W.transition; export {catalog,createWorkshopToolKit,createInstance as createRawInstance,buildModel,measure,transition};

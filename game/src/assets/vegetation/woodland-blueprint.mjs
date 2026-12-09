// PZ woodland blueprint R01; native Three.js, no external 3D models.
const profiles={
  "oak": {
    "id": "T1",
    "h": [
      12,
      18
    ],
    "w": [
      12,
      20
    ],
    "d": [
      0.8,
      1.6
    ],
    "n": 13,
    "b": 0.23,
    "shape": 0.55,
    "bark": [
      116,
      91,
      70
    ],
    "leaf": [
      76,
      108,
      44
    ],
    "fall": [
      158,
      114,
      52
    ],
    "flex": 0.65,
    "names": [
      "broad",
      "tall",
      "low-branched",
      "dense",
      "open-grown",
      "asymmetric",
      "forked",
      "leaning",
      "part-dead",
      "storm-damaged",
      "gnarled",
      "aging"
    ]
  },
  "maple": {
    "id": "T2",
    "h": [
      10,
      16
    ],
    "w": [
      10,
      16
    ],
    "d": [
      0.6,
      1.2
    ],
    "n": 14,
    "b": 0.31,
    "shape": 0.8,
    "bark": [
      132,
      119,
      101
    ],
    "leaf": [
      79,
      115,
      48
    ],
    "fall": [
      193,
      95,
      33
    ],
    "flex": 0.9,
    "names": [
      "rounded",
      "tall",
      "broad",
      "dense",
      "sparse",
      "forked",
      "leaning",
      "asymmetric",
      "aging",
      "storm-damaged",
      "part-dead",
      "irregular"
    ]
  },
  "birch": {
    "id": "T3",
    "h": [
      8,
      14
    ],
    "w": [
      6,
      10
    ],
    "d": [
      0.3,
      0.6
    ],
    "n": 17,
    "b": 0.39,
    "shape": 1.1,
    "bark": [
      210,
      208,
      191
    ],
    "leaf": [
      95,
      132,
      52
    ],
    "fall": [
      196,
      171,
      46
    ],
    "flex": 1.35,
    "names": [
      "single",
      "double",
      "multi-stem",
      "narrow",
      "leaning",
      "open-crown",
      "dense",
      "sparse",
      "weathered",
      "storm-damaged"
    ]
  },
  "young": {
    "id": "T4",
    "h": [
      3,
      7
    ],
    "w": [
      2,
      6
    ],
    "d": [
      0.08,
      0.25
    ],
    "n": 8,
    "b": 0.28,
    "shape": 0.86,
    "bark": [
      136,
      122,
      95
    ],
    "leaf": [
      85,
      124,
      49
    ],
    "fall": [
      174,
      132,
      43
    ],
    "flex": 1.6,
    "names": [
      "oak",
      "maple",
      "birch",
      "sapling",
      "narrow",
      "broad",
      "forked",
      "leaning",
      "garden",
      "part-dead"
    ]
  },
  "dead": {
    "id": "T5",
    "h": [
      6,
      16
    ],
    "w": [
      4,
      10
    ],
    "d": [
      0.4,
      1.2
    ],
    "n": 10,
    "b": 0.25,
    "shape": 0.85,
    "bark": [
      114,
      107,
      97
    ],
    "leaf": [
      80,
      100,
      40
    ],
    "fall": [
      130,
      100,
      55
    ],
    "flex": 0.3,
    "names": [
      "recent",
      "leafless",
      "broken-top",
      "lightning",
      "hollow",
      "collapsed",
      "stripped",
      "snag"
    ]
  },
  "stump": {
    "id": "T6",
    "h": [
      0.3,
      1.5
    ],
    "w": [
      1,
      3
    ],
    "d": [
      0.4,
      2
    ],
    "n": 0,
    "b": 0,
    "shape": 1,
    "bark": [
      118,
      100,
      79
    ],
    "leaf": [
      80,
      110,
      40
    ],
    "fall": [
      130,
      100,
      50
    ],
    "flex": 0,
    "names": [
      "fresh-oak",
      "fresh-maple",
      "birch",
      "weathered",
      "moss",
      "hollow",
      "jagged",
      "rotten"
    ]
  }
};
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const add=(a,b)=>a.map((v,i)=>v+b[i]);
const sub=(a,b)=>a.map((v,i)=>v-b[i]);
const mul=(a,s)=>a.map(v=>v*s);
const dot=(a,b)=>a.reduce((n,v,i)=>n+v*b[i],0);
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>mul(a,1/(Math.hypot(...a)||1));
const lerp=(a,b,t)=>a.map((v,i)=>mix(v,b[i],t));
function seeded(seed){let s=seed>>>0;return ()=>{s=(Math.imul(1664525,s)+1013904223)>>>0;return s/4294967296;};}

function freeze(o){if(o&&typeof o==="object"&&!Object.isFrozen(o)){Object.freeze(o);for(const v of Object.values(o))freeze(v);}return o;}

function sample(points,t){const u=clamp(t,0,1)*(points.length-1),i=Math.min(points.length-2,Math.floor(u));return lerp(points[i],points[i+1],u-i);}
const variants=freeze(Object.entries(profiles).flatMap(([family,p],fi)=>p.names.map((name,i)=>({id:p.id+'-'+String(i+1).padStart(2,'0'),family,name,seed:840125+fi*10007+i*197}))));
const texturePools=new WeakMap();
function createWoodlandStructure(id,{seed,dimensions}={}){
 const v=variants.find(a=>a.id===id);if(!v)throw Error("Unknown woodland ID "+id);
 seed=seed??v.seed;if(!Number.isInteger(seed)||seed<0||seed>0xffffffff)throw Error("Invalid seed");
 const p=profiles[v.family],r=seeded(seed),R=(a,b)=>mix(a,b,r()),name=v.name,stump=v.family==="stump",dead=v.family==="dead";
 const tall=/tall|narrow/.test(name),broad=/broad|open-grown/.test(name),leaning=/leaning|collapsed|gnarled/.test(name),damage=/part-dead|storm-damaged|aging|weathered/.test(name);
 const H=dimensions?.height??mix(...p.h,tall?.88:R(.08,.92)),W=dimensions?.width??mix(...p.w,broad?.92:tall?.12:R(.12,.88)),D=dimensions?.diameter??Math.min(W*.85,mix(...p.d,R(.12,.88)));
 if(![H,W,D].every(n=>Number.isFinite(n)&&n>0)||D>W)throw Error("Invalid tree dimensions");
 const leafSpecies=v.family==="young"?name==="birch"?"birch":name==="maple"?"maple":"oak":v.family;
 const barkSpecies=stump?(name==="birch"?"birch":name==="fresh-maple"?"maple":"stump"):v.family;
 const nodes=[],anchors=[],phase=R(0,Math.PI*2),lean=(leaning?.12:.027)*H,angle=R(0,Math.PI*2);
 function node(parent,order,points,r0,r1,health=1,kind="branch"){const a={id:nodes.length,parent,order,points,r0,r1,health,kind,phase:r()};nodes.push(a);return a;}
 const trunk=Array.from({length:13},(_,i)=>{const t=i/12;return [Math.cos(angle)*lean*t*t+Math.sin(t*9+phase)*H*.01*t,H*t,Math.sin(angle)*lean*t*t+Math.cos(t*8+phase)*H*.009*t];});
 node(null,0,trunk,D*.5,stump?D*.40:Math.max(.006,D*(name==="broken-top"?.19:.018)),1,"trunk");
 const roots=stump?8:v.family==="young"?4:7;
 for(let i=0;i<roots;i++){const a=phase+i*Math.PI*2/roots+R(-.22,.22),d=[Math.cos(a),0,Math.sin(a)],reach=stump?W*R(.36,.48):D*R(.8,1.18);node(0,0,[add([0,Math.min(H*.45,D*.55),0],mul(d,D*.16)),add([0,Math.min(H*.12,D*.14),0],mul(d,reach*.62)),add([0,.008,0],mul(d,reach))],D*R(.12,.21),.004,1,"root");}
 if(!stump){
  const count=Math.round(p.n*(/dense/.test(name)?1.15:/sparse|open-crown/.test(name)?.73:1)),startHeight=name==="low-branched"?.14:p.b;
  for(let i=0;i<count;i++){
   const f=mix(startHeight,.91,(i+.5)/count),a=phase+i*2.399963+R(-.3,.3),out=[Math.cos(a),0,Math.sin(a)],side=[-out[2],0,out[0]],start=sample(trunk,f);
   const shape=Math.pow(Math.sin(Math.PI*clamp((f-startHeight)/(.99-startHeight),.06,.99)),p.shape),asym=/asymmetric|irregular/.test(name)?.76+.24*Math.sin(a+phase):1;
   const reach=W*.5*shape*R(.72,.95)*asym,rise=Math.min(H-start[1]-.035*H,H*R(v.family==="birch"?.1:.05,.23));
   const end=add(start,add(mul(out,reach),[0,rise,0])),points=[start,add(lerp(start,end,.35),[0,-H*.018,0]),add(lerp(start,end,.72),mul(side,R(-.11,.11)*reach)),end];
   const live=dead||(damage&&r()<.28)?0:1,rad=Math.max(.009,D*R(.12,.25)*(1-f*.63)),n=node(0,1,points,rad,rad*(live?.045:.12),live);
   const sec=v.family==="young"?3:4;
   for(let j=0;j<sec;j++){
    const t=.28+.65*(j+.5)/sec,b=sample(points,t),dir=unit(add(mul(out,R(.12,.55)),mul(side,(j%2?1:-1)*R(.5,1)))),len=W*R(.075,.14)*(1-t*.25);
    const e=add(b,add(mul(dir,len),[0,Math.min(H-b[1]-.025*H,H*R(.035,.10)),0])),b2=node(n.id,2,[b,add(lerp(b,e,.5),[0,-H*.008,0]),e],rad*.34,rad*.035,live);
    for(let k=0;k<2;k++){
     const c=sample(b2.points,.58+k*.36),ang=a+(k?1:-1)*R(.4,1.3),ext=W*R(.034,.062),tip=add(c,[Math.cos(ang)*ext,Math.min(H-c[1]-.012*H,H*R(.014,.045)),Math.sin(ang)*ext]);
     const b3=node(b2.id,3,[c,lerp(c,tip,.6),tip],rad*.10,.0015,live);
     if(live)anchors.push({branch:b3.id,phase:r(),size:W*R(.092,.145),angle:R(0,Math.PI*2)});
    }
    if(live)anchors.push({branch:b2.id,phase:r(),size:W*R(.08,.125),angle:R(0,Math.PI*2)});
   }
   if(live)anchors.push({branch:n.id,phase:r(),size:W*R(.09,.14),angle:R(0,Math.PI*2)});
  }
  if(/forked|double|multi-stem/.test(name)){for(let i=0;i<(name==="multi-stem"?2:1);i++){const a=phase+i*2.4,b=sample(trunk,.09),tip=[Math.cos(a)*W*.2,H*R(.78,.94),Math.sin(a)*W*.2],n=node(0,1,[b,lerp(b,tip,.35),lerp(b,tip,.75),tip],D*.22,.012,1,"stem");anchors.push({branch:n.id,phase:r(),size:W*.13,angle:a});}}
 }
 const radial=Math.max(1e-6,...nodes.flatMap(n=>n.points.map(p=>Math.hypot(p[0],p[2])))),scale=stump?1:Math.min(1,W*.44/radial);
 for(const n of nodes)for(const p of n.points){p[0]*=scale;p[2]*=scale;}
 for(const a of anchors)a.point=nodes[a.branch].points.at(-1).slice();
 return freeze({id,seed,family:v.family,name,leafSpecies,barkSpecies,height:H,width:W,diameter:D,phase,flex:p.flex,nodes,anchors});
}

function buildWoodlandBuffers(graph,lod=0,season="summer"){
 if(!Number.isInteger(lod)||lod<0||lod>3||!["spring","summer","autumn","winter"].includes(season))throw Error("Invalid LOD or season");
 const data=()=>({position:[],uv:[],color:[],flex:[],phase:[],index:[]}),wood=data(),leaf=data(),cut=data(),H=graph.height;
 function vert(b,pt,uv,col,flex=0,phase=0){const n=b.position.length/3;b.position.push(...pt);b.uv.push(...uv);b.color.push(...col);b.flex.push(flex);b.phase.push(phase);return n;}
 for(const n of graph.nodes){
  if(n.order>[3,2,1,1][lod])continue;
  if(graph.family==="stump"&&n.kind==="root"&&(lod===3||lod===2&&n.id%3!==1))continue;
  if(lod===3&&n.kind==="branch"&&n.id%3!==1)continue;
  const small=graph.family==="birch"||graph.family==="young";
  const sides=n.kind==="trunk"?(graph.family==="stump"?[16,12,6,4]:[16,12,8,6])[lod]:n.kind==="root"?[8,6,4,3][lod]:small?(n.order===3?[4,4,3,3]:[6,4,3,3])[lod]:[7,5,4,3][lod];
  const pts=n.kind==="trunk"?n.points.filter((_,i)=>i%(graph.family==="stump"?[1,2,6,12]:[1,2,3,4])[lod]===0||i===n.points.length-1):n.points;
  const start=wood.position.length/3;let dist=0,frame;
  for(let j=0;j<pts.length;j++){
   const pt=pts[j],t=j/(pts.length-1),tan=unit(sub(pts[Math.min(j+1,pts.length-1)],pts[Math.max(0,j-1)]));if(j)dist+=Math.hypot(...sub(pt,pts[j-1]));
   const ref=Math.abs(tan[1])>.9?[1,0,0]:[0,1,0];frame=frame?unit(sub(frame,mul(tan,dot(frame,tan)))):unit(cross(ref,tan));if(Math.hypot(...frame)<.5)frame=unit(cross(ref,tan));const side=unit(cross(tan,frame));
   const base=mix(n.r1,n.r0,Math.pow(1-t,n.kind==="trunk"?.76:1.12));
   for(let k=0;k<=sides;k++){
    const a=2*Math.PI*(k%sides)/sides,rad=base*(1+.055*Math.sin(a*5+n.phase*9)+.035*Math.cos(a*3+j*.8));
    const v=add(pt,add(mul(frame,Math.cos(a)*rad),mul(side,Math.sin(a)*rad)));v[1]=clamp(v[1],0,H);
    const tint=.84+.11*Math.sin(a*3+n.phase*6)+.05*t;
    vert(wood,v,[k/sides*Math.max(1,n.r0*6),dist*.85],[tint,tint,tint],0,n.phase);
   }
  }
  for(let j=0;j<pts.length-1;j++)for(let k=0;k<sides;k++){const a=start+j*(sides+1)+k,b=a+1,c=a+sides+1,d=c+1;wood.index.push(a,b,c,b,d,c);}
  const ring=start+(pts.length-1)*(sides+1);
  if(graph.family==="stump"&&n.kind==="trunk"){
   const center=vert(cut,pts.at(-1),[.5,.5],[1,1,1]),first=cut.position.length/3;
   for(let k=0;k<=sides;k++){const v=wood.position.slice((ring+k)*3,(ring+k)*3+3),a=k/sides*2*Math.PI;vert(cut,v,[.5+.49*Math.cos(a),.5+.49*Math.sin(a)],[1,1,1]);}
   for(let k=0;k<sides;k++)cut.index.push(center,first+k,first+k+1);
  }else{const tip=vert(wood,pts.at(-1),[.5,dist*.85],[.85,.85,.85],0,n.phase);for(let k=0;k<sides;k++)wood.index.push(ring+k,ring+k+1,tip);}
 }
 if(season!=="winter"){
  const density=season==="spring"?.62:season==="autumn"?.8:1,count=[4,3,2,1][lod],stride=graph.family==="young"?[1,1,3,5][lod]:[1,1,2,5][lod];
  for(let i=0;i<graph.anchors.length;i+=stride){
   const a=graph.anchors[i];if(a.phase>density)continue;
   const size=a.size*[1,1.05,1.24,1.5][lod]*(season==="spring"?.84:1);
   for(let j=0;j<count;j++){
    const angle=a.angle+j*Math.PI/count,tilt=.26+.72*((i*17+j*13)%29)/28,u=[Math.cos(angle),0,Math.sin(angle)],v=[-Math.sin(angle)*Math.sin(tilt),Math.cos(tilt),Math.cos(angle)*Math.sin(tilt)];
    const center=add(a.point,[0,-size*.1,0]),k=leaf.position.length/3,tint=.72+.28*a.phase;
    for(const [x,y] of [[-1,-1],[1,-1],[1,1],[-1,1]]){const pt=add(center,add(mul(u,x*size*.5),mul(v,y*size*.5)));pt[1]=clamp(pt[1],0,H);vert(leaf,pt,[(x+1)/2,(y+1)/2],[tint,tint,tint],.5+.25*y,a.phase);}
    leaf.index.push(k,k+1,k+2,k,k+2,k+3);
   }
  }
 }
 return {wood,leaf,cut,triangles:(wood.index.length+leaf.index.length+cut.index.length)/3};
}

function makeTexture(T,kind,family,season){
 const p=profiles[family]??profiles.oak,N=kind==="bark"?128:256,bytes=new Uint8Array(N*N*4),r=seeded(60131+family.charCodeAt(0)*97),shapes=[];
 if(kind==="leaf")for(let i=0;i<88;i++){const a=r()*Math.PI*2;shapes.push({x:mix(.13,.87,r()),y:mix(.13,.87,r()),c:Math.cos(a),q:Math.sin(a),s:mix(.035,.105,r()),shade:mix(.72,1.15,r())});}
 for(let y=0;y<N;y++)for(let x=0;x<N;x++){
  const u=x/(N-1),v=y/(N-1),i=(y*N+x)*4;let col,alpha=255;
  if(kind==="bark"){
   const grain=family==="birch"?.93+.08*Math.sin(v*103+u*8)-.55*(Math.sin(v*178+u*13)>.965&&Math.sin(u*38+v*3)>.12):.82+.15*Math.sin(u*94+Math.sin(v*9)*2)+.1*Math.sin(u*187+v*7)-.25*Math.pow(.5+.5*Math.sin(u*68+Math.sin(v*11)),15);
   col=p.bark.map(c=>c*(grain+(r()-.5)*.1));
  }else if(kind==="cut"){
   const dx=u-.5,dz=v-.5,rr=Math.hypot(dx,dz),a=Math.atan2(dz,dx),rings=.82+.14*Math.sin(rr*180+Math.sin(a*3)*1.2)+.05*Math.sin(rr*400);
   col=[192,151,105].map(c=>c*rings*(Math.cos(a*7+rr*9)>.997&&rr>.16?.48:1)*(rr>.38?1.08:.95));
  }else{
   let hit=null,vein=false;
   for(const s of shapes){const dx=u-s.x,dy=v-s.y;if(Math.abs(dx)>s.s||Math.abs(dy)>s.s)continue;const X=(dx*s.c+dy*s.q)/s.s,Y=(-dx*s.q+dy*s.c)/s.s,angle=Math.atan2(Y,X),rr=Math.hypot(X,Y),edge=family==="maple"?.69+.24*Math.cos(angle*5):family==="oak"?.76+.13*Math.cos(angle*7):.86+.055*Math.cos(angle*16);
    if(rr<edge&&Math.abs(Y)<.85){hit=s;vein=Math.abs(Y)<.055;break;}
   }
   alpha=hit?255:0;const base=season==="autumn"?p.fall:season==="spring"?p.leaf.map(c=>Math.min(255,c*1.17)):p.leaf;col=base.map(c=>c*(hit?.shade??1)*(vein?1.13:1));
  }
  for(let k=0;k<3;k++)bytes[i+k]=clamp(Math.round(col[k]),0,255);bytes[i+3]=alpha;
 }
 const tex=new T.DataTexture(bytes,N,N,T.RGBAFormat);tex.colorSpace=T.SRGBColorSpace;tex.wrapS=tex.wrapT=kind==="bark"?T.RepeatWrapping:T.ClampToEdgeWrapping;tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;return tex;
}

function leaseTexture(T,kind,family,season){let pool=texturePools.get(T);if(!pool){pool=new Map();texturePools.set(T,pool);}const key=[kind,family,season].join(":");let e=pool.get(key);if(!e){e={refs:0,tex:makeTexture(T,kind,family,season)};pool.set(key,e);}e.refs++;let done=false;return {texture:e.tex,release(){if(done)return;done=true;if(--e.refs===0){e.tex.dispose();pool.delete(key);}}};}

function createBlueprintWoodlandTree(T,{id="T1-01",seed,dimensions,lod=0,season="summer",structure}={}){
 const graph=structure??createWoodlandStructure(id,{seed,dimensions}),group=new T.Group();group.name="PZ_WOODLAND_BLUEPRINT_"+graph.id;
 const buffers=buildWoodlandBuffers(graph,lod,season),resources=[],leases=[];
 const uniforms={uPzTime:{value:0},uPzWind:{value:new T.Vector3(1,0,0)},uPzStrength:{value:.65},uPzHeight:{value:graph.height},uPzFlex:{value:graph.flex},uPzPhase:{value:graph.phase}};
 const glsl="uniform float uPzTime,uPzStrength,uPzHeight,uPzFlex,uPzPhase; uniform vec3 uPzWind; attribute float aFlex,aPhase; vec3 pzWoodMove(vec3 p){float t=clamp(p.y/uPzHeight,0.,1.);vec3 wind=uPzWind;float phase=uPzPhase;\n#ifdef USE_INSTANCING\nwind=vec3(dot(normalize(instanceMatrix[0].xyz),uPzWind),0.,dot(normalize(instanceMatrix[2].xyz),uPzWind));phase+=dot(instanceMatrix[3].xz,vec2(.17,.23));\n#endif\nfloat w=sin(uPzTime*1.6+p.y*.37+phase)*.28+.5;vec3 side=vec3(-wind.z,0.,wind.x);return p+uPzFlex*uPzStrength*(wind*w*t*t*.32+side*aFlex*t*sin(uPzTime*6.+aPhase*6.283+phase)*.035);}";
 function deform(m){m.onBeforeCompile=s=>{Object.assign(s.uniforms,uniforms);s.vertexShader=s.vertexShader.replace("#include <common>","#include <common>\n"+glsl).replace("#include <begin_vertex>","#include <begin_vertex>\ntransformed=pzWoodMove(transformed);");};m.customProgramCacheKey=()=>"PZBlueprintWoodlandR01_"+m.type;return m;}
 function build(b,kind,name){
  if(!b.index.length)return;
  const g=new T.BufferGeometry();for(const [key,a,size] of [["position",b.position,3],["uv",b.uv,2],["color",b.color,3],["aFlex",b.flex,1],["aPhase",b.phase,1]])g.setAttribute(key,new T.Float32BufferAttribute(a,size));
  g.setIndex(b.index);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();g.boundingSphere.radius+=graph.flex*1.2;resources.push(g);
  const foliage=kind==="leaf",lease=leaseTexture(T,kind,foliage?graph.leafSpecies:graph.barkSpecies,foliage?season:"summer");leases.push(lease);
  const opts={map:lease.texture,vertexColors:true,roughness:foliage?.86:.98,side:foliage?T.DoubleSide:T.FrontSide,alphaTest:foliage?.52:0};if(kind==="bark"){opts.bumpMap=lease.texture;opts.bumpScale=.035;}
  const m=deform(new T.MeshStandardMaterial(opts)),d=deform(new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,map:foliage?lease.texture:null,alphaTest:opts.alphaTest,side:opts.side}));resources.push(m,d);
  const mesh=new T.Mesh(g,m);mesh.name=name;mesh.castShadow=lod<=1;mesh.receiveShadow=true;mesh.customDepthMaterial=d;group.add(mesh);
 }
 build(buffers.wood,"bark","VIS_Trunk_Branches");build(buffers.leaf,"leaf","VIS_Leaf_Crown");build(buffers.cut,"cut","VIS_Cut_Surface");
 let disposed=false;const height=graph.family==="stump"?graph.height:graph.height*.76;
 return {group,structure:graph,stats:{height:graph.height,triangles:buffers.triangles,drawCalls:group.children.length,lod,season},collider:{type:"cylinder",radius:graph.diameter*.5,height,center:[0,height*.5,0]},setWind(strength,angle=0){uniforms.uPzStrength.value=clamp(Number(strength)||0,0,2);uniforms.uPzWind.value.set(Math.cos(angle),0,Math.sin(angle));},update(dt){if(!disposed)uniforms.uPzTime.value+=clamp(Number(dt)||0,0,.1);},setTime(t){if(Number.isFinite(t))uniforms.uPzTime.value=t;},dispose(){if(disposed)return;disposed=true;group.removeFromParent();group.clear();for(const x of resources)x.dispose();for(const l of leases)l.release();}};
}

function selectWoodlandLOD(distance,previous=0,quality="medium"){
 if(!Number.isFinite(distance)||distance<0||!Number.isInteger(previous)||previous<0||previous>3)throw Error("Invalid LOD input");
 const factor=quality==="low"?.75:quality==="high"||quality==="ultra"?1.25:1,limits=[18,36,62].map(n=>n*factor);let n=previous;
 while(n<3&&distance>limits[n]+2)n++;while(n>0&&distance<limits[n-1]-2)n--;return n;
}

function deriveWoodlandStump(graph,cutHeight=.5){
 if(graph.family==="stump"||!Number.isFinite(cutHeight)||cutHeight<=0||cutHeight>=graph.height)throw Error("Invalid cut height");
 const src=graph.nodes[0],t=cutHeight/graph.height,end=sample(src.points,t),points=src.points.filter(p=>p[1]<cutHeight).map(p=>p.slice());points.push(end);
 const r1=mix(src.r1,src.r0,Math.pow(1-t,.76));
 const nodes=[{...src,points,r1},...graph.nodes.filter(n=>n.kind==="root").map((n,i)=>({...n,id:i+1,points:n.points.map(p=>[p[0],Math.min(p[1],cutHeight),p[2]])}))];
 const width=2*Math.max(graph.diameter*.5,...nodes.flatMap(n=>n.points.map(p=>Math.hypot(p[0],p[2]))));
 return freeze({...graph,id:graph.id+"-stump",family:"stump",height:cutHeight,width,flex:0,nodes,anchors:[]});
}

function sampleWoodlandPlacements({bounds=[0,0,100,100],count=80,seed=840125,sampleGround=()=>0,classify=()=>"woodland",blocked=()=>false,minDistance=3,existing=[]}={}){
 if(bounds.length!==4||!bounds.every(Number.isFinite)||bounds[2]<=bounds[0]||bounds[3]<=bounds[1]||!Number.isInteger(count)||count<0||count>1000||!Number.isFinite(minDistance)||minDistance<=0)throw Error("Invalid placement parameters");
 const r=seeded(seed),out=[],sites={garden:["oak","maple","young"],roadside:["maple","birch","young"],park:["oak","maple","birch"],woodland:["oak","maple","birch","young","dead","stump"],edge:["young","birch","oak"],abandoned:["young","dead","stump"]};
 const grid=new Map(),cell=minDistance,coord=(x,z)=>[Math.floor(x/cell),Math.floor(z/cell)],key=(x,z)=>x+","+z;
 function insert(p){const c=coord(p.x,p.z),k=key(...c);if(!grid.has(k))grid.set(k,[]);grid.get(k).push(p);}
 for(const p of existing)if(Number.isFinite(p.x)&&Number.isFinite(p.z))insert(p);
 for(let i=0;i<count*120&&out.length<count;i++){
  const x=mix(bounds[0],bounds[2],r()),z=mix(bounds[1],bounds[3],r()),site=classify(x,z),families=Object.hasOwn(sites,site)?sites[site]:null;if(!families||blocked(x,z,site))continue;
  const c=coord(x,z);let clear=true;
  for(let dx=-1;dx<=1;dx++)for(let dz=-1;dz<=1;dz++)if((grid.get(key(c[0]+dx,c[1]+dz))??[]).some(p=>Math.hypot(x-p.x,z-p.z)<minDistance))clear=false;
  if(!clear)continue;const y=sampleGround(x,z);if(!Number.isFinite(y))continue;
  const family=families[Math.floor(r()*families.length)],choices=variants.filter(v=>v.family===family),v=choices[Math.floor(r()*choices.length)];
  const p={id:"woodland-preview-"+out.length,variantId:v.id,seed:v.seed,x,y,z,yaw:r()*Math.PI*2,scale:mix(.9,1.1,r()),site};out.push(p);insert(p);
 }
 return out;
}

function createWoodlandStaticBatch(T,{placements,season="summer",chunkSize=16,quality="medium",shadowDistance=30,viewDistance=115,overviewLOD=false}={}){
 if(!Array.isArray(placements)||!Number.isFinite(chunkSize)||chunkSize<=0)throw Error("Invalid batch input");
 const group=new T.Group(),chunks=new Map(),prototypes=new Map(),active=new Set(),ids=new Set();group.name="PZ_WOODLAND_BLUEPRINT_STATIC_BATCH";
 const dummy=new T.Object3D();let time=0,wind=.65,angle=0,disposed=false,lastStats={trees:0,batches:0,triangles:0};
 for(const p of placements){
  if(typeof p.id!=="string"||ids.has(p.id)||!variants.some(v=>v.id===p.variantId)||![p.x,p.y,p.z,p.yaw??0,p.scale??1].every(Number.isFinite)||(p.scale??1)<=0)throw Error("Invalid woodland placement");
  ids.add(p.id);const i=Math.floor(p.x/chunkSize),j=Math.floor(p.z/chunkSize),key=i+","+j;
  if(!chunks.has(key))chunks.set(key,{x:(i+.5)*chunkSize,z:(j+.5)*chunkSize,placements:[],lods:new Map(),current:3});chunks.get(key).placements.push({...p});
 }
 function prototype(p,lod){const key=[p.variantId,p.seed??"",lod,season].join(":");let a=prototypes.get(key);if(!a){a=createBlueprintWoodlandTree(T,{id:p.variantId,seed:p.seed,lod,season});prototypes.set(key,a);}return a;}
 function batch(c,lod){
  if(c.lods.has(lod))return c.lods.get(lod);
  const bucket=new Map(),meshes=[];let triangles=0;
  for(const p of c.placements){const a=prototype(p,lod);if(!bucket.has(a))bucket.set(a,[]);bucket.get(a).push(p);}
  for(const [a,ps] of bucket){
   triangles+=a.stats.triangles*ps.length;
   for(const template of a.group.children){
    const m=new T.InstancedMesh(template.geometry,template.material,ps.length);m.name=template.name+"_BATCH";m.receiveShadow=true;m.customDepthMaterial=template.customDepthMaterial;m.castShadow=lod<=1;
    for(let i=0;i<ps.length;i++){const p=ps[i];dummy.position.set(p.x,p.y,p.z);dummy.rotation.set(0,p.yaw??0,0);dummy.scale.setScalar(p.scale??1);dummy.updateMatrix();m.setMatrixAt(i,dummy.matrix);}
    m.instanceMatrix.needsUpdate=true;m.computeBoundingBox();m.computeBoundingSphere();m.visible=false;group.add(m);meshes.push(m);
   }
  }
  const result={meshes,triangles,protos:[...bucket.keys()]};c.lods.set(lod,result);return result;
 }
 function update(camera,dt=0,nextQuality=quality){
  if(disposed)return lastStats;time+=clamp(Number(dt)||0,0,.1);active.clear();let trees=0,batches=0,triangles=0;
  for(const c of chunks.values()){
   const d=Math.hypot(camera.x-c.x,camera.z-c.z),visible=d<=viewDistance,lod=overviewLOD&&(camera.y??0)>45?2:selectWoodlandLOD(d,c.current,nextQuality);
   if(c.current!==lod||!visible){const previous=c.lods.get(c.current);if(previous)for(const m of previous.meshes)m.visible=false;}c.current=lod;if(!visible)continue;
   const a=batch(c,lod);for(const m of a.meshes){m.visible=true;m.castShadow=lod<=1&&d<=shadowDistance;}for(const p of a.protos)active.add(p);trees+=c.placements.length;batches+=a.meshes.length;triangles+=a.triangles;
  }
  for(const p of active){p.setWind(wind,angle);p.setTime(time);}
  return lastStats={trees,batches,triangles,prototypeCount:prototypes.size,chunks:chunks.size};
 }
 return {group,update,setWind(strength,dir=0){wind=clamp(Number(strength)||0,0,2);angle=Number.isFinite(dir)?dir:0;},getStats:()=>({...lastStats}),dispose(){if(disposed)return;disposed=true;for(const c of chunks.values())for(const a of c.lods.values())for(const m of a.meshes){m.removeFromParent();m.dispose();}for(const p of prototypes.values())p.dispose();group.removeFromParent();group.clear();chunks.clear();prototypes.clear();active.clear();}};
}
export {variants as WOODLAND_VARIANTS,createWoodlandStructure,buildWoodlandBuffers,createBlueprintWoodlandTree,selectWoodlandLOD,deriveWoodlandStump,sampleWoodlandPlacements,createWoodlandStaticBatch};

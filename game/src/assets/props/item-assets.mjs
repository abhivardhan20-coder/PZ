import {replaceItemVisual} from 'hvr/runtime';
import {buildVegetationResource} from 'pz/vegetation-resource-geometry.mjs';
import {ASSETS,WEAPON_ASSETS,RANGED_ASSETS,ALL_ASSETS,FOOD_ASSETS,FOOD_VISUAL_KEYS,MEDICAL_ASSETS,VEGETATION_ASSETS,assetFor,lodFor,visualState} from 'pz/item-asset-spec.mjs';
export {ASSETS,WEAPON_ASSETS,RANGED_ASSETS,ALL_ASSETS,FOOD_ASSETS,FOOD_VISUAL_KEYS,MEDICAL_ASSETS,VEGETATION_ASSETS,assetFor,lodFor,visualState};

// The medical packaging uses the same material and roughness cache as the other items.
const medicalFinishes={
 medIvory:[0xe2dcc6,.84,0],medInk:[0x233d3e,.80,0],medClay:[0xa0543a,.86,0],
 medFoil:[0xbfc7bb,.43,.32],medTeal:[0x356c66,.72,0],medHoney:[0xb57538,.39,0],
 medBottle:[0xe1e4ce,.49,0],medFilm:[0x638e9c,.49,0],medWeld:[0x385864,.63,0]
};
// Meter-space sockets are placed after the common bounds normalization.
const medicalGrip={fieldmedpack:[.21,.32,-.42],bandage:[0,.38,-.45],dressingpacket:[.24,.35,-.45],
 carebottle:[0,.43,-.44],firstaid:[0,.47,-.42],coldpack:[.26,.30,-.42],medbox:[.23,.45,-.45]};

// Asset cache owns geometry/material lifetime. Clones share immutable resources.
export function createItemAssetLibrary(T){
 const mats=new Map(),templates=new Map(),geometries=new Set();let disposed=false;
 const texels=new Uint8Array(128*128*4);let seed=18471;for(let i=0;i<texels.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const v=210+(seed>>>27);texels[i]=texels[i+1]=texels[i+2]=v;texels[i+3]=255;}const roughnessMap=new T.DataTexture(texels,128,128,T.RGBAFormat);roughnessMap.wrapS=roughnessMap.wrapT=T.RepeatWrapping;roughnessMap.magFilter=T.LinearFilter;roughnessMap.minFilter=T.LinearMipmapLinearFilter;roughnessMap.generateMipmaps=true;roughnessMap.needsUpdate=true;

 const woodPixels=new Uint8Array(128*128*4);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const j=(y*128+x)*4;const wave=Math.sin(x*.49+Math.sin(y*.057)*1.8)+.35*Math.sin(x*1.73+y*.025);const v=Math.round(230+wave*11);woodPixels[j]=v;woodPixels[j+1]=Math.max(0,v-4);woodPixels[j+2]=Math.max(0,v-8);woodPixels[j+3]=255;}const woodMap=new T.DataTexture(woodPixels,128,128,T.RGBAFormat);woodMap.wrapS=woodMap.wrapT=T.RepeatWrapping;woodMap.magFilter=T.LinearFilter;woodMap.minFilter=T.LinearMipmapLinearFilter;woodMap.generateMipmaps=true;woodMap.colorSpace=T.SRGBColorSpace;woodMap.needsUpdate=true;
 const colors={steel:[0x818a8b,.38,.8],dark:[0x30383a,.58,.55],paint:[0x8c3932,.58,.55],rubber:[0x272b28,.92,0],olive:[0x59634b,.92,0],seam:[0x30382e,.91,0],cloth:[0xb9b5a4,.94,0],dirty:[0x817763,.98,0],paper:[0xe3dcc2,.88,0],white:[0xe9e8da,.65,0],blue:[0x386c86,.62,0],amber:[0xb28b49,.58,.35],red:[0x9e4638,.73,0],wood:[0x9e7951,.91,0],grain:[0x765a3e,.96,0],plastic:[0x6998a7,.32,0],water:[0x8cbac8,.22,0],glass:[0x557e63,.22,0],lens:[0xc5d6d8,.16,.25],black:[0x1d2423,.87,0],cast:[0x343b3b,.76,.65],bright:[0xaab2ae,.3,.85],leather:[0x554037,.86,0],bristle:[0x9c875e,.98,0],polymer:[0x41494b,.78,0],slate:[0x53616a,.69,.22],bronze:[0x87745c,.54,.55],appleRed:[0xb93c25,.43,0],appleGreen:[0x859740,.48,0],bananaYellow:[0xe1c24e,.64,0],bananaTip:[0x705139,.88,0],crust:[0x9b5727,.88,0],crumb:[0xe1bd7d,.94,0],choc:[0x593120,.75,0],orange:[0xd88b26,.66,0],cream:[0xe6dbb8,.81,0],riceGrain:[0xeee1be,.87,0],ceramic:[0xb9c8b9,.27,0],bean:[0x995233,.74,0],foil:[0xb3b7b0,.42,.6],forest:[0x345a42,.69,0],milkBlue:[0x567e9f,.7,0]};
 function mat(k){if(k==='vegNatural'){if(!mats.has(k))mats.set(k,new T.MeshStandardMaterial({color:0xffffff,vertexColors:true,roughness:.94,metalness:0}));return mats.get(k);}if(!mats.has(k)){const [color,roughness,metalness]=medicalFinishes[k]??colors[k];const m=new T.MeshStandardMaterial({color,roughness,metalness,map:k==='wood'?woodMap:null,roughnessMap:(Object.hasOwn(medicalFinishes,k)||['steel','dark','paint','rubber','olive','seam','cloth','dirty','wood','grain','paper','cast','leather','bristle','polymer','slate','bronze'].includes(k))?roughnessMap:null});if(k==='plastic'||k==='glass'){m.transparent=true;m.opacity=k==='glass'?.52:.4;m.depthWrite=false;m.side=T.DoubleSide;}if(k==='medBottle'){m.transparent=true;m.opacity=.37;m.depthWrite=false;}mats.set(k,m);}return mats.get(k);}
 function medicalMaterial(key,condition){
  if(condition>=40||key==='medHoney'||key==='medBottle'||key==='medInk')return mat(key);
  const id=key+':medical-worn';
  if(!mats.has(id)){
   const material=mat(key).clone();
   material.color.lerp(new T.Color(0x81755d),.29);
   material.roughness=Math.min(1,material.roughness+.14);
   mats.set(id,material);
  }
  return mats.get(id);
 }
 function weaponMaterial(k,condition){const band=condition<=0?'broken':condition<=20?'critical':condition<=40?'damaged':condition<=60?'worn':condition<=80?'used':'good';if(band==='good')return mat(k);const id=k+':'+band;if(!mats.has(id)){const m=mat(k).clone();const factor={used:.10,worn:.24,damaged:.42,critical:.51,broken:.58}[band];m.color.lerp(new T.Color(0x554c40),factor);m.roughness=Math.min(1,m.roughness+factor*.35);m.metalness*=1-factor*.22;mats.set(id,m);}return mats.get(id);}
 const font={H:['10001','10001','11111','10001','10001'],K:['10001','10010','11100','10010','10001'],A:['01110','10001','11111','10001','10001'],B:['11110','10001','11110','10001','11110'],C:['01111','10000','10000','10000','01111'],D:['11110','10001','10001','10001','11110'],E:['11111','10000','11110','10000','11111'],F:['11111','10000','11110','10000','10000'],G:['01111','10000','10111','10001','01111'],I:['111','010','010','010','111'],L:['10000','10000','10000','10000','11111'],M:['10001','11011','10101','10001','10001'],N:['10001','11001','10101','10011','10001'],O:['01110','10001','10001','10001','01110'],P:['11110','10001','11110','10000','10000'],R:['11110','10001','11110','10100','10010'],S:['01111','10000','01110','00001','11110'],T:['11111','00100','00100','00100','00100'],U:['10001','10001','10001','10001','01110'],V:['10001','10001','10001','01010','00100'],W:['10001','10001','10101','11011','10001'],Y:['10001','01010','00100','00100','00100']};
 function build(a,lod){const root=new T.Group(),g=new T.Group();root.add(g);root.name=a.id;const detail=lod==='near',seg=detail?20:lod==='medium'?10:6;const [w,h,d]=a.dimensions;
 function mesh(geo,k,x=0,y=0,z=0,name=''){geometries.add(geo);const m=new T.Mesh(geo,mat(k));m.position.set(x,y,z);m.name=name;m.castShadow=true;m.receiveShadow=true;g.add(m);return m;}
 function box(w,h,d,k,x=0,y=0,z=0,r=0,name=''){if(!r||lod==='far')return mesh(new T.BoxGeometry(w,h,d),k,x,y,z,name);r=Math.min(r,w*.22,h*.22,d*.22);const s=new T.Shape(),X=w/2-r,Y=h/2-r,R=Math.min(r*1.1,X*.48,Y*.48);s.moveTo(-X+R,-Y);s.lineTo(X-R,-Y);s.quadraticCurveTo(X,-Y,X,-Y+R);s.lineTo(X,Y-R);s.quadraticCurveTo(X,Y,X-R,Y);s.lineTo(-X+R,Y);s.quadraticCurveTo(-X,Y,-X,Y-R);s.lineTo(-X,-Y+R);s.quadraticCurveTo(-X,-Y,-X+R,-Y);s.closePath();const b=new T.ExtrudeGeometry(s,{depth:d-2*r,bevelEnabled:true,bevelSize:r,bevelThickness:r,bevelSegments:detail?2:1,steps:1,curveSegments:detail?3:1});b.translate(0,0,-(d-2*r)/2);return mesh(b,k,x,y,z,name);}
 function cyl(rt,rb,h,k,x=0,y=0,z=0,name='',open=false){return mesh(new T.CylinderGeometry(rt,rb,h,seg,1,open),k,x,y,z,name);}
 function lathe(points,k,name=''){return mesh(new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),seg),k,0,0,0,name);}
 function tube(points,r,k,name=''){return mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p))),detail?24:10,r,detail?8:5,false),k,0,0,0,name);}
 function ring(r,t,k,y){const m=mesh(new T.TorusGeometry(r,t,detail?5:3,seg),k,0,y,0);m.rotation.x=Math.PI/2;return m;}
 function label(word,x,y,z,width,k='white',flat=false,curved=false,turn=false){if(!detail)return;const chars=[...word].map(c=>font[c]??['000','000','000','000','000']);const n=chars.reduce((s,c)=>s+c[0].length+1,0)-1,step=width/n,verts=[];let col=0;for(const ch of chars){ch.forEach((line,row)=>[...line].forEach((on,j)=>{if(on!=='1')return;const a=(col+j-n/2)*step,b=(2-row)*step,c=a+step*.86,e=b+step*.86;verts.push(a,b,0,c,b,0,c,e,0,a,b,0,c,e,0,a,e,0);}));col+=ch[0].length+1;}if(curved)for(let i=0;i<verts.length;i+=3){const theta=verts[i]/z;verts[i]=Math.sin(theta)*z;verts[i+2]=(Math.cos(theta)-1)*z;}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.computeVertexNormals();const m=mesh(geo,k,x,y,z);if(flat)m.rotation.x=-Math.PI/2;if(turn)m.rotation.z=-Math.PI/2;}
 function profile(points,depth,k,name='',bevel=.001){const shape=new T.Shape();shape.moveTo(...points[0]);for(const p of points.slice(1))shape.lineTo(...p);shape.closePath();const r=lod==='far'?0:bevel;const geo=new T.ExtrudeGeometry(shape,{depth,steps:1,bevelEnabled:r>0,bevelSize:r,bevelThickness:r,bevelSegments:detail?2:1,curveSegments:1});geo.translate(0,0,-depth/2);return mesh(geo,k,0,0,0,name);}
 function socket(name,x,y,z){const s=new T.Group();s.name='SOCKET_'+name;s.position.set(x,y,z);g.add(s);}
 function clippedOutline(cut){return [[-.5+cut,.5],[.5-cut,.5],[.5,.5-cut],[.5,-.5+cut],
  [.5-cut,-.5],[-.5+cut,-.5],[-.5,-.5+cut],[-.5,.5-cut]];}
 function packageShell(outline,layers,width,depth,key,name,x=0,z=0){
  // Footprints wind clockwise in XZ. Separate cap vertices keep the printed faces planar.
  const positions=[],uvs=[],indices=[],sides=outline.length;
  const vertex=(px,y,pz)=>{positions.push(px,y,pz);uvs.push(px/width+.5,pz/depth+.5);};
  const rim=([y,sx,sz])=>{for(const [u,v] of outline)vertex(u*width*sx,y,v*depth*sz);};
  for(const layer of layers)rim(layer);
  for(let row=0;row<layers.length-1;row++)for(let i=0;i<sides;i++){
   const a=row*sides+i,b=row*sides+(i+1)%sides,c=b+sides,d=a+sides;
   indices.push(a,b,c,a,c,d);
  }
  for(const end of [0,layers.length-1]){
   const center=positions.length/3;
   vertex(0,layers[end][0],0);rim(layers[end]);
   for(let i=0;i<sides;i++){
    const a=center+1+i,b=center+1+(i+1)%sides;
    if(end)indices.push(center,a,b);else indices.push(center,b,a);
   }
  }
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
  geometry.setIndex(indices);geometry.computeVertexNormals();
  return mesh(geometry,key,x,0,z,name);
 }
 function batchItemSurfaces(name,{keepSeparate=[],mergeSingles=false}={}){
  const groups=new Map();
  for(const surface of g.children){
   if(!surface.isMesh||keepSeparate.includes(surface.name))continue;
   if(!groups.has(surface.material))groups.set(surface.material,[]);
   groups.get(surface.material).push(surface);
  }
  for(const [material,parts] of groups){
   if(parts.length<2&&!mergeSingles)continue;
   const positions=[],normals=[],uvs=[],indices=[];
   const point=new T.Vector3(),normalMatrix=new T.Matrix3();
   for(const part of parts){
    part.updateMatrix();normalMatrix.getNormalMatrix(part.matrix);
    const geometry=part.geometry,position=geometry.attributes.position,normal=geometry.attributes.normal,uv=geometry.attributes.uv;
    const start=positions.length/3;
    for(let i=0;i<position.count;i++){
     point.fromBufferAttribute(position,i).applyMatrix4(part.matrix);positions.push(point.x,point.y,point.z);
     point.fromBufferAttribute(normal,i).applyMatrix3(normalMatrix).normalize();normals.push(point.x,point.y,point.z);
     uvs.push(uv?.getX(i)??0,uv?.getY(i)??0);
    }
    for(let i=0;i<(geometry.index?.count??position.count);i++)indices.push(start+(geometry.index?.getX(i)??i));
    g.remove(part);geometries.delete(geometry);geometry.dispose();
   }
   const geometry=new T.BufferGeometry();
   geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));
   geometry.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
   geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));
   geometry.setIndex(indices);
   const key=[...mats].find(([,candidate])=>candidate===material)[0];
   mesh(geometry,key,0,0,0,name);
  }
 }
 switch(a.key){
 case 'veg-branch':case 'veg-log':case 'veg-bamboo':case 'veg-fibre':mesh(buildVegetationResource(T,a.key,lod),'vegNatural',0,0,0,'VIS_RESOURCE');break;
 case 'displaymodule':box(w*.86,h*.86,d,'polymer',0,h*.47,0,.003);box(w*.75,h*.55,d*.14,'slate',0,h*.50,d*.46,.001);box(w*.9,h*.13,d,'amber',0,h*.94,0,.001);break;
 case 'markermodule':box(w,h*.88,d,'dark',0,h*.45,0,.003);box(w*.72,h*.23,d*.18,'amber',0,h*.72,d*.45,.001);box(w*.84,h*.12,d*.85,'slate',0,h*.94,0,.001);break;
 case 'pico':case 'harbor':case 'orin':case 'kestrel':case 'larch':case 'tern':{
  // X is visual up, Y is the authored forward axis, Z is side thickness.
  // Solid closed shells only; these are not mechanically functional models.
  const short=a.hands===1,orin=a.key==='orin',pico=a.key==='pico',larch=a.key==='larch',tern=a.key==='tern';
  const face=(points,depth,k,name)=>profile(points.map(([x,y])=>[x*w,y*h]),depth*d,k,name,Math.min(w,d)*.045);
  const panel=(x,y,sx,sy,sz,k,z=0,name='')=>box(sx*w,sy*h,sz*d,k,x*w,y*h,z*d,Math.min(w,h,d)*.035,name);
  if(short){
    face([[-.02,.08],[.33,.03],[.46,.13],[.46,orin?.55:pico?.77:.91],[pico?.22:.32,.99],[pico?.07:.10,.99],[.03,.66],[-.04,.51]],orin?.66:.80,orin?'steel':'dark','outer housing');
    face([[-.09,.10],[.16,.14],[.13,.49],[-.08,.49],[-.42,.36],[-.50,.21],[-.44,.07]],.89,orin?'wood':pico?'polymer':'rubber','handle');
    face([[-.12,.38],[.08,.40],[.12,.62],[-.20,.56],[-.24,.46]],.55,'dark','closed accent frame');
    if(orin){const m=cyl(w*.23,w*.23,d*.98,'slate',.11*w,.49*h,0,'solid round housing');m.rotation.x=Math.PI/2;m.scale.z=1.02;panel(.19,.80,.22,.36,.63,'steel',0,'solid front housing');}
    else {panel(.34,pico?.39:.48,pico?.14:.18,pico?.56:.73,.93,pico?'slate':'steel',0,'upper exterior');panel(.08,.55,.13,.60,.82,'polymer',0,'lower shell');}
    if(lod!=='far'){panel(-.46,.20,.075,.26,.95,'dark',0,'heel trim');panel(.47,.19,.06,.12,.40,'dark');panel(.47,.86,.06,.09,.32,'dark');}
    if(detail){for(const z of [-.457,.457])for(let j=0;j<4;j++)panel(-.28,.12+j*.047,.22,.012,.025,orin?'grain':'black',z,'grip texture');}
  }else{
    face([[-.36,.015],[larch?.15:.19,0],[tern?.30:.23,.17],[.10,.32],[-.13,.36],[-.20,.22],[-.49,.10]],.84,larch?'wood':tern?'polymer':'dark','rear shell');
    face([[-.05,.26],[.35,.26],[.44,.40],[.31,.64],[-.05,.70],[-.13,.49]],.91,tern?'slate':'steel','center housing');
    face([[-.11,.33],[.05,.37],[-.01,.48],[-.38,.43],[-.49,.33],[-.38,.30]],.80,larch?'wood':'rubber','grip');
    face([[-.14,.55],[.18,.54],[.24,.72],[.11,.85],[-.09,.80],[-.17,.65]],.91,larch?'wood':tern?'polymer':'dark','front shell');
    panel(.17,.80,.19,.39,.54,'dark',0,'closed front housing');
    if(tern)face([[-.12,.48],[.05,.47],[.04,.57],[-.42,.61],[-.48,.53]],.72,'polymer','solid lower accent');
    else if(larch)panel(.43,.46,.10,.18,.44,'dark',0,'top accent');
    if(lod!=='far'){panel(-.12,.018,.48,.036,.94,'rubber',0,'rear pad');panel(.34,.67,.055,.20,.43,'dark');panel(.30,.94,.065,.065,.36,'dark');}
    if(detail){for(let j=0;j<5;j++)for(const z of [-.46,.46])panel(.025,.60+j*.035,.18,.010,.025,larch?'grain':'black',z,'surface texture');}
  }
  // A flat, closed visual emitter and fictional exterior markings. No interior cutaway.
  panel(short?.22:.17,.995,short?.18:.16,.010,.55,'dark',0,'closed effect face');
  if(detail){const z=d*.52;label(a.key.toUpperCase(),.13*w,h*(short?.57:.43),z,Math.min(h*.29,w*.58),'paper',false,false,true);panel(.22,short?.38:.39,.06,.045,.025,'bronze',.51,'maker badge');}
  break;}
 case 'bat':case 'reinforcedbat':{
  lathe([[0,0],[.027,0],[.031,.012],[.019,.023],[.017,.15],[.021,.29],[.032,.53],[.034,.75],[.031,.815],[.018,.84],[0,.84]],'wood','wear');
  if(detail){for(let j=0;j<8;j++)ring(.018,.0008,'grain',.035+j*.013);}
  if(a.key==='reinforcedbat'){for(const y of [.56,.65,.74]){const r=y===.56?.033:.034;cyl(r+.002,r+.002,.043,'dark',0,y,0,'band');}if(detail)for(const y of [.56,.65,.74])for(let j=0;j<4;j++){const t=j*Math.PI/2;const m=mesh(new T.SphereGeometry(.004,6,4),'steel',Math.cos(t)*.035,y,Math.sin(t)*.035);m.scale.y=.7;}}break;}
 case 'axe':case 'hatchet':{
  const long=a.key==='axe',L=long?.86:.39,hw=long?.16:.12;
  lathe([[0,0],[.022,0],[.025,.025],[.016,.16*L/.86],[.018,.55*L/.86],[.025,L*.82],[.018,L*.92],[0,L*.92]],'wood','wear');
  profile([[-.052,L*.77],[-.04,L*.91],[.03,L*.93],[hw,L*.985],[hw*.97,L*.78],[hw*.76,L*.71],[.028,L*.79]],long?.045:.032,'dark','head',.003);
  const edge=profile([[hw*.76,L*.71],[hw*.97,L*.78],[hw,L*.985],[hw*.85,L*.97],[hw*.83,L*.79]],.009,'steel','edge',.001);edge.scale.z=1.1;edge.position.z=(long?.045:.032)/2;
  if(detail)box(.024,.012,.027,'grain',0,L*.923,0,.001);break;}
 case 'pan':{
  const p=lathe([[0,0],[.101,0],[.12,.006],[.14,.038],[.14,.044],[.136,.046],[.13,.041],[.113,.015],[0,.013]],'cast','wear');p.rotation.x=Math.PI/2;p.position.set(0,.32,-.023);
  box(.035,.12,.027,'rubber',0,.062,0,.006,'handle');box(.027,.052,.018,'dark',0,.143,0,.002);if(detail){for(const x of [-.009,.009]){const r=cyl(.003,.003,.007,'steel',x,.177,.002);r.rotation.x=Math.PI/2;}}
  break;}
 case 'kitchenknife':case 'huntingknife':case 'machete':{
  const machete=a.key==='machete',hunt=a.key==='huntingknife',L=machete?.58:hunt?.27:.30,H=machete?.135:.105,W=machete?.062:hunt?.042:.040;
  box(machete?.030:.024,H,.024,hunt?'leather':machete?'rubber':'wood',0,H/2,0,.004,'handle');
  if(hunt||machete)box(W*.85,.012,.028,'dark',0,H,0,.002);
  profile([[-W*.27,H],[W*.42,H],[W*.50,L*.76],[W*.25,L*.91],[-W*.18,L],[-W*.40,L*.72],[-W*.37,H]],machete?.006:.004,'steel','blade',.001);
  if(detail){profile([[-W*.37,H+.005],[-W*.40,L*.72],[-W*.18,L],[-W*.28,L*.72],[-W*.23,H+.005]],.002,'bright','edge',.0004);for(const y of [H*.23,H*.69]){const r=cyl(.003,.003,.025,'steel',0,y,0);r.rotation.x=Math.PI/2;}}break;}
 case 'sledge':{
  lathe([[0,0],[.029,0],[.027,.035],[.020,.21],[.019,.61],[.024,.76],[0,.78]],'wood','wear');
  box(.19,.10,.105,'dark',0,.79,0,.011,'head');if(lod!=='far')for(const x of [-.086,.086])box(.025,.09,.095,'steel',x,.79,0,.006,'face');break;}
 case 'pipe':{
  lathe([[.017,0],[.022,0],[.022,.74],[.017,.74],[.017,0]],'steel','wear');if(detail)for(const y of [.018,.035,.705,.722])ring(.022,.0009,'dark',y);break;}
 case 'shovel':{
  const L=1.08;lathe([[0,.11],[.016,.11],[.017,.77],[.025,.84],[0,.85]],'wood','wear');
  tube([[-.055,.11,0],[-.058,.044,0],[-.025,.012,0],[.025,.012,0],[.058,.044,0],[.055,.11,0],[0,.13,0],[-.055,.11,0]],.013,'dark','handle');
  box(.104,.025,.025,'rubber',0,.012,0,.004);
  profile([[-.11,.79],[.11,.79],[.105,.94],[.075,1.02],[0,L],[-.075,1.02],[-.105,.94]],.009,'steel','blade',.003);
  if(lod!=='far'){const m=box(.038,.18,.045,'dark',0,.87,.026,.008);m.rotation.x=-.15;}break;}
 case 'wrench':{
  profile([[-.014,.037],[-.012,.155],[-.032,.19],[-.034,.245],[-.016,.26],[-.012,.23],[.012,.22],[.022,.25],[.034,.238],[.032,.19],[.014,.161],[.016,.037],[0,.035]],.017,'steel','wear',.002);
  {const m=ring(.012,.004,'steel',.024);m.rotation.x=0;m.position.set(0,.024,0);if(detail)box(.011,.10,.002,'dark',0,.092,.010,.001);}break;}
 case 'golf':{
  lathe([[0,0],[.014,0],[.015,.025],[.012,.20],[.007,.24],[0,.25]],'rubber','grip');cyl(.006,.007,.73,'steel',0,.60,0,'shaft');
  profile([[-.018,.93],[.012,.92],[.095,.95],[.10,1.002],[.052,1.02],[-.01,.995]],.048,'dark','head',.006);if(detail)for(let j=0;j<5;j++)box(.07,.001,.001,'bright',.043,.956+j*.008,.025);break;}
 case 'broom':{
  cyl(.014,.016,1.10,'wood',0,.56,0,'wear');box(.31,.05,.075,'wood',0,1.11,0,.008);
  profile([[-.146,1.132],[.146,1.132],[.151,1.242],[-.151,1.242]],.092,'bristle','bristles',.004);
  if(lod!=='far')for(let j=0;j<(detail?30:10);j++){const x=-.142+j*.284/((detail?30:10)-1),len=.105+.009*Math.sin(j*2.1);for(const z of [-.048,.048]){const m=box(.003,len,.003,j%3===0?'grain':'bristle',x,1.136+len/2,z);m.rotation.z=.035*Math.sin(j*1.8);}}break;}
 case 'hoe':{
  cyl(.015,.017,1.15,'wood',0,.575,0,'wear');const neck=box(.043,.15,.04,'dark',0,1.17,.018,.005);neck.rotation.x=-.5;
  const blade=profile([[-.105,.015],[.105,.015],[.093,.17],[-.093,.17]],.012,'steel','head',.003);blade.rotation.x=.88;blade.position.set(0,1.19,.028);if(detail)box(.042,.067,.035,'dark',0,1.17,.02,.004);break;}
 case 'spear':{
  // Stylized exterior game prop; not an engineering or fabrication model.
  lathe([[0,0],[.017,0],[.019,.08],[.017,.45],[.021,.86],[.018,1.20],[.016,1.35],[.010,1.47],[0,1.55]],'wood','wear');
  if(detail)for(let j=0;j<7;j++)ring(.019,.001,'cloth',.70+j*.015);break;}
 case 'crowbar':tube([[0,.015,0],[0,.19,0],[0,.52,0],[.015,.61,0],[.06,.633,0],[.078,.594,0]],.012,'paint','wear');box(.032,.035,.02,'steel',.075,.592,0,.003).rotation.z=-.5;box(.025,.05,.022,'steel',0,.025,0,.002);if(detail)for(let j=0;j<4;j++)box(.003,.035,.001,'steel',-.005+j*.003,.28+j*.04,.012);socket('GRIP',0,.15,0);break;
 case 'flashlight':lathe([[0,0],[.019,0],[.021,.005],[.021,.115],[.026,.125],[.026,.163],[.023,.17],[0,.17]],'dark','wear');cyl(.020,.020,.002,'lens',0,.170,0,'charge');for(let j=0;j<(detail?9:3);j++)ring(.021,.0012,'rubber',.023+j*.009);ring(.026,.0015,'steel',.155);box(.012,.006,.004,'rubber',0,.105,.021,.001);socket('GRIP',0,.045,0);break;
 case 'battery':cyl(.0071,.0071,.047,'amber',0,.024,0);cyl(.003,.003,.003,'steel',0,.049,0);cyl(.0068,.0068,.002,'steel',0,.001,0);cyl(.0072,.0072,.013,'black',0,.038,0);label('AA',0,.024,.0073,.010,'white',false,true);break;
 case 'backpack':box(.28,.41,.146,'olive',0,.215,-.014,.032,'bagBody');box(.24,.17,.065,'seam',0,.13,.077,.018,'bagPocket');box(.245,.012,.007,'black',0,.21,.111,.002);for(const s of [-1,1]){tube([[s*.088,.39,-.066],[s*.103,.31,-.103],[s*.1,.12,-.107],[s*.105,.055,-.066]],.012,'seam');box(.038,.018,.014,'dark',s*.10,.14,-.10,.002);}tube([[-.046,.408,-.01],[-.04,.436,-.01],[.04,.436,-.01],[.046,.408,-.01]],.008,'seam');label('VEYRA',0,.27,.062,.095,'paper');if(detail){for(const side of [-1,1]){box(.009,.31,.006,'seam',side*.112,.21,.061,.001);box(.039,.07,.012,'olive',side*.119,.075,.056,.002);}} socket('BACK',0,.22,-.075);break;
 case 'water':lathe([[0,0],[.027,0],[.033,.009],[.033,.145],[.031,.159],[.017,.182],[.015,.193],[0,.193]],'plastic','shell');cyl(.028,.030,.139,'water',0,.077,0,'liquid');cyl(.017,.017,.013,'blue',0,.198,0);cyl(.0333,.0333,.061,'paper',0,.096,0,'label',true);label('VEYRA',0,.101,.0335,.047,'blue',false,true);if(detail)for(let j=0;j<3;j++)ring(.032,.001,'plastic',.023+j*.009);break;
 case 'can':lathe([[0,.003],[.036,.003],[.036,.107],[.033,.107],[.033,.008],[0,.008]],'steel');cyl(.0365,.0365,.073,'olive',0,.055,0,'label',true);ring(.035,.002,'steel',.004);ring(.035,.002,'steel',.108);cyl(.031,.031,.002,'steel',0,.109,0,'lid');cyl(.030,.030,.002,'bean',0,.096,0,'contents');if(detail)for(let j=0;j<12;j++){const t=j*2.399963,r=.024*Math.sqrt((j+.5)/12);const m=mesh(new T.SphereGeometry(.0045,8,5),'bean',r*Math.cos(t),.099,r*Math.sin(t),'beanPiece');m.scale.set(1,.55,.72);m.rotation.y=t;}const tab=ring(.008,.0018,'steel',.111);tab.scale.x=.65;tab.name='lidTab';label('BEANS',0,.055,.0367,.052,'paper',false,true);break;
 case 'snack':box(.116,.031,.174,'amber',0,.017,0,.008,'packaging');for(const z of [-.086,.086])box(.12,.006,.008,'paper',0,.009,z,.001);box(.080,.001,.103,'red',0,.033,0);label('TRAIL',0,.034,-.019,.064,'paper',true);label('BITES',0,.034,.024,.064,'paper',true);if(detail)for(let j=0;j<9;j++)box(.002,.002,.006,'grain',-.048+j*.012,.013,.087);break;

 case 'apple':{
  const m=lathe([[0,.004],[.014,.001],[.026,.004],[.034,.014],[.039,.034],[.037,.052],[.029,.066],[.016,.071],[.008,.065],[0,.066]],'appleRed','fruit');
  // Gentle asymmetry and color variation in actual mesh, no extra texture.
  const pa=m.geometry.attributes.position;for(let j=0;j<pa.count;j++){const x=pa.getX(j),y=pa.getY(j),z=pa.getZ(j),a0=Math.atan2(z,x),k=1+.035*Math.cos(a0*5)*Math.pow(Math.max(0,Math.abs(y-.035)/.04),1.5);pa.setXYZ(j,x*k,y,z*k);}m.geometry.computeVertexNormals();
  const stem=cyl(.0018,.0026,.015,'grain',0,.074,0,'fruitStem');stem.rotation.z=-.23;
  if(detail){const leaf=profile([[0,0],[.012,.006],[.021,.002],[.014,-.004]],.0008,'forest','fruitLeaf',0);leaf.position.set(.002,.079,0);leaf.rotation.x=.8;}
  break;}
 case 'banana':{
  // Tapered curved peel, not a straight cylinder.
  const n=detail?22:lod==='medium'?12:7,rad=detail?12:lod==='medium'?8:5,ps=[],uv=[],ix=[];
  for(let i=0;i<=n;i++){const u=i/n,t=-1.04+2.08*u,rr=.003+.014*Math.pow(Math.sin(Math.PI*u),.55);for(let j=0;j<rad;j++){const q=j/rad*Math.PI*2,r=rr*(1+.05*Math.cos(q*5));ps.push(.097*Math.sin(t)-r*Math.cos(q)*Math.sin(t),.014+.065*(1-Math.cos(t))+r*Math.cos(q)*Math.cos(t),r*Math.sin(q));uv.push(u,j/rad);}}
  for(let i=0;i<n;i++)for(let j=0;j<rad;j++){const a0=i*rad+j,b0=i*rad+(j+1)%rad,c0=a0+rad,d0=b0+rad;ix.push(a0,b0,c0,b0,d0,c0);}const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(ps,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.setIndex(ix);geo.computeVertexNormals();mesh(geo,'bananaYellow',0,0,0,'fruit');
  for(const sign of [-1,1]){const tip=cyl(.0035,.005,.012,'bananaTip',sign*.085,.048,0,'fruitTip');tip.rotation.z=-sign*.93;}
  break;}
 case 'rice':case 'crackers':case 'chocolate':{
  const rice=a.key==='rice',cr=a.key==='crackers',base=rice?'cream':cr?'orange':'choc',accent=rice?'forest':cr?'cream':'red';
  box(w*.95,h*.91,d*.94,base,0,h*.5,0,Math.min(d*.17,.007),'packaging');
  for(const y of [h*.028,h*.972])box(w,h*.055,d*.66,'foil',0,y,0,.001,!rice&&y>h*.5?'packetSeal':'');
  box(w*.88,h*.29,d*.024,accent,0,h*.63,d*.476,.001);
  label(rice?'KALDRAN':cr?'VEYRA':'GREYSPINE',0,h*.67,d*.53,w*.76,rice?'paper':cr?'choc':'paper');
  label(rice?'RICE':cr?'CRACKERS':'COCOA',0,h*.53,d*.53,w*.69,rice?'forest':cr?'choc':'paper');
  if(lod!=='far'){box(w*.68,h*.16,d*.02,rice?'riceGrain':cr?'crumb':'choc',0,h*.27,d*.49,.001);}
  if(detail){for(let j=0;j<6;j++)box(w*.008,h*.035,d*.02,'dark',w*(-.30+j*.036),h*.115,d*.496);}
  if(!rice){const v=box(w*.65,h*.13,d*.75,cr?'crumb':'choc',0,h*.97,0,.002,'foodInterior');v.visible=false;}
  break;}
 case 'bread':{
  // Rounded, domed loaf, with restrained score marks.
  const face=[[-w*.44,0],[w*.44,0],[w*.49,h*.08],[w*.50,h*.48],[w*.47,h*.65],[w*.40,h*.80],[w*.28,h*.92],[w*.13,h*.98],[-w*.13,h*.98],[-w*.28,h*.92],[-w*.40,h*.80],[-w*.47,h*.65],[-w*.50,h*.48],[-w*.49,h*.08]];
  profile(face,d*.96,'crust','foodInterior',.003);const cut=profile(face.map(([x,y])=>[x*.90,h*.075+y*.85]),d*.015,'crumb','breadCut',.001);cut.position.z=d*.49;
  if(lod!=='far')for(let i=0;i<(detail?5:3);i++){const z=-d*.35+i*d*.7/((detail?5:3)-1);const m=box(w*.68,.002,.006,'crumb',0,h*.961,z,.001,'score');m.rotation.y=.25;}
  break;}
 case 'juice':case 'milk':{
  const milk=a.key==='milk',base=milk?'cream':'orange',accent=milk?'milkBlue':'forest';
  box(w,h*(milk?.83:.96),d,base,0,h*(milk?.415:.48),0,.002,'packaging');
  if(milk){profile([[-w*.49,h*.81],[w*.49,h*.81],[w*.49,h*.86],[0,h*.98],[-w*.49,h*.86]],d*.94,'cream','cartonRoof',.001);box(w*.022,h*.022,d*.98,'milkBlue',0,h*.982,0,.001);}
  else {box(w*.92,h*.025,d*.92,'cream',0,h*.969,0,.001);}
  cyl(w*.16,w*.16,h*.045,accent,w*.22,h*.90,0,'cartonCap');
  box(w*.91,h*.28,d*.02,accent,0,h*.59,d*.50,.001);label('VEYRA',0,h*.65,d*.54,w*.78,'paper');label(milk?'MILK':'JUICE',0,h*.46,d*.54,w*.74,milk?'milkBlue':'cream');
  if(detail){box(w*.70,h*.16,d*.01,milk?'milkBlue':'cream',0,h*.23,d*.508,.001);}
  break;}
 case 'mug':{
  const r=.040;lathe([[0,0],[r*.82,0],[r,.007],[r,.09],[r*.92,.092],[r*.86,.085],[r*.86,.012],[0,.012]],'ceramic','mugShell');
  tube([[.038,.078,0],[.063,.074,0],[.077,.052,0],[.064,.025,0],[.039,.020,0]],.006,'ceramic','handle');
  cyl(r*.84,r*.84,.066,'water',0,.045,0,'vesselLiquid');
  if(detail){ring(r,.001,'forest',.075);ring(r,.001,'forest',.070);}
  break;}
 case 'opener':{
  for(const sign of [-1,1]){const m=box(.017,.020,.128,'polymer',sign*.014,.012,-.020,.003);m.rotation.y=sign*.11;box(.015,.013,.045,'steel',sign*.011,.012,.052,.002);}
  const wheel=cyl(.013,.013,.008,'steel',0,.014,.071,'wheel');const knob=box(.044,.009,.016,'dark',.004,.024,.05,.003);break;}
 case 'fieldmedpack':{
  const outline=[[-.43,.5],[.39,.5],[.5,.39],[.5,-.34],[.35,-.5],[-.45,-.5],[-.5,-.42],[-.5,.42]];
  const folds=detail?[[0,.91,.90],[.005,1,1],[.034,1,1],[.041,.96,.93],[.043,.88,.90]]:
   lod==='medium'?[[0,.92,.91],[.006,1,1],[.036,1,1],[.043,.90,.92]]:[[0,.94,.94],[.005,1,1],[.043,.90,.92]];
  packageShell(outline,folds,w,d,'medIvory','folded paper and foil wrapper');
  box(w*.91,.002,d*.23,'medClay',0,.044,-d*.30,.0006,'field supply band');
  box(w*.87,.002,d*.026,'medInk',0,.045,d*.34,0,'tear-strip print');
  if(lod!=='far'){
   packageShell(outline,[[.001,1,1],[.004,1,1]],w*.96,d*.98,'medFoil','heat-folded lower edge');
   box(w*.021,.010,d*.74,'medClay',w*.48,.035,0,.001,'side seal turnover');
  }
  if(detail){
   label('VEYRA',0,.046,-d*.30,w*.62,'medIvory',true);
   label('FIELD',0,.044,d*.03,w*.51,'medInk',true);
   for(const z of [-.043,.044])for(let i=0;i<16;i++)box(.003,.0008,.004,'medFoil',(i-7.5)*.007,.041,z,0,'seam press');
  }
  break;}
 case 'dressingpacket':{
  const outline=[[-.45,.5],[.38,.5],[.5,.36],[.5,.16],[.46,.10],[.5,.04],[.5,-.40],[.40,-.5],[-.46,-.5],[-.5,-.43],[-.5,.42]];
  packageShell(outline,[[0,.98,1],[.0018,1,1],[.0025,.99,.99]],w,d,'medFoil','pinched foil perimeter');
  const pouch=lod==='far'?[[.001,1,1],[.008,.92,.86]]:[[.001,1,1],[.0054,.98,.93],[.007,.94,.89],[.008,.80,.76]];
  packageShell(clippedOutline(.1),pouch,w*.78,d*.86,'medIvory','low central pad impression');
  box(w*.12,.0007,d*.65,'medTeal',-w*.33,.007,0,.0001,'printed foil band');
  if(lod!=='far')box(w*.53,.0006,d*.052,'medTeal',w*.04,.008,-d*.16,0,'dressing field rule');
  if(detail){
   label('DRESS',w*.045,.0082,d*.06,w*.49,'medInk',true);
   for(const z of [-.026,.026])for(let i=0;i<18;i++)box(.0011,.0005,.003,'medIvory',(i-8.5)*.00355,.0027,z,0,'crimp mark');
  }
  break;}
 case 'carebottle':{
  const r=w*.5;
  const body=detail?[[0,0],[r*.74,0],[r*.89,.002],[r,.009],[r,.066],[r*.98,.079],[r*.84,.088],[r*.64,.093],[r*.49,.099],[r*.49,.112],[0,.112]]:
   lod==='medium'?[[0,0],[r*.83,0],[r,.010],[r,.072],[r*.89,.084],[r*.49,.099],[r*.49,.112],[0,.112]]:
   [[0,0],[r*.86,0],[r,.010],[r,.079],[r*.49,.099],[0,.112]];
  lathe(body,'medBottle','frosted molded shell');
  const fluidHeight=.068;
  const liquid=cyl(r*.91,r*.91,fluidHeight,'medHoney',0,.008,0,'CARE_LIQUID');
  liquid.geometry.translate(0,fluidHeight/2,0);
  const capRadius=r*.61;
  lathe([[0,.096],[capRadius*.90,.096],[capRadius,.099],[capRadius,.118],[capRadius*.86,.121],[0,.121]],'medTeal','CARE_CAP');
  if(lod!=='far')cyl(r*.68,r*.68,.0035,'medInk',0,.098,0,'cap seal band');
  // An upper band leaves the reservoir readable from front and side.
  cyl(r*1.003,r*1.003,.019,'medIvory',0,.069,0,'care label',true);
  if(detail){
   label('CARE',0,.069,r*1.011,.038,'medInk',false,true);
   for(let i=0;i<16;i++){
    const angle=i*Math.PI/8;
    const rib=box(.0014,.016,.0018,'medTeal',Math.sin(angle)*capRadius,.109,Math.cos(angle)*capRadius,0,'cap traction rib');
    rib.rotation.y=angle;
   }
  }
  break;}
 case 'coldpack':{
  const outline=clippedOutline(.095);
  packageShell(outline,[[0,.96,.97],[.0022,1,1],[.0033,.98,.99]],w,d,'medWeld','welded cooling pack skirt');
  const layers=lod==='far'?[[.002,1,1],[.021,.90,.86]]:
   [[.002,.96,.98],[.006,1,1],[.015,.99,.99],[.021,.93,.88],[.022,.76,.70]];
  for(const sign of [-1,1])packageShell(outline,layers,w*.475,d*.90,'medFilm','rounded cooling chamber',w*.237*sign);
  box(w*.035,.002,d*.94,'medWeld',0,.004,0,0,'center weld');
  box(w*.29,.001,d*.27,'medIvory',-w*.235,.0221,.003,.0002,'cold pack brand panel');
  if(lod!=='far')for(const sign of [-1,1])box(w*.31,.0008,.002,'medWeld',sign*w*.235,.019,d*.31,0,'seal witness line');
  if(detail){
   label('COLD',-w*.235,.0229,.003,w*.25,'medInk',true);
   label('KALD',w*.235,.0223,0,w*.29,'medIvory',true);
   for(const z of [-.037,.037])for(let i=0;i<14;i++)box(.003,.0006,.0014,'medFilm',(i-6.5)*.0075,.0037,z,0,'crimp stitch');
  }
  break;}
 case 'firstaid':{
  box(.207,.080,.135,'olive',0,.042,0,.009,'fabric shell');
  box(.207,.004,.005,'black',0,.047,.069,0,'zipper track');
  box(.088,.003,.043,'medInk',0,.083,0,.0006,'woven pouch badge');
  box(.065,.002,.008,'medIvory',0,.085,.012,.0003,'reflective trim');
  if(detail){
   label('CARE',0,.0852,-.011,.062,'medIvory',true);
   box(.018,.008,.012,'medFoil',.080,.048,.070,.0016,'zip pull');
   for(let i=0;i<17;i++)box(.003,.0013,.0008,'medFoil',(i-8)*.009,.048,.0717,0,'zipper teeth');
  }
  tube([[-.04,.04,-.066],[-.034,.04,-.080],[.034,.04,-.080],[.04,.04,-.066]],.004,'seam','belt loop');
  break;}
 case 'bandage':lathe([[.015,0],[.032,0],[.032,.05],[.015,.05],[.015,0]],'cloth','fabric');lathe([[.010,0],[.015,0],[.015,.05],[.010,.05],[.010,0]],'paper');if(detail)for(let j=0;j<3;j++)ring(.025+j*.002,.0007,'paper',.050);break;
 case 'medbox':box(.09,.028,.055,'paper',0,.014,0,.001,'packaging');box(.018,.001,.055,'blue',-.030,.0285,0);label('MED',.012,.029,0,.042,'blue',true);break;
 case 'key':{const head=ring(.010,.003,'amber',.003);head.position.z=.019;box(.010,.005,.043,'amber',0,.003,-.010,.001);for(let j=0;j<4;j++)box(.004+(j%2)*.002,.005,.005,'amber',.006,.003,-.018-j*.005,.0006);break;}
 case 'screwdriver':lathe([[0,0],[.010,0],[.0125,.014],[.010,.058],[.012,.078],[.007,.086],[0,.086]],'red','wear');cyl(.003,.003,.111,'steel',0,.142,0);box(.006,.011,.002,'steel',0,.194,0,.0005);if(detail)for(let j=0;j<6;j++){const m=box(.003,.054,.003,'rubber',Math.sin(j*Math.PI/3)*.010,.04,Math.cos(j*Math.PI/3)*.010,.0004);m.rotation.y=j*Math.PI/3;}socket('GRIP',0,.043,0);break;
 case 'hammer':box(.027,.278,.028,'wood',0,.14,0,.006,'wear');box(.104,.041,.035,'steel',0,.296,0,.004);const face=cyl(.021,.021,.026,'steel',-.051,.296,0);face.rotation.z=Math.PI/2;for(const z of [-.011,.011])tube([[.030,.305,z],[.052,.295,z],[.064,.277,z]],.006,'dark');socket('GRIP',0,.078,0);break;
 case 'tape':lathe([[.029,0],[.049,0],[.049,.048],[.029,.048],[.029,0]],'dark');lathe([[.024,0],[.029,0],[.029,.048],[.024,.048],[.024,0]],'paper');if(detail)for(let j=0;j<4;j++)ring(.046-j*.003,.0006,'steel',.048);break;
 case 'plank':box(.12,.025,1,'wood',0,.0125,0,.002);if(detail)for(let j=0;j<12;j++){const x=-.053+j*.009;const grain=box(.0007,.0002,.92,'grain',x,.0251,0);grain.rotation.y=.002*Math.sin(j);}break;
 case 'scrap':{const sh=new T.Shape();sh.moveTo(-.075,-.05);sh.lineTo(-.025,-.08);sh.lineTo(.06,-.073);sh.lineTo(.075,.035);sh.lineTo(.033,.08);sh.lineTo(-.065,.045);sh.closePath();const geo=new T.ExtrudeGeometry(sh,{depth:.006,bevelEnabled:true,bevelSize:.001,bevelThickness:.001,bevelSegments:1});const m=mesh(geo,'steel',0,.011,0,'wear');m.rotation.x=-Math.PI/2;box(.11,.003,.011,'dark',0,.02,0,.001).rotation.y=.2;break;}
 case 'rag':{const geo=new T.PlaneGeometry(.18,.15,detail?14:5,detail?12:5);geo.rotateX(-Math.PI/2);const p=geo.attributes.position;for(let j=0;j<p.count;j++){const x=p.getX(j),z=p.getZ(j);p.setY(j,.009+.007*Math.sin(x*56+z*15)+.004*Math.cos(z*47));}geo.computeVertexNormals();mesh(geo,'cloth',0,0,0,'fabric');for(const z of [-.071,.071])tube(Array.from({length:9},(_,j)=>{const x=-.086+j*.0215;return [x,.009+.007*Math.sin(x*56+z*15)+.004*Math.cos(z*47)+.0007,z];}),.00065,'paper');break;}
 case 'glass':lathe([[0,0],[.029,0],[.032,.01],[.032,.145],[.027,.166],[.014,.183],[.013,.221],[.016,.223],[.016,.229],[.010,.229],[.010,.216],[.010,.184],[.024,.163],[.028,.145],[.028,.012],[0,.008]],'glass','shell');cyl(.0324,.0324,.053,'paper',0,.086,0,'label',true);label('KALD',0,.086,.0328,.045,'olive',false,true);break;
 case 'notebook':box(.134,.013,.193,'paper',0,.009,0,.001);for(const y of [.001,.017])box(.14,.002,.2,'blue',0,y,0,.0004);box(.007,.018,.2,'dark',-.068,.009,0,.001);box(.075,.0005,.055,'paper',.008,.0185,-.038);label('NOTES',.008,.019,-.038,.060,'dark',true);if(detail)for(let j=0;j<3;j++)box(.12,.0004,.0005,'grain',0,.005+j*.003,.097);break;
 case 'fuel':box(.26,.295,.144,'red',0,.151,0,.015,'wear');for(const s of [-1,1]){box(.16,.008,.005,'dark',0,.15,s*.073,.001).rotation.z=.62;box(.16,.008,.005,'dark',0,.15,s*.073,.001).rotation.z=-.62;}tube([[-.095,.291,0],[-.08,.345,0],[.04,.345,0],[.075,.291,0]],.012,'red');cyl(.025,.025,.023,'dark',.099,.314,0);label('FUEL',0,.085,.074,.087,'paper');socket('GRIP',-.02,.345,0);break;
 }
 // Batch static parts by material. The care liquid keeps its own transform and the cap remains addressable.
 if(medicalGrip[a.key])batchItemSurfaces('MEDICAL_SURFACE',{keepSeparate:['CARE_LIQUID','CARE_CAP']});
 if(a.ranged)batchItemSurfaces('RANGED_SURFACE',{mergeSingles:true});
 // Normalize authored bounding box to declared design dimensions, keeping exact grounded pivot.
 root.updateMatrixWorld(true);let b=new T.Box3().setFromObject(g);const size=b.getSize(new T.Vector3());g.scale.set(w/size.x,h/size.y,d/size.z);root.updateMatrixWorld(true);b=new T.Box3().setFromObject(g);g.position.set(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);root.updateMatrixWorld(true);
 // Normalized model-local attachment metadata, not a new equipment system.
 const reused={crowbar:{hands:1,grip:[0,.15,0],contact:[.035,.60,0]},hammer:{hands:1,grip:[0,.078,0],contact:[-.048,.296,0]},screwdriver:{hands:1,grip:[0,.043,0],contact:[0,.196,0]},plank:{hands:2,grip:[0,.013,-.31],secondary:[0,.013,-.13],contact:[0,.013,.40]}}[a.key];
 if(a.ranged){const put=(name,p)=>{const x=new T.Group();x.name='SOCKET_'+name;x.position.fromArray(p);root.add(x);};const short=a.hands===1;put('GRIP_PRIMARY',[-w*(short?.31:.30),h*(short?.22:.36),0]);if(!short)put('GRIP_SECONDARY',[-w*.025,h*.62,0]);put('HOLSTER',[0,h*.45,0]);put('CONTACT',[w*.20,h*.995,0]);put('EFFECT',[w*.20,h,0]);put('MUZZLE',[w*.20,h,0]);put('COSMETIC_OPTIC',[w*.47,h*(short?.54:.46),0]);put('COSMETIC_LIGHT',[-w*.08,h*(short?.77:.71),0]);put('RELOAD_VISUAL',[-w*.23,h*(short?.23:.42),0]);root.traverse(n=>{if(n.isMesh)n.userData.weaponBase=[...mats].find(([,m])=>m===n.material)?.[0]??'steel';});}
 else if(a.alias||reused){const legacy=root.getObjectByName('SOCKET_GRIP'),primary=legacy?legacy.getWorldPosition(new T.Vector3()).toArray():reused?.grip??[0,a.grip,0],second=reused?.secondary??[0,a.secondary??0,0],contact=reused?.contact??[0,a.contact,0];const put=(name,p)=>{const x=new T.Group();x.name='SOCKET_'+name;x.position.fromArray(p);root.add(x);};put('GRIP_PRIMARY',primary);if((a.hands??reused.hands)===2)put('GRIP_SECONDARY',second);put('HOLSTER',[0,h*.45,0]);put('CONTACT',contact);put('EFFECT',contact);root.traverse(n=>{if(n.isMesh)n.userData.weaponBase=[...mats].find(([,m])=>m===n.material)?.[0]??'steel';});}
 if(medicalGrip[a.key]){
  const [x,y,z]=medicalGrip[a.key];
  for(const [name,position] of [['GRIP',[w*x,h*y,d*z]],['GRIP_PRIMARY',[w*x,h*y,d*z]],['DISPLAY',[0,h*.52,0]]]){
   const anchor=new T.Group();anchor.name='SOCKET_'+name;anchor.position.fromArray(position);root.add(anchor);
  }
  const keys=new Map([...mats].map(([key,material])=>[material,key]));
  g.traverse(surface=>{if(surface.isMesh)surface.userData.medicalBase=keys.get(surface.material);});
 }
 if(a.pickupOnly){const display=new T.Group();display.name='SOCKET_DISPLAY';display.position.set(0,h*.5,0);root.add(display);}
 if(FOOD_VISUAL_KEYS.includes(a.key)){
  const put=(name,p)=>{const x=new T.Group();x.name='SOCKET_'+name;x.position.fromArray(p);root.add(x);};put('GRIP',[0,h*.45,0]);put('GRIP_PRIMARY',[0,h*.45,0]);put('DISPLAY',[0,h*.5,0]);
  root.traverse(n=>{if(n.isMesh){n.userData.foodKey=a.key;n.userData.foodBase=[...mats].find(([,m])=>m===n.material)?.[0];n.userData.baseY=n.position.y;n.userData.baseScaleY=n.scale.y;}});
 }
 const remaster=replaceItemVisual(T,a,lod,g);if(remaster){g.userData.hvrOriginal=true;remaster.userData.hvrItemKey=a.key;root.add(remaster);}
 return root;
 }
 function template(a,lod='near'){if(disposed)throw Error('Asset library disposed');const k=a.key+':'+lod;if(!templates.has(k))templates.set(k,build(a,lod));return templates.get(k);}
 function apply(root,state={}){root.traverse(n=>{if(n.userData.hvrItemKey){const key=n.userData.hvrItemKey,original=n.parent?.children.find(o=>o.userData.hvrOriginal);const fallback=(['snack','can','apple'].includes(key)&&(state.opened||(state.portion??1)<1||(state.freshness??100)<25))||(key==='backpack'&&state.dirty)||(key==='flashlight'&&((state.charge??1)<=0||(state.condition??100)<40))||((state.condition??100)<40);n.visible=!fallback;if(key==='backpack'){n.userData.fullHvrScale??=n.scale.toArray();n.scale.fromArray(n.userData.fullHvrScale);if(!state.loaded)n.scale.z*=.86;}if(original)original.visible=!!fallback;}if(!n.isMesh)return;
 if(n.userData.medicalBase){
  n.material=medicalMaterial(n.userData.medicalBase,state.condition??100);
  if(n.name==='CARE_LIQUID'){
   const fraction=Math.max(0,Math.min(1,state.fill??1));n.visible=fraction>0;n.scale.y=fraction;
  }
  return;
 }
 if(n.name==='liquid'){const f=Math.max(0,Math.min(1,state.fill??1));n.visible=f>.005;n.scale.y=Math.max(.001,f);n.position.y=.007+.0695*f;}if(n.name==='vesselLiquid'){const f=Math.max(0,Math.min(1,state.fill??0));n.visible=f>.005;n.scale.y=Math.max(.001,f);n.position.y=.012+.033*f;}if(n.name==='foodInterior'&&['crackers','chocolate'].includes(n.userData.foodKey))n.visible=!!state.opened&&(state.portion??1)>0;if(n.name==='beanPiece')n.visible=!!state.opened&&(state.portion??1)>0;if(n.name==='contents')n.position.y=.010+.086*Math.max(0,Math.min(1,state.portion??1));if(n.name==='beanPiece')n.position.y=n.userData.baseY-.086*(1-Math.max(0,Math.min(1,state.portion??1)));if(n.name==='cartonCap'||n.name==='packetSeal')n.visible=!state.opened;
 if(n.userData.foodKey&&['fruit','fruitStem','fruitLeaf','fruitTip','foodInterior','breadCut','score'].includes(n.name)&&['apple','banana','bread'].includes(n.userData.foodKey)){const stale=(state.freshness??100)<25;const key=n.userData.foodBase;const id=key+':food-stale';if(stale&&!mats.has(id)){const m=mat(key).clone();m.color.lerp(new T.Color(0x514b30),.58);m.roughness=Math.max(.85,m.roughness);mats.set(id,m);}n.material=stale?mats.get(id):mat(key);}
 if(n.name==='lid'||n.name==='lidTab')n.visible=!state.opened;if(n.name==='contents')n.visible=!!state.opened;if(n.name==='wear'||n.name==='packaging'||n.name==='fabric'||n.name==='charge'){n.userData.baseMaterialKey??=[...mats].find(([,m])=>m===n.material)?.[0]??'dark';n.material=n.name==='fabric'&&state.dirty?mat('dirty'):n.name==='charge'&&state.charge<=0?mat('dark'):((n.name==='wear'||n.name==='packaging')&&state.condition<40)?mat('dirty'):mat(n.userData.baseMaterialKey);}if(n.userData.weaponBase)n.material=weaponMaterial(n.userData.weaponBase,Math.max(0,Math.min(100,state.condition??100)));if(n.name==='bagBody'||n.name==='bagPocket')n.scale.z=state.loaded?1:.86;});const model=root.userData.assetId?root:root.children[0];if(model?.children[0]&&['apple','banana','bread'].includes(model.children[0].children.find(n=>n.isMesh)?.userData.foodKey)){const g=model.children[0],f=Math.cbrt(Math.max(.001,Math.min(1,state.portion??1)));g.userData.fullScale??=g.scale.toArray();g.userData.fullPosition??=g.position.toArray();g.scale.fromArray(g.userData.fullScale).multiplyScalar(f);g.position.fromArray(g.userData.fullPosition).multiplyScalar(f);}return root;}
 function instantiate(a,lod='near',state={},pose='display'){const root=template(a,lod).clone(true);root.userData.assetId=a.id;root.userData.lod=lod;apply(root,state);if(pose==='ground'&&(a.pose==='lay'||a.pose==='layFlat')){const wrapper=new T.Group();if(a.pose==='layFlat')root.rotation.x=Math.PI/2;else root.rotation.z=Math.PI/2;wrapper.add(root);wrapper.updateMatrixWorld(true);const b=new T.Box3().setFromObject(root);root.position.set(-(b.min.x+b.max.x)/2,-b.min.y,-(b.min.z+b.max.z)/2);wrapper.userData={assetId:a.id,lod};return wrapper;}return root;}
 function bounds(a,pose='ground'){const o=instantiate(a,'near',{},pose);return new T.Box3().setFromObject(o);}
 const construction=constructionAdapter(T,{mats,templates,geometries,mat,roughnessMap,isDisposed:()=>disposed});
 function dispose(){if(disposed)return;disposed=true;construction.dispose();for(const m of mats.values())m.dispose();for(const g of geometries)g.dispose();roughnessMap.dispose();woodMap.dispose();templates.clear();mats.clear();geometries.clear();}
 return {instantiate,template,apply,bounds,dispose,construction:Object.freeze({instantiate:construction.instantiate,release:construction.release,stats:construction.stats,groundFit:construction.groundFit}),stats:()=>({templates:templates.size,geometries:geometries.size,materials:mats.size})};
}

// Purely cosmetic projections. The same B01 item ID is the sole source of truth.
export function syncCosmeticModules(root,engine,registry,id,library,lod='near'){
 let changed=false;const desired=engine.mountedModules?.(id)??[];
 for(const [slot,marker] of [['cosmetic-optic','SOCKET_COSMETIC_OPTIC'],['cosmetic-light','SOCKET_COSMETIC_LIGHT']]){const socket=root.getObjectByName(marker);if(!socket)continue;const next=desired.find(m=>m.slot===slot);let node=socket.children.find(c=>c.userData.cosmeticInstance);
  if(node&&node.userData.cosmeticInstance!==next?.instanceId){node.removeFromParent();node=null;changed=true;}
  if(next&&!node){const a=assetFor(registry.get(next.definitionId));if(a){node=library.instantiate(a,lod);node.name='COSMETIC_'+next.instanceId;node.userData.cosmeticInstance=next.instanceId;socket.add(node);changed=true;}}
 }return changed;
}

// B06-P06: fixture-only visual kit. No recipes, item definitions, or live placement.
export const CONSTRUCTION_KIT=Object.freeze({version:1,live:false,siteId:'B06:site:barrier:west-grass:01',sitePosition:Object.freeze([24,1.91,-60]),siteEnvelope:Object.freeze([1.6,1,.4]),stockDefinition:'PZ-MAT-001',stockDimensions:Object.freeze([.12,.025,1]),approval:'NOT APPROVED',deferred:Object.freeze(['opening-barricade: no approved aperture/egress/fastening','shelter: P01 perimeter failed','partial-build: no persistent partial structure state']),stockProposal:Object.freeze({planks:9,nailPack:'PZ-MAT-004',approved:false,reason:'Visual BOM only; P02 two-plank fixture cannot fund this geometry'})});
export function constructionLODFor(projectedPixels){if(!Number.isFinite(projectedPixels)||projectedPixels<0)throw Error('Invalid projected size');return projectedPixels>=160?'near':projectedPixels>=64?'medium':'far';}
const C_LODS=['near','medium','far'],C_STATES=['intact','repair','damaged','ghost'];
const C_PARTS=Object.freeze(['board','post','brace','fastener','barrier']);
// All stock lengths sum to 7.58 m (four .8 rails, three .84 posts, three .38 feet,
// four .18 braces); 1.42 m remains as offcut/kerf allowance. No inventory mutation.
const C_ROWS=Object.freeze([
 ...[.42,.73].flatMap((y,j)=>[-.4,.4].map((x,i)=>({name:`rail${j}-${i}`,size:[.12,.025,.8],p:[x,y,.025],r:[0,Math.PI/2,Math.PI/2],kind:'rail'}))),
 ...[-.70,0,.70].map((x,i)=>({name:'post'+i,size:[.12,.025,.84],p:[x,.445,0],r:[-Math.PI/2,0,0],kind:'post'})),
 ...[-.70,0,.70].map((x,i)=>({name:'foot'+i,size:[.12,.025,.38],p:[x,.0125,0],r:[0,0,0],kind:'foot'})),
 ...[-.70,.70].flatMap((x,i)=>[-1,1].map((s,j)=>({name:`brace${i}-${j}`,size:[.12,.025,.18],p:[x,.093,s*.065],r:[s*Math.PI/4,0,0],kind:'brace'})))
]);
// Atlas is original, deterministic and lazy. Long grain and end grain share one map;
// the existing item roughness family remains unchanged and is reused on the material.
function makeConstructionAtlas(T){const w=1024,h=512,p=new Uint8Array(w*h*4);let seed=840606;for(let y=0;y<h;y++)for(let x=0;x<w;x++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const u=(x%512)/511,v=y/511,noise=((seed>>>24)/255-.5)*7;const q=u+.019*Math.sin(v*9)+.007*Math.sin(v*33),knot=Math.exp(-((u-.67)**2/.003+(v-.34)**2/.014)),rings=x<512?Math.sin(q*167+5*knot)+.46*Math.sin(q*493+Math.sin(v*18)):Math.sin(Math.hypot((u-.33)*1.12,(v-.68)*.83)*126+Math.sin(u*11+v*7)*1.2);const g=10*rings+noise-24*knot,i=(y*w+x)*4;for(let c=0;c<3;c++)p[i+c]=Math.max(0,Math.min(255,[181,145,105][c]+g));p[i+3]=255;}const t=new T.DataTexture(p,w,h,T.RGBAFormat);t.colorSpace=T.SRGBColorSpace;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t;}
// Indexed prism, flat per-face normals; 8-sided chamfer only at near LOD.
function constructionPrism(T,[w,h,l],lod){const a=w/2,b=h/2,c=l/2,r=lod==='near'?Math.min(.002,b*.2):0;const cross=r?[[-a+r,-b],[a-r,-b],[a,-b+r],[a,b-r],[a-r,b],[-a+r,b],[-a,b-r],[-a,-b+r]]:[[-a,-b],[a,-b],[a,b],[-a,b]];const p=[],uv=[],ix=[];const vert=(q,z,u,v,end=false)=>{p.push(q[0],q[1],z);uv.push((end?516:4)+u*503,4+v*503);};for(let i=0;i<cross.length;i++){const q=cross[i],s=cross[(i+1)%cross.length],n=p.length/3;vert(q,-c,0,0);vert(s,-c,1,0);vert(s,c,1,1);vert(q,c,0,1);ix.push(n,n+1,n+2,n,n+2,n+3);}for(const z of [-c,c]){const n=p.length/3;for(const q of cross)vert(q,z,q[0]/w+.5,q[1]/h+.5,true);for(let i=1;i<cross.length-1;i++)if(z>0)ix.push(n,n+i,n+i+1);else ix.push(n,n+i+1,n+i);}const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv.map((v,i)=>v/(i%2?512:1024)),2));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingBox();g.computeBoundingSphere();return g;}
function constructionAdapter(T,{mats,templates,geometries,mat,roughnessMap,isDisposed}){let atlas=null;const clones=new Set();const material=(state,kind)=>{const key='B06:material:'+state+':'+kind;if(!mats.has(key)){let m;if(state==='ghost')m=new T.MeshBasicMaterial({color:0x72b5a1,transparent:true,opacity:.35,depthWrite:false});else if(kind==='metal')m=mat('steel').clone();else {atlas??=makeConstructionAtlas(T);m=mat('wood').clone();m.map=atlas;m.roughnessMap=roughnessMap;m.color.setHex(state==='repair'?0xffe1b7:state==='damaged'?0xa68b72:0xe1c5a3);m.roughness=state==='damaged'?.98:.88;}m.name=key;mats.set(key,m);}return mats.get(key);};
 const geometry=(size,lod,metal=false)=>{const k='B06:geometry:'+size.join(':')+':'+(lod==='near'?'near':'coarse')+':'+metal;let g=cache.get(k);if(!g){g=metal?new T.CylinderGeometry(.0035,.0035,.002,lod==='near'?8:4):constructionPrism(T,size,lod);cache.set(k,g);geometries.add(g);}return g;};const cache=new Map();
 function instantiate(id,lod='near',state='intact'){if(isDisposed())throw Error('Asset library disposed');if(!C_PARTS.includes(id)||!C_LODS.includes(lod)||!C_STATES.includes(state))throw Error('Unapproved construction asset or variant');const key='B06:'+id+':'+lod+':'+state;if(!templates.has(key)){const root=new T.Group();root.name='VIS_B06_'+id;const sockets=[];const proxies=[];function socket(name,p){const o=new T.Group();o.name='SOCKET_'+name;o.position.fromArray(p);root.add(o);sockets.push({name,position:p});}function part(row){const m=new T.Mesh(geometry(row.size,lod),material(state==='repair'&&row.name!=='rail1-0'?'intact':state,'wood'));m.name='VIS_'+row.name;m.position.fromArray(row.p);m.rotation.set(...row.r,'YXZ');m.castShadow=state!=='ghost';m.receiveShadow=state!=='ghost';root.add(m);m.updateMatrix();const b=m.geometry.boundingBox.clone().applyMatrix4(m.matrix);proxies.push({id:'COL_B06_'+row.name,center:b.getCenter(new T.Vector3()).toArray(),size:b.getSize(new T.Vector3()).toArray(),shape:'box',conservative:true});}
 function nail(name,p,rotation=[Math.PI/2,0,0]){const m=new T.Mesh(geometry([.007,.002,.007],lod,true),material(state,'metal'));m.name='VIS_fastener_'+name;m.position.fromArray(p);m.rotation.set(...rotation);root.add(m);}
 if(id==='barrier'){for(const r of C_ROWS)part(r);for(const x of [-.70,0,.70])for(const y of [.42,.73]){socket('JOINT_'+x+'_'+y,[x,y,.039]);if(lod!=='far'){for(const dx of (lod==='near'?[-.018,.018]:[0]))nail(x+':'+y+':'+dx,[x+dx,y,.039]);}}for(const x of [-.70,0,.70])socket('GROUND_'+x,[x,0,0]);socket('ANCHOR',[0,0,0]);}
 else if(id==='fastener'){nail('detail',[0,.001,0],[0,0,0]);socket('ANCHOR',[0,0,0]);}
 else {const length=id==='board'?1:id==='post'?.84:.18;const size=[.12,.025,length];const upright=id==='post';part({name:id,size,p:[0,upright?length/2:.0125,0],r:[upright?-Math.PI/2:0,0,0]});socket('END_A',upright?[0,0,0]:[0,.0125,-length/2]);socket('END_B',upright?[0,length,0]:[0,.0125,length/2]);socket('ANCHOR',[0,0,0]);}
 root.userData={fixtureOnly:true,approved:false,assetId:'B06:'+id,lod,state,sockets,collisionProxies:state==='ghost'?[]:proxies};templates.set(key,root);}const o=templates.get(key).clone(true);clones.add(o);return o;}
 return {instantiate,groundFit(groundAt){if(typeof groundAt!=='function')throw Error('Ground sampler required');const [x,y,z]=CONSTRUCTION_KIT.sitePosition,offsets=[];for(const r of C_ROWS.filter(r=>r.kind==='foot'))for(const dx of [-.06,0,.06])for(const dz of [-.19,0,.19])offsets.push(groundAt(x+r.p[0]+dx,z+r.p[2]+dz)-y);const min=Math.min(...offsets),max=Math.max(...offsets);return {ok:offsets.every(Number.isFinite)&&min>=-.006&&max<=.025,min,max,samples:offsets,live:false};},release(o){if(!clones.delete(o))return false;o.removeFromParent();return true;},stats:()=>({templates:[...templates.keys()].filter(k=>k.startsWith('B06:')).length,geometries:cache.size,materials:[...mats.keys()].filter(k=>k.startsWith('B06:')).length,atlas:atlas?[1024,512]:null,active:clones.size}),dispose(){for(const o of clones)o.removeFromParent();clones.clear();atlas?.dispose();atlas=null;cache.clear();}};
}

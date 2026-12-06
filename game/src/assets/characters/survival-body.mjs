import * as T from 'three';
import {createMotionDriver} from 'pz/survival-animation.mjs';
import {headVertices,headTriangles,hairVertices,hairTriangles,eyeballCenters,faceMaps} from 'pz/survival-head-asset.mjs';
import {createAdventurer,disposeAdventurerAssets} from 'pz/adventurer.mjs';
// Original survivor-only resources moved to the untouched P10 backup.
const survivorSurfaces=[];const faceDetail={};

const textureLoader=typeof document==='undefined'?null:new T.TextureLoader();
const faceTextures=textureLoader?await Promise.all(faceMaps.map(async src=>{
  const texture=await textureLoader.loadAsync(src);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
})):[];
async function loadSurfaceMap(src,srgb){
  if(!src||!textureLoader)return null;
  const map=await textureLoader.loadAsync(src);
  if(srgb)map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=4;
  return map;
}
const survivorMaterials=[];
let weaveTexture=null,hairTexture=null;
function weave(){
  if(weaveTexture)return weaveTexture;
  const size=128,data=new Uint8Array(size*size*4);
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    const waveX=Math.sin(x*Math.PI/4+y*Math.PI/8),waveY=Math.cos(y*Math.PI/4-x*Math.PI/8);
    const materialNoise=Math.sin(x*12.9898+y*78.233)*1.7;
    data[i]=128+19*waveX+materialNoise;data[i+1]=128+19*waveY+materialNoise;data[i+2]=252;data[i+3]=255;
  }
  const map=new T.DataTexture(data,size,size);
  map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,5);
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.generateMipmaps=true;map.anisotropy=4;map.needsUpdate=true;
  weaveTexture=map;return map;
}
function hairStrands(){
  if(hairTexture)return hairTexture;
  const size=256,bytes=new Uint8Array(size*size*4);
  for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
    const part=x+.24*y+.0011*(y-120)**2;
    const broad=Math.sin(part*.399)+.55*Math.sin(part*.774+.2*Math.cos(y*.024));
    const fine=Math.sin(part*2.03+.4*Math.sin(y*.055))+Math.sin(part*1.12-y*.09)*.61;
    const gleam=Math.round(T.MathUtils.clamp(198+21*broad+13*fine,108,249));
    bytes[i]=gleam;bytes[i+1]=gleam;bytes[i+2]=gleam;bytes[i+3]=255;
  }
  const texture=new T.DataTexture(bytes,size,size);
  texture.colorSpace=T.SRGBColorSpace;texture.generateMipmaps=true;
  texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;
  texture.anisotropy=4;texture.needsUpdate=true;hairTexture=texture;
  return texture;
}
function decode(text,Type){
  return new Type(Uint8Array.from(atob(text),value=>value.charCodeAt(0)).buffer);
}

const JOINTS = [
  ['hips',-.0,.87,0], ['spine',0,1.05,0,0], ['chest',0,1.35,0,1],
  ['neck',0,1.515,0,2], ['head',0,1.585,0,3],
  ['shoulderR',-.218,1.425,0,2], ['elbowR',-.254,1.175,0,5], ['handR',-.267,.951,.012,6],
  ['shoulderL',.218,1.425,0,2], ['elbowL',.254,1.175,0,8], ['handL',.267,.951,.012,9],
  ['thighR',-.103,.915,0,0], ['kneeR',-.105,.487,.013,11], ['ankleR',-.106,.094,-.019,12],
  ['thighL',.103,.915,0,0], ['kneeL',.105,.487,.013,14], ['ankleL',.106,.094,-.019,15],
  ['toeR',-.106,.054,.087,13], ['toeL',.106,.054,.087,16],
];
const FABRIC=0, SHORTS=1, SKIN=2, SOLE=3, UPPER=4, HAIR=5, DETAIL=6, WHITE=7, EYE=8, PUPIL=9, THREAD=10, FACE=11;
const survivorFaceMaterials=[];
const matCache = new Map();
const bodyGeometries=new Map(),firstPersonGeometries=new Map();

function sculpt(survivor) {
  const buckets = Array.from({length:12+(survivor?survivorSurfaces.length:0)},()=>({p:[],color:[],j:[],w:[],uv:[],indices:[],normals:[],seams:[],grip:null,blink:null}));
  const skin = (a,b=a,f=0)=>[a,b,Math.max(0,Math.min(1,f))];
  function form(mat, rows, {segments=20, ribs=0, pose=()=>skin(0), dark=1, surface=()=>1}={}) {
    const out=buckets[mat], off=out.p.length/3,stride=segments+1;
    for(let r=0;r<rows.length;r++)out.seams.push([off+r*stride,off+r*stride+segments]);
    for(let r=0;r<rows.length;r++){
      const [y,x,z,rx,rz,wrinkle=0]=rows[r];
      for(let k=0;k<=segments;k++){
        const t=k/segments*Math.PI*2, sin=Math.sin(t), cos=Math.cos(t);
        const textile=(Math.sin(t*7+r*.9)+.58*Math.sin(t*13-r*1.7))*wrinkle;
        const edge=1+textile+(ribs?Math.cos(t*ribs)*.045:0);
        const radius=edge*surface(t,y);
        const px=x+rx*cos*radius, pz=z+rz*sin*radius;
        out.p.push(px,y,pz);out.uv.push(k/segments,y*.78);
        const light=dark*(.94+.045*Math.sin(t*3+r*.9)+.085*Math.sin(t*5+r*.4))*(1-textile*.35);
        out.color.push(light,light,light);
        const [a,b,f]=pose(y,px,pz);
        out.j.push(a,b,0,0);out.w.push(1-f,f,0,0);
        if(r<rows.length-1&&k<segments){const n=off+r*stride+k,m=n+1;
          out.indices.push(n,n+stride,m,m,n+stride,m+stride);}
      }
    }
  }
  const rb=(y,a,b,start,end)=>skin(a,b,(y-start)/(end-start));
  const body=y=>y<1.11?rb(y,0,1,.91,1.11):rb(y,1,2,1.11,1.38);
  if(!survivor){
    form(FABRIC,[
      [.846,0,0,.122,.072],[.856,0,0,.156,.108],[.895,0,.001,.168,.113,.02],
      [.953,0,.003,.178,.117,.027],[1.015,0,.0,.174,.115,.022],[1.090,0,.006,.168,.111,.024],
      [1.18,0,.008,.177,.122,.027],[1.26,0,.007,.191,.126,.027],[1.348,0,.006,.219,.121,.02],
      [1.421,0,-.003,.230,.102,.02],[1.453,0,-.005,.186,.089,.018],[1.49,0,-.006,.077,.072],
      [1.494,0,-.004,.077,.071],[1.487,0,-.004,.052,.050],
    ],{pose:body,segments:56});
    form(DETAIL,[[.847,0,.001,.155,.108],[.857,0,.001,.167,.114],[.901,0,.001,.167,.114],[.910,0,.001,.164,.109]],{pose:body,segments:56,ribs:42});
    form(FABRIC,[[1.315,0,-.103,.045,.018],[1.333,0,-.123,.089,.029],[1.386,0,-.129,.137,.044,.05],
      [1.453,0,-.114,.127,.047,.04],[1.503,0,-.068,.100,.050,.04],[1.531,0,-.062,.075,.029],
      [1.536,0,-.061,.043,.018]],{pose:y=>rb(y,2,3,1.45,1.56),segments:32,dark:.82});
    form(FABRIC,[[.956,0,.099,.095,.015],[.975,0,.110,.116,.026],[1.031,0,.112,.120,.028],
      [1.105,0,.117,.082,.024],[1.116,0,.118,.065,.011]],{pose:body,segments:32,dark:.78});
    for(const sign of [-1,1]){
      const a=sign<0?5:8,e=a+1,h=a+2,t=sign<0?11:14,k=t+1,n=t+2,toe=sign<0?17:18;
      const sleeve=y=>y<1.17?rb(y,h,e,.965,1.17):rb(y,e,a,1.17,1.405);
      form(FABRIC,[[.958,sign*.268,.012,.035,.034],[.986,sign*.267,.010,.045,.043],
        [1.035,sign*.265,.007,.047,.045,.03],[1.096,sign*.264,.004,.051,.049,.049],
        [1.156,sign*.254,.001,.055,.054,.045],[1.22,sign*.242,-.003,.060,.059,.036],
        [1.315,sign*.227,-.003,.065,.061,.028],[1.390,sign*.212,-.004,.075,.076,.03],
        [1.438,sign*.203,-.004,.056,.061],[1.46,sign*.165,-.005,.001,.001]],{pose:sleeve,segments:36});
      form(DETAIL,[[.955,sign*.268,.012,.036,.033],[.969,sign*.268,.01,.041,.039],
        [.999,sign*.266,.008,.042,.039],[1.005,sign*.265,.008,.039,.037]],{pose:sleeve,segments:24,ribs:23});
      form(SKIN,[[.864,sign*.270,.029,.023,.014],[.890,sign*.269,.024,.031,.020],
        [.928,sign*.268,.015,.031,.024],[.966,sign*.267,.012,.021,.021]],{pose:()=>skin(h),segments:22});
      for(let i=0;i<4;i++){
        const cx=sign*(.249+i*.013), len=1-Math.abs(1-i)*.13;
        form(SKIN,[[.891-.054*len,cx,.035,.003,.004],[.899-.054*len,cx,.031,.0061,.0074],
          [.877,cx,.026,.0063,.008],[.909,cx,.020,.0068,.008]],{pose:()=>skin(h),segments:10,dark:1.02});
      }
      form(SKIN,[[.863,sign*.239,.056,.003,.004],[.878,sign*.236,.055,.008,.008],
        [.894,sign*.237,.046,.010,.010],[.927,sign*.247,.027,.012,.010]],{pose:()=>skin(h),segments:12});
      const shorts=y=>y>.77?rb(y,t,0,.77,.923):rb(y,k,t,.44,.86);
      form(SHORTS,[[.463,sign*.102,.014,.066,.061],[.471,sign*.102,.014,.078,.070],[.51,sign*.101,.011,.080,.074,.029],
        [.585,sign*.102,.002,.085,.080,.022],[.659,sign*.103,-.003,.089,.085,.028],[.724,sign*.104,-.008,.099,.092,.028],
        [.794,sign*.099,-.006,.105,.109,.034],[.865,sign*.086,-.005,.091,.112,.018],[.920,sign*.077,-.003,.077,.097]],{pose:shorts,segments:40});
      form(SKIN,[[.122,sign*.106,-.020,.031,.031],[.181,sign*.106,-.020,.033,.036],[.249,sign*.106,-.027,.042,.048],
        [.321,sign*.105,-.033,.049,.057],[.374,sign*.104,-.019,.048,.055],[.447,sign*.104,.001,.044,.048],
        [.493,sign*.104,.013,.048,.050],[.550,sign*.104,.007,.051,.056]],{pose:y=>rb(y,n,k,.16,.49),segments:26});
      form(DETAIL,[[.07,sign*.106,-.019,.038,.044],[.101,sign*.106,-.02,.037,.041],[.164,sign*.106,-.02,.034,.036],
        [.181,sign*.106,-.019,.035,.038],[.185,sign*.106,-.02,.032,.035]],{pose:()=>skin(n),segments:22,ribs:21});
      const shoe=(y,x,z)=>rb(z,n,toe,.024,.166);
      form(SOLE,[[.003,sign*.107,.040,.058,.120],[.014,sign*.107,.043,.061,.132],[.036,sign*.107,.044,.060,.131],
        [.050,sign*.107,.044,.056,.125],[.055,sign*.107,.044,.052,.117]],{pose:shoe,segments:32});
      form(UPPER,[[.051,sign*.107,.045,.054,.123],[.074,sign*.107,.043,.054,.119],[.092,sign*.107,.023,.048,.094],
        [.115,sign*.107,-.005,.042,.059],[.127,sign*.107,-.021,.036,.041]],{pose:shoe,segments:32});
    }
    form(DETAIL,[[1.472,0,.002,.061,.057],[1.479,0,.003,.064,.061],[1.490,0,.003,.063,.060],[1.496,0,.003,.058,.055]],{pose:y=>rb(y,2,3,1.44,1.53),segments:44,ribs:34});
    for(const sign of [-1,1]){
      form(THREAD,[[1.326,sign*.063,.114,.0024,.0024],[1.365,sign*.062,.126,.0024,.0024],
        [1.41,sign*.053,.107,.0025,.0025],[1.468,sign*.040,.068,.003,.003]],{pose:body,segments:10});
    }
  }
  if(survivor)form(DETAIL,[[1.246,0,.008,.107,.071],[1.325,0,.009,.109,.076],
    [1.397,0,.006,.099,.082],[1.452,0,.006,.077,.069],[1.475,0,.003,.063,.058],
    [1.484,0,.003,.061,.055],[1.486,0,.003,.056,.052]],{pose:y=>rb(y,2,3,1.43,1.52),segments:40,dark:.87});
  function sourceMesh(mat,attributes,faces,blink){
    const bucket=buckets[mat],start=bucket.p.length/3;
    const points=decode(attributes,Float32Array),indices=decode(faces,Uint16Array);
    if(blink)bucket.blink=decode(blink,Float32Array);
    for(let i=0;i<points.length;i+=8){
      let [x,y,z,nx,ny,nz,u,v]=points.subarray(i,i+8);
      const normalIndex=bucket.p.length/3;
      const chest=survivor&&mat===FACE?1-T.MathUtils.smoothstep(y,1.452,1.522):0;
      if(chest){x*=1-.10*chest;z*=1-.13*chest;}
      bucket.p.push(x,y,z);bucket.uv.push(u,v);
      bucket.normals.push([normalIndex,nx,ny,nz]);
      const neutral=!survivor&&mat===HAIR?.80+.17*Math.sin(x*323+z*431)*Math.sin(x*189-z*81):1;
      bucket.color.push(neutral,neutral,neutral);
      const a=mat===HAIR?1:Math.max(0,Math.min(1,(y-1.49)/.10));
      bucket.j.push(3,4,2,0);bucket.w.push((1-a)*(1-chest),a*(1-chest),chest,0);
    }
    for(const i of indices)bucket.indices.push(start+i);
  }
  sourceMesh(FACE,headVertices,headTriangles,survivor?faceDetail.blink:null);
  if(survivor){
    for(const [slot,part] of [[HAIR,faceDetail.hair],[WHITE,faceDetail.eyes],[EYE,faceDetail.brows],[PUPIL,faceDetail.lashes]]){
      sourceMesh(slot,part.attributes,part.triangles,part.blink);
    }
  }else sourceMesh(HAIR,hairVertices,hairTriangles);
  if(!survivor)for(const [x,y,z] of eyeballCenters){
    form(WHITE,[[y-.010,x,z,.002,.002],[y-.0065,x,z,.0085,.0085],
      [y,x,z,.0115,.0120],[y+.0065,x,z,.0085,.0085],[y+.010,x,z,.002,.002]],
      {pose:()=>skin(4),segments:26,dark:1});
    form(EYE,[[y-.0050,x,z+.0104,.001,.0007],[y-.0035,x,z+.0105,.0035,.0011],
      [y,x,z+.0107,.0048,.00115],[y+.0035,x,z+.0104,.0034,.0010],[y+.0050,x,z+.0101,.001,.0007]],
      {pose:()=>skin(4),segments:20,dark:1});
    form(PUPIL,[[y-.0024,x,z+.0118,.0004,.0004],[y-.0018,x,z+.0119,.0016,.00059],
      [y,x,z+.0120,.0024,.00075],[y+.0020,x,z+.01185,.0013,.00065]],
      {pose:()=>skin(4),segments:14,dark:1});
  }
  if(survivor)for(const [slot,surface] of survivorSurfaces.entries()){
    const bucket=buckets[12+slot],points=decode(surface.attributes,Float32Array),skin=decode(surface.skin,Uint8Array);
    bucket.grip=surface.grip?decode(surface.grip,Float32Array):null;
    for(let i=0;i<points.length;i+=8){
      const [x,y,z,nx,ny,nz,u,v]=points.subarray(i,i+8);
      bucket.normals.push([i/8,nx,ny,nz]);
      bucket.p.push(x,y,z);bucket.uv.push(u,v);bucket.color.push(1,1,1);
      for(let j=0;j<4;j++){
        bucket.j.push(skin[i+j]);bucket.w.push(skin[i+4+j]/255);
      }
    }
    for(const index of decode(surface.triangles,Uint16Array))bucket.indices.push(index);
  }
  const p=[],c=[],j=[],w=[],uv=[],idx=[],seams=[],normals=[],geometry=new T.BufferGeometry();
  const morphs={grip:[],blink:[]};
  for(const [i,b] of buckets.entries()){
    if(!b.indices.length)continue;
    const off=p.length/3;geometry.addGroup(idx.length,b.indices.length,i);
    p.push(...b.p);c.push(...b.color);j.push(...b.j);w.push(...b.w);uv.push(...b.uv);
    for(const [a,z] of b.seams)seams.push([a+off,z+off]);
    for(const [index,x,y,z] of b.normals)normals.push([index+off,x,y,z]);
    for(const value of b.indices)idx.push(off+value);
    if(b.grip)morphs.grip.push([off,b.grip]);
    if(b.blink)morphs.blink.push([off,b.blink]);
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geometry.setAttribute('color',new T.Float32BufferAttribute(c,3));
  geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(j,4));
  geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(w,4));
  geometry.setIndex(idx);geometry.computeVertexNormals();
  for(const [name,parts] of Object.entries(morphs)){
    if(!parts.length)continue;
    const positions=new Float32Array(p.length),directions=new Float32Array(p.length);
    for(const [offset,delta] of parts){
      for(let i=0;i<delta.length;i+=6){
        const start=offset*3+i/2;
        positions.set(delta.subarray(i,i+3),start);
        directions.set(delta.subarray(i+3,i+6),start);
      }
    }
    const position=new T.BufferAttribute(positions,3),normal=new T.BufferAttribute(directions,3);
    position.name=normal.name=name;
    (geometry.morphAttributes.position??=[]).push(position);
    (geometry.morphAttributes.normal??=[]).push(normal);
    geometry.morphTargetsRelative=true;
  }
  const attr=geometry.attributes.normal,n=new T.Vector3();
  for(const [a,b] of seams){
    n.set(attr.getX(a)+attr.getX(b),attr.getY(a)+attr.getY(b),attr.getZ(a)+attr.getZ(b)).normalize();
    attr.setXYZ(a,n.x,n.y,n.z);attr.setXYZ(b,n.x,n.y,n.z);
  }
  for(const [i,x,y,z] of normals)attr.setXYZ(i,x,y,z);
  geometry.computeBoundingSphere();
  return geometry;
}

function firstPersonMesh(source){
  const visible=new T.BufferGeometry();
  for(const [key,attr] of Object.entries(source.attributes))visible.setAttribute(key,attr);
  visible.morphAttributes=source.morphAttributes;
  visible.morphTargetsRelative=source.morphTargetsRelative;
  const pos=source.attributes.position,index=source.index.array,triangles=[];
  for(const group of source.groups){
    const start=triangles.length;
    for(let i=group.start;i<group.start+group.count;i+=3){
      const a=index[i],b=index[i+1],c=index[i+2];
      if(Math.max(pos.getY(a),pos.getY(b),pos.getY(c))<1.54)triangles.push(a,b,c);
    }
    if(triangles.length>start)visible.addGroup(start,triangles.length-start,group.materialIndex);
  }
  visible.setIndex(triangles);visible.computeBoundingSphere();return visible;
}

function palette(variant) {
  if(matCache.has(variant))return matCache.get(variant);
  const colors=[
    [0x333940,0x424739,0xb7866e,0xaea89a,0x2b3034,0x241b16,0x282b2c,0xc6c3b6,0x4f4739,0x1e1613,0x9e9e8c],
    [0x575041,0x313935,0x8b8a68,0x504c42,0x383a37,0x29251f,0x414039,0xbbbc9a,0x748979,0x29312e,0x6f6554],
    [0x394a52,0x53483f,0x8c7e6e,0x6d6d61,0x323b43,0x312a26,0x2c3740,0xbdc2b2,0x85969a,0x34393e,0x959692],
    [0x65463c,0x554735,0x7d826c,0x61544c,0x4d423d,0x352e26,0x433532,0xc4c2ab,0x898573,0x3c332d,0x806f69],
  ][variant%4];
  const m=[...colors,0xffffff].map((color,i)=>{
    if(!variant){
      const portrait=survivorFaceMaterials.find(([slot])=>slot===i);
      if(portrait)return portrait[1];
    }
    const cloth=i===FABRIC||i===SHORTS||i===DETAIL||i===UPPER;
    const eye=i===EYE||i===WHITE||i===PUPIL;
    return new T.MeshStandardMaterial({color,vertexColors:true,
      map:i===FACE?faceTextures[variant%4]??null:i===HAIR?hairStrands():null,
      normalMap:cloth?weave():null,...(cloth?{normalScale:new T.Vector2(.23,.23)}:{}),
      roughness:i===SKIN||i===FACE?.68:eye?.36:i===HAIR?.69:.91});
  });
  if(!variant)m.push(...survivorMaterials);
  matCache.set(variant,m);return m;
}

export function equipmentModel(item){
  const root=new T.Group();root.name='VIS_'+item.toUpperCase();
  const mat=(c,r=.78,m=0)=>new T.MeshStandardMaterial({color:c,roughness:r,metalness:m});
  const box=(w,h,d,color,x=0,y=0,z=0)=>{
    const obj=new T.Mesh(new T.BoxGeometry(w,h,d),mat(color));obj.position.set(x,y,z);root.add(obj);return obj;
  };
  if(item==='crowbar'){
    const path=new T.CatmullRomCurve3([new T.Vector3(0,-.15,0),new T.Vector3(0,.20,0),
      new T.Vector3(.003,.45,0),new T.Vector3(.052,.49,0),new T.Vector3(.093,.445,0)],false,'centripetal');
    root.add(new T.Mesh(new T.TubeGeometry(path,20,.014,8,false),mat(0x66332d,.59,.48)));
    box(.045,.037,.023,0x818481,.092,.444,0).rotation.z=-.7;
    box(.025,.104,.027,0x272c2d,0,-.021,0);
  }else if(item==='flashlight'||item==='water'||item==='battery'){
    const water=item==='water',light=item==='flashlight',height=water?.19:light?.14:.075;
    const body=new T.Mesh(new T.CylinderGeometry(water?.032:.023,water?.033:.024,height,18),
      mat(water?0x80aaae:light?0x313832:0xb5a054,.36,light?.44:0));body.position.y=height*.5;root.add(body);
    const top=new T.Mesh(new T.CylinderGeometry(water?.019:light?.033:.017,water?.023:light?.034:.018,.031,18),
      mat(water?0xc8dce0:light?0xb7c4ba:0xb3b5ad,.4,.2));top.position.y=height+.006;root.add(top);
    if(water){const band=new T.Mesh(new T.CylinderGeometry(.033,.034,.072,18,1,true),mat(0xd5d9bc,.82));band.position.y=.091;root.add(band);}
  }else if(item==='backpack'){
    const bag=new T.Mesh(new T.CapsuleGeometry(.13,.12,6,16),mat(0x4b544a));bag.scale.z=.51;bag.position.z=-.073;
    const pocket=new T.Mesh(new T.CapsuleGeometry(.104,.025,5,14),mat(0x373f35));pocket.scale.z=.37;pocket.position.set(0,-.078,-.127);root.add(bag,pocket);
    for(const sign of [-1,1])box(.028,.26,.025,0x272d28,sign*.096,0,-.018);
  }else if(item==='medicine'){
    box(.21,.081,.135,0xb2bca9,0,.043);
    box(.081,.003,.028,0x973e38,0,.085);
    box(.029,.003,.080,0x973e38,0,.086);
    box(.037,.016,.010,0x3d554d,0,.041,.071);
  }else{
    box(.165,.043,.108,item==='food'?0xc2a66c:0x686e65,0,.025);
    box(.072,.003,.104,0x6c4d3f,.010,.049);
  }
  root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
  return root;
}

export function createBody(variant=0){
  if(!variant)return createAdventurer();
  const group=new T.Group();group.name=variant?'PZ infected':'PZ-CHR-001';
  const bones=JOINTS.map(([name,x,y,z,parent])=>{
    const b=new T.Bone();b.name=name;
    const joint=JOINTS[parent];b.position.set(x-(joint?.[1]??0),y-(joint?.[2]??0),z-(joint?.[3]??0));return b;
  });
  for(const [i,j] of JOINTS.entries())if(j[4]!==undefined)bones[j[4]].add(bones[i]);
  const survivor=!variant;
  if(!bodyGeometries.has(survivor))bodyGeometries.set(survivor,sculpt(survivor));
  const geometry=bodyGeometries.get(survivor);
  const mesh=new T.SkinnedMesh(geometry,palette(variant));
  mesh.name='VIS_weighted_character';mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;
  mesh.add(bones[0]);mesh.bind(new T.Skeleton(bones));group.add(mesh);
  const attach=(name,parent,x,y,z)=>{
    const socket=new T.Group();socket.name='SOCKET_'+name;socket.position.set(x,y,z);bones[parent].add(socket);return socket;
  };
  const sockets={right:attach('HAND_R',7,survivor?-.004:-.006,survivor?-.069:-.030,survivor?.038:.026),left:attach('HAND_L',10,.006,-.030,.026),
    back:attach('BACK',2,0,-.04,-.123),hip:attach('HIP',0,.19,.02,-.018)};
  const motion=createMotionDriver(group,mesh,bones,variant);
  const blinkIntervals=[3.9,4.7,3.25,5.1,4.2];
  let faceTime=0,nextBlink=2.8,blinkCount=0;
  const animate=(dt,options)=>{
    motion.frame(dt,options);
    if(survivor){
      const step=Math.max(0,Math.min(.1,dt));
      const grip=options?.arm==='crowbar'||options?.arm==='flashlight'?1:0;
      const values=mesh.morphTargetInfluences,index=mesh.morphTargetDictionary;
      values[index.grip]=T.MathUtils.damp(values[index.grip],grip,18,step);
      faceTime+=step;
      const sinceBlink=faceTime-nextBlink;
      if(sinceBlink>=.21){nextBlink+=blinkIntervals[blinkCount%blinkIntervals.length];blinkCount++;}
      values[index.blink]=sinceBlink<.08?T.MathUtils.smoothstep(sinceBlink,0,.075):1-T.MathUtils.smoothstep(sinceBlink,.09,.21);
    }
  };
  return {group,bones,mesh,sockets,animate,motion,dispose(){motion.dispose();mesh.skeleton.dispose();},setFirstPerson(active){
    if(active&&!firstPersonGeometries.has(survivor))firstPersonGeometries.set(survivor,firstPersonMesh(geometry));
    mesh.geometry=active?firstPersonGeometries.get(survivor):geometry;
  }};
}

export function disposeBodyAssets(){
  disposeAdventurerAssets();
  for(const geometry of bodyGeometries.values())geometry.dispose();
  for(const geometry of firstPersonGeometries.values())geometry.dispose();
  bodyGeometries.clear();firstPersonGeometries.clear();
  for(const materials of matCache.values())for(const material of materials)material.dispose();
  matCache.clear();weaveTexture?.dispose();hairTexture?.dispose();weaveTexture=hairTexture=null;
  for(const texture of faceTextures)texture.dispose();
  for(const material of survivorMaterials){material.map?.dispose();material.normalMap?.dispose();}
  for(const [,material] of survivorFaceMaterials){material.map?.dispose();material.normalMap?.dispose();}
}

export function createFirstPersonGrip(){
  const root=new T.Group();
  root.name='Animated first person right hand';
  const cloth=new T.MeshStandardMaterial({color:new T.Color(.04857445,.04040794,.01510690),roughness:.72});
  const skin=new T.MeshStandardMaterial({color:new T.Color(.4937654,.3343081,.1907181),roughness:.72});
  const cuff=new T.MeshStandardMaterial({color:new T.Color(.07880145,.06787445,.02964019),roughness:.85});
  const sleeve=new T.Mesh(new T.CylinderGeometry(.040,.065,.32,20),cloth);
  sleeve.position.set(.055,-.130,.060);sleeve.rotation.set(-.47,0,.31);
  const ribbing=new T.Mesh(new T.CylinderGeometry(.039,.043,.047,20),cuff);
  ribbing.position.set(.012,-.058,.023);ribbing.rotation.copy(sleeve.rotation);
  const palm=new T.Mesh(new T.CapsuleGeometry(.028,.039,5,16),skin);
  palm.position.set(.011,-.025,.016);palm.scale.set(.94,1,.68);
  root.add(sleeve,ribbing,palm);
  for(let i=0;i<4;i++){
    const finger=new T.Mesh(new T.CapsuleGeometry(.0078,.032-i*.002,4,10),skin);
    finger.rotation.z=1.49;finger.position.set(.002,-.050+i*.014,-.001);root.add(finger);
  }
  const thumb=new T.Mesh(new T.CapsuleGeometry(.009,.033,4,10),skin);
  thumb.rotation.z=-.48;thumb.position.set(.020,.001,.022);root.add(thumb);
  return root;
}

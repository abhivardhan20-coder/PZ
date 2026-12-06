const SPEC=Object.freeze({id:'PZ-ITEM-002',definitionId:'PZ-ELEC-002',sourceLength:.21,hostLength:.17,headDiameter:.04655416,beamDistance:21,beamAngle:Math.PI/8,penumbra:.55,decay:1.5,intensity:30,hostMountOffset:-.045});
function createFlashlightLibrary(T){
 const cache=new Map(),materials=new Set(),geometries=new Set();let disposed=false;
 // Shared deterministic fine machining noise, no external asset or per-instance texture.
 const data=new Uint8Array(64*64*4);let seed=817;for(let i=0;i<4096;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;let n=128+((seed>>>26)-32)*.48;data.set([n,n,n,255],i*4)}
 const grain=new T.DataTexture(data,64,64);grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.magFilter=T.LinearFilter;grain.minFilter=T.LinearMipmapLinearFilter;grain.generateMipmaps=true;grain.needsUpdate=true;
 function mat(name,color,metalness,roughness,extra={}){const m=new T.MeshStandardMaterial({name,color,metalness,roughness,...extra});materials.add(m);return m}
 const black=mat('Anodized charcoal aluminum',0x222925,.75,.43,{bumpMap:grain,bumpScale:.000045}),worn=mat('Worn anodized charcoal',0x414640,.72,.55,{bumpMap:grain,bumpScale:.00007}),rubber=mat('Textured switch rubber',0x161c1a,0,.84,{bumpMap:grain,bumpScale:.00008}),steel=mat('Machined exposed alloy',0x8d9794,.9,.28),reflector=mat('Polished reflector',0xc5d2cf,1,.15),ledOff=mat('Unpowered LED',0xd4d4be,.08,.38),ledOn=mat('Powered LED',0xfff8d6,0,.26,{emissive:0xfff4ca,emissiveIntensity:2}),seal=mat('Black gasket',0x101512,0,.78),indicatorOff=mat('Unlit indicator',0x25392f,0,.75),indicatorLow=mat('Low-charge indicator',0x805127,0,.5,{emissive:0xd97720,emissiveIntensity:.65});
 const glass=new T.MeshPhysicalMaterial({name:'Optical glass',color:0xe4f0ef,metalness:0,roughness:.08,transparent:true,opacity:.18,depthWrite:false,clearcoat:1,clearcoatRoughness:.06,side:T.DoubleSide});materials.add(glass);
 function geom(g){geometries.add(g);return g}
 function lathe(profile,n){return geom(new T.LatheGeometry(profile.map(p=>new T.Vector2(...p)),n))}
 function shape(lod){if(cache.has(lod))return cache.get(lod);const n=[64,32,16][lod],g=[];function add(name,geometry,material,position=[0,0,0],rotation=[0,0,0]){g.push({name,geometry,material,position,rotation})}
 // Tail-to-head profile taken from decoded source axial rings. Added bevels stay within source envelope.
 const p=[[.0169,.010],[.0169,.011],[.01746,.012]];
 const rings=[12,6,2][lod];for(let j=0;j<rings;j++){const y=.018+j*.108/rings;p.push([.01746,y],[.01665,y+.001],[.01665,y+.002],[.01746,y+.003])}
 p.push([.01746,.143],[.01746,.14901],[.018,.151],[.0225,.164],[.023277,.16608],[.023277,.194],[.0227,.195],[.0227,.196],[.023277,.197]);
 add('VIS_HOUSING',lathe(p,n),black);add('VIS_TAIL_CAP',lathe([[0,0],[.0158,0],[.0173,.0016],[.01746,.003],[.01746,.009],[.0169,.010]],n),black);
 add('VIS_BEZEL_LIP',lathe([[.023277,.197],[.023277,.208],[.022,.21],[.01858,.21],[.01858,.2085]],n),black);
 add('VIS_REFLECTOR',lathe([[.01855,.2083],[.016,.202],[.012,.197],[.007,.193],[.003,.192]],n),reflector);
 add('VIS_LED',geom(new T.CylinderGeometry(.0025,.0025,.0008,n)),ledOff,[0,.1925,0]);
 add('VIS_LENS',geom(new T.CircleGeometry(.01835,n)),glass,[0,.208,0],[-Math.PI/2,0,0]);
 add('VIS_LENS_SEAL',lathe([[.01835,.2078],[.01858,.208],[.01858,.2087],[.01835,.2087]],n),seal);
 add('VIS_SWITCH_COLLAR',geom(new T.CylinderGeometry(.0038,.004,.0016, n)),steel,[0,.128396,.0171],[Math.PI/2,0,0]);
 add('VIS_BUTTON',geom(new T.CylinderGeometry(.00322,.00322,.0028,n)),rubber,[0,.128396,.0181],[Math.PI/2,0,0]);
 if(lod!==2){add('VIS_LOW_INDICATOR',geom(new T.SphereGeometry(.00085,12,6)),indicatorOff,[0,.138,.01715]);}
 cache.set(lod,g);return g}
 function createAsset(config={}){if(disposed)throw Error('Library disposed');const {instanceId='preview:flashlight',fit='source',position=[0,0,0],yaw=0,lod=0,condition=100}=config;if(!['source','host'].includes(fit)||![0,1,2].includes(lod)||!Array.isArray(position)||position.length!==3||!position.every(Number.isFinite))throw Error('Invalid flashlight config');const scale=fit==='host'?SPEC.hostLength/SPEC.sourceLength:1;const group=new T.Group(),visual=new T.Group(),socketRoot=new T.Group();group.name=instanceId;group.position.fromArray(position);group.rotation.y=yaw;group.add(visual,socketRoot);visual.scale.setScalar(scale);socketRoot.scale.setScalar(scale);let tier=lod,cond=condition,button=null,led=null,indicator=null,lit=false,low=false;const sockets={};for(const [name,pos] of Object.entries({SOCKET_GRIP:[0,.055,0],SOCKET_SWITCH:[0,.128396,.0195],SOCKET_EMITTER:[0,.21,0],SOCKET_AIM:[0,.31,0],SOCKET_GROUND:[0,0,0],SOCKET_PICKUP:[0,.105,0],SOCKET_BELT_CANDIDATE:[0,.055,0]})){const s=new T.Group();s.name=name;s.position.fromArray(pos);socketRoot.add(s);sockets[name]=s;}
 function rebuild(){visual.clear();button=led=indicator=null;for(const d of shape(tier)){const m=new T.Mesh(d.geometry,d.material===black&&cond<65?worn:d.material);m.name=d.name;m.position.fromArray(d.position);m.rotation.fromArray([...d.rotation,'XYZ']);m.castShadow=d.name!=='VIS_LENS';m.receiveShadow=true;visual.add(m);if(d.name==='VIS_BUTTON')button=m;if(d.name==='VIS_LED')led=m;if(d.name==='VIS_LOW_INDICATOR')indicator=m;}applyVisual()}
 function applyVisual(){if(button)button.position.z=.0181-(lit?.0011:0);if(led)led.material=lit?ledOn:ledOff;if(indicator)indicator.material=low?indicatorLow:indicatorOff;}
 function syncHost(state={}){let charge=Number.isFinite(state.charge)?Math.min(100,Math.max(0,state.charge)):0;lit=state.definitionId===SPEC.definitionId&&state.instanceId===instanceId&&state.equipped===true&&state.light===true&&charge>0;low=lit&&charge<=15;applyVisual();return {lit,low,charge};}
 rebuild();return {group,sockets,colliders:[{type:'queryBox',center:[0,.105*scale,0],halfExtents:[.02327708*scale,.105*scale,.02327708*scale],movement:false}],get lod(){return tier},setLOD(v){if(![0,1,2].includes(v))throw Error('Invalid LOD');if(v!==tier){tier=v;rebuild()}},setCondition(v){if(!Number.isFinite(v))throw Error('Invalid condition');cond=Math.min(100,Math.max(0,v));rebuild()},syncHost,serialize:()=>({schema:1,instanceId,definitionId:SPEC.definitionId,fit,lod:tier,condition:cond}),restore(s){if(s?.schema!==1||s.instanceId!==instanceId||s.definitionId!==SPEC.definitionId||s.fit!==fit||![0,1,2].includes(s.lod)||!Number.isFinite(s.condition)||s.condition<0||s.condition>100)throw Error('Invalid visual snapshot');tier=s.lod;cond=s.condition;lit=low=false;rebuild()},update(){},dispose(){group.removeFromParent();visual.clear();socketRoot.clear()}}}
 return {createAsset,dispose(){if(disposed)return;disposed=true;for(const g of geometries)g.dispose();for(const m of materials)m.dispose();grain.dispose();cache.clear()}};
}
export {createFlashlightLibrary};

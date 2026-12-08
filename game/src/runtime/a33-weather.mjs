export function createWetness(){
 let rain=0,value=0,target=0;
 return {setRain(v){rain=Math.min(1,Math.max(0,Number(v)||0));target=rain;},setWet(v){value=target=Math.min(1,Math.max(0,Number(v)||0));},
 update(dt){const d=target-value;if(Math.abs(d)<.001){value=target;return false;}
  value+=d*(1-Math.exp(-dt*(d>0?.64:.21)));return true;},get rain(){return rain;},get wetness(){return value;},get target(){return target;},
 serialize(){return {rain,value,target};},restore(s){rain=Math.min(1,Math.max(0,Number(s?.rain)||0));value=Math.min(1,Math.max(0,Number(s?.value)||0));target=Math.min(1,Math.max(0,Number(s?.target)||0));}};
}
export function createRainShelter(terrain){
 // Thermal/render approximation: keep all rain above these roofs. World coordinates
 // are from the packed building and carport ledgers, not a broad camera-interior toggle.
 const g=terrain.sampleGround,mix=g(74,75),house=g(22.3,23.5)-1.05;
 const cover=(x,z)=>{
  const n=-z;
  // Piecewise roof envelopes from the existing 18° hip, B004 roof and B007 gables.
  if(x>=22.4&&x<=35.6&&n>=65.4&&n<=82.6){
   const u=82-n,d=35-x,v=Math.min(u+.6,16.6-u,d+.6,12.6-d,6.6);
   const h=2.405+12.8+(v-.6)*.32492;
   return (u>=6.81&&u<=9.19&&d>=1.36&&d<=4.32)?Math.max(h,2.405+14.72):h;
  }
  if(x>=61.58&&x<=86.42&&n>=65.58&&n<=84.42&&(74-x)-(-75-z)<=16.6){
   const f=Math.min(1,(x-61.58)/8.32,(86.42-x)/8.32,1-Math.abs(n-75)/9.42);
   return mix+13.42+Math.max(0,f)*2.8;
  }
  if(x>=14.79&&x<=29.8&&n>=15&&n<=32){
   const lz=22.3-x,lx=n-23.5;
   const gable=7.5+2.95*(1-Math.abs(lz)/7.5);
   const frontGable=lz<=-1.0&&Math.abs(lx-4.05)<3.6?7.5+2.55*(1-Math.abs(lx-4.05)/3.6):7.5;
   return house+Math.max(gable,frontGable);
  }
  if(x>=32.5&&x<=37.02&&n>=19.43&&n<=24.46)return house+3.55+.27*(1-Math.min(1,Math.abs(n-21.95)/2.48));
  return -Infinity;
 };
 const shelter=(x,z)=>Math.max(g(x,-z),cover(x,z));shelter.cover=cover;return shelter;
}
// Find shallow, bounded depressions beside real inlet sockets. Reject slopes,
 // roofs, drain grates and places without measurable retaining ground.
export function findDrainPuddles(terrain,drain,shelter=createRainShelter(terrain)){
 const g=terrain.sampleGround,sites=[];
 for(const [name,s] of Object.entries(drain?.sockets??{})){
  if(s.type!=='grate'||!Array.isArray(s.position))continue;
  const id=name.replace(/^SOCKET_/,'');if(!drain.state?.basins?.[id])continue;
  const [x,,z]=s.position,n=-z;let best=null;
  for(const dx of [-1,-.65,0,.65,1])for(const dn of [-1,-.65,0,.65,1]){
   if(Math.hypot(dx,dn)<.55)continue;
   const a=x+dx,b=n+dn;if(shelter.cover(a,-b)>g(a,b)+.5)continue;
   const center=g(a,b),rim=[];
   for(let k=0;k<8;k++){const t=k*Math.PI/4;rim.push(g(a+Math.cos(t)*.40,b+Math.sin(t)*.40));}
   if(!Number.isFinite(center)||!rim.every(Number.isFinite))continue;
   const spill=Math.min(...rim),depth=spill-center;if(depth<.003||depth>.035)continue;
   if(!best||depth>best.depth)best={id,x:a,n:b,rx:.40,rz:.40,level:spill-.001,depth};
  }
  if(best&&!sites.some(p=>Math.hypot(p.x-best.x,p.n-best.n)<.85))sites.push(best);
 }
 return sites.slice(0,12);
}
export function createEffects(T,terrain,wet,drain=null){
 const group=new T.Group();group.name='VIS_HZ100_A33_RAIN';
 const cap=620,p=new Float32Array(cap*6),drops=Array.from({length:cap},()=>({x:0,y:0,z:0,floor:0,floorX:0,floorZ:0,rate:0,len:0}));
 const geo=new T.BufferGeometry(),attr=new T.BufferAttribute(p,3).setUsage(T.DynamicDrawUsage);geo.setAttribute('position',attr);
 const mat=new T.LineBasicMaterial({color:0xbaccd8,opacity:.27,transparent:true,depthWrite:false});
 const rain=new T.LineSegments(geo,mat);rain.frustumCulled=false;rain.visible=false;group.add(rain);
 const water=new T.MeshPhysicalMaterial({name:'MAT_A33_SHALLOW_WATER',color:0x75868f,metalness:0,ior:1.333,roughness:.16,transparent:true,opacity:0,depthWrite:false});
 const shelter=createRainShelter(terrain),sites=findDrainPuddles(terrain,drain,shelter);
 const pools=[],ripples=[];const rippleGeo=new T.RingGeometry(.86,1,20);rippleGeo.rotateX(-Math.PI/2);for(const {id,x,n,rx,rz,level} of sites){
  const g=new T.CircleGeometry(1,32);g.rotateX(-Math.PI/2);const q=g.attributes.position;
  for(let i=0;i<q.count;i++){
   const u=q.getX(i),v=q.getZ(i),t=Math.atan2(v,u),edge=.91+.082*Math.sin(t*3+.3)+.055*Math.cos(t*5+.7)+.032*Math.sin(t*8+x);
   const a=x+u*rx*edge,b=n-v*rz*edge;q.setXYZ(i,a,level,-b);
  }
  g.computeVertexNormals();const o=new T.Mesh(g,water);o.name='VIS_A33_PUDDLE';o.visible=false;o.renderOrder=3;o.userData.inlet=id;group.add(o);pools.push(o);for(let j=0;j<2;j++){const material=new T.MeshBasicMaterial({color:0xc2d3dd,transparent:true,opacity:0,depthWrite:false});const ring=new T.Mesh(rippleGeo,material);ring.position.set(x+(j-.5)*rx*.32,level+.0015,-n);ring.visible=false;ring.renderOrder=4;group.add(ring);ripples.push({ring,pool:o,phase:(x*.31+j*.53)%1,max:Math.min(rx,rz)*.48});}
 }
 const stats={active:0,recycle:0,reset:0,groundQueries:0,puddleSites:sites.length};let seed=840133,initialized=0,lastOpacity=-1;
 const rnd=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
 const extent=15.5,span=extent*2;let rippleTime=0;
 function floor(o){o.floor=terrain.sampleGround(o.x,-o.z);o.floorX=o.x;o.floorZ=o.z;stats.groundQueries++;}
 function reset(o,c,initial=false,wrap=false){
  if(!wrap){o.x=c.x+(rnd()-.50)*span;o.z=c.z+(rnd()-.50)*span;}
  floor(o);o.rate=10+rnd()*3.7;o.len=.112+rnd()*.23;
  const f=Math.max(o.floor,shelter.cover(o.x,o.z));o.y=initial?Math.max(f+.025,c.y-2.9)+rnd()*9.8:Math.max(c.y+4.45,f+.14)+rnd()*5.0;
 }
 const wrap=(v,c)=>{const d=v-c;return d>=extent?v-span*Math.floor((d+extent)/span):d< -extent?v+span*Math.ceil((-d-extent)/span):v;};
 function update(dt,c,environment={},quality='medium'){
  const intensity=wet.rain,budget=quality==='low'?300:quality==='medium'?480:cap,count=intensity>.025?Math.floor(budget*intensity):0,opacity=Math.max(0,(wet.wetness-.14)*.44);
  if(opacity!==lastOpacity){lastOpacity=opacity;water.opacity=opacity;}for(const o of pools){const basin=drain?.state?.basins?.[o.userData.inlet];o.visible=opacity>.016&&(wet.wetness>.65||((basin?.volume??0)>.001&&(basin?.clog??0)>.35));}
  const wind=environment.windDirection??[1,0],speed=2.8*(environment.windStrength??.56),sx=wind[0]*speed,sz=wind[1]*speed;rippleTime+=dt;for(const {ring,pool,phase,max} of ripples){const t=(rippleTime*1.5+phase)%1,s=.015+max*t;ring.scale.set(s,1,s);ring.material.opacity=(1-t)*intensity*.23;ring.visible=quality!=='low'&&pool.visible&&intensity>.12;}rain.visible=count>0;stats.active=count;
  if(!count){initialized=0;return false;}
  let recentered=false;
  for(let i=0;i<count;i++){
   const o=drops[i];
   if(i>=initialized){reset(o,c,true);recentered=true;}else{
    o.y-=o.rate*dt;o.x+=sx*dt;o.z+=sz*dt;
    if(Math.abs(o.x-c.x)>extent||Math.abs(o.z-c.z)>extent){
     o.x=wrap(o.x,c.x);o.z=wrap(o.z,c.z);reset(o,c,false,true);stats.recycle++;
    }else{
     // A roof edge may require a refresh sooner than the ordinary ground cache.
     if(Math.hypot(o.x-o.floorX,o.z-o.floorZ)>.45||o.y<o.floor+.52)floor(o);
     if(o.y<Math.max(o.floor,shelter.cover(o.x,o.z))+.025){reset(o,c);stats.recycle++;}
    }
   }
   const k=i*6,dX=o.len*sx/o.rate,dZ=o.len*sz/o.rate;
   p[k]=o.x;p[k+1]=Math.max(o.y,o.floor+.033,shelter.cover(o.x,o.z)+.035,shelter.cover(o.x-dX,o.z-dZ)+.035,shelter.cover(o.x-dX*.5,o.z-dZ*.5)+.035);p[k+2]=o.z;
   p[k+3]=o.x-dX;p[k+4]=p[k+1]+o.len;p[k+5]=o.z-dZ;
  }
  if(recentered&&initialized===0)stats.reset++;
  initialized=count;mat.opacity=.14+intensity*.18;geo.setDrawRange(0,count*2);
  attr.clearUpdateRanges();attr.addUpdateRange(0,count*6);attr.needsUpdate=true;return true;
 }
 return {group,stats,sites,update,shelter,inspect(){let violations=0;for(let i=0;i<stats.active;i++){const k=i*6;for(const t of [0,.5,1]){const x=p[k]+(p[k+3]-p[k])*t,y=p[k+1]+(p[k+4]-p[k+1])*t,z=p[k+2]+(p[k+5]-p[k+2])*t;if(y<shelter.cover(x,z))violations++;}}return {active:stats.active,violations,puddles:pools.filter(o=>o.visible).length};},dispose(){group.removeFromParent();for(const o of pools)o.geometry.dispose();for(const {ring} of ripples)ring.material.dispose();rippleGeo.dispose();geo.dispose();mat.dispose();water.dispose();}};
}

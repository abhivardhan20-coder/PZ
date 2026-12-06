/* A19: shared meter-scale PBR texture source and explicit lifetime. */
export const materials=Object.freeze({
 stucco:{metres:1.75,roughness:.86},stone:{metres:1.75,roughness:.91},oak:{metres:1.0,roughness:.72},veneer:{metres:1.0,roughness:.77},roof:{metres:2.20,roughness:.84},tile:{metres:1.65,roughness:.86},fabric:{metres:.5,roughness:.91},asphalt:{metres:4,roughness:.85},zinc:{metres:1,roughness:.49},bronze:{metres:1,roughness:.56}
});
export function createAtlas(T,generate,seed=840119){
 const entries=new Map();let closed=false;
 function acquire(kind){
  if(closed)throw Error('Atlas closed');let r=entries.get(kind);
  if(!r){
   const maps=generate(T,kind,seed);
   if(maps.map)maps.map.colorSpace=T.SRGBColorSpace;
   for(const p of ['normalMap','roughnessMap','metalnessMap','aoMap'])if(maps[p])maps[p].colorSpace=T.NoColorSpace;
   r={refs:0,maps};entries.set(kind,r);
  }
  r.refs++;let released=false;
  return {maps:r.maps,release(){if(released)return;released=true;if(--r.refs===0){for(const m of new Set(Object.values(r.maps)))m.dispose();entries.delete(kind);}}};
 }
 return {acquire,stats(){return [...entries].map(([id,r])=>({id,references:r.refs,textures:new Set(Object.values(r.maps)).size}));},
 dispose(){if(entries.size)throw Error('Release all material leases before closing atlas');closed=true;}};
}

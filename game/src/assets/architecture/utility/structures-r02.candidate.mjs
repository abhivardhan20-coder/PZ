const M_AssetRegistry = (() => {
/** Shared, validated dimensions. Metres, +Y up, local front -Z. */
const UTILITY_ASSETS = Object.freeze({
  SHED: 'UTIL_U01', DETACHED_GARAGE: 'UTIL_U02', FENCE_GATE: 'UTIL_U03',
  UTILITY_ENCLOSURE: 'UTIL_U04', EQUIPMENT_CABINET: 'UTIL_U05',
  WORKSHOP: 'UTIL_U06', TRASH_CORNER: 'UTIL_U07'
});
const definitions = {
  UTIL_U01: {name:'Timber storage shed',width:2.4,depth:3.6,wallHeight:2.1,height:2.6,floor:.10,pitch:4,wallMaterial:'timber',roofMaterial:'shingles',enterable:true},
  UTIL_U02: {name:'Detached two-car garage',width:6,depth:6.5,wallHeight:2.7,height:3.8,floor:.10,pitch:4,wallMaterial:'clapboard',roofMaterial:'shingles',enterable:true},
  UTIL_U03: {name:'Double chain-link gate',width:3,depth:.12,height:1.8,floor:0,enterable:false},
  UTIL_U04: {name:'Timber utility enclosure',width:1.2,depth:.8,height:1.6,floor:.08,enterable:false},
  UTIL_U05: {name:'Pump / electrical cabinet',width:.8,depth:.6,height:1.5,floor:.12,enterable:false},
  UTIL_U06: {name:'Maintenance workshop',width:4.5,depth:6,wallHeight:2.6,height:3.3125,floor:.15,pitch:3,wallMaterial:'corrugated',roofMaterial:'shingles',enterable:true},
  UTIL_U07: {name:'Waste collection corner',width:3,depth:3,height:1.8,floor:.15,enterable:false}
};
const ASSET_REGISTRY = Object.freeze(Object.fromEntries(Object.entries(definitions).map(([id, value]) => [id, Object.freeze(value)])));
const PRESETS = Object.freeze({D0:.08,D1:.28,D2:.58,D3:.82,D4:1});
function seededRandom(seed) {
  let a=seed>>>0;
  return () => { a=(a+0x6D2B79F5)>>>0; let t=a; t=Math.imul(t^(t>>>15),t|1); t^=t+Math.imul(t^(t>>>7),t|61); return ((t^(t>>>14))>>>0)/4294967296; };
}
function hashSeed(s) { let h=2166136261; for(const c of String(s)){h^=c.charCodeAt(0);h=Math.imul(h,16777619);}return h>>>0; }
function finiteInRange(value, name, min, max) {
  if(!Number.isFinite(value)||value<min||value>max) throw new RangeError(`${name} must be finite and between ${min} and ${max}`);
  return value;
}
function calculateGableRise(span,pitchRise,pitchRun=12) {
  if(![span,pitchRise,pitchRun].every(Number.isFinite)||span<=0||pitchRise<=0||pitchRun<=0) throw new RangeError('Invalid roof dimensions');
  return span*.5*pitchRise/pitchRun;
}
function calculateRidgeHeight({floorElevation=0,wallHeight,span,pitchRise,pitchRun=12}) {
  if(![floorElevation,wallHeight].every(Number.isFinite)||floorElevation<0||wallHeight<=0) throw new RangeError('Invalid wall or foundation height');
  return floorElevation+wallHeight+calculateGableRise(span,pitchRise,pitchRun);
}
/** Partition a wall into non-overlapping rectangles; openings are genuinely empty. */
function wallSegments(w,h,openings=[]) {
  if(![w,h].every(Number.isFinite)||w<=0||h<=0||!Array.isArray(openings)) throw new RangeError('Invalid wall dimensions');
  const xs=[-w/2,w/2],ys=[0,h];
  for(const o of openings){
    if(!o||![o.x,o.y,o.w,o.h].every(Number.isFinite)||o.w<=0||o.h<=0||o.x-o.w/2< -w/2-1e-7||o.x+o.w/2>w/2+1e-7||o.y<0||o.y+o.h>h+1e-7) throw new RangeError('Opening outside wall');
    xs.push(o.x-o.w/2,o.x+o.w/2);ys.push(o.y,o.y+o.h);
  }
  for(let i=0;i<openings.length;i++)for(let j=i+1;j<openings.length;j++){
    let a=openings[i],b=openings[j];
    if(Math.abs(a.x-b.x)<(a.w+b.w)/2-1e-7&&a.y<b.y+b.h-1e-7&&b.y<a.y+a.h-1e-7) throw new RangeError('Overlapping openings');
  }
  const x=[...new Set(xs)].sort((a,b)=>a-b),y=[...new Set(ys)].sort((a,b)=>a-b),out=[];
  for(let j=0;j<y.length-1;j++){
    let start=null;
    for(let i=0;i<x.length-1;i++){
      const cx=(x[i]+x[i+1])/2,cy=(y[j]+y[j+1])/2;
      const hole=openings.some(o=>Math.abs(cx-o.x)<o.w/2-1e-8&&cy>o.y-1e-8&&cy<o.y+o.h+1e-8);
      if(!hole&&start===null) start=x[i];
      if(start!==null&&(hole||i===x.length-2)){
        const end=hole?x[i]:x[i+1];if(end-start>1e-8&&y[j+1]-y[j]>1e-8)out.push({x:(start+end)/2,y:cy,w:end-start,h:y[j+1]-y[j]});start=null;
      }
    }
  }
  return out;
}
/** Rigid sectional panels follow a continuous vertical / circular / horizontal track. */
function garageTrack({floor=0,height=2.4,z=0,radius=.24}={}) {
  if(![floor,height,z,radius].every(Number.isFinite)||radius<=0||height<=0) throw new RangeError('Invalid track');
  const turn=height+.015,arc=Math.PI*radius/2,travel=turn+arc+.055;
  return {radius,turn,arc,travel,
    point(s){
      if(!Number.isFinite(s))throw new RangeError('Track distance must be finite');
      if(s<=turn)return [floor+s,z];
      if(s<=turn+arc){const a=(s-turn)/radius;return [floor+turn+radius*Math.sin(a),z+radius*(1-Math.cos(a))];}
      return [floor+turn+radius,z+radius+s-turn-arc];
    },
    sections(progress,n){
      if(!Number.isFinite(progress)||!Number.isInteger(n)||n<1||n>128)throw new RangeError('Invalid garage panel sample');
      const size=height/n,out=[];let s=Math.max(0,Math.min(1,progress))*travel;
      for(let i=0;i<n;i++){
        const a=this.point(s);let lo=s+size,hi=s+size+Math.PI*radius+.08;
        for(let j=0;j<30;j++){const mid=(lo+hi)/2,b=this.point(mid);if(Math.hypot(b[0]-a[0],b[1]-a[1])<size)lo=mid;else hi=mid;}
        const end=(lo+hi)/2,b=this.point(end);out.push({a,b,y:(a[0]+b[0])/2,z:(a[1]+b[1])/2,angle:Math.atan2(b[1]-a[1],b[0]-a[0]),length:size});s=end;
      }
      return out;
    },
    clearance(progress){
      if(!Number.isFinite(progress))throw new RangeError('Door progress must be finite');
      const [y]=this.point(Math.max(0,Math.min(1,progress))*travel);return Math.min(height,Math.max(0,y-floor-.025));
    }
  };
}
function resolveOptions(id,opts={}) {
  const d=Object.hasOwn(ASSET_REGISTRY,id)?ASSET_REGISTRY[id]:null;
  if(!d)throw new RangeError('Unknown utility asset '+id);
  if(!opts||typeof opts!=='object'||Array.isArray(opts))throw new TypeError('Options must be an object');
  const o={...d,seed:48291,condition:'D2',furnishingPreset:'maintenance',interiorEnabled:true,powerEnabled:false,vegetationDensity:.6,clutterDensity:.65,damageState:'intact',sideWindows:true,personnelDoor:true,roofType:'gable',...opts};
  o.enterable=d.enterable;o.name=d.name;o.pitch=opts.roofPitch??o.pitch;
  if(!Number.isSafeInteger(o.seed))throw new TypeError('seed must be a safe integer');
  if(!Object.hasOwn(PRESETS,o.condition))throw new RangeError('condition must be D0, D1, D2, D3 or D4');
  if(!['intact','damaged'].includes(o.damageState))throw new RangeError('damageState must be intact or damaged');
  if(!['empty','maintenance'].includes(o.furnishingPreset))throw new RangeError('Unknown furnishingPreset');
  if(o.lod!==undefined&&o.lod!=='auto'&&(!Number.isInteger(o.lod)||o.lod<0||o.lod>2))throw new RangeError('LOD must be 0, 1, 2 or auto');
  if(o.instanceId!==undefined&&(typeof o.instanceId!=='string'||!o.instanceId.trim()||o.instanceId.length>160))throw new TypeError('instanceId must be a non-empty string, at most 160 characters');
  for(const k of ['interiorEnabled','powerEnabled','sideWindows','personnelDoor'])if(typeof o[k]!=='boolean')throw new TypeError(k+' must be boolean');
  for(const k of ['pipes','bollards','reuseExistingAssets','staticDumpster'])if(o[k]!==undefined&&typeof o[k]!=='boolean')throw new TypeError(k+' must be boolean');
  if(o.fillLevel!==undefined&&!['empty','partial','full'].includes(o.fillLevel))throw new RangeError('fillLevel must be empty, partial or full');
  for(const k of ['width','depth','height'])finiteInRange(o[k],k,.01,30);
  for(const k of ['vegetationDensity','clutterDensity'])finiteInRange(o[k],k,0,1);
  o.deterioration=finiteInRange(opts.deterioration??PRESETS[o.condition],'deterioration',0,1);
  finiteInRange(o.floor,'floor',id==='UTIL_U03'?0:.03,.4);
  if(id==='UTIL_U03'&&o.floor!==0)throw new RangeError('Gate pivot must remain at ground level');
  if(o.enterable){
    finiteInRange(o.wallHeight,'wallHeight',1.95,7);finiteInRange(o.pitch,'roofPitch',1,8);
    if(!['timber','clapboard','corrugated'].includes(o.wallMaterial))throw new RangeError('Unknown wallMaterial');
    if(!['shingles','corrugated'].includes(o.roofMaterial))throw new RangeError('Unknown roofMaterial');
    if(o.roofType!=='gable')throw new RangeError('Supported roofType is gable');
    if(o.width<1.95||o.depth<2.1)throw new RangeError('Building too small for standard openings');
    o.height=calculateRidgeHeight({floorElevation:o.floor,wallHeight:o.wallHeight,span:o.width,pitchRise:o.pitch});
  }
  if(id==='UTIL_U02'){
    if(o.width<3||o.wallHeight<2.4)throw new RangeError('Garage requires width >=3 m and wall height >=2.4 m');
    if(o.garageDoorWidth!==undefined)finiteInRange(o.garageDoorWidth,'garageDoorWidth',1.4,o.width-.52);
    if(o.garageDoorHeight!==undefined)finiteInRange(o.garageDoorHeight,'garageDoorHeight',1.8,o.wallHeight-.28);
    const doorH=Math.min(o.garageDoorHeight??2.4,o.wallHeight-.28);
    if(o.depth<doorH+.65)throw new RangeError('Garage depth must accommodate the open sectional door (door height + 0.65 m)');
  }
  if(id==='UTIL_U06'&&o.width<3.4)throw new RangeError('Workshop requires width >=3.4 m');
  if(id==='UTIL_U03'&&(o.width<1.5||o.height<1))throw new RangeError('Gate span must be >=1.5 m and height >=1 m');
  if(id==='UTIL_U04'&&(o.width<.9||o.depth<.6||o.height<1.2))throw new RangeError('Enclosure needs at least .9 x .6 x 1.2 m');
  if(id==='UTIL_U05'&&(o.width<.55||o.depth<.42||o.height<.75))throw new RangeError('Cabinet too small');
  if(id==='UTIL_U07'&&(o.width<3||o.depth<3||o.height<1.2))throw new RangeError('Waste pad must be at least 3 x 3 m with a 1.2 m fence');
  return o;
}

return {UTILITY_ASSETS, ASSET_REGISTRY, PRESETS, seededRandom, hashSeed, calculateGableRise, calculateRidgeHeight, wallSegments, garageTrack, resolveOptions};
})();

const M_MaterialLibrary = (() => {
const {seededRandom, hashSeed} = M_AssetRegistry;

const clamp = (value, low = 0, high = 1) => Math.min(high, Math.max(low, value));
const mix = (a, b, weight) => a + (b - a) * weight;
const smoothstep = (low, high, value) => {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
};
const fract = value => value - Math.floor(value);
const wrap = (value, count) => ((value % count) + count) % count;
const byte = value => Math.round(clamp(value, 0, 255));

// Colors are encoded sRGB. Intact paint, wood, stone, plastic and corrosion
// are dielectrics. Only galvanized metal and exposed metal chips are metallic.
const SPECS = {
  timber: { color: [153, 147, 128], roughness: .89 },
  clapboard: { color: [206, 206, 190], roughness: .78 },
  trim: { color: [188, 183, 161], roughness: .81 },
  wood: { color: [142, 113, 78], roughness: .86 },
  corrugated: { color: [157, 163, 158], roughness: .60, metalness: .88 },
  shingles: { color: [67, 72, 70], roughness: .94 },
  concrete: { color: [160, 157, 145], roughness: .92 },
  green: { color: [86, 104, 77], roughness: .64, paintedMetal: true },
  dumpster: { color: [77, 96, 70], roughness: .72, paintedMetal: true },
  steel: { color: [162, 170, 167], roughness: .42, metalness: .92 },
  rust: { color: [122, 78, 48], roughness: .94 },
  rubber: { color: [37, 41, 39], roughness: .88 },
  plastic: { color: [42, 51, 53], roughness: .67 },
  blue: { color: [43, 89, 115], roughness: .66 },
  yellow: { color: [191, 155, 53], roughness: .64, paintedMetal: true },
  cardboard: { color: [153, 121, 81], roughness: .93 },
  ground: { color: [112, 119, 83], roughness: .99 },
  gravel: { color: [135, 134, 120], roughness: .96 },
  dark: { color: [51, 57, 52], roughness: .85 },
  interior: { color: [170, 161, 141], roughness: .88 },
  garage: { color: [210, 211, 197], roughness: .62, paintedMetal: true },
  moss: { color: [76, 91, 48], roughness: .98 },
  leaf: { color: [87, 108, 54], roughness: .91 },
  leafDry: { color: [144, 132, 75], roughness: .95 },
  white: { color: [225, 224, 208], roughness: .82 },
  red: { color: [143, 61, 45], roughness: .79 },
  black: { color: [25, 31, 28], roughness: .83 },
  amber: { color: [245, 202, 110], roughness: .43 },
};
const DETAILED = new Set([
  'timber', 'clapboard', 'trim', 'wood', 'corrugated', 'shingles',
  'concrete', 'green', 'dumpster', 'steel', 'rust', 'garage', 'ground',
  'gravel', 'cardboard', 'interior', 'blue', 'yellow', 'plastic', 'rubber',
]);
const WOOD = new Set(['timber', 'clapboard', 'trim', 'wood']);

function texture(T, size, pixels, srgb = false, repeat = true) {
  const map = new T.DataTexture(pixels, size, size, T.RGBAFormat);
  map.wrapS = map.wrapT = repeat ? T.RepeatWrapping : T.ClampToEdgeWrapping;
  map.magFilter = T.LinearFilter;
  map.minFilter = T.LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

// Every octave wraps at its own integer lattice frequency. Thus f(u + 1, v)
// and f(u, v + 1) equal f(u, v), including low-frequency stains and warps.
// The older fixed-64 wrap produced seams at all frequencies other than 64.
function periodicNoise(seed) {
  const random = seededRandom(seed);
  const lattice = Float32Array.from({ length: 64 * 64 }, random);
  return (u, v, xFrequency = 8, yFrequency = xFrequency) => {
    const nx = clamp(Math.round(xFrequency), 1, 64);
    const ny = clamp(Math.round(yFrequency), 1, 64);
    const x = fract(u) * nx, y = fract(v) * ny;
    const ix = Math.floor(x), iy = Math.floor(y);
    const sx = smoothstep(0, 1, x - ix), sy = smoothstep(0, 1, y - iy);
    const at = (a, b) => lattice[wrap(a, nx) + wrap(b, ny) * 64];
    return mix(mix(at(ix, iy), at(ix + 1, iy), sx),
      mix(at(ix, iy + 1), at(ix + 1, iy + 1), sx), sy);
  };
}

function makeMaps(T, key, size, wear, seed) {
  const spec = SPECS[key];
  const random = seededRandom(hashSeed(`${key}:${seed}:grain`));
  const noise = periodicNoise(hashSeed(`${key}:${seed}`));
  const colorPixels = new Uint8Array(size * size * 4);
  // Green holds roughness; blue holds metalness, following Three/glTF slots.
  // One texture is shared between both slots; no redundant grayscale maps.
  const surfacePixels = new Uint8Array(colorPixels.length);
  const normalPixels = new Uint8Array(colorPixels.length);
  const height = new Float32Array(size * size);
  const knots = Array.from({ length: key === 'wood' ? 4 : 6 }, () => ({
    u: random(), v: random(), width: .013 + random() * .018,
    length: .045 + random() * .046,
  }));
  const wood = WOOD.has(key);
  const paintWood = key === 'clapboard' || key === 'trim';
  // Keep high-frequency grain below the quality tier's sampling limit.
  const grainFrequency = Math.min(58, Math.floor(size * .22));
  const detailFrequency = Math.min(48, Math.floor(size * .28));

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size;
      const coarse = noise(u, v, 4), broad = noise(u, v, 8);
      const detail = noise(u, v, detailFrequency);
      const streak = noise(u, v, 28, 3);
      const fine = random() - .5;
      const color = [...spec.color];
      let tonal = (coarse - .5) * 11 + fine * 4;
      let relief = 0; // Physical relief in metres, normalized to a one-metre tile.
      let roughness = spec.roughness + (broad - .5) * .065;
      let metalness = spec.metalness ?? 0;

      if (wood) {
        const a = key === 'clapboard' ? v : u;
        const b = key === 'clapboard' ? u : v;
        const grainWarp = noise(a, b, 7, 3) * 1.8 + noise(a, b, 22, 2) * .24;
        let grain = Math.sin((a * grainFrequency + grainWarp) * Math.PI * 2);
        grain += Math.sin((a * grainFrequency * 2 + grainWarp * 1.7) * Math.PI * 2) * .16;
        const fissures = Math.pow(clamp((noise(a, b, detailFrequency, 3) - .60) * 3), 3);
        tonal += grain * 6.2 + (noise(a, b, 18, 2) - .5) * 17;
        tonal -= fissures * wear * 23;
        relief += grain * .00030 - fissures * wear * .0011;
        for (const knot of knots) {
          // Wrapped distances let a knot cross a tile boundary without a cut.
          const da = wrap(a - knot.u + .5, 1) - .5;
          const db = wrap(b - knot.v + .5, 1) - .5;
          const radius = Math.hypot(da / knot.width, db / knot.length);
          if (radius < 1.6) {
            const mask = 1 - smoothstep(.15, 1.6, radius);
            tonal += mask * (-22 + Math.sin(radius * 19) * 7);
            relief -= mask * .00050;
          }
        }
        // Grain is shared by individual boards: do not paint extra construction
        // joints onto timber/trim. Clapboard still carries broad row cues at LOD1.
        if (key === 'clapboard') {
          const row = fract(v * 6);
          const seam = 1 - smoothstep(.0, .035, row);
          tonal -= seam * 24;
          relief -= seam * .0012;
          tonal += smoothstep(.82, 1, row) * 4;
        }
        const grey = (color[0] + color[1] + color[2]) / 3;
        if (key === 'timber') {
          color[0] = mix(color[0], grey + 2, wear * .40);
          color[1] = mix(color[1], grey + 1, wear * .40);
          color[2] = mix(color[2], grey - 3, wear * .40);
        }
        if (paintWood) {
          const chipNoise = noise(u, v, 24, 10) * .72 + broad * .28;
          const chip = smoothstep(.92 - wear * .23, .98 - wear * .19, chipNoise);
          for (let k = 0; k < 3; k++) color[k] = mix(color[k], [137, 123, 98][k], chip);
          relief -= chip * .00065;
          roughness += chip * .12;
        }
        tonal += (streak - .5) * wear * 15;
      } else if (key === 'shingles') {
        const row = Math.floor(v * 6), along = fract(v * 6);
        const seamX = fract(u * 3 + (row % 2) * .5);
        const seam = Math.max(1 - smoothstep(0, .055, along),
          1 - smoothstep(0, .022, Math.min(seamX, 1 - seamX)));
        const tile = noise((Math.floor(u * 3 + (row % 2) * .5) + .5) / 3, (row + .5) / 6, 3, 6);
        tonal += (tile - .5) * 18 + fine * 28 + (detail - .5) * 13 - seam * 23;
        relief = along * .0018 - seam * .0018 + fine * .0003;
        roughness = .94 + detail * .045;
        const lichen = smoothstep(.78, .91, noise(u, v, 12)) * wear * .30;
        for (let k = 0; k < 3; k++) color[k] = mix(color[k], [116, 119, 86][k], lichen);
      } else if (key === 'corrugated' || key === 'steel') {
        const spangle = noise(u, v, 42) * .65 + noise(u, v, 26) * .35;
        tonal += (spangle - .5) * (key === 'corrugated' ? 24 : 14);
        roughness += (spangle - .5) * .17;
        if (key === 'corrugated') {
          // Near geometry supplies ribs; this restrained profile also reads at LOD1.
          const wave = Math.cos(u * Math.PI * 2 * 9);
          tonal += wave * 3;
          relief += wave * .0008;
        } else {
          tonal += (noise(u, v, 2, 48) - .5) * 7;
          relief += (noise(u, v, 2, 48) - .5) * .000035;
        }
      } else if (key === 'concrete' || key === 'interior') {
        tonal += (coarse - .5) * 18 + (detail - .5) * 13 + fine * 9;
        const pore = smoothstep(.71, .91, noise(u, v, 56));
        tonal -= pore * 12;
        relief += (detail - .5) * .00065 - pore * .0009;
        const mineral = smoothstep(.64, .86, broad) * wear;
        for (let k = 0; k < 3; k++) color[k] = mix(color[k], [143, 143, 124][k], mineral * .2);
      } else if (key === 'gravel') {
        // Faceted-looking aggregate pockets are larger than fine sensor-noise grain.
        const aggregate = noise(u, v, 36);
        const stone = smoothstep(.25, .62, aggregate);
        tonal += (stone - .5) * 42 + (detail - .5) * 13 + fine * 16;
        relief += (stone - .5) * .0035 + fine * .00025;
      } else if (key === 'ground') {
        tonal += (coarse - .5) * 28 + (detail - .5) * 21 + fine * 12;
        const earth = smoothstep(.47, .78, broad);
        for (let k = 0; k < 3; k++) color[k] = mix(color[k], [130, 113, 82][k], earth * .65);
        relief += (detail - .5) * .0022;
      } else if (key === 'cardboard') {
        const fibres = noise(u, v, 4, 48);
        tonal += (fibres - .5) * 12 + (detail - .5) * 9 + fine * 9;
        relief += (fibres - .5) * .00012;
      } else if (key === 'rust') {
        const oxide = noise(u, v, 28);
        tonal += (oxide - .5) * 38 + (coarse - .5) * 20 + fine * 12;
        relief += (oxide - .5) * .0014;
        color[0] += (broad - .5) * 17;
        color[1] += (detail - .5) * 7;
      } else {
        tonal += (detail - .5) * 6 + fine * 3;
        relief += fine * (key === 'rubber' ? .00015 : .000045);
      }

      if (spec.paintedMetal) {
        // Chip masks expose steel first; deeper oxidation stays nonmetallic.
        const surface = noise(u, v, 28, 20) * .67 + noise(u, v, 9) * .33;
        const chip = smoothstep(.94 - wear * .20, .99 - wear * .19, surface);
        const oxide = chip * smoothstep(.39, .72, noise(u, v, 16, 8));
        const bare = chip * (1 - oxide);
        for (let k = 0; k < 3; k++) {
          color[k] = mix(color[k], [153, 159, 150][k], bare);
          color[k] = mix(color[k], [121, 77, 45][k], oxide);
        }
        metalness = bare * .92;
        roughness = mix(roughness, .47, bare);
        roughness = mix(roughness, .94, oxide);
        relief -= chip * .00035;
        relief += oxide * .00055;
        tonal += (streak - .5) * wear * 13;
      } else if (spec.metalness) {
        const corrosion = smoothstep(.96 - wear * .20, .99 - wear * .18,
          noise(u, v, 25) * .67 + broad * .33);
        for (let k = 0; k < 3; k++) color[k] = mix(color[k], [119, 78, 49][k], corrosion);
        metalness *= 1 - corrosion;
        roughness = mix(roughness, .95, corrosion);
        relief += corrosion * .0008;
        tonal += (streak - .5) * wear * 11;
      }
      tonal += (coarse - .5) * wear * 10;
      const i = 4 * (x + y * size);
      colorPixels.set([byte(color[0] + tonal), byte(color[1] + tonal), byte(color[2] + tonal), 255], i);
      surfacePixels.set([255, byte(clamp(roughness, .08, 1) * 255), byte(clamp(metalness) * 255), 255], i);
      height[x + y * size] = relief;
    }
  }

  // Derivatives are metres per metre, not arbitrary per-pixel deltas. Normal
  // amplitude remains comparable when switching 256/128/64-pixel quality tiers.
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const at = (a, b) => height[wrap(a, size) + wrap(b, size) * size];
      const dx = (at(x + 1, y) - at(x - 1, y)) * size * .5;
      const dy = (at(x, y + 1) - at(x, y - 1)) * size * .5;
      const length = Math.hypot(dx, dy, 1);
      normalPixels.set([
        byte(127.5 * (1 - dx / length)),
        byte(127.5 * (1 - dy / length)),
        byte(127.5 * (1 + 1 / length)), 255,
      ], 4 * (x + y * size));
    }
  }
  const map = texture(T, size, colorPixels, true);
  const surface = texture(T, size, surfacePixels);
  const normalMap = texture(T, size, normalPixels);
  map.name = `${key} / base color`;
  surface.name = `${key} / packed roughness-metalness`;
  normalMap.name = `${key} / normal`;
  return {
    map, normalMap, roughnessMap: surface,
    ...(spec.metalness || spec.paintedMetal ? { metalnessMap: surface } : {}),
  };
}

class MaterialLibrary {
  constructor(T, { quality = 'high', seed = 48291 } = {}) {
    this.T = T;
    this.seed = seed;
    this.quality = quality;
    this.res = quality === 'high' ? 256 : quality === 'balanced' ? 128 : 64;
    this.cache = new Map();
    this.textures = new Set();
    this.disposed = false;
  }

  assertOpen() {
    if (this.disposed) throw Error('MaterialLibrary has been disposed');
  }

  get(key, wear = .58) {
    this.assertOpen();
    const T = this.T;
    if (!Number.isFinite(wear)) throw Error('Material wear must be finite');
    const bucket = Math.round(clamp(wear) * 4) / 4;
    const cacheKey = `${key}|${bucket}`;
    if (this.cache.has(cacheKey)) return this.cache.get(cacheKey);
    let material;

    if (key === 'glass') {
      material = new T.MeshStandardMaterial({
        color: 0xb4c9c7, roughness: .16, metalness: 0,
        transparent: true, opacity: .26, depthWrite: false, side: T.DoubleSide,
      });
    } else if (key === 'mesh') {
      const size = 128, pixels = new Uint8Array(size * size * 4);
      const noise = periodicNoise(hashSeed(`${this.seed}:wire`));
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const u = x / size, v = y / size;
          const d1 = Math.abs(fract(u + v + .5) - .5);
          const d2 = Math.abs(fract(u - v + .5) - .5);
          const distance = Math.min(d1, d2) / Math.SQRT2;
          const alpha = 1 - smoothstep(.032, .047, distance);
          const grain = noise(u, v, 16), tarnish = bucket * smoothstep(.70, .93, grain);
          const color = [165, 174, 167].map((c, i) => byte(mix(c, [125, 88, 55][i], tarnish)));
          pixels.set([...color, byte(alpha * 255)], 4 * (x + y * size));
        }
      }
      const map = texture(T, size, pixels, true);
      map.repeat.set(1 / .095, 1 / .095);
      map.name = 'Chain-link / 95 mm diamond pitch';
      this.textures.add(map);
      material = new T.MeshStandardMaterial({
        map, alphaTest: .38, alphaToCoverage: true,
        side: T.DoubleSide, metalness: .82, roughness: .51,
      });
    } else if (SPECS[key]) {
      const spec = SPECS[key], detailed = DETAILED.has(key);
      const maps = detailed ? makeMaps(T, key, this.res, bucket, this.seed) : {};
      Object.values(maps).forEach(map => this.textures.add(map));
      material = new T.MeshStandardMaterial({
        color: detailed ? 0xffffff : new T.Color().setRGB(
          ...spec.color.map(c => c / 255), T.SRGBColorSpace),
        roughness: detailed ? 1 : spec.roughness,
        metalness: detailed && (spec.metalness || spec.paintedMetal) ? 1 : spec.metalness ?? 0,
        ...maps,
      });
      if (key === 'leaf' || key === 'leafDry') material.side = T.DoubleSide;
      if (key === 'amber') {
        material.emissive.setHex(0xf4c877);
        material.emissiveIntensity = 1.45;
        material.toneMapped = false;
      }
    } else {
      throw Error(`Unknown material ${key}`);
    }
    material.name = `${key} / wear ${bucket}`;
    this.cache.set(cacheKey, material);
    return material;
  }

  sign(text, kind = 'warning') {
    this.assertOpen();
    const cacheKey = `sign|${text}|${kind}`;
    if (this.cache.has(cacheKey)) return this.cache.get(cacheKey);
    const T = this.T;
    let map;
    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 128;
      const context = canvas.getContext('2d');
      if (context) {
        const warning = kind === 'warning';
        context.fillStyle = warning ? '#dbcc97' : '#e3dfcc';
        context.fillRect(0, 0, 256, 128);
        context.strokeStyle = '#5b5a48';
        context.lineWidth = 5;
        context.strokeRect(6, 6, 244, 116);
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.font = 'bold 24px sans-serif';
        context.fillStyle = warning ? '#813b24' : '#444d43';
        const lines = String(text).split('|');
        lines.forEach((line, index) => context.fillText(
          line, 128, 64 + (index - (lines.length - 1) / 2) * 29, 224));
        const random = seededRandom(hashSeed(cacheKey));
        for (let i = 0; i < 280; i++) {
          context.fillStyle = `rgba(74,62,43,${random() * .15})`;
          context.fillRect(random() * 256, random() * 128, 1 + random() * 3, 1 + random() * 1.5);
        }
        for (const x of [15, 241]) {
          for (const y of [15, 113]) {
            context.fillStyle = '#746f5e';
            context.beginPath();
            context.arc(x, y, 2.7, 0, Math.PI * 2);
            context.fill();
            context.strokeStyle = '#494d44';
            context.lineWidth = 1;
            context.beginPath();
            context.moveTo(x - 1.6, y + .7);
            context.lineTo(x + 1.6, y - .7);
            context.stroke();
          }
        }
        map = new T.CanvasTexture(canvas);
        map.name = `Sign / ${text}`;
        map.colorSpace = T.SRGBColorSpace;
        map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
        map.anisotropy = 4;
        this.textures.add(map);
      }
    }
    const material = new T.MeshStandardMaterial({
      color: map ? 0xffffff : 0xcaba91, map: map ?? null,
      roughness: .79, metalness: 0, side: T.DoubleSide,
    });
    material.name = cacheKey;
    this.cache.set(cacheKey, material);
    return material;
  }

  decal(kind) {
    this.assertOpen();
    const cacheKey = `decal:${kind}`;
    if (this.cache.has(cacheKey)) return this.cache.get(cacheKey);
    const T = this.T, size = 128;
    const pixels = new Uint8Array(size * size * 4);
    const noise = periodicNoise(hashSeed(`${cacheKey}:${this.seed}`));
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / (size - 1), v = y / (size - 1);
        const nx = (u - .5) * 2, ny = (v - .5) * 2;
        const detail = noise(u, v, 20), broad = noise(u, v, 7);
        let alpha;
        if (kind === 'tire') {
          const side = 1 - smoothstep(.63, 1, Math.abs(nx));
          const ends = 1 - smoothstep(.67, 1, Math.abs(ny));
          const tread = .52 + .34 * smoothstep(.23, .46, fract(v * 11 + Math.abs(nx) * .55));
          alpha = side * ends * tread * (.23 + detail * .12);
        } else {
          const radius = Math.hypot(nx * (1 + (broad - .5) * .14), ny);
          const edge = 1 - smoothstep(.54 + (detail - .5) * .13, 1, radius);
          alpha = edge * edge * (.23 + broad * .30);
        }
        // Clamp wrapping and zero border keep transparent decals from bleeding.
        if (x < 2 || y < 2 || x >= size - 2 || y >= size - 2) alpha = 0;
        const color = kind === 'oil' ? [53, 46, 34] : kind === 'tire' ? [50, 54, 49] : [91, 83, 57];
        pixels.set([...color, byte(alpha * 255)], 4 * (x + y * size));
      }
    }
    const map = texture(T, size, pixels, true, false);
    map.name = cacheKey;
    this.textures.add(map);
    const material = new T.MeshStandardMaterial({
      map, transparent: true, depthWrite: false,
      roughness: kind === 'oil' ? .64 : .96,
      metalness: 0, polygonOffset: true, polygonOffsetFactor: -2,
      polygonOffsetUnits: -1, side: T.DoubleSide,
    });
    material.name = cacheKey;
    this.cache.set(cacheKey, material);
    return material;
  }

  dispose() {
    if (this.disposed) return;
    this.disposed = true;
    for (const material of this.cache.values()) material.dispose();
    for (const map of this.textures) map.dispose();
    this.cache.clear();
    this.textures.clear();
  }
}

return {MaterialLibrary};
})();

const M_Geometry = (() => {
// Geometry utilities: meter-scaled UVs, deterministic material batching, local collision boxes.
class GeometryCache{
 constructor(T){this.T=T;this.map=new Map();}
 get(key,fn){if(!this.map.has(key))this.map.set(key,fn());return this.map.get(key);}
 box(w,h,d,roofUV=false){const T=this.T,k=['box',w,h,d,roofUV].map(v=>typeof v==='number'?v.toFixed(6):v).join(':');return this.get(k,()=>{const g=new T.BoxGeometry(w,h,d),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv;for(let i=0;i<p.count;i++){let a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i));let x=p.getX(i),y=p.getY(i),z=p.getZ(i);if(roofUV&&b>.5)uv.setXY(i,z+d/2,x+w/2);else uv.setXY(i,a>.5?z+d/2:x+w/2,b>.5?z+d/2:y+h/2);}return g;});}
 uvVariant(geometry,phase){const key='uv:'+geometry.uuid+':'+phase;return this.get(key,()=>{const g=geometry.clone(),uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)+(phase*7%12)/12,uv.getY(i)+(phase*5%13)/13);return g;});}
 cylinder(r1,r2,h,segments=12){const T=this.T;return this.get(['cyl',r1,r2,h,segments].join(':'),()=>new T.CylinderGeometry(r1,r2,h,segments));}
 sphere(r,segments=10,rows=6){return this.get(['sphere',r,segments,rows].join(':'),()=>new this.T.SphereGeometry(r,segments,rows));}
 plane(w,h){const T=this.T;return this.get(['plane',w,h].join(':'),()=>{const g=new T.PlaneGeometry(w,h);const uv=g.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w,uv.getY(i)*h);return g;});}
 dispose(){for(const g of this.map.values())g.dispose();this.map.clear();}
}
function batchGroup(T,root,owned){
 // Each semantic group is separate, so cutaway and animated pivots still work.
 const children=[...root.children];for(const c of children)if(c.isGroup&&!c.userData.external)batchGroup(T,c,owned);
 const sets=new Map();for(const m of children){if(!m.isMesh||m.isInstancedMesh||m.userData.noBatch||m.userData.external||Array.isArray(m.material)||m.material.transparent)continue;const key=m.material.uuid+'|'+m.castShadow+'|'+m.receiveShadow;let a=sets.get(key);if(!a)sets.set(key,a=[]);a.push(m);}
 for(const arr of sets.values()){if(arr.length<2)continue;const groups=new Map();for(const m of arr){let a=groups.get(m.geometry);if(!a)groups.set(m.geometry,a=[]);a.push(m);}let merge=[];for(const [g,ms] of groups){if(ms.length<5){merge.push(...ms);continue;}const im=new T.InstancedMesh(g,ms[0].material,ms.length);im.name='instances / '+ms[0].material.name;im.castShadow=ms[0].castShadow;im.receiveShadow=ms[0].receiveShadow;ms.forEach((m,i)=>{m.updateMatrix();im.setMatrixAt(i,m.matrix);root.remove(m);});im.instanceMatrix.needsUpdate=true;im.computeBoundingSphere();root.add(im);}
 if(merge.length<2)continue;let count=0,indices=0;for(const m of merge){count+=m.geometry.attributes.position.count;indices+=m.geometry.index?.count??m.geometry.attributes.position.count;}const p=new Float32Array(count*3),n=new Float32Array(count*3),uv=new Float32Array(count*2),ix=count>65535?new Uint32Array(indices):new Uint16Array(indices);let off=0,io=0;const v=new T.Vector3(),nn=new T.Vector3(),nm=new T.Matrix3();for(const m of merge){m.updateMatrix();nm.getNormalMatrix(m.matrix);const g=m.geometry,a=g.attributes.position,b=g.attributes.normal,c=g.attributes.uv;for(let i=0;i<a.count;i++){v.fromBufferAttribute(a,i).applyMatrix4(m.matrix).toArray(p,(off+i)*3);if(b)nn.fromBufferAttribute(b,i).applyMatrix3(nm).normalize().toArray(n,(off+i)*3);else n[(off+i)*3+1]=1;if(c){uv[(off+i)*2]=c.getX(i);uv[(off+i)*2+1]=c.getY(i);}}if(g.index)for(let i=0;i<g.index.count;i++)ix[io++]=off+g.index.getX(i);else for(let i=0;i<a.count;i++)ix[io++]=off+i;off+=a.count;root.remove(m);}const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(p,3));g.setAttribute('normal',new T.BufferAttribute(n,3));g.setAttribute('uv',new T.BufferAttribute(uv,2));g.setIndex(new T.BufferAttribute(ix,1));g.computeBoundingBox();g.computeBoundingSphere();owned.add(g);const m=new T.Mesh(g,merge[0].material);m.name='batch / '+m.material.name;m.castShadow=merge[0].castShadow;m.receiveShadow=merge[0].receiveShadow;root.add(m);}
}
function triangleCount(root,visibleOnly=true){let triangles=0,draws=0,geos=new Set(),materials=new Set(),textures=new Set();const f=m=>{if(!m.isMesh)return;let g=m.geometry;triangles+=(g.index?.count??g.attributes.position.count)/3*(m.isInstancedMesh?m.count:1);draws+=Array.isArray(m.material)?m.material.length:1;geos.add(g);for(const mat of [].concat(m.material)){materials.add(mat);for(const t of Object.values(mat))if(t?.isTexture)textures.add(t);}};if(visibleOnly)root.traverseVisible(f);else root.traverse(f);return {triangles,draws,geometries:geos.size,materials:materials.size,textures:textures.size};}

return {GeometryCache, batchGroup, triangleCount};
})();

const M_UtilityStructuresFactory = (() => {
const {UTILITY_ASSETS, ASSET_REGISTRY, resolveOptions, wallSegments, garageTrack, seededRandom, hashSeed, calculateGableRise} = M_AssetRegistry;
const {MaterialLibrary} = M_MaterialLibrary;
const {GeometryCache, batchGroup, triangleCount} = M_Geometry;

const PI=Math.PI,clamp=(n,a=0,b=1)=>Math.max(a,Math.min(b,n));
const round=v=>Math.round(v*10000)/10000;
function assertFinite(a){if(!a.every(Number.isFinite))throw Error('Non-finite transform');}
class Context{
 constructor(factory,asset,opts,lod,collect){this.f=factory;this.T=factory.T;this.asset=asset;this.o=opts;this.lod=lod;this.collect=collect;this.root=new this.T.Group();this.root.name='LOD'+lod;this.sections={};this.explodeParts=[];this.controllers=new Map();this.staticColliders=[];this.navigation=[];this.anchors={};this.connections=[];this.loot=[];this.crafting=[];this.vehicles=[];this.utility=[];this.random=seededRandom(opts.seed);this.owned=new Set();this.extras=[];}
 group(name,p=this.root,x=0,y=0,z=0,ry=0){const g=new this.T.Group();g.name=name;g.position.set(x,y,z);g.rotation.y=ry;p.add(g);return g;}
 explode(g,offset){this.explodeParts.push({g,origin:g.position.clone(),offset});return g;}
 section(name,offset=[0,0,0]){const g=this.group(name);this.sections[name]={g,origin:g.position.clone(),offset};return g;}
 mat(key){return typeof key==='string'?this.f.materials.get(key,this.o.deterioration):key;}
 mesh(p,name,g,mat,pos=[0,0,0],rot=[0,0,0],shadow=true){assertFinite([...pos,...rot]);const m=new this.T.Mesh(g,this.mat(mat));m.name=name;m.position.set(...pos);m.rotation.set(...rot);m.castShadow=shadow;m.receiveShadow=true;p.add(m);return m;}
 box(p,name,w,h,d,x,y,z,mat,coll=false,rot=[0,0,0]){if(Math.min(w,h,d)<=1e-6)return null;const m=this.mesh(p,name,(typeof mat==='string'?this.f.geometry.box(w,h,d,mat==='shingles'||name==='Roof covering'):this.f.geometry.get(['label',w,h,d].join(':'),()=>new this.T.BoxGeometry(w,h,d))),mat,[x,y,z],rot);if(['Vertical siding','Door plank','Privacy picket','Timber slat','Access slat','Pallet decking'].includes(name)){const phase=hashSeed(this.o.seed+':'+name+':'+x+':'+y+':'+z)%12;m.geometry=this.f.geometry.uvVariant(m.geometry,phase);}if(coll)this.collider(p,name,[w,h,d],[x,y,z],rot);return m;}
 cyl(p,name,r,h,x,y,z,mat,rot=[0,0,0],rt=r,segments=this.lod===0?12:8){if(h<=0)return null;return this.mesh(p,name,this.f.geometry.cylinder(rt,r,h,segments),mat,[x,y,z],rot);}
 beam(p,name,a,b,w,d,mat,roundBeam=false){const T=this.T,aa=new T.Vector3(...a),bb=new T.Vector3(...b),dir=bb.clone().sub(aa),l=dir.length();if(l<1e-5)return null;const m=this.mesh(p,name,roundBeam?this.f.geometry.cylinder(w/2,w/2,l,this.lod===0?6:4):this.f.geometry.box(w,l,d),mat,aa.add(bb).multiplyScalar(.5).toArray());m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize());return m;}
 plane(p,name,w,h,x,y,z,mat,rot=[0,0,0]){return this.mesh(p,name,this.f.geometry.plane(w,h),mat,[x,y,z],rot,false);}
 matrix(p){const T=this.T,m=new T.Matrix4(),list=[];let n=p;while(n&&n!==this.root){list.push(n);n=n.parent;}if(n!==this.root)throw Error('Not local group');for(let i=list.length-1;i>=0;i--){list[i].updateMatrix();m.multiply(list[i].matrix);}return m;}
 local(p,pos){return new this.T.Vector3(...pos).applyMatrix4(this.matrix(p)).toArray().map(round);}
 collider(p,name,dims,pos,rot=[0,0,0],extra={}){const T=this.T;if(!this.collect)return;const q=new T.Quaternion().setFromEuler(new T.Euler(...rot)),m=this.matrix(p);const center=new T.Vector3(...pos).applyMatrix4(m).toArray().map(round);const quat=new T.Quaternion().setFromRotationMatrix(m).multiply(q).toArray();this.staticColliders.push({id:name+'_'+this.staticColliders.length,center,halfSize:dims.map(v=>v/2),quaternion:quat,blocksMovement:true,blocksSight:true,...extra});}
 anchor(name,p,pos,type='interaction',extra={}){if(this.collect)this.anchors[name]={id:name,type,localPosition:this.local(p,pos),...extra};}
 lootAnchor(name,p,pos,approach,category){if(this.collect)this.loot.push({id:name,localPosition:this.local(p,pos),interactionPosition:this.local(p,approach),category,capacity:12});}
 connection(id,p,pos,approach,w,h,kind='door'){if(this.collect){this.connections.push({id,localPosition:this.local(p,pos),approach:this.local(p,approach),interiorApproach:this.local(p,[pos[0],pos[1],pos[2]+.65]),width:w,height:h,kind});}}
 register(id,parent,position,shapes,pose,update,opts={}){const T=this.T;const base=this.matrix(parent);let states=this.asset._states;let s=states.get(id);if(!s){s={id,kind:opts.kind??'door',progress:0,target:0,locked:false,jammed:false,destroyed:false,requiresPower:!!opts.requiresPower,speed:opts.speed??.85,operationMode:'manual',clearance:0};states.set(id,s);}const c={id,state:s,render:update,collision:()=>{if(s.destroyed)return [];return shapes(s.progress).map((shape,i)=>{const p=new T.Vector3(...shape.center).applyMatrix4(base).toArray();const q=new T.Quaternion().setFromRotationMatrix(base).multiply(new T.Quaternion().setFromEuler(new T.Euler(...(shape.rot??[0,0,0]))));return {id:id+'_'+i,center:p,halfSize:shape.size.map(v=>v/2),quaternion:q.toArray(),blocksMovement:true,blocksSight:shape.blocksSight!==false,dynamic:true};});},clear:pose,interaction:this.local(parent,position)};this.controllers.set(id,c);this.anchor(id,parent,position,opts.kind??'door');return s;}
 finish(){if(this.f.batch)batchGroup(this.T,this.root,this.owned);return this;}
 dispose(){const visit=o=>{if(o.userData.external)return;for(const child of o.children)visit(child);if(o.isInstancedMesh)o.dispose();};visit(this.root);for(const g of this.owned)g.dispose();const errors=[];for(const fn of this.extras)try{fn();}catch(error){errors.push(error);}this.root.removeFromParent();this.root.clear();this.controllers.clear();this.owned.clear();this.extras.length=0;this.explodeParts.length=0;this.sections={};this.wallGroups=null;if(errors.length)throw new AggregateError(errors,'External prop release failed');}
}
function floorStains(c,parent,w,d,y,type){if(c.o.deterioration<.22||c.lod===2)return;const r=seededRandom(hashSeed(c.o.seed+'stain'+type)),T=c.T;const stamp=(x,z,ww,dd,kind,angle=0)=>{const key=['decalplane',ww.toFixed(4),dd.toFixed(4)].join(':');const geom=c.f.geometry.get(key,()=>new T.PlaneGeometry(ww,dd));const m=c.mesh(parent,'Ground stain / '+kind,geom,c.f.materials.decal(kind),[x,y+.004,z],[-PI/2,0,angle],false);m.castShadow=false;m.renderOrder=1;};for(let i=0,n=Math.floor(3+c.o.deterioration*5);i<n;i++){let x=(r()-.5)*(w-.5),z=(r()-.5)*(d-.5);stamp(x,z,.25+r()*.65,.20+r()*.45,type==='garage'?'oil':'dirt',r()*PI);}if(type==='garage'){for(let x of [-w*.28,-w*.08,w*.08,w*.28])stamp(x,-d*.21,.20,Math.min(2.0,d*.48),'tire');}}
function foundation(c,w,d,floor,mat='concrete',rampWidth=0,rampX=0){let g=c.section('Foundation',[0,-.35,0]);c.box(g,'Foundation slab',w,floor,d,0,floor/2,0,mat);c.box(g,'Dark lower edge',w+.018,.025,d+.018,0,.015,0,'dark');const walkable=c.o.enterable||c.asset.userData.assetId==='UTIL_U07';c.collider(g,'floor',[w,floor,d],[0,floor/2,0], [0,0,0],{walkable});if(c.collect&&walkable)c.navigation.push({id:'floor',height:floor,polygon:[[-w/2+.15,floor,-d/2+.15],[w/2-.15,floor,-d/2+.15],[w/2-.15,floor,d/2-.15],[-w/2+.15,floor,d/2-.15]]});if(rampWidth>0){let run=Math.max(.36,floor*4);const T=c.T;let geom=new T.BufferGeometry();const x=rampWidth/2,z=-d/2;const vs=[-x,0,z-run,x,0,z-run,x,floor,z,-x,floor,z,-x,0,z,x,0,z];geom.setAttribute('position',new T.Float32BufferAttribute(vs,3));geom.setIndex([0,3,2,0,2,1,0,4,3,1,2,5,0,1,5,0,5,4,4,5,2,4,2,3]);geom.computeVertexNormals();const uv=[];for(let i=0;i<6;i++)uv.push(vs[i*3],vs[i*3+2]);geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.translate(rampX,0,0);c.owned.add(geom);c.mesh(g,'Entrance apron',geom,mat);if(c.collect){c.navigation.push({id:'threshold',height:floor,polygon:[[-x+rampX,0,z-run],[x+rampX,0,z-run],[x+rampX,floor,z],[-x+rampX,floor,z]]});c.navigation.push({id:'threshold-landing',height:floor,polygon:[[-x+rampX,floor,z],[x+rampX,floor,z],[x+rampX,floor,z+.16],[-x+rampX,floor,z+.16]]});}}return g;}
function trimOpening(c,g,o,t){let {x,y,w,h}=o;const mat='trim';for(const k of [-1,1])c.box(g,'Jamb',.075,h+.08,.07,x+k*(w/2+.035),y+h/2,-t/2-.037,mat);c.box(g,'Header',w+.15,.075,.07,x,y+h+.037,-t/2-.037,mat);if(o.type==='window')c.box(g,'Sill',w+.15,.075,.15,x,y-.035,-t/2-.035,mat);}
function windowUnit(c,g,o,t){let {x,y,w,h}=o;const broken=c.o.damageState==='damaged'&&c.o.condition==='D4'&&o.breakable!==false;let win=c.explode(c.group(o.id,g,x,y+h/2,-.005),[0,.12,-.24]);let f=.055;for(const k of [-1,1]){c.box(win,'Window frame',f,h,.11,k*(w/2-f/2),0,0,'trim');c.box(win,'Window frame',w,f,.11,0,k*(h/2-f/2),0,'trim');}const cols=w>1?3:2,rows=h>.7?2:1;let pw=(w-2*f)/cols,ph=(h-2*f)/rows;for(let i=1;!broken&&i<cols;i++)c.box(win,'Mullion',.036,h-2*f,.06,-w/2+f+i*pw,0,0,'trim');for(let j=1;!broken&&j<rows;j++)c.box(win,'Muntin',w-2*f,.035,.06,0,-h/2+f+j*ph,0,'trim');for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){if(broken)continue;c.box(win,'Glazing',pw-.041,ph-.037,.012,-w/2+f+(i+.5)*pw,-h/2+f+(j+.5)*ph,0,'glass');}if(!broken)c.collider(g,o.id,[w,h,t],[x,y+h/2,0],[0,0,0],{blocksSight:false});c.anchor(o.id,g,[x,y+.4,-.65],broken?'climb-window':'window',{broken});if(broken){for(const s of [-1,1]){c.collider(g,'window frame',[f,h,t],[x+s*(w/2-f/2),y+h/2,0]);c.collider(g,'window frame',[w,f,t],[x,y+h/2+s*(h/2-f/2),0]);}if(w-2*f>=.48&&h-2*f>=.68)c.connection(o.id,g,[x,y+h/2,0],[x,y,-.6],w-2*f,h-2*f,'window');}}
function hingedDoor(c,p,id,{x=0,y=0,z=0,w=.9,h=2,sign=1,mat='green',style='metal',depth=.065,angle=PI*.5,kind='door',missing=false}={}){
 const g=c.explode(c.group(id,p,x,y,z),[0,.10,-.22]);const mid=sign*w/2;const leaf=c.group('Moving leaf',g);let thick=depth;
 if(style==='mesh'){chainLeaf(c,leaf,w,h,mid);}
 else if(style==='slats'){if(c.lod===2)c.box(leaf,'Distant slatted leaf',w-.016,h-.024,thick,mid,h/2,0,'timber');else for(let i=0,n=Math.ceil(h/.19);i<n;i++){let hh=h/n;c.box(leaf,'Access slat',w-.016,hh-.024,thick,mid,(i+.5)*hh,0,'timber');}for(const s of [-1,1])c.box(leaf,'Stile',.07,h,.075,mid+s*(w/2-.04),h/2,.026,'wood');}
 else{c.box(leaf,'Door leaf',w-.012,h-.018,thick,mid,h/2,0,mat);if(style==='shed'){const n=Math.max(3,Math.round(w/.16));for(let i=0;i<n;i++)c.box(leaf,'Door plank',w/n-.008,h-.025,.018,sign*(i+.5)*w/n,h/2,-thick/2-.008,'timber');for(const yy of [.11,h-.11])c.box(leaf,'Door rail',w-.06,.115,.045,mid,yy,-thick/2-.035,'trim');c.beam(leaf,'Diagonal brace',[sign*.08,.18,-thick/2-.035],[sign*(w-.08),h-.18,-thick/2-.035],.10,.045,'trim');for(const xx of [sign*.052,sign*(w-.052)])c.box(leaf,'Door stile',.09,h-.04,.042,xx,h/2,-thick/2-.032,'trim');}else{for(const k of [-1,1])c.box(leaf,'Folded metal edge',.025,h-.04,.018,mid+k*(w/2-.022),h/2,-thick/2-.008,mat);c.box(leaf,'Recessed panel',w-.105,h-.15,.013,mid,h/2,-thick/2-.004,mat);}}
 if(c.lod<2){for(const yy of [.17,h-.2]){c.cyl(leaf,'Hinge barrel',.016,.13,sign*.014,yy,-thick/2-.018,'steel');c.box(leaf,'Hinge strap',style==='shed'?.23:.075,.045,.018,sign*(style==='shed'?.12:.04),yy,-thick/2-.024,'rust');}c.box(leaf,'Latch plate',.065,.12,.02,sign*(w-.105),h*.53,-thick/2-.024,'steel');c.beam(leaf,'Pull handle',[sign*(w-.105),h*.53-.045,-thick/2-.065],[sign*(w-.105),h*.53+.045,-thick/2-.065],.028,.028,'dark',true);}
 let state=c.register(id,p,[x+mid,y+.85,z-.65],(t)=>{const a=sign*t*angle,co=Math.cos(a),si=Math.sin(a);return [{center:[x+mid*co,y+h/2,z-mid*si],size:[w,h,Math.max(depth,.045)],rot:[0,a,0],blocksSight:style!=='mesh'}];},t=>w*(1-Math.max(0,Math.cos(t*angle))),s=>{g.rotation.y=sign*s.progress*angle;g.visible=!s.destroyed;},{kind});if(missing&&!state._damageInitialized){state.destroyed=true;state.progress=state.target=1;state._damageInitialized=true;}return {leaf,state,group:g};
}
function garageDoor(c,g,o,t){const w=o.w,h=o.h,base=o.y,z=.04,radius=Math.max(.10,Math.min(.24,c.o.wallHeight-h-.055));const tr=garageTrack({floor:base,height:h,z,radius});let frames=c.group('Sectional tracks',g,o.x,0,0),parts=[],n=Math.max(4,Math.round(h/.48)),ph=h/n,dep=.052;let fixedTrack=frames;
 for(const x of [-w/2-.052,w/2+.052]){let prev=tr.point(.02);const length=tr.travel+h+.15,steps=c.lod===0?34:18;for(let i=1;i<=steps;i++){let nxt=tr.point(length*i/steps);c.beam(fixedTrack,'Steel track',[x,prev[0],prev[1]],[x,nxt[0],nxt[1]],.037,.036,'steel');prev=nxt;}if(c.lod<2)c.beam(fixedTrack,'Overhead support',[x,base+h+.15,z+1.55],[x,base+c.o.wallHeight+.14,z+1.55],.045,.045,'steel');}
 for(let i=0;i<n;i++){let p=c.group('Section '+i,g,o.x,0,0);parts.push(p);const glazing=i===n-1;let cols=Math.max(3,Math.floor(w/.72));let cw=w/cols;if(!glazing)c.box(p,'Stamped door panel',w-.016,ph-.009,dep,0,0,0,'garage');else{for(const s of [-1,1])c.box(p,'Glazing rail',w-.016,.085,dep,0,s*(ph/2-.045),0,'garage');for(let k=0;k<=cols;k++)c.box(p,'Window stile',.078,ph-.12,dep,-w/2+.038+k*(w-.076)/cols,0,0,'garage');for(let k=0;k<cols;k++)c.box(p,'Upper garage glass',cw-.10,ph-.165,.018,-w/2+(k+.5)*cw,0,0,'glass');}
 if(c.lod<2&&!glazing){for(let j=0;j<cols;j++){let x=-w/2+(j+.5)*cw;c.box(p,'Inset panel',cw-.095,ph-.13,.014,x,0,-dep/2-.005,'garage');for(const sy of [-1,1])c.box(p,'Panel lip',cw-.085,.022,.016,x,sy*(ph/2-.065),-dep/2-.008,'trim');}}
 if(c.lod<2){for(const x of [-w/2+.02,w/2-.02])c.cyl(p,'Roller',.035,.025,x,0,.036,'steel',[0,0,PI/2]);if(i===0)c.box(p,'Rubber bottom seal',w-.01,.025,.064,0,-ph/2+.012,0,'rubber');}}
 const get=t=>tr.sections(t,n);let s=c.register(o.id,g,[o.x,.85,-1.1],p=>get(p).map(q=>({center:[o.x,q.y,q.z],size:[w,ph,dep],rot:[q.angle,0,0]})),p=>tr.clearance(p),s=>{const a=get(s.progress);parts.forEach((p,i)=>{p.position.set(o.x,a[i].y,a[i].z);p.rotation.x=a[i].angle;p.visible=!s.destroyed;});},{kind:'garage',requiresPower:true,speed:.32});c.connection(o.id,g,[o.x,base,0],[o.x,base,-1.1],w,h,'garage');if(c.collect)c.anchors[o.id].track=Array.from({length:32},(_,i)=>{let q=tr.point((tr.travel+h)*i/31);return c.local(g,[o.x,q[0],q[1]]);});return s;
}
function wall(c,container,name,w,h,t,pos,rot,openings,style){let g=c.explode(c.group(name,container,...pos,rot),[Math.sin(rot)*-.50,0,Math.cos(rot)*-.50]);let solid=c.group('Wall surfaces',g);for(const seg of wallSegments(w,h,openings)){const {x,y,w:sw,h:sh}=seg;c.box(solid,'Wall core',sw,sh,t,x,y,0,c.o.interiorEnabled?'interior':style);c.collider(g,name+' wall',[sw,sh,t],[x,y,0]);if(c.lod===0){if(style==='clapboard'){let first=Math.floor((y-sh/2)/.16);for(let j=first;j*.16<y+sh/2-1e-6;j++){let lo=Math.max(j*.16,y-sh/2),hi=Math.min((j+1)*.16,y+sh/2);c.box(solid,'Overlapping clapboard',sw,hi-lo-.003,.024,x,(lo+hi)/2,-t/2-.012,style,false,[.045,0,0]);}}else{let step=style==='corrugated'?.11:.19;let first=Math.floor((x-sw/2+w/2)/step);for(let j=first;j*step-w/2<x+sw/2-1e-6;j++){let lo=Math.max(j*step-w/2,x-sw/2),hi=Math.min((j+1)*step-w/2,x+sw/2);if(style==='corrugated'){c.box(solid,'Metal cladding',hi-lo,sh,.012,(lo+hi)/2,y,-t/2-.008,style);if(hi-lo>.035)c.box(solid,'Corrugated rib',.027,sh,.024,(lo+hi)/2,y,-t/2-.024,'corrugated');}else c.box(solid,'Vertical siding',hi-lo-.004,sh,.024,(lo+hi)/2,y,-t/2-.014,style);}}}else c.box(solid,'Siding skin',sw,sh,.018,x,y,-t/2-.011,style);
 if(c.lod<2&&seg.y-seg.h/2<.03&&c.o.deterioration>.35){let n=Math.max(1,Math.floor(sw/.37));for(let j=0;j<n;j++){let r=seededRandom(hashSeed(c.o.seed+name+j+seg.x));if(r()<c.o.deterioration*.7){const ww=Math.min(sw/n*.8,.19+r()*.18),hh=.04+r()*.14;c.box(solid,'Localized ground damp',ww,hh,.003,x-sw/2+(j+.5)*sw/n,hh/2,-t/2-.04,'dark');}}}}
 for(const side of [-1,1])c.box(solid,'Corner trim',.085,h,.064,side*(w/2-.04),h/2,-t/2-.039,'trim');
 for(const o of openings){trimOpening(c,g,o,t);if(o.type==='window')windowUnit(c,g,o,t);else if(o.type==='garage')garageDoor(c,g,o,t);else if(o.type==='double'){let lw=o.w/2;for(let i=0;i<2;i++)hingedDoor(c,g,i===0?'LEFT_LEAF':'RIGHT_LEAF',{x:o.x+(i===0?-o.w/2:o.w/2),y:o.y,z:-t/2-.015,w:lw,h:o.h,sign:i===0?1:-1,mat:'timber',style:'shed',missing:c.o.condition==='D4'&&i===0&&c.o.damageState==='damaged'});c.connection('SHED_ENTRY',g,[o.x,o.y,0],[o.x,o.y,-.8],o.w,o.h,'double');}else{hingedDoor(c,g,o.id,{x:o.x-o.w/2,y:o.y,z:-t/2-.02,w:o.w,h:o.h,sign:1,mat:'green'});c.connection(o.id,g,[o.x,o.y,0],[o.x,o.y,-.8],o.w,o.h);}}
 return g;
}
function triangularGable(c,p,w,rise,t,x,y,z,mat){const T=c.T;let s=new T.Shape();s.moveTo(-w/2,0);s.lineTo(w/2,0);s.lineTo(0,rise);s.closePath();let geom=new T.ExtrudeGeometry(s,{depth:t,bevelEnabled:false,steps:1});geom.translate(0,0,-t/2);geom.computeVertexNormals();c.owned.add(geom);return c.mesh(p,'Triangular gable infill',geom,mat,[x,y,z]);}
function vent(c,p,x,y,z,w=.40,h=.19){c.box(p,'Vent surround',w+.06,h+.05,.05,x,y,z,'trim');c.box(p,'Vent recess',w,h,.018,x,y,z-.032,'dark');for(let i=0;i<5;i++)c.box(p,'Louver',w-.018,.018,.025,x,y-h/2+(i+.5)*h/5,z-.043,'steel',false,[.38,0,0]);}
function roof(c,w,d,wallY,pitch,mat){let rise=calculateGableRise(w,pitch),slope=Math.atan(pitch/12),over=.18,len=(w/2+over)/Math.cos(slope),roofZ=d+.4;const top=c.section('RoofAssembly',[0,1.7,0]),gable=c.section('GablePanels',[0,.65,0]);for(const z of [-d/2+.08,d/2-.08])triangularGable(c,gable,w,rise,.16,0,wallY,z,c.o.wallMaterial);if(c.lod<2){let front=c.group('Front gable vent',gable,0,0,-d/2-.025);vent(c,front,0,wallY+rise*.44,0,Math.min(.55,w*.25),Math.min(.22,rise*.45));}
 const trusses=c.explode(c.group('Trusses',top),[0,-.65,0]),sheathing=c.explode(c.group('Sheathing',top),[0,.10,0]),cover=c.explode(c.group('Roofing',top),[0,.70,0]),trim=c.explode(c.group('RoofTrim',top),[0,.98,0]);for(const side of [-1,1]){let x=side*(w/2+over)/2,y=wallY+rise-(w/2+over)/2*Math.tan(slope);c.box(sheathing,'Roof sheathing',len,.055,roofZ,x,y,.0,'wood',true,[0,0,-side*slope]);c.box(cover,'Roof covering',len,.055,roofZ+.02,x,y+.055,0,mat,false,[0,0,-side*slope]);for(const z of [-roofZ/2,roofZ/2])c.box(trim,'Rake fascia',len+.03,.145,.063,x,y-.02,z,'trim',false,[0,0,-side*slope]);c.box(trim,'Eave fascia',.095,.155,roofZ,side*(w/2+over),wallY-over*Math.tan(slope)-.045,0,'trim');if(c.lod<2&&c.asset.userData.assetId==='UTIL_U02'){c.cyl(trim,'Gutter',.048,roofZ,side*(w/2+over+.04),wallY-over*Math.tan(slope)-.08,0,'steel',[PI/2,0,0]);c.beam(trim,'Downspout',[side*(w/2+.055),wallY-.04,d/2-.16],[side*(w/2+.055),.21,d/2-.16],.065,.065,'steel');}}
 c.box(trim,'Ridge cap',.23,.085,roofZ+.05,0,wallY+rise+.076,0,mat);if(c.lod===0&&c.o.interiorEnabled){let n=Math.max(2,Math.floor(d/.7));for(let i=0;i<=n;i++){let z=-d/2+.16+(d-.32)*i/n;for(const side of [-1,1])c.beam(trusses,'Rafter',[side*w/2,wallY-.07,z],[0,wallY+rise-.055,z],.09,.095,'wood');const raised=c.asset.userData.assetId==='UTIL_U02',tieY=raised?wallY+.13:wallY-.09,tieX=raised?w/2-(.13+.07)/Math.tan(slope):w/2;if(tieX>.15)c.beam(trusses,'Tie beam',[-tieX,tieY,z],[tieX,tieY,z],.08,.1,'wood');if(wallY+rise-.09>tieY)c.beam(trusses,'King post',[0,tieY,z],[0,wallY+rise-.09,z],.055,.07,'wood');}}
 if(c.asset.userData.assetId==='UTIL_U06'){let x=w*.19,y=wallY+rise-Math.abs(x)*Math.tan(slope)+.10,z=d*.22;c.cyl(trim,'Vent flashing',.18,.045,x,y,z,'steel');c.cyl(trim,'Vent neck',.11,.15,x,y+.08,z,'steel');c.mesh(trim,'Turbine hood',c.f.geometry.sphere(.17,12,7),'steel',[x,y+.22,z]);if(c.lod===0)for(let j=0;j<12;j++){let a=j*PI/6;c.beam(trim,'Turbine rib',[x+Math.cos(a)*.125,y+.115,z+Math.sin(a)*.125],[x+Math.cos(a+.42)*.125,y+.31,z+Math.sin(a+.42)*.125],.024,.024,'dark');}}
}
function light(c,g,x,y,z){c.box(g,'Mounting plate',.12,.18,.035,x,y,z,'dark');c.beam(g,'Lamp bracket',[x,y+.05,z],[x,y+.05,z-.15],.03,.03,'dark',true);c.cyl(g,'Lamp shade',.14,.067,x,y+.035,z-.16,'dark',[0,0,0],.065);let m=c.cyl(g,'Lamp diffuser',.075,.04,x,y-.013,z-.16,c.o.powerEnabled?'amber':'white');m.userData.lamp=true;m.userData.noBatch=true;}
function shelf(c,g,x,y,z,w=1.25,d=.42,h=1.7){for(const xx of [-1,1])for(const zz of [-1,1])c.box(g,'Shelf post',.05,h,.05,x+xx*(w/2-.03),y+h/2,z+zz*(d/2-.03),'wood');for(let i=0;i<4;i++)c.box(g,'Shelf board',w,.045,d,x,y+.12+i*(h-.22)/3,z,'wood');c.collider(g,'shelf',[w,h,d],[x,y+h/2,z]);c.lootAnchor('SHELF_'+c.loot.length,g,[x,y+.9,z],[x,y,z-d/2-.5],'maintenance-supplies');}
function bench(c,g,x,y,z,w=1.65,d=.62){for(const xx of [-1,1])for(const zz of [-1,1])c.box(g,'Workbench leg',.09,.84,.09,x+xx*(w/2-.085),y+.42,z+zz*(d/2-.075),'wood');c.box(g,'Workbench surface',w,.09,d,x,y+.86,z,'wood');c.box(g,'Lower shelf',w-.1,.055,d-.1,x,y+.19,z,'wood');c.box(g,'Toolbox',.38,.20,.24,x-.38,y+1.005,z,'green');c.box(g,'Vise base',.22,.05,.16,x+.52,y+.93,z,'steel');c.box(g,'Vise jaws',.14,.13,.14,x+.52,y+1.02,z,'steel');c.collider(g,'workbench',[w,.91,d],[x,y+.455,z]);c.lootAnchor('BENCH_STORAGE',g,[x,y+.8,z],[x,y,z-d/2-.5],'tools');if(c.collect)c.crafting.push({id:'REPAIR_BENCH',localPosition:c.local(g,[x,y+.91,z]),approach:c.local(g,[x,y,z-d/2-.6])});}
function weeds(c,g,w,d,n=18){if(c.lod===2||c.o.vegetationDensity<=0)return;let r=seededRandom(hashSeed('weeds'+c.o.seed)),count=Math.floor(n*c.o.vegetationDensity*(c.lod===0?1:.45));const T=c.T,positions=[],uv=[],indices=[];for(let i=0;i<count;i++){let side=Math.floor(r()*4),x=(r()-.5)*w,z=(r()-.5)*d;if(side===0)x=-w/2-.10-r()*.13;if(side===1)x=w/2+.10+r()*.13;if(side===2)z=-d/2-.1-r()*.15;if(side===3)z=d/2+.1+r()*.15;if(side===2&&(c.o.enterable||c.asset.userData.assetId==='UTIL_U07')){const entryX=c.asset.userData.assetId==='UTIL_U06'?-w/2+.75:0,half=c.asset.userData.assetId==='UTIL_U02'?Math.min(c.o.garageDoorWidth??4.8,w-.52)/2+.2:c.asset.userData.assetId==='UTIL_U01'?.95:.7;if(Math.abs(x-entryX)<half)continue;}for(let j=0;j<5;j++){let a=r()*PI*2,hh=.11+r()*.17,ww=.012+r()*.014,dx=Math.cos(a)*ww,dz=Math.sin(a)*ww,idx=positions.length/3;positions.push(x-dx,.01,z-dz,x+dx,.01,z+dz,x+Math.sin(a)*hh*.40,hh,z+Math.cos(a)*hh*.40);uv.push(0,0,1,0,.5,1);indices.push(idx,idx+1,idx+2);}}if(!positions.length)return;let geom=new T.BufferGeometry();geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geom.setIndex(indices);geom.computeVertexNormals();c.owned.add(geom);c.mesh(g,'Grass tufts',geom,'leaf');}
function building(c,id){const {width:w,depth:d,wallHeight:h,floor,pitch,wallMaterial:style,roofMaterial}=c.o,t=.13;let openFront,frontDoorW;if(id==='UTIL_U01'){frontDoorW=Math.min(1.6,w-.30);openFront=[{id:'SHED_ENTRY',x:0,y:0,w:frontDoorW,h:Math.min(1.9,h-.11),type:'double'}];}else if(id==='UTIL_U02'){frontDoorW=Math.min(c.o.garageDoorWidth??4.8,w-.52);openFront=[{id:'GARAGE_MAIN',x:0,y:0,w:frontDoorW,h:Math.min(c.o.garageDoorHeight??2.4,h-.28),type:'garage'}];}else{frontDoorW=.90;openFront=[{id:'PERSONNEL_DOOR',x:-w/2+.75,y:0,w:.9,h:Math.min(2,h-.12),type:'door'},{id:'FRONT_WINDOW',x:w/2-1.1,y:.85,w:Math.min(1.5,w-2.0),h:Math.min(1.1,h-.99),type:'window'}];}
 const slab=foundation(c,w,d,floor,'concrete',frontDoorW+.12,openFront[0].x);if(id!=='UTIL_U01')floorStains(c,slab,w,d,floor,id==='UTIL_U02'?'garage':'workshop');let exterior=c.section('ExteriorShell',[0,0,0]);let front=wall(c,exterior,'FrontWall',w,h,t,[0,floor,-d/2+t/2],0,openFront,style),rear=wall(c,exterior,'RearWall',w,h,t,[0,floor,d/2-t/2],PI,[],style);let sd=d-2*t;let leftOpen=[],rightOpen=[];if(c.o.sideWindows){if(id==='UTIL_U01')leftOpen=[{id:'SIDE_WINDOW',x:.2,y:.86,w:.6,h:Math.min(.9,h-.96),type:'window'}];if(id==='UTIL_U06')rightOpen=[{id:'SIDE_WINDOW',x:0,y:.88,w:1.5,h:Math.min(1.1,h-.98),type:'window'}];if(id==='UTIL_U02')leftOpen=[{id:'SIDE_WINDOW',x:-sd*.18,y:1,w:.95,h:.75,type:'window'}];}if(id==='UTIL_U02'&&c.o.personnelDoor)rightOpen.push({id:'PERSONNEL_DOOR',x:sd*.25,y:0,w:.9,h:2,type:'door'});
 let left=wall(c,exterior,'LeftWall',sd,h,t,[-w/2+t/2,floor,0],PI/2,leftOpen,style),right=wall(c,exterior,'RightWall',sd,h,t,[w/2-t/2,floor,0],-PI/2,rightOpen,style);c.wallGroups=[front,rear,left,right];if(id!=='UTIL_U01')light(c,front,id==='UTIL_U02'?0:openFront[0].x,h-.17,-t/2-.05);
 roof(c,w,d,floor+h,pitch,roofMaterial);let framing=c.section('StructuralFrame',[0,.3,0]);if(c.lod===0&&c.o.interiorEnabled){for(const x of [-1,1])for(let j=0,n=Math.ceil(d/.60);j<=n;j++){let z=-d/2+.21+(d-.42)*j/n;let openings=x<0?leftOpen:rightOpen;let ux=x<0?-z:z;if(openings.some(o=>Math.abs(ux-o.x)<o.w/2+.05))continue;c.box(framing,'Interior stud',.065,h-.045,.07,x*(w/2-t-.026),floor+h/2,z,'wood');}}
 let interior=c.section('Interior',[0,.15,0]);if(c.o.interiorEnabled&&c.o.furnishingPreset!=='empty'){if(id==='UTIL_U01'){shelf(c,interior,0,floor,d/2-.42,Math.min(1.55,w-.4),.38,1.55);c.box(interior,'Storage crate',.45,.30,.34,-w/2+.40,floor+.15,d/2-.94,'wood',true);}else if(id==='UTIL_U02'){bench(c,interior,0,floor,d/2-.47,Math.min(1.7,w-1),.60);if(w>4)shelf(c,interior,-w/2+.95,floor,d/2-.47,1.35,.42,1.8);if(c.collect)c.vehicles.push({id:'PARKING_LEFT',localPosition:[-w*.23,floor,-.35],maxWidth:w*.45,maxLength:d-1.5},{id:'PARKING_RIGHT',localPosition:[w*.23,floor,-.35],maxWidth:w*.45,maxLength:d-1.5});}else{const benchW=Math.min(1.65,(w-.65)/2),shelfW=Math.min(1.35,(w-.65)/2),benchX=-w/2+.25+benchW/2,shelfX=w/2-.25-shelfW/2;bench(c,interior,benchX,floor,d/2-.48,benchW,.62);shelf(c,interior,shelfX,floor,d/2-.45,shelfW,.42,1.72);c.box(interior,'Tool pegboard',Math.min(1.4,benchW),.74,.06,benchX,floor+1.36,d/2-.15,'wood');for(let i=0;i<6&&c.lod<2;i++)c.box(interior,'Tool silhouette',.045,.20+(i%3)*.06,.04,benchX-benchW*.32+i*benchW*.128,floor+1.38,d/2-.20,'steel');}}
 if(id==='UTIL_U02'&&c.collect&&!c.vehicles.length)c.vehicles.push({id:'PARKING_LEFT',localPosition:[-w*.23,floor,-.15],maxWidth:w*.45,maxLength:d-.55},{id:'PARKING_RIGHT',localPosition:[w*.23,floor,-.15],maxWidth:w*.45,maxLength:d-.55});
 const att=c.section('UtilityAttachments',[.35,.15,0]);if(id==='UTIL_U06'){c.box(att,'Exterior junction',.29,.35,.13,w/2+.065,1.36,d*.20,'green');c.beam(att,'Conduit',[w/2+.09,.2,d*.2],[w/2+.09,1.18,d*.2],.033,.033,'steel',true);if(c.collect)c.utility.push({id:'WORKSHOP_POWER',localPosition:[w/2+.15,1.36,d*.2],type:'fictional-power'});}
 const clutter=c.section('ExteriorClutter',[0,0,0]);weeds(c,clutter,w,d,27);if(id==='UTIL_U06'&&c.o.clutterDensity>.25)pallet(c,clutter,w/2+.18,.02,d*.22,PI/2,true);if(c.collect){c.anchors.FRONT_SNAP={id:'FRONT_SNAP',type:'snap',localPosition:[0,0,-d/2]};c.anchors.REAR_SNAP={id:'REAR_SNAP',type:'snap',localPosition:[0,0,d/2]};}
}
function chainLeaf(c,g,w,h,mid){const x0=mid-w/2+.038,x1=mid+w/2-.038,y0=.065,y1=h-.035;for(const x of [x0,x1])c.beam(g,'Tubular stile',[x,y0,0],[x,y1,0],.038,.038,'steel',true);for(const y of [y0,y1,(y0+y1)/2])c.beam(g,'Gate rail',[x0,y,0],[x1,y,0],.035,.035,'steel',true);let ww=x1-x0,hh=y1-y0;
 if(c.lod===0){const step=.095;for(let sign of [-1,1])for(let k=-Math.ceil(hh/step);k<=Math.ceil((ww+hh)/step);k++){let a=k*step;let lo=Math.max(0,sign===1?-a:a-ww),hi=Math.min(hh,sign===1?ww-a:a);if(hi-lo<.001)continue;let xA=x0+a+sign*lo,xB=x0+a+sign*hi;c.beam(g,'Diamond wire',[xA,y0+lo,.004*sign],[xB,y0+hi,.004*sign],.007,.007,'steel',true);}}else{let m=c.plane(g,'Diamond wire alpha',ww,hh,mid,(y0+y1)/2,0,'mesh');m.castShadow=false;}}
function fencePost(c,p,x,y,z,h=1.8,wood=false){if(wood){c.box(p,'Privacy post',.105,h,.105,x,y+h/2,z,'wood',true);c.box(p,'Post cap',.12,.04,.12,x,y+h+.02,z,'wood');}else{c.cyl(p,'Galvanized post',.043,h,x,y+h/2,z,'steel');c.cyl(p,'Post cap',.052,.038,x,y+h+.019,z,'steel');c.collider(p,'gate post',[.086,h,.086],[x,y+h/2,z]);c.cyl(p,'Concrete footing',.12,.055,x,y+.0275,z,'concrete');}}
function gate(c){const w=c.o.width,h=c.o.height;const g=c.section('GateAssembly',[0,.25,0]);fencePost(c,g,-w/2+.045,0,0,h);fencePost(c,g,w/2-.045,0,0,h);let left=-w/2+.09,right=w/2-.09,lw=(right-left)/2-.012,hh=h-.105;c.anchor('POST_LEFT',g,[-w/2+.045,0,0],'snap');c.anchor('POST_RIGHT',g,[w/2-.045,0,0],'snap');for(let i=0;i<2;i++){let s=i===0?1:-1;hingedDoor(c,g,i===0?'LEFT_LEAF':'RIGHT_LEAF',{x:i===0?left:right,y:.08,w:lw,h:hh,sign:s,style:'mesh',depth:.04,kind:'gate',missing:i===1&&c.o.damageState==='damaged'&&c.o.condition==='D4'});}c.connection('GATE_PASSAGE',g,[0,0,0],[0,0,-1],right-left,h,'double');if(c.lod<2){const ctl=g.getObjectByName('RIGHT_LEAF')?.getObjectByName('Moving leaf');if(ctl)c.box(ctl,'Authorized access sign',.41,.20,.016,-lw*.55,hh*.70,-.033,c.f.materials.sign('AUTHORIZED|ACCESS ONLY','white'));}let cl=c.section('ExteriorClutter');weeds(c,cl,w,.3,12);}
function privacyPanel(c,p,len,h,mat='timber',horizontal=false,coll=true){const g=c.group('Privacy panel',p);if(c.lod===2){c.box(g,'Distant privacy screen',len-.025,h,.055,0,h/2,0,mat);if(coll)c.collider(g,'privacy barrier',[len,h,.10],[0,h/2,0]);return g;}if(horizontal){const n=Math.ceil(h/.18);for(let j=0;j<n;j++){if(c.o.damageState==='damaged'&&c.o.condition==='D4'&&j===Math.floor(n*.55))continue;c.box(g,'Timber slat',len-.04,h/n-.024,.055,0,(j+.5)*h/n,0,mat);}for(const x of [-len/2+.055,len/2-.055])c.box(g,'Slat support',.09,h,.09,x,h/2,.055,'wood');}else{let n=Math.ceil(len/.15);for(let i=0;i<n;i++){const hh=h-(c.o.condition==='D4'&&c.o.damageState==='damaged'&&i%11===5?.32:0);c.box(g,'Privacy picket',len/n-.007,hh,.049,-len/2+(i+.5)*len/n,hh/2,0,mat);}for(const y of [.32,h-.30])c.box(g,'Fence rail',len,.10,.07,0,y,.048,'wood');}if(coll)c.collider(g,'privacy barrier',[len,h,.10],[0,h/2,0]);return g;}
function bollard(c,p,x,y,z,h=.85){c.cyl(p,'Steel bollard',.063,h,x,y+h/2,z,'yellow');c.cyl(p,'Bollard cap',.065,.028,x,y+h+.014,z,'yellow');c.cyl(p,'Scuffed base',.073,.10,x,y+.05,z,'rust');c.collider(p,'bollard',[.14,h,.14],[x,y+h/2,z]);}
function meter(c,p,x,y,z){c.box(p,'Meter housing',.28,.40,.13,x,y,z,'green');c.cyl(p,'Meter glass rim',.106,.035,x,y+.047,z-.075,'steel',[PI/2,0,0]);c.cyl(p,'Meter glass face',.085,.018,x,y+.047,z-.098,'glass',[PI/2,0,0]);c.box(p,'Fictional readout',.092,.03,.008,x,y+.043,z-.112,'dark');c.beam(p,'Decorative conduit',[x,y-.20,z],[x,.12,z],.035,.035,'steel',true);}
function utilityEnclosure(c){let {width:w,depth:d,height:h}=c.o;if(w<.9||d<.6)throw Error('Enclosure too small');const floor=c.o.floor;foundation(c,w,d,floor,'gravel');let g=c.section('EnclosureWalls',[0,.35,0]);let back=c.group('Rear screen',g,0,floor,d/2-.05);privacyPanel(c,back,w-.06,h-floor,'timber',true);for(const s of [-1,1]){let p=c.group('Side screen',g,s*(w/2-.05),floor,0,s*PI/2);privacyPanel(c,p,d-.10,h-floor,'timber',true);for(const z of [-d/2+.05,d/2-.05])fencePost(c,g,s*(w/2-.06),floor,z,h-floor,true);}const entrance=c.section('AccessPanel',[0,.1,-.25]);hingedDoor(c,entrance,'SERVICE_PANEL',{x:-w/2+.11,y:floor+.045,z:-d/2+.045,w:w-.22,h:h-floor-.09,style:'slats',kind:'gate'});c.connection('SERVICE_PANEL',entrance,[0,floor,-d/2],[0,0,-d/2-.85],w-.22,h-floor,'service');const eq=c.section('Equipment',[0,.25,.20]);meter(c,eq,-w*.21,.91,d*.27);c.box(eq,'Fictional junction box',.30,.32,.16,w*.20,.71,d*.24,'steel');c.box(eq,'Cable cover',.05,.65,.06,w*.20,.39,d*.24,'steel');c.collider(eq,'mounted meter equipment',[w*.78,.60,.24],[0,.78,d*.20]);if(c.collect)c.utility.push({id:'METER_CONNECTION',type:'fictional-power',localPosition:[0,.86,d*.20]});let cl=c.section('ExteriorClutter');if(c.o.bollards!==false){bollard(c,cl,-w/2-.13,0,-d/2-.17,.75);bollard(c,cl,w/2+.13,0,-d/2-.17,.75);}weeds(c,cl,w,d,14);}
function cabinet(c){let {width:w,depth:d,height:h}=c.o;if(w<.55||d<.42||h<.75)throw Error('Cabinet too small');let floor=c.o.floor,bottom=floor+.055,H=h-bottom,t=.038;let base=foundation(c,w+.12,d+.12,floor,'concrete');c.box(base,'Cabinet mounting frame',w,.055,d,0,floor+.0275,0,'steel');const shell=c.section('CabinetHousing',[0,.40,0]);c.box(shell,'Rear sheet metal',w,H,t,0,bottom+H/2,d/2-t/2,'green',true);for(const s of [-1,1])c.box(shell,'Folded side panel',t,H,d-t,s*(w/2-t/2),bottom+H/2,-t/2,'green',true);c.box(shell,'Folded top',w+.022,t,d+.022,0,h-t/2,0,'green',true);c.box(shell,'Cabinet floor',w,t,d,0,bottom+t/2,0,'green',true);const dgroup=c.section('ServiceDoor',[0,.1,-.35]);const {leaf}=hingedDoor(c,dgroup,'SERVICE_PANEL',{x:-w/2+.025,y:bottom+.023,z:-d/2-.015,w:w-.05,h:H-.055,mat:'green',depth:.038});if(c.lod<2){let xx=(w-.05)*.51;c.box(leaf,'Electrical warning',.17,.15,.013,xx,H*.71,-.032,c.f.materials.sign('CAUTION|EQUIPMENT'));for(let j=0;j<6;j++){c.box(leaf,'Recessed vent',Math.min(.25,w-.22),.019,.009,xx,.19+j*.032,-.03,'dark');c.box(leaf,'Vent lip',Math.min(.25,w-.22),.013,.019,xx,.195+j*.032,-.039,'green');}}
 const e=c.section('FictionalEquipment',[0,.16,.25]);c.box(e,'Equipment mount',w-.15,H-.20,.05,0,bottom+H/2,d*.24,'steel');c.box(e,'Sealed control module',w*.65,.32,.12,0,bottom+H*.69,d*.13,'dark');for(let i=0;i<3;i++){const indicator=c.box(e,'Abstract status indicator',.055,.045,.014,(i-1)*.09,bottom+H*.73,d*.13-.073,c.o.powerEnabled?'amber':'white');indicator.userData.lamp=true;indicator.userData.noBatch=true;c.box(e,'Sealed module',w*.57,.16,.10,0,bottom+.18+i*.17,d*.13,'green');}let a=c.section('UtilityAttachments',[.35,0,0]);if(c.o.pipes!==false){for(const s of [-1,1]){let x=s*(w/2+.13);c.beam(a,'Decorative riser',[x,.08,d*.2],[x,h*.52,d*.2],.055,.055,'rust',true);c.beam(a,'Pipe coupling',[x,h*.52,d*.2],[s*(w/2-.02),h*.52,d*.2],.063,.063,'steel',true);c.cyl(a,'Pipe support',.055,.10,x,.28,d*.2,'steel');}}for(const x of [-w/2+.055,w/2-.055])for(const z of [-d/2+.04,d/2-.04])c.cyl(a,'Mounting bolt',.02,.022,x,floor+.064,z,'steel');if(c.collect)c.utility.push({id:'CABINET_CONNECTION',type:'fictional-utility',localPosition:[w/2,h*.50,0]});c.connection('SERVICE_PANEL',dgroup,[0,0,-d/2],[0,0,-d/2-.9],w-.05,H,'service');let cl=c.section('ExteriorClutter');weeds(c,cl,w,d,12);}
function pallet(c,p,x,y,z,yaw=0,lean=false){let g=c.group('Wooden pallet',p,x,y,z,yaw);if(lean){g.rotation.x=-PI*.40;g.position.y=.45;}const w=.74,d=.82;for(let i=0;i<6;i++)c.box(g,'Pallet decking',w,.034,.095,0,.115,-d/2+.05+i*(d-.1)/5,'wood');for(let i=0;i<3;i++)c.box(g,'Stringer',.075,.09,d,(i-1)*.29,.049,0,'wood');c.collider(g,'pallet',[w,.145,d],[0,.073,0]);return g;}
function cardboard(c,p,x,y,z,w=.36,h=.27,d=.29,yaw=0){let g=c.group('Discarded cardboard carton',p,x,y,z,yaw);c.box(g,'Cardboard carton',w,h,d,0,h/2,0,'cardboard',true);c.box(g,'Packing tape',.045,.002,d,0,h+.001,0,'trim');return g;}
function garbageBag(c,p,x,y,z,r=.20){let g=c.group('Tied garbage bag',p,x,y,z);let m=c.mesh(g,'Bag body',c.f.geometry.sphere(r,12,8),'black',[0,r*.80,0]);m.scale.set(1,.9,.9);c.cyl(g,'Bag knot',r*.15,.06,0,r*1.67,0,'black');}
function wasteContainer(c,p,x,y,z,w=1.55,d=.84,h=1.17){const g=c.group('DUMPSTER_01',p,x,y,z),bottom=.115,body=h-.16,th=.052;let ext=null;if(c.o.reuseExistingAssets&&c.o.staticDumpster&&c.f.propProvider){if(!c.asset._sourceProps.has('DUMPSTER_01')){const supplied=c.f.propProvider({kind:'dumpster',id:c.asset.name+':DUMPSTER_01',lod:c.lod,dimensions:[w,h,d],seed:c.o.seed,THREE:c.T});c.asset._sourceProps.set('DUMPSTER_01',supplied?.object?.isObject3D?supplied:null);if(supplied?.object?.isObject3D&&typeof supplied.release==='function')c.extras.push(supplied.release);}ext=c.asset._sourceProps.get('DUMPSTER_01');}if(ext?.object?.isObject3D){let v=ext.object.clone(true);v.userData.external=true;g.add(v);c.collider(g,'dumpster',[w,h,d],[0,h/2,0]);}else{c.box(g,'Dumpster bottom',w-.08,th,d-.04,0,bottom,0,'dumpster');for(const s of [-1,1]){c.box(g,'Welded end wall',th,body,d,s*(w/2-th/2),bottom+body/2,0,'dumpster');c.box(g,'Welded long wall',w-2*th,body,th,0,bottom+body/2,s*(d/2-th/2),'dumpster');c.box(g,'Upper lip',w+.055,.055,.065,0,bottom+body,s*(d/2),'rust');c.box(g,'End rim',.065,.055,d,s*w/2,bottom+body,0,'steel');c.box(g,'Bottom skid',.12,.085,d-.1,s*(w/2-.22),.04,0,'steel');c.box(g,'Lifting pocket',.12,.11,d*.50,s*(w/2+.034),bottom+body*.48,0,'steel');}for(let j=0;j<3;j++)c.box(g,'Front reinforcement',.035,body*.66,.045,(j-1)*w*.29,bottom+body*.49,-d/2-.018,'dumpster');c.box(g,'Waste label',.27,.13,.012,w*.27,bottom+body*.65,-d/2-.026,c.f.materials.sign('WASTE|KEEP CLOSED','white'));let pivot=c.group('Lid hinge',g,0,bottom+body+.035,d/2+.01),lid=c.group('Ribbed lids',pivot);for(const s of [-1,1]){c.box(lid,'Molded lid',w/2-.018,.055,d+.06,s*w/4,0,-d/2,'plastic');for(let j=0;j<6&&c.lod<2;j++)c.box(lid,'Lid reinforcement rib',.025,.026,d-.07,s*w/4-w/4+.065+j*(w/2-.13)/5,.036,-d/2,'rubber');}c.cyl(g,'Lid hinge axle',.024,w+.03,0,bottom+body+.035,d/2+.01,'steel',[0,0,PI/2]);c.register('DUMPSTER_01',g,[0,0,-d/2-.60],t=>{const a=t*PI*.57;return [{center:[0,bottom+body+.035+Math.sin(a)*d/2,d/2+.01-Math.cos(a)*d/2],size:[w+.02,.081,d+.06],rot:[a,0,0]}];},t=>t,s=>{pivot.rotation.x=s.progress*PI*.57;lid.visible=!s.destroyed;},{kind:'container',speed:.75});c.collider(g,'dumpster body',[w,bottom+body,d],[0,(bottom+body)/2,0]);if(c.o.fillLevel!=='empty'){for(let j=0;j<3;j++)garbageBag(c,g,(j-1)*w*.22,bottom+.11,(j%2-.5)*d*.28,.17);}}
 c.lootAnchor('DUMPSTER_LOOT',g,[0,h*.70,0],[0,0,-d/2-.60],'salvage');return g;}
function wheelie(c,p,x,y,z,w=.49,d=.56,h=.98){const g=c.group('RECYCLING_BIN',p,x,y,z);c.box(g,'Bin body',w-.035,h-.16,d-.04,0,(h-.16)/2+.07,0,'blue');c.box(g,'Molded top lip',w+.026,.07,d+.025,0,h-.07,0,'blue');c.box(g,'Hinged blue lid',w+.02,.045,d+.04,0,h-.025,0,'blue');for(const s of [-1,1])c.cyl(g,'Wheel',.082,.055,s*(w/2-.012),.09,d*.30,'rubber',[0,0,PI/2]);c.beam(g,'Handle',[-w*.37,h-.13,d*.52],[w*.37,h-.13,d*.52],.035,.035,'blue',true);c.box(g,'Recycling label',.19,.15,.009,0,h*.64,-d/2-.003,c.f.materials.sign('RECYCLE','white'));c.collider(g,'recycling bin',[w,h,d],[0,h/2,0]);c.lootAnchor('RECYCLING_LOOT',g,[0,h*.8,0],[0,0,-d/2-.55],'recyclables');}
function trash(c){const {width:w,depth:d,height:h}=c.o,floor=c.o.floor;const slab=foundation(c,w,d,floor,'concrete',Math.min(w-.25,2.6));floorStains(c,slab,w,d,floor,'trash');const fence=c.section('PrivacyFence',[0,.4,0]);let back=c.group('Back fence',fence,0,floor,d/2-.055);privacyPanel(c,back,w-.08,h-floor);for(const s of [-1,1]){let p=c.group('Side fence',fence,s*(w/2-.055),floor,d*.13,s*PI/2);privacyPanel(c,p,d*.70,h-floor);for(const z of [-d*.22,d/2-.06])fencePost(c,fence,s*(w/2-.06),floor,z,h-floor,true);}c.box(back,'Waste area sign',.48,.28,.016,-w*.22,h*.70,-.047,c.f.materials.sign('WASTE|COLLECTION ONLY','white'));const waste=c.section('WasteContainers',[0,.4,0]);let dw=Math.min(1.55,w*.55),dd=.84;wasteContainer(c,waste,-w/2+.20+dw/2,floor,d/2-.23-dd/2,dw,dd,1.17);wheelie(c,waste,w/2-.43,floor,d/2-.60);const cl=c.section('ExteriorClutter');bollard(c,cl,-w/2+.13,floor,-d/2+.22,.76);bollard(c,cl,w/2-.13,floor,-d/2+.22,.76);if(c.o.clutterDensity>.2){garbageBag(c,cl,-w/2+.35,floor,.12,.17);cardboard(c,cl,-w/2+.29,floor,-.25,.31,.24,.27,.16);if(w>=3.5)pallet(c,cl,w/2-.27,floor,.05,PI/2,true);}weeds(c,cl,w,d,20);c.anchor('WASTE_APPROACH',waste,[0,0,-d/2-.7],'service');}
function build(c,id){switch(id){case 'UTIL_U01':case 'UTIL_U02':case 'UTIL_U06':building(c,id);break;case 'UTIL_U03':gate(c);break;case 'UTIL_U04':utilityEnclosure(c);break;case 'UTIL_U05':cabinet(c);break;case 'UTIL_U07':trash(c);break;default:throw Error(id);}return c.finish();}
function assertRigidTransform(T, object) {
  object.updateWorldMatrix(true, false);
  const m=object.matrixWorld,e=m.elements;
  if(!e.every(Number.isFinite))throw new TypeError('Asset transform must be finite');
  const x=new T.Vector3(e[0],e[1],e[2]),y=new T.Vector3(e[4],e[5],e[6]),z=new T.Vector3(e[8],e[9],e[10]);
  if([x.length(),y.length(),z.length()].some(v=>Math.abs(v-1)>1e-5)||Math.abs(x.dot(y))+Math.abs(x.dot(z))+Math.abs(y.dot(z))>1e-5||m.determinant()<0)
    throw new RangeError('Scale and shear are unsupported; configure dimensions in metres instead');
  return m;
}
function transformBox(T, box, world, rotation) {
  return {...box,center:new T.Vector3(...box.center).applyMatrix4(world).toArray(),quaternion:(rotation??new T.Quaternion().setFromRotationMatrix(world)).clone().multiply(new T.Quaternion(...box.quaternion)).normalize().toArray()};
}
function boundsObject(box) {return {min:box.min.toArray(),max:box.max.toArray()};}
function boxFromDescriptor(T, b) {return new T.Box3(new T.Vector3(...b.min),new T.Vector3(...b.max));}
function expandByShape(T, bounds, b) {
  const q=new T.Quaternion(...b.quaternion),p=new T.Vector3(...b.center);
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1])bounds.expandByPoint(new T.Vector3(x*b.halfSize[0],y*b.halfSize[1],z*b.halfSize[2]).applyQuaternion(q).add(p));
}
function serialState(s) {
  return {id:s.id,kind:s.kind,progress:s.progress,target:s.target,locked:s.locked,jammed:s.jammed,destroyed:s.destroyed,requiresPower:s.requiresPower,speed:s.speed,operationMode:s.operationMode??'manual',clearance:s.clearance};
}
function finiteArray(v,length,label) {if(!Array.isArray(v)||v.length!==length||!v.every(Number.isFinite))throw new TypeError(label+' must contain '+length+' finite numbers');}
function deepJSON(value) {return JSON.parse(JSON.stringify(value));}
/** Exact segment-vs-box distance for an upright player capsule, in the box's space. */
function pointInBox(T,center,b,radius=.18,height=1.65) {
  const inv=new T.Quaternion(...b.quaternion).invert(),p=new T.Vector3(...center),half=Math.max(0,height/2-radius);
  const a=p.clone().add(new T.Vector3(0,-half,0)).sub(new T.Vector3(...b.center)).applyQuaternion(inv);
  const z=p.clone().add(new T.Vector3(0,half,0)).sub(new T.Vector3(...b.center)).applyQuaternion(inv),d=z.sub(a),cuts=[0,1];
  for(let k=0;k<3;k++)if(Math.abs(d.getComponent(k))>1e-12)for(const face of [-b.halfSize[k],b.halfSize[k]]){
    const t=(face-a.getComponent(k))/d.getComponent(k);if(t>0&&t<1)cuts.push(t);
  }
  cuts.sort((u,v)=>u-v);
  const distance=t=>{let n=0;for(let k=0;k<3;k++){const v=Math.max(0,Math.abs(a.getComponent(k)+d.getComponent(k)*t)-b.halfSize[k]);n+=v*v;}return n;};
  const rr=radius*radius-1e-10;
  for(let j=1;j<cuts.length;j++){
    const lo=cuts[j-1],hi=cuts[j],mid=(lo+hi)/2;let aa=0,bb=0;
    for(let k=0;k<3;k++){
      const q=a.getComponent(k)+d.getComponent(k)*mid,e=b.halfSize[k];if(Math.abs(q)<=e)continue;
      const start=a.getComponent(k)-(q>0?e:-e),step=d.getComponent(k);aa+=step*step;bb+=start*step;
    }
    const t=aa>0?clamp(-bb/aa,lo,hi):lo;
    if(distance(t)<rr||distance(lo)<rr||distance(hi)<rr)return true;
  }
  return false;
}
class UtilityStructuresFactory {
  constructor({THREE,seed=48291,quality='high',propProvider=null,batch=true}={}) {
    if(!THREE?.Group)throw new TypeError('Pass the existing Three.js namespace as THREE');
    if(!Number.isSafeInteger(seed))throw new TypeError('seed must be a safe integer');
    if(!['high','balanced','mobile'].includes(quality))throw new RangeError('Unknown texture quality');
    if(propProvider!==null&&typeof propProvider!=='function')throw new TypeError('propProvider must be a function');
    this.T=THREE;this.seed=seed;this.quality=quality;this.propProvider=propProvider;this.batch=batch;
    this.materials=new MaterialLibrary(THREE,{quality,seed});this.geometry=new GeometryCache(THREE);
    this.assets=new Set();this.active=new Set();this.nextId=1;this.closed=false;
  }
  create(id,options={}) {
    if(this.closed)throw new Error('Factory disposed');
    const f=this,T=this.T,o=resolveOptions(id,{seed:this.seed,...options}),asset=new T.Group(),initial=Number.isInteger(o.lod)?o.lod:0;
    let instanceId=o.instanceId;
    if(instanceId===undefined)do{instanceId=`${id}_${this.nextId++}`;}while([...this.assets].some(a=>a.name===instanceId));
    if([...this.assets].some(a=>a.name===instanceId))throw new Error('Duplicate asset instanceId: '+instanceId);
    asset.name=instanceId;asset.userData.assetId=id;asset._states=new Map();asset._levels=new Map();asset._sourceProps=new Map();asset._options=o;
    asset._display={roof:true,interior:true,exploded:false,explodeProgress:0,cutaway:'none'};asset._auto=o.lod==='auto'||o.lod==null;asset._lastLOD=initial;asset._disposed=false;
    // The canonical gameplay context is always LOD1. Choosing a visual LOD never changes the authored colliders or portals.
    const ctx=new Context(this,asset,o,1,true);
    try {
      build(ctx,id);asset._primary=ctx;asset._levels.set(1,ctx);asset.add(ctx.root);
      if(initial!==1){const visual=new Context(this,asset,o,initial,false);try{build(visual,id);}catch(error){visual.dispose();throw error;}asset._levels.set(initial,visual);asset.add(visual.root);}
    } catch(error){ctx.dispose();for(const c of asset._levels.values())if(c!==ctx)c.dispose();throw error;}
    for(const [lod,c] of asset._levels)c.root.visible=lod===initial;
    const metadata={schemaVersion:2,assetId:id,blueprintId:id.slice(5),instanceId:asset.name,category:o.enterable?'utility-building':'utility-infrastructure',dimensions:{width:o.width,depth:o.depth,height:o.height},pivot:[0,0,0],foundationElevation:o.floor,structuralFootprint:{width:o.width,depth:o.depth},anchors:ctx.anchors,connectors:ctx.connections,lootContainers:ctx.loot.map(x=>({...x,assetInstanceId:asset.name,items:[]})),craftingAnchors:ctx.crafting.map(x=>({...x,assetInstanceId:asset.name})),vehicleAnchors:ctx.vehicles,utilityConnectionPoints:ctx.utility,walkableSurfaces:ctx.navigation,navigationNodes:ctx.connections.flatMap(x=>[{id:'exterior:'+x.id,localPosition:x.approach},{id:'interior:'+x.id,localPosition:x.interiorApproach}]),navigationEdges:[],collisionShapes:[],collisionRevision:0,interactionPoints:Object.values(ctx.anchors),doors:[],windows:Object.values(ctx.anchors).filter(a=>a.type==='window'||a.type==='climb-window'),deterioration:o.deterioration,condition:o.condition,damageState:o.damageState,powered:o.powerEnabled,currentLOD:initial,seed:o.seed,coordinateSpace:'asset-local, metres, +Y up, front -Z',placementBounds:null,visualBounds:null};
    asset.userData.utility=metadata;
    let cachedMatrix=null,cachedRevision=-1,cachedShapes=[];
    const live=()=>{if(asset._disposed)throw new Error('Asset disposed');};
    const activeMotion=()=>asset._display.explodeProgress!==(asset._display.exploded?1:0)||[...asset._states.values()].some(s=>!s.destroyed&&!s.locked&&!s.jammed&&Math.abs(s.target-s.progress)>1e-6&&(!s.requiresPower||s.operationMode!=='powered'||metadata.powered));
    const sync=()=>{
      for(const controller of ctx.controllers.values())controller.state.clearance=controller.state.destroyed?controller.clear(1):controller.clear(controller.state.progress);
      metadata.doors=[...asset._states.values()].map(serialState);
      metadata.collisionShapes=[...ctx.staticColliders,...[...ctx.controllers.values()].flatMap(x=>x.collision())];metadata.collisionRevision++;
      metadata.navigationEdges=metadata.connectors.map(x=>{
        let open=true,clearance=x.width,clearHeight=x.height;
        if(x.kind==='double'){
          const states=[asset._states.get('LEFT_LEAF'),asset._states.get('RIGHT_LEAF')];
          const available=s=>s?(s.destroyed?1:1-Math.max(0,Math.cos(s.progress*PI*.5))):0;
          clearance=x.width*(available(states[0])+available(states[1]))/2;open=clearance>=.58;
        }else if(x.kind==='garage'){
          const s=asset._states.get(x.id);clearHeight=s?.destroyed?x.height:ctx.controllers.get(x.id)?.clear(s?.progress??0)??0;open=clearHeight>=1.8;
        }else if(x.kind==='door'||x.kind==='service'){
          const s=asset._states.get(x.id);clearance=s?.destroyed?x.width:ctx.controllers.get(x.id)?.clear(s?.progress??0)??0;open=clearance>=.56;
        }
        const traversable=(o.enterable||id==='UTIL_U03')&&x.kind!=='service';
        return {id:x.id,kind:x.kind,from:'exterior:'+x.id,to:'interior:'+x.id,enabled:open&&traversable,accessible:open,traversable,requiresClimb:x.kind==='window',clearWidth:clearance,clearHeight};
      });
    };
    const render=()=>{
      const lv=asset._levels.get(asset._lastLOD);if(!lv)return;
      for(const c of lv.controllers.values())c.render(c.state);
      const d=asset._display;
      for(const [name,s] of Object.entries(lv.sections)){
        s.g.position.copy(s.origin).addScaledVector(new T.Vector3(...s.offset),d.explodeProgress);
        s.g.visible=!(['RoofAssembly','GablePanels'].includes(name)&&!d.roof)&&!(['Interior','StructuralFrame'].includes(name)&&!d.interior);
      }
      for(const s of lv.explodeParts)s.g.position.copy(s.origin).addScaledVector(new T.Vector3(...s.offset),d.explodeProgress);
      if(lv.wallGroups){
        for(const g of lv.wallGroups)g.visible=true;
        if(d.cutaway==='front')lv.wallGroups[0].visible=false;
        if(d.cutaway==='camera-facing'&&d.camera){const p=asset.worldToLocal(d.camera.clone()),i=Math.abs(p.x)>Math.abs(p.z)?(p.x<0?2:3):(p.z<0?0:1);lv.wallGroups[i].visible=false;}
      }
    };
    const worldColliders=()=>{
      live();const m=assertRigidTransform(T,asset),elements=m.elements;
      if(cachedRevision!==metadata.collisionRevision||!cachedMatrix||elements.some((v,i)=>v!==cachedMatrix[i])){
        const q=new T.Quaternion().setFromRotationMatrix(m).normalize();cachedShapes=metadata.collisionShapes.map(b=>transformBox(T,b,m,q));cachedMatrix=elements.slice();cachedRevision=metadata.collisionRevision;
      }
      return cachedShapes;
    };
    asset._sync=sync;asset._render=render;asset.getMetadata=()=>{live();return metadata;};asset.getWorldCollisionShapes=worldColliders;
    asset.getWorldMetadata=()=>{
      live();const m=assertRigidTransform(T,asset),pt=x=>new T.Vector3(...x).applyMatrix4(m).toArray();
      const anchor=a=>({...a,worldPosition:pt(a.localPosition),...(a.track?{worldTrack:a.track.map(pt)}:{})});
      const worldBounds=b=>b?boundsObject(boxFromDescriptor(T,b).applyMatrix4(m)):null;
      return {...metadata,coordinateSpace:'world',anchors:Object.fromEntries(Object.entries(metadata.anchors).map(([k,a])=>[k,anchor(a)])),collisionShapes:worldColliders(),connectors:metadata.connectors.map(x=>({...x,worldPosition:pt(x.localPosition),worldApproach:pt(x.approach),worldInteriorApproach:pt(x.interiorApproach)})),navigationNodes:metadata.navigationNodes.map(anchor),interactionPoints:metadata.interactionPoints.map(anchor),windows:metadata.windows.map(anchor),walkableSurfaces:metadata.walkableSurfaces.map(x=>({...x,height:pt([0,x.height,0])[1],polygon:x.polygon.map(pt)})),lootContainers:metadata.lootContainers.map(x=>({...anchor(x),worldInteractionPosition:pt(x.interactionPosition)})),craftingAnchors:metadata.craftingAnchors.map(x=>({...anchor(x),worldApproach:pt(x.approach)})),vehicleAnchors:metadata.vehicleAnchors.map(anchor),utilityConnectionPoints:metadata.utilityConnectionPoints.map(anchor),placementBounds:worldBounds(metadata.placementBounds),visualBounds:worldBounds(metadata.visualBounds)};
    };
    const setState=(controllerId,command,{manual=true}={})=>{
      live();const s=asset._states.get(controllerId);if(!s)return false;
      if(typeof manual!=='boolean')throw new TypeError('manual must be boolean');
      if(command==='locked')s.locked=true;
      else if(command==='unlocked')s.locked=false;
      else if(command==='jammed')s.jammed=true;
      else if(command==='repaired')s.jammed=false;
      else if(command==='destroyed'){s.destroyed=true;s.locked=false;s.jammed=false;s.target=s.progress=1;render();}
      else {
        if(s.locked||s.jammed||s.destroyed||(s.requiresPower&&!metadata.powered&&!manual))return false;
        const value=command==='open'?1:command==='closed'?0:command==='toggle'?(s.target>=.5?0:1):command;
        if(typeof value!=='number'||!Number.isFinite(value)||value<0||value>1)return false;
        s.target=value;s.operationMode=manual?'manual':'powered';
      }
      sync();if(activeMotion())f.active.add(asset);else f.active.delete(asset);return true;
    };
    asset.setDoorState=setState;asset.setGateState=setState;asset.setContainerState=setState;
    asset.setPowerState=enabled=>{
      live();if(typeof enabled!=='boolean')throw new TypeError('Power state must be boolean');metadata.powered=enabled;
      for(const level of asset._levels.values())level.root.traverse(m=>{if(m.userData.lamp)m.material=f.materials.get(enabled?'amber':'white',o.deterioration);});
      if(activeMotion())f.active.add(asset);else f.active.delete(asset);return asset;
    };
    asset.setRoofVisible=v=>{live();asset._display.roof=!!v;render();return asset;};
    asset.setInteriorVisible=v=>{live();asset._display.interior=!!v;render();return asset;};
    asset.setCutawayMode=(mode,cameraPosition)=>{
      live();if(!['none','front','camera-facing'].includes(mode))throw new RangeError('Unknown cutaway mode');
      if(cameraPosition&&(!cameraPosition.isVector3||!cameraPosition.toArray().every(Number.isFinite)))throw new TypeError('Camera position must be a finite Vector3');
      asset._display.cutaway=mode;asset._display.camera=cameraPosition?.clone();asset._display.lastCutawaySide=undefined;render();return asset;
    };
    asset.setExplodedView=v=>{live();asset._display.exploded=!!v;if(activeMotion())f.active.add(asset);return asset;};
    asset.setLOD=level=>{
      live();if(level==='auto'){asset._auto=true;return asset;}
      if(!Number.isInteger(level)||level<0||level>2)throw new RangeError('LOD must be 0, 1, 2 or auto');
      if(!asset._levels.has(level)){
        const next=new Context(f,asset,o,level,false);try{build(next,id);}catch(error){next.dispose();throw error;}asset._levels.set(level,next);asset.add(next.root);
      }
      asset._auto=false;for(const [k,c] of asset._levels)c.root.visible=k===level;asset._lastLOD=level;metadata.currentLOD=level;
      asset.setPowerState(metadata.powered);render();return asset;
    };
    asset._applyAuto=level=>{asset.setLOD(level);asset._auto=true;};
    asset.getStatistics=()=>{live();return triangleCount(asset._levels.get(asset._lastLOD).root);};
    asset.serialize=()=>{
      live();return deepJSON({schemaVersion:2,assetId:id,instanceId:asset.name,options:{...o,instanceId:asset.name,lod:asset._auto?'auto':asset._lastLOD,powerEnabled:metadata.powered},position:asset.position.toArray(),rotation:asset.rotation.toArray().slice(0,3),rotationOrder:asset.rotation.order,powered:metadata.powered,states:[...asset._states.values()].map(serialState),lootContainers:metadata.lootContainers});
    };
    asset.restoreState=save=>{
      live();if(!save||typeof save!=='object'||save.assetId!==id)throw new TypeError('Save asset mismatch');
      if(save.schemaVersion!==undefined&&![1,2].includes(save.schemaVersion))throw new RangeError('Unsupported save schema');
      finiteArray(save.position,3,'Saved position');finiteArray(save.rotation,3,'Saved rotation');
      const order=save.rotationOrder??'XYZ';if(!['XYZ','YXZ','ZXY','ZYX','YZX','XZY'].includes(order))throw new TypeError('Invalid rotation order');
      if(typeof save.powered!=='boolean'||typeof save.instanceId!=='string'||!save.instanceId.trim()||save.instanceId.length>160)throw new TypeError('Invalid power or instance ID in save');
      if([...f.assets].some(other=>other!==asset&&other.name===save.instanceId))throw new Error('Duplicate saved instanceId');
      if(save.options){
        const restored=resolveOptions(id,save.options);
        for(const key of ['width','depth','height','wallHeight','floor','pitch','roofType','wallMaterial','roofMaterial','furnishingPreset','interiorEnabled','sideWindows','personnelDoor','damageState','condition','seed','deterioration','clutterDensity','vegetationDensity','garageDoorHeight','garageDoorWidth','pipes','bollards','fillLevel','reuseExistingAssets','staticDumpster']){
          if(restored[key]!==o[key])throw new Error('Saved construction options differ ('+key+'); create the asset using save.options first');
        }
      }
      if(!Array.isArray(save.states))throw new TypeError('Saved states must be an array');
      const seen=new Set(),updates=[];
      for(const value of save.states){
        if(!value||!asset._states.has(value.id)||seen.has(value.id))throw new TypeError('Unknown or duplicate controller state');seen.add(value.id);
        for(const key of ['progress','target'])if(!Number.isFinite(value[key])||value[key]<0||value[key]>1)throw new RangeError('Invalid saved door '+key);
        for(const key of ['locked','jammed','destroyed'])if(typeof value[key]!=='boolean')throw new TypeError('Invalid saved '+key);
        const original=asset._states.get(value.id);
        for(const key of ['kind','requiresPower','speed'])if(value[key]!==undefined&&value[key]!==original[key])throw new TypeError('Saved controller '+key+' is not editable');
        const operationMode=value.operationMode??'manual';if(!['manual','powered'].includes(operationMode))throw new TypeError('Invalid operationMode');
        updates.push({id:value.id,progress:value.destroyed?1:value.progress,target:value.destroyed?1:value.target,locked:value.destroyed?false:value.locked,jammed:value.destroyed?false:value.jammed,destroyed:value.destroyed,operationMode});
      }
      if(seen.size!==asset._states.size)throw new TypeError('Save is missing controller states');
      let loot=metadata.lootContainers.map(x=>({...x,assetInstanceId:save.instanceId}));
      if(save.lootContainers!==undefined){
        if(!Array.isArray(save.lootContainers)||save.lootContainers.length!==loot.length)throw new TypeError('Invalid saved loot containers');
        const found=new Set();for(const value of save.lootContainers){const base=loot.find(x=>x.id===value?.id);if(!base||found.has(value.id))throw new TypeError('Unknown or duplicate loot container');found.add(value.id);
          // Inventory values may be persisted; authoritative coordinates and capacities stay authored.
          if(value.items!==undefined){if(!Array.isArray(value.items)||value.items.length>base.capacity)throw new TypeError('Invalid loot items');base.items=deepJSON(value.items);}
          if(value.searched!==undefined){if(typeof value.searched!=='boolean')throw new TypeError('Invalid loot searched state');base.searched=value.searched;}
        }
      }
      // Apply only after the complete save has passed validation; failures leave the asset untouched.
      asset.name=save.instanceId;metadata.instanceId=save.instanceId;asset.position.fromArray(save.position);asset.rotation.set(...save.rotation,order);
      for(const update of updates)Object.assign(asset._states.get(update.id),update);
      metadata.lootContainers=loot;metadata.craftingAnchors=metadata.craftingAnchors.map(x=>({...x,assetInstanceId:asset.name}));
      asset.setPowerState(save.powered);render();sync();if(activeMotion())f.active.add(asset);else f.active.delete(asset);return asset;
    };
    asset.dispose=()=>{
      if(asset._disposed)return;asset._disposed=true;f.active.delete(asset);const errors=[];for(const c of asset._levels.values())try{c.dispose();}catch(error){errors.push(error);}asset._levels.clear();asset._sourceProps.clear();asset._primary=null;asset.removeFromParent();f.assets.delete(asset);cachedShapes=[];cachedMatrix=null;if(errors.length)throw new AggregateError(errors,'Asset disposal failed');
    };
    asset._advance=dt=>{
      const display=asset._display,delta=(display.exploded?1:0)-display.explodeProgress;let physicalChange=false;
      if(Math.abs(delta)>1e-6)display.explodeProgress+=Math.sign(delta)*Math.min(Math.abs(delta),dt*2.5);
      for(const s of asset._states.values()){
        if(s.destroyed||s.jammed||s.locked||(s.requiresPower&&s.operationMode==='powered'&&!metadata.powered))continue;
        const difference=s.target-s.progress;if(Math.abs(difference)>1e-6){s.progress+=Math.sign(difference)*Math.min(Math.abs(difference),dt*s.speed);physicalChange=true;}
      }
      render();if(physicalChange)sync();return activeMotion();
    };
    sync();render();
    // Authored bounds ignore cutaway/explosion. Placement adds deterministic foliage allowance,
    // interaction approaches and all moving colliders, including the waste-container lid.
    for(const controller of ctx.controllers.values())controller.render(controller.state);
    ctx.root.updateWorldMatrix(true,true);const authored=new T.Box3().setFromObject(ctx.root,true);metadata.visualBounds=boundsObject(authored);
    const envelope=authored.clone();
    if(o.vegetationDensity>0){envelope.expandByPoint(new T.Vector3(-o.width/2-.36,0,-o.depth/2-.36));envelope.expandByPoint(new T.Vector3(o.width/2+.36,.32,o.depth/2+.36));}
    if(id==='UTIL_U02'){envelope.expandByPoint(new T.Vector3(-o.width/2-.28,0,o.depth/2+.22));envelope.expandByPoint(new T.Vector3(o.width/2+.28,0,-o.depth/2-3.5));}
    if(id==='UTIL_U07')envelope.expandByPoint(new T.Vector3(0,0,-o.depth/2-1));
    for(const edge of ctx.connections)envelope.expandByPoint(new T.Vector3(...edge.approach));
    for(const item of [...ctx.loot,...ctx.crafting])envelope.expandByPoint(new T.Vector3(...(item.interactionPosition??item.approach)));
    for(const controller of ctx.controllers.values()){
      const state=controller.state,previous=state.progress,destroyed=state.destroyed;state.destroyed=false;
      for(let j=0;j<=32;j++){state.progress=j/32;for(const shape of controller.collision())expandByShape(T,envelope,shape);}
      state.progress=previous;state.destroyed=destroyed;
    }
    metadata.placementBounds=boundsObject(envelope.expandByScalar(.015));this.assets.add(asset);return asset;
  }
  createShed(o){return this.create('UTIL_U01',o);}createDetachedGarage(o){return this.create('UTIL_U02',o);}createFenceGate(o){return this.create('UTIL_U03',o);}createUtilityEnclosure(o){return this.create('UTIL_U04',o);}createEquipmentCabinet(o){return this.create('UTIL_U05',o);}createWorkshop(o){return this.create('UTIL_U06',o);}createTrashCorner(o){return this.create('UTIL_U07',o);}
  createFencePanel({width=3,height=1.8,style='chain',includeStart=true,includeEnd=true,lod=1,seed=this.seed}={}){
    if(this.closed)throw new Error('Factory disposed');
    if(!['chain','wood'].includes(style)||typeof includeStart!=='boolean'||typeof includeEnd!=='boolean')throw new TypeError('Invalid fence options');
    if(!Number.isInteger(lod)||lod<0||lod>2)throw new RangeError('Fence LOD must be 0, 1 or 2');
    const options=resolveOptions('UTIL_U03',{seed,width,height,lod}),T=this.T,a=new T.Group();do{a.name='FencePanel_'+this.nextId++;}while([...this.assets].some(other=>other.name===a.name));a.userData.assetId='UTIL_FENCE_PANEL';a._states=new Map();a._options=options;a._disposed=false;
    const c=new Context(this,a,options,lod,true),g=c.section('FencePanel');
    if(style==='wood')privacyPanel(c,g,width,height);else{chainLeaf(c,g,width,height,0);c.collider(g,'chain fence',[width,height,.06],[0,height/2,0],[0,0,0],{blocksSight:false});}
    if(includeStart)fencePost(c,g,-width/2,0,0,height,style==='wood');if(includeEnd)fencePost(c,g,width/2,0,0,height,style==='wood');
    c.finish();a.add(c.root);const b=new T.Box3().setFromObject(c.root,true),metadata={schemaVersion:2,assetId:'UTIL_FENCE_PANEL',instanceId:a.name,collisionShapes:c.staticColliders,collisionRevision:1,connectors:[],walkableSurfaces:[],anchors:{},interactionPoints:[],lootContainers:[],craftingAnchors:[],vehicleAnchors:[],utilityConnectionPoints:[],navigationNodes:[],navigationEdges:[],doors:[],windows:[],dimensions:{width,depth:.12,height},currentLOD:lod,condition:options.condition,seed,visualBounds:boundsObject(b),placementBounds:boundsObject(b),coordinateSpace:'asset-local, metres, +Y up, front -Z'};
    const live=()=>{if(a._disposed)throw new Error('Asset disposed');};a.userData.utility=metadata;a.getMetadata=()=>{live();return metadata;};
    a.getWorldCollisionShapes=()=>{live();const m=assertRigidTransform(T,a);return c.staticColliders.map(x=>transformBox(T,x,m));};
    a.getWorldMetadata=()=>{live();const m=assertRigidTransform(T,a);return {...metadata,coordinateSpace:'world',collisionShapes:a.getWorldCollisionShapes(),visualBounds:boundsObject(boxFromDescriptor(T,metadata.visualBounds).applyMatrix4(m)),placementBounds:boundsObject(boxFromDescriptor(T,metadata.placementBounds).applyMatrix4(m))};};
    a.getStatistics=()=>{live();return triangleCount(c.root);};
    a.dispose=()=>{if(a._disposed)return;a._disposed=true;c.dispose();a.removeFromParent();this.assets.delete(a);};this.assets.add(a);return a;
  }
  createFenceRun({count=3,width=3,height=1.8,style='chain',lod=1}={}){
    if(this.closed)throw new Error('Factory disposed');if(!Number.isInteger(count)||count<1||count>128)throw new RangeError('Fence count must be 1–128');
    const T=this.T,g=new T.Group();g.name='FenceRun';const panels=[];
    try{for(let i=0;i<count;i++){const p=this.createFencePanel({width,height,style,lod,includeStart:i===0,includeEnd:true});p.position.x=(i-(count-1)/2)*width;g.add(p);panels.push(p);}}catch(error){for(const p of panels)p.dispose();throw error;}
    g.getWorldCollisionShapes=()=>panels.flatMap(p=>p.getWorldCollisionShapes());
    g.getWorldMetadata=()=>({assetId:'UTIL_FENCE_RUN',coordinateSpace:'world',collisionShapes:g.getWorldCollisionShapes(),placementBounds:boundsObject(new T.Box3().setFromObject(g,true)),walkableSurfaces:[],connectors:[]});
    g.dispose=()=>{for(const p of panels)p.dispose();g.removeFromParent();};return g;
  }
  update(dt,camera){
    if(this.closed)return;if(!Number.isFinite(dt)||dt<0)throw new RangeError('deltaSeconds must be finite and nonnegative');dt=Math.min(dt,.1);
    if(dt>0)for(const a of this.active)if(!a._advance(dt))this.active.delete(a);
    if(!camera)return;const cameraPosition=camera.getWorldPosition(new this.T.Vector3());
    for(const a of this.assets){
      if(!a._levels)continue;
      if(a._auto){
        const p=a.getWorldPosition(new this.T.Vector3()),distance=Math.max(.1,p.distanceTo(cameraPosition)),previous=a._lastLOD,o=a._options,size=Math.max(o.width,o.depth,o.height);
        const fraction=camera.isOrthographicCamera?size/Math.max(.1,(camera.top-camera.bottom)/camera.zoom):size/(2*distance*Math.tan((camera.fov??45)*PI/360)/camera.zoom);
        const desired=previous===0?(distance>23&&fraction<.22?1:0):previous===1?(distance<17||fraction>.28?0:distance>56&&fraction<.065?2:1):(distance<44||fraction>.09?1:2);
        if(desired!==previous)a._applyAuto(desired);
      }
      if(a._display.cutaway==='camera-facing'){
        a._display.camera=cameraPosition.clone();const q=a.worldToLocal(cameraPosition.clone()),side=Math.abs(q.x)>Math.abs(q.z)?(q.x<0?2:3):(q.z<0?0:1);
        if(a._display.lastCutawaySide!==side){a._display.lastCutawaySide=side;a._render();}
      }
    }
  }
  validatePlacement(asset,others=[],terrainSampler=null){
    const T=this.T,b=asset.getWorldMetadata().placementBounds;if(!b)throw new Error('Missing placement envelope');
    const bb=boxFromDescriptor(T,b),overlaps=[];
    for(const other of others){if(other===asset||!other.getWorldMetadata)continue;const q=other.getWorldMetadata().placementBounds;if(q&&bb.intersectsBox(boxFromDescriptor(T,q)))overlaps.push(other.name);}
    let groundRange=null;
    if(terrainSampler){
      if(typeof terrainSampler!=='function')throw new TypeError('terrainSampler must be a function');
      const samples=[];for(const x of [b.min[0],b.max[0]])for(const z of [b.min[2],b.max[2]])samples.push(terrainSampler(x,z));
      if(samples.every(Number.isFinite))groundRange={valid:true,min:Math.min(...samples),max:Math.max(...samples),requiresGrading:Math.max(...samples)-Math.min(...samples)>.15};
      else groundRange={valid:false,reason:'invalid terrain sample',requiresGrading:true};
    }
    return {valid:!overlaps.length&&!groundRange?.requiresGrading,overlaps,groundRange,method:'conservative transformed AABB of swept placement envelope'};
  }
  placeOnTerrain(asset,sampler,{maxVariation=.15}={}){
    if(typeof sampler!=='function')throw new TypeError('Provide terrain height sampler (x,z)');if(!Number.isFinite(maxVariation)||maxVariation<0)throw new RangeError('Invalid terrain tolerance');
    const o=asset._options,T=this.T;if(!o)throw new TypeError('Asset has no configurable footprint');assertRigidTransform(T,asset);
    const corners=[[-o.width/2,-o.depth/2],[-o.width/2,o.depth/2],[o.width/2,-o.depth/2],[o.width/2,o.depth/2]].map(([x,z])=>asset.localToWorld(new T.Vector3(x,0,z)));
    if(Math.max(...corners.map(p=>p.y))-Math.min(...corners.map(p=>p.y))>1e-5)return {valid:false,reason:'foundation must remain level'};
    const heights=corners.map(p=>sampler(p.x,p.z));if(!heights.every(Number.isFinite))return {valid:false,reason:'invalid terrain sample'};
    const min=Math.min(...heights),max=Math.max(...heights);if(max-min>maxVariation)return {valid:false,reason:'grading required',min,max};
    const p=asset.getWorldPosition(new T.Vector3());p.y=max;if(asset.parent)asset.position.copy(asset.parent.worldToLocal(p));else asset.position.copy(p);
    return {valid:true,min,max,foundationTransitionRequired:max-min>.015};
  }
  dispose(){if(this.closed)return;this.closed=true;const errors=[];for(const a of [...this.assets])try{a.dispose();}catch(error){errors.push(error);}this.active.clear();this.materials.dispose();this.geometry.dispose();if(errors.length)throw new AggregateError(errors,'Factory disposal failed');}
}
function blockedAt(THREE,assets,x,y,z,radius=.18,height=1.65){
  if(![x,y,z,radius,height].every(Number.isFinite)||radius<=0||height<2*radius)throw new RangeError('Invalid player capsule');
  const p=[x,y+height/2,z];for(const a of assets){if(!a.getWorldMetadata)continue;for(const b of (a.getWorldCollisionShapes?.()??a.getWorldMetadata().collisionShapes)){if(!b.blocksMovement||b.walkable)continue;if(pointInBox(THREE,p,b,radius,height))return true;}}return false;
}
function makePZDumpsterProvider(hvr){return ({kind,id,dimensions,THREE,lod=0})=>{if(kind!=='dumpster')return null;const [w,h,d]=dimensions,object=hvr?.best?.(14,'dumpster',id,[w,h,d],[0,h/2,0],{minScale:.5,lod,scalePolicy:'bounded-axis',axisTolerance:.25});return object?.isObject3D?{object}:null;};}

return {UtilityStructuresFactory, blockedAt, makePZDumpsterProvider, UTILITY_ASSETS, ASSET_REGISTRY, triangleCount};
})();

const {UtilityStructuresFactory,blockedAt,makePZDumpsterProvider,UTILITY_ASSETS,ASSET_REGISTRY,triangleCount}=M_UtilityStructuresFactory; export {UtilityStructuresFactory,blockedAt,makePZDumpsterProvider,UTILITY_ASSETS,ASSET_REGISTRY,triangleCount};

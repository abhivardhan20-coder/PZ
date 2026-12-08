
/* Host-only QA renderer. The reusable assets never instantiate renderer, physics, camera or input. */
const $=id=>document.getElementById(id);let cleanup=()=>{},primitivePool=null,actorBootCancelled=false,actorBootMounted=false, bootStage='Loading bundled dependencies';
const bootScreen=window.__hillviewBoot;let survival=null,qaStop=false,wildlife=null,actorLibrary=null,actorPreview=null,actorFocus=null,actorInspectSerial=0,actorObserve=false,actorReadoutAt=0,infectedTrailAt=0;const infectedTrail=new Map();
try {
 const startupFlags=new URLSearchParams(location.search),fastStartup=typeof globalThis.__pzReadAsset==='function'&&startupFlags.get('startup')!=='full';
 const stagedStartup=fastStartup&&startupFlags.get('stagedStartup')!=='off',bootMarks={},bootJobs=[];let bootCancelled=false,firstPlayable=null,firstInputFrame=null;
 const markBoot=name=>{bootMarks[name]=performance.now();};markBoot('hostEntry');
 addEventListener('pagehide',e=>{if(!e.persisted){bootCancelled=true;actorBootCancelled=true;globalThis.__pzStopBackdropWorker?.();}},{once:true});
 const assertBoot=()=>{if(bootCancelled||bootScreen.cancelled?.())throw Error('Startup cancelled');};
 const yieldBoot=async()=>{if(stagedStartup)await new Promise(resolve=>setTimeout(resolve,0));assertBoot();};
 window.__pzStartupControl=()=>({marks:{...bootMarks},jobs:bootJobs.map(j=>({...j})),firstInputFrame,firstPlayable,waterfall:bootScreen.waterfall?.()??null});
 let previousExit=null;try{previousExit=JSON.parse(sessionStorage.getItem('pz.lastExitTiming.v1')??'null');sessionStorage.removeItem('pz.lastExitTiming.v1');}catch{}
 // Start the storage read before renderer/module initialization so its
 // bounded deadline overlaps useful work rather than blocking generation.
 const mapCacheStartup=import('pz/apartment-maps.mjs').then(async module=>{await module.prepareMapPixelCache({enabled:fastStartup&&startupFlags.get('textureCache')!=='off',finishVersion:typeof import.meta.resolve==='function'?import.meta.resolve('pz/interior-kit.mjs'):null});return module;});mapCacheStartup.catch(()=>{});
 const actorFlags=startupFlags,actorOff=actorFlags.get('actors')==='off';
 const actorIds=typeof globalThis.__pzReadAsset==='function'?[(startupFlags.get('skin')==='hoodie'?'hoodie':'adventurer'),'infected','office']:['adventurer','hoodie','infected','office'];
 if(fastStartup&&startupFlags.get('embeddedKtx2')!=='on'&&!startupFlags.get('hvrOff')?.split(',').includes('furniture'))globalThis.__pzPrefetchAsset?.('hvr-01-mesh');
 await bootScreen.step(bootStage);markBoot('moduleResolutionStart');
 $('status').textContent='Loading Three.js r170…';
 // Pure module imports may overlap. The legacy global-registering scripts below
 // still evaluate in their original dependency order.
 const [THREE,{createSurvival},{ACTOR_DEFS,createActorLibrary,readEmbeddedActor,createWildlife,prepareActorTemplates},{createVegetationInteraction},{cameraBox,createVolumeIndex},{OrbitControls},IC]=await Promise.all([import('three'),import('pz/survival.mjs'),import('pz/actor-integration.mjs'),import('pz/vegetation-interaction.mjs'),import('pz/survival-motion-core.mjs'),import('three/addons/controls/OrbitControls.js'),import('pz/interaction-core.mjs')]);
 if(THREE.REVISION!=='170')throw Error('Expected Three.js r170; installed '+THREE.REVISION);let vegetationInteraction=null;
 await import('pz/junction-core.js');await import('pz/sidewalk-core.js');await import('pz/access-layout.js');await import('pz/parking-layout.js');await import('pz/deps/terrain-core.js');await import('pz/deps/road-core.js');await import('pz/detail-core.js');await import('pz/drainage-core.js');await import('pz/access-core.js');await import('pz/parking-core.js');await import('pz/backdrop-core.js');await import('pz/ground-material-core.js');await import('pz/edge-sync.js');
 const [T,R,J,S,D,AC,PK,BD,AP,APC]=await Promise.all([import('pz/deps/terrain-three.mjs'),import('pz/deps/road-three.mjs'),import('pz/junction-three.mjs'),import('pz/sidewalk-three.mjs'),import('pz/drainage-three.mjs'),import('pz/access-three.mjs'),import('pz/parking-three.mjs'),import('pz/backdrop-three.mjs'),import('pz/apartment-three.mjs'),import('pz/apartment-core.mjs')]);await import('pz/ground-material-core.js');await import('pz/edge-sync.js');
 const {resolutionRatio,createPropIndex,frameSummary,evaluateFrameTargets,makeSkyPixels,createFrameGovernor}=await import('pz/opt-runtime.mjs');
 const {createSpatialRender,prepareSpatialPlans,cacheStaticWorld,createPropShadowBudget,batchApartmentHardware,createScopedBVH,createVisualChunkStream,createRoomOcclusion,createGPUResidency,createMXStaticOcclusion,createMXPortalCull,createRecipeResidency,createShadowResidencyGuard,captureDrawAttribution,captureResourceInventory,createA11PortalCull,createA09PortalCull}=await import('pz/render-spatial.mjs');const {mergeGeometries:mergeHardwareGeometry}=await import('three/addons/utils/BufferGeometryUtils.js');const rc4Flags=new URLSearchParams(location.search),rc4Off=rc4Flags.get('rc4')==='off';const rc4Enabled=k=>!rc4Off&&rc4Flags.get(k)!=='off';let rc4Shadows=null;
 const {createShadowInvalidator}=await import('pz/rig-spatial.mjs');const {auditScene}=await import('pz/geometry-audit.mjs');const shadowGate=createShadowInvalidator(110);
 markBoot('moduleResolutionEnd');bootStage='Creating the WebGL2 renderer';await bootScreen.step(bootStage);markBoot('rendererStart');
 const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance',logarithmicDepthBuffer:true}); if(!renderer.capabilities.isWebGL2)throw Error('WebGL2 required. Enable graphics acceleration in Chrome/Edge.');renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.07;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;document.body.prepend(renderer.domElement);
 const perfFlags=new URLSearchParams(location.search),perfExtras=globalThis.__pzPerfExtras;const {createEngineProfiler,createGameplayAcceptance}=await import('pz/engine-profiler.mjs');const acceptance=perfFlags.get('acceptance')==='on'?createGameplayAcceptance():null;let committedRestore=null;const motionCaptures=[],motionCaptureEnabled=!!acceptance&&perfFlags.get('motionQA')==='on';let motionCaptureLast='';const engineProfile=perfFlags.get('engineProfile')==='1'?createEngineProfiler():null;if(engineProfile){const {finishResourceStats}=await import('pz/interior-kit.mjs');window.__pzEngineProfile={report:()=>({...engineProfile.report(),interiorTextures:finishResourceStats(THREE)}),reset:engineProfile.reset};}let ktxLoader=null,perfBVH=null;const embeddedGLB={available:0,loaded:[],fallbacks:[]};const compressedTextures={available:0,attempted:0,loaded:0,fallbacks:0,payloadBytes:0,ids:[]};
 if(perfExtras?.ktx2&&perfFlags.get('ktx2')!=='off'&&(perfFlags.get('ktx2')==='on'||['low','medium'].includes($('quality').value))){try{const {KTX2Loader}=await import(new URL(perfExtras.ktx2.loader,document.baseURI).href);ktxLoader=new KTX2Loader().setTranscoderPath(new URL(perfExtras.ktx2.transcoder,document.baseURI).href).setWorkerLimit(1).detectSupport(renderer);compressedTextures.available=Object.keys(perfExtras.ktx2.atlases).length;globalThis.__pzCompressedTexture=async id=>{const u=perfExtras.ktx2.atlases[id];if(!u)return null;compressedTextures.attempted++;try{const t=await ktxLoader.loadAsync(new URL(u,document.baseURI).href);if(!t.isCompressedTexture||t.format===THREE.RGBAFormat||!t.mipmaps?.length||t.mipmaps.some(m=>!m.data?.byteLength)){t.dispose();compressedTextures.fallbacks++;return null;}compressedTextures.loaded++;compressedTextures.ids.push(id);compressedTextures.payloadBytes+=t.mipmaps.reduce((n,m)=>n+m.data.byteLength,0);return t;}catch(e){compressedTextures.fallbacks++;throw e;}};}catch(e){console.warn('KTX2 unavailable',e);}}
 if(ktxLoader&&perfFlags.get('embeddedKtx2')==='on'){const variants=perfExtras.ktx2.glbVariants??{};embeddedGLB.available=Object.keys(variants).length;globalThis.__pzEmbeddedKTX2={loader:ktxLoader,has:id=>Object.hasOwn(variants,id),async read(id){const v=variants[id];if(!v)return null;const response=await fetch(new URL(v.url,document.baseURI));if(!response.ok)throw Error('Compressed GLB HTTP '+response.status);const bytes=new Uint8Array(await response.arrayBuffer());if(bytes.byteLength!==v.bytes)throw Error('Compressed GLB size mismatch');return bytes;},success:id=>embeddedGLB.loaded.push(id),failure:id=>embeddedGLB.fallbacks.push(id)};}
 if(perfExtras?.bvh&&perfFlags.get('bvh')!=='off'){try{perfBVH=await import(new URL(perfExtras.bvh,document.baseURI).href);}catch(e){console.warn('BVH unavailable',e);}}
 markBoot('rendererAndExtensionsReady');
 const terrainCacheReady=T.prepareTerrainSource({enabled:fastStartup&&startupFlags.get('terrainCache')!=='off',workerEnabled:startupFlags.get('terrainWorker')!=='off'});
 const houseModuleReady=import('pz/a11-three.mjs').then(async m=>{await m.prepareA11Cache({enabled:fastStartup&&startupFlags.get('houseCache')!=='off'});return m;});houseModuleReady.catch(()=>{});
 const roadCacheReady=R.prepareRoadSource({enabled:fastStartup&&startupFlags.get('roadCache')!=='off',workerEnabled:startupFlags.get('roadWorker')!=='off'});
 const mapCacheReady=mapCacheStartup;
 bootStage='Building the Hillview scene';await bootScreen.step(bootStage);
 const hvrStart=performance.now();const {prepareHVR,clearHVR,collectWorldPlacements,chooseAssetView,visibleBounds,batchHVRWorld,createHVRDistanceLOD,freezeHVRLocalTransforms}=await import('hvr/runtime');const rollback=new URLSearchParams(location.search).get('hvrOff')?.split(',')??[];const hvr=await prepareHVR(THREE,{releaseEmbedded:true,deferFamilies:perfFlags.get('stream')==='on'?[14]:[],enabled:Object.fromEntries(rollback.map(k=>[k,false])),onProgress:n=>{const el=document.getElementById('hvBootHint');if(el)el.textContent='Loading HVR-'+String(n).padStart(2,'0')+' source models';}});

 const hvrLoadMs=performance.now()-hvrStart;
 const batch02Options={enabled:perfFlags.get('batch02')!=='off',extended:perfFlags.get('batch02')!=='chairs',batch05:perfFlags.get('batch05')==='on'||perfFlags.get('v6')==='on',expandedProcedural:perfFlags.get('proceduralProps')==='on'};
 const batch02Early=fastStartup&&startupFlags.get('batchPrefetch')!=='off'?import('pz/a10-batch02.mjs').then(async m=>{const at=performance.now(),plan=await m.planBatch02(batch02Options);m.prefetchBatch02Pack(plan,0);return {plan,planMs:performance.now()-at};}):null;batch02Early?.catch(()=>{});
 if(fastStartup&&!actorOff&&startupFlags.get('embeddedKtx2')!=='on')for(const id of actorIds)globalThis.__pzPrefetchAsset?.('pz-actor-'+id);
 actorLibrary=createActorLibrary({read:readEmbeddedActor,onChange:()=>{if(actorBootMounted&&!actorBootCancelled)request();}});
 const earlyActors=fastStartup&&!actorOff&&startupFlags.get('actorEarly')!=='off'&&startupFlags.get('embeddedKtx2')!=='on';
 const actorPreparation=earlyActors?prepareActorTemplates(actorLibrary,actorIds,{cancelled:()=>actorBootCancelled}):null;actorPreparation?.catch(()=>{});
 const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(62,1,.16,42000),controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.14;controls.enabled=false;controls.maxDistance=410;controls.maxPolarAngle=Math.PI*.495;
 const sun=new THREE.DirectionalLight(0xffe4bf,3.2),hemi=new THREE.HemisphereLight(0xe4ecf5,0xbab3a9,.65);sun.target.position.set(50,0,-50);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-70,right:70,top:70,bottom:-70,near:1,far:220});sun.shadow.normalBias=.012;sun.shadow.bias=-.00008;sun.shadow.radius=3;sun.shadow.camera.updateProjectionMatrix();scene.add(sun,sun.target,hemi);
 const {createDistrictGeneration}=await import('pz/a35-registry.mjs'),districtGeneration=createDistrictGeneration();
 const [mapModule]=await Promise.all([mapCacheReady,terrainCacheReady,roadCacheReady]);
 const {createPrimitiveTemplatePool}=await import('pz/interior-primitive.mjs');primitivePool=createPrimitiveTemplatePool(THREE,{enabled:perfFlags.get('componentPool')==='on'});
 const generationTimings=[];const gen=async(id,fn)=>{bootScreen.job?.(id,generationTimings.length,16);await yieldBoot();const started=performance.now();try{return districtGeneration.generate(id,fn);}finally{const row={id,ms:performance.now()-started};generationTimings.push(row);bootJobs.push({...row,startMs:started,kind:'spawn-critical-coupled'});}};
 const terrain=await gen('A01',seed=>T.createAsset({THREE,submitRenderTile:typeof globalThis.__pzCoreTerrainTile==='function'&&typeof import.meta.resolve==='function'?tile=>globalThis.__pzCoreTerrainTile(tile,import.meta.resolve('pz/opt-terrain.mjs')):null},seed)),road=await gen('A03',seed=>R.createAsset({textureSize:1024,maskSize:2048},seed,{THREE,terrain})),junction=await gen('A04',seed=>J.createAsset({},seed,{THREE,terrain,road})),sidewalk=await gen('A05',seed=>S.createAsset({textureSize:1024},seed,{THREE,terrain})),drain=await gen('A06',seed=>D.createAsset({textureSize:512},seed,{THREE,terrain,road})),access=await gen('A07',seed=>AC.createAsset({quality:'medium'},seed,{THREE,terrain})),parking=await gen('A08',seed=>PK.createAsset({quality:'medium'},seed,{THREE,terrain}));const apartment=await gen('A09',seed=>AP.createAsset({hvr,compactStatic:perfFlags.get('apartmentCompact')!=='off',submitApartmentBatch:typeof globalThis.__pzApartmentBatch==='function'&&typeof import.meta.resolve==='function'?spec=>globalThis.__pzApartmentBatch(spec,import.meta.resolve('pz/apartment-render-kernel.mjs'),import.meta.resolve('three'),import.meta.resolve('pz/render-spatial.mjs')):null},seed,{THREE}));const interiorLights=Array.from({length:3},()=>{let l=new THREE.PointLight(0xffead8,0,5,2);scene.add(l);return l});
 const roomKey=new THREE.SpotLight(0xffe8d0,0,7,Math.PI*.39,.72,2);roomKey.castShadow=true;roomKey.shadow.mapSize.set(1024,1024);roomKey.shadow.camera.near=.15;roomKey.shadow.camera.far=7;roomKey.shadow.bias=-.00015;roomKey.shadow.normalBias=.012;roomKey.shadow.autoUpdate=false;scene.add(roomKey,roomKey.target);
 const floorPower=[true,true,true,true];let litFloor=-2,localShadow='district';
 function lightInterior(){const [u,y,z]=APC.toLocal(camera.position.x,camera.position.y-1.65,camera.position.z);let L=u>=.24&&u<=15.76&&z>=.24&&z<=11.76&&y<12.8&&y>=-.15?Math.max(0,Math.min(3,Math.floor((y+.12)/3.2))):-1;let zone=z<3.3?0:u<3.9?1:u<8.85?(z<7.45?2:3):4;let tag=L*10+zone;const [mx,my,mz]=mixed.localPoint(camera.position.x,camera.position.y,camera.position.z),mxInside=mx>-11.7&&mx<11.7&&mz>-8.7&&mz<8.7&&mx-mz<15.8&&my>0&&my<13.35;const shadowMode=L>=0?'apartment':mxInside?'mixed':'district';if(tag===litFloor&&shadowMode===localShadow)return;litFloor=tag;
 // Keep a tight sun shadow camera around the building during interior inspection, not a 140m map.
 const inside=L>=0;if(shadowMode!==localShadow){localShadow=shadowMode;const d=sun.position.clone().sub(sun.target.position);sun.target.position.set(...(inside?[29,8.8,-74]:mxInside?mixed.worldPoint(0,6.7,0):[50,0,-50]));sun.position.copy(sun.target.position).add(d);let r=inside?14:mxInside?19:70;Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r});sun.shadow.camera.updateProjectionMatrix();renderer.shadowMap.needsUpdate=true;}
 const anchors=[[[2,2.72],[6,2.72],[12,2.72]],[[1.2,4.5],[2.7,7],[1.4,10]],[[5.2,5.0],[7.9,5.5],[5.2,6.6]],[[6.6,9.5],[7.1,9.6],[5.2,10.7]],[[11.65,6.45],[13.12,9.84],[13,4.5]]][zone];const on=inside&&floorPower[L]&&electric.live("apartment");for(let [i,l] of interiorLights.entries()){l.intensity=on?(i===0?4:7):0;l.distance=zone===0?5:3.8;if(inside)l.position.set(...APC.toWorld(anchors[i][0],L*3.2+2.68,anchors[i][1]));}
 roomKey.intensity=on?45:0;roomKey.visible=on;for(const l of interiorLights)l.visible=on;if(inside){roomKey.position.set(...APC.toWorld(anchors[0][0],L*3.2+(zone===4&&L>=1?2.26:2.78),anchors[0][1]));roomKey.target.position.set(...APC.toWorld(anchors[0][0],L*3.2+.2,anchors[0][1]));roomKey.shadow.needsUpdate=true;renderer.shadowMap.needsUpdate=true;}}
 const E=await import("pz/terrain-extension-three.mjs");
 const spatialStreaming=perfFlags.get('spatialStream')==='on',envelopeStreaming=spatialStreaming||perfFlags.get('worldChunks')==='on';
 const extension=await gen('T001',seed=>E.createAsset({streamChunks:envelopeStreaming,spatialCoordinator:spatialStreaming,submitTile:typeof globalThis.__pzEnvelopeTile==='function'&&typeof import.meta.resolve==='function'?(spec=>globalThis.__pzEnvelopeTile(spec,import.meta.resolve('pz/terrain-extension-core.mjs'))):null,request:()=>request()},seed,{THREE,terrain}));
 const backdropSpec={quality:'medium',blockSize:250,edgeXs:extension.world.northXs.map(x=>x+75)},edgeHeight=x=>extension.sampleGround(x-75,175);
 const backdropPrep={mode:'sync',workerMs:0,waitMs:0,error:null};let backdropSourceJob=null;
 if(stagedStartup&&startupFlags.get('backdropWorker')!=='off'&&typeof globalThis.__pzPrepareBackdrop==='function'&&typeof import.meta.resolve==='function'){
  const at=performance.now(),samples=globalThis.HZBackdrop.captureEdgeSamples({...backdropSpec,edgeHeight});
  backdropPrep.mode='worker';backdropSourceJob=globalThis.__pzPrepareBackdrop(backdropSpec,samples,1702,import.meta.resolve('pz/backdrop-core.js')).then(data=>{
   if(data?.seed!==1702||data.size!==250||!Array.isArray(data.layers)||data.layers.length!==5||data.layers.some(l=>!(l.p instanceof Float64Array)||!(l.norm instanceof Float64Array)||!(l.co instanceof Float64Array)||!(l.idx instanceof Uint32Array||l.idx instanceof Uint16Array)||l.p.length!==l.norm.length||l.p.length!==l.co.length||l.idx.length%3!==0)||!Array.isArray(data.city)||!Array.isArray(data.trees))throw Error('Invalid backdrop source result');return data;
  }).catch(e=>{backdropPrep.mode='fallback';backdropPrep.error=String(e);return null;}).finally(()=>{backdropPrep.workerMs=performance.now()-at;});
 }
 const {bindBundleUI}=await import("pz/a10-batch02-local.mjs");bindBundleUI();const {prepareBatch02}=await import("pz/a10-batch02.mjs");const batchPlan=await batch02Early?.catch(()=>null),batch02=await prepareBatch02({...batch02Options,plan:batchPlan?.plan??null,prefetch:fastStartup&&startupFlags.get('batchPrefetch')!=='off'});const MX=await import("pz/a10-three.mjs"),mixed=await gen('A10',seed=>MX.createAsset({hvr,batch02,primitivePool,submitStaticBatch:typeof globalThis.__pzA10Batch==='function'&&typeof import.meta.resolve==='function'?spec=>globalThis.__pzA10Batch(spec,import.meta.resolve('pz/a10-render-kernel.mjs'),import.meta.resolve('three'),import.meta.resolve('pz/render-spatial.mjs'),import.meta.resolve('pz/interior-primitive.mjs')):null},seed,{THREE,terrain}));window.__pzBatch02=()=>({library:batch02.status(),placements:mixed.batch02Placements});
 const A11=await houseModuleReady,house=await gen('A11',seed=>A11.createAsset({hvr,primitivePool},seed,{THREE,terrain}));
 const {createAtlas}=await import("pz/a19-atlas.mjs"),{makeMaps}=await import("pz/apartment-maps.mjs");const sharedAtlas=createAtlas(THREE,makeMaps);
 const A12=await import("pz/a12-three.mjs"),park=await gen('A12',seed=>A12.createAsset({hvr},seed,{THREE,terrain,atlas:sharedAtlas}));
 const A15=await import("pz/a15-bakery-three.mjs"),bakery=await gen('A15',seed=>A15.createAsset({hvr,batch02,primitivePool,submitRetailBatch:typeof globalThis.__pzRetailBatch==='function'&&typeof import.meta.resolve==='function'?spec=>globalThis.__pzRetailBatch(spec,import.meta.resolve('pz/retail-render-kernel.mjs'),import.meta.resolve('three'),import.meta.resolve('pz/render-spatial.mjs'),import.meta.resolve('pz/interior-primitive.mjs'),import.meta.resolve('pz/a10-render-kernel.mjs')):null},seed,{THREE,mixed,atlas:sharedAtlas}));mixed.group.add(bakery.group);
 const bakeryLight=new THREE.PointLight(0xffce97,0,7,2);bakeryLight.position.set(...mixed.worldPoint(-7.3,2.65,-5.15));scene.add(bakeryLight);
 const A16=await import("pz/a16-pharmacy-three.mjs"),pharmacy=await gen('A16',seed=>A16.createAsset({hvr,batch02,primitivePool,submitRetailBatch:typeof globalThis.__pzRetailBatch==='function'&&typeof import.meta.resolve==='function'?spec=>globalThis.__pzRetailBatch(spec,import.meta.resolve('pz/retail-render-kernel.mjs'),import.meta.resolve('three'),import.meta.resolve('pz/render-spatial.mjs'),import.meta.resolve('pz/interior-primitive.mjs'),import.meta.resolve('pz/a10-render-kernel.mjs')):null},seed,{THREE,mixed,atlas:sharedAtlas}));mixed.group.add(pharmacy.group);primitivePool.dispose();window.__pzComponentPool=()=>primitivePool.stats();const {componentManifest}=await import('pz/procedural-recipes.mjs');window.__pzComponentManifest=()=>[componentManifest('A09',apartment.model,840109),componentManifest('A10',mixed.model,840110),componentManifest('A15',bakery.model,840115),componentManifest('A16',pharmacy.model,840116)];window.__pzBatch05=()=>({library:batch02.status(),placements:[...mixed.batch02Placements.filter(i=>i.id.startsWith('A10-23-')||i.id.startsWith('A10-55-')||i.id.startsWith('A10-58-')||i.id.startsWith('A10-50-')),...bakery.batch05Placements,...pharmacy.batch05Placements]});
 const pharmacyLight=new THREE.PointLight(0xe4f3ef,0,9,2);pharmacyLight.position.set(...mixed.worldPoint(6.60,2.92,-3.50));scene.add(pharmacyLight);
 const {createGrid}=await import("pz/a20-power.mjs"),{createCrossingController}=await import("pz/a22-signals.mjs"),ST=await import("pz/a20-streets.mjs");
 const electric=createGrid(),crossing=createCrossingController(junction),streetFixtures=await gen('A20',seed=>ST.createAsset({through:24,hvr},seed,{THREE,terrain,grid:electric,junction,park}));
 const streetLights=Array.from({length:4},()=>{const l=new THREE.PointLight(0xffd7a0,0,13,2);scene.add(l);return l;});
 let bakeryWanted=true,pharmacyWanted=true,streetPoolKey='';
 const streetBroadphase=createPropIndex(streetFixtures.colliderDescriptors);
 const {createAsset:createLandscape}=await import("pz/a25-landscape.mjs"),{createGlazingKit}=await import("pz/a28-glazing.mjs");
 const natureSun=new THREE.Vector3(),natureFog=new THREE.Color(0xaebdb5);const landscape=await gen('A25',seed=>createLandscape({},seed,{THREE,terrain,park})),glazing=createGlazingKit({THREE,mixed});
 const {createFleet}=await import("pz/a29-fleet-runtime.mjs");const vehicles=createFleet({vehicleV2:perfFlags.get('vehicleV2')==='on',cameraClear:(a,b)=>{const d=b.clone().sub(a),h=cameraVolume.sweep(a.toArray(),d.toArray(),.18);return a.clone().addScaledVector(d,Math.max(0,Math.min(1,h.fraction-.04/Math.max(.04,d.length()))));},surfaceGrip:(x,z)=>{const n=-z;return x>=44&&x<=56||n>=44&&n<=56||n>=89&&n<=95?.98:.83;},physicsV2:perfFlags.get('physicsV2')==='on',buildingColliders:()=>mixed.colliderDescriptors.filter(c=>c.position[1]-c.size[1]/2<2.5&&c.position[1]+c.size[1]/2>.03).map(c=>({id:c.id,position:mixed.worldPoint(...c.position),size:c.size,yaw:(c.yaw??0)+Math.PI,layer:'structure'})),buildingDoors:(x,z)=>dynamicBoxes(x,z,9).filter(b=>b.vehicleStructure).map(b=>({id:b.sourceKey,position:b.p,size:b.half.map(v=>v*2),yaw:Math.atan2(b.s,b.c)})),onMessage:s=>{$('interaction').textContent=s;}},{THREE,scene,terrain,parking,access,street:streetFixtures,landscape,road});
 let mixedLightFloor=0;const upperRoomLight=new THREE.SpotLight(0xffead3,35,7,Math.PI*.42,.82,2),upperBounce=new THREE.PointLight(0xffe9d3,7.5,5,2);upperRoomLight.visible=upperBounce.visible=false;scene.add(upperRoomLight,upperRoomLight.target,upperBounce);
 const headlightPoint=new THREE.Vector3();const headlights=Array.from({length:2},()=>{const f=new THREE.SpotLight(0xffe7c5,0,26,.46,.45,1.8);scene.add(f,f.target);return f;});
 const assets=[terrain,road,junction,sidewalk,drain,access,parking,apartment,extension,mixed,house,park,bakery,pharmacy,streetFixtures,landscape];
 function diagnosticRoots(){const ids=['A01','A03','A04','A05','A06','A07','A08','A09','T001','A10','A11','A12','A15','A16','A20','A25'],roots=new Map(assets.map((a,i)=>[a.group,ids[i]]));if(backdrop?.group)roots.set(backdrop.group,'A02');if(glazing.group)roots.set(glazing.group,'A28');for(const item of Object.values(vehicles.items))if(item.visual?.group)roots.set(item.visual.group,'vehicles');if(weatherFx?.group)roots.set(weatherFx.group,'weather');if(wildlife?.entries)for(const e of wildlife.entries.values())if(e.instance?.group)roots.set(e.instance.group,'wildlife');scene.traverse(o=>{if(o.name?.startsWith('INFECTED_'))roots.set(o,'infected');});return roots;}
 const physicsV2=perfFlags.get('physicsV2')==='on';const [{createWalkMotion,groundStep,resolveTraversal,terrainGradeAllowed},{createWorldClock},{createWetness,createEffects},{createSaveStore,createAmbience},{createRegistry}]=await Promise.all([import("pz/a31-player.mjs"),import("pz/a32-world-clock.mjs"),import("pz/a33-weather.mjs"),import("pz/a34-world-io.mjs"),import("pz/a35-registry.mjs")]);
 function localClock(clock){
  let night=false;
  return {setPreset(name){const set=clock.setPreset(name==='night'?'dusk':name);if(set)night=name==='night';return set;},
   update:dt=>clock.update(dt),get preset(){return night?'night':clock.preset;},
   get hour(){return night?23.2:clock.hour;},get artificialLights(){return night||clock.artificialLights;},
   serialize(){return {...clock.serialize(),preset:night?'night':clock.preset};},
   restore(value){const next=value?.preset==='night';clock.restore(next?{...value,preset:'dusk'}:value);night=next;}
  };
 }
 const playerMotion=createWalkMotion(),worldClock=localClock(createWorldClock($('lighting').value)),wetModel=createWetness(),weatherFx=createEffects(THREE,terrain,wetModel),audioWorld=createAmbience(),registry=createRegistry(assets);registry.registerCatalog("HVR16",hvr);window.__hvr16Audit=()=>registry.catalogManifest();document.getElementById("hvrStatus").textContent=`HVR families ${hvr.libs.size}/14 · experimental placements ${hvr.placements.length} · HVR12 source missing`;
 scene.add(weatherFx.group);
 let wetSent=-1,insideNow=false;
 const {validateDistrict:validateDistrictSnapshot}=await import('pz/save-persistence.mjs');
 const makeStore=()=>createSaveStore({setItem:(...a)=>localStorage.setItem(...a),getItem:(...a)=>localStorage.getItem(...a)},{
  electric,crossing,worldClock,wetModel,apartment,mixed,bakery,pharmacy,landscape,glazing,vehicles,
  resident:{serialize:()=>({floorPower:[...floorPower],bakeryWanted,pharmacyWanted,...(wildlife?{wildlife:wildlife.snapshot()}:{})}),restore(v){for(let i=0;i<4;i++){floorPower[i]=!!v.floorPower?.[i];apartment.setFloorPower(i,floorPower[i]);}bakeryWanted=!!v.bakeryWanted;pharmacyWanted=!!v.pharmacyWanted;if(wildlife){if(v.wildlife)wildlife.restore(v.wildlife);else wildlife.reset();}}},
 },{validate:validateDistrictSnapshot});assets.forEach(a=>{if(!a.group.parent)scene.add(a.group);});
 const worldChunkManifest=(spatialStreaming||perfFlags.get('worldPlan')==='on')?districtGeneration.chunks((d,a)=>{if(d.kind==='road-material')return [0,0,100,100];if(d.kind==='outer-terrain')return extension.world.extent.slice();a.group.updateWorldMatrix(true,true);const b=new THREE.Box3().setFromObject(a.group);return b.isEmpty()?null:[b.min.x,-b.max.z,b.max.x,-b.min.z];},globalThis.HZ100A03.routePoints(),{cellSize:spatialStreaming?25:64}):null;
 window.__pzWorldGeneration=()=>({generators:districtGeneration.manifest(),chunks:worldChunkManifest,streaming:extension.chunkManifest()});
 // Freeze transforms of static civil objects only. The signal/drainage state and route proxies remain dynamic.
 function freezeStatic(group){group.updateMatrixWorld(true);group.traverse(o=>{o.updateMatrix();o.matrixAutoUpdate=false;});}
 for(const a of [terrain,access,parking,extension])freezeStatic(a.group);
 // Replace only non-civil diffuse, normal and roughness maps; leave grade, triangles and collider descriptors intact.
 const groundOwned=new Set(),groundPrevious=new Map();const aniso=Math.min(16,renderer.capabilities.getMaxAnisotropy());const terrainMats=new Map();terrain.group.traverse(o=>{if(o.isMesh&&Array.isArray(o.material))for(let k of [0,3,4,5])terrainMats.set(k,o.material[k]);});for(let [k,m] of terrainMats){const a=HZ100GroundMaterials.make(k,512);groundPrevious.set(m,{map:m.map,normalMap:m.normalMap,roughnessMap:m.roughnessMap});const tex=(bytes,srgb)=>{let t=new THREE.DataTexture(bytes,a.size,a.size,THREE.RGBAFormat);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(4/a.repeat,4/a.repeat);t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=aniso;t.needsUpdate=true;groundOwned.add(t);return t;};m.map=tex(a.data,true);m.normalMap=tex(a.normal,false);m.roughnessMap=tex(a.rough,false);m.normalScale.set(.42,.42);m.needsUpdate=true;}
 const northEdge={xs:backdropSpec.edgeXs,height:edgeHeight};let backdrop=null;const backdropWait=performance.now();let preparedBackdrop=await backdropSourceJob;backdropSourceJob=null;backdropPrep.waitMs=performance.now()-backdropWait;assertBoot();function mountBackdrop(){if(!backdrop){backdrop=BD.createAsset({quality:'medium',spatialForest:true,terrainChunks:perfFlags.get('backdropChunks')==='on',compareTerrainChunks:perfFlags.get('mxQA')==='1',blockSize:250,edgeHeight:northEdge.height,edgeXs:northEdge.xs,weather:$('lighting').value},1702,{THREE,preparedSource:preparedBackdrop});backdrop.group.position.set(-75,0,75);scene.add(backdrop.group);backdrop.group.traverse(o=>{if(o.isMesh){o.castShadow=false;o.receiveShadow=false;}});freezeStatic(backdrop.group);}backdrop.group.visible=$('backdrop').checked;}
 // Use existing A02 in world space, regenerated from the latest A01.6 boundary; no colliders.
 await yieldBoot();const backdropMountAt=performance.now();mountBackdrop();preparedBackdrop=null;backdropPrep.mountMs=performance.now()-backdropMountAt;markBoot('districtAssetsReady');
 const pmrem=new THREE.PMREMGenerator(renderer);let skyTex=null,envTarget=null;const moods={clear:{top:[.25,.47,.72],horizon:[.77,.85,.92],ground:[.31,.34,.26],sun:[1,.91,.77],alt:43,az:132,light:3.1,hemi:.72,exp:1.08},golden:{top:[.29,.46,.65],horizon:[.89,.68,.46],ground:[.31,.26,.20],sun:[1,.71,.42],alt:24,az:125,light:3.5,hemi:.55,exp:1.05},storm:{top:[.36,.42,.48],horizon:[.55,.62,.67],ground:[.21,.24,.23],sun:[.75,.83,.93],alt:45,az:225,light:.55,hemi:1.0,exp:1.04},dusk:{top:[.10,.18,.33],horizon:[.43,.42,.50],ground:[.15,.16,.18],sun:[.90,.61,.45],alt:5,az:245,light:.38,hemi:.35,exp:1.25},night:{top:[.020,.032,.075],horizon:[.13,.18,.28],ground:[.04,.06,.075],sun:[.66,.76,.95],alt:28,az:290,light:.17,hemi:.14,exp:1.18}};
 function sky(m){const w=$('quality').value==='ultra'?1024:512,h=w/2,{p, sun}=makeSkyPixels(m,w,h);const t=new THREE.DataTexture(p,w,h,THREE.RGBAFormat,THREE.FloatType);t.mapping=THREE.EquirectangularReflectionMapping;t.colorSpace=THREE.LinearSRGBColorSpace;t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;return {t,dir:sun};}
 function applyLighting(){let key=$('lighting').value;worldClock.setPreset(key);let m=moods[key],v=sky(m);const sameSize=skyTex&&skyTex.image.width===v.t.image.width;if(sameSize){skyTex.image.data=v.t.image.data;skyTex.needsUpdate=true;v.t.dispose();}else{envTarget?.dispose();envTarget=null;skyTex?.dispose();skyTex=v.t;}envTarget=pmrem.fromEquirectangular(skyTex,envTarget);scene.environment=envTarget.texture;scene.background=skyTex;scene.environmentIntensity=key==='storm'?1.05:.75;sun.position.set(sun.target.position.x+v.dir[0]*105,sun.target.position.y+v.dir[1]*105,sun.target.position.z+v.dir[2]*105);sun.color.setRGB(...m.sun,THREE.SRGBColorSpace);sun.intensity=m.light;hemi.intensity=m.hemi;renderer.toneMappingExposure=m.exp;backdrop?.setWeather(key==='night'?'dusk':key);renderer.shadowMap.needsUpdate=true;request();}
 let scheduled=false,disposed=false,warming=true,lastFrame=0,renderCount=0,lastSim=0,simAcc=0;const frameGovernor=createFrameGovernor();let adaptive=1,lastStatus=0,lastMove=0,shadowDirty=false,pointerMoving=false,sliderMoving=false,restoreTimer=null;const keys=new Set();let velocityF=0,velocityS=0;const dir=new THREE.Vector3(),right=new THREE.Vector3(),delta=new THREE.Vector3(),oldPos=new THREE.Vector3(),bufferSize=new THREE.Vector2();const configs={low:{scale:.85,shadow:1024,anis:4},medium:{scale:1,shadow:1536,anis:8},high:{scale:1,shadow:2048,anis:16},ultra:{scale:1.25,shadow:3072,anis:16}};let cssW=0,cssH=0,lastRatio=0,walkDrag=null,walkMode=true,lookYaw=0,lookPitch=0,intervals=[];const lookVector=new THREE.Vector3();
 function updateTextures(n){let set=new Set();scene.traverse(o=>{if(!o.isMesh)return;for(let m of (Array.isArray(o.material)?o.material:[o.material]))for(let k of ['map','normalMap','roughnessMap','metalnessMap','aoMap'])if(m[k])set.add(m[k]);});for(let t of set){let a=Math.min(n,renderer.capabilities.getMaxAnisotropy());if(t.anisotropy!==a){t.anisotropy=a;t.needsUpdate=true;}}}
 function resize(){const key=$('quality').value,cfg=configs[key],w=Math.max(1,innerWidth),h=Math.max(1,innerHeight),balanced=key==='low'||key==='medium',ratio=resolutionRatio(w,h,devicePixelRatio,cfg.scale,balanced?(rc4Enabled('rc4Resolution')&&key==='low'?1280:1920):Infinity,balanced?(rc4Enabled('rc4Resolution')&&key==='low'?720:1080):Infinity)*(balanced?adaptive:1);
  if(Math.abs(lastRatio-ratio)>.001||cssW!==w||cssH!==h){renderer.setDrawingBufferSize(w,h,ratio);renderer.domElement.style.width=w+'px';renderer.domElement.style.height=h+'px';lastRatio=ratio;cssW=w;cssH=h;camera.aspect=w/h;camera.updateProjectionMatrix();}
  request();
 }
 function quality(){adaptive=1;frameGovernor.reset();const q=$('quality').value,c=configs[q];if(sun.shadow.mapSize.x!==c.shadow){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(c.shadow,c.shadow);renderer.shadowMap.needsUpdate=true;}updateTextures(c.anis);if(rc4Shadows?.update(camera,q,performance.now(),true)){renderer.shadowMap.needsUpdate=true;roomKey.shadow.needsUpdate=true;}if(skyTex&&skyTex.image.width!==(q==='ultra'?1024:512))applyLighting();resize();}
 let mxCapture=null;
 function request(){if(disposed||scheduled||warming||qaStop)return;scheduled=true;requestAnimationFrame(render);}
 function stampActorGrass(p,last,r){if(!p||!last||p[0]<57||p[0]>94||p[2]<-44||p[2]>-8||Math.abs(p[1]-g(p[0],-p[2]))>.55)return;const dx=p[0]-last[0],dz=p[2]-last[2],d=Math.hypot(dx,dz);if(d>.025)landscape.nature.grass.trail.stamp(p[0]-50,p[2]+50,dx/d,dz/d,Math.max(.38,Math.min(1.25,r)),.55);}
 function render(now){scheduled=false;if(disposed||document.hidden)return;const frameStarted=performance.now(),gap=lastFrame?now-lastFrame:0;engineProfile?.begin(gap);let dt=Math.min(.1,Math.max(0,gap/1000));let f=Number(keys.has('KeyW'))-Number(keys.has('KeyS')),st=Number(keys.has('KeyD'))-Number(keys.has('KeyA'));let speed=(keys.has('ShiftLeft')||keys.has('ShiftRight'))?3.5:1.8;const survivalActive=survival?.simulationActive()&&!bench&&!vehicles.active;
 const move=playerMotion.advance(dt,{f,s:st,speed,enabled:!survivalActive&&!vehicles.active&&walkMode&&document.pointerLockElement===canvas});let walking=move.moving;
 const probeInput=!firstPlayable&&survivalActive&&document.pointerLockElement===canvas&&['KeyW','KeyA','KeyS','KeyD'].some(k=>keys.has(k)),probeBefore=probeInput?[...survival.position()]:null;
 if(survivalActive)walking=survival.frame(dt,keys,lookYaw,lookPitch,document.pointerLockElement===canvas);
 const probeAfter=probeInput?[...survival.position()]:null;
 if(walking&&!survivalActive){camera.getWorldDirection(dir);dir.y=0;if(dir.lengthSq()>1e-6)dir.normalize();right.crossVectors(dir,camera.up).normalize();delta.copy(dir).multiplyScalar(move.forward).addScaledVector(right,move.strafe);oldPos.copy(camera.position);let dx=delta.x,dz=delta.z,steps=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.05));let pos=[oldPos.x,oldPos.y-1.65,oldPos.z];if(physicsV2){pos=resolveTraversal((...args)=>survivalWorld.walk(...args),pos,dx,dz).position;}else for(let k=0;k<steps;k++){let nx=THREE.MathUtils.clamp(pos[0]+dx/steps,-74.5,174.5),nz=THREE.MathUtils.clamp(pos[2]+dz/steps,-174.5,74.5);if(!streetBroadphase.walk([nx,pos[1],nz])||!landscape.walk([nx,pos[1],nz]))continue;
 if(!vehicles.walkClear([nx,pos[1],nz]))continue;let gr=g(nx,-nz), nearMixed=(x,z)=>x>=60.8&&x<=87.2&&z>=-85.2&&z<=-64.8;
 if(house.near(nx,nz)||house.near(pos[0],pos[2])){
  const next=house.walk([nx,pos[1],nz],gr)||house.walk([nx,pos[1],pos[2]],g(nx,-pos[2]))||house.walk([pos[0],pos[1],nz],g(pos[0],-nz));
  if(next)pos=next;continue;
 }
 if(nearMixed(nx,nz)||nearMixed(pos[0],pos[2])){
  const shopWalk=(x,z,y)=>{const p=mixed.walk([x,y,z],g(x,-z));return p&&(p[1]>mixed.pad+3.4||bakery.walk(p)&&pharmacy.walk(p))?p:null;};
  const next=shopWalk(nx,nz,pos[1])||shopWalk(nx,pos[2],pos[1])||shopWalk(pos[0],nz,pos[1]);
  if(next)pos=next;
  continue;
 }
 if(nx>=55.3&&nx<=94.5&&nz>=-44.45&&nz<=-7.5){
  const next=park.walk([nx,pos[1],nz],gr)||park.walk([nx,pos[1],pos[2]],g(nx,-pos[2]))||park.walk([pos[0],pos[1],nz],g(pos[0],-nz));
  if(next)pos=next;continue;
 }
 let near=nx>=22&&nx<=36&&nz>=-83&&nz<=-65;if(near||pos[0]>=22&&pos[0]<=36&&pos[2]>=-83&&pos[2]<=-65){let moved=apartment.walk([nx,pos[1],nz],gr);if(moved)pos=moved;else{let a=apartment.walk([nx,pos[1],pos[2]],g(nx,-pos[2]));if(a)pos=a;else{let b=apartment.walk([pos[0],pos[1],nz],g(pos[0],-nz));if(b)pos=b;}}}else{const y=groundStep(pos[1],gr);if(y!==null)pos=[nx,y,nz];}}camera.position.set(pos[0],pos[1]+1.65,pos[2]);controls.target.add(delta.copy(camera.position).sub(oldPos));}else{velocityF=velocityS=0;}
 engineProfile?.mark('player');const vehicleMoving=vehicles.simulate(dt,{forward:keys.has('KeyW'),reverse:keys.has('KeyS'),left:keys.has('KeyA'),right:keys.has('KeyD'),brake:keys.has('Space'),handbrake:keys.has('ShiftLeft')||keys.has('ShiftRight')},now);
 if(vehicles.active)vehicles.camera(camera);const vehicleHud=$('a30Hud'),vehicleText=vehicles.active?Math.round(vehicles.speed*3.6)+' km/h • fuel '+Math.round(vehicles.fuel*100)+'%':'';if(vehicleHud.textContent!==vehicleText)vehicleHud.textContent=vehicleText;
 const vf=vehicles.items[vehicles.selected].visual;if(vf.state.headlights)vf.group.updateWorldMatrix(true,false);
 for(const [i,h] of headlights.entries()){
  h.visible=!!vf.state.headlights;h.intensity=h.visible?360:0;
  if(vf.state.headlights){h.position.copy(headlightPoint.set((i?1:-1)*.64,.20,-vf.spec.L/2).applyMatrix4(vf.group.matrixWorld));h.target.position.copy(headlightPoint.set((i?1:-1)*.64,-.7,-15).applyMatrix4(vf.group.matrixWorld));}
 }
 engineProfile?.mark('vehicles');landscape.nature.syncDamage(survival?.vegetationView());
 landscape.update(dt,camera.position,survivalActive?survival.position():walking?[camera.position.x,camera.position.y-1.65,camera.position.z]:null,{sun:natureSun.copy(sun.position).sub(sun.target.position).normalize(),fog:scene.fog?.color??natureFog,daylight:Math.max(.18,Math.min(1.15,sun.intensity/3.2+.15))},$('quality').value);const orbitChanged=walkMode||vehicles.active?false:!!controls.update();mixed.setPlayer(survivalActive?survival.position():walkMode?[camera.position.x,camera.position.y-1.65,camera.position.z]:null);let doorMoving=apartment.update(dt)|mixed.update(dt)|house.update(dt)|bakery.update(dt)|pharmacy.update(dt)|glazing.update(dt);if(doorMoving)shadowDirty=true;worldClock.update(dt);registry.update(camera.position.x,-camera.position.z);
 const autoWeather=wetModel.update(dt);
 if(Math.abs(wetModel.wetness-wetSent)>.014||wetSent<0){wetSent=wetModel.wetness;weather(wetSent);$('wet').value=String(wetSent);}
 const p=camera.position;
 insideNow=(p.x>23.2&&p.x<34.8&&p.z<-66.2&&p.z>-81.8&&p.y<14)||(p.x>62.6&&p.x<85.8&&p.z<-66.4&&p.z>-83.6&&p.y<16)||(p.x>15.3&&p.x<29.2&&p.z<-15.6&&p.z>-31.4&&p.y<9)||vehicles.active;
 const raining=weatherFx.update(dt,p);
 audioWorld.update({rain:wetModel.rain,inside:insideNow,speed:vehicles.speed,ignition:vehicles.active&&vehicles.items[vehicles.selected].visual.state.ignition,walk:walking});
 engineProfile?.mark('environment');const wildSim=!bench&&!actorOff&&!survival?.developer()&&(survival?.simulationActive()||vehicles.active||walkMode&&document.pointerLockElement===canvas);const wildStimuli=[];if(wildSim){if(vehicles.active)wildStimuli.push({kind:'vehicle',position:vf.group.position.toArray(),speed:vehicles.speed});else wildStimuli.push({kind:'player',position:survivalActive?survival.position():[camera.position.x,camera.position.y-1.65,camera.position.z],sprinting:walking&&(keys.has('ShiftLeft')||keys.has('ShiftRight')),crouching:!!survival?.crouching});if(survivalActive)wildStimuli.push(...survival.actorStimuli());}if(wildSim&&survivalActive&&now-infectedTrailAt>=100){infectedTrailAt=now;for(const a of wildStimuli){if(a.kind!=='infected')continue;const prev=infectedTrail.get(a.id);if(prev)stampActorGrass(a.position,prev,.55);infectedTrail.set(a.id,a.position.slice());}}const observe=!!(actorObserve&&actorFocus&&survival?.developer()&&!bench);const wildlifeActive=wildlife?.update(dt,camera,{animate:!bench&&(wildSim||!!actorFocus),simulate:actorFlags.get('wildlife')!=='static'&&(!!wildSim||observe),focusOnly:observe?actorFocus:null,stimuli:wildStimuli,rain:wetModel.rain,force:actorFocus,enabled:!actorFlags.has('actorsOff')&&(!actorOff||!!actorFocus)})??false;if(actorFocus&&now-actorReadoutAt>300){actorReadoutAt=now;const e=wildlife?.entries.get(actorFocus);if(e&&e.position)$('actorInfo').textContent=e.label+' · '+e.mode+' / '+e.reason+' · '+e.speed.toFixed(2)+' m/s · '+(e.clip??'loading')+' · '+e.position.map(v=>v.toFixed(2)).join(', ');}
 if(actorPreview)actorPreview.update(dt);engineProfile?.mark('agents');
 let moving=survivalActive||survival?.labPlaying()||vehicleMoving||orbitChanged||walking||pointerMoving||sliderMoving||doorMoving||autoWeather||raining||!!actorPreview||wildlifeActive;
 if(shadowDirty||vehicles.shadowCasterMoved){shadowGate.mark();shadowDirty=false;}
 if(shadowGate.consume(now,doorMoving||vehicles.shadowCasterMoved||survivalActive)){renderer.shadowMap.needsUpdate=true;roomKey.shadow.needsUpdate=true;}if(moving&&gap>0&&gap<2000){intervals.push(gap);if(intervals.length>90)intervals.shift();}
 const qualityKey=$('quality').value,adaptiveEnabled=!bench&&['low','medium'].includes(qualityKey);
 const liveCadence=survivalActive||vehicles.active||walking||orbitChanged||pointerMoving;
 const nextScale=frameGovernor.update({now,gap,scale:adaptive,minimum:rc4Enabled('rc4Resolution')&&qualityKey==='low'?.55:.65,active:liveCadence,enabled:adaptiveEnabled});
 if(Math.abs(nextScale-adaptive)>.001){adaptive=nextScale;resize();}
 lightInterior();
 const streetNight=worldClock.artificialLights,streetLive=electric.live('street')&&streetNight;
 const poolKey=[streetLive,Math.round(camera.position.x/5),Math.round(camera.position.z/5)].join('/');
 const shaftKey=poolKey+'/'+$('quality').value;
 if(shaftKey!==streetPoolKey){streetPoolKey=shaftKey;streetFixtures.setLightLevel(streetLive?1:0);
  const closest=streetFixtures.lamps.map(p=>({p,d:(p.x-camera.position.x)**2+(p.n+camera.position.z)**2})).sort((a,b)=>a.d-b.d);
  streetLights.forEach((l,i)=>{const v=closest[i];l.visible=!!(streetLive&&v&&v.d<520&&i<($('quality').value==='ultra'?4:2));if(l.visible){l.position.set(v.p.x,v.p.y,-v.p.n);l.distance=v.p.type==='park'?5:16;l.intensity=v.p.type==='park'?13:64;}else{l.intensity=0;}});}
 if(walkMode&&document.pointerLockElement===canvas&&now-lastPick>85){lastPick=now;pick();}const start=performance.now();bakeryLight.visible=bakery.state.power;pharmacyLight.visible=pharmacy.state.power;const [ix,iy,iz]=mixed.localPoint(camera.position.x,camera.position.y,camera.position.z);
 const a10Level=iy>=11.63?3:iy>=8.43?2:1,a10Floor=[0,3.8,7,10.2][a10Level],a10Ceiling=a10Floor+(a10Floor>10?2.99:3.0);
 mixed.setUpperFeed(electric.live('retail'));
 upperRoomLight.visible=upperBounce.visible=iy>4.85&&iy<13.24&&ix>-11.5&&ix<11.5&&iz>-8.5&&iz<8.5&&mixed.floorSwitchState(a10Level).live;
 if(upperRoomLight.visible){
  if(mixedLightFloor!==a10Floor){mixedLightFloor=a10Floor;const look=mixed.model.roomPrograms.find(r=>r.floor===a10Floor);upperRoomLight.color.setHex(look?.temperature??0xffead3);upperBounce.color.setHex(look?.temperature??0xffe9d3);}
  const [lx,lz]=iz<.65?(ix<0?[-6.7,-4.25]:[3.05,-4.45]):iz>3.15?(ix>2.615?[4.92,6.35]:[-2.3,5.78]):[ix< -5?-8.3:ix<.25?-2.8:3.3,1.85];
  upperRoomLight.position.set(...mixed.worldPoint(lx,a10Ceiling-.059,lz));upperRoomLight.target.position.set(...mixed.worldPoint(lx,a10Floor+.40,lz));
  upperBounce.position.set(...mixed.worldPoint(lx,a10Floor+1.75,lz));upperBounce.intensity=4.5;upperRoomLight.intensity=iz<.65||iz>3.15?37:29;
 }survival?.labFrame(dt);advanceBench(now);if(rc4Shadows?.update(camera,$('quality').value,now)){renderer.shadowMap.needsUpdate=true;roomKey.shadow.needsUpdate=true;}if(hvrLOD?.update(camera,rc4Enabled('rc4Resolution')?renderer.getDrawingBufferSize(bufferSize).y:innerHeight,now,false,$('quality').value)){renderer.shadowMap.needsUpdate=true;roomKey.shadow.needsUpdate=true;}if(hvrBatching?.updateDynamic()){renderer.shadowMap.needsUpdate=true;roomKey.shadow.needsUpdate=true;}if(perfFlags.get('v6LOD')!=='off')batch02.updateLOD(camera,renderer.getDrawingBufferSize(bufferSize).y,now,()=>{renderer.shadowMap.needsUpdate=true;roomKey.shadow.needsUpdate=true;request();},qualityKey,perfFlags.get('nativeLOD')!=='off');if(perfFlags.get('stream')==='on'&&!bench)loadStreamedStreet(false);extension.updateChunks(camera,{enabled:!bench,now,position:vehicles.active?vehicles.items[vehicles.selected].visual.group.position.toArray():survivalActive?survival.position():null});shadowResidency?.update(renderer.shadowMap.enabled);recipeResidency.update(camera,now,!bench);chunkStream.update(camera,perfFlags.get('stream')==='on'&&!bench);roomOcclusion.update(camera,perfFlags.get('rooms')==='on'&&!bench);gpuResidency.update(camera,now,(perfFlags.get('gpuEvict')==='on'||perfFlags.get('gpuEvict')!=='off'&&['low','medium'].includes(qualityKey))&&!bench,chunkStream.visitDetached);mxStaticCull.update(camera,mxCullEnabled);updateCollisionDebug(now);engineProfile?.mark('presentation');const gq=beginBenchGpu(now);const shadowRefresh=renderer.shadowMap.enabled&&(renderer.shadowMap.autoUpdate||renderer.shadowMap.needsUpdate);mxPortal.begin(camera,mxPortalEnabled??['low','medium'].includes($('quality').value),shadowRefresh);let drawAttribution=null;try{a11Portal.begin(camera,a11PortalEnabled??(perfFlags.get('a11Portal')==='on'||(perfFlags.get('a11Portal')!=='off'&&mxPortalEnabled===true)),shadowRefresh);a09Portal.begin(camera,!recipeStreaming&&(a09PortalEnabled??(perfFlags.get('a09Portal')==='on')),shadowRefresh);if(mxCapture||bench?.fixed&&bench.phase?.fixedFrames===bench.fixed+1){drawAttribution=captureDrawAttribution(renderer,camera,diagnosticRoots(),()=>renderer.render(scene,camera),{details:perfFlags.get('perfAudit')==='on'});}else renderer.render(scene,camera);}finally{a09Portal.end();a11Portal.end();mxPortal.end();endBenchGpu(gq);}if(probeInput){const at=performance.now(),distance=Math.hypot(probeAfter[0]-probeBefore[0],probeAfter[2]-probeBefore[2]);firstInputFrame??={atMs:at,frameMs:at-frameStarted};if(distance>1e-5&&!renderer.getContext().isContextLost()){firstPlayable={atMs:at,frameMs:at-frameStarted,positionBefore:probeBefore,positionAfter:probeAfter,distance};bootScreen.finishWaterfall?.();}}engineProfile?.mark('render');engineProfile?.end({calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,shadow:shadowRefresh});if(acceptance){renderer.getDrawingBufferSize(bufferSize);acceptance.observe({gap,active:!bench&&document.pointerLockElement===canvas&&(!!survival?.simulationActive()||!!vehicles.active),moving:['KeyW','KeyA','KeyS','KeyD'].some(k=>keys.has(k)),quality:$('quality').value,width:bufferSize.x,height:bufferSize.y,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});}const cpu=performance.now()-start;recordBench(now,gap,cpu,performance.now()-frameStarted,drawAttribution);renderCount++;lastFrame=now;const b=renderer.getDrawingBufferSize(bufferSize),scale=lastRatio;window.__natureMetrics={...landscape.nature.stats(),grassLOD:landscape.nature.grass.lodStats()};window.__renderMetrics={width:b.x,height:b.y,drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,cpuSubmissionMs:cpu,cpuFrameMs:performance.now()-frameStarted,renderCount,moving,scale,frameIntervalMs:gap,adaptiveScale:adaptive,geometries:renderer.info.memory.geometries,textures:renderer.info.memory.textures,programs:renderer.info.programs?.length??0,shadowRefresh,mxPortal:{...mxPortal.stats},a11Portal:{...a11Portal.stats},a09Portal:{...a09Portal.stats},grassLOD:landscape.nature.grass.lodStats()};
 if(now-lastStatus>350||!moving){window.__pzGovernor=frameGovernor.stats();lastStatus=now;let sig=junction.getSignalState(),avg=intervals.length?intervals.reduce((a,b)=>a+b,0)/intervals.length:0;$('status').textContent=`${b.x} × ${b.y} drawing buffer\n${renderer.info.render.triangles.toLocaleString()} submitted triangles | ${renderer.info.render.calls} draws\n${cpu.toFixed(1)} ms CPU submission\n${avg?Math.round(1000/avg)+' FPS moving frame cadence':'Movement FPS: not sampled'}\n${Math.round(scale*100)}% drawing pixel ratio • adaptive on Low/Medium\n${(performance.now()-frameStarted).toFixed(1)} ms CPU frame • ${renderer.info.memory.geometries} geometries • ${renderer.info.memory.textures} textures\n${sig.phase} | ${sig.remaining.toFixed(1)}s\nFrames: ${renderCount}\nHVR: ${hvrBatching?.stats.savedSubmissions??0} batched submissions · ${hvrLOD?.stats.farActive??0} distant LODs\nRC4: ${rc4Hardware?.stats.savedSubmissions??0} hardware draws saved • ${rc4Spatial?.stats.chunks??0} spatial chunks\n${rc4Shadows?.stats.active??0} distant prop shadow meshes excluded`;}
 if(motionCaptureEnabled&&survivalActive&&document.pointerLockElement===canvas&&motionCaptures.length<48){const m=survival.qa.motion(),key=m.locomotion?.state+':'+m.locomotion?.direction+':'+m.locomotion?.traversal;if(m.locomotion&&key!==motionCaptureLast){motionCaptureLast=key;motionCaptures.push({motion:m,png:renderer.domElement.toDataURL('image/png')});}}
 if(mxCapture){const job=mxCapture;mxCapture=null;try{job.resolve({png:renderer.domElement.toDataURL('image/png'),metrics:{...window.__renderMetrics,drawAttribution}});}catch(e){job.reject(e);}}
 if(moving||bench)request();}
 controls.addEventListener('change',request);controls.addEventListener('start',()=>{pointerMoving=true;request()});controls.addEventListener('end',()=>{pointerMoving=false;request()});addEventListener('resize',resize);
 // Read-only, browser-local camera sweep. Measures this machine; does not run in the cloud or change saved game state.
 let bench=null,benchOutput=null;const fixedBench=perfFlags.get('perfAudit')==='on'&&perfFlags.get('fixedBench')==='on';
 const benchGl=renderer.getContext();let benchExt=null,queries=[],gpuTick=0;
 const warm=2000,end=7950;
 function releaseGpuQueries(){for(const v of queries)benchGl.deleteQuery(v.q);queries=[];}
 function beginBenchGpu(now){
  const a=bench?.phase,t=now-(a?.start??now);
  if(!a||!benchExt||(!bench.fixed&&(t<warm||t>end-280))||(++gpuTick%5)!==0||queries.length>=12)return null;
  if(benchGl.getParameter(benchExt.GPU_DISJOINT_EXT)){a.gpuDisjoint++;releaseGpuQueries();return null;}
  if(benchGl.getQuery(benchExt.TIME_ELAPSED_EXT,benchGl.CURRENT_QUERY))return null;
  const q=benchGl.createQuery();if(!q)return null;
  benchGl.beginQuery(benchExt.TIME_ELAPSED_EXT,q);return {q,phase:a};
 }
 function endBenchGpu(v){if(v){benchGl.endQuery(benchExt.TIME_ELAPSED_EXT);queries.push(v);}}
 function pollGpu(){
  if(!benchExt||!queries.length)return;
  if(benchGl.getParameter(benchExt.GPU_DISJOINT_EXT)){if(bench?.phase)bench.phase.gpuDisjoint++;releaseGpuQueries();return;}
  while(queries.length&&benchGl.getQueryParameter(queries[0].q,benchGl.QUERY_RESULT_AVAILABLE)){
   const {q,phase}=queries.shift(),v=benchGl.getQueryParameter(q,benchGl.QUERY_RESULT)/1e6;benchGl.deleteQuery(q);
   if(Number.isFinite(v)&&v>0&&v<3000)phase.gpu.push(v);
  }
 }
 function displayGpu(){const e=benchGl.getExtension('WEBGL_debug_renderer_info');return e?benchGl.getParameter(e.UNMASKED_RENDERER_WEBGL):null;}
 const standardScenarios=[
  {name:'Daylight street sweep',light:'clear',rain:0,view:()=>view(54.75,25,g(54.75,25)+1.7,55,52,2.05)},
  {name:'Rainy dusk corridor',light:'dusk',rain:.92,view:()=>view(54.75,35,g(54.75,35)+1.7,58,68,3.62)},
  {name:'U101 apartment',light:'golden',rain:0,view:()=>aptView(6.7,4.25,3.208,5.26,6.85,4.2)},
  {name:'Mixed-use interiors',light:'dusk',rain:0,view:()=>{const p=mixed.worldPoint(-6.65,5.43,-.15),q=mixed.worldPoint(-6.65,4.58,-5.7);view(p[0],-p[2],p[1],q[0],-q[2],q[1]);}},
  {name:'Park foliage sweep',light:'clear',rain:0,view:()=>view(59.15,37.2,g(59.15,37.2)+1.72,69,32.65,5.62)},
  {name:'Vehicle orbit',light:'golden',rain:0,orbit:true,view:()=>{
   const p=vehicles.items.sedan.visual.group.position;view(p.x+4.4,-p.z-3.8,p.y+1.8,p.x,-p.z,p.y+.36);
  }},
  {name:'District overview',light:'clear',rain:0,view:()=>view(50,50.1,245,50,50,0)},
 ];
 const mxBenchViews=['R01','R05','R07','R10','R11','R15','R16','R19','R20','R23'];
 const mxScenarios=mxBenchViews.map((id,i)=>({name:'MX-'+id,light:i===8?'dusk':i===7?'golden':'clear',rain:i===7?.55:0,view:()=>{const v=mixed.model.mxViews.find(v=>v.id===id),pose=mixed.resolveMXView(v,(x,y,z)=>y>3.4||bakery.walk(mixed.worldPoint(x,y,z))&&pharmacy.walk(mixed.worldPoint(x,y,z)));if(!pose)throw Error('MX benchmark pose blocked '+id);const p=mixed.worldPoint(...pose.from),q=mixed.worldPoint(...pose.to);view(p[0],-p[2],p[1],q[0],-q[2],q[1]);}}));
 const scenarios=fixedBench?[...standardScenarios,...mxScenarios.filter(r=>['MX-R05','MX-R07','MX-R16','MX-R20'].includes(r.name)),{name:'MX-R04 landing',light:'clear',rain:0,view:()=>{const v=mixed.resolveMXView(mixed.model.mxViews.find(v=>v.id==='R04'));if(!v)throw Error('Blocked R04');const p=mixed.worldPoint(...v.from),q=mixed.worldPoint(...v.to);view(p[0],-p[2],p[1],q[0],-q[2],q[1]);}},{name:'Rainy night intersection',light:'night',rain:.92,view:()=>view(54.75,35,g(54.75,35)+1.7,58,68,3.62)}]:perfFlags.get('mxBenchmark')==='1'?mxScenarios:standardScenarios;
 function setBenchScene(i,now){
  const b=scenarios[i];$('lighting').value=b.light;applyLighting();
  $('rain').value=String(b.rain);wetModel.setRain(b.rain);wetModel.setWet(b.rain);weather(b.rain);
  b.view();bench.phase={i,name:b.name,orbit:b.orbit,start:performance.now(),origin:camera.position.clone(),focus:controls.target.clone(),gaps:[],cpu:[],main:[],calls:[],tris:[],gpu:[],shadowStart:shadowGate.updates,shadows:0,gpuDisjoint:0,peakGeometry:0,peakTextures:0,fixedFrames:0,rows:[],proofStart:[mxPortal.stats.targetProofs,a11Portal.stats.targetProofs,a09Portal.stats.targetProofs],deferredStart:[mxPortal.stats.frustumDeferred,a11Portal.stats.frustumDeferred,a09Portal.stats.frustumDeferred]};
 }
 function endBench(cancel=false,msg='Benchmark canceled'){
  const q=bench;if(!q)return;pollGpu();releaseGpuQueries();bench=null;$('pzBench').textContent='Run local benchmark';
  $('lighting').value=q.light;applyLighting();wetModel.restore(q.wet);$('rain').value=String(q.wet.rain);$('wet').value=String(q.wet.value);weather(q.wet.value);
  camera.position.copy(q.pos);controls.target.copy(q.focus);camera.lookAt(q.focus);walkMode=q.walk;controls.enabled=!q.walk;$('cameraMode').value=q.walk?'walk':'orbit';lookAngles();streetPoolKey='';shadowDirty=true;
  if(cancel){$('interaction').textContent=msg;request();return;}
  benchOutput={type:'Hillview local browser performance sweep',build:perfFlags.get('mxBenchmark')==='1'?'MX building benchmark':'Fidelity optimization pass',api:renderer.capabilities.isWebGL2?'WebGL2':'unknown',
   gpuRenderer:displayGpu(),gpuTimerAvailable:!!benchExt,viewport:q.viewport,buffer:q.buffer,profile:q.preset,when:new Date().toISOString(),
   timing:'Frame cadence spans rAF intervals. Main CPU covers update and rendering, submission CPU covers the render call. Optional GPU timers are sampled. Object counts are not VRAM. Warmup: 2s per scene. Camera-only vehicle orbit.',scenes:q.results,frameTargets:evaluateFrameTargets(q.results),fixedCameraSamples:q.fixed??null,...(q.fixed?{initialInventory:q.inventory,finalInventory:captureResourceInventory(THREE,scene,diagnosticRoots(),renderer,chunkStream.visitDetached),hvrBatching:hvrBatching?.stats??null,residency:{...gpuResidency.stats},limitations:'Developer camera sweep with fixed sampled poses; gameplay, AI and streaming acceptance are separate. GPU timing only if extension returns valid queries. No actual VRAM measurement.'}: {})};
  if(q.fixed)window.__pzFixedBench=benchOutput;$('pzBenchSave').disabled=false;const worst=Math.max(...q.results.map(x=>x.p95FrameMs||0));$('interaction').textContent='Benchmark complete • worst p95 '+worst.toFixed(1)+' ms • export report';request();
 }
 function advanceBench(now){
  if(!bench?.phase)return;
  if($('quality').value!==bench.preset||innerWidth!==bench.viewport[0]||innerHeight!==bench.viewport[1]){
   endBench(true,'Quality or window size changed. Restart benchmark.');return;
  }
  const a=bench.phase,t=bench.fixed?400+a.fixedFrames*125:now-a.start;if(t<400)return;
  const v=a.origin,c=a.focus,wave=Math.sin((t-400)*.0013),along=Math.sin((t-400)*.00064);
  if(a.orbit){
   const dx=v.x-c.x,dz=v.z-c.z,r=(t-400)*.00075;
   camera.position.set(c.x+dx*Math.cos(r)-dz*Math.sin(r),v.y+along*.15,c.z+dx*Math.sin(r)+dz*Math.cos(r));camera.lookAt(c);
  }else{
   camera.position.set(v.x+wave*.40,v.y+along*.12,v.z+along*.48);camera.lookAt(c.x-along*1.05,c.y,c.z+wave*.44);
  }
 }
 function recordBench(now,gap,cpu,main,attribution=null){
  if(!bench?.phase)return;
  pollGpu();let t=now-bench.phase.start,a=bench.phase;const fixed=bench.fixed;if(fixed)a.fixedFrames++;
  if((fixed?a.fixedFrames>2:t>=warm&&t<end)&&gap>0){
   a.gaps.push(gap);a.cpu.push(cpu);a.main.push(main);a.calls.push(renderer.info.render.calls);a.tris.push(renderer.info.render.triangles);
   if(fixed)a.rows.push({gap,cpu,main,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles});a.peakGeometry=Math.max(a.peakGeometry,renderer.info.memory.geometries);a.peakTextures=Math.max(a.peakTextures,renderer.info.memory.textures);
  }
  if(fixed?a.fixedFrames<fixed+2:t<end)return;
  const g=frameSummary(a.gpu,[],[],[]),stat=frameSummary(a.gaps,a.cpu,a.calls,a.tris);
  bench.results.push({name:a.name,...stat,p95MainThreadCpuMs:frameSummary(a.main,[],[],[]).p95FrameMs,gpuSamples:a.gpu.length,p95GpuMs:g.p95FrameMs,
    gpuDisjointEvents:a.gpuDisjoint,framesOver33ms:a.gaps.filter(v=>v>33.33).length,framesOver50ms:a.gaps.filter(v=>v>50).length,
    shadowRefreshes:shadowGate.updates-a.shadowStart,peakGeometryObjects:a.peakGeometry,peakTextureObjects:a.peakTextures,...(fixed?{samples:a.rows,attribution,proofs:[mxPortal.stats.targetProofs,a11Portal.stats.targetProofs,a09Portal.stats.targetProofs].map((n,i)=>n-a.proofStart[i]),deferred:[mxPortal.stats.frustumDeferred,a11Portal.stats.frustumDeferred,a09Portal.stats.frustumDeferred].map((n,i)=>n-a.deferredStart[i]),png:renderer.domElement.toDataURL('image/png')}: {})});
  if(a.i>=scenarios.length-1)endBench();else setBenchScene(a.i+1,now);
 }
 $('pzBench').onclick=()=>{
  if(bench){endBench(true);return;}if(vehicles.active){$('interaction').textContent='Park before running the benchmark';return;}
  benchExt=benchGl.getExtension('EXT_disjoint_timer_query_webgl2');gpuTick=0;bench={light:$('lighting').value,wet:wetModel.serialize(),pos:camera.position.clone(),focus:controls.target.clone(),
   walk:walkMode,results:[],preset:$('quality').value,viewport:[innerWidth,innerHeight],buffer:renderer.getDrawingBufferSize(new THREE.Vector2()).toArray(),fixed:fixedBench?8:null,inventory:fixedBench?captureResourceInventory(THREE,scene,diagnosticRoots(),renderer,chunkStream.visitDetached):null};
  unlock();release();walkMode=false;controls.enabled=false;$('pzBench').textContent='Cancel benchmark';$('interaction').textContent='Running '+scenarios.length+' scenes. Leave this tab visible.';
  setBenchScene(0,performance.now());request();
 };
 $('pzBenchSave').onclick=()=>{if(!benchOutput)return;const url=URL.createObjectURL(new Blob([JSON.stringify(benchOutput,null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='Hillview_Browser_Benchmark.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};

 // Walking look rotates in place; orbit remains a separate inspection mode.
 function lookAngles(){camera.getWorldDirection(lookVector);lookYaw=Math.atan2(-lookVector.x,-lookVector.z);lookPitch=Math.asin(THREE.MathUtils.clamp(lookVector.y,-1,1));}
 function lookBy(dx,dy){const gain=survival?.active()?survival.sensitivity():1;[lookYaw,lookPitch]=IC.lookStep(lookYaw,lookPitch,dx*gain,dy*gain);lookVector.set(...IC.direction(lookYaw,lookPitch));controls.target.copy(camera.position).addScaledVector(lookVector,3);camera.rotation.order='YXZ';camera.rotation.set(lookPitch,lookYaw,0);request();}
 const canvas=renderer.domElement;canvas.tabIndex=0;canvas.style.outline='none';canvas.style.touchAction='none';let lastPick=0,lockPending=false;
 function lockStatus(message){$('lockHint').textContent=message;}
 function captureMouse(){if(survival?.labActive())return;if(survival&&!survival.active()&&!survival.developer())return;if(!walkMode||lockPending||document.pointerLockElement===canvas)return;canvas.focus({preventScroll:true});if(!canvas.requestPointerLock){lockStatus('Pointer lock unavailable. Open in Chrome or Edge.');return;}lockPending=true;try{const p=canvas.requestPointerLock();p?.catch?.(e=>{lockPending=false;lockStatus('Mouse capture denied. Click the scene to retry.');});}catch(e){lockPending=false;lockStatus('Mouse capture denied. Click the scene to retry.');}}
 function unlock(){if(document.pointerLockElement===canvas)document.exitPointerLock?.();}
 function onLockChange(){lockPending=false;const locked=document.pointerLockElement===canvas;survival?.lockChange(locked);if(locked&& !walkMode){unlock();return;}release();$('cross').hidden=!locked;$('aim').textContent='';canvas.style.cursor=locked?'none':walkMode?'crosshair':'grab';if(locked){lookAngles();lockStatus(survival?.active()?'Esc · Pause   I · Inventory   E · Pick up / equip':'WASD · Shift sprint · E interact');pick();}else lockStatus(walkMode?'Click the scene to capture mouse':'Orbit: drag to inspect • double-click an object to interact');request();}
 function onLockError(){lockPending=false;lockStatus('Mouse capture denied. Click the scene to retry.');}
 function onMouseMove(e){if(vehicles.active&&(e.buttons&2)){if(vehicles.orbit(e.movementX,e.movementY))request();return;}if(walkMode&&document.pointerLockElement===canvas)lookBy(e.movementX,e.movementY);}
 canvas.addEventListener('click',captureMouse);document.addEventListener('pointerlockchange',onLockChange);document.addEventListener('pointerlockerror',onLockError);document.addEventListener('mousemove',onMouseMove);
 function setMode(walk,capture=false,keepPosition=false){if(walk)clearHvrDisplay();const wasWalk=walkMode;release();walkMode=walk;controls.enabled=!walkMode;$('cameraMode').value=walk?'walk':'orbit';if(walk){const atMixedEntry=camera.position.x>=56.5&&camera.position.x<=87&&camera.position.z<=-58&&camera.position.z>=-83&&Math.abs(camera.position.y-(g(camera.position.x,-camera.position.z)+1.65))<.35;const atHouseEntry=camera.position.x>33&&camera.position.x<42&&camera.position.z<-16&&camera.position.z>-30&&Math.abs(camera.position.y-(g(camera.position.x,-camera.position.z)+1.65))<.35;if(!keepPosition&&((!wasWalk&&!atMixedEntry&&!atHouseEntry)||camera.position.y>18||camera.position.y<1.65)){showFull();view(37.1,70,g(37.1,70)+1.65,35,70,2.405+1.4);}lookAngles();lockStatus('Click the scene to capture mouse');if(capture)captureMouse();}else{unlock();controls.update();lockStatus('Orbit: drag to inspect • double-click an object to interact');}canvas.style.cursor=walk?'crosshair':'grab';$('cross').hidden=document.pointerLockElement!==canvas;request();}
 function modeControl(walk,capture=false){if(vehicles.active){$('cameraMode').value='orbit';$('interaction').textContent='Park and exit before changing walking mode.';return;}setMode(walk,capture);}
 $('cameraMode').onchange=e=>modeControl(e.target.value==='walk');$('walkButton').onclick=()=>modeControl(true,true);$('orbitButton').onclick=()=>modeControl(false);
 function showReload(text){
  const err=$('error');err.textContent=text+' ';
  const action=document.createElement('button');action.type='button';action.textContent='Reload Hillview';
  action.addEventListener('click',()=>location.reload(),{once:true});err.append(action);
 }
 canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();if(disposed)return;release();unlock();disposed=true;showReload('The GPU context was lost. Reload to restore rendering.');});
 canvas.addEventListener('webglcontextrestored',()=>{if(disposed)showReload('The GPU is available again. Reload to re-create scene resources.');});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden){lastFrame=performance.now();request();}});
 let hvrDisplay=null;
 function clearHvrDisplay(){actorObserve=false;actorInspectSerial++;actorFocus=null;if(actorPreview){actorPreview.dispose();actorPreview=null;}if(hvrDisplay){hvrDisplay.removeFromParent();hvrDisplay=null;}}
 for(const row of hvr.familyRows){if(row.status!=="LOADED")continue;const og=document.createElement('optgroup');og.label='HVR-'+String(row.family).padStart(2,'0');for(const k of row.keys){const o=document.createElement('option');o.value=row.family+':'+k;o.textContent=k;og.append(o);}$('hvrCatalog').append(og);}
 $('hvrInspect').onclick=()=>{if(survival?.simulationActive()||vehicles.active||bench){$('interaction').textContent='Exit active survival/vehicle/benchmark mode before catalog inspection.';return;}const [n,...parts]=$('hvrCatalog').value.split(':');const template=hvr.template(Number(n),parts.join(':'),1);if(!template){$('interaction').textContent='Asset unavailable';return;}clearHvrDisplay();setMode(false);const display=template.clone(true),bounds=visibleBounds(THREE,display),size=bounds.getSize(new THREE.Vector3()),mid=bounds.getCenter(new THREE.Vector3());const root=new THREE.Group();root.name='HVR_CATALOG_DISPLAY';root.add(display);display.position.sub(mid);root.position.set(135,30,-135);scene.add(root);hvrDisplay=root;const d=Math.max(.4,size.length()*1.35);view(135+d*.68,135-d*.82,30+d*.45,135,135,30);$('interaction').textContent='Catalog only: no collision, item grants or save changes.';};
 $('hvrReturn').onclick=()=>{clearHvrDisplay();setMode(true,false,false);view(37.1,70,g(37.1,70)+1.65,35,70,3.8);};
 function view(x,n,y,tx,tn,ty){camera.position.set(x,y,-n);controls.target.set(tx,ty,-tn);camera.lookAt(controls.target);if(!walkMode)controls.update();else lookAngles();request();}const g=extension.sampleGround;
 $('street').onclick=()=>view(54.75,25,g(54.75,25)+1.7,54.75,50,g(54.75,25)+.3);
 function aptView(u,z,foot,tu,tz,ty){let p=APC.toWorld(u,foot+1.65,z),q=APC.toWorld(tu,ty,tz);view(p[0],-p[2],p[1],q[0],-q[2],q[1]);}
 function showFull(){apartment.setCutaway(-1);$('cutaway').value='-1';shadowDirty=true;}
 $('a12Park').onclick=()=>view(57.1,40.4,g(57.1,40.4)+4.8,78,23,g(78,23)+.35);
 function viewLocal(asset,from,to){if(!walkMode)setMode(true);const p=asset(...from),t=asset(...to);view(p[0],-p[2],p[1],t[0],-t[2],t[1]);}
 $('a11Stair').onclick=()=>{const s=house.model.stairs[0];viewLocal(house.world,[s.x,s.base+1.676,s.z0-.70],[s.x,s.base+1.70,s.z1]);$('interaction').textContent='House stair • click the scene and walk straight ahead';};
 $('a10Stair').onclick=()=>{viewLocal(mixed.worldPoint,[.01,1.67,2.89],[.01,1.86,6.45]);$('interaction').textContent='Mixed-use stair • climb, cross the landing, then turn back';};
 $('a10Lounge').onclick=()=>{viewLocal(mixed.worldPoint,[-6.63,5.45,-.21],[-6.65,4.52,-5.35]);$('interaction').textContent='Upper lounge • reference-led furniture, lighting and materials';};
 function showMixedFloor(level){
  const base=mixed.model.stairLevels[level-1].to;
  const program=mixed.model.roomPrograms.find(r=>r.level===level);
  viewLocal(mixed.worldPoint,[-6.61,base+1.65,-.31],[-6.82,base+1.01,level===2?-6.5:-4.55]);
  $('interaction').textContent='Floor '+level+' • '+program.label+' • light switch beside the stairs (E)';
 }
 $('a10Level2').onclick=()=>showMixedFloor(2);$('a10Level3').onclick=()=>showMixedFloor(3);
 if(perfFlags.get('mxQA')==='1'){
  const views=mixed.model.mxViews.map(v=>mixed.resolveMXView(v,(x,y,z)=>{if(y>3.4)return true;const p=mixed.worldPoint(x,y,z);return bakery.walk(p)&&pharmacy.walk(p);})??{...v,blocked:true});
  const panel=document.createElement('div');panel.style.cssText='position:fixed;right:12px;bottom:65px;z-index:90;padding:8px;background:#253330;color:#fff;border-radius:5px;display:flex;gap:6px;align-items:center';const select=document.createElement('select');for(const v of views)select.add(new Option('MX-'+v.id,v.id));const go=document.createElement('button');go.textContent='Inspect';panel.append(select,go);document.body.append(panel);
  function inspect(id){if(survival?.simulationActive()||vehicles.active||bench)return false;const v=views.find(x=>x.id===id);if(!v||v.blocked){$('interaction').textContent='MX-'+id+' • no clearance-validated view';return false;}viewLocal(mixed.worldPoint,v.from,v.to);$('interaction').textContent='MX-'+id+' developer inspection camera';return true;}
  const architectureViews=[
   {id:'A10-PLAN',top:true,cut:1.3},{id:'A10-ROOF',top:true},
   {id:'A10-SOUTH',dir:[0,-1]},{id:'A10-WEST',dir:[1,0]},{id:'A10-NORTH',dir:[0,1]},{id:'A10-EAST',dir:[-1,0]},{id:'A10-SOUTHWEST',dir:[Math.SQRT1_2,-Math.SQRT1_2]}
  ];
  function captureArchitecture(id){
   if(survival?.simulationActive()||vehicles.active||bench||mxCapture)throw Error('Architecture inspection unavailable during gameplay');
   const v=architectureViews.find(q=>q.id===id);if(!v)throw Error('Unknown architecture view');
   const aspect=renderer.domElement.width/renderer.domElement.height,halfH=v.top?Math.max(10.4,13.4/aspect):Math.max(9.1,14.2/aspect);
   const c=new THREE.OrthographicCamera(-halfH*aspect,halfH*aspect,halfH,-halfH,.1,90);
   const world=(x,y,z)=>new THREE.Vector3(...mixed.worldPoint(x,y,z));
   if(v.top){c.position.copy(world(0,40,0));c.up.set(0,0,-1);c.lookAt(world(0,0,0));c.near=v.cut===undefined?22.8:40-v.cut;c.far=v.cut===undefined?41:40.45;}
   else {c.position.copy(world(v.dir[0]*40,8.1,v.dir[1]*40));c.lookAt(world(0,8.1,0));c.near=23;c.far=57;}
   c.updateProjectionMatrix();c.updateMatrixWorld(true);
   // Actual assembled scene, without moving the gameplay camera or mutating
   // save state. A plan is a camera near-plane section, not a detached model.
   renderer.render(scene,c);
   const png=renderer.domElement.toDataURL('image/png'),metrics={drawCalls:renderer.info.render.calls,triangles:renderer.info.render.triangles,width:renderer.domElement.width,height:renderer.domElement.height};
   request();return {png,metrics,projection:'orthographic',id,near:c.near,far:c.far,metersPerPixel:2*halfH/renderer.domElement.height};
  }
  go.onclick=()=>inspect(select.value);window.__pzMXQA={architectureViews:architectureViews.map(v=>v.id),captureArchitecture,views:views.map(v=>v.id),poses:()=>views.map(v=>({...v})),inspect,metrics:()=>({...window.__renderMetrics}),geometry:()=>({...mixed.geometryStats,apartment:apartment.geometryStats,bakery:bakery.geometryStats,pharmacy:pharmacy.geometryStats}),captureSpatial(x,n,tx,tn){if(!spatialStreaming||survival?.simulationActive()||vehicles.active||bench||mxCapture||![x,n,tx,tn].every(Number.isFinite))return Promise.reject(Error('Spatial stress unavailable'));return new Promise((resolve,reject)=>{mxCapture={resolve:r=>resolve({...r,stream:extension.chunkManifest(),collision:[g(x,n),g(x+.1,n),g(x,n+.1)]}),reject};view(x,n,g(x,n)+2.5,tx,tn,g(tx,tn)+1.5);request();});},resourceInventory:()=>captureResourceInventory(THREE,scene,diagnosticRoots(),renderer,chunkStream.visitDetached),setFrustumProofs(enabled){for(const p of [mxPortal,a11Portal,a09Portal])p.setFrustumProofs(enabled);request();},setCull(enabled){mxCullEnabled=!!enabled;request();},cullStats:()=>({...mxStaticCull.stats}),setPortal(enabled){mxPortalEnabled=!!enabled;request();},portalStats:()=>({...mxPortal.stats}),setA11Portal(enabled){a11PortalEnabled=enabled===null?null:!!enabled;request();},setA09Portal(enabled){a09PortalEnabled=enabled===null?null:!!enabled;request();},setBackdropChunks(enabled){const ok=backdrop.setTerrainChunks(enabled);request();return ok;},backdropChunkStats:()=>backdrop.terrainChunkStats(),setA11HVRLOD(enabled){hvrLOD?.setA11Enabled(enabled);request();},hvrLODStats:()=>({...hvrLOD?.stats}),capture(id){if(mxCapture)return Promise.reject(Error('capture already pending'));return new Promise((resolve,reject)=>{mxCapture={resolve,reject};if(!inspect(id)){mxCapture=null;reject(Error('inspection rejected '+id));return;}request();});}};
 }
 $('a10FindSwitch').onclick=()=>{
  const [x,y,z]=mixed.localPoint(camera.position.x,camera.position.y,camera.position.z);
  const level=x>-12&&x<12&&z>-9&&z<9?(y>=11.63?3:y>=8.43?2:1):1;
  const s=mixed.model.sockets['SOCKET_A10_FLOOR_SWITCH_'+level].position;
  viewLocal(mixed.worldPoint,[s[0],s[1]+.47,s[2]+1.15],s);
  $('interaction').textContent='Floor '+level+' switch • click to capture the mouse, then press E';
 };
 $('a10Flat').onclick=()=>{viewLocal(mixed.worldPoint,[6.1,5.45,1.90],[-5.8,5.38,1.90]);$('interaction').textContent='Mixed-use first floor • hallway, lounge, bedroom and study';};
 $('a10Study').onclick=()=>{viewLocal(mixed.worldPoint,[4.78,5.45,4.39],[4.95,4.90,7.73]);$('interaction').textContent='First-floor study';};
 function houseInteriorView(role, candidate,look){
  const R=house.model.rooms.find(r=>r.id===role);if(!R)return;
  const start=[...candidate];let found=null;
  for(const [dx,dz] of [[0,0],[.4,0],[-.4,0],[0,.4],[0,-.4],[.8,.4],[-.8,.4],[.35,-.8],[-.35,-.8]]){
   const x=start[0]+dx,z=start[1]+dz;if(x<=R.a+.28||x>=R.b-.28||z<=R.c+.28||z>=R.d-.28)continue;
   const p=house.world(x,R.y+.026,z),q=house.walk(p,extension.sampleGround(p[0],-p[2]));if(q&&Math.abs(q[1]-p[1])<.23){found=[x,R.y+1.676,z];break;}
  }
  if(found)viewLocal(house.world,found,[look[0],R.y+look[1],look[2]]);
 }
 $('houseKitchen').onclick=()=>houseInteriorView('Kitchen',[-2.55,2.10],[-5.55,1.38,1.23]);
 $('houseBath').onclick=()=>houseInteriorView('Bathroom',[-2.83,4.08],[-6.18,1.27,5.62]);
 $('a11Front').onclick=()=>view(40.3,27.9,g(40.3,27.9)+1.65,25,23.2,4.2);
 $('a10Front').onclick=()=>view(58.4,60.5,g(58.4,60.5)+1.65,73,74,7.4);
 let shopsOpen=true;$('a14Shutters').onclick=()=>{shopsOpen=!shopsOpen;mixed.openShutters(shopsOpen);$('a14Shutters').textContent=shopsOpen?'Close shop shutters':'Open shop shutters';lastFrame=performance.now();request();};
 const entryCivil=createPropIndex([...parking.colliderDescriptors,...access.colliderDescriptors].flatMap(c=>{
  if(!c.vertices?.length||!/COL_A08_(?!ACTIVE_BOUND|wheel_stop)|COL_.*(wall|rail|guard|landing_[wse]_)/i.test(c.id??''))return [];
  let min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
  for(let i=0;i<c.vertices.length;i++){const j=i%3;min[j]=Math.min(min[j],c.vertices[i]);max[j]=Math.max(max[j],c.vertices[i]);}
  if(max[1]-min[1]<.21)return [];
  return [{position:min.map((v,i)=>(v+max[i])*.5),size:min.map((v,i)=>max[i]-v)}];
 }));
 function isExitClear(p){
  const [x,y,z]=p;if(physicsV2){const q=survivalWorld.walk(p,x,z,1.75,{ignoreVehicle:true});return !!q&&Math.abs(q[1]-y)<.21;}if(!streetBroadphase.walk(p)||!entryCivil.walk(p)||!landscape.walk(p))return false;
  if(house.near(x,z)){const q=house.walk(p,y);return !!q&&Math.abs(q[1]-y)<.21;}
  if(x>=60.8&&x<=87.2&&z>=-85.2&&z<=-64.8){const q=mixed.walk(p,y);return !!q&&Math.abs(q[1]-y)<.21&&bakery.walk(q)&&pharmacy.walk(q);}
  if(x>=22&&x<=36&&z>=-83&&z<=-65){const q=apartment.walk(p,y);return !!q&&Math.abs(q[1]-y)<.21;}
  if(x>=55.3&&x<=94.5&&z>=-44.45&&z<=-7.5){const q=park.walk(p,y);return !!q&&Math.abs(q[1]-y)<.21;}
  return true;
 }
 function enterClear(p){return isExitClear(p)&&vehicles.walkClear(p);}
 function findDriverDoor(){
  if(vehicles.active){$('interaction').textContent='Park and exit before inspecting the driver’s door.';return;}
  const p=vehicles.driverApproach(enterClear);
  if(!p){$('interaction').textContent='No clear space by the driver’s door. Use Recover vehicle if needed.';return;}
  showFull();setMode(true,false,true);view(p.eye[0],-p.eye[2],p.eye[1],p.target[0],-p.target[2],p.target[1]);
  $('interaction').textContent='Driver’s door • Press F to enter, or click the scene to walk';
 }
 async function driveToggle(){
  if(vehicles.active){
   const yaw=vehicles.serialize()[vehicles.selected].yaw,p=vehicles.exit(isExitClear);
   release();if(!p){request();return;}
   camera.position.set(...p);controls.target.set(p[0]-3*Math.sin(yaw),p[1],p[2]-3*Math.cos(yaw));camera.lookAt(controls.target);
   setMode(true,false,true);shadowDirty=true;request();return;
  }
  if(!walkMode){$('interaction').textContent='Choose Find driver’s door, then press F to enter.';return;}
  const eye=camera.position.toArray(),valid=()=>!disposed&&walkMode&&Math.hypot(camera.position.x-eye[0],camera.position.y-eye[1],camera.position.z-eye[2])<.12;
  const started=await vehicles.enter(vehicles.selected,{eye,canStand:enterClear,canCommit:valid});if(started){release();unlock();walkMode=false;controls.enabled=false;$('cameraMode').value='orbit';lastFrame=performance.now();request();}
 }
 $('a30Vehicle').onchange=e=>{vehicles.pick(e.target.value);const o=vehicles.items[vehicles.selected].visual.group.position;view(o.x+4.8,-o.z-5.4,o.y+2.9,o.x,-o.z,o.y+.45);};
 $('a30Find').onclick=findDriverDoor;
 $('a30Drive').onclick=()=>driveToggle().catch(e=>{$('interaction').textContent='Vehicle error: '+e.message;});
 $('a30Cam').onclick=()=>{vehicles.command('camera');request();};
 $('a30Doors').onclick=()=>{vehicles.command('driver');vehicles.command('passenger');vehicles.command('rearLeft');vehicles.command('rearRight');lastFrame=performance.now();request();};
 $('a30Recover').onclick=()=>{vehicles.command('reset');shadowDirty=true;request();};
 $('a27Move').onclick=()=>{const a=landscape.pushNearest(camera.position.x,-camera.position.z);$('interaction').textContent=a?'Moved '+a.replaceAll('_',' ').toLowerCase():'Get within reach of a loose box or cart';shadowDirty=!!a;request();};
 $('a28Crack').onclick=()=>{const r=glazing.applyDamage({id:'BAKERY'});$('interaction').textContent='Bakery pane • '+r.status;lastFrame=performance.now();request();};
 $('a28Repair').onclick=()=>{glazing.repair();$('interaction').textContent='Glazing restored';request();};
 $('worldAudio').onclick=()=>changeAudio(!soundOn);
 $('worldSave').onclick=()=>{try{makeStore().save();$('interaction').textContent='District saved on this browser';}catch(e){$('interaction').textContent='Save unavailable: '+e.message;}};
 $('worldLoad').onclick=()=>{if(vehicles.active){$('interaction').textContent='Park and exit before loading a saved world.';return;}try{if(!makeStore().load()){$('interaction').textContent='No saved district on this browser';return;}
  $('lighting').value=worldClock.preset;applyLighting();$('rain').value=String(wetModel.rain);$('wet').value=String(wetModel.wetness);$('a20Feeder').textContent=electric.feeder?'Feeder off':'Feeder on';
  bakeryLight.intensity=bakery.state.power?31:0;pharmacyLight.intensity=pharmacy.state.power?40:0;weather(wetModel.wetness);shadowDirty=true;streetPoolKey='';
  $('interaction').textContent='District restored';request();}catch(e){$('interaction').textContent='Load failed: '+e.message;}};
 $('a20Feeder').onclick=()=>{electric.setFeeder(!electric.feeder);$('a20Feeder').textContent=electric.feeder?'Feeder off':'Feeder on';crossing.setPower(electric.live('street'));streetPoolKey='';litFloor=-999;
  bakery.setPower(bakeryWanted&&electric.live('retail'));bakeryLight.intensity=bakery.state.power?31:0;pharmacy.setPower(pharmacyWanted&&electric.live('retail'));pharmacyLight.intensity=pharmacy.state.power?40:0;request();};
 $('a22Cross').onclick=()=>{const accepted=crossing.request();$('interaction').textContent=accepted?'Crossing queued • wait for walk':'Signal power is off';if(accepted)audioWorld.crossing();if(accepted&&!$('animate').checked){$('animate').checked=true;$('animate').onchange();}request();};
 $('a16Pharmacy').onclick=()=>{const p=mixed.worldPoint(-6.81,1.65,-8.14),t=mixed.worldPoint(-6.80,1.30,1.15);view(p[0],-p[2],p[1],t[0],-t[2],t[1]);};
 $('a16Power').onclick=()=>{pharmacyWanted=!pharmacyWanted;pharmacy.setPower(pharmacyWanted&&electric.live('retail'));pharmacyLight.intensity=pharmacy.state.power?40:0;$('interaction').textContent='Pharmacy lights and cross '+(pharmacy.state.power?'on':'off');request();};
 $('a16Cabinet').onclick=()=>{pharmacy.toggleCabinet();lastFrame=performance.now();request();};
 $('a16Lock').onclick=()=>{const d=mixed.doorMeshes.get('PHARMACY').drive;if(d.lock(!d.locked)){$('a16Lock').textContent=d.locked?'Unlock pharmacy door':'Lock pharmacy door';$('interaction').textContent=d.locked?'Pharmacy door locked':'Pharmacy door unlocked';}else $('interaction').textContent='Close the pharmacy door before locking';request();};
 $('a15Bakery').onclick=()=>{const p=mixed.worldPoint(3.1,1.65,-7.8),t=mixed.worldPoint(6.5,1.40,-4.1);view(p[0],-p[2],p[1],t[0],-t[2],t[1]);};
 $('a15Power').onclick=()=>{bakeryWanted=!bakeryWanted;bakery.setPower(bakeryWanted&&electric.live('retail'));bakeryLight.intensity=bakery.state.power?31:0;$('interaction').textContent='Ridgeway Bakery lights '+(bakery.state.power?'on':'off');request();};
 $('a15Drawer').onclick=()=>{bakery.toggleDrawer();lastFrame=performance.now();request();};
 $('a10Lobby').onclick=()=>view(58.8,77.35,g(58.8,77.35)+1.65,66,77.35,4.08);
 $('aptFront').onclick=()=>{showFull();view(48,59,g(48,59)+1.65,29,74,7.5)};
 $('aptRear').onclick=()=>{showFull();view(13,90,7,28,75,8.5)};
 $('aptLobby').onclick=()=>{showFull();aptView(12,1.2,.012,5,2.5,1.45)};
 $('aptStairs').onclick=()=>{showFull();aptView(2.0,10.75,3.208,2.0,4.0,5.05)};
 $('aptDwelling').onclick=()=>{showFull();aptView(6.7,4.25,3.208,5.26,6.85,4.2)}; $('aptBedroom').onclick=()=>{showFull();aptView(6.95,8.15,3.208,7.28,10.23,4.1)}; $('aptDining').onclick=()=>{showFull();aptView(10.1,4.3,3.208,11.7,6.35,4.2)}; $('aptKitchen').onclick=()=>{showFull();aptView(7.20,5.35,3.208,8.49,5.35,4.25)};
 $('cutaway').onchange=e=>{apartment.setCutaway(+e.target.value);shadowDirty=true;request()};
 // Match the gatehouse's centre-ray E interaction and orbit double-click. Locked doors remain targets, but cannot open.
 const interactionRay=new THREE.Raycaster(),ndc=new THREE.Vector2();let selectedAction=null;
 const doorTargets=apartment.model.doors.map(d=>({id:d.id,d,box:IC.doorBox(d),label:d.id==='ENTRY'?'Lobby entrance':d.id==='UNIT_1_A'?'Dwelling U101':d.id==='BEDROOM'?'Bedroom door':d.id.replaceAll('_',' ')}));
 const a17Intercom={id:'A17_INTERCOM',kind:'a17Intercom',level:0,label:'Lobby intercom',maxDistance:1.45,box:{x:13.26,y:1.39,z:.309,w:.162,h:.26,d:.10}};
 const curtainTargets=(apartment.model.curtains||[]).map(c=>{const mid=(c.a+c.b)/2,cy=c.y+c.h/2,offset=.34*c.inDir;return {id:c.id,kind:'curtain',level:c.level,label:'Curtains',maxDistance:1.35,box:{x:c.axis==='x'?mid:c.at+offset,y:cy,z:c.axis==='x'?c.at+offset:mid,w:c.axis==='x'?(c.b-c.a+.06):.12,h:c.h+.10,d:c.axis==='x'?.12:(c.b-c.a+.06)}}});
 // Wall-mounted light switches: the gatehouse's light action adapted to apartment floors.
 const switchGeometry=new THREE.BoxGeometry(.085,.12,.023),rockerGeometry=new THREE.BoxGeometry(.035,.055,.014),switchMaterial=new THREE.MeshStandardMaterial({color:0xe4e1d8,roughness:.65}),rockerMaterial=new THREE.MeshStandardMaterial({color:0x606360,roughness:.55});const switchTargets=[];
 for(let level=0;level<4;level++){const parent=apartment.group.getObjectByName('VIS_LEVEL_'+level);let plate=new THREE.Mesh(switchGeometry,switchMaterial),rocker=new THREE.Mesh(rockerGeometry,rockerMaterial);plate.name='INTERACT_LIGHT_'+level;plate.position.set(11.82,level*3.2+1.3,3.217);rocker.position.set(0,0,-.017);plate.add(rocker);parent.add(plate);switchTargets.push({id:'LIGHT_'+level,kind:'light',level,label:level===0?'Lobby lights':'Floor '+level+' lights',maxDistance:1.75,box:{x:11.82,y:level*3.2+1.3,z:3.20,w:.085,h:.12,d:.05}});}
 function visibleLevel(level){return +$('cutaway').value<0||level<=+$('cutaway').value;}
 function pick(x=0,y=0){camera.updateMatrixWorld(true);interactionRay.setFromCamera(ndc.set(x,y),camera);if(survival?.active()){const p=survival.position();interactionRay.ray.origin.set(p[0],p[1]+(survival.crouching?1.2:1.64),p[2]);if(x===0&&y===0)interactionRay.ray.direction.set(...IC.direction(lookYaw,lookPitch));}
 const waterTarget=walkMode?landscape.nature.pickWater(interactionRay.ray,2.6):null;if(waterTarget){selectedAction=waterTarget;$('aim').textContent='E • Touch water';return waterTarget;}
 const houseAction=house.pick(interactionRay,walkMode?2.65:45);
 if(houseAction){selectedAction={kind:'houseAction',action:houseAction,label:houseAction.label};$('aim').textContent='E • '+houseAction.label;return selectedAction;}
 const mxDistance=walkMode?2.65:45,mxX=interactionRay.ray.origin.x,mxN=-interactionRay.ray.origin.z;
 if(mxX>54&&mxX<92&&mxN>56&&mxN<90){
  interactionRay.far=mxDistance;
  const sw=mixed.pickFloorSwitch(interactionRay,1.72);
  if(sw){selectedAction={kind:'mixedFloorSwitch',level:sw.level,label:sw.label};$('aim').textContent='E • '+sw.label+(sw.enabled?' • Switch off':' • Switch on');return selectedAction;}
  const all=[...mixed.doorMeshes.values(),...mixed.balconyMeshes.values()];
  const hit=interactionRay.intersectObjects(all.map(t=>t.hinge),true)[0];
  if(hit){
   const w=interactionRay.intersectObjects(mixed.group.children.filter(o=>o.isMesh&&o.visible),false)[0];
   if(!w||w.distance>=hit.distance-.012){
    const q=all.find(t=>t.hinge===hit.object.parent);
    if(q){
     const label=({BAKERY:'Ridgeway Bakery',PHARMACY:'Hillview Pharmacy',LOBBY:'Residential lobby',L1_SOUTH_WEST:'Living room',L1_SOUTH_EAST:'Bedroom',L1_NORTH_WEST:'Study',L1_NORTH_EAST:'Reading area',L2_SOUTH_WEST:'Main Reading Room',L2_SOUTH_EAST:'Shared Workspace',L2_NORTH_WEST:'Quiet Individual Study',L2_NORTH_EAST:'Rear Reference Nook'})[q.d.id]??'Balcony sliding door';
     selectedAction={kind:'mixedDoor',id:q.d.id,label};
     $('aim').textContent='E • '+label+(q.target?' • Close':' • Open');return selectedAction;
    }
   }
  }
 }
 const o=APC.toLocal(...interactionRay.ray.origin.toArray()),v=interactionRay.ray.direction,dirLocal=[v.z,v.y,-v.x],max=walkMode?2.6:160;interactionRay.far=max;let targets=[],apartmentMatricesCurrent=false;for(let t of doorTargets){if(!visibleLevel(t.d.level))continue;let dynamic=apartment.doorMap.get(t.id);if(dynamic&&Math.abs(dynamic.angle)>.02&&Math.hypot(o[0]-t.box.x,o[1]-t.box.y,o[2]-t.box.z)<max+2){if(!apartmentMatricesCurrent){apartment.group.updateMatrixWorld(true);apartmentMatricesCurrent=true;}let h=interactionRay.intersectObjects(dynamic.leaves.map(l=>l.hinge),true)[0];if(h)targets.push({...t,distance:h.distance});
 }else targets.push(t);}targets.push(...curtainTargets.filter(t=>visibleLevel(t.level)));targets.push(...switchTargets.filter(t=>visibleLevel(t.level)),a17Intercom);selectedAction=IC.selectTarget(o,dirLocal,targets,apartment.model.colliders.filter(b=>visibleLevel(b.level)),max);let t=selectedAction;if(!t){const feet=survival?.active()?survival.position():walkMode?[camera.position.x,camera.position.y-1.65,camera.position.z]:null;const plant=feet&&!vehicles.active&&vegetationInteraction?.pick(interactionRay.ray,feet);if(plant&&!(survival?.active()&&survival.hasPriorityInteraction())){selectedAction=plant;{const view=survival?.active()?survival.vegetationPrompt(plant):null;const label=view?view.text:'E • Inspect '+plant.label+' • '+plant.distance.toFixed(2)+' m';if($('aim').textContent!==label)$('aim').textContent=label;}return plant;}$('aim').textContent='';return t;}if(t.kind==='a17Intercom'){$('aim').textContent='E • Lobby intercom';return t;}if(t.kind==='light'){$('aim').textContent='E • '+t.label+(floorPower[t.level]?' • Switch off':' • Switch on');return t;}if(t.kind==='curtain'){let c=apartment.curtainMap.get(t.id);$('aim').textContent='E • Curtains • '+((c?.target??0)>.5?'Close':'Open');return t;}let door=apartment.doorMap.get(t.id),open=door?.target>0;if(door?.locked)$('aim').textContent='E • '+t.label+' • Crowbar '+door.breachProgress+'/'+door.breachHits;else $('aim').textContent='E • '+t.label+(open?' • Close':' • Open');return t;}
 function inspectVegetation(t){const fresh=pick();if(fresh?.kind!=='vegetationInspect'||fresh.id!==t.id)return {ok:false,reason:'Plant no longer reachable or selected'};const feet=survival?.active()?survival.position():[camera.position.x,camera.position.y-1.65,camera.position.z];return vegetationInteraction.inspect(t.id,interactionRay.ray,feet);}
 function interact(t=selectedAction){
 if(t?.kind==='vegetationInspect'){const r=inspectVegetation(t);$('interaction').textContent=r.message??r.reason;request();return;}
 if(t?.kind==='natureWater'){if(landscape.nature.impulse(t.point[0],t.point[2],.28)){$('interaction').textContent='Water ripples';request();}return;}
 if(t?.kind==='mixedFloorSwitch'){
  const p=mixed.toggleFloorSwitch(t.level);audioWorld.switchClick();
  if(p){$('interaction').textContent='Mixed-use floor '+p.level+' • switch '+(p.enabled?'on':'off')+(!p.feed?' • feeder is off':'');}
  lastFrame=performance.now();request();return;
 }
 if(t)audioWorld.door();if(t?.kind==='houseAction'){$('interaction').textContent=t.label+': '+t.action.run();shadowDirty=true;lastFrame=performance.now();request();return;}if(t?.kind==='mixedDoor'){if(!mixed.toggleDoor(t.id)){$('interaction').textContent=t.label+' • locked';return;}$('interaction').textContent=t.label+(mixed.doorOpening(t.id)?' • opening':' • closing');lastFrame=performance.now();request();return;}if(!t){$('interaction').textContent='Aim at an interactive object';return;}if(t.kind==='a17Intercom'){$('interaction').textContent='Lobby intercom • no connection';request();return;}if(t.kind==='light'){floorPower[t.level]=!floorPower[t.level];apartment.setFloorPower(t.level,floorPower[t.level]);litFloor=-999;lightInterior();$('interaction').textContent=t.label+(floorPower[t.level]?' • on':' • off');pick();request();return;}if(t.kind==='curtain'){let c=apartment.curtainMap.get(t.id);apartment.toggleCurtain(t.id);$('interaction').textContent='Curtains • '+((c?.target??0)>.5?'opening':'closing');lastFrame=performance.now();request();return;}let o=apartment.doorMap.get(t.id);if(!o)return;if(o.locked){let hit=apartment.strikeDoor(t.id,1);$('interaction').textContent=hit.broken?`${t.label} • crowbar breach complete (${hit.hits}/${hit.hits})`:`${t.label} • crowbar hit ${hit.progress}/${hit.hits}`;lastFrame=performance.now();pick();request();return;}if(o.target>0){const [u,y,z]=APC.toLocal(camera.position.x,camera.position.y-1.65,camera.position.z);let b=t.box;if(Math.hypot(u-b.x,z-b.z)<Math.max(.7,t.d.width*.5+.28)&&Math.abs(y-t.d.y)<1.8){$('interaction').textContent='Move clear of the door before closing';return;}}const opening=o.target===0;apartment.setDoor(t.id,opening);$('interaction').textContent=t.label+(opening?' • opening':' • closing');lastFrame=performance.now();request();}
 $('interactDoor').onclick=()=>interact(pick());canvas.addEventListener('dblclick',e=>{if(walkMode)return;const r=canvas.getBoundingClientRect();interact(pick((e.clientX-r.left)/r.width*2-1,1-(e.clientY-r.top)/r.height*2));});
 $('routeQA').onclick=()=>{apartment.setDoor('ENTRY',true);apartment.setDoor('UNIT_1_A',true);$('interaction').textContent='Entry and U101 open. Press E on locked doors to use the crowbar.';lastFrame=performance.now();request();};
 $('parking').onclick=()=>view(27,84,12,20,93,3);$('driveway').onclick=()=>view(41,22,6.5,34,22,1);$('fence').onclick=()=>view(15,92.8,g(15,92.8)+1.4,15,96,3.4);$('ramp').onclick=()=>view(76.2,54.8,g(76.2,54.8)+1.65,73,59,2.55);$('curb').onclick=()=>view(52.9,47.1,g(52.9,47.1)+1.15,54,46,1.8);$('grate').onclick=()=>view(48.15,35.35,g(48.15,35.35)+.95,46.975,36.35,g(46.975,36.35));$('plan').onclick=()=>view(50,50.1,245,50,50,0);
 function weather(w){let state={wetness:w,rain:+$('rain').value};for(let a of assets)a.setWeather?.(state);vehicles.setWetness(w);request();} $('wet').oninput=e=>{wetModel.setWet(+e.target.value);request();};$('age').oninput=e=>{assets.forEach(a=>a.setAge?.(+e.target.value));request()};$('rain').oninput=e=>{wetModel.setRain(+e.target.value);request();};$('clog').oninput=e=>{for(let id of Object.keys(drain.state.basins))drain.setClog(id,+e.target.value/100);request()};$('advance').onclick=()=>{drain.update(60);request()};$('phase').oninput=e=>{junction.setSignalTime(+e.target.value);request()};$('power').onchange=e=>{electric.setBranch('street',e.target.checked);crossing.setPower(electric.live('street'));streetPoolKey='';request()};$('quality').onchange=quality;$('lighting').onchange=applyLighting;$('backdrop').onchange=()=>{mountBackdrop();request()};
 let timer=null;function sim(){let now=performance.now();if(!lastSim)lastSim=now;simAcc+=Math.min(.20,(now-lastSim)/1000);lastSim=now;while(simAcc>=1/30){crossing.sync(1/30);drain.update(1/30);simAcc-=1/30;}request();}$('animate').onchange=e=>{if(timer)clearInterval(timer);timer=null;lastSim=simAcc=0;if(e.target.checked)timer=setInterval(sim,1000/30);};
 // Route proxies: exact A08 dimensional envelopes, no physics claims. Only rebuild on inspection change.
 const P=globalThis.HZ100A08,L=globalThis.HZ100A08Layout,carGroup=new THREE.Group(),carMats=new Map(),routes=P.routes();scene.add(carGroup);let selected=routes[0],index=selected.poses.length-1,doors=false;function clearCars(){for(let m of [...carGroup.children]){m.geometry.dispose();m.removeFromParent();}}
 function refreshCars(follow=false){clearCars();let pose=selected.poses[index];if($('cars').checked){let batches=new Map();for(let p of [...(selected.id==='NW_P2'&&streetFixtures.group.userData.hvrWreckPlaced?[]:P.proxy(pose,doors)),...L.bays.filter(b=>b.id!==selected.id&&!(b.id==='NW_P2'&&streetFixtures.group.userData.hvrWreckPlaced)).flatMap(b=>P.proxy(b,false))]){if(!batches.has(p.mat))batches.set(p.mat,{p:[],i:[]});let b=batches.get(p.mat),off=b.p.length/3;for(let i=0;i<p.positions.length;i+=3)b.p.push(p.positions[i],p.positions[i+1],-p.positions[i+2]);b.i.push(...p.indices.map(v=>v+off));}for(let [k,b] of batches){let m=carMats.get(k);if(!m){m=new THREE.MeshStandardMaterial({color:new THREE.Color().setRGB(...P.colors[k],THREE.SRGBColorSpace),roughness:k==='body'?.32:k==='glass'?.18:.7,metalness:k==='body'?.35:0,side:THREE.DoubleSide});carMats.set(k,m);}let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(b.p,3));g.setIndex(b.i);let flat=g.toNonIndexed();g.dispose();flat.computeVertexNormals();let mesh=new THREE.Mesh(flat,m);mesh.castShadow=mesh.receiveShadow=true;carGroup.add(mesh);}}if(follow)view(pose.x+5.2,pose.n-7,g(pose.x,pose.n)+5.6,pose.x,pose.n,g(pose.x,pose.n)+.6);shadowDirty=true;request();}
 function seek(i,follow=true){index=Math.max(0,Math.min(selected.poses.length-1,i));$('routePos').value=index;doors=false;refreshCars(follow);}function choose(){selected=routes.find(r=>r.id===$('route').value);$('routePos').max=selected.poses.length-1;seek(selected.poses.length-1);}$('route').onchange=choose;let seekTimer=null,pendingIndex=0;$('routePos').onpointerdown=()=>{sliderMoving=true;request()};$('routePos').onpointerup=$('routePos').onpointercancel=()=>{sliderMoving=false;request()};$('routePos').oninput=e=>{pendingIndex=+e.target.value;if(seekTimer===null)seekTimer=setTimeout(()=>{seekTimer=null;seek(pendingIndex)},80)};$('routePos').onchange=e=>{sliderMoving=false;if(seekTimer!==null)clearTimeout(seekTimer);seekTimer=null;seek(+e.target.value)};$('forward').onclick=()=>seek(index+20);$('reverse').onclick=()=>seek(index-20);$('recover').onclick=()=>seek(0);$('doors').onclick=()=>{index=selected.poses.length-1;$('routePos').value=index;doors=!doors;refreshCars(true)};$('cars').onchange=()=>refreshCars();
 function key(e){if(e.code==='F9'&&!e.repeat&&survival?.developer()&&!vehicles.active&&!bench){e.preventDefault();openHvrLocator();return;}if(survival&&!bench&&!vehicles.active&&survival.key(e))return;if(bench){if(e.code==='Escape')endBench(true);return;}if(e.code==='Escape'){if(vehicles.active){driveToggle().catch(e=>{$('interaction').textContent=e.message;});return;}release();unlock();return;}
 if(!['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)){
  if(e.code==='KeyF'&&!e.repeat){if(vehicles.active||walkMode)driveToggle().catch(e=>{$('interaction').textContent=e.message});return;}
  if(vehicles.active){
   if(!e.repeat){const cmd={KeyC:'camera',KeyL:'lights',KeyJ:'ignition',KeyV:'wipers',KeyO:'hood',KeyG:'trunk',KeyR:'reset',KeyH:'horn',KeyP:'repair',BracketLeft:'leftSignal',BracketRight:'rightSignal',KeyB:'hazards'}[e.code];if(cmd){if(cmd==='horn'){audioWorld.horn();wildlife?.hear(vehicles.items[vehicles.selected].visual.group.position.toArray(),18);}else vehicles.command(cmd);request();return;}}
   if(['KeyW','KeyA','KeyS','KeyD','Space'].includes(e.code)){keys.add(e.code);e.preventDefault();request();}
   return;
  }
 }if(['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName))return;if((e.code==='KeyH'||e.code==='KeyU')&&!e.repeat){document.body.classList.toggle('hide-panel');return;}if(!walkMode||document.pointerLockElement!==canvas)return;if(e.code==='KeyE'&&!e.repeat){e.preventDefault();interact(pick());return;}if(!['KeyW','KeyS','KeyA','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft'].includes(e.code))return;e.preventDefault();if(!keys.has(e.code)){keys.add(e.code);request();}}function keyup(e){if(keys.delete(e.code))request();}function release(){keys.clear();playerMotion.reset();velocityF=velocityS=0;pointerMoving=sliderMoving=false;walkDrag=null;request();}function visibility(){frameGovernor.reset();acceptance?.pause();lastFrame=0;if(document.hidden){release();unlock();}else request();}addEventListener('keydown',key);addEventListener('keyup',keyup);addEventListener('blur',release);document.addEventListener('visibilitychange',visibility);
 // Shared swept foot placement for the survival player and infected.
 const inMixed=(x,z)=>x>=60.8&&x<=87.2&&z>=-85.2&&z<=-64.8;
 const inApartment=(x,z)=>x>=22&&x<=36&&z>=-83&&z<=-65;
 const inPark=(x,z)=>x>=55.3&&x<=94.5&&z>=-44.45&&z<=-7.5;
 markBoot('collisionStart');const roomBoxes=[];
 const addBox=(id,p,size,yaw=0,opaque=true)=>{
  if(p?.every(Number.isFinite)&&size?.every(v=>Number.isFinite(v)&&v>0))roomBoxes.push(cameraBox(id,p,size,yaw,opaque));
 };
 for(const c of apartment.colliderDescriptors)addBox(c.id,c.center,c.halfExtents.map(v=>v*2),0,!c.id.startsWith('COL_A09_window_'));
 for(const c of [...mixed.colliderDescriptors,...bakery.colliderDescriptors,...pharmacy.colliderDescriptors]){
  addBox(c.id,mixed.worldPoint(...c.position),c.size,(c.yaw??0)+Math.PI);
 }
 for(const c of house.colliderDescriptors)addBox(c.id,house.world(...c.center),c.halfExtents.map(v=>v*2),-Math.PI/2);
 for(const c of [...streetFixtures.colliderDescriptors,...landscape.colliderDescriptors])addBox(c.id,c.position,c.size);
 for(const t of mixed.model.treads)addBox('mixed stair',mixed.worldPoint(t.x,t.y-t.thickness/2,t.z),[t.w,t.thickness,t.d]);
 for(const t of mixed.model.stairLandings)addBox('mixed landing',mixed.worldPoint(t.x,t.y-t.thickness/2,t.z),[t.w,t.thickness,t.d]);
 // Slabs preserve the authored stair aperture. Split the rectangular portion
 // into strips on its sides so the cast can pass into the stairwell itself.
 const shaft=mixed.model.shaft;
 for(const floor of mixed.model.floors){
  const poly=floor.p;if(!Array.isArray(poly)||poly.length<3)continue;
  const xs=poly.map(v=>v[0]),zs=poly.map(v=>v[1]);
  const loX=Math.min(...xs),hiX=Math.max(...xs),loZ=Math.min(...zs),hiZ=Math.max(...zs);
  const strips=floor.holes?.length&&shaft?[
   [loX,shaft.x0,loZ,hiZ],[shaft.x1,hiX,loZ,hiZ],
   [shaft.x0,shaft.x1,loZ,shaft.z0],[shaft.x0,shaft.x1,shaft.z1,hiZ],
  ]:[[loX,hiX,loZ,hiZ]];
  for(const [a,b,c,d] of strips)addBox('mixed slab',mixed.worldPoint((a+b)/2,floor.y+floor.h*.5,(c+d)/2),[b-a,floor.h,d-c]);
 }
 const doorSources=[];
 for(const [id,{d,root,leaves}] of apartment.doorMap)for(const l of leaves){
  const width=d.width/leaves.length-.018;
  doorSources.push({id,origin:root.getWorldPosition(new THREE.Vector3()),object:l.hinge,center:[l.sign*width/2,d.h/2,0],size:[width,d.h,.075],opaque:!d.glass});
 }
 for(const [id,{hinge,d}] of mixed.doorMeshes){
  doorSources.push({id,origin:hinge.getWorldPosition(new THREE.Vector3()),object:hinge,center:[d.width/2,d.height/2,0],size:[d.width,d.height,.073],opaque:!!d.interior,vehicleStructure:d.y<2.5});
 }
 for(const [id,{mount,d,roller}] of mixed.shutters){
  doorSources.push({id:id+' shutter',origin:mount.getWorldPosition(new THREE.Vector3()),object:mount,opaque:true,vehicleStructure:true,
    shutter:()=>({remaining:d.height-roller.progress,bottom:roller.progress,width:d.width})});
 }
 for(const d of house.model.moves.filter(m=>m.collider)){
  const {w,h,d:depth}=d.collider;
  doorSources.push({id:d.name,origin:d.root.getWorldPosition(new THREE.Vector3()),object:d.root,center:[w/2,h/2,0],size:[w,h,depth],opaque:true});
 }
 const testPoint=new THREE.Vector3(),testAngles=new THREE.Euler(0,0,0,'YXZ'),testQuat=new THREE.Quaternion();
 const dynamicBoxes=(x,z,reach)=>{
  const result=[];
  for(const [sourceIndex,source] of doorSources.entries()){
   if(Math.abs(source.origin.x-x)>reach+3||Math.abs(source.origin.z-z)>reach+3)continue;
   let center=source.center,size=source.size;
   if(source.shutter){
    const {remaining,bottom,width}=source.shutter();
    if(remaining<.035)continue;
    center=[width/2,bottom+remaining/2,.005];size=[width,remaining,.065];
   }
   const p=source.object.localToWorld(testPoint.set(...center)).toArray();
   source.object.getWorldQuaternion(testQuat);
   testAngles.setFromQuaternion(testQuat,'YXZ');
   result.push({...cameraBox(source.id,p,size,testAngles.y,source.opaque),vehicleStructure:!!source.vehicleStructure,sourceKey:source.id+':'+sourceIndex});
  }
  return result;
 };
 const cameraVolume=createVolumeIndex(roomBoxes,dynamicBoxes);markBoot('cameraCollisionIndexReady');
 const debugCollision=perfFlags.get('physicsDebug')==='on',debugRoot=new THREE.Group();debugRoot.name='PHYSICS_DEBUG_ONLY';debugRoot.visible=debugCollision;if(debugCollision)scene.add(debugRoot);
 const debugBoxGeo=debugCollision?new THREE.BoxGeometry(1,1,1):null,debugBoxMat=debugCollision?new THREE.MeshBasicMaterial({color:0xffa642,wireframe:true,depthTest:false,transparent:true,opacity:.55}):null,debugCapsuleGeo=debugCollision?new THREE.CapsuleGeometry(.28,1.19,4,12):null,debugCapsuleMat=debugCollision?new THREE.MeshBasicMaterial({color:0x47ee99,wireframe:true,depthTest:false}):null,debugPointGeo=debugCollision?new THREE.SphereGeometry(.045,6,4):null,debugPointMat=debugCollision?new THREE.MeshBasicMaterial({color:0xff4455,depthTest:false}):null;const debugMeshes=[];let debugCapsule=null,debugPoint=null,debugText=null,debugAt=-Infinity;
 if(debugCollision){debugCapsule=new THREE.Mesh(debugCapsuleGeo,debugCapsuleMat);debugPoint=new THREE.Mesh(debugPointGeo,debugPointMat);debugRoot.add(debugCapsule,debugPoint);debugText=document.createElement('pre');Object.assign(debugText.style,{position:'fixed',left:'10px',top:'70px',zIndex:20,pointerEvents:'none',background:'#152020dd',color:'#c8ffd8',padding:'8px',fontSize:'11px'});document.body.append(debugText);}
 function updateCollisionDebug(now){if(!debugCollision||now-debugAt<100)return;debugAt=now;const p=survival?.simulationActive()?survival.position():[camera.position.x,camera.position.y-1.65,camera.position.z],m=survival?.qa.motion(),height=survival?.crouching?1.46:1.75;debugCapsule.position.set(p[0],p[1]+height/2,p[2]);debugCapsule.scale.y=height/1.75;const rows=[...roomBoxes.filter(b=>Math.hypot(b.p[0]-p[0],b.p[2]-p[2])<8&&Math.abs(b.p[1]-p[1])<3),...dynamicBoxes(p[0],p[2],8)].slice(0,180);for(let i=0;i<rows.length;i++){const b=rows[i];let o=debugMeshes[i];if(!o){o=new THREE.Mesh(debugBoxGeo,debugBoxMat);debugMeshes.push(o);debugRoot.add(o);}o.visible=true;o.position.set(...b.p);o.scale.set(...b.half.map(v=>v*2));o.rotation.y=Math.atan2(b.s,b.c);}for(let i=rows.length;i<debugMeshes.length;i++)debugMeshes[i].visible=false;const rejected=m?.traversal?.lastRejected;debugPoint.visible=!!rejected;if(rejected)debugPoint.position.set(rejected[0],rejected[1]+.05,rejected[2]);debugText.textContent=['PHYSICS DEBUG | capsule 0.56 × '+height.toFixed(2)+' m','Grounded: '+(m?.grounded??'unknown')+' | support: '+survivalWorld.supportName(p),'Orange: nearby camera/combat query bounds (not all walk colliders)','Red: rejected candidate, not exact contact manifold','Queries: '+(m?.traversal?.queries??0)+' | slides: '+(m?.traversal?.slides??0),'Vehicle: '+JSON.stringify(vehicles.physicsStats())].join('\n');}
 let motionQueries=0;
 const apartmentLink=apartment.model.path.map(point=>APC.toWorld(...point));
 const mixedLink=mixed.model.stairLevels.flatMap(q=>[
  mixed.worldPoint(.01,Math.max(.02,q.from),2.77),mixed.worldPoint(.01,(q.from+q.to)/2,7.16),
  mixed.worldPoint(-2,(q.from+q.to)/2,7.16),mixed.worldPoint(-2,q.to,2.77),
 ]);
 const survivalWorld={
  safe:APC.toWorld(6.7,3.208,4.25),
  labAnchor:[43.55,g(43.55,58.1),-58.1],
  pharmacy:mixed.worldPoint(-6.60,.02,-9.37),
  bakery:mixed.worldPoint(1.90,.02,-9.37),
  loot:[
   {id:'u101-water',item:'water',count:1,pos:APC.toWorld(6.65,3.242,4.73)},
   {id:'u101-crowbar',item:'crowbar',count:1,pos:APC.toWorld(6.29,3.25,4.46)},
   {id:'u101-flashlight',item:'flashlight',count:1,pos:APC.toWorld(7.32,3.26,4.50)},
   {id:'u101-backpack',item:'backpack',count:1,pos:APC.toWorld(6.64,3.43,5.38)},
   {id:'lobby-batteries',item:'battery',count:2,pos:APC.toWorld(10.72,.058,1.48)},
   {id:'pharmacy-medicine',item:'medicine',count:2,pos:mixed.worldPoint(-6.69,.09,-6.72)},
   {id:'bakery-food',item:'food',count:2,pos:mixed.worldPoint(1.94,.063,-6.43)},
   {id:'park-water',item:'water',count:2,pos:[55.02,g(55.02,39.9)+.03,-39.9]},
  ],
  spawnPoints:[[37,73],[44,79],[49,66],[53,57],[51,48],[57,39],[64,47],[73,55],[79,63],[82,58],
   [94,68],[86,84],[73,86],[48,90],[25,92],[44,20],[41,35],[49,29],[57,75],[79,47],
   [57,13],[29,29],[100,53]].map(([x,n])=>[x,g(x,n),-n]).concat([
   mixed.worldPoint(-6.61,7,-.31),mixed.worldPoint(.01,.02,3.02)]),
  walk(p,x,z,height=1.75,{ignoreVehicle=false}={}){
   motionQueries++;
   if(x<-74.5||x>174.5||z<-174.5||z>74.5)return null;
   const candidate=[x,p[1],z],ground=g(x,-z);
   if(!physicsV2&&(!streetBroadphase.walk(candidate)||!entryCivil.walk(candidate)||!landscape.walk(candidate)||!vehicles.walkClear(candidate)))return null;
   let next;
   if(house.near(x,z)||house.near(p[0],p[2]))next=house.walk(candidate,ground,height);
   else if(inMixed(x,z)||inMixed(p[0],p[2])){
    next=mixed.walk(candidate,ground,height);if(next&&next[1]<mixed.pad+3.4&&(!bakery.walk(next)||!pharmacy.walk(next)))return null;
   }else if(inPark(x,z)||inPark(p[0],p[2]))next=park.walk(candidate,ground);
   else if(inApartment(x,z)||inApartment(p[0],p[2]))next=apartment.walk(candidate,ground,height);
   else{if(physicsV2){const civil=(a,b)=>a>=0&&a<=100&&b>=0&&b<=100&&(globalThis.HZ100A05.zone(a,b)!==null||globalThis.HZ100A07Layout.zone(a,b)!==null||globalThis.HZ100A08Layout.zone(a,b)!==null);if(!civil(x,-z)&&!civil(p[0],-p[2])&&!terrainGradeAllowed(g,p,x,z))return null;}next=[x,ground,z];}
   if(physicsV2&&next&&(!streetBroadphase.walk(next,height)||!entryCivil.walk(next,height)||!landscape.walk(next)||!ignoreVehicle&&!vehicles.walkClear(next,height)))return null;
   return next&&Math.abs(next[1]-p[1])<=.24?next:null;
  },
  spawn(p){
   for(const [x,z] of [[0,0],[.4,0],[-.4,0],[0,.4],[0,-.4],[.8,.65],[-.8,.65],[.8,-.65],[-.8,-.65],[1.6,0],[-1.6,0],[0,1.6],[0,-1.6]]){
    const q=this.walk(p,p[0]+x,p[2]+z);
    if(q)return q;
   }
   return null;
  },
  lootVisible(p,target){
   const span=Math.hypot(target[0]-p[0],target[2]-p[2]),floor=p[1];
   let q=p;const parts=Math.ceil(Math.max(0,span-.23)/.17);
   for(let i=1;i<parts;i++){
    const t=i/Math.max(1,parts);
    q=this.walk(q,p[0]+(target[0]-p[0])*t,p[2]+(target[2]-p[2])*t);
    if(!q||Math.abs(q[1]-floor)>.4)return false;
   }
   return true;
  },
  get queries(){return motionQueries;},
  combatSweep(a,b,r=0){return cameraVolume.sweep(a,[b[0]-a[0],b[1]-a[1],b[2]-a[2]],r,false);},
  cameraSweep(eye,offset){
   return cameraVolume.sweep([eye.x,eye.y,eye.z],[offset.x,offset.y,offset.z],.16);
  },
  lineOfSight(from,to){
   const eye=[from[0],from[1]+1.55,from[2]];
   const ray=[to[0]-eye[0],to[1]+1.5-eye[1],to[2]-eye[2]];
   return cameraVolume.sweep(eye,ray,0,true).fraction>=.999;
  },
  routeLinks(from,to){
   if(Math.abs(from[1]-to[1])<.62)return null;
   if(inApartment(from[0],from[2])&&inApartment(to[0],to[2]))return apartmentLink;
   if(inMixed(from[0],from[2])&&inMixed(to[0],to[2]))return mixedLink;
   return null;
  },
  supportName(p){return cameraVolume.sweep([p[0],p[1]+.075,p[2]],[0,-.21,0],0,true).id??'terrain or open support';},
  footSupport(p,x,z){return this.walk(p,x,z)?.[1]??p[1];},footSupportExact(p,x,z){return this.walk(p,x,z)?.[1]??null;},
  headroom(p){
   const hit=cameraVolume.sweep([p[0],p[1]+1.66,p[2]],[0,1.10,0],.09);
   return Math.max(0,Math.min(1,hit.fraction*1.10-.012));
  },
  weather:()=>({rain:wetModel.rain,night:worldClock.artificialLights}),
  glass(p,face){
   if(!inMixed(p[0],p[2]))return false;
   const origin=new THREE.Vector3(p[0],p[1]+1.45,p[2]);const r=new THREE.Raycaster(origin,new THREE.Vector3(face[0],0,face[1]),0,1.75);
   const panes=new Map([...mixed.doorMeshes].flatMap(([id,o])=>o.hinge.children
    .filter(mesh=>mesh.visible&&mesh.material?.name==='MAT_A10_glass').map(mesh=>[mesh,id])));
   const h=r.intersectObjects([...panes.keys()],false)[0];
   if(!h)return false;
   const delta=h.point.clone().sub(origin).toArray(),obstruction=cameraVolume.sweep(origin.toArray(),delta,0,false);if(obstruction.fraction<.97&&obstruction.id!==panes.get(h.object))return false;
   if(!environmentTools.impactGlazing(panes.get(h.object)))return false;
   const normal=h.face?.normal.clone().transformDirection(h.object.matrixWorld).toArray()??[0,1,0];return {position:h.point.toArray(),normal};
  },
 };
 vegetationInteraction=createVegetationInteraction({landscape,walk:(p,x,z)=>survivalWorld.walk(p,x,z),sweep:(...a)=>cameraVolume.sweep(...a),vehicleClear:p=>vehicles.walkClear(p),ground:(x,n)=>g(x,n)});
 let worldDefault=makeStore().capture(),soundOn=false;
 function updateRestoredWorld(){
  if($('lighting').value!==worldClock.preset){$('lighting').value=worldClock.preset;applyLighting();}
  $('rain').value=String(wetModel.rain);$('wet').value=String(wetModel.wetness);
  $('a20Feeder').textContent=electric.feeder?'Feeder off':'Feeder on';
  bakeryLight.intensity=bakery.state.power?31:0;pharmacyLight.intensity=pharmacy.state.power?40:0;weather(wetModel.wetness);
  shadowDirty=true;streetPoolKey='';litFloor=-999;request();
 }
 function changeAudio(value){
  if(value===soundOn)return;
  soundOn=value;
  audioWorld.toggle().then(on=>{$('worldAudio').textContent=on?'Mute audio':'Enable audio';request();})
    .catch(()=>{soundOn=false;});
 }
 const {createWorldBindings}=await import('pz/world-bindings.mjs');
 const itemWorld=createWorldBindings({T:THREE,APC,apartment,mixed,bakery,pharmacy,house,vehicles,roomBoxes,dynamicBoxes,cameraBox,createVolumeIndex,world:survivalWorld});
 const {createEnvironmentalTools,toolReachable}=await import('pz/environment-tools.mjs');
 const environmentTools=createEnvironmentalTools({apartment,glazing,glazingPointFor:id=>mixed.doorMeshes.get(id)?.hinge.getWorldPosition(new THREE.Vector3()).toArray()??null,pointFor:id=>{const d=apartment.doorMap.get(id).d;return APC.toWorld(d.axis==='x'?(d.a+d.b)/2:d.at,d.y+d.h/2,d.axis==='x'?d.at:(d.a+d.b)/2);},reachable:(t,aim)=>{const p=survival.position(),origin=[p[0],p[1]+(survival.crouching?1.2:1.64),p[2]],delta=t.point;return toolReachable(origin,delta,t.id,(...args)=>cameraVolume.sweep(...args));},onChanged:()=>{shadowDirty=true;request();}});
 let actorStartup={ms:0,loads:[],waitMs:0,early:false};
 if(!actorOff){bootStage='Loading survivor and infected skins';await bootScreen.step(bootStage);const at=performance.now(),result=await (actorPreparation??prepareActorTemplates(actorLibrary,actorIds,{cancelled:()=>actorBootCancelled}));actorStartup={...result,waitMs:performance.now()-at,early:earlyActors};}
 actorBootMounted=true;
 wildlife=createWildlife({scene,world:survivalWorld,ground:g,library:actorLibrary,request,onGrass:stampActorGrass,canSense:(e,a)=>{const h=ACTOR_DEFS.find(d=>d.id===e.id).height,from=[e.position[0],e.position[1]+h*.74,e.position[2]],to=[a.position[0],a.position[1]+(a.kind==='noise'?.65:1.1),a.position[2]];return survivalWorld.combatSweep(from,to,.015).fraction>=.97;},canForage:p=>{const z=globalThis.HZ100A01.zone(p[0],-p[2]);return (z===0||z===5)&&(!inPark(p[0],p[2])||park.model.distance(p[0],-p[2])>.6)&&Math.abs(p[1]-g(p[0],-p[2]))<.45;}});
 worldDefault.slots.resident.wildlife=wildlife.snapshot();
 markBoot('survivalInitStart');survival=createSurvival({scene,camera,canvas,world:survivalWorld,request,physicsV2,motionV2:perfFlags.get('motionV2')==='on',motionQA:perfFlags.get('motionQA')==='on'&&!!acceptance,chunkDeltas:perfFlags.get('chunkSave')==='on',distantSimulation:perfFlags.get('distantSim')==='on',itemWorld,environmentTools,actorLibrary:actorOff?null:actorLibrary,actorSkin:actorFlags.get('skin')??'adventurer',actorNoise:(p,a)=>wildlife?.hear(p,a),actorReset:()=>{infectedTrail.clear();},onRestoreTiming:(ms,ok)=>{bootMarks.restoreMs=ms;bootMarks.restoreCommitted=ok;},onRestoreCommitted:acceptance?(snapshot)=>{committedRestore={snapshot:structuredClone(snapshot),at:performance.now()};}:undefined,
  sound:name=>audioWorld[name]?.(),soundEvent:(event,profile,listener,yaw)=>audioWorld.effect(event,profile,listener,yaw,insideNow),clearSoundEffects:()=>audioWorld.clearEffects(),soundEffectStats:()=>audioWorld.effectStats(),lock:captureMouse,unlock,release,enableAudio:changeAudio,
  readWorld:()=>makeStore().capture(),
  writeWorld:s=>{if(vehicles.active)throw Error('Park and exit before restoring a save.');const store=makeStore(),before=store.capture();store.apply(s);try{updateRestoredWorld();}catch(e){try{store.apply(before);updateRestoredWorld();}catch(r){throw Error(e.message+'; world presentation rollback failed: '+r.message);}throw e;}},
  resetWorld:()=>{makeStore().apply(worldDefault);updateRestoredWorld();infectedTrail.clear();},
  shadow(immediate=false){
   if(immediate){
    renderer.shadowMap.needsUpdate=true;
    roomKey.shadow.needsUpdate=true;
   }else shadowDirty=true;
   request();
  },
  enterWalk(p,yaw,pitch){
   showFull();setMode(true,false,true);
   camera.position.set(p[0],p[1]+1.65,p[2]);lookYaw=yaw;lookPitch=pitch;
   camera.rotation.order='YXZ';camera.rotation.set(pitch,yaw,0);request();
  },
  mainView(){setMode(false);view(53.0,51.0,g(53,51)+12.8,67.8,77.0,6.2);},
  applyQuality(name){if($('quality').value!==name){$('quality').value=name;quality();}},
  interactionLook(){return {yaw:lookYaw,pitch:lookPitch};},
  aimWorld(){return pick();},
  inspectVegetation,
  toolContact(t){const door=t&&!t.kind&&apartment.doorMap.get(t.id);if(!door?.locked)return null;const p=survival.position(),origin=new THREE.Vector3(p[0],p[1]+(survival.crouching?1.2:1.64),p[2]),dir=new THREE.Vector3(...IC.direction(lookYaw,lookPitch));apartment.group.updateMatrixWorld(true);const ray=new THREE.Raycaster(origin,dir,0,2.65),h=ray.intersectObjects(door.leaves.map(l=>l.hinge),true).find(hit=>hit.object.visible);if(!h)return null;return {position:h.point.toArray(),normal:h.face?.normal.clone().transformDirection(h.object.matrixWorld).toArray()??[0,1,0]};},
  tryWorld(target,armed){
   if(apartment.doorMap.get(target.id)?.locked){
    $('interaction').textContent='Locked • Use a compatible tool in survival';return false;
   }
   interact(target);return true;
  },
  showLab(value){$('svDevStrip').hidden=value;document.body.classList.toggle('hide-panel',value);},
  labView([x,y,z],angle){
   const offsets={front:[.22,1.25,2.24],side:[2.22,1.28,.08],rear:[.18,1.32,-2.24],close:[.20,1.71,.53]};
   const [a,b,c]=offsets[angle]??offsets.front;
   view(x+a,-z-c,y+b,x,-z,y+(angle==='close'?1.54:.91));
  },
  showDeveloper(value){if(!value)exitHvrLocator(false);document.body.classList.toggle('hide-panel',!value);document.body.classList.toggle('sv-dev',value);$('svDevStrip').hidden=!value;},
 });
 // Debug camera only. Existing survival position, ownership, and saves are never changed.
 const worldHvr=collectWorldPlacements(THREE,[apartment.group,house.group,mixed.group,park.group,streetFixtures.group]);
 const hvrLOD=new URLSearchParams(location.search).get('hvrLOD')==='off'?null:createHVRDistanceLOD(THREE,hvr,worldHvr,{allowA11:perfFlags.get('mxQA')==='1'||perfFlags.get('a11HvrLOD')==='on',a11Enabled:perfFlags.get('a11HvrLOD')==='on'});
 const hvrBatching=new URLSearchParams(location.search).get('hvrBatch')==='off'?null:batchHVRWorld(THREE,worldHvr,{includeLOD:perfFlags.get('hvrLODBatch')!=='off',includeA11:perfFlags.get('a11Batch')==='on'});
 const hvrFrozenTransforms=new URLSearchParams(location.search).get('hvrFreeze')==='off'?0:freezeHVRLocalTransforms(worldHvr);
 // Only audited static world roots, fixed hardware and presentation-only backdrop are affected.
 const rc4Entries=rc4Enabled('rc4Spatial')?[{root:backdrop.group,cell:4000,instancesCell:1200,minTriangles:15000,minInstances:600}]:[];
 const recipeStreaming=perfFlags.get('coreRenderStream')==='on',casterStreaming=recipeStreaming&&perfFlags.get('casterStream')==='on',shadowResidency=casterStreaming?createShadowResidencyGuard(THREE,scene):null;const recipeResidency=createRecipeResidency(THREE,recipeStreaming?[...terrain.renderRecipes,...apartment.renderRecipes,...mixed.renderRecipes,...bakery.renderRecipes,...pharmacy.renderRecipes]:[],{request:()=>request(),shadowRequired:shadowResidency?.required??null,shadowChanged:()=>{renderer.shadowMap.needsUpdate=true;roomKey.shadow.needsUpdate=true;}});
 const localEntries=perfFlags.get('spatial')==='on'?[...(envelopeStreaming?[]:[{root:extension.group,cell:50,minTriangles:18000,maxExtra:10}]),...(recipeStreaming?[]:[{root:terrain.group,cell:25,minTriangles:12000,maxExtra:8}]),{root:road.group,cell:25,minTriangles:12000,maxExtra:8}]:[];
 let spatialWorker={plans:null,stats:{jobs:0,completed:0,fallbacks:0,bytesSubmitted:0}};
 if(perfFlags.get('workerSpatial')==='on'&&typeof globalThis.__pzSpatialPlan==='function'&&typeof import.meta.resolve==='function'){
  const moduleURL=import.meta.resolve('pz/render-spatial.mjs');
  spatialWorker=await prepareSpatialPlans([...rc4Entries,...localEntries],(bytes,spec)=>globalThis.__pzSpatialPlan(bytes,spec,moduleURL));
 }
 const rc4Spatial=rc4Entries.length?createSpatialRender(THREE,rc4Entries,spatialWorker):null;
 const localSpatial=localEntries.length?createSpatialRender(THREE,localEntries,spatialWorker):null;
 spatialWorker.plans=null;
 const scopedBVH=createScopedBVH(mixed.group,recipeStreaming?null:perfBVH),chunkStream=createVisualChunkStream(THREE,[...(rc4Spatial?.changes??[]),...(localSpatial?.changes??[])]),roomOcclusion=createRoomOcclusion(THREE,mixed,worldHvr),gpuResidency=createGPUResidency(THREE,scene,{budgetBytes:384*1024*1024});
 // Only audited immutable backdrop leaves; keep all dynamic, translucent and shadow-casting objects untouched.
 const mxStaticCull=createMXStaticOcclusion(THREE,mixed,[backdrop.group]);let mxCullEnabled=perfFlags.get('mxCull')==='on';
 // Portal candidates are immutable authored geometry and fixed HVR projections; exclude actor/door/vegetation state.
 const expandedPortal=perfFlags.get('expandedPortal')!=='off',nativePortalRoots=[];
 if(expandedPortal)for(const a of [mixed,bakery,pharmacy])a.group.traverse(o=>{if(o.userData.pzNativeStaticLOD)nativePortalRoots.push(o);});
 const mxPortalRoots=[...nativePortalRoots,...(recipeStreaming?[]:[terrain.group]),access.group,parking.group,...(envelopeStreaming?[]:[extension.group]),backdrop.group,...(perfFlags.get('apartmentPortal')==='off'?[]:apartment.staticRenderRoots.filter(o=>!recipeResidency.owns(o))),...mixed.batch02StaticRoots,...bakery.batch05Roots,...pharmacy.batch05Roots,...mixed.group.children.filter(o=>o.isMesh&&o.name.startsWith('VIS_A10_')&&!recipeResidency.owns(o)),...bakery.group.children.filter(o=>o.isMesh&&o.name.startsWith('VIS_A15_')&&!recipeResidency.owns(o)),...pharmacy.group.children.filter(o=>o.isMesh&&o.name.startsWith('VIS_A16_')&&!recipeResidency.owns(o)),...worldHvr.filter(r=>/^A(?:09|10|15|16):/.test(r.id)&&(expandedPortal||!r.object.userData.hvrDistanceLOD)).map(r=>r.object),...(hvrBatching?.batches??[])];
 const frustumProofs=perfFlags.get('portalFrustum')==='on';const mxPortal=createMXPortalCull(THREE,mixed,mxPortalRoots,{frustumProofs,outdoorRange:perfFlags.get('outdoorPortal')==='off'?0:12});let mxPortalEnabled=perfFlags.get('mxPortal')==='on'?true:perfFlags.get('mxPortal')==='off'?false:null;const a11Portal=createA11PortalCull(THREE,house,{frustumProofs});let a11PortalEnabled=null;const a09Portal=createA09PortalCull(THREE,apartment,worldHvr,APC.toLocal,{frustumProofs});let a09PortalEnabled=null;
 if(acceptance){window.__pzAcceptance={report:()=>({...acceptance.report(),gpuRenderer:displayGpu(),webgl2:renderer.capabilities.isWebGL2,viewport:[innerWidth,innerHeight],flags:Object.fromEntries(perfFlags),world:districtGeneration.manifest()}),snapshot:()=>survival.qa.saveSnapshot(),savedCheckpoint:()=>survival.qa.savedCheckpoint(),committedRestore:()=>committedRestore?structuredClone(committedRestore):null,position:()=>survival.position(),motion:()=>survival.qa.motion(),vehicle:()=>vehicles.telemetry(),motionHistory:()=>survival.qa.motionHistory(),physics:()=>({position:survival.position(),yaw:lookYaw,pitch:lookPitch,sensitivity:survival.sensitivity(),support:survivalWorld.supportName(survival.position()),vehicle:vehicles.physicsStats(),motion:survival.qa.motion()}),collisionInventory:()=>({capsule:{diameter:.56,height:1.75,crouchHeight:1.46},queryBoxes:roomBoxes.length,doors:doorSources.length,assets:assets.map(a=>({id:a.group.name,descriptors:a.colliderDescriptors?.length??0})),a10:{floors:mixed.model.floors.map(f=>({bottom:f.y,top:f.y+f.h,holes:f.holes.length})),treads:mixed.model.treads.length,landings:mixed.model.stairLandings.length,doors:mixed.model.allDoors.length,balconies:mixed.model.balconies.length},limitations:'Camera/combat bounds not identical to all walk supports; vehicle layers partial'}),traversalTargets:()=>({apartment:[...apartmentLink].reverse(),a10Stairs:mixedLink,lobbyApproach:[mixed.worldPoint(-.925,.02,-8.3),mixed.worldPoint(-.925,.02,1.6),mixed.worldPoint(.01,.02,2.77)],shops:[survivalWorld.pharmacy,survivalWorld.bakery],a10Entrances:mixed.model.doors.map(d=>({id:d.id,point:mixed.worldPoint(...mixed.model.sockets['SOCKET_A10_'+d.id].position)})),civil:[[44.2,70],[44.2,55],[50,50],[55.8,50],[71.5,64],[86,64],[86,60.9],[86,55.8],[80,55.8],[80,58.5],[71.5,58.5],[71.5,64],[44.2,92],[27.5,92],[13.5,92],[44.2,22],[34.72,22],[32,18]].map(([x,n])=>[x,g(x,n),-n])}),motionCaptures:()=>motionCaptures.slice(),download(){const url=URL.createObjectURL(new Blob([JSON.stringify(this.report(),null,2)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='Project_Z_Live_Acceptance.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}};const button=document.createElement('button');button.type='button';button.textContent='Export live acceptance evidence';button.onclick=()=>window.__pzAcceptance.download();$('pzBench').parentElement.append(button);}
 window.__pzMajorPerf=()=>({coreRenderResidency:{...recipeResidency.stats,shadowGuard:shadowResidency?.status()??null},nativeProps:batch02.generatedStats(),apartment:apartment.geometryStats,envelopeChunks:extension.chunkStats,spatialWorker:spatialWorker.stats,bvh:scopedBVH.stats,localSpatial:localSpatial?.stats??null,chunks:chunkStream.stats,rooms:roomOcclusion.stats,mxCull:mxStaticCull.stats,mxPortal:mxPortal.stats,a11Portal:{...a11Portal.stats},a09Portal:{...a09Portal.stats},hvrLOD:{...hvrLOD?.stats},residency:gpuResidency.stats,streetStreaming:streetFixtures.streamStats,ktx2:!!ktxLoader,compressedTextures:{...compressedTextures,ids:compressedTextures.ids.slice()},embeddedGLB:{...embeddedGLB,loaded:embeddedGLB.loaded.slice(),fallbacks:embeddedGLB.fallbacks.slice()}});
 const rc4Hardware=rc4Enabled('rc4Hardware')?batchApartmentHardware(THREE,apartment,mergeHardwareGeometry):null;
 const rc4Cache=rc4Enabled('rc4Cache')?cacheStaticWorld(THREE,[terrain.group,access.group,parking.group,...(envelopeStreaming?[]:[extension.group]),backdrop.group,...(hvrFrozenTransforms?worldHvr.map(r=>r.object):[]),...(hvrBatching?.batches??[])]):null;
 rc4Shadows=rc4Enabled('rc4Shadows')?createPropShadowBudget(THREE,worldHvr,hvrBatching?.batches,{staticRoots:perfFlags.get('nativeShadowBudget')==='off'?[]:[...nativePortalRoots,...mixed.batch02StaticRoots,...bakery.batch05Roots,...pharmacy.batch05Roots]}):null;
 window.__rc4Optimization=()=>({spatial:rc4Spatial?.stats??null,hardware:rc4Hardware?.stats??null,cache:rc4Cache?.stats??null,shadows:rc4Shadows?.stats??null});
 window.__hvrOptimization=()=>({frozenLocalTransforms:hvrFrozenTransforms,batching:hvrBatching?.stats??null,lod:hvrLOD?.stats??null});
 const worldHvrById=new Map(worldHvr.map(r=>[r.id,r]));
 const worldHvrKeys=new Set(worldHvr.map(r=>r.family+':'+r.part));
 const hvrBox=new THREE.Box3Helper(new THREE.Box3(),0x65ffb0);hvrBox.visible=false;hvrBox.material.depthTest=false;hvrBox.renderOrder=999;scene.add(hvrBox);
 let hvrBefore=null,hvrSelected=null,hvrPose=null;
 const locatorAllowed=()=>!vehicles.active&&!bench&&(!survival||survival.developer());
 const pretty=s=>s.replace(/[_-]/g,' ');
 const placeLabel=r=>r.id.startsWith('A09:')?'Apartment':r.id.startsWith('A11:')?'House':r.id.startsWith('A10:')?'Mixed-use':r.id.startsWith('A15:')?'Bakery':r.id.startsWith('A16:')?'Pharmacy':r.id.startsWith('A12:')?'Park':'Street';
 const familyName={1:'Apartment',2:'Living room',3:'Kitchen',4:'Laundry',5:'Bathroom',6:'Retail',7:'Food',8:'Equipment',9:'Medical',10:'Flashlight',11:'Backpack',13:'Street objects',14:'Dumpster',15:'Wreck'};
 const entries=worldHvr.map(r=>({value:'world:'+r.id,family:r.family,part:r.part,label:'[WORLD] '+placeLabel(r)+' · '+pretty(r.part)+' · '+r.id,world:r}));
 for(const row of hvr.familyRows){if(row.status!=='LOADED')continue;$('hvrFilter').add(new Option('HVR-'+String(row.family).padStart(2,'0')+' · '+familyName[row.family],String(row.family)));for(const k of row.keys)if(!worldHvrKeys.has(row.family+':'+k))entries.push({value:'catalog:'+row.family+':'+k,family:row.family,part:k,label:'[PREVIEW ONLY] '+pretty(k)+' · HVR-'+row.family});}
 const entryMap=new Map(entries.map(r=>[r.value,r]));
 function loadStreamedStreet(force){const pending=streetFixtures.streamVisuals(camera,force);if(!pending)return;pending.then(changed=>{if(disposed)return;const family=hvr.familyRows.find(r=>r.family===14&&r.status==='LOADED');if(family&&!Array.from($('hvrFilter').options).some(o=>o.value==='14')){$('hvrFilter').add(new Option('HVR-14 · Dumpster','14'));const og=document.createElement('optgroup');og.label='HVR-14';og.append(new Option('dumpster','14:dumpster'));$('hvrCatalog').append(og);}if(changed){for(const r of collectWorldPlacements(THREE,[streetFixtures.group])){if(worldHvrById.has(r.id))continue;worldHvr.push(r);worldHvrById.set(r.id,r);worldHvrKeys.add(r.family+':'+r.part);const e={value:'world:'+r.id,family:r.family,part:r.part,label:'[WORLD] '+placeLabel(r)+' · '+pretty(r.part)+' · '+r.id,world:r};entries.push(e);entryMap.set(e.value,e);}shadowDirty=true;refreshHvrLocator();$('hvrStatus').textContent=`HVR: ${worldHvr.length} actual district placements · HVR12 source missing`;request();}}).catch(e=>console.warn('Street streaming fallback',e));}
 function refreshHvrLocator(){const f=$('hvrFilter').value,term=$('hvrSearch').value.toLowerCase().trim(),scope=$('hvrScope').value,sel=$('hvrTarget'),old=sel.value;sel.replaceChildren();const rows=entries.filter(r=>(f==='all'||String(r.family)===f)&&(scope==='all'||r.world)&&r.label.toLowerCase().includes(term));for(const r of rows)sel.add(new Option(r.label,r.value));if(rows.some(r=>r.value===old))sel.value=old;else if(rows.length)sel.selectedIndex=0;$('hvrJump').disabled=!rows.length;$('hvrPrev').disabled=$('hvrNext').disabled=!rows.length;showHvrInfo();}
 function showHvrInfo(){const r=entryMap.get($('hvrTarget').value);$('hvrLocateInfo').textContent=r?(r.world?'World position: '+r.world.center.toArray().map(x=>x.toFixed(2)).join(', ')+' m · '+r.world.id:'No physical placement. Opens catalog preview.'):'No matches';$('hvrJump').textContent=r?.world?'Teleport view':'Preview asset';}
 function openHvrLocator(){if(!locatorAllowed())return;loadStreamedStreet(true);document.body.classList.remove('hide-panel');$('hvrLocator').open=true;refreshHvrLocator();$('hvrLocator').scrollIntoView({block:'nearest'});$('hvrSearch').focus({preventScroll:true});}
 function exitHvrLocator(restore=true){hvrBox.visible=false;hvrSelected=null;hvrPose=null;$('hvrWalkHere').disabled=true;clearHvrDisplay();if(hvrBefore&&restore){const b=hvrBefore;apartment.setCutaway(b.cut);$('cutaway').value=String(b.cut);setMode(b.walk,false,true);view(b.eye[0],-b.eye[2],b.eye[1],b.target[0],-b.target[2],b.target[1]);}hvrBefore=null;}
 function jumpHvr(){if(!locatorAllowed()){$('hvrLocateInfo').textContent='Press F3 to enter developer mode first.';return;}const entry=entryMap.get($('hvrTarget').value);if(!entry)return;if(!hvrBefore)hvrBefore={eye:camera.position.toArray(),target:controls.target.toArray(),walk:walkMode,cut:Number($('cutaway').value)};hvrBox.visible=false;hvrSelected=null;hvrPose=null;$('hvrWalkHere').disabled=true;clearHvrDisplay();if(!entry.world){$('hvrCatalog').value=entry.family+':'+entry.part;$('hvrInspect').click();$('hvrLocateInfo').textContent='Catalog preview only, not a world placement.';return;}
  showFull();const r=entry.world,c=r.center;let floors;if(r.id.startsWith('A09:')){const local=APC.toLocal(...c.toArray());floors=[APC.toWorld(local[0],Math.max(0,Math.min(3,Math.floor(local[1]/3.2)))*3.2,local[2])[1]+.015];}else if(r.id.startsWith('A11:')){const local=house.local(...c.toArray());floors=house.model.rooms.filter(q=>local[0]>=q.a-.1&&local[0]<=q.b+.1&&local[2]>=q.c-.1&&local[2]<=q.d+.1&&local[1]>=q.y-.1&&local[1]<q.y+3).map(q=>house.world(local[0],q.y+.026,local[2])[1]);}else if(/^A(10|15|16):/.test(r.id)){const local=mixed.localPoint(...c.toArray());floors=[mixed.pad+[0,3.8,7,10.2].filter(y=>y<=local[1]+.05).at(-1)+.02];}else floors=[g(c.x,-c.z)];
  const pose=chooseAssetView(THREE,r,{floors,walk:p=>survivalWorld.walk(p,p[0],p[2]),visibility:(eye,center,row)=>{const d=center.clone().sub(eye),len=d.length(),ray=new THREE.Ray(eye,d.clone().normalize()),surface=ray.intersectBox(row.bounds,new THREE.Vector3()),reach=surface?Math.max(0,eye.distanceTo(surface)-.10):len*.8;return cameraVolume.sweep(eye.toArray(),d.normalize().multiplyScalar(reach).toArray(),0,true).fraction;}});
  setMode(false,false,true);view(pose.eye.x,-pose.eye.z,pose.eye.y,c.x,-c.z,c.y);hvrSelected=r;hvrPose=pose;$('hvrWalkHere').disabled=!pose.feet;hvrBox.box.copy(r.bounds).expandByScalar(.025);hvrBox.visible=$('hvrHighlight').checked;shadowDirty=true;$('hvrLocateInfo').textContent='Teleported camera · '+r.id+' · '+pose.mode+(pose.visibility<.9?' · obstruction possible; orbit to inspect':'');$('interaction').textContent='Asset locator: '+pretty(r.part)+' · '+placeLabel(r);request();}
 $('hvrFilter').onchange=$('hvrScope').onchange=$('hvrSearch').oninput=refreshHvrLocator;$('hvrTarget').onchange=showHvrInfo;$('hvrTarget').ondblclick=jumpHvr;$('hvrJump').onclick=jumpHvr;$('hvrBack').onclick=()=>exitHvrLocator(true);$('hvrWalkHere').onclick=()=>{if(!locatorAllowed()||!hvrPose?.feet)return;const p=hvrPose,valid=survivalWorld.walk(p.feet,p.feet[0],p.feet[2]);if(!valid){$('hvrLocateInfo').textContent='Walk position is no longer clear.';return;}setMode(true,false,true);view(p.eye.x,-p.eye.z,p.eye.y,p.target.x,-p.target.z,p.target.y);$('hvrLocateInfo').textContent='Debug walk: click scene to capture mouse. F3 resumes original survivor position.';};$('hvrHighlight').onchange=()=>{hvrBox.visible=!!hvrSelected&&$('hvrHighlight').checked;request();};for(const [id,d] of [['hvrPrev',-1],['hvrNext',1]])$(id).onclick=()=>{const sel=$('hvrTarget');if(sel.length){sel.selectedIndex=(sel.selectedIndex+d+sel.length)%sel.length;showHvrInfo();jumpHvr();}};
 refreshHvrLocator();$('hvrStatus').textContent=`HVR: ${worldHvr.length} actual district placements · HVR12 source missing`;
 const actorSel=$('actorTarget'),actorClip=$('actorClip');
 for(const d of ACTOR_DEFS){const site=wildlife.entries.get(d.id);actorSel.add(new Option(d.label+(site?(site.position?' · WORLD':' · site unavailable'):d.id==='adventurer'||d.id==='hoodie'?' · PLAYER SKIN':' · STORY INFECTED'),d.id));}
 function actorInfo(message){$('actorInfo').textContent=message;}
 function actorOptions(){const d=ACTOR_DEFS.find(x=>x.id===actorSel.value),site=wildlife.entries.get(d.id);actorInfo(site?site.position?site.label+' · '+site.position.map(x=>x.toFixed(2)).join(', ')+' m · '+site.mode+' · '+site.reason:'No clearance-screened world site. Preview available.':d.id==='adventurer'||d.id==='hoodie'?'Existing survivor rig · visual skin only':'Existing story infected AI · preview does not spawn a hostile NPC.');$('actorView').textContent=site?.position?'Teleport view':'Inspect model';}
 actorSel.onchange=actorOptions;actorOptions();
 $('actorSkin').value=survival.actorSkin?.current()??'original';
 $('actorSkin').onchange=async()=>{const id=$('actorSkin').value;if(!locatorAllowed()||!survival.actorSkin){actorInfo('Skin switch requires active developer mode and actors enabled.');return;}try{if(id!=='original')await actorLibrary.load(id);if(!survival.actorSkin.select(id))throw Error('Rig mapping rejected');actorInfo('Selected skin: '+id+' · unchanged player state');shadowDirty=true;request();}catch(e){actorInfo(String(e));$('actorSkin').value=survival.actorSkin.current();}};
 async function inspectActor(worldPreferred){if(!locatorAllowed()){actorInfo('Enter F3 developer mode first.');return;}const id=actorSel.value,site=wildlife.entries.get(id),def=ACTOR_DEFS.find(d=>d.id===id);if(!def)return;
 if(!hvrBefore)hvrBefore={eye:camera.position.toArray(),target:controls.target.toArray(),walk:walkMode,cut:Number($('cutaway').value)};clearHvrDisplay();const serial=actorInspectSerial;hvrBox.visible=false;hvrSelected=null;hvrPose=null;$('hvrWalkHere').disabled=true;actorClip.replaceChildren();actorInfo('Loading '+def.label+'…');try{if(worldPreferred&&site?.position){const e=await wildlife.ensure(id);if(serial!==actorInspectSerial||!locatorAllowed())return;if(!e)throw Error(site.error??'World model load failed');actorFocus=id;showFull();setMode(false,false,true);const p=e.position,h=def.height,d=Math.max(1.2,h*2.1);view(p[0]+d*.72,-p[2]+d*.75,p[1]+h*.86,p[0],-p[2],p[1]+h*.53);actorInfo('World view · '+site.label+' · '+e.mode+' / '+e.reason);}else{await actorLibrary.load(id);if(serial!==actorInspectSerial||!locatorAllowed())return;actorPreview=actorLibrary.instantiate(id,{hidePack:true});scene.add(actorPreview.group);actorPreview.group.position.set(135,30,-135);setMode(false,false,true);const h=def.height,d=Math.max(1.2,h*2.1);view(135+d*.65,135-d*.78,30+h*.85,135,135,30+h*.53);for(const c of actorPreview.clips)actorClip.add(new Option(c,c));actorClip.value=def.idle;actorInfo('Isolated model preview · no ownership, combat or save changes');}request();}catch(e){actorInfo('Actor load failed: '+(e?.message??e));}}
 $('actorObserve').onclick=()=>{if(!locatorAllowed()||!actorFocus){actorInfo('Teleport to a world animal first.');return;}actorObserve=!actorObserve;$('actorObserve').textContent=actorObserve?'Freeze behavior':'Observe behavior';request();};$('actorView').onclick=()=>{$('actorObserve').textContent='Observe behavior';return inspectActor(true);};$('actorPreview').onclick=()=>inspectActor(false);$('actorBack').onclick=()=>exitHvrLocator(true);actorClip.onchange=()=>{if(actorPreview){actorPreview.play(actorClip.value,false,0.15);request();}};
 window.__actorAudit=()=>({library:actorLibrary.status(),wildlife:wildlife.audit(),wildlifeStats:wildlife.stats(),skin:survival.actorSkin?.stats()??null,mobs:survival.qa.mobs().map(m=>({id:m.id,model:m.body?.id??null,position:m.pos}))});
 window.__hvrWorldAudit=()=>worldHvr.map(r=>({id:r.id,family:r.family,part:r.part,center:r.center.toArray(),bounds:[r.bounds.min.toArray(),r.bounds.max.toArray()]}));
 $('svHvrLocate').onclick=openHvrLocator;
 $('svExitDev').onclick=()=>survival.qa.setDeveloper(false);
 $('svRig').onclick=()=>{survival.qa.actors.visible=true;survival.inspect(true);};

 cleanup=()=>{disposed=true;debugRoot.removeFromParent();debugText?.remove();for(const r of [debugBoxGeo,debugBoxMat,debugCapsuleGeo,debugCapsuleMat,debugPointGeo,debugPointMat])r?.dispose();actorBootCancelled=true;recipeResidency.dispose();scopedBVH.dispose();mxStaticCull.dispose();mxPortal.dispose();a11Portal.dispose();a09Portal.dispose();chunkStream.dispose();localSpatial?.dispose();roomOcclusion.dispose();ktxLoader?.dispose();delete globalThis.__pzCompressedTexture;delete globalThis.__pzEmbeddedKTX2;globalThis.__pzStopAssetWorker?.();rc4Cache?.dispose();rc4Shadows?.dispose();rc4Hardware?.dispose();rc4Spatial?.dispose();hvrBatching?.dispose();hvrLOD?.dispose();exitHvrLocator(false);hvrBox.geometry.dispose();hvrBox.material.dispose();clearHvrDisplay();survival?.dispose();wildlife?.dispose();actorLibrary?.dispose();batch02.dispose();for(const a of assets){const rem=[];a.group.traverse(o=>{if(o.userData.hvrVisual)rem.push(o)});rem.forEach(o=>o.removeFromParent());}clearHVR();unlock();document.removeEventListener('pointerlockchange',onLockChange);document.removeEventListener('pointerlockerror',onLockError);document.removeEventListener('mousemove',onMouseMove);if(timer)clearInterval(timer);removeEventListener('resize',resize);removeEventListener('keydown',key);removeEventListener('keyup',keyup);removeEventListener('blur',release);document.removeEventListener('visibilitychange',visibility);if(seekTimer!==null)clearTimeout(seekTimer);if(restoreTimer!==null)clearTimeout(restoreTimer);controls.dispose();clearCars();for(let m of carMats.values())m.dispose();for(let l of interiorLights){l.dispose?.();l.removeFromParent();}roomKey.shadow.dispose();roomKey.dispose?.();roomKey.removeFromParent();roomKey.target.removeFromParent();for(const l of streetLights){l.removeFromParent();l.dispose?.();}upperRoomLight.target.removeFromParent();upperRoomLight.removeFromParent();upperRoomLight.dispose?.();upperBounce.removeFromParent();upperBounce.dispose?.();pharmacyLight.removeFromParent();pharmacyLight.dispose?.();bakeryLight.removeFromParent();bakeryLight.dispose?.();switchGeometry.dispose();rockerGeometry.dispose();switchMaterial.dispose();rockerMaterial.dispose();for(let [m,v] of groundPrevious)Object.assign(m,v);for(let t of groundOwned)t.dispose();backdrop?.dispose();audioWorld.dispose();weatherFx.dispose();vehicles.dispose();for(const h of headlights){h.target.removeFromParent();h.removeFromParent();h.dispose?.();}glazing.dispose();for(let a of [...assets].reverse())a.dispose();sharedAtlas.dispose();envTarget?.dispose();skyTex?.dispose();pmrem.dispose();renderer.dispose();};addEventListener('pagehide',e=>{
  if(e.persisted)return; // Retain the live scene for the back-forward cache.
  const at=performance.now(),mode=fastStartup&&startupFlags.get('teardown')!=='full'?'document-exit':'full';
  // The survival pagehide listener was registered before this one and has
  // already checkpointed active gameplay. The browser owns destruction of a
  // discarded document's WebGL resources; do not synchronously traverse every
  // scene object just to dispose resources that are about to be reclaimed.
  // Explicit in-document teardown and full startup mode retain full cleanup.
  if(mode==='full')cleanup();else{disposed=true;globalThis.__pzStopAssetWorker?.();}
  try{sessionStorage.setItem('pz.lastExitTiming.v1',JSON.stringify({mode,ms:performance.now()-at,save:window.__pzExitSaveTiming??null}));}catch{}
 });addEventListener('pageshow',e=>{if(e.persisted&&!disposed){lastFrame=performance.now();request();}});for(const l of [...streetLights,...headlights,bakeryLight,pharmacyLight,roomKey,...interiorLights])l.visible=false;if(electric.live('retail')){bakery.setPower(true);pharmacy.setPower(true);bakeryLight.intensity=31;pharmacyLight.intensity=40;}worldDefault=makeStore().capture();markBoot('worldBindingsReady');bootStage='Preparing lighting and camera';await bootScreen.step(bootStage);applyLighting();quality();choose();setMode(false);view(53.0,51.0,g(53,51)+12.8,67.8,77.0,6.2);bootStage='Validating scene geometry';await bootScreen.step(bootStage);window.__pzGeometryAudit=auditScene(scene,{deep:new URLSearchParams(location.search).has('audit')});if(!fastStartup){bootStage='Warming GPU shaders';await bootScreen.step(bootStage);$('status').textContent='Warming shader programs…';try{if(typeof renderer.compileAsync==='function')await renderer.compileAsync(scene,camera);else renderer.compile(scene,camera);}catch(warmupError){console.warn('Shader warm-up failed; using normal render path',warmupError);}}bootStage='Drawing the first frame';await bootScreen.step(bootStage);
 const firstDrawAt=performance.now(),firstDrawShadow=renderer.shadowMap.enabled&&(renderer.shadowMap.autoUpdate||renderer.shadowMap.needsUpdate),firstPortal=fastStartup&&startupFlags.get('firstPortal')==='on'&&(mxPortalEnabled??['low','medium'].includes($('quality').value));
 // Pilot the existing conservative portal proof on the first draw; retain
 // all casters on shadow refresh and restore every hidden mesh even on error.
 if(spatialStreaming)extension.updateChunks(camera,{enabled:true});if(firstPortal){try{mxPortal.begin(camera,true,firstDrawShadow);renderer.render(scene,camera);}finally{mxPortal.end();}}else renderer.render(scene,camera);
 markBoot('firstRenderedFrame');assertBoot();const firstDraw={ms:performance.now()-firstDrawAt,portal:firstPortal,shadowRefresh:firstDrawShadow,hidden:firstPortal?mxPortal.stats.hidden:0,hiddenTriangles:firstPortal?mxPortal.stats.hiddenTriangles:0,calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};if(renderer.getContext().isContextLost())throw Error('The GPU context was lost before the first frame.');warming=false;window.__gpuReady=true;survival.ready();markBoot('menuReady');if(new URLSearchParams(location.search).has('qa')){window.__survivalQA=survival.qa;survival.qa.freeze=value=>{qaStop=value;if(!value)request();};survival.qa.advance=(count,step=1/30)=>{for(let i=0;i<Math.min(count,1000);i++)survival.frame(step,keys,lookYaw,lookPitch,document.pointerLockElement===canvas);};survival.qa.draw=()=>{render(performance.now());};survival.qa.inspection=(angle)=>{const {hero,actors}=survival.qa;const x=43.55,z=-58.1,y=g(x,-z);actors.visible=true;hero.group.visible=true;hero.setFirstPerson(false);hero.group.position.set(x,y,z);hero.group.rotation.y=0;hero.animate(.05,{});const eye=angle==='face'?[.19,1.70,.43]:angle==='side'?[2.05,1.37,.24]:angle==='rear'?[-.18,1.39,-2.16]:[.25,1.30,2.22];view(x+eye[0],-z-eye[2],y+eye[1],x,-z,y+(angle==='face'?1.65:.94));renderer.render(scene,camera);};}globalThis.__pzClearPrefetch?.();bootScreen.ready();window.__pzStartup={...bootScreen.report(),mode:fastStartup?'first-view':'full-warmup',stagedStartup,backdropPrep,componentPool:primitivePool.stats(),assets:globalThis.__pzPrefetchStats?.()??null,hvrFits:hvr.fitStats(),hvrLoadMs,actorStartup,firstDraw,batch02:{...batch02.startupStats(),planMs:batchPlan?.planMs??null},generation:generationTimings,textureCache:mapModule.mapPixelStats(),terrainCache:T.terrainCacheStats(),roadCache:R.roadCacheStats(),houseCache:A11.a11CacheStats(),houseGeneration:{...house.model.textureBuildStats,...house.opt},previousExit};window.__pzTerrainCache=()=>T.terrainCacheStats();window.__pzRoadCache=()=>R.roadCacheStats();window.__pzHouseCache=()=>A11.a11CacheStats();window.__pzTextureCache=()=>mapModule.mapPixelStats();const writePixelCache=()=>Promise.all([mapModule.flushMapPixelCache(),T.flushTerrainCache(),R.flushRoadCache(),A11.flushA11Cache()]);if(typeof requestIdleCallback==='function')requestIdleCallback(writePixelCache,{timeout:2000});else setTimeout(writePixelCache,250);window.__hz250={terrain:extension,threeRevision:THREE.REVISION,scene};window.__hillview={registry,wetModel,worldClock,makeStore};window.__a30={vehicles,headlights};window.__a28={landscape,glazing};window.__a22={electric,crossing,streetFixtures,streetLights};window.__a19={atlas:sharedAtlas};window.__a16={pharmacy,mixed,renderer,camera};window.__a15={bakery,mixed,renderer,camera};window.__a12={park,renderer,camera,view};window.__hillviewRepair={house,mixed,bakery,pharmacy,landscape};window.__a11={house,renderer,camera,view,pick,interact};window.__a10={mixed,renderer,camera,view,pick,interact};window.__a09={apartment,renderer,camera,lookBy,pick,interact,setMode,floorPower};$('badge').textContent='WEBGL2 • HILLVIEW · DEVELOPER MODE';request();
} catch(e) {
 primitivePool?.dispose();actorBootCancelled=true;if(!actorBootMounted){actorLibrary?.dispose();}
 const hint=bootStage==='Creating the WebGL2 renderer'?'\nIf WebGL2 is unavailable, check graphics acceleration in Chrome or Edge.':'\nCopy this message and the console stack if the problem persists.';
 $('error').textContent='GPU preview stopped while '+bootStage.toLowerCase()+': '+(e?.message??String(e))+hint;
 globalThis.__pzStopBackdropWorker?.();globalThis.__pzClearPrefetch?.();bootScreen.fail($('error').textContent);
 console.error('Hillview GPU startup:',bootStage,e);
}


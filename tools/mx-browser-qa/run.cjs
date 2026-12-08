// Preview-only WebGL smoke/capture. No external site access, credentials, or hardware FPS claim.
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),{createReadStream}=require('node:fs');
const root=path.resolve('dist'),out=path.join(root,'qa-mx'),report={status:'RUNNING',renderer:'Chromium software WebGL',captures:[],errors:[],warnings:[],commit:process.env.GITHUB_SHA??process.env.VERCEL_GIT_COMMIT_SHA??null};
let browser,server;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.bin':'application/octet-stream','.wasm':'application/wasm','.png':'image/png','.ktx2':'image/ktx2'};
const write=async()=>fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
(async()=>{
 await fs.mkdir(out,{recursive:true});await write();
 try{
  const {chromium}=require('playwright-core');
  server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(!file.startsWith(root+path.sep))throw Error('outside');const st=await fs.stat(file);if(!st.isFile())throw Error('not file');res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Content-Length':st.size});createReadStream(file).pipe(res);}catch{res.writeHead(404).end();console.warn('QA HTTP 404',req.url);}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true,timeout:35000});
  const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1});
  await page.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('blob:')||r.request().url().startsWith('data:')?r.continue():r.abort());
  page.on('pageerror',e=>report.errors.push(String(e).slice(0,500)));
  page.on('console',m=>{if(m.type()==='error')report.errors.push((m.text()+' '+(m.location()?.url??'')).slice(0,500));else if(m.type()==='warning'&&report.warnings.length<20)report.warnings.push(m.text().slice(0,500));});
  const batch05=process.env.PZ_BATCH05_QA==='1',engine=process.env.PZ_ENGINE_QA==='1',spatial=process.env.PZ_SPATIAL_QA==='1',components=process.env.PZ_COMPONENT_QA==='1';await page.goto(origin+'/?mxQA=1&actors=off&mxPortal=off'+(batch05?'&batch05=on':'')+(engine?'&engineProfile=1':'')+(spatial?'&spatialStream=on':'')+(components?'&componentPool=on':''),{waitUntil:'domcontentloaded',timeout:35000});
  await page.waitForFunction(()=>document.getElementById('hillview-startup')?.hidden||document.getElementById('hillview-startup')?.dataset.state==='error',{},{timeout:85000});
  const state=await page.evaluate(()=>({ready:document.getElementById('hillview-startup').hidden,error:document.getElementById('hvBootHint')?.textContent,qa:!!window.__pzMXQA}));
  if(!state.ready||!state.qa)throw Error('Game startup/QA failed: '+JSON.stringify(state));
  report.startup={...state,profile:await page.evaluate(()=>window.__pzStartup??null)};if(report.startup.profile)console.log('PZ startup profile',JSON.stringify(report.startup.profile));if(engine&&!await page.evaluate(()=>!!window.__pzEngineProfile))throw Error('Missing engine profile');if(batch05){report.batch05=await page.evaluate(()=>window.__pzBatch05?.());const generated=report.batch05?.placements.filter(p=>p.id.endsWith('-retopo'))??[];if(generated.length!==3)throw Error('Expected 3 real retopo placements, got '+generated.length);console.log('Batch05 browser placements',JSON.stringify(generated));}await write();
  await page.evaluate(()=>{document.body.classList.add('hide-panel');const s=document.getElementById('quality');if(s){s.value='low';s.dispatchEvent(new Event('change'));} });
  await page.addStyleTag({content:'#panel,#svScreen,#svDevStrip,#svHUD,#svFeedback,#interaction,button,select { visibility:hidden !important }'});
  if(spatial){report.spatialStress=[];for(const [x,n,tx,tn] of [[-65,-65,0,0],[165,165,100,100],[-65,165,30,70],[165,-65,60,30],[50,50,75,75],[-65,-65,0,0]]){const r=await page.evaluate(args=>window.__pzMXQA.captureSpatial(...args),[x,n,tx,tn]);const row={x,n,metrics:r.metrics,stream:r.stream,collision:r.collision};report.spatialStress.push(row);if(!row.stream.length||row.stream.some(c=>c.required&&c.state!=='ACTIVE')||!row.collision.every(Number.isFinite))throw Error('Spatial camera stress missing required data');await fs.writeFile(path.join(out,'spatial-'+report.spatialStress.length+'.png'),Buffer.from(r.png.split(',')[1],'base64'));await write();}console.log('Spatial camera stress',JSON.stringify(report.spatialStress.map(r=>({x:r.x,n:r.n,active:r.stream.filter(c=>c.state==='ACTIVE').length,collision:r.collision}))));}
  if(components){report.components=await page.evaluate(()=>({pool:window.__pzComponentPool(),assets:window.__pzComponentManifest().map(m=>({id:m.assetId,parts:m.parts.length,uniqueIds:new Set(m.parts.map(p=>p.id)).size,collisionParts:m.parts.filter(p=>p.collisionOwners.length).length,sockets:m.assetSockets.length}))}));if(!report.components.pool.hits||!report.components.pool.crossOwnerHits||report.components.pool.bytes!==0||report.components.assets.some(a=>a.parts!==a.uniqueIds))throw Error('Component pool or manifest invariant failed '+JSON.stringify(report.components));console.log('Component production audit',JSON.stringify(report.components));await write();}
  const poses=await page.evaluate(()=>window.__pzMXQA.poses());report.poses=poses;console.log('MX browser poses',JSON.stringify(poses.map(p=>({id:p.id,blocked:!!p.blocked,offset:p.offset}))));const ids=poses.map(p=>p.id);
  for(const id of ids){
   try{
    let result=await page.evaluate(async id=>{try{return await window.__pzMXQA.capture(id)}catch(e){return {error:String(e)}}},id);
    if(result.error&&!poses.find(p=>p.id===id)?.blocked){await page.keyboard.press('F3');result=await page.evaluate(async id=>{try{return await window.__pzMXQA.capture(id)}catch(e){return {error:String(e)}}},id);}
    if(result.error)throw Error(result.error);
    const bytes=Buffer.from(result.png.split(',')[1],'base64');if(bytes.length<4000||bytes.readUInt32BE(16)<100||bytes.readUInt32BE(20)<100)throw Error('invalid or empty framebuffer PNG');
    await fs.writeFile(path.join(out,id+'.png'),bytes);const metrics=result.metrics;
    report.captures.push({id,file:id+'.png',bytes:bytes.length,drawCalls:metrics.drawCalls,triangles:metrics.triangles,width:metrics.width,height:metrics.height,grassLOD:metrics.grassLOD,drawAttribution:metrics.drawAttribution});
     if(!metrics.drawAttribution?.some(r=>r.pass==='main'&&r.calls>0))report.errors.push('Missing actual draw attribution '+id);
   }catch(e){report.errors.push(id+': '+String(e));await write();console.warn('MX capture failed',id,String(e));continue;}
   await write();console.log('MX browser captured',JSON.stringify(report.captures.at(-1)));
  }
  report.architecture=[];for(const id of await page.evaluate(()=>window.__pzMXQA.architectureViews)){try{const r=await page.evaluate(id=>window.__pzMXQA.captureArchitecture(id),id),bytes=Buffer.from(r.png.split(',')[1],'base64');if(r.projection!=='orthographic'||bytes.length<4000||!Number.isFinite(r.metersPerPixel))throw Error('Invalid architectural capture');await fs.writeFile(path.join(out,id+'.png'),bytes);report.architecture.push({id,file:id+'.png',projection:r.projection,metersPerPixel:r.metersPerPixel,near:r.near,far:r.far,...r.metrics});console.log('A10 architectural capture',JSON.stringify(report.architecture.at(-1)));}catch(e){report.errors.push('architecture '+id+': '+String(e));}}await write();
  // Same build, camera, resolution and settings; compare both optional culling modes on costly views.
  report.cullComparison=[];for(const id of ['R05','R10','R12','R16','R21']){try{await page.evaluate(()=>window.__pzMXQA.setCull(true));const result=await page.evaluate(id=>window.__pzMXQA.capture(id),id);const cull=await page.evaluate(()=>window.__pzMXQA.cullStats());const base=report.captures.find(v=>v.id===id);const row={id,baseDraws:base?.drawCalls,culledDraws:result.metrics.drawCalls,baseTriangles:base?.triangles,culledTriangles:result.metrics.triangles,cull};report.cullComparison.push(row);await fs.writeFile(path.join(out,id+'-cull.png'),Buffer.from(result.png.split(',')[1],'base64'));console.log('MX cull comparison',JSON.stringify(row));}catch(e){report.errors.push('cull '+id+': '+String(e));}finally{await page.evaluate(()=>window.__pzMXQA.setCull(false));}await write();}
  report.portalComparison=[];for(const id of ['R01','R02','R04','R05','R10','R12','R16','R21']){try{await page.evaluate(()=>window.__pzMXQA.setPortal(false));const off=await page.evaluate(id=>window.__pzMXQA.capture(id),id);await page.evaluate(()=>window.__pzMXQA.setPortal(true));const on=await page.evaluate(id=>window.__pzMXQA.capture(id),id);const base=off.metrics,cur=on.metrics,row={id,baseDraws:base.drawCalls,portalDraws:cur.drawCalls,baseTriangles:base.triangles,portalTriangles:cur.triangles,shadowRefresh:cur.shadowRefresh,portal:cur.mxPortal,a11Portal:cur.a11Portal,baseAttribution:base.drawAttribution,portalAttribution:cur.drawAttribution};report.portalComparison.push(row);await fs.writeFile(path.join(out,id+'-portal-off.png'),Buffer.from(off.png.split(',')[1],'base64'));await fs.writeFile(path.join(out,id+'-portal-on.png'),Buffer.from(on.png.split(',')[1],'base64'));console.log('MX portal comparison',JSON.stringify(row));}catch(e){report.errors.push('portal '+id+': '+String(e));}finally{await page.evaluate(()=>window.__pzMXQA.setPortal(false));}await write();}
  // Isolate the new house culler from A10. Compare actual framebuffer pixels;
  // repeat the disabled capture to establish ordinary temporal variation.
  report.a11Comparison=[];
  for(const id of ['R04','R16','R20','R21']){try{
   await page.evaluate(()=>{window.__pzMXQA.setPortal(false);window.__pzMXQA.setA11Portal(false);});
   const baseline=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   const repeat=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   await page.evaluate(()=>window.__pzMXQA.setA11Portal(true));
   const enabled=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   const compare=await page.evaluate(async ({a,b,c})=>{
    async function pixels(src){const bitmap=await createImageBitmap(await (await fetch(src)).blob()),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);bitmap.close();return {width:canvas.width,height:canvas.height,data:ctx.getImageData(0,0,canvas.width,canvas.height).data};}
    const A=await pixels(a),B=await pixels(b),C=await pixels(c);
    function diff(x,y){if(x.width!==y.width||x.height!==y.height)throw Error('Framebuffer size changed');let changed=0,above8=0,sum=0,max=0;for(let i=0;i<x.data.length;i+=4){const d=Math.max(Math.abs(x.data[i]-y.data[i]),Math.abs(x.data[i+1]-y.data[i+1]),Math.abs(x.data[i+2]-y.data[i+2]));if(d)changed++;if(d>8)above8++;sum+=d;max=Math.max(max,d);}const n=x.width*x.height;return {pixels:n,changed,above8,meanMaxChannelDelta:sum/n,maxChannelDelta:max};}
    return {repeatNoise:diff(A,B),cullingDelta:diff(B,C)};
   },{a:baseline.png,b:repeat.png,c:enabled.png});
   const asset=r=>r.metrics.drawAttribution?.filter(x=>x.pass==='main'&&x.asset==='A11').reduce((s,x)=>({calls:s.calls+x.calls,triangles:s.triangles+x.triangles}),{calls:0,triangles:0});
   const row={id,off:asset(repeat),on:asset(enabled),offTotal:repeat.metrics.drawCalls,onTotal:enabled.metrics.drawCalls,shadowRefresh:enabled.metrics.shadowRefresh,proof:enabled.metrics.a11Portal,...compare};
   if(!row.off||!row.on||!row.proof?.eligible)throw Error('Missing A11 comparison telemetry');
   report.a11Comparison.push(row);for(const [tag,result] of [['off',repeat],['on',enabled],['repeat-baseline',baseline]])await fs.writeFile(path.join(out,id+'-a11-'+tag+'.png'),Buffer.from(result.png.split(',')[1],'base64'));
   console.log('A11 isolated portal comparison',JSON.stringify(row));
  }catch(e){report.errors.push('A11 isolated portal '+id+': '+String(e));}finally{await page.evaluate(()=>window.__pzMXQA.setA11Portal(null));}await write();}
  // A11 furniture LOD is independently opt-in. Measure actual submitted
  // work, not merely the sum of eligible template triangle reductions.
  report.a11FurnitureLOD=[];
  for(const id of ['R04','R16','R21']){try{
   await page.evaluate(()=>{window.__pzMXQA.setPortal(false);window.__pzMXQA.setA11Portal(false);window.__pzMXQA.setA11HVRLOD(false);});
   const off=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   await page.evaluate(()=>window.__pzMXQA.setA11HVRLOD(true));
   const on=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   const stats=await page.evaluate(()=>window.__pzMXQA.hvrLODStats());
   const asset=r=>r.metrics.drawAttribution?.filter(x=>x.pass==='main'&&x.asset==='A11').reduce((s,x)=>({calls:s.calls+x.calls,triangles:s.triangles+x.triangles}),{calls:0,triangles:0});
   const row={id,off:asset(off),on:asset(on),offTotal:off.metrics.drawCalls,onTotal:on.metrics.drawCalls,stats};
   if(!row.off||!row.on||!Number.isInteger(stats.a11Eligible))throw Error('Missing furniture LOD telemetry');
   report.a11FurnitureLOD.push(row);await fs.writeFile(path.join(out,id+'-a11-lod-off.png'),Buffer.from(off.png.split(',')[1],'base64'));await fs.writeFile(path.join(out,id+'-a11-lod-on.png'),Buffer.from(on.png.split(',')[1],'base64'));
   console.log('A11 furniture LOD comparison',JSON.stringify(row));
  }catch(e){report.errors.push('A11 furniture LOD '+id+': '+String(e));}finally{await page.evaluate(()=>{window.__pzMXQA.setA11HVRLOD(false);window.__pzMXQA.setA11Portal(null);});}await write();}
  report.a09Comparison=[];
  for(const id of ['R04','R21']){try{
   await page.evaluate(()=>{window.__pzMXQA.setPortal(false);window.__pzMXQA.setA11Portal(false);window.__pzMXQA.setA09Portal(false);});
   const off=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   await page.evaluate(()=>window.__pzMXQA.setA09Portal(true));
   const on=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   const asset=r=>r.metrics.drawAttribution?.filter(x=>x.pass==='main'&&x.asset==='A09').reduce((s,x)=>({calls:s.calls+x.calls,triangles:s.triangles+x.triangles}),{calls:0,triangles:0});
   const row={id,off:asset(off),on:asset(on),offTotal:off.metrics.drawCalls,onTotal:on.metrics.drawCalls,proof:on.metrics.a09Portal,shadowRefresh:on.metrics.shadowRefresh};
   if(!row.off||!row.on||!Number.isInteger(row.proof?.eligible))throw Error('Missing A09 portal telemetry');
   report.a09Comparison.push(row);for(const [tag,r] of [['off',off],['on',on]])await fs.writeFile(path.join(out,id+'-a09-'+tag+'.png'),Buffer.from(r.png.split(',')[1],'base64'));
   console.log('A09 isolated portal comparison',JSON.stringify(row));
  }catch(e){report.errors.push('A09 isolated portal '+id+': '+String(e));}finally{await page.evaluate(()=>{window.__pzMXQA.setA09Portal(null);window.__pzMXQA.setA11Portal(null);});}await write();}
  // Independent pilots can overlap. Verify their combined effect directly;
  // never add isolated savings together or count LOD changes as occlusion parity.
  report.combinedPortalComparison=[];
  const configureCombined=(portal,lod)=>page.evaluate(({portal,lod})=>{
   const qa=window.__pzMXQA;qa.setPortal(portal);qa.setA11Portal(portal);qa.setA09Portal(portal);qa.setA11HVRLOD(lod);
  },{portal,lod});
  async function captureSteady(id,tag,refreshEvidence){
   for(let attempt=0;attempt<5;attempt++){
    const r=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
    if(r.metrics.shadowRefresh===false)return r;
    refreshEvidence.push({tag,attempt,calls:r.metrics.drawCalls,triangles:r.metrics.triangles,shadowRefresh:r.metrics.shadowRefresh,attribution:r.metrics.drawAttribution});
    await fs.writeFile(path.join(out,id+'-combined-'+tag+'-refresh-'+attempt+'.png'),Buffer.from(r.png.split(',')[1],'base64'));
   }
   throw Error('No matched steady-state frame for '+id+' '+tag);
  }
  for(const id of ['R04','R21']){try{
   const refreshEvidence=[];
   await configureCombined(false,false);
   const baseline=await captureSteady(id,'baseline',refreshEvidence);
   const repeat=await captureSteady(id,'repeat',refreshEvidence);
   await configureCombined(true,false);
   const portals=await captureSteady(id,'portals',refreshEvidence);
   await configureCombined(true,true);
   const all=await captureSteady(id,'all',refreshEvidence);
   const metrics=r=>({calls:r.metrics.drawCalls,triangles:r.metrics.triangles,shadowRefresh:r.metrics.shadowRefresh,attribution:r.metrics.drawAttribution,mx:r.metrics.mxPortal,a11:r.metrics.a11Portal,a09:r.metrics.a09Portal});
   const pixels=await page.evaluate(async ({base,repeat,portals,all})=>{
    async function decode(src){const bitmap=await createImageBitmap(await (await fetch(src)).blob()),canvas=document.createElement('canvas');canvas.width=bitmap.width;canvas.height=bitmap.height;const ctx=canvas.getContext('2d',{willReadFrequently:true});ctx.drawImage(bitmap,0,0);bitmap.close();return {w:canvas.width,h:canvas.height,data:ctx.getImageData(0,0,canvas.width,canvas.height).data};}
    function diff(a,b){if(a.w!==b.w||a.h!==b.h)throw Error('Framebuffer dimensions changed');let sum=0,changed=0,above8=0;for(let i=0;i<a.data.length;i+=4){const d=Math.max(Math.abs(a.data[i]-b.data[i]),Math.abs(a.data[i+1]-b.data[i+1]),Math.abs(a.data[i+2]-b.data[i+2]));sum+=d;if(d)changed++;if(d>8)above8++;}return {pixels:a.w*a.h,changed,above8,meanMaxChannelDelta:sum/(a.w*a.h)};}
    const A=await decode(base),B=await decode(repeat),C=await decode(portals),D=await decode(all);return {repeatNoise:diff(A,B),portalDelta:diff(B,C),lodDelta:diff(C,D)};
   },{base:baseline.png,repeat:repeat.png,portals:portals.png,all:all.png});
   const row={id,refreshEvidence,baseline:metrics(repeat),portals:metrics(portals),all:metrics(all),lod:await page.evaluate(()=>window.__pzMXQA.hvrLODStats()),...pixels};
   report.combinedPortalComparison.push(row);
   for(const [tag,r] of [['off',repeat],['portals',portals],['all',all]])await fs.writeFile(path.join(out,id+'-combined-'+tag+'.png'),Buffer.from(r.png.split(',')[1],'base64'));
   console.log('Combined portal comparison',JSON.stringify(row));
   if(!row.baseline.attribution?.length||!row.portals.attribution?.length||!row.all.attribution?.length)throw Error('Missing combined attribution');
   if(row.portals.calls>=row.baseline.calls)throw Error('Combined portals did not reduce submissions');
   if(row.all.triangles>row.portals.triangles)throw Error('Combined distant LOD increased submitted triangles');
   // Conservative screening tolerance for these fixed distant views; screenshots
   // remain required for human review, not a proof of universal visual equivalence.
   if(row.portalDelta.above8>Math.max(row.portalDelta.pixels*.0025,row.repeatNoise.above8*4)||row.portalDelta.meanMaxChannelDelta>Math.max(.1,row.repeatNoise.meanMaxChannelDelta*4))throw Error('Combined portal pixel delta exceeds screening tolerance');
  }catch(e){report.errors.push('Combined portal '+id+': '+String(e));}finally{await configureCombined(false,false);await page.evaluate(()=>{window.__pzMXQA.setA09Portal(null);window.__pzMXQA.setA11Portal(null);});}await write();}
  report.backdropChunkComparison=[];
  for(const id of ['R04','R16','R21']){try{
   await configureCombined(false,false);
   if(!await page.evaluate(()=>window.__pzMXQA.setBackdropChunks(false)))throw Error('Original backdrop unavailable');
   const base=await page.evaluate(id=>window.__pzMXQA.capture(id),id),repeat=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   if(!await page.evaluate(()=>window.__pzMXQA.setBackdropChunks(true)))throw Error('Chunked backdrop unavailable');
   const on=await page.evaluate(id=>window.__pzMXQA.capture(id),id);
   const asset=r=>r.metrics.drawAttribution.filter(x=>x.pass==='main'&&x.asset==='A02').reduce((s,x)=>({calls:s.calls+x.calls,triangles:s.triangles+x.triangles}),{calls:0,triangles:0});
   const pixel=await page.evaluate(async ({base,repeat,on})=>{
    async function decode(src){const im=await createImageBitmap(await(await fetch(src)).blob()),c=document.createElement('canvas');c.width=im.width;c.height=im.height;const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0);im.close();return {w:c.width,h:c.height,data:ctx.getImageData(0,0,c.width,c.height).data};}
    function diff(a,b){if(a.w!==b.w||a.h!==b.h)throw Error('Framebuffer dimensions changed');let sum=0,above8=0;for(let i=0;i<a.data.length;i+=4){const d=Math.max(Math.abs(a.data[i]-b.data[i]),Math.abs(a.data[i+1]-b.data[i+1]),Math.abs(a.data[i+2]-b.data[i+2]));sum+=d;if(d>8)above8++;}return {pixels:a.w*a.h,above8,meanMaxChannelDelta:sum/(a.w*a.h)};}
    const a=await decode(base),b=await decode(repeat),c=await decode(on);return {repeatNoise:diff(a,b),chunkDelta:diff(b,c)};
   },{base:base.png,repeat:repeat.png,on:on.png});
   const row={id,off:asset(repeat),on:asset(on),offTotal:repeat.metrics.drawCalls,onTotal:on.metrics.drawCalls,stats:await page.evaluate(()=>window.__pzMXQA.backdropChunkStats()),...pixel};report.backdropChunkComparison.push(row);
   for(const [tag,r] of [['off',repeat],['on',on]])await fs.writeFile(path.join(out,id+'-backdrop-chunks-'+tag+'.png'),Buffer.from(r.png.split(',')[1],'base64'));
   console.log('Backdrop chunk comparison',JSON.stringify(row));
   if(!row.off.calls||!row.on.calls||row.on.triangles>row.off.triangles)throw Error('Backdrop missing or submitted triangle count increased');
   if(row.chunkDelta.above8>Math.max(row.chunkDelta.pixels*.0025,row.repeatNoise.above8*4)||row.chunkDelta.meanMaxChannelDelta>Math.max(.1,row.repeatNoise.meanMaxChannelDelta*4))throw Error('Backdrop chunk pixel delta exceeds screening tolerance');
  }catch(e){report.errors.push('Backdrop chunks '+id+': '+String(e));}finally{await page.evaluate(()=>window.__pzMXQA.setBackdropChunks(false));}await write();}
  if(engine){
   // Keep the original camera comparison unmodified. Then use a separate
   // real browser page to verify the optional worker-backed spatial boot.
   const workerPage=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1});
   try{
    await workerPage.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('blob:')||r.request().url().startsWith('data:')?r.continue():r.abort());
    workerPage.on('pageerror',e=>report.errors.push('worker path: '+String(e).slice(0,400)));
    await workerPage.goto(origin+'/?mxQA=1&actors=off&mxPortal=off&workerSpatial=on&spatial=on',{waitUntil:'domcontentloaded',timeout:35000});
    await workerPage.waitForFunction(()=>document.getElementById('hillview-startup')?.hidden||document.getElementById('hillview-startup')?.dataset.state==='error',{},{timeout:110000});
    const proof=await workerPage.evaluate(()=>({ready:document.getElementById('hillview-startup').hidden,qa:!!window.__pzMXQA,stats:window.__pzMajorPerf?.().spatialWorker,transport:window.__pzWorkerStats?.()}));
    report.workerSpatial=proof;if(!proof.ready||!proof.qa||!proof.stats||proof.stats.completed<1)throw Error('No completed real spatial worker job: '+JSON.stringify(proof));
    const result=await workerPage.evaluate(()=>window.__pzMXQA.capture('R10'));
    if(!result?.png||!result.metrics?.drawCalls)throw Error('Worker-enabled framebuffer capture failed');
    await fs.writeFile(path.join(out,'R10-worker-spatial.png'),Buffer.from(result.png.split(',')[1],'base64'));console.log('PZ worker spatial proof',JSON.stringify(proof));
   }catch(e){report.errors.push('worker spatial: '+String(e));}finally{await workerPage.close();}
  }
  if(engine){report.engineProfile=await page.evaluate(()=>window.__pzEngineProfile.report());if(!report.engineProfile?.sampleCount)report.errors.push('No engine phase samples');console.log('PZ engine profile',JSON.stringify(report.engineProfile));}report.geometry=await page.evaluate(()=>window.__pzMXQA.geometry());if(engine){const a=report.geometry?.apartment;if(!a||a.compactedBatches<1||a.staticBytesAfter>=a.staticBytesBefore)report.errors.push('Apartment buffer compaction did not reduce storage');console.log('PZ apartment geometry storage',JSON.stringify(a));report.hvrOptimization=await page.evaluate(()=>window.__hvrOptimization());console.log('PZ HVR instancing',JSON.stringify(report.hvrOptimization));report.compressedTextures=await page.evaluate(()=>window.__pzMajorPerf().compressedTextures);console.log('PZ texture compression',JSON.stringify(report.compressedTextures));}
  if(engine){
   let gameplay;
   const launch=()=>chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true,timeout:35000});
   const url=origin+'/?actors=off&acceptance=on&chunkSave=on&distantSim=on&worldChunks=on&worldPlan=on&proceduralProps=on&coreRenderStream=on&casterStream=on&embeddedKtx2=on';
   const boot=async(storageState)=>{gameplay=await launch();const context=await gameplay.newContext({viewport:{width:800,height:450},deviceScaleFactor:1,...(storageState?{storageState}:{})}),p=await context.newPage();
    await p.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('blob:')||r.request().url().startsWith('data:')?r.continue():r.abort());
    p.on('pageerror',e=>report.errors.push('gameplay: '+String(e).slice(0,400)));
    await p.goto(url,{waitUntil:'domcontentloaded',timeout:35000});await p.waitForFunction(()=>document.getElementById('hillview-startup')?.hidden||document.getElementById('hillview-startup')?.dataset.state==='error',{},{timeout:120000});
    if(!await p.evaluate(()=>document.getElementById('hillview-startup').hidden&&!!window.__pzAcceptance))throw Error('Gameplay acceptance startup failed');
    return {context,p};};
   const phase=p=>p.evaluate(()=>document.getElementById('svScreen').dataset.page);
   const pause=async p=>{if(await phase(p)==='play'){await p.keyboard.press('Escape');await p.waitForFunction(()=>document.getElementById('svScreen').dataset.page==='pause',{},{timeout:8000});}if(await phase(p)!=='pause')throw Error('Ordinary pause menu unavailable');};
   const snap=p=>p.evaluate(()=>window.__pzAcceptance.snapshot());
   try{
    const first=await boot();await first.p.getByRole('button',{name:'New Game',exact:true}).click();await first.p.waitForFunction(()=>['play','pause'].includes(document.getElementById('svScreen').dataset.page),{},{timeout:15000});
    await pause(first.p);await first.p.getByRole('button',{name:'Save Game',exact:true}).click();const before=await snap(first.p);
    const raw=await first.p.evaluate(()=>localStorage.getItem('pz.hillview.survival.v4'));if(!raw)throw Error('Ordinary save not written');
    const nativeStats=await first.p.evaluate(()=>window.__pzMajorPerf().nativeProps);if(!nativeStats||nativeStats.templateDrawsSaved<1)throw Error('Native batching telemetry absent');report.nativeProps=nativeStats;console.log('PZ native template optimization',JSON.stringify(nativeStats));
    report.coreRenderResidency=await first.p.evaluate(()=>window.__pzMajorPerf().coreRenderResidency);report.embeddedGLB=await first.p.evaluate(()=>window.__pzMajorPerf().embeddedGLB);if(!report.coreRenderResidency?.eligible)throw Error('Core render streaming recipes absent');console.log('PZ core render residency',JSON.stringify(report.coreRenderResidency));console.log('PZ embedded GLB variants',JSON.stringify(report.embeddedGLB));const plan=await first.p.evaluate(()=>window.__pzWorldGeneration());if(plan.generators.filter(g=>g.generated).length!==16||!plan.chunks?.cells?.length)throw Error('World generator ownership incomplete');
    const staticProps=await first.p.evaluate(()=>window.__pzBatch02().placements);if(!staticProps.some(p=>p.id==='A10-25-armchair'))throw Error('Native prop placement missing');
    const stored=await first.context.storageState();await gameplay.close();gameplay=null;
    const second=await boot(stored);await second.p.getByRole('button',{name:'Continue',exact:true}).click();await second.p.waitForFunction(()=>['play','pause'].includes(document.getElementById('svScreen').dataset.page),{},{timeout:15000});await pause(second.p);
    const after=await snap(second.p);
    const stable=v=>({mode:v.mode,player:v.player.pos.map(n=>Math.round(n*1000)/1000),items:v.survival.itemState.items.map(i=>i.instanceId).sort(),actors:v.infected.map(m=>[m.id,m.hp]).sort((a,b)=>a[0]-b[0]),wildlife:v.world.slots.resident.wildlife});
    const A=stable(before),B=stable(after);if(!A.wildlife||!B.wildlife)throw Error('Wildlife snapshot missing');if(JSON.stringify(A)!==JSON.stringify(B))throw Error('Fresh browser save/continue identity mismatch');
    report.gameplayRestart={status:'PASS',scope:'short ordinary menu save/continue, fresh Chromium process, software WebGL, actor model fallback',mode:before.mode,items:A.items.length,infected:A.actors.length,position:A.player,storageFormat:JSON.parse(raw).format??'schema4',worldGenerators:16,worldCells:plan.chunks.cells.length,nativePropPlacements:staticProps.length,productionAcceptance:'UNVERIFIED'};
    console.log('PZ gameplay restart',JSON.stringify(report.gameplayRestart));
   }catch(e){report.errors.push('gameplay restart: '+String(e));}finally{if(gameplay)await gameplay.close().catch(()=>{});}
  }
  report.status=report.errors.length||report.captures.length!==ids.length?'ERRORS':'CAPTURED';
 }catch(e){report.status='BLOCKED';report.reason=String(e).slice(0,1000);console.warn('MX browser blocker',report.reason);}
 finally{await write();console.log('MX browser evidence',JSON.stringify({status:report.status,captures:report.captures.length,errors:report.errors.slice(0,3),reason:report.reason}));if(browser)await browser.close().catch(()=>{});if(server)server.close();if(report.status!=='CAPTURED')process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1;});

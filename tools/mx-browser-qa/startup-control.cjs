// Real control benchmark: fresh context for each cold run, two warm starts in
// that context after cache writes. No debug movement or synthetic game ticks.
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),{createReadStream}=require('node:fs'),os=require('node:os'),{chromium}=require('playwright-core');
const root=path.resolve('dist'),baseline=process.argv.includes('--baseline'),profile=baseline?'reference':'staged',out=path.join(root,'qa-startup-control-'+profile);
const report={profile,commit:process.env.GITHUB_SHA??null,environment:{renderer:'Chromium ANGLE SwiftShader (software), not physical RTX2050',viewport:[800,450],cpu:os.cpus()[0]?.model,logicalCPUs:os.cpus().length,ramBytes:os.totalmem(),node:process.version},samples:[],errors:[],status:'UNVERIFIED'};
const types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.bin':'application/octet-stream','.wasm':'application/wasm','.png':'image/png','.ktx2':'image/ktx2'};
let browser,server;const write=()=>fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
const summary=rows=>{const a=rows.map(r=>r.controlMs).sort((x,y)=>x-y),pct=p=>a[Math.ceil(a.length*p)-1];return {count:a.length,median:a.length%2?a[(a.length-1)/2]:(a[a.length/2-1]+a[a.length/2])/2,p95:pct(.95),worst:a.at(-1)};};
(async()=>{await fs.mkdir(out,{recursive:true});try{
 server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(!f.startsWith(root+path.sep))throw Error('outside');const st=await fs.stat(f);if(!st.isFile())throw Error('not file');res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':st.size,'Cache-Control':u.pathname.startsWith('/pz-assets/')||u.pathname.startsWith('/pz-modules/')?'public, max-age=31536000, immutable':'no-store'});createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 for(let group=0;group<5;group++){const context=await browser.newContext({viewport:{width:800,height:450},deviceScaleFactor:1});try{
  for(let iteration=0;iteration<3;iteration++){const kind=iteration?'warm':'cold',page=await context.newPage(),errors=[];try{
   page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
   await page.goto(origin+'/?startup=fast&stagedStartup='+(baseline?'off':'on'),{waitUntil:'domcontentloaded',timeout:60000});
   await page.waitForFunction(()=>window.__pzStartup||document.getElementById('hillview-startup')?.dataset.state==='error',{},{timeout:180000});
   const startup=await page.evaluate(()=>window.__pzStartup??null);if(!startup)throw Error('Startup failed');
   if(kind==='warm'&&(!(startup.houseCache?.hits>0)||startup.terrainCache?.hits!==1||startup.roadCache?.hits!==1||!(startup.textureCache?.hits>0)))throw Error('Warm cache not reused');
   const actionAt=await page.evaluate(()=>performance.now());await page.getByRole('button',{name:'New Game',exact:true}).click();
   await page.waitForFunction(()=>document.getElementById('svScreen').dataset.page==='play',{},{timeout:30000});
   if(!await page.evaluate(()=>!!document.pointerLockElement))await page.locator('canvas').first().click({position:{x:150,y:150}});
   await page.waitForFunction(()=>!!document.pointerLockElement,{},{timeout:15000});
   const inputAt=await page.evaluate(()=>performance.now());
   for(const k of ['w','s','a','d']){await page.keyboard.down(k);try{await page.waitForFunction(()=>!!window.__pzStartupControl?.().firstPlayable,{},{timeout:12000});break;}catch(e){if(!String(e).includes('Timeout'))throw e;}finally{await page.keyboard.up(k);}}
   const evidence=await page.evaluate(()=>window.__pzStartupControl());if(!evidence.firstPlayable||!Number.isFinite(evidence.firstPlayable.atMs)||evidence.firstPlayable.distance<=0||errors.length)throw Error('Responsive control not verified: '+JSON.stringify(errors));
   const row={group,iteration,kind,controlMs:evidence.firstPlayable.atMs,menuMs:evidence.marks.menuReady,firstRenderMs:evidence.marks.firstRenderedFrame,menuActionMs:actionAt,inputMs:inputAt,inputResponseMs:evidence.firstPlayable.atMs-inputAt,firstPlayableFrameMs:evidence.firstPlayable.frameMs,startup,evidence,errors};report.samples.push(row);await write();console.log('PZ control startup',JSON.stringify({group,iteration,kind,controlMs:row.controlMs,menuMs:row.menuMs,inputResponseMs:row.inputResponseMs,backdrop:startup.backdropPrep}));
   if(group===0&&iteration<2)await page.screenshot({path:path.join(out,kind+'-playable.png'),timeout:90000});
   if(kind==='cold')await page.waitForFunction(()=>[window.__pzTextureCache(),window.__pzTerrainCache(),window.__pzRoadCache(),window.__pzHouseCache()].every(x=>x.state==='saved'),{},{timeout:60000});
   if(!await page.evaluate(()=>document.getElementById('svScreen').dataset.page==='play'))throw Error('Not in gameplay after input');
  }finally{await page.close();}}
 }finally{await context.close();}}
 report.cold=summary(report.samples.filter(x=>x.kind==='cold'));report.warm=summary(report.samples.filter(x=>x.kind==='warm'));report.targets={coldMedian:report.cold.median<=8000,coldP95:report.cold.p95<=8000,warmMedian:report.warm.median<=3000,warmP95:report.warm.p95<=3000};report.status='PASS';report.targetStatus=Object.values(report.targets).every(Boolean)?'PASS':'FAIL';console.log('PZ startup control summary',JSON.stringify({profile,cold:report.cold,warm:report.warm,targetStatus:report.targetStatus}));
 }catch(e){report.status='FAIL';report.errors.push(String(e));process.exitCode=1;}finally{await write();await browser?.close();server?.close();}
})();

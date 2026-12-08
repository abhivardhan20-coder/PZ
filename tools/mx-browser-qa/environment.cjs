// Real game framebuffer captures using the existing pinned Chromium QA dependency.
// These are developer inspection views, not certified reference matches or hardware benchmarks.
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),{createReadStream}=require('node:fs');
const {chromium}=require('playwright-core'),assert=require('node:assert/strict');
const root=path.resolve('dist'),out=path.join(root,'qa-environment'),report={status:'RUNNING',commit:process.env.GITHUB_SHA??null,renderer:'software WebGL',captures:[],errors:[],referenceParity:'UNVERIFIED',hardwareAcceptance:'UNVERIFIED'};
let server,browser;
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.bin':'application/octet-stream','.wasm':'application/wasm','.png':'image/png','.ktx2':'image/ktx2'};
const write=()=>fs.writeFile(path.join(out,'report.json'),JSON.stringify(report,null,2));
(async()=>{await fs.mkdir(out,{recursive:true});await write();try{
 server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(!f.startsWith(root+path.sep))throw Error('outside');const st=await fs.stat(f);if(!st.isFile())throw Error('not file');res.writeHead(200,{'Content-Type':mime[path.extname(f)]??'application/octet-stream','Content-Length':st.size});createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true,timeout:35000});
 const page=await browser.newPage({viewport:{width:1280,height:720},deviceScaleFactor:1});
 await page.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('blob:')||r.request().url().startsWith('data:')?r.continue():r.abort());
 page.on('pageerror',e=>report.errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text());});
 await page.goto(origin+'/?envQA=1&actors=off',{waitUntil:'domcontentloaded',timeout:35000});
 await page.waitForFunction(()=>document.getElementById('hillview-startup')?.hidden||document.getElementById('hillview-startup')?.dataset.state==='error',{},{timeout:150000});
 assert.ok(await page.evaluate(()=>window.__gpuReady&&!!window.__pzEnvironmentQA),'Environment QA startup failed');
 await page.evaluate(()=>{const s=document.getElementById('quality');s.value='medium';s.dispatchEvent(new Event('change'));});
 for(const id of ['R01','R02','RAIN_INTERIOR','RAIN_NIGHT']){
   const v=await page.evaluate(id=>Promise.race([window.__pzEnvironmentQA.capture(id),new Promise((_,reject)=>setTimeout(()=>reject(Error('Capture timeout')),30000))]),id);
   const bytes=Buffer.from(v.png.split(',')[1],'base64');assert.ok(bytes.length>4000&&bytes.readUInt32BE(16)>=100&&bytes.readUInt32BE(20)>=100);
   assert.equal(v.rain.violations,0);if(id!=='R01')assert.ok(v.rain.active>0);else assert.equal(v.rain.active,0);
   await fs.writeFile(path.join(out,id+'.png'),bytes);report.captures.push({id,file:id+'.png',bytes:bytes.length,environment:v.environment,rain:v.rain,camera:v.camera,metrics:v.metrics,gpu:v.gpu});await write();
   if(id==='RAIN_INTERIOR'){const s=await page.evaluate(()=>window.__pzEnvironmentQA.shelter());assert.ok(s.roof>s.cameraY,'Interior camera not beneath roof');report.shelter=s;}
 }
 report.roundtrip=await page.evaluate(()=>window.__pzEnvironmentQA.saveRoundtrip());assert.deepEqual(report.roundtrip.after,report.roundtrip.before);
 report.wipers=await page.evaluate(()=>window.__pzEnvironmentQA.wiperProbe());assert.ok(report.wipers.supported>0&&report.wipers.moved);
 await page.goto(origin+'/?envQA=1&acceptance=on&envSoak=rain-night',{waitUntil:'domcontentloaded',timeout:35000});
 await page.waitForFunction(()=>window.__gpuReady&&!!window.__pzEnvironmentQA,{},{timeout:150000});
 await page.getByRole('button',{name:'New Game',exact:true}).click();
 await page.waitForFunction(()=>document.getElementById('svScreen').dataset.page==='play',{},{timeout:20000});
 if(!await page.evaluate(()=>!!document.pointerLockElement))await page.locator('canvas').first().click({position:{x:150,y:150}});
 await page.waitForFunction(()=>document.pointerLockElement&&window.__pzEnvironmentQA.cloth()?.cloth?.primitives>0,{},{timeout:20000});
 await page.keyboard.down('w');try{await page.waitForTimeout(1500);}finally{await page.keyboard.up('w');}
 report.clothing=await page.evaluate(()=>({skin:window.__pzEnvironmentQA.cloth(),environment:window.__pzEnvironmentQA.snapshot()}));
 assert.ok(report.clothing.skin.cloth.primitives>0);assert.ok(report.clothing.environment.precipitation>.8);assert.ok(report.clothing.environment.daylight<.1);
 await page.screenshot({path:path.join(out,'RAIN_PLAYER.png')});
 assert.deepEqual(report.errors,[]);report.status='PASS';
 }catch(e){report.status='FAIL';report.errors.push(String(e));process.exitCode=1;}finally{await write();await browser?.close();server?.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});

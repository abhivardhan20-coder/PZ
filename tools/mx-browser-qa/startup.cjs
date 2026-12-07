// Compare first-view and full shader warm-up on fresh browser contexts.
const fs=require('node:fs/promises'),path=require('node:path'),http=require('node:http'),{createReadStream}=require('node:fs'),{chromium}=require('playwright-core');
const root=path.resolve('dist'),out=path.join(root,'qa-mx'),types={'.html':'text/html','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.bin':'application/octet-stream','.wasm':'application/wasm','.png':'image/png','.ktx2':'image/ktx2'};
(async()=>{let browser,server;const report={renderer:'SwiftShader, not RTX2050',runs:[]};await fs.mkdir(out,{recursive:true});try{
 server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),f=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(!f.startsWith(root+path.sep))throw Error('outside');const st=await fs.stat(f);if(!st.isFile())throw Error('not file');res.writeHead(200,{'Content-Type':types[path.extname(f)]??'application/octet-stream','Content-Length':st.size});createReadStream(f).pipe(res);}catch{res.writeHead(404).end();}});
 await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
 for(const mode of ['full','fast']){
 browser=await chromium.launch({headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
 const page=await browser.newPage({viewport:{width:800,height:450},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(String(e)));const begin=Date.now();
 await page.goto(origin+'/?startup='+mode,{waitUntil:'domcontentloaded',timeout:60000});
 await page.waitForFunction(()=>window.__pzStartup||document.getElementById('hillview-startup')?.dataset.state==='error',{},{timeout:240000});
 const profile=await page.evaluate(()=>({profile:window.__pzStartup??null,ready:window.__gpuReady===true,error:document.getElementById('hvBootHint')?.textContent,contextLost:window.__a10?.renderer.getContext().isContextLost()}));
 const row={mode,navigationMs:Date.now()-begin,...profile,errors};report.runs.push(row);console.log('PZ startup comparison',JSON.stringify(row));await fs.writeFile(path.join(out,'startup-comparison.json'),JSON.stringify(report,null,2));if(!profile.ready||!profile.profile||profile.contextLost||errors.length)throw Error('Startup verification failed '+mode);await browser.close();browser=null;
 }
 report.differenceMs=report.runs[0].navigationMs-report.runs[1].navigationMs;report.status='PASS';console.log('PZ startup difference',report.differenceMs);
 }catch(e){report.status='FAIL';report.error=String(e);process.exitCode=1;}finally{await fs.writeFile(path.join(out,'startup-comparison.json'),JSON.stringify(report,null,2));await browser?.close();server?.close();}
})();

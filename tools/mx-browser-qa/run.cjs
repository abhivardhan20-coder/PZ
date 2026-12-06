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
  server=http.createServer(async(req,res)=>{try{const u=new URL(req.url,'http://localhost'),file=path.resolve(root,'.'+(u.pathname==='/'?'/index.html':decodeURIComponent(u.pathname)));if(!file.startsWith(root+path.sep))throw Error('outside');const st=await fs.stat(file);if(!st.isFile())throw Error('not file');res.writeHead(200,{'Content-Type':mime[path.extname(file)]??'application/octet-stream','Content-Length':st.size});createReadStream(file).pipe(res);}catch{res.writeHead(404).end();}});
  await new Promise(r=>server.listen(0,'127.0.0.1',r));const origin='http://127.0.0.1:'+server.address().port;
  browser=await chromium.launch({args:['--no-sandbox','--disable-dev-shm-usage','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],headless:true,timeout:35000});
  const page=await browser.newPage({viewport:{width:960,height:540},deviceScaleFactor:1});
  await page.route('**/*',r=>r.request().url().startsWith(origin)||r.request().url().startsWith('blob:')||r.request().url().startsWith('data:')?r.continue():r.abort());
  page.on('pageerror',e=>report.errors.push(String(e).slice(0,500)));
  page.on('console',m=>{if(m.type()==='error')report.errors.push(m.text().slice(0,500));else if(m.type()==='warning'&&report.warnings.length<20)report.warnings.push(m.text().slice(0,500));});
  await page.goto(origin+'/?mxQA=1&actors=off',{waitUntil:'domcontentloaded',timeout:35000});
  await page.waitForFunction(()=>document.getElementById('hillview-startup')?.hidden||document.getElementById('hillview-startup')?.dataset.state==='error',{},{timeout:85000});
  const state=await page.evaluate(()=>({ready:document.getElementById('hillview-startup').hidden,error:document.getElementById('hvBootHint')?.textContent,qa:!!window.__pzMXQA}));
  if(!state.ready||!state.qa)throw Error('Game startup/QA failed: '+JSON.stringify(state));
  report.startup=state;await write();
  await page.evaluate(()=>{document.body.classList.add('hide-panel');const s=document.getElementById('quality');if(s){s.value='low';s.dispatchEvent(new Event('change'));} });
  await page.addStyleTag({content:'#panel,#svScreen,#svDevStrip,#svHUD,#svFeedback,#interaction,button,select { visibility:hidden !important }'});
  const ids=await page.evaluate(()=>window.__pzMXQA.views);
  for(const id of ids){
   const before=await page.evaluate(()=>window.__pzMXQA.metrics().renderCount??0);
   let ok=await page.evaluate(id=>window.__pzMXQA.inspect(id),id);
   if(!ok){await page.keyboard.press('F3');ok=await page.evaluate(id=>window.__pzMXQA.inspect(id),id);}
   if(!ok){report.errors.push('Inspection rejected '+id);await write();continue;}
   await page.waitForFunction(n=>(window.__pzMXQA.metrics().renderCount??0)>n,before,{timeout:12000});
   await page.screenshot({path:path.join(out,id+'.png'),timeout:15000});
   const metrics=await page.evaluate(()=>window.__pzMXQA.metrics());
   report.captures.push({id,file:id+'.png',drawCalls:metrics.drawCalls,triangles:metrics.triangles,width:metrics.width,height:metrics.height});
   await write();console.log('MX browser captured',id,metrics.drawCalls,metrics.triangles);
  }
  report.status=report.errors.length||report.captures.length!==ids.length?'ERRORS':'CAPTURED';report.geometry=await page.evaluate(()=>window.__pzMXQA.geometry());
 }catch(e){report.status='BLOCKED';report.reason=String(e).slice(0,1000);console.warn('MX browser blocker',report.reason);}
 finally{await write();console.log('MX browser evidence',JSON.stringify({status:report.status,captures:report.captures.length,errors:report.errors.slice(0,3),reason:report.reason}));if(browser)await browser.close().catch(()=>{});if(server)server.close();if(report.status!=='CAPTURED')process.exitCode=1;}
})().catch(e=>{console.error(e);process.exitCode=1;});

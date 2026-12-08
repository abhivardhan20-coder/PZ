
(()=>{
 const id=n=>document.getElementById(n),root=id('hillview-startup'),bar=id('hvBootBar');
 const stages=[
  ['Loading bundled dependencies',typeof globalThis.__pzReadAsset==='function'?'Loading the graphics engine and required game systems.':'Reading the offline world and its graphics engine.'],
  ['Creating the WebGL2 renderer','Opening the GPU connection.'],
  ['Building the Hillview scene','Assembling the terrain, streets, buildings and interiors.'],
  ['Preparing lighting and camera','Setting up sky, shadows and the starting viewpoint.'],
  ['Validating scene geometry','Checking mesh and buffer data before it reaches the GPU.'],
  ['Warming GPU shaders','Compiling graphics programs. This can take longer on a cold start.'],
  ['Drawing the first frame','Rendering Hillview before handing you the controls.'],
 ];
 const start=performance.now(),key='pz.hillview.lastStartup.s.v1';let phase=stages[0][0],phaseAt=start,finishedAt=null;const timings=[];
 function mark(name){const now=performance.now();if(name===phase)return;timings.push({name:phase,ms:Math.max(0,now-phaseAt)});phase=name;phaseAt=now;}
 function report(){const now=finishedAt??performance.now();return {totalMs:Math.max(0,now-start),stages:[...timings,{name:phase,ms:Math.max(0,now-phaseAt)}]};}
 const elapsed=()=>Math.max(0,(performance.now()-start)/1000);
 const time=s=>s<60?Math.floor(s)+' s':Math.floor(s/60)+' min '+(Math.floor(s)%60)+' s';
 const tick=()=>{id('hvBootClock').textContent=time(elapsed())+' elapsed';};
 let done=false,failed=false;const timer=setInterval(tick,250);
 performance.setResourceTimingBufferSize?.(2000);const longTasks=[];let longTaskObserver;try{longTaskObserver=new PerformanceObserver(list=>{for(const e of list.getEntries())if(longTasks.length<2000)longTasks.push({startMs:e.startTime,durationMs:e.duration});});longTaskObserver.observe({type:'longtask',buffered:true});}catch{}
 function waterfall(){const n=performance.getEntriesByType('navigation')[0],resources=performance.getEntriesByType('resource'),js=resources.filter(e=>/\.(?:mjs|js)(?:\?|$)/.test(e.name));return {navigation:n?{startMs:n.startTime,requestStart:n.requestStart,responseStart:n.responseStart,responseEnd:n.responseEnd,domInteractive:n.domInteractive,domContentLoadedEventEnd:n.domContentLoadedEventEnd,transferSize:n.transferSize}:null,javascript:{requests:js.length,transferBytes:js.reduce((s,e)=>s+e.transferSize,0),encodedBytes:js.reduce((s,e)=>s+e.encodedBodySize,0),firstStartMs:js.length?Math.min(...js.map(e=>e.startTime)):null,lastResponseMs:js.length?Math.max(...js.map(e=>e.responseEnd)):null},longTasks:longTasks.slice(),limits:'Resource timing does not isolate JS parsing or GPU shader compilation from execution; first draw is CPU submission, not GPU completion.'};}
 const watchdog=setTimeout(()=>window.__hillviewBoot.fail('Startup exceeded 180 seconds. Retry the current deployment; your saves remain unchanged.'),180000);
 try{
  const prior=Number(localStorage.getItem(key));
  if(prior>=1&&prior<=1200){id('hvBootPrior').textContent='Last successful start in this browser: '+time(prior)+'.';id('hvBootPrior').hidden=false;}
 }catch{}
 function show(n){
  const [title,description]=stages[n];
  id('hvBootCount').textContent='Step '+(n+1)+' of '+stages.length;
  id('hvBootStage').textContent=title;
  id('hvBootHint').textContent=description;
  for(const [i,seg] of Array.from(bar.children??[]).entries()){
   seg.toggleAttribute('data-reached',i<=n);seg.toggleAttribute('data-current',i===n);
  }
  tick();
 }
 // Give the overlay a real paint opportunity before the next synchronous startup phase.
 function breathe(){return new Promise(resolve=>{
  if(document.visibilityState==='hidden'){setTimeout(resolve,0);return;}
  let pending=true,timer=setTimeout(finish,110);
  function finish(){if(pending){pending=false;clearTimeout(timer);resolve();}}
  requestAnimationFrame(()=>{if(pending)requestAnimationFrame(finish);});
 });}
 // A deployment can replace a content-addressed module while an older HTML
 // document is still booting. Refresh the entire import map, not the failed
 // module URL. Limit automatic recovery to one navigation; keep all saves.
 const recoveryKey='__pzBootRetry';
 const webRelease=()=>!!globalThis.__pzAssetIndex&&['https:','http:'].includes(location.protocol);
 const currentURL=()=>new URL(location.href);
 function fresh(manual=false){
  if(!webRelease()){if(manual)location.reload();return false;}
  const url=currentURL();if(!manual&&url.searchParams.has(recoveryKey))return false;
  url.searchParams.set(recoveryKey,String(Date.now()));done=true;failed=true;clearInterval(timer);clearTimeout(watchdog);
  id('hvBootStage').textContent='Refreshing Hillview deployment';
  id('hvBootHint').textContent='Getting the current game modules. Your save data is unchanged.';
  location.replace(url.href);return true;
 }
 const importFailure=message=>/failed to fetch dynamically imported module|error loading dynamically imported module|importing a module script failed|failed to load module script|error loading module script/i.test(String(message));
 function moduleResourceError(event){
  if(done||!webRelease())return;const target=event.target;
  if(target?.tagName!=='SCRIPT'||!target.src)return;
  try{const u=new URL(target.src,location.href);if(u.origin!==location.origin||!u.pathname.startsWith('/pz-modules/'))return;
   window.__hillviewBoot.fail('Failed to load module script: '+u.pathname);
  }catch{}
 }
 window.addEventListener('error',moduleResourceError,true);
 id('hvBootRetry').addEventListener('click',()=>fresh(true));
 show(0);
 window.__hillviewBoot={
  async step(name){if(done)return;mark(name);const i=stages.findIndex(s=>s[0]===name);if(i>=0)show(i);else{id('hvBootStage').textContent=name;id('hvBootHint').textContent='Preparing required game assets.';tick();}await breathe();},
  report,waterfall,finishWaterfall(){longTaskObserver?.disconnect();},cancelled:()=>failed,job(name,completed,total){if(done)return;id('hvBootHint').textContent='Preparing '+name+' · '+completed+' of '+total+' district asset jobs complete';tick();},
  ready(){if(done)return;done=true;finishedAt=performance.now();tick();clearInterval(timer);clearTimeout(watchdog);try{localStorage.setItem(key,String(Math.max(1,Math.round(elapsed()))));}catch{}root.hidden=true;window.removeEventListener('error',moduleResourceError,true);if(webRelease()){try{const url=currentURL();if(url.searchParams.has(recoveryKey)){url.searchParams.delete(recoveryKey);history.replaceState(history.state,'',url.href);}}catch{}}},
  fail(message,hint=''){if(done)return;if(importFailure(message)&&fresh())return;done=true;failed=true;clearTimeout(watchdog);window.removeEventListener('error',moduleResourceError,true);tick();clearInterval(timer);root.dataset.state='error';id('hvBootStage').textContent='Hillview couldn’t open';id('hvBootHint').textContent=message+(hint?' '+hint.trim():'');const btn=id('hvBootRetry');btn.hidden=false;btn.focus();},
 };
})();

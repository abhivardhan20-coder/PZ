const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync('game/src/host/web-assets.js','utf8');
function fixture(fetch){
 const ctx=vm.createContext({fetch,Uint8Array,__pzAssetIndex:{a:{url:'./pz-assets/a.bin',bytes:3}}});
 vm.runInContext(source,ctx);return ctx.__pzReadAsset;
}
test('requests lazily, shares concurrent work, does not retain finished bytes',async()=>{
 let calls=0;const read=fixture(async(url,opts)=>{calls++;assert.equal(url,'./pz-assets/a.bin');assert.equal(opts.credentials,'same-origin');return {ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer};});
 assert.equal(calls,0);const a=read('a'),b=read('a');assert.equal(a,b);assert.deepEqual(Array.from(await a),[1,2,3]);assert.equal(calls,1);await read('a');assert.equal(calls,2);
});
test('unknown ids, HTTP failures and truncated responses reject; retry is possible',async()=>{
 let calls=0;const read=fixture(async()=>{calls++;return calls===1?{ok:false,status:503}:calls===2?{ok:true,arrayBuffer:async()=>new Uint8Array([1]).buffer}:{ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer};});
 await assert.rejects(read('missing'),/Unknown/);assert.equal(calls,0);await assert.rejects(read('a'),/503/);await assert.rejects(read('a'),/size mismatch/);assert.equal((await read('a')).length,3);
});

const startupSource=fs.readFileSync('game/src/host/startup.js','utf8');
function startupFixture(href='https://game.example/?worldChunks=on#view',web=true){
 const els=new Map(),events={},writes=[],nav=[],historyWrites=[],timeouts=new Map();let nextTimer=0;
 const el=id=>{if(!els.has(id))els.set(id,{children:[],dataset:{},hidden:false,textContent:'',addEventListener(type,f){events[id+':'+type]=f;},focus(){},toggleAttribute(){}});return els.get(id);};
 const u=new URL(href),location={href,protocol:u.protocol,origin:u.origin,replace(url){nav.push(url);},reload(){nav.push('reload');}};
 const window={addEventListener(type,f){events[type]=f;},removeEventListener(type,f){if(events[type]===f)delete events[type];}};
 const ctx=vm.createContext({URL,Date,window,location,history:{state:null,replaceState(a,b,c){historyWrites.push(c);}},document:{getElementById:el},performance:{now:()=>1000,getEntriesByType:()=>[]},setInterval:()=>1,clearInterval(){},setTimeout(f,ms){const id=++nextTimer;timeouts.set(id,{f,ms});return id;},clearTimeout(id){timeouts.delete(id);},localStorage:{getItem:()=>null,setItem:(...a)=>writes.push(a)},...(web?{__pzAssetIndex:{}}:{})});
 vm.runInContext(startupSource,ctx);return {boot:window.__hillviewBoot,events,el,nav,writes,historyWrites,timeouts};
}
test('stale dynamic import refreshes the full release once, preserving URL options and save storage',()=>{const a=startupFixture();a.boot.fail('Failed to fetch dynamically imported module: https://game.example/pz-modules/old/asset.mjs');assert.equal(a.nav.length,1);const u=new URL(a.nav[0]);assert.equal(u.searchParams.get('worldChunks'),'on');assert.equal(u.hash,'#view');assert.ok(u.searchParams.get('__pzBootRetry'));assert.deepEqual(a.writes,[]);a.boot.fail('Failed to fetch dynamically imported module');assert.equal(a.nav.length,1);const b=startupFixture(a.nav[0]);b.boot.fail('Failed to fetch dynamically imported module');assert.equal(b.nav.length,0);assert.equal(b.el('hillview-startup').dataset.state,'error');assert.equal(b.el('hvBootRetry').hidden,false);b.events['hvBootRetry:click']();assert.equal(b.nav.length,1);assert.deepEqual(b.writes,[]);});
test('startup retry handles entry-script 404, but never loops on actual GPU or offline errors',()=>{const a=startupFixture();a.events.error({target:{tagName:'IMG',src:'https://game.example/pz-modules/old/a.mjs'}});assert.equal(a.nav.length,0);a.events.error({target:{tagName:'SCRIPT',src:'https://game.example/pz-modules/old/hillview-host.mjs'}});assert.equal(a.nav.length,1);const b=startupFixture();b.boot.fail('WebGL2 renderer creation failed');assert.equal(b.nav.length,0);assert.equal(b.el('hillview-startup').dataset.state,'error');const c=startupFixture('file:///game.html',false);c.boot.fail('Failed to fetch dynamically imported module');assert.equal(c.nav.length,0);c.events['hvBootRetry:click']();assert.deepEqual(c.nav,['reload']);});
test('successful recovery removes only the transient retry marker',()=>{const a=startupFixture('https://game.example/?worldChunks=on&__pzBootRetry=123#view');a.boot.ready();assert.equal(a.el('hillview-startup').hidden,true);assert.deepEqual(a.historyWrites,['https://game.example/?worldChunks=on#view']);assert.equal(a.writes.length,1);assert.equal(a.writes[0][0],'pz.hillview.lastStartup.s.v1');});
test('Vercel entry documents are never stored across releases while immutable module assets retain caching',()=>{const v=JSON.parse(fs.readFileSync('vercel.json','utf8'));for(const p of ['/','/index.html']){const h=v.headers.find(x=>x.source===p);assert.match(h.headers.find(x=>x.key==='Cache-Control').value,/no-store/);assert.equal(h.headers.find(x=>x.key==='Vercel-CDN-Cache-Control').value,'no-store');}assert.match(v.headers.find(x=>x.source==='/pz-modules/:path*').headers.find(x=>x.key==='Cache-Control').value,/immutable/);});

test('one-shot startup prefetch shares completed bytes, bounds memory and permits retry',async()=>{
 let calls=0,fail=false;
 const ctx=vm.createContext({fetch:async()=>{calls++;if(fail)return {ok:false,status:503};return {ok:true,arrayBuffer:async()=>new Uint8Array([1,2,3]).buffer};},Uint8Array,__pzAssetIndex:{a:{url:'./a',bytes:3},b:{url:'./b',bytes:17*1024*1024}}});
 vm.runInContext(source,ctx);assert.equal(ctx.__pzPrefetchAsset('b'),false);assert.equal(ctx.__pzPrefetchAsset('a'),true);assert.equal(ctx.__pzPrefetchAsset('a'),false);
 await new Promise(setImmediate);assert.equal(calls,1);assert.equal(ctx.__pzPrefetchStats().retainedBytes,3);
 assert.deepEqual(Array.from(await ctx.__pzReadAsset('a')),[1,2,3]);assert.equal(calls,1);assert.equal(ctx.__pzPrefetchStats().retainedBytes,0);assert.equal(ctx.__pzPrefetchStats().hits,1);
 fail=true;assert.equal(ctx.__pzPrefetchAsset('a'),true);await new Promise(setImmediate);assert.equal(ctx.__pzPrefetchStats().retainedBytes,0);fail=false;
 await ctx.__pzReadAsset('a');assert.equal(calls,3);ctx.__pzPrefetchAsset('a');ctx.__pzClearPrefetch();assert.equal(ctx.__pzPrefetchStats().retainedBytes,0);
});
test('startup timing report is available at first successful draw',()=>{const a=startupFixture();a.boot.ready();assert.equal(a.boot.report().totalMs,0);assert.equal(a.boot.report().stages[0].name,'Loading bundled dependencies');});

test('startup watchdog reports timeout, prevents late ready and leaves saves untouched',()=>{const a=startupFixture(),job=[...a.timeouts.values()].find(x=>x.ms===180000);assert.ok(job);job.f();assert.equal(a.boot.cancelled(),true);assert.equal(a.el('hillview-startup').dataset.state,'error');assert.equal(a.el('hvBootRetry').hidden,false);a.boot.ready();assert.equal(a.el('hillview-startup').hidden,false);assert.deepEqual(a.writes,[]);const b=startupFixture();b.boot.ready();assert.equal(b.timeouts.size,0);assert.equal(b.boot.cancelled(),false);});

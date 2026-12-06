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

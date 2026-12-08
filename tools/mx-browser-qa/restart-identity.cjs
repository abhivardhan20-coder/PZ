// Save codecs may canonicalize object-key order. Compare data, not JSON byte order.
const assert=require('node:assert/strict');
function restartIdentity(v){
 const wildlife=v.world?.slots?.resident?.wildlife;
 assert.ok(wildlife&&Array.isArray(wildlife.animals)&&Array.isArray(wildlife.noise),'Missing wildlife restart state');
 return {mode:v.mode,player:v.player.pos.map(n=>Math.round(n*1000)/1000),yaw:Math.round(v.player.yaw*1e9)/1e9,pitch:Math.round(v.player.pitch*1e9)/1e9,first:v.player.first,items:v.survival.itemState.items.map(i=>i.instanceId).sort(),actors:v.infected.map(m=>[m.id,m.hp]).sort((a,b)=>a[0]-b[0]),wildlife};
}
function assertRestartIdentity(before,after,label='Restart identity'){
 assert.deepStrictEqual(restartIdentity(after),restartIdentity(before),label);
}
// Compare the actual validated journal checkpoint to the synchronous restore
// commit, rather than comparing a later frame with the earlier saved clock.
// The current survival loader deliberately clears transient infected AI state.
function assertSavedCheckpoint(before,after,{distantSimulation=true,label='Committed checkpoint'}={}){
 assert.ok(before&&after,'Missing saved or restored checkpoint');
 const expected=structuredClone(before);
 assert.ok(Array.isArray(expected.infected),'Missing saved infected population');
 for(const m of expected.infected){
  m.state=m.hp?(distantSimulation&&m.state==='Dormant'?'Dormant':'Idle'):'Dead';
  if(!distantSimulation||!(m.farElapsed>0))delete m.farElapsed;
 }
 assert.deepStrictEqual(after,expected,label);
}
module.exports={restartIdentity,assertRestartIdentity,assertSavedCheckpoint};

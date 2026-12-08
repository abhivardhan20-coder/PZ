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
module.exports={restartIdentity,assertRestartIdentity};

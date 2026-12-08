import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldClock} from '../game/src/runtime/a32-world-clock.mjs';
import {selectTarget} from '../game/src/runtime/interaction-core.mjs';

test('clamped frame deltas cannot advance the day before midnight',()=>{
 const clock=createWorldClock();
 clock.update(1);clock.update(10);clock.update(-1);clock.update(NaN);
 assert.deepEqual(clock.serialize(),{preset:'clear',elapsed:.5,day:0});
});
test('world clock increments only at a genuine day rollover',()=>{
 const clock=createWorldClock('dusk');
 clock.restore({preset:'dusk',elapsed:86399.875,day:5});
 clock.update(.125);
 assert.deepEqual(clock.serialize(),{preset:'dusk',elapsed:0,day:6});
 clock.update(1);
 assert.deepEqual(clock.serialize(),{preset:'dusk',elapsed:.25,day:6});
 assert.equal(clock.artificialLights,true);
});
test('target selection includes the exact reach boundary and preserves tie order',()=>{
 const origin=[0,0,0],dir=[1,0,0];
 const boundary={id:'boundary',box:{x:3.1,y:0,z:0,w:1,h:1,d:1}};
 assert.equal(selectTarget(origin,dir,[boundary],[],2.6)?.id,'boundary');
 assert.equal(selectTarget(origin,dir,[boundary,{id:'tie',distance:2.6}],[],2.6)?.id,'boundary');
 assert.equal(selectTarget(origin,dir,[boundary,{id:'near',distance:1}],[],2.6)?.id,'near');
 assert.equal(selectTarget(origin,dir,[{id:'short',distance:2,maxDistance:1}],[],2.6),null);
});
test('invalid target distances and occluded targets cannot be selected',()=>{
 const origin=[0,0,0],dir=[1,0,0],target={id:'target',distance:2};
 const invalid=[{id:'behind',distance:-1},{id:'infinite',distance:Infinity},{id:'nan',distance:NaN}];
 assert.equal(selectTarget(origin,dir,[...invalid,target],[])?.id,'target');
 assert.equal(selectTarget(origin,dir,[target],[{x:1,y:0,z:0,w:.2,h:1,d:1}]),null);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import {createWorldClock,weatherAt,daylightAt,HILLVIEW_REGION} from '../game/src/runtime/a32-world-clock.mjs';
import {createRainShelter,findDrainPuddles} from '../game/src/runtime/a33-weather.mjs';
const step=(c,seconds)=>{for(let i=0;i<seconds*4;i++)c.update(.25);};
test('continuous full day and seeded transitions',()=>{
 const a=createWorldClock('clear',{timeScale:3600}),b=createWorldClock('clear',{timeScale:3600});
 let dark=false,light=false,previous=a.snapshot();
 for(let i=0;i<96;i++){a.update(.25);b.update(.25);const s=a.snapshot();assert.deepEqual(s,b.snapshot());assert.ok(Math.abs(s.sunAltitude-previous.sunAltitude)<4);assert.ok(s.simulationSeconds>previous.simulationSeconds);dark||=s.artificialLights;light||=!s.artificialLights;previous=s;}
 assert.ok(dark&&light);assert.ok(Math.abs(a.hour-13.1)<1e-9);assert.equal(a.serialize().day,1);
 assert.deepEqual(weatherAt(21.2),weatherAt(21.2));assert.notDeepEqual(weatherAt(21.2),weatherAt(21.2,{...HILLVIEW_REGION,seed:99}));
 for(const h of [0,5,6,9,12,18,20,23.99]){const d=daylightAt(h);assert.ok(d.daylight>=0&&d.daylight<=1);}
});
test('rain accumulates, dries progressively, and can resume automatic weather',()=>{
 const c=createWorldClock();c.wet.setRain(1);step(c,1);assert.ok(c.wet.rain>0&&c.wet.rain<1);assert.ok(c.wet.wetness<c.wet.rain);
 step(c,120);assert.ok(c.wet.wetness>.95);assert.ok(c.snapshot().visibility<3000);
 c.wet.setRain(0);step(c,5);assert.ok(c.wet.wetness>.8);step(c,400);assert.ok(c.wet.wetness<.02);
 c.wet.resume();assert.equal(c.snapshot().automatic,true);step(c,1);assert.ok(c.snapshot().precipitation>=0);
});
test('save projections restore the exact deterministic future',()=>{
 const a=createWorldClock('golden');a.wet.setRain(.8);step(a,15);const clock=a.serialize(),wet=a.wet.serialize();
 const b=createWorldClock();b.restore(JSON.parse(JSON.stringify(clock)));b.wet.restore(JSON.parse(JSON.stringify(wet)));
 assert.deepEqual(a.snapshot(),b.snapshot());for(let i=0;i<160;i++){a.update(.25);b.update(.25);assert.deepEqual(a.snapshot(),b.snapshot());}
 assert.throws(()=>b.wet.restore({...wet,manual:2}));assert.throws(()=>b.restore({...clock,elapsed:-1}));
 const legacy=createWorldClock();legacy.restore({preset:'night',elapsed:5,day:0});legacy.wet.restore({rain:.3,value:.4,target:.3});assert.equal(legacy.wet.manual,.3);
});
test('roof envelopes shelter valid interior locations without disabling outdoor rain',()=>{
 const shelter=createRainShelter({sampleGround:()=>2});
 assert.ok(shelter.cover(30,-72)>12);assert.ok(shelter.cover(74,-75)>13);
 assert.ok(shelter.cover(22,-23)>8);assert.ok(shelter.cover(34,-22)>4);
 assert.equal(shelter.cover(50,-50),-Infinity);assert.equal(shelter(50,-50),2);
});
test('manual weather benchmark override and configuration guards',()=>{
 const c=createWorldClock();c.setPreset('dusk');c.wet.setRain(.92,true);c.wet.setWet(.92);assert.equal(c.wet.rain,.92);assert.equal(c.wet.wetness,.92);assert.equal(c.preset,'dusk');
 assert.throws(()=>createWorldClock('clear',{timeScale:0}));assert.throws(()=>createWorldClock('clear',{rainChance:2}));assert.ok(c.snapshot().windDirection.every(Number.isFinite));
});

test('puddles are tied to actual inlets and closed terrain depressions, not slopes or roofs',()=>{
 const drain={sockets:{SOCKET_A:{type:'grate',position:[50,0,-50]},SOCKET_B:{type:'cover',position:[40,0,-40]}},state:{basins:{A:{volume:0,clog:.5}}}};
 const shelter={cover:()=>-Infinity};
 const bowl={sampleGround:(x,n)=>Math.min(.025,.1*((x-50.65)**2+(n-50)**2))};
 const sites=findDrainPuddles(bowl,drain,shelter);assert.equal(sites.length,1);assert.equal(sites[0].id,'A');assert.ok(sites[0].depth>.003);
 assert.equal(findDrainPuddles({sampleGround:(x,n)=>.04*x+.02*n},drain,shelter).length,0);
 assert.equal(findDrainPuddles(bowl,drain,{cover:()=>10}).length,0);
 assert.equal(findDrainPuddles(bowl,{sockets:drain.sockets,state:{basins:{}}},shelter).length,0);
});
test('street lights fade rather than jump, solar vector remains normalized',()=>{
 const c=createWorldClock('clear',{timeScale:3600});let previous=c.snapshot(),partial=false;
 for(let i=0;i<96;i++){c.update(.25);const s=c.snapshot();assert.ok(Math.abs(Math.hypot(...s.sunDirection)-1)<1e-9);assert.ok(s.streetLightLevel>=0&&s.streetLightLevel<=1);assert.ok(Math.abs(previous.streetLightLevel-s.streetLightLevel)<.5);partial||=s.streetLightLevel>0&&s.streetLightLevel<1;previous=s;}
 assert.ok(partial);
});

test('regional configuration persists across controllers and preserves automatic future',()=>{
 const a=createWorldClock('golden',{seed:1948,timeScale:12,weatherPeriodHours:2,rainChance:.8,baseTemperature:9});step(a,13);
 const b=createWorldClock();b.restore(a.serialize());b.wet.restore(a.wet.serialize());
 assert.deepEqual(b.snapshot(),a.snapshot());step(a,30);step(b,30);assert.deepEqual(b.snapshot(),a.snapshot());
 assert.throws(()=>b.restore({...a.serialize(),region:{...a.serialize().region,timeScale:-1}}));
});

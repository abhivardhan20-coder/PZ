import test from 'node:test';import assert from 'node:assert/strict';
import * as T from 'three';
import {createLocomotionState,createShoulderOffset,createFixedClock} from 'pz/survival-motion-core.mjs';
import {createAdventurer,disposeAdventurerAssets} from 'pz/adventurer.mjs';
const dt=1/60;
test('committed motion controls phase, directional projection, obstruction and reversal',()=>{
 const m=createLocomotionState();m.reset(Math.PI);const step=(dx,dz,extra={})=>m.update(dt,{displacement:[dx*dt,0,dz*dt],...extra});
 assert.equal(step(0,-1.8).state,'walk');assert.ok(Math.abs(m.value.forward-1.8)<1e-9);
 assert.equal(step(0,-3,{jog:true}).state,'jog');assert.equal(step(0,-4).state,'run');assert.equal(step(0,-5,{sprint:true}).state,'sprint');
 const p=m.value.phase;for(let i=0;i<60;i++)assert.equal(step(0,0,{intended:true}).state,'blocked');assert.equal(m.value.phase,p);
 assert.equal(step(0,1.8).state,'reverse');assert.equal(step(1.8,0).state,'strafe');assert.equal(step(1.2,-1.2).direction,'diagonal');
 assert.equal(step(0,0,{crouch:true}).state,'crouch-idle');assert.equal(step(0,-1,{crouch:true}).state,'crouch-walk');assert.equal(step(0,-1.44,{mobility:.8}).state,'injured');
});
test('jump lifecycle, support grades and shortest bounded turning remain finite',()=>{
 const m=createLocomotionState();m.reset(Math.PI);assert.equal(m.update(dt,{anticipation:.5}).state,'jump-anticipation');assert.equal(m.update(dt,{grounded:false,verticalVelocity:3}).state,'jump-rise');assert.equal(m.update(dt,{grounded:false,verticalVelocity:-3}).state,'fall');assert.equal(m.update(dt,{}).state,'land');
 for(let i=0;i<20;i++)m.update(dt,{});
 assert.equal(m.update(dt,{displacement:[0,.16,-.03]}).traversal,'step-up');assert.equal(m.update(dt,{displacement:[0,-.16,-.03]}).traversal,'step-down');assert.equal(m.update(dt,{displacement:[0,.006,-.03]}).traversal,'slope-up');assert.equal(m.update(dt,{displacement:[0,-.006,-.03]}).traversal,'slope-down');
 const yaw=m.value.yaw;const q=m.update(dt,{lookYaw:Math.PI/2});assert.ok(Math.abs(q.yaw-yaw)<=4.2*dt+1e-9);assert.equal(q.state,'turn');assert.ok(Object.values(q).filter(x=>typeof x==='number').every(Number.isFinite));
 m.reset(-3);assert.equal(m.value.phase,0);assert.equal(m.value.state,'idle');assert.equal(m.value.yaw,-3);
});
test('shoulder transition is continuous and bounded',()=>{const s=createShoulderOffset();let last=1;for(let i=0;i<60;i++){const x=s.update(-1,dt);assert.ok(x<last&&x>=-1);assert.ok(Math.abs(x-last)<.34);last=x;}assert.ok(last<-.999);s.reset(1);assert.equal(s.update(1,dt),1);});
test('actual native survivor rig has finite bounded transforms, no overlay drift and stable equipment sockets',()=>{
 const hero=createAdventurer(),m=createLocomotionState();m.reset(Math.PI);const root=new T.Vector3(),world={footSupportExact:()=>0},foot=[0,0,0],body=hero.bones.find(b=>b.userData.sourceName==='Body'),before=hero.sockets.right.position.clone();
 try{const states=[{},{displacement:[0,0,-.03]},{displacement:[0,0,-.05],jog:true},{displacement:[0,0,-.083],sprint:true},{displacement:[.03,0,0]},{displacement:[0,0,.03]},{displacement:[0,0,-.016],crouch:true},{crouch:true},{anticipation:.5},{grounded:false,verticalVelocity:3},{grounded:false,verticalVelocity:-3},{},{displacement:[0,.16,-.03]},{displacement:[0,-.16,-.03]},{displacement:[0,.006,-.03],mobility:.8},{lookYaw:1}];
 for(const input of states)for(let i=0;i<30;i++){const l=m.update(dt,input);hero.animate(dt,{speed:l.speed,forward:l.forward,lateral:l.lateral,crouch:!!input.crouch,air:l.air,locomotion:l,world,foot});hero.group.updateMatrixWorld(true);for(const b of hero.bones){assert.ok(b.position.toArray().every(Number.isFinite));assert.ok(b.quaternion.toArray().every(Number.isFinite));assert.ok(Math.abs(b.quaternion.length()-1)<1e-4);}assert.ok(hero.group.position.equals(root));assert.ok(hero.sockets.right.position.equals(before));}
 const frozen={...m.value,state:'crouch-idle',speed:0,forward:0,lateral:0,turn:0,acceleration:0,landing:0,anticipation:0,air:false,traversal:'flat'};hero.animate(dt,{crouch:true,locomotion:frozen,world,foot});const p=body.position.clone();for(let i=0;i<100;i++)hero.animate(0,{crouch:true,locomotion:frozen,world,foot});assert.ok(p.distanceTo(body.position)<1e-7,'overlay accumulation');
 const summary=hero.motion.summary();assert.equal(summary.rootMotion,false);assert.equal(Object.keys(summary.contacts).length,5);assert.ok(Object.values(summary.contacts).every(x=>x>=0&&x<1));console.log('CHR001 contact offsets',JSON.stringify(summary.contacts));
 }finally{hero.dispose();disposeAdventurerAssets();}
});

import {heavyCrowbarProfile,createMeleeCombat,meleeCost} from 'pz/melee-combat.mjs';
test('heavy crowbar uses existing stamina and contact authority with no extra reach or mutation',()=>{
 const p={damage:20,stamina:12,duration:.66,recovery:.2,reach:1.5,category:'blunt',effect:'legacy-melee'},h=heavyCrowbarProfile(p);assert.equal(p.damage,20);assert.equal(h.reach,p.reach);assert.ok(h.damage>p.damage&&h.duration>p.duration&&meleeCost(h)>meleeCost(p));
 let hits=0;const combat=createMeleeCombat({targets:()=>[],blocked:()=>false,receive:()=>hits++});
 assert.equal(combat.start({profile:h,position:[0,0,0],yaw:0,stamina:1}).ok,false);
 assert.equal(combat.start({profile:h,position:[0,0,0],yaw:0,stamina:100}).ok,true);assert.equal(combat.active.heavy,true);assert.equal(combat.active.contact,h.duration*.43);
 for(let i=0;i<120;i++)combat.tick(dt,[0,0,0]);assert.equal(combat.active,null);assert.equal(hits,0);
});

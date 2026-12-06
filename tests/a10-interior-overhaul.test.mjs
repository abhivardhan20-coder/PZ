import test from 'node:test';
import assert from 'node:assert/strict';
import {buildShell,layout,supportAt,canOccupy,slabHeadroom} from 'pz/a10-core.mjs';
const m=buildShell();
test('A10 stair and landing support, headroom and guard coverage',()=>{
 assert.equal(m.treads.length,72);assert.equal(m.stairLandings.length,6);
 for(const t of m.treads){assert.ok(Math.abs(supportAt(m,t.x,t.z,t.y)-t.y)<1e-8,'tread support');assert.ok(slabHeadroom(m,t.x,t.y,t.z)>=1.75,'tread headroom '+JSON.stringify(t));assert.ok(canOccupy(m,t.x,t.y,t.z),'tread center blocked '+JSON.stringify(t));}
 for(let i=0;i<3;i++){const y=(layout.levels[i]+layout.levels[i+1])/2;for(let x=8.56;x<=10.57;x+=.05){assert.ok(Math.abs(supportAt(m,x,7.16,y)-y)<1e-8);assert.ok(canOccupy(m,x,y,7.16),'half landing blocked '+x);assert.ok(slabHeadroom(m,x,y,7.16)>=1.75);}}
 for(const b of m.boxes.filter(b=>b.material==='stairNose'))assert.ok(m.treads.some(t=>Math.abs(t.x-b.x)<1e-8&&Math.abs(t.y+.002-(b.y+b.h/2))<1e-8&&Math.abs(t.z-b.z)<.16));
});
test('upper passage, furniture, original footprint and room purposes',()=>{
 assert.equal(m.furnishedRooms.length,3);assert.equal(m.roomPrograms.length,2);
 for(const y of layout.levels.slice(1)){assert.ok(canOccupy(m,4.8,y,3.18));assert.ok(!canOccupy(m,3.0,y,3.18));assert.ok(!canOccupy(m,6.65,y,3.18));}
 const bed=m.colliders.find(b=>b.material==='interiorOak'&&Math.abs(b.x-1.29)<1e-8&&Math.abs(b.z+5.55)<1e-8);assert.ok(bed);assert.equal(bed.yaw,Math.PI/2);
 assert.ok(canOccupy(m,3.2,3.8,-5.55));assert.ok(canOccupy(m,1.9,3.8,-2.65));
 assert.equal(m.hvrSlots.filter(s=>s.procedural).length,2);assert.ok(m.hvrSlots.filter(s=>s.procedural).every(s=>s.size[1]<.5));
 for(const b of m.boxes){assert.ok([b.x,b.y,b.z,b.w,b.h,b.d,b.yaw].every(Number.isFinite));assert.ok(Math.min(b.w,b.h,b.d)>0);}
});

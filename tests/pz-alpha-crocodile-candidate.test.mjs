import test from 'node:test';
import assert from 'node:assert/strict';
import api from '../game/src/assets/characters/wildlife/crocodile/r04.candidate.mjs';
test('crocodile R04 candidate: three LODs, valid geometry, rig and clips',()=>{
  assert.equal(api.bones.length,26); assert.equal(api.clips.length,15);
  let last=Infinity;
  for(const lod of [0,1,2]){
    const g=api.build(lod), count=g.positions.length/3;
    for(const key of ['positions','normals','colors','uv','weights']) assert.ok(g[key].every(Number.isFinite),key);
    assert.equal(g.normals.length,g.positions.length);
    assert.equal(g.joints.length,count*4); assert.equal(g.weights.length,count*4);
    assert.ok(g.indices.every(i=>i>=0&&i<count));
    assert.ok(g.joints.every(i=>i>=0&&i<api.bones.length));
    assert.ok(g.indices.length/3<last); last=g.indices.length/3;
    for(let i=0;i<g.weights.length;i+=4) assert.ok(Math.abs(g.weights[i]+g.weights[i+1]+g.weights[i+2]+g.weights[i+3]-1)<1e-5);
  }
  for(let i=0;i<api.clips.length;i++) for(const t of [0,api.clips[i].duration/2,api.clips[i].duration]) assert.ok(api.palette(api.pose(i,t)).every(Number.isFinite));
});

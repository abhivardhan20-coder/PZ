import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from 'three';
import {parseNativeAsset,loadNativeAsset} from '../game/src/assets/native/native-asset.mjs';
import {createActorLibrary} from '../game/src/assets/characters/actor-integration.mjs';
const bytes=readFileSync(new URL('../game/assets/characters/wildlife/chicken/r08-lod0.bin',import.meta.url));
test('original chicken R08 typed buffers, skeleton and animation clips',()=>{
 assert.equal(createHash('sha256').update(bytes).digest('hex'),'faa2d992a08888ecabd5889b08adc144d3cbc9a4e67b3b64dd5c1af84e33be32');
 const {meta}=parseNativeAsset(bytes);assert.equal(meta.stats.triangles,28474);assert.equal(meta.stats.joints,15);assert.equal(meta.stats.clips,9);
});
test('native chicken uses existing actor library, not legacy loader; independent instance rigs',async()=>{
 const lib=createActorLibrary({read:()=>{throw Error('legacy read used')},loader:{parseAsync(){throw Error('legacy loader used')}},nativeLoad:id=>id==='chicken'?loadNativeAsset(T,bytes,{decodeImage:()=>({width:1,height:1,data:new Uint8Array([255,255,255,255])})}):null});
 await lib.load('chicken');const a=lib.instantiate('chicken'),b=lib.instantiate('chicken');assert.ok(a.mesh.isSkinnedMesh);assert.equal(a.mesh.geometry,b.mesh.geometry);assert.notEqual(a.skins[0],b.skins[0]);assert.ok(a.clips.includes('Chicken_Run'));a.play('Chicken_Run');a.update(.1);assert.ok(a.bodyBox.getSize(new T.Vector3()).y>0);a.dispose();assert.equal(lib.evict('chicken'),false);b.dispose();assert.equal(lib.evict('chicken'),true);lib.dispose();
});

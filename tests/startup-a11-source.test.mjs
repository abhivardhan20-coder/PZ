import test from 'node:test';
import assert from 'node:assert/strict';
import {A11_PIXEL_LAYOUT,A11_PIXEL_BYTES,acceptA11MaterialSource,buildA11MaterialTable} from 'pz/a11-materials.mjs';
import * as T from 'three';
test('A11 prepared pixel source is bounded, complete, versioned, and rejects corrupted bytes',()=>{
 assert.ok(A11_PIXEL_BYTES>0&&A11_PIXEL_BYTES<=48*1024*1024);
 assert.equal(A11_PIXEL_BYTES,Object.values(A11_PIXEL_LAYOUT).reduce((a,n)=>a+n*n*4,0));
 const rows={};for(const [key,size] of Object.entries(A11_PIXEL_LAYOUT)){let checksum=2166136261;for(let i=0;i<size*size;i++)checksum=Math.imul(checksum,16777619);rows[key]={size,pixels:new Uint8ClampedArray(size*size*4),checksum:checksum>>>0};}
 const source={format:1,seed:840111,rows};
 assert.equal(acceptA11MaterialSource(source,840111),source);assert.equal(acceptA11MaterialSource(source,840112),null);const k=Object.keys(rows)[0];rows[k].pixels[0]=1;assert.equal(acceptA11MaterialSource(source,840111),null);rows[k].pixels[0]=0;
 const missing={...source,rows:{...rows}};delete missing.rows[k];assert.equal(acceptA11MaterialSource(missing,840111),null);
 const fakeCanvas=()=>({width:0,height:0,getContext(){return {createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},putImageData(){}}}});
 const {mats,textureBuildStats}=buildA11MaterialTable(T,true,{},840111,{source,createCanvas:fakeCanvas});assert.equal(textureBuildStats.prepared,true);
 assert.equal(textureBuildStats.preparedBytes,A11_PIXEL_BYTES);assert.equal(mats.stone.map.image.width,1024);assert.equal(mats.stone.bumpMap.colorSpace,T.NoColorSpace);assert.equal(mats.stucco.map.anisotropy,16);assert.equal(mats.stucco.bumpMap.image,mats.stucco.map.image);assert.equal(mats.slate.map.colorSpace,T.SRGBColorSpace);
 const owned=new Set();for(const m of Object.values(mats)){for(const t of Object.values(m))if(t?.isTexture)owned.add(t);m.dispose();}for(const t of owned)t.dispose();
});

import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import * as BP from 'pz/hillview-blueprint.mjs';
import * as L from 'pz/hillview-blueprint-assembly.mjs';
import * as H from 'pz/alpha-house-shell-r02.mjs';
import * as A from 'pz/alpha-apartment-v16.mjs';
import * as M from 'pz/alpha-market-v5.mjs';
import * as U from 'pz/alpha-utility-r02.mjs';
import {auditScene} from 'pz/geometry-audit.mjs';
const load={house:async()=>H,apartment:async()=>A,market:async()=>M,utility:async()=>U};
test('printed coordinate authority, native metres and road section fit',()=>{
 const r=L.validateNativeLayout();assert.ok(r.ok,r.errors.join('; '));assert.deepEqual(r.metres,[300,300]);assert.equal(r.sites,14);assert.equal(r.sourceReady,12);assert.deepEqual(r.blocked.map(x=>x.id),['C01','G01']);
 assert.deepEqual(BP.districts.find(x=>x.id==='G').bounds,[16,80,43,94]);assert.deepEqual(BP.districts.find(x=>x.id==='F').bounds,[67,53,75,71]);
 for(const row of L.roadSections){const n=row.vertical?0:1;assert.ok(Math.abs((row.asphalt[n+2]-row.asphalt[n])*3-6.5)<1e-9);assert.ok(Math.abs((row.sidewalk[n+2]-row.sidewalk[n])*3-12.5)<1e-9);}
 for(const p of BP.plots){const [a,b,c,d]=p.bounds,h=L.grade((a+c)/2,(b+d)/2);for(const [x,z] of [[a,b],[c,d],[a,d],[c,b]])assert.equal(L.grade(x,z),h);}
 assert.equal(L.grade(0,0),8);assert.equal(L.grade(99,0),0);assert.equal(L.surfaceAt(49.5,22),'asphalt');assert.equal(L.surfaceAt(97,48),'estuary-bed');
});
test('100 civil chunks: shared positions/normals, exact area, no duplicate triangles',()=>{
 let area=0,triangles=0;const all=new Map();for(let j=0;j<10;j++)for(let i=0;i<10;i++){const g=L.civilChunkGeometry(T,i,j);try{const p=g.attributes.position,n=g.attributes.normal,ix=g.index;assert.equal(g.groups.reduce((a,b)=>a+b.count,0),ix.count);triangles+=ix.count/3;const local=new Set();for(let v=0;v<p.count;v++){const key=p.getX(v)+':'+p.getZ(v),a=[p.getY(v),n.getX(v),n.getY(v),n.getZ(v)];assert.ok(a.every(Number.isFinite));assert.ok(!local.has(key));local.add(key);if(all.has(key))assert.deepEqual(a,all.get(key));else all.set(key,a);}
 for(let k=0;k<ix.count;k+=3){const a=ix.getX(k),b=ix.getX(k+1),c=ix.getX(k+2),s=((p.getZ(b)-p.getZ(a))*(p.getX(c)-p.getX(a))-(p.getX(b)-p.getX(a))*(p.getZ(c)-p.getZ(a)))/2;assert.ok(s>0);area+=s;}
 }finally{g.dispose();}}
 assert.ok(Math.abs(area-90000)<.1);assert.ok(triangles<80000);console.log('Blueprint civil triangles',triangles,'area',area);
});
test('seven original house meshes and native utility assemblies fit their assigned sites',async()=>{
 for(const id of ['A01','A02','A03','A04','A05','A06','G01-HOUSE','E01','F01']){const row=await L.createNativeSite(T,id,{load});try{assert.equal(row.status,'native-geometry');assert.deepEqual(row.group.scale.toArray(),[1,1,1]);assert.ok(auditScene(row.group,{deep:true}).meshes>0);assert.ok(row.metadata());if(id==='A01'){assert.ok(row.model.config.garage.enabled);assert.equal(row.model.rotation,Math.PI);assert.ok(row.model.recipe.rooms.length>=7);}console.log('Native plot',id,JSON.stringify(row.actual));}finally{row.dispose();row.dispose();}}
});
test('native apartment and supermarket recipe transforms fit after removing donor demo sites',()=>{
 for(const id of ['B01','B02']){const a=L.prepareApartment(A,id),f=L.siteFrame(id,a.bounds);assert.equal(a.model.units.length,(id==='B01'?3:4)*4);assert.equal(a.validation.errors.length,0);assert.ok(!a.model.parts.some(p=>['ground','landscape'].includes(p.zone)));assert.ok(f.bounds.max[0]>f.bounds.min[0]);console.log('Native recipe',id,JSON.stringify(f.bounds));}
 const m=L.prepareMarket(M),f=L.siteFrame('D01',m.bounds);assert.equal(m.model.cfg.checkoutCount,3);assert.ok(!m.model.parts.some(p=>p.zone==='Site'&&['ground','asphalt'].includes(p.mat)));assert.ok(m.model.nodes.length>100);console.log('Native recipe D01',JSON.stringify(f.bounds));
});
test('chunk ownership streams one native site per update and disposes unloaded sites',async()=>{
 const mats=L.MATERIALS.map(()=>new T.MeshBasicMaterial()),events=[],a=L.createBlueprintAssembly(T,{civilMaterials:mats,siteLoader:async(T,id)=>{events.push('load:'+id);return {id,status:'native-geometry',group:new T.Group(),dispose(){events.push('dispose:'+id);this.group.removeFromParent();}};}});
 try{let s=await a.update(['1:2','2:2'],{maxNewSites:1});assert.equal(s.newSites,1);assert.ok(s.pending.length>0);s=await a.update(['1:2','2:2'],{maxNewSites:1});assert.equal(s.newSites,1);assert.equal(new Set(events).size,events.length);s=await a.update([]);assert.equal(s.cells.length,0);assert.equal(s.sites.length,0);assert.equal(events.filter(x=>x.startsWith('load:')).length,events.filter(x=>x.startsWith('dispose:')).length);}finally{await a.dispose();mats.forEach(m=>m.dispose());}
});

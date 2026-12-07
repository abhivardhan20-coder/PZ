import {gunzipSync,gzipSync} from 'node:zlib';
import {compressGLBColors} from './glb-texture-variants.mjs';
// Optional web-only asset pipeline; offline build never depends on npm.
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';
const root=path.resolve('tools/perf-deps'),dist=path.resolve('dist'),mod=path.join(root,'node_modules');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const json=JSON.parse(await fs.readFile('game/manifest.json','utf8')),extras={},report={};
async function copyTree(src,dst){await fs.cp(src,dst,{recursive:true});}
try{
 execFileSync('npm',['install','--ignore-scripts','--no-audit','--no-fund','--package-lock=false','--fetch-retries=0','--fetch-timeout=20000','--prefix',root],{stdio:'inherit',timeout:90000});
 const bvhRoot=path.join(mod,'three-mesh-bvh'),bvh=await fs.readFile(path.join(bvhRoot,'build/index.module.js')),name='pz-modules/'+hash(bvh)+'/mesh-bvh.mjs';
 await fs.mkdir(path.dirname(path.join(dist,name)),{recursive:true});await fs.writeFile(path.join(dist,name),bvh);await fs.copyFile(path.join(bvhRoot,'LICENSE'),path.join(dist,path.dirname(name),'LICENSE'));extras.bvh='./'+name;report.bvh='0.8.3';
 const three=path.join(mod,'three'),base='pz-modules/three-r170-ktx2',baseDir=path.join(dist,base),jsm=path.join(three,'examples/jsm');
 for(const dir of ['loaders','utils','libs']){await fs.mkdir(path.join(baseDir,dir),{recursive:true});}
 // Copy the complete relative JS dependency closure of the pinned loader.
 const loaderFiles=new Set();async function publishLoader(rel){rel=path.posix.normalize(rel);if(rel.startsWith('../')||path.isAbsolute(rel))throw Error('KTX2 dependency escaped module root');if(loaderFiles.has(rel))return;loaderFiles.add(rel);const src=await fs.readFile(path.join(jsm,rel));const dest=path.join(baseDir,rel);await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,src);
 for(const m of src.toString('utf8').matchAll(/(?:\bfrom\s*|\bimport\s*(?:\(\s*)?)['"](\.{1,2}\/[^'"]+)['"]/g)){const next=path.posix.normalize(path.posix.join(path.posix.dirname(rel),m[1]));if(/\.m?js$/.test(next))await publishLoader(next);}}
 await publishLoader('loaders/KTX2Loader.js');report.ktx2LoaderFiles=[...loaderFiles].sort();
 await copyTree(path.join(jsm,'libs/basis'),path.join(baseDir,'libs/basis'));await fs.copyFile(path.join(three,'LICENSE'),path.join(baseDir,'LICENSE'));
 const {PNG,encodeToKTX2}=await import(pathToFileURL(path.join(root,'encoder.mjs')).href);
 const atlases={},glbVariants={};report.atlases=[];report.exactDataMaps=['hvr-08-pbr'];
 for(const id of ['hvr-06-atlas','hvr-07-atlas','hvr-08-atlas']){try{
  const png=await fs.readFile(path.join('game',json.assets[id].path)),source=PNG.sync.read(png),stride=source.width*4,flipped=new Uint8Array(source.data.length);
  for(let y=0;y<source.height;y++)flipped.set(source.data.subarray(y*stride,(y+1)*stride),(source.height-y-1)*stride);
  const encoded=Buffer.from(await encodeToKTX2(new Uint8Array(png),{isUASTC:true,generateMipmap:id!=='hvr-08-atlas',imageDecoder:async()=>({data:flipped,width:source.width,height:source.height})}));
  const magic=Buffer.from([0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a]);if(!encoded.subarray(0,12).equals(magic)||encoded.readUInt32LE(20)!==source.width||encoded.readUInt32LE(24)!==source.height)throw Error('Invalid encoded KTX2 dimensions');
  const url='pz-assets/'+hash(encoded)+'.ktx2';await fs.writeFile(path.join(dist,url),encoded);atlases[id]='./'+url;report.atlases.push({id,width:source.width,height:source.height,bytes:encoded.length,sourceBytes:png.length});
 }catch(e){console.warn('KTX2 atlas skipped',id,String(e));}}
 // Bound build work; retained source assets are explicit in the audit.
 report.embeddedGLB=[];let remainingPixels=24*1024*1024;const jpeg=(await import(pathToFileURL(path.join(mod,'jpeg-js/index.js')).href)).default;
 for(const [id,entry] of Object.entries(json.assets).filter(([id,e])=>e.path.endsWith('.gz')&&(/^(hvr-\d+-mesh|pz-actor-)/.test(id)))){try{const gz=await fs.readFile(path.join('game',entry.path)),raw=gunzipSync(gz);const v=await compressGLBColors(raw,{allowPixels:n=>{if(n>4*1024*1024||n>remainingPixels)return false;remainingPixels-=n;return true;},decode:(src,mime)=>mime==='image/png'?PNG.sync.read(src):jpeg.decode(src,{useTArray:true,formatAsRGBA:true}),encode:(src,pixels)=>encodeToKTX2(new Uint8Array(src),{isUASTC:true,generateMipmap:true,imageDecoder:async()=>({data:new Uint8Array(pixels.data),width:pixels.width,height:pixels.height})})});const row={id,status:v.status,eligible:v.eligible,images:v.images,skipped:v.skipped??[]};if(v.bytes){const variant=gzipSync(v.bytes,{level:6}),url='pz-assets/'+hash(variant)+'.gz';await fs.writeFile(path.join(dist,url),variant);glbVariants[id]={url:'./'+url,bytes:variant.length};row.sourceBytes=gz.length;row.variantBytes=variant.length;}report.embeddedGLB.push(row);}catch(e){report.embeddedGLB.push({id,status:'original-retained',error:String(e)});}}
 if(Object.keys(atlases).length||Object.keys(glbVariants).length)extras.ktx2={loader:'./'+base+'/loaders/KTX2Loader.js',transcoder:'./'+base+'/libs/basis/',atlases,glbVariants};
}catch(e){report.error=String(e);console.warn('Optional optimization packages unavailable; using existing loaders:',String(e));}
const indexPath=path.join(dist,'index.html'),html=await fs.readFile(indexPath,'utf8');await fs.writeFile(indexPath,html.replace('<script>globalThis.__pzAssetIndex=', '<script>globalThis.__pzPerfExtras='+JSON.stringify(extras)+';</script><script>globalThis.__pzAssetIndex='));
const buildPath=path.join(dist,'pz-build.json'),b=JSON.parse(await fs.readFile(buildPath,'utf8')),final=await fs.readFile(indexPath);b.entryBytes=final.length;b.entrySha256=hash(final);b.perfExtras=report;async function sizeOf(dir){let n=0;for(const e of await fs.readdir(dir,{withFileTypes:true})){const p=path.join(dir,e.name);if(e.isDirectory())n+=await sizeOf(p);else if(p!==buildPath)n+=(await fs.stat(p)).size;}return n;}b.deployedBytes=await sizeOf(dist);await fs.writeFile(buildPath,JSON.stringify(b));console.log('V5 optional assets:',JSON.stringify(report));

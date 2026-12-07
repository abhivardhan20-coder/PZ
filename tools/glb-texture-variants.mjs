// Conservative GLB variant encoder. Original bytes, meshes, skin and animation
// accessor offsets are retained; only exclusively color image views change.
const MAGIC=Buffer.from([0xab,0x4b,0x54,0x58,0x20,0x32,0x30,0xbb,0x0d,0x0a,0x1a,0x0a]);
const align=n=>(n+3)&~3;
export function readGLB(b){if(b.length<28||b.readUInt32LE(0)!==0x46546c67||b.readUInt32LE(4)!==2||b.readUInt32LE(8)!==b.length)return null;const n=b.readUInt32LE(12),p=20+n;if(b.readUInt32LE(16)!==0x4e4f534a||p+8>b.length||b.readUInt32LE(p+4)!==0x004e4942||p+8+b.readUInt32LE(p)!==b.length)return null;const j=JSON.parse(b.subarray(20,p).toString('utf8'));if(j.buffers?.length!==1||j.buffers[0].uri)return null;return {json:j,bin:b.subarray(p+8)};}
export function packGLB(json,bin){const src=Buffer.from(JSON.stringify(json)),j=Buffer.alloc(align(src.length),32);src.copy(j);const b=Buffer.alloc(align(bin.length));bin.copy(b);const out=Buffer.alloc(28+j.length+b.length);out.writeUInt32LE(0x46546c67,0);out.writeUInt32LE(2,4);out.writeUInt32LE(out.length,8);out.writeUInt32LE(j.length,12);out.writeUInt32LE(0x4e4f534a,16);j.copy(out,20);out.writeUInt32LE(b.length,20+j.length);out.writeUInt32LE(0x004e4942,24+j.length);b.copy(out,28+j.length);return out;}
export function colorImageCandidates(j,bin){
 const uses=new Map(),protectedViews=new Set(),images=j.images??[],textures=j.textures??[],views=j.bufferViews??[];
 function scan(v,path=[]){if(!v||typeof v!=='object')return;for(const [k,x] of Object.entries(v)){if(k==='bufferView'&&Number.isInteger(x))protectedViews.add(x);if(k==='index'&&Number.isInteger(x)&&path.some(s=>/texture/i.test(s))){const last=path.at(-1),color=['baseColorTexture','emissiveTexture'].includes(last)&&!path.includes('extensions');const r=uses.get(x)??{color:0,other:0};r[color?'color':'other']++;uses.set(x,r);}if(typeof x==='object')scan(x,[...path,k]);}}
 for(const [k,v] of Object.entries(j))if(k!=='images'&&k!=='bufferViews'&&k!=='textures')scan(v,[k]);
 // Unknown texture extensions can carry extra sources; only ordinary source references qualify.
 const rows=[];for(let i=0;i<images.length;i++){const im=images[i],v=views[im.bufferView],ti=textures.flatMap((t,k)=>t.source===i?[k]:[]);if(!ti.length||!['image/png','image/jpeg'].includes(im.mimeType)||im.uri||!v||v.buffer!==0||v.extensions||protectedViews.has(im.bufferView)||images.some((a,k)=>k!==i&&a.bufferView===im.bufferView)||ti.some(k=>textures[k].extensions||!uses.get(k)?.color||uses.get(k).other))continue;
 const start=v.byteOffset??0,end=start+v.byteLength;if(!Number.isInteger(start)||!Number.isInteger(v.byteLength)||start<0||end>bin.length||end<=start)continue;
 const overlap=views.some((q,k)=>{if(k!==im.bufferView&&q.buffer===0&&(q.byteOffset??0)<end&&(q.byteOffset??0)+q.byteLength>start)return true;const e=q.extensions?.EXT_meshopt_compression;return e?.buffer===0&&(e.byteOffset??0)<end&&(e.byteOffset??0)+e.byteLength>start;});if(overlap)continue;
 rows.push({image:i,textures:ti,view:im.bufferView,start,end,mime:im.mimeType});
 }return rows;
}
export async function compressGLBColors(raw,{encode,decode,allowPixels=()=>true}){
 const parsed=readGLB(raw);if(!parsed)return {status:'not-glb',images:[],eligible:0};const {json:j,bin}=parsed,candidates=colorImageCandidates(j,bin),images=[],skipped=[],chunks=[Buffer.from(bin)];let offset=align(bin.length);if(offset!==bin.length)chunks.push(Buffer.alloc(offset-bin.length));const used='KHR_texture_basisu';
 for(const row of candidates){try{const src=bin.subarray(row.start,row.end),pixels=await decode(src,row.mime);if(!pixels||!Number.isInteger(pixels.width)||!Number.isInteger(pixels.height)||pixels.width<4||pixels.height<4||!pixels.data||pixels.data.length!==pixels.width*pixels.height*4)throw Error('Invalid image');if(!allowPixels(pixels.width*pixels.height)){skipped.push({image:row.image,reason:'encoding-budget'});continue;}
  // Retain all alpha-bearing textures exactly; only opaque color is transcoded.
  let opaque=true;for(let i=3;i<pixels.data.length;i+=4)if(pixels.data[i]!==255){opaque=false;break;}if(!opaque){skipped.push({image:row.image,reason:'alpha-preserved'});continue;}
  const encoded=Buffer.from(await encode(src,pixels));if(encoded.length<80||!encoded.subarray(0,12).equals(MAGIC)||encoded.readUInt32LE(20)!==pixels.width||encoded.readUInt32LE(24)!==pixels.height)throw Error('Invalid KTX2 payload');
  chunks[0].fill(0,row.start,row.end);const v=j.bufferViews[row.view];v.byteOffset=offset;v.byteLength=encoded.length;j.images[row.image].mimeType='image/ktx2';for(const k of row.textures){const t=j.textures[k];delete t.source;t.extensions={...t.extensions,[used]:{source:row.image}};}
  chunks.push(encoded);const pad=align(encoded.length)-encoded.length;if(pad)chunks.push(Buffer.alloc(pad));offset+=encoded.length+pad;images.push({image:row.image,width:pixels.width,height:pixels.height,sourceBytes:src.length,ktxBytes:encoded.length});
 }catch(e){skipped.push({image:row.image,reason:String(e?.message??e)});}}
 if(!images.length)return {status:'original-retained',eligible:candidates.length,images,skipped};j.extensionsUsed=[...new Set([...(j.extensionsUsed??[]),used])];j.extensionsRequired=[...new Set([...(j.extensionsRequired??[]),used])];j.buffers[0].byteLength=offset;return {status:'variant',eligible:candidates.length,images,skipped,bytes:packGLB(j,Buffer.concat(chunks))};
}

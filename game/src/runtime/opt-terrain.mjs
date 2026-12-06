/* Render-only simplifier. Civil materials, triangle boundaries and collision input are not modified. */
export function createRenderTile(t,{size=8,tolerance=.002,heightSlopeCheck=true}={}){
 const w=t.xs.length,h=t.ns.length,p=t.positions,n=t.normals,c=t.colors,uv=t.uv,ix=t.indices;
 const N=w*h,T=ix.length/3,src=t.ranges.find(r=>r.materialIndex===0),skip=new Uint8Array(T),extra=[];
 let blocks=0,maxError=0,maxEdge=0;
 if(src&&w>=5&&h>=5){
  const first=new Uint32Array(N),second=new Uint32Array(N);
  for(let k=src.start/3;k<(src.start+src.count)/3;k++){
   let a=ix[k*3],b=ix[k*3+1],d=ix[k*3+2];
   if(a>=N||b>=N||d>=N)continue;
   if(b===a+1&&d===a+w&&a%w<w-1)first[a]=k+1;
   if(b===a+w&&d===a+w-1&&a%w>0)second[a-1]=k+1;
  }
  // Test non-overlapping grid blocks. A triangulated fan retains each perimeter segment,
  // including the dense vertices matched to adjacent grass or civil triangles.
  function patch(x,y,k,l){
   if(k<4||l<4)return false;
   const x2=x+k,y2=y+l;
   for(let j=y;j<y2;j++)for(let i=x;i<x2;i++){const z=j*w+i;if(!first[z]||!second[z])return false;}
   const a=(y*w+x)*3,b=(y*w+x2)*3,d=(y2*w+x)*3,dx=p[b]-p[a],dn=p[d+2]-p[a+2];
   if(dx<=0||dn>=0)return false;
   // Avoid oversized chunks if called on sparse geometry with a different grid scale.
   if(dx>5.5||-dn>5.5)return false;
   const sx=(p[b+1]-p[a+1])/dx,sz=(p[d+1]-p[a+1])/dn;
   let err=0;
   for(let j=y;j<=y2;j++)for(let i=x;i<=x2;i++){const q=(j*w+i)*3;
    const e=Math.abs(p[q+1]-(p[a+1]+sx*(p[q]-p[a])+sz*(p[q+2]-p[a+2])));if(e>tolerance)return false;err=Math.max(err,e);
    if(heightSlopeCheck&&(Math.abs(n[q]-n[a])>.023||Math.abs(n[q+2]-n[a+2])>.023))return false;
   }
   const border=[];
   for(let i=x;i<x2;i++)border.push(y*w+i);
   for(let j=y;j<y2;j++)border.push(j*w+x2);
   for(let i=x2;i>x;i--)border.push(y2*w+i);
   for(let j=y2;j>y;j--)border.push(j*w+x);
   const centre=(y+(l>>1))*w+x+(k>>1);
   for(let i=0;i<border.length;i++)extra.push(centre,border[i],border[(i+1)%border.length]);
   for(let j=y;j<y2;j++)for(let i=x;i<x2;i++){const z=j*w+i;skip[first[z]-1]=1;skip[second[z]-1]=1;}
   blocks++;maxError=Math.max(maxError,err);maxEdge=Math.max(maxEdge,dx,-dn);return true;
  }
  for(let y=0;y<h-1;y+=size)for(let x=0;x<w-1;x+=size){
   const k=Math.min(size,w-1-x),l=Math.min(size,h-1-y);
   if(!patch(x,y,k,l)&&k>=8&&l>=8)for(let yy=y;yy<y+l;yy+=4)for(let xx=x;xx<x+k;xx+=4)patch(xx,yy,Math.min(4,x+k-xx),Math.min(4,y+l-yy));
  }
 }
 const remap=new Int32Array(p.length/3).fill(-1),order=[],result=[],ranges=[];
 function push(v){let k=remap[v];if(k<0){k=order.length;remap[v]=k;order.push(v);}result.push(k);}
 for(const r of t.ranges){
  const start=result.length;
  for(let i=r.start/3;i<(r.start+r.count)/3;i++)if(!skip[i]){push(ix[i*3]);push(ix[i*3+1]);push(ix[i*3+2]);}
  if(r.materialIndex===0)for(const ix0 of extra)push(ix0);
  if(result.length>start)ranges.push({start,count:result.length-start,materialIndex:r.materialIndex});
 }
 const copy=(src,n)=>{const a=new Float32Array(order.length*n);for(let i=0;i<order.length;i++)for(let b=0;b<n;b++)a[i*n+b]=src[order[i]*n+b];return a;};
 const Index=order.length<=65536?Uint16Array:Uint32Array;
 return {positions:copy(p,3),normals:copy(n,3),colors:copy(c,3),uv:copy(uv,2),indices:new Index(result),ranges,
  originalVertexCount:p.length/3,replacedBlocks:blocks,maxPlaneErrorM:maxError,maxPatchWidthM:maxEdge};
}

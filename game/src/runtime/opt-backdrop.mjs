// Background-only grid reduction. Keep stitch + both near mountain bands byte-identical.
export function reduceBackdropGrid(l,farStride=2){
 if(l.edgeStitch||l.rows===undefined||!/(MidMountains|GreyspinePeaks)/.test(l.name)||farStride===1)return l;
 const stride=Math.max(2,Math.round(farStride)),cols=l.nx+1,source=l.rows,rows=[];
 for(let j=0;j<source;j+=stride){rows.push(j);if(j+stride<source){
  // Keep intermediate high-deviation ridgeline rows rather than blindly decimating them.
  let max=0;const v=l.p,L=j*cols*3,R=(j+stride)*cols*3;
  for(let k=1;k<stride;k++)for(let c=0;c<cols;c+=2){const d=(j+k)*cols*3+c*3+1,a=L+c*3+1,b=R+c*3+1;
   max=Math.max(max,Math.abs(v[d]-(v[a]+(v[b]-v[a])*k/stride)));}
  if(max>52)for(let k=1;k<stride;k++)rows.push(j+k);
 }}
 rows.push(source);
 const copy=(a)=>{const out=new Float32Array(rows.length*cols*3);let i=0;for(const j of rows){const off=j*cols*3;out.set(a.slice(off,off+cols*3),i*cols*3);i++;}return out;};
 const idx=new Uint32Array((rows.length-1)*(cols-1)*6);
 let k=0;for(let j=0;j<rows.length-1;j++)for(let i=0;i<cols-1;i++){const a=j*cols+i,b=a+1,c=a+cols,d=c+1;idx[k++]=a;idx[k++]=b;idx[k++]=c;idx[k++]=b;idx[k++]=d;idx[k++]=c;}
 return {...l,p:copy(l.p),norm:copy(l.norm),co:copy(l.co),idx,rows:rows.length-1};
}
export function backdropTier(depth,enabled=true){return enabled&&depth>1950?1:0;}

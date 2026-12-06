from PIL import Image,ImageDraw,ImageFont
import numpy as np,json,sys
rows=json.load(open(sys.argv[1]))
font=lambda n:ImageFont.truetype('DejaVuSans.ttf',n)
W,H=1200,1440; im=Image.new('RGB',(W,H),'#e8ece8');d=ImageDraw.Draw(im);d.text((28,18),'PROJECT Z / B06-P06  |  TIMBER KIT',font=font(29),fill='#172b21');d.text((28,60),'CPU mesh projection • exact indexed triangles • not a WebGL/PBR screenshot',font=font(16),fill='#34473c')
eye=np.array([1.1,.85,1.45]);eye/=np.linalg.norm(eye);right=np.cross([0,1,0],eye);right/=np.linalg.norm(right);up=np.cross(eye,right);light=np.array([-.35,.85,1.]);light/=np.linalg.norm(light)
# Common framing for each asset across LODs and all barrier appearance variants.
projs={}
for row in rows:
 v=np.array(row['vertices']).reshape(-1,3); uv=np.stack([v@right,v@up],axis=1);key=row['id'];a=uv.min(0);b=uv.max(0);projs[key]=(a,b) if key not in projs else (np.minimum(a,projs[key][0]),np.maximum(b,projs[key][1]))
masks={}
for idx,row in enumerate(rows):
 if idx<12: i,j=divmod(idx,3);x=28+j*384;y=98+i*260;w,h=368,244
 else: x=28+(idx-12)*288;y=1142;w,h=276,264
 v=np.array(row['vertices']).reshape(-1,3); colors=np.array(row['colors']).reshape(-1,3);faces=np.array(row['indices']).reshape(-1,3);uv=np.stack([v@right,v@up],axis=1);z=v@eye;a,b=projs[row['id']];scale=min((w-30)/max(b[0]-a[0],.001),(h-60)/max(b[1]-a[1],.001));p=(uv-(a+b)/2)*scale;p[:,0]+=w/2;p[:,1]=h/2-14-p[:,1];mask=Image.new('1',(w,h));md=ImageDraw.Draw(mask);d.rounded_rectangle((x,y,x+w,y+h),radius=10,fill='#d8e0d8',outline='#bac7bf');
 canvas=np.full((h,w,3),[216,224,216],dtype=np.uint8);zbuf=np.full((h,w),-np.inf)
 for k in np.argsort(z[faces].mean(1)):
  tri=faces[k];aa,bb,cc=v[tri];n=np.cross(bb-aa,cc-aa);length=np.linalg.norm(n)
  if length<1e-12:continue
  n/=length;shade=.48+.52*max(0,float(n@light));poly=p[tri];md.polygon([tuple(q) for q in poly],fill=1)
  x0=max(0,int(np.floor(poly[:,0].min())));x1=min(w-1,int(np.ceil(poly[:,0].max())));y0=max(0,int(np.floor(poly[:,1].min())));y1=min(h-1,int(np.ceil(poly[:,1].max())))
  if x1<x0 or y1<y0:continue
  X,Y=np.meshgrid(np.arange(x0,x1+1)+.5,np.arange(y0,y1+1)+.5);a0,b0,c0=poly;den=(b0[1]-c0[1])*(a0[0]-c0[0])+(c0[0]-b0[0])*(a0[1]-c0[1]);
  if abs(den)<1e-9:continue
  A=((b0[1]-c0[1])*(X-c0[0])+(c0[0]-b0[0])*(Y-c0[1]))/den;B=((c0[1]-a0[1])*(X-c0[0])+(a0[0]-c0[0])*(Y-c0[1]))/den;C=1-A-B;Z=A*z[tri[0]]+B*z[tri[1]]+C*z[tri[2]];buf=zbuf[y0:y1+1,x0:x1+1];sel=(A>=-1e-7)&(B>=-1e-7)&(C>=-1e-7)&(Z>buf)
  color=np.clip((A[...,None]*colors[tri[0]]+B[...,None]*colors[tri[1]]+C[...,None]*colors[tri[2]])*shade,0,1);color=np.where(color<=.0031308,color*12.92,1.055*np.power(color,1/2.4)-.055);rgb=np.round(color*255).astype(np.uint8);buf[sel]=Z[sel];canvas[y0:y1+1,x0:x1+1][sel]=rgb[sel]
 m=Image.fromarray(np.isfinite(zbuf));im.paste(Image.fromarray(canvas),(x,y),m)

 if idx<12:masks[(row['id'],row['lod'])]=np.asarray(mask,dtype=bool)
 label=row['id'].upper()+' / '+(row['lod'] if idx<12 else row['state']);d.text((x+12,y+h-44),label,font=font(15),fill='#172c22');d.text((x+12,y+h-23),f'{len(faces):,} triangles',font=font(12),fill='#405549')
im.save(sys.argv[2]);scores={}
for k in ['board','post','brace','barrier']:
 a=masks[(k,'near')];scores[k]={l:float(np.count_nonzero(a&masks[(k,l)])/np.count_nonzero(a|masks[(k,l)])) for l in ['medium','far']}
print(json.dumps(scores));open(sys.argv[2]+'.silhouette.json','w').write(json.dumps(scores,indent=2))

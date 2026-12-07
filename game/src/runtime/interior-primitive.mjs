const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
export function beveledBox(T,w,h,d,r,segments=4){
 const bevel=Math.min(r,w*.33,h*.33,d*.33);
 if(bevel<.002)return new T.BoxGeometry(w,h,d);
 const steps=segments===3?3:4,g=new T.BoxGeometry(1,1,1,steps,steps,steps),p=g.getAttribute('position'),n=g.getAttribute('normal'),half=[w/2,h/2,d/2];
 function fit(v,a){return Math.sign(v)*(Math.abs(v)>.499?(a):(Math.abs(v)>(steps===3?.1:.249)?a-bevel:0));}
 for(let i=0;i<p.count;i++){
  const src=[p.getX(i),p.getY(i),p.getZ(i)].map((v,k)=>fit(v,half[k])),c=src.map((v,k)=>clamp(v,-half[k]+bevel,half[k]-bevel)),q=src.map((v,k)=>v-c[k]);
  const norm=Math.hypot(...q)||1,j=q.map(v=>v/norm);p.setXYZ(i,...c.map((v,k)=>v+j[k]*bevel));n.setXYZ(i,...j);
 }
 return g;
}

// Shared metre-scale primitive kernel. Preserve authored topology and UV rules.
// Returns a fresh mutable geometry; callers may cache immutable templates.
export function createInteriorPrimitive(T,w,h,d,r=0,t=1,form='box'){
 if(![w,h,d,r,t].every(Number.isFinite)||w<=0||h<=0||d<=0||r<0||t<=0)throw Error('Invalid interior primitive dimensions');
  const g=form==='leaf'?new T.SphereGeometry(1,8,4).scale(w/2,h/2,d/2):form==='shade'?new T.CylinderGeometry(.24,.5,1,14,1,true).scale(w,h,d):form==='pot'?new T.CylinderGeometry(.5,.34,1,12).scale(w,h,d):form==='cylinder'?new T.CylinderGeometry(.5,.5,1,12).scale(w,h,d):form==='cup'?new T.LatheGeometry([new T.Vector2(0,-.5),new T.Vector2(.39,-.5),new T.Vector2(.5,.45),new T.Vector2(.46,.5),new T.Vector2(.40,.41),new T.Vector2(.30,-.33),new T.Vector2(0,-.33)],12).scale(w,h,d):beveledBox(T,w,h,d,r,form==='soft'?4:3),uv=g.attributes.uv;
  const p=g.attributes.position,n=g.attributes.normal;
  if(form!=='art')for(let i=0;i<uv.count;i++){const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i));
   uv.setXY(i,(a>=b&&a>=c?p.getZ(i):p.getX(i))/t,(b>=a&&b>=c?p.getZ(i):p.getY(i))/t);
  }
 return g;
}

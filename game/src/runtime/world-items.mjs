// Pure spatial/interaction helpers; no rendering state owns items.
export const inBounds=p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)&&p[0]>=-74.5&&p[0]<=174.5&&p[2]>=-174.5&&p[2]<=74.5&&Math.abs(p[1])<=100;
export const delta=(a,b)=>a.map((v,i)=>v-b[i]);
export const distance=(a,b)=>Math.hypot(...delta(a,b));
export function look(yaw,pitch=0){const c=Math.cos(pitch);return [-Math.sin(yaw)*c,Math.sin(pitch),-Math.cos(yaw)*c];}
export class SpatialItems{
 constructor(cell=4){this.cell=cell;this.cells=new Map();}
 key(x,z){return `${x},${z}`;}
 rebuild(entries){this.cells.clear();for(const e of entries){const [x,,z]=e.pos,k=this.key(Math.floor(x/this.cell),Math.floor(z/this.cell));if(!this.cells.has(k))this.cells.set(k,[]);this.cells.get(k).push(e);}return this;}
 near(p,r){const out=[];for(let x=Math.floor((p[0]-r)/this.cell);x<=Math.floor((p[0]+r)/this.cell);x++)for(let z=Math.floor((p[2]-r)/this.cell);z<=Math.floor((p[2]+r)/this.cell);z++)for(const e of this.cells.get(this.key(x,z))??[])if(distance(e.pos,p)<=r)out.push(e);return out;}
}
export function rankTargets(entries,{pos,yaw,pitch=0,crouch=false,visible,range=2.05}){const eye=[pos[0],pos[1]+(crouch?1.2:1.55),pos[2]],dir=look(yaw,pitch),out=[];for(let i=0;i<entries.length;i++){if(!(i in entries))continue;const e=entries[i],dx=e.pos[0]-eye[0],dy=e.pos[1]-eye[1],dz=e.pos[2]-eye[2],len=Math.hypot(dx,dy,dz),horizontal=Math.hypot(dx,dz);if(horizontal>range||len>2.5||e.pos[1]<pos[1]-.25||e.pos[1]>pos[1]+2.25)continue;const dot=(0+dx*dir[0]+dy*dir[1]+dz*dir[2])/Math.max(.001,len);if(dot<.16&&horizontal>.48||!visible(eye,e.pos,e))continue;out.push({...e,score:len-dot*1.25,aimDot:dot,aimOffset:len*Math.sqrt(Math.max(0,1-dot*dot))});}return out.sort((a,b)=>a.score-b.score||a.id.localeCompare(b.id));}

// An intentional crosshair hit wins over a merely closer item. All entries have
// already passed the same reach, floor and line-of-sight filters.
export function chooseInteractionTarget(entries){
 let best=null;
 for(const e of entries){if(e.kind!=='item'||e.aimDot<=0||e.aimOffset>.24)continue;if(!best||e.aimOffset<best.aimOffset-1e-6||Math.abs(e.aimOffset-best.aimOffset)<=1e-6&&e.score<best.score)best=e;}
 return best??entries[0]??null;
}
export function placement({pos,yaw,pitch=0,surfaces=[],walk,visible,clear,describe,half=[.1,.1,.1],crouch=false,preferSurface=true}){
 const eye=[pos[0],pos[1]+(crouch?1.2:1.55),pos[2]],dir=look(yaw,pitch),candidates=[];
 if(preferSurface&&dir[1]<-.04)for(const s of surfaces){const t=(s.y-eye[1])/dir[1];if(t<=0||t>2.5)continue;const p=eye.map((v,i)=>v+t*dir[i]);if(p[0]-half[0]<s.x0||p[0]+half[0]>s.x1||p[2]-half[2]<s.z0||p[2]+half[2]>s.z1||p[1]<pos[1]-.2||p[1]>pos[1]+1.7)continue;candidates.push({p,s,t});}
 candidates.sort((a,b)=>a.t-b.t);
 for(const {p,s} of candidates){if(inBounds(p)&&visible(eye,p,s)&&clear(p,half,s))return {pos:p,placement:{...describe(p),surface:s.id,rotation:[0,0,0]}};}
 if(preferSurface&&candidates.length)return null;
 for(const r of [.8,.55,.35]){const x=pos[0]-Math.sin(yaw)*r,z=pos[2]-Math.cos(yaw)*r,p=walk(pos,x,z);if(!p||!inBounds(p)||Math.abs(p[1]-pos[1])>.25)continue;const probes=[[-half[0],-half[2]],[half[0],-half[2]],[-half[0],half[2]],[half[0],half[2]]];if(!probes.every(([a,b])=>{const q=walk(p,x+a,z+b);return q&&Math.abs(q[1]-p[1])<.08;}))continue;if(visible(eye,p,{})&&clear(p,half,{}))return {pos:p,placement:{...describe(p),surface:'floor',rotation:[0,0,0]}};}
 return null;
}

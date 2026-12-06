// Collision-tested game egress, in the same coordinates and metre-scale as the walking controller.
export function chooseEgress(v,ground,canStand=()=>true){
 const {x,y,z,yaw,width,length,ride}=v;
 if(![x,y,z,yaw,width,length,ride].every(Number.isFinite)||width<=0||length<=0)return null;
 const c=Math.cos(yaw),s=Math.sin(yaw),bound=74.5,r=.36,feet0=y-ride;
 // Prefer driver's side, then passenger. The small longitudinal alternatives handle
 // a bollard next to the sill without putting the player through a wall.
 const tryPoint=(side,along)=>{
  const ux=x+c*side+s*along,uz=z-s*side+c*along;
  if(ux< -bound+r||ux>174.5-r||uz< -174.5+r||uz>bound-r)return null;
  const foot=ground(ux,-uz);
  if(!Number.isFinite(foot)||Math.abs(foot-feet0)>.55)return null;
  const q=[ux,foot,uz];return canStand(q)?[ux,foot+1.65,uz]:null;
 };
 const offset=width/2+.59;
 for(const along of [-length*.12,0,length*.22]){
  for(const sign of [-1,1]){
   let okay=true,last;
   for(const l of [width/2+.30,width/2+.43,offset]){
    last=tryPoint(l*sign,along);
    if(!last){okay=false;break;}
   }
   if(okay)return last;
  }
 }
 return null;
}

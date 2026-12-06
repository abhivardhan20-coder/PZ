/* Deterministic host movement request: 60Hz input damping and integrated displacement. */
export const capsule=Object.freeze({radius:.28,height:1.75,eye:1.65,step:.20,maxUngradedDelta:.24});
export function createWalkMotion(){
 let acc=0,forward=0,strafe=0;
 const fixed=1/60,approach=1-Math.exp(-fixed*14);
 return {advance(dt,{f=0,s=0,speed=1.8,enabled=true}={}){
  if(!enabled){acc=forward=strafe=0;return {forward:0,strafe:0,moving:false};}
  acc=Math.min(.125,acc+Math.max(0,Math.min(.1,Number(dt)||0)));
  const l=Math.max(1,Math.hypot(f,s));f*=speed/l;s*=speed/l;let a=0,b=0;
  while(acc>=fixed-1e-9){acc=Math.max(0,acc-fixed);forward+=(f-forward)*approach;strafe+=(s-strafe)*approach;a+=forward*fixed;b+=strafe*fixed;}
  return {forward:a,strafe:b,moving:Math.hypot(forward,strafe)>.022||f!==0||s!==0};
 },reset(){acc=forward=strafe=0;}};
}
export function groundStep(current,next){if(!Number.isFinite(next))return null;return next-current>.24?null:Math.max(next,current-.27);}

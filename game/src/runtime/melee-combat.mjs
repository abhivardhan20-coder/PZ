// P04: deterministic gameplay contact proxy. No renderer, timer, physics world or inventory.
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
const sub=(a,b)=>a.map((x,i)=>x-b[i]);
const add=(a,b)=>a.map((x,i)=>x+b[i]);
const scale=(a,k)=>a.map(x=>x*k);
const norm=a=>Math.hypot(...a);
const point=(a,b,t)=>add(a,scale(sub(b,a),t));
const validVec=a=>Array.isArray(a)&&a.length===3&&a.every(Number.isFinite);
export const MELEE_WINDOWS=Object.freeze({swing:Object.freeze({start:.32,contact:.43,end:.62}),shove:Object.freeze({start:.34,contact:.46,end:.59})});
// Provisional heavy crowbar tuning; same reach, contact authority and item ownership.
export function heavyCrowbarProfile(profile){if(!profile||!['damage','stamina','duration','recovery'].every(k=>Number.isFinite(profile[k])&&profile[k]>=0))return profile;return {...profile,damage:profile.damage*1.35,stamina:profile.stamina*1.5,duration:profile.duration*1.30,recovery:profile.recovery+.12,heavy:true};}
export const SHOVE_PROFILE=Object.freeze({damage:12,stamina:12,reach:1.27,duration:.49,recovery:0,category:'blunt',effect:'legacy-melee'});
export function meleeCost(profile,ratio=0,condition=1){return Math.min(100,profile.stamina*(1+Math.max(0,ratio-1)*.35)*(1+(1-clamp(condition,0,1))*.15));}
export function meleeDamage(profile,condition=1,stamina=100,skill=1){return Math.round(profile.damage*clamp(condition,0,1)*(.8+.2*clamp(stamina/35,0,1))*clamp(skill,.5,1.5)*100)/100;}
export function phaseAt(a,t){return t<a.start?'Windup':t<a.end?'Active':t<a.total?'Recovery':'Ready';}
export function contactPoint(a,pose,t){const u=t<=a.contact?.5*clamp((t-a.start)/(a.contact-a.start),0,1):.5+.5*clamp((t-a.contact)/(a.end-a.contact),0,1),angle=a.yaw+(a.kind==='shove'?0:(u-.5)*1.5),extension=a.kind==='shove'?(.72+.28*Math.sin(Math.PI*u)):1;const r=a.radius*extension;return [pose[0]-Math.sin(angle)*r,pose[1]+a.height,pose[2]-Math.cos(angle)*r];}
// Exact segment-sphere entry parameter (not closest-point heuristic). Targets are gameplay proxies.
export function sphereEntry(a,b,c,r){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],fx=a[0]-c[0],fy=a[1]-c[1],fz=a[2]-c[2],A=dx*dx+dy*dy+dz*dz,B=2*(dx*fx+dy*fy+dz*fz),C=fx*fx+fy*fy+fz*fz-r*r;if(C<=0)return 0;if(A<1e-12)return null;const h=B*B-4*A*C;if(h<0)return null;const t=(-B-Math.sqrt(h))/(2*A);return t>=0&&t<=1?t:null;}
export function createMeleeCombat({targets,blocked,receive,onWindow=()=>{},onMiss=()=>{},onEnd=()=>{},eligible=()=>true,trace=()=>{},traceAfterHit=()=>true,windows=MELEE_WINDOWS}){
 let active=null,serial=0,cooldown=0,last={state:'Ready'},history=[];
 const record=(type,data)=>{history.push({type,...data});if(history.length>128)history.shift();};
 function start({kind='swing',sourceItemInstance=null,profile,position,yaw,condition=1,stamina=100,skill=1,ratio=0,socketSpan=0,crouch=false}){
  if(active||cooldown>1e-9)return {ok:false,reason:active?'Attack active':'Attack recovery'};
  if(!['swing','shove'].includes(kind)||!profile||!validVec(position)||!Number.isFinite(yaw)||!['damage','stamina','reach','duration','recovery'].every(k=>Number.isFinite(profile[k])&&profile[k]>=0)||profile.duration<=0||profile.reach<=0||!Number.isFinite(condition)||condition<=0||!Number.isFinite(stamina)||!Number.isFinite(ratio)||!Number.isFinite(skill)||!Number.isFinite(socketSpan))return {ok:false,reason:'Invalid combat profile'};
  const cost=meleeCost(profile,ratio,condition);if(stamina<cost)return {ok:false,reason:'Not enough stamina'};
  const w=windows[kind];if(!w||![w.start,w.contact,w.end].every(Number.isFinite)||!(0<=w.start&&w.start<w.contact&&w.contact<w.end&&w.end<=1))return {ok:false,reason:'Invalid hit window'};const id='melee-'+(++serial),duration=profile.duration;
  // Contact marker span controls proxy radius and sweep thickness. Configured reach is a gameplay limit.
  const radius=kind==='shove'?profile.reach-.22:clamp(.74+socketSpan,profile.reach*.69,profile.reach-.12);
  active={id,kind,heavy:kind==='swing'&&profile.heavy===true,sourceItemInstance,category:profile.category,effect:profile.effect,damage:meleeDamage(profile,condition,stamina,skill),yaw,reach:profile.reach,radius,thickness:kind==='shove'?.18:clamp(.12+socketSpan*.08,.12,.24),height:(crouch?.91:1.12),start:duration*w.start,contact:duration*w.contact,end:duration*w.end,total:duration+profile.recovery,duration,elapsed:0,phase:0,state:'Windup',lastPosition:[...position],hitIds:new Set(),window:false};
  record('start',{id,sourceItemInstance,cost});return {ok:true,id,cost};
 }
 function finish(state,reason){const a=active;if(!a)return false;active=null;if(state==='Cancelled')cooldown=Math.max(cooldown,a.total-a.elapsed);last={id:a.id,state,reason,hitCount:a.hitIds.size};record(state.toLowerCase(),last);onEnd(last);return true;}
 function tick(dt,position){if(!Number.isFinite(dt)||dt<=0||!validVec(position))return;cooldown=Math.max(0,cooldown-dt);const a=active;if(!a)return;if(!eligible(a)){finish('Cancelled','Equipment or input unavailable');return;}
  const before=a.elapsed,after=Math.min(a.total,before+dt);a.elapsed=after;a.phase=clamp(after/a.duration,0,1);a.state=phaseAt(a,after);
  if(after>=a.start&&before<a.end&&(!a.hitIds.size||traceAfterHit())){const lo=Math.max(before,a.start),hi=Math.min(after,a.end);const p0=point(a.lastPosition,position,clamp((lo-before)/dt,0,1)),p1=point(a.lastPosition,position,clamp((hi-before)/dt,0,1));const x=contactPoint(a,p0,lo),y=contactPoint(a,p1,hi),origin=[p1[0],p1[1]+a.height,p1[2]];
   if(!a.window){a.window=true;onWindow(a);}
   // Bound both the swept segment and line from the player to contact, so a weapon cannot cross walls.
   const sweepBlocked=blocked(x,y,a.thickness),radialBlocked=blocked(origin,x,a.thickness)||blocked(origin,y,a.thickness);trace({id:a.id,from:x,to:y,origin,blocked:sweepBlocked||radialBlocked});
   if(!a.hitIds.size&&!sweepBlocked&&!radialBlocked){let best=null;for(const target of targets(a)){
     if(!target||target.id==='player'||target.alive===false||a.hitIds.has(target.id)||!validVec(target.center)||!Number.isFinite(target.radius)||target.radius<=0)continue;
     const horizontal=Math.hypot(target.center[0]-p1[0],target.center[2]-p1[2]);if(horizontal>a.reach+1e-8||Math.abs(target.center[1]-origin[1])>.85)continue;
     let t=sphereEntry(x,y,target.center,target.radius+a.thickness),contact=t===null?null:point(x,y,t);
     // Sweep the effective contact segment as well as its tip, preserving close-range hits.
     if(t===null){const inner=point(origin,y,.40),along=sphereEntry(inner,y,target.center,target.radius+a.thickness);if(along===null)continue;t=1;contact=point(inner,y,along);}
     if(blocked(origin,target.center,0)||blocked(contact,target.center,0))continue;
     if(!best||t<best.t||(t===best.t&&String(target.id)<String(best.target.id)))best={t,target,contact};
    }if(best){const {target,contact}=best;const n=sub(contact,target.center),length=norm(n);const normal=length>1e-8?scale(n,1/length):[Math.sin(a.yaw),0,Math.cos(a.yaw)];const event=Object.freeze({sourceItemInstance:a.sourceItemInstance,attackActionId:a.id,targetId:target.id,amount:a.damage,category:a.category,position:Object.freeze(contact),normal:Object.freeze(normal),effectProfile:a.effect,kind:a.kind});a.hitIds.add(target.id);record('damage',{event,elapsed:hi});receive(event,target);}
   }
  }
  if(before<a.end&&after>=a.end&&!a.hitIds.size)onMiss(a);
  a.lastPosition=[...position];if(after>=a.total-1e-9)finish('Ready','Completed');
 }
 return {start,tick,cancel:reason=>finish('Cancelled',reason??'Cancelled'),get active(){return active;},get cooldown(){return cooldown;},snapshot:()=>active?{id:active.id,state:active.state,phase:active.phase,elapsed:active.elapsed,hitCount:active.hitIds.size,sourceItemInstance:active.sourceItemInstance}:last,history:()=>history.slice(),clearHistory(){history=[];cooldown=0;last={state:'Ready'};}};
}

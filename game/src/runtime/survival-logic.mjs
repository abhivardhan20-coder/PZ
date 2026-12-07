import {reconcileHarvest} from 'pz/vegetation-harvest.mjs';
import {createWaterSources,WATER_FIXTURES} from 'pz/water-sources.mjs';
import {restoreVegetation} from 'pz/vegetation-damage.mjs';
import {initialMetabolism,restoreMetabolism} from 'pz/metabolism.mjs';
import {lootConfig,DEFAULT_LOOT} from 'pz/loot-engine.mjs';
import {newSurvivalItems,restoreItems} from 'pz/survival-items.mjs';
import {initialMedical,medicalTick,restoreMedical} from 'pz/medical.mjs';
export {ITEMS} from 'pz/item-catalogue.mjs';
export const distance=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
export const planar=(a,b)=>Math.hypot(a[0]-b[0],a[2]-b[2]);
export const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));

export function advanceObjective(state,at,safe){
  if(state.completed||!state.foundMedicine||!state.foundSupply||distance(at,safe)>1.35)return false;
  state.completed=true;
  return true;
}

function trace(from,end,walk,maximumStep=.18){
  const steps=Math.max(1,Math.ceil(planar(from,end)/maximumStep));
  let current=from;
  for(let k=1;k<=steps;k++){
    const x=from[0]+(end[0]-from[0])*k/steps,z=from[2]+(end[2]-from[2])*k/steps;
    const next=walk(current,x,z);
    if(!next||Math.abs(next[1]-current[1])>.26)return null;
    current=next;
  }
  return current;
}
export function clearLine(a,b,walk){
  const end=trace(a,b,walk,.24);
  return !!end&&Math.abs(end[1]-b[1])<.35;
}

const DIRECTIONS=[[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]];
export function pathAround(start,goal,walk,{budget=240,spacing=.65}={}){
  if(clearLine(start,goal,walk))return [goal];
  const nodeKey=(i,j,y)=>i+','+j+','+Math.round(y/.45);
  const estimate=p=>planar(p,goal)+Math.abs(p[1]-goal[1])*2.6;
  const root={i:0,j:0,p:start,g:0,h:estimate(start),parent:null};
  const open=[root], cost=new Map([[nodeKey(0,0,start[1]),0]]);
  let nearest=root, reached=false;
  for(let run=0;run<budget&&open.length;run++){
    let best=0;
    for(let i=1;i<open.length;i++)if(open[i].g+open[i].h*1.18<open[best].g+open[best].h*1.18)best=i;
    const current=open[best];open[best]=open.at(-1);open.pop();
    if(current.g!==cost.get(nodeKey(current.i,current.j,current.p[1])))continue;
    if(current.h<nearest.h)nearest=current;
    if(planar(current.p,goal)<1.5&&clearLine(current.p,goal,walk)){nearest=current;reached=true;break;}
    for(const [di,dj] of DIRECTIONS){
      const i=current.i+di,j=current.j+dj,x=start[0]+i*spacing,z=start[2]+j*spacing;
      if(Math.abs(i)>46||Math.abs(j)>46)continue;
      const next=trace(current.p,[x,current.p[1],z],walk);
      if(!next)continue;
      const key=nodeKey(i,j,next[1]),g=current.g+distance(current.p,next);
      if(g>=(cost.get(key)??Infinity))continue;
      cost.set(key,g);open.push({i,j,p:next,g,h:estimate(next),parent:current});
    }
  }
  if(nearest===root&&!reached)return [];
  const route=[];
  for(let node=nearest;node.parent;node=node.parent)route.push(node.p);
  route.reverse();
  if(reached)route.push(goal);
  const smooth=[];
  let previous=start;
  for(let i=0;i<route.length;i++){
    let next=i;
    for(let j=Math.min(route.length-1,i+5);j>i;j--){
      if(clearLine(previous,route[j],walk)){next=j;break;}
    }
    smooth.push(route[next]);previous=route[next];i=next;
  }
  return smooth;
}

export function initialSurvival(spawns=[],loot=DEFAULT_LOOT){
  return newSurvivalItems({vegetation:restoreVegetation(),waterSources:createWaterSources(),lootState:lootConfig(loot),health:100,stamina:100,nutrition:initialMetabolism(),medical:initialMedical(),light:false,foundMedicine:false,foundSupply:false,completed:false,nextDrop:1,stepCount:0},spawns);
}
export function restoreSurvival(value,spawns=[]){
  if(!value||typeof value!=='object'||!Number.isFinite(value.health)||!Number.isFinite(value.stamina))throw new Error('Invalid survival state');
  // Older enumerable survival projections serialized service methods as an empty object.
  // No authored sources existed in those builds, so this is a lossless compatibility adapter.
  const legacyEmpty=WATER_FIXTURES.length===0&&value.waterSources&&Object.getPrototypeOf(value.waterSources)===Object.prototype&&Object.keys(value.waterSources).length===0;
  const s={waterSources:createWaterSources(undefined,legacyEmpty?undefined:value.waterSources),lootState:lootConfig(value.lootState??DEFAULT_LOOT),health:clamp(value.health,0,100),stamina:clamp(value.stamina,0,100),nutrition:restoreMetabolism(value.nutrition),light:false,nextDrop:1,stepCount:0};
  s.vegetation=restoreVegetation(value.vegetation);
  s.medical=restoreMedical(value.medical,medicalTick(s));
  for(const k of ['foundMedicine','foundSupply','completed'])s[k]=value[k]===true;
  s.completed=s.completed&&s.foundMedicine&&s.foundSupply;
  const restored=restoreItems(s,value,spawns);reconcileHarvest(restored.vegetation,restored.inventoryEngine.list());return restored;
}

 // Authoritative but deliberately coarse distant movement: return toward the
 // actor's existing home using the same collision sampler, never teleport.
 // No attack, loot grant, extra actor, or second simulation clock.
 export function advanceDistantInfected(actor,dt,walk,{blocked=()=>false,interval=.5,speed=.28}={}){
  if(!Number.isFinite(dt)||dt<=0||dt>.1||actor.hp<=0)return false;
  actor.farElapsed=Math.min(interval+.1,(actor.farElapsed??0)+dt);
  if(actor.farElapsed+1e-9<interval)return false;
  actor.farElapsed=Math.max(0,actor.farElapsed-interval);
  const span=planar(actor.pos,actor.home);if(span<.25)return false;
  const travel=Math.min(span,speed*interval),dx=(actor.home[0]-actor.pos[0])*travel/span,dz=(actor.home[2]-actor.pos[2])*travel/span;
  // Small bounded substeps preserve normal collision and support checks.
  let moved=false;const steps=Math.max(1,Math.ceil(travel/.045));
  for(let j=0;j<steps;j++){const next=walk(actor.pos,actor.pos[0]+dx/steps,actor.pos[2]+dz/steps);if(!Array.isArray(next)||next.length!==3||!next.every(Number.isFinite)||Math.abs(next[1]-actor.pos[1])>.205+1e-8||blocked(next))break;actor.pos=next;moved=true;}
  if(moved)actor.yaw=Math.atan2(dx,dz);return moved;
 }

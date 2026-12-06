/* HZ100-A14 | Deterministic opener for doors, casements and roller shutters. */
const defaultTravel={hinge:Math.PI/2,casement:1.04,roller:2.7,slider:1.1};
export function createOpener({id,kind='hinge',travel=defaultTravel[kind],speed=kind==='roller'?1.35:3.7,initialOpen=false,breakHits=3}={}){
 if(typeof id!=='string'||!id||!Object.hasOwn(defaultTravel,kind)||!(Number.isFinite(travel)&&travel>0&&Number.isFinite(speed)&&speed>0&&Number.isInteger(breakHits)&&breakHits>0))throw Error('Invalid opener spec');
 let progress=initialOpen?travel:0,target=progress,locked=false,blocked=false,broken=false,hits=0;
 const valid=n=>Number.isFinite(n)&&n>=0&&n<=travel;
 return {id,kind,travel,get progress(){return progress;},get target(){return target;},
  get phase(){return broken?'damaged':locked?'locked':blocked?'blocked':progress===target?(progress===0?'closed':'open'):(target>progress?'opening':'closing');},
  get locked(){return locked;},get damaged(){return broken;},
  open(v){if(locked||broken)return false;target=v?travel:0;blocked=false;return true;},
  toggle(){return this.open(target===0);},
  lock(v){v=!!v;if(broken||(v&&(progress!==0||target!==0)))return false;locked=v;return true;},
  update(dt,isBlocked=()=>false){
   if(broken||locked||!Number.isFinite(dt)||dt<=0||target===progress)return false;
   let left=Math.min(dt,1)*speed,changed=false;blocked=false;
   while(left>1e-10&&progress!==target){
    const remaining=Math.abs(target-progress),step=Math.min(left,.028,remaining),next=step===remaining?target:progress+Math.sign(target-progress)*step;
    if(isBlocked(next,progress)){blocked=true;break;}
    progress=next;left-=step;changed=true;
   }
   return changed;
  },
  damage(n=1){if(broken)return true;hits+=Math.max(0,Math.floor(Number(n)||0));if(hits>=breakHits){hits=breakHits;broken=true;locked=false;blocked=false;target=progress;}return broken;},
  serialize(){return {v:1,id,kind,progress,target,locked,broken,hits};},
  restore(s){
   if(s?.v!==1||s.id!==id||s.kind!==kind||!valid(s.progress)||!valid(s.target)||typeof s.locked!=='boolean'||typeof s.broken!=='boolean'||!Number.isInteger(s.hits)||s.hits<0||s.hits>breakHits||(!s.broken&&s.hits>=breakHits)||(s.locked&&(s.progress!==0||s.target!==0||s.broken)))throw Error('Invalid opener snapshot');
   progress=s.progress;target=s.target;locked=s.locked;broken=s.broken;hits=s.hits;blocked=false;return this;
  }
 };
}
export function rollerClearance(opener,headHeight){
 return !opener||opener.damaged||opener.progress>=headHeight;
}

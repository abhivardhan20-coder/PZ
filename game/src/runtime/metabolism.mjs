// B03-P02: fictional gameplay tuning; one update in the existing fixed survivor tick.
export const METABOLISM=Object.freeze({schema:1,secondsPerGameMinute:60,graceMinutes:3,initial:Object.freeze({satiety:85,hydration:90,energy:85}),rates:Object.freeze({satiety:.65,hydration:.9,energy:.8}),activity:Object.freeze({idle:1,walk:1.35,run:2.5,effort:2}),recoveryFloor:.55,recoveryThreshold:40,maxStepSeconds:.1});
const keys=['schema','satiety','hydration','energy','activeMinutes'];
const clamp=n=>Math.min(100,Math.max(0,n));
export function initialMetabolism(){return {schema:1,...METABOLISM.initial,activeMinutes:0};}
export function restoreMetabolism(v){if(v===undefined)return initialMetabolism();if(!v||typeof v!=='object'||Array.isArray(v)||Object.keys(v).length!==keys.length||!keys.every(k=>Object.hasOwn(v,k))||v.schema!==1||!['satiety','hydration','energy'].every(k=>Number.isFinite(v[k])&&v[k]>=0&&v[k]<=100)||!Number.isFinite(v.activeMinutes)||v.activeMinutes<0||v.activeMinutes>1e9)throw Error('Invalid survivor nutrition state');return {...v};}
export function advanceMetabolism(s,dt,activity='idle'){
 const minutes=Number.isFinite(dt)?Math.min(METABOLISM.maxStepSeconds,Math.max(0,dt))/METABOLISM.secondsPerGameMinute:0;if(!minutes)return;
 const before=s.activeMinutes,after=Math.min(1e9,before+minutes);s.activeMinutes=after;
 const elapsed=Math.max(0,after-METABOLISM.graceMinutes)-Math.max(0,before-METABOLISM.graceMinutes);if(!elapsed)return;
 const factor=Object.hasOwn(METABOLISM.activity,activity)?METABOLISM.activity[activity]:1;
 for(const k of ['satiety','hydration','energy'])s[k]=clamp(s[k]-METABOLISM.rates[k]*factor*elapsed);
}
export function recoveryFactor(s){return METABOLISM.recoveryFloor+(1-METABOLISM.recoveryFloor)*Math.min(1,Math.min(s.satiety,s.hydration,s.energy)/METABOLISM.recoveryThreshold);}
export function applyNutrition(s,effects,fraction){if(!Number.isFinite(fraction)||fraction<=0||fraction>1)return;for(const [k,e] of [['satiety','hunger'],['hydration','hydration'],['energy','energy']]){const v=effects[e];if(Number.isFinite(v)&&v>=0)s[k]=clamp(s[k]+v*fraction);}}
export function needsNutrition(s,n){return !!n&&((n.hunger>0&&s.satiety<100)||(n.hydration>0&&s.hydration<100)||(n.energy>0&&s.energy<100));}
export function nutritionTelemetry(s){return Object.freeze({...s,recoveryFactor:recoveryFactor(s),staminaMaximum:100,graceRemaining:Math.max(0,METABOLISM.graceMinutes-s.activeMinutes)});}

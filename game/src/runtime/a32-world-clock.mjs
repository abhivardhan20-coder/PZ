/* One authored sky/time controller. Controls preset exposure and world presentation. */
const presets={clear:{hour:13.1},golden:{hour:18.1},storm:{hour:15.0},dusk:{hour:20.2}};
export function createWorldClock(initial='clear'){
 let state={preset:Object.hasOwn(presets,initial)?initial:'clear',elapsed:0,day:0};
 return {setPreset(v){if(!Object.hasOwn(presets,v))return false;state.preset=v;return true;},update(dt){const step=Math.min(.25,Math.max(0,Number(dt)||0)),next=state.elapsed+step;if(next>=86400)state.day++;state.elapsed=next%86400;},
 get preset(){return state.preset;},get hour(){return presets[state.preset].hour;},get artificialLights(){return state.preset==='dusk';},serialize(){return {...state};},
 restore(x){if(!Object.hasOwn(presets,x?.preset)||!Number.isFinite(x.elapsed))throw Error('Invalid lighting snapshot');state={preset:x.preset,elapsed:Math.max(0,x.elapsed)%86400,day:Math.max(0,x.day|0)};}};
}

const DEFAULTS=Object.freeze([true,true,true]);
export function decodeUpperLights(value){
 if(value===undefined)return [...DEFAULTS];
 if(!Array.isArray(value)||value.length!==3||[0,1,2].some(i=>typeof value[i]!=='boolean'))throw Error('Invalid mixed-use floor switch settings');
 return value.slice();
}
export function createUpperPower(){
 let positions=[...DEFAULTS],feed=true;
 function valid(l){return Number.isInteger(l)&&l>=1&&l<=3;}
 function state(l){const enabled=valid(l)&&positions[l-1];return {level:l,enabled,live:enabled&&feed,feed};}
 return {state,
  toggle(l){if(!valid(l))return null;positions[l-1]=!positions[l-1];return state(l);},
  setFeed(v){const n=!!v;if(n===feed)return false;feed=n;return true;},
  snapshot(){return positions.slice();},
  restore(value){positions=decodeUpperLights(value);}
 };
}

/* Authoritative Hillview environment. Simulation is independent of rendering and wall time.
 * Legacy district save slots are projections of this one controller, not separate clocks. */
export const PRESET_HOURS=Object.freeze({clear:13.1,golden:18.1,storm:15,dusk:20.2,night:23.2});
export const HILLVIEW_REGION=Object.freeze({seed:840132,timeScale:60,weatherPeriodHours:3,rainChance:.34,wetSeconds:18,drySeconds:85,baseTemperature:17});
const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=t=>t*t*(3-2*t);
function random(seed,index,channel=0){let h=(seed^Math.imul(index|0,0x9e3779b1)^Math.imul(channel+1,0x85ebca6b))>>>0;h=Math.imul(h^(h>>>16),0x7feb352d);h=Math.imul(h^(h>>>15),0x846ca68b);return ((h^(h>>>16))>>>0)/4294967296;}
export function weatherAt(hours,cfg=HILLVIEW_REGION){
 const period=hours/cfg.weatherPeriodHours,i=Math.floor(period),t=smooth(period-i);
 const sample=(n)=>{const a=random(cfg.seed,n,0);return {rain:a<cfg.rainChance?.15+.8*random(cfg.seed,n,1):0,cloud:.12+.78*random(cfg.seed,n,2),wind:.12+.63*random(cfg.seed,n,3),angle:2*Math.PI*random(cfg.seed,n,4)};};
 const a=sample(i),b=sample(i+1),turn=Math.atan2(Math.sin(b.angle-a.angle),Math.cos(b.angle-a.angle));
 return {rain:mix(a.rain,b.rain,t),cloud:mix(a.cloud,b.cloud,t),wind:mix(a.wind,b.wind,t),windAngle:a.angle+turn*t};
}
export function daylightAt(hour){
 const h=((hour%24)+24)%24;
 const altitude=43*Math.cos((h-13.1)*Math.PI/12)+12.9;
 const azimuth=(90+(h-6)*15+360)%360;
 const streetLightLevel=1-smooth(clamp((altitude+3)/12));return {altitude,azimuth,daylight:smooth(clamp((altitude+7)/22)),streetLightLevel,artificialLights:streetLightLevel>.001};
}
export function validateRegion(cfg){
 if(!Number.isFinite(cfg.timeScale)||cfg.timeScale<=0||!Number.isFinite(cfg.weatherPeriodHours)||cfg.weatherPeriodHours<=0||!Number.isFinite(cfg.wetSeconds)||cfg.wetSeconds<=0||!Number.isFinite(cfg.drySeconds)||cfg.drySeconds<=0||!Number.isFinite(cfg.rainChance)||cfg.rainChance<0||cfg.rainChance>1||!Number.isSafeInteger(cfg.seed)||!Number.isFinite(cfg.baseTemperature))throw Error('Invalid environmental region');
 return Object.fromEntries(Object.keys(HILLVIEW_REGION).map(k=>[k,cfg[k]]));
}
export function createWorldClock(initial='clear',options={}){
 const initialRegion=validateRegion({...HILLVIEW_REGION,...options});let cfg={...initialRegion};
 let state={preset:Object.hasOwn(PRESET_HOURS,initial)?initial:'clear',elapsed:0,day:0};
 let rain=initial==='storm'?.8:0,value=0,target=rain,manual=initial==='storm'?.8:-1,changed=true;
 const absoluteHours=()=>state.day*24+PRESET_HOURS[state.preset]+state.elapsed/3600;
 const hour=()=>absoluteHours()%24;
 const wet={
  setRain(v,immediate=false){manual=clamp(Number(v)||0);target=manual;if(immediate)rain=target;changed=true;},
  resume(){manual=-1;changed=true;},
  setWet(v){value=clamp(Number(v)||0);changed=true;},
  update(){const result=changed;changed=false;return result;},
  get rain(){return rain;},get wetness(){return value;},get target(){return target;},get manual(){return manual;},
  serialize(){return {rain,value,target,manual};},
  restore(s){for(const k of ['rain','value','target'])if(!Number.isFinite(s?.[k])||s[k]<0||s[k]>1)throw Error('Invalid environmental wetness '+k);
   const m=s.manual??s.rain;if(!Number.isFinite(m)||m< -1||m>1)throw Error('Invalid environmental override');rain=s.rain;value=s.value;target=s.target;manual=m;changed=true;}
 };
 function snapshot(){
  const w=weatherAt(absoluteHours(),cfg),d=daylightAt(hour());
  const cloud=clamp(Math.max(rain*.9,w.cloud*.72)),humidity=clamp(.37+cloud*.32+rain*.29);
  const visibility=mix(16000,150,clamp(rain*.8+cloud*.12)**2);
  const a=d.altitude*Math.PI/180,z=d.azimuth*Math.PI/180;return {hour:hour(),day:Math.floor(absoluteHours()/24),simulationSeconds:absoluteHours()*3600,sunAltitude:d.altitude,sunAzimuth:d.azimuth,sunDirection:[Math.cos(a)*Math.sin(z),Math.sin(a),-Math.cos(a)*Math.cos(z)],daylight:d.daylight,streetLightLevel:d.streetLightLevel,artificialLights:d.artificialLights,cloudCoverage:cloud,precipitation:rain,windStrength:clamp(w.wind+rain*.24),windDirection:[Math.cos(w.windAngle),Math.sin(w.windAngle)],temperature:cfg.baseTemperature+7*d.daylight-3*rain,humidity,visibility,surfaceWetness:value,automatic:manual<0};
 }
 return {wet,setPreset(v){if(!Object.hasOwn(PRESET_HOURS,v))return false;state.day=Math.floor(absoluteHours()/24);state.preset=v;state.elapsed=0;changed=true;return true;},
 update(dt){dt=clamp(Number(dt)||0,0,.25);if(!dt)return;state.elapsed+=dt*cfg.timeScale;const days=Math.floor(state.elapsed/86400);state.day+=days;state.elapsed-=days*86400;
  target=manual<0?weatherAt(absoluteHours(),cfg).rain:manual;
  const oldRain=rain,oldWet=value;
  rain+= (target-rain)*(1-Math.exp(-dt/3));
  value+=(rain-value)*(1-Math.exp(-dt/(rain>value?cfg.wetSeconds:cfg.drySeconds)));
  if(Math.abs(rain-target)<1e-6)rain=target;if(Math.abs(value-rain)<1e-6)value=rain;
  changed=changed||Math.abs(oldRain-rain)>1e-7||Math.abs(oldWet-value)>1e-7;
 },get preset(){return state.preset;},get hour(){return hour();},get artificialLights(){return daylightAt(hour()).artificialLights;},snapshot,
 serialize(){return {...state,region:{...cfg}};},restore(s){if(!Object.hasOwn(PRESET_HOURS,s?.preset)||!Number.isFinite(s.elapsed)||s.elapsed<0||s.elapsed>=86400||!Number.isSafeInteger(s.day)||s.day<0)throw Error('Invalid lighting snapshot');const region=s.region===undefined?{...initialRegion}:validateRegion(s.region);state={preset:s.preset,elapsed:s.elapsed,day:s.day};cfg=region;changed=true;}
 };
}

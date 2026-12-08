import {clone,canonical} from 'pz/item-registry.mjs';
import {createImpactAudio} from 'pz/impact-audio.mjs';
// Namespaced browser state; no cloud, accounts, downloads, or network access.
export const stateKey='pz.hillview.single-html.v1';
export function createSaveStore(storage,devices,{validate}={}){
 const topology=Object.freeze(Object.keys(devices));
 return {capture(){return {schema:1,slots:Object.fromEntries(topology.map(k=>[k,clone(devices[k].serialize())]))};},
 apply(s){if(s?.schema!==1||!s.slots||Object.keys(s.slots).length!==topology.length||topology.some(k=>!Object.hasOwn(s.slots,k)))throw Error('Incompatible Hillview save');
  const previous=this.capture(),candidate=clone(s);validate?.(candidate,previous);
  const attempted=[];try{for(const k of topology){attempted.push(k);devices[k].restore(candidate.slots[k]);}}
  catch(e){const errors=[];for(const k of attempted.reverse())try{devices[k].restore(clone(previous.slots[k]));}catch(rollback){errors.push(k+': '+rollback.message);}try{if(canonical(this.capture())!==canonical(previous))errors.push('district snapshot mismatch');}catch(rollback){errors.push('district verification: '+rollback.message);}if(errors.length)throw Error(e.message+'; district rollback failed: '+errors.join('; '));throw e;}return true;
 },
 save(){const snapshot=this.capture();validate?.(snapshot,snapshot);const v=JSON.stringify(snapshot);storage.setItem(stateKey,v);return v.length;},
 load(){const v=storage.getItem(stateKey);if(!v)return false;return this.apply(JSON.parse(v));}};
}
export function createAmbience(){
 let ctx=null,main=null,noise=null,wind=null,engine=null,engineGain=null,enabled=false,last=-Infinity,noiseSample=null,impactAudio=null;
 const sourceGain=(initial=0)=>{const g=ctx.createGain();g.gain.value=initial;g.connect(main);return g;};
 function init(){
  const C=globalThis.AudioContext||globalThis.webkitAudioContext;if(!C)throw Error('Web Audio unavailable');
  ctx=new C();main=ctx.createGain();main.gain.value=0;main.connect(ctx.destination);
  const duration=3,sample=ctx.createBuffer(1,ctx.sampleRate*duration,ctx.sampleRate),a=sample.getChannelData(0);let seed=840134,p=0;
  for(let i=0;i<a.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;p=.73*p+(seed/4294967296-.5)*.27;a[i]=p;}
  noiseSample=sample;impactAudio=createImpactAudio({ctx,master:main,noise:sample});const b=ctx.createBufferSource();b.buffer=sample;b.loop=true;
  const filter=ctx.createBiquadFilter();filter.type='lowpass';filter.frequency.value=5700;wind=sourceGain();noise=sourceGain();b.connect(filter);filter.connect(noise);filter.connect(wind);b.start();
  engine=ctx.createOscillator();engine.type='triangle';engine.frequency.value=35;engineGain=sourceGain();engine.connect(engineGain);engine.start();
 }
 async function toggle(){if(!ctx)init();enabled=!enabled;if(!enabled)impactAudio?.clear();if(enabled)await ctx.resume();main.gain.setTargetAtTime(enabled?.36:0,ctx.currentTime,.06);return enabled;}
 function tone(freq,vol,duration,t='sine'){
  if(!ctx||!enabled)return;const src=ctx.createOscillator(),g=sourceGain(),now=ctx.currentTime;src.type=t;src.frequency.value=freq;
  g.gain.setValueAtTime(.0001,now);g.gain.exponentialRampToValueAtTime(vol,now+.012);g.gain.exponentialRampToValueAtTime(.0001,now+duration);src.connect(g);src.start();src.stop(now+duration+.015);src.onended=()=>{src.disconnect();g.disconnect();};
 }
 function burst(volume,duration,frequency,type='bandpass'){
  if(!ctx||!enabled||!noiseSample)return;
  const s=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=sourceGain(),now=ctx.currentTime;
  s.buffer=noiseSample;filter.type=type;filter.frequency.setValueAtTime(frequency,now);filter.Q.value=.75;
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(volume,now+.008);
  gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
  s.connect(filter);filter.connect(gain);s.start(now,.27);s.stop(now+duration+.012);
  s.onended=()=>{s.disconnect();filter.disconnect();gain.disconnect();};
 }
 return {toggle,effect:(event,profile,listener,yaw,inside)=>enabled&&impactAudio?.play(event,profile,listener,yaw,inside),clearEffects:()=>impactAudio?.clear(),effectStats:()=>impactAudio?.stats()??{voices:0,played:0,dropped:0,limit:12},update({rain=0,windStrength=.21,inside=false,speed=0,ignition=false,walk=false}={}){
  if(!ctx||!enabled)return;
  const t=ctx.currentTime;noise.gain.setTargetAtTime(rain*(inside?.055:.24),t,.22);wind.gain.setTargetAtTime((inside?.008:.12)*Math.min(1,Math.max(0,windStrength)),t,.31);
  engine.frequency.setTargetAtTime(32+speed*4.6,t,.15);engineGain.gain.setTargetAtTime(ignition?(inside?.086:.062):0,t,.18);
  if(walk&&t-last>.415){tone(inside?100:75,.185,.095,'triangle');last=t;}
 },meleeAir(){burst(.19,.18,780);},meleeContact(){burst(.29,.12,560,'lowpass');tone(106,.19,.13,'triangle');},
 meleeMetal(){burst(.24,.16,5100,'highpass');tone(820,.11,.21,'triangle');tone(1341,.07,.15);},
 infectedContact(){burst(.20,.13,320,'lowpass');tone(69,.14,.147,'triangle');},switchClick(){tone(960,.043,.032,'triangle');tone(282,.017,.036,'triangle');},door(){tone(72,.128,.105,'triangle');},crossing(){tone(515,.08,.115);},horn(){tone(348,.19,.31,'triangle');},dispose(){impactAudio?.clear();if(ctx)void ctx.close();}};
}

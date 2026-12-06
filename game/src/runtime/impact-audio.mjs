// Shares the original ambience AudioContext, master gain and procedural noise buffer.
import {FX_LIMITS,spatialMix} from 'pz/impact-effects.mjs';
export function createImpactAudio({ctx,master,noise}){
 const active=new Set();let played=0,dropped=0;
 function release(v,stop=false){if(!active.delete(v))return;if(stop)try{v.source.stop();}catch{}for(const n of v.nodes)try{n.disconnect();}catch{}}
 function play(event,profile,listener,yaw,inside){const mix=spatialMix(event.position,listener,yaw,inside);if(mix.gain<.008||!profile.volume)return false;if(active.size>=FX_LIMITS.voices){dropped++;return false;}
  const source=ctx.createBufferSource(),band=ctx.createBiquadFilter(),low=ctx.createBiquadFilter(),gain=ctx.createGain(),pan=ctx.createStereoPanner?.(),now=ctx.currentTime;
  source.buffer=noise;source.playbackRate.value=.9+.07*event.variant;band.type=event.material==='concrete'||event.material==='organic'?'lowpass':'bandpass';band.frequency.value=Math.min(ctx.sampleRate*.42,profile.freq*(.9+event.variant*.07));band.Q.value=.85;low.type='lowpass';low.frequency.value=mix.lowpass;
  gain.gain.setValueAtTime(.0001,now);gain.gain.linearRampToValueAtTime(Math.min(.24,profile.volume*mix.gain*event.intensity),now+.008);gain.gain.exponentialRampToValueAtTime(.0001,now+profile.seconds);
  source.connect(band);band.connect(low);low.connect(gain);if(pan){pan.pan.value=mix.pan;gain.connect(pan);pan.connect(master);}else gain.connect(master);
  const voice={source,nodes:[source,band,low,gain,...(pan?[pan]:[])]};active.add(voice);source.onended=()=>release(voice);try{source.start(now,.19+event.variant*.23);source.stop(now+profile.seconds+.015);}catch(e){release(voice,true);throw e;}played++;return true;
 }
 return {play,clear(){for(const v of [...active])release(v,true);},stats:()=>({voices:active.size,played,dropped,limit:FX_LIMITS.voices})};
}

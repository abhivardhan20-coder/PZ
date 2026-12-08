/* Adapted from Gökay Aydoğan, glsl-studies/common/wind.glsl
 * Upstream 119144724910b6c8f0f565609c05d7647d769a4a.
 * CPU port of windSpringHarmonic and the bend component of windResponse.
 * MIT License
 * 
 * Copyright (c) 2026 Gökay Aydoğan
 * 
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * 
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * 
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */
// Evaluate the shared response once per grass update; no per-blade harmonic
// expansion, extra texture, draw call or scene clock. Preserve signed recoil.
const TAU=2*Math.PI;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
function harmonic(phase,n){
 const ratio=n/3.35,real=1-ratio*ratio,loss=2*.24*ratio;
 return (real*Math.cos(n*phase)+loss*Math.sin(n*phase))/(real*real+loss*loss);
}
export function sampleWindBend(seconds,period,intensity){
 if(!Number.isFinite(seconds)||!Number.isFinite(period)||period<=0||!Number.isFinite(intensity)||intensity<=0)return 0;
 const phase=TAU*((seconds%period+period)%period)/period;
 return clamp(intensity,0,1)*(35-56*harmonic(phase,1)+28*harmonic(phase,2)-8*harmonic(phase,3)+harmonic(phase,4))/128;
}
// The existing grass shader expects a dimensionless gust multiplier. Preserve
// its existing bend limiter, local spatial phase, trail interactions and LODs.
export function sampleGrassGust(seconds,windStrength,quality='medium'){
 if(quality==='low')return 0;
 return clamp(sampleWindBend(seconds,5,windStrength)*.65,-.35,.65);
}

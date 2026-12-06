/* HZ100-A04: right-hand traffic, metre-space layout; no renderer or physics. */
(function(root){'use strict';const C=(v,a=0,b=1)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t,smooth=(a,b,v)=>{let t=C((v-a)/(b-a));return t*t*(3-2*t)};const R=6,W=3.25,T=R+W,near=9.5,far=12.5,stop=15.15;
function local(x,n){return [x-50,n-50]};function distance(x,n){let [u,v]=local(x,n),a=Math.abs(u),b=Math.abs(v),d=Math.min(a,b);return Math.max(a,b)>=T?d-W: (d<=W?Math.min(d-W,R-Math.hypot(T-a,T-b)):R-Math.hypot(T-a,T-b));}
// Road approach and its normal direction. Ties are only in the central blend.
function arm(x,n){let [u,v]=local(x,n);return Math.abs(v)>=Math.abs(u)?{a:Math.abs(v),d:u,axis:'NS',name:v>=0?'N':'S'}:{a:Math.abs(u),d:v,axis:'EW',name:u>=0?'E':'W'};}
function rampWeight(a){return (1-smooth(0,1.75,Math.max(near-a,0,a-far)));}
function civil(x,n){let {a,d,axis}=arm(x,n),D=distance(x,n),roadBlend=smooth(5.65,9.25,a),u=x-50,v=n-50,blend=smooth(-1,1,Math.abs(v)-Math.abs(u)),cross=mix(.03*v,.005*u,blend),crown=mix(Math.min(Math.abs(v),W),Math.min(Math.abs(u),W),blend);const gradeOffset=(-cross-.02*crown)*roadBlend;const ramp=rampWeight(a);let raise=mix(.15*smooth(0,.15,D),.15*C(D/2.4),ramp);let offset=(gradeOffset+raise)*(1-smooth(2.4,3.7,D));return {d:D+W,along:a,offset,ramp};}
function zone(x,n){let D=distance(x,n);return D<0?1:D<.15?6:D<2.4?2:null;}
function paint(x,n){let {a,d}=arm(x,n),ad=Math.abs(d);if(a>=near&&a<=far&&ad<=2.75){let k=d+2.75;return k>=0&&k<=5.5&&k%1<=.5?1:0;}let {name}=arm(x,n);const inbound=(name==='N'||name==='W')?d<0:d>0; // corrected EW signs below
const lane=(name==='S'||name==='E')?d>0:d<0;
return Math.abs(a-stop)<=.15&&ad>=.08&&ad<=3.17&&lane?1:0;}
function tactile(x,n){let {a}=arm(x,n),D=distance(x,n);return a>=near&&a<=far&&D>=.20&&D<=.80;}
function rotate(p,k){let [x,n]=p;for(let i=0;i<k;i++)[x,n]=[n,-x];return [50+x,50+n];}
const approaches=['S','W','N','E']; // clockwise rotation of S points sends S to W
function route(type,k){let pts=[];const push=(p)=>pts.push(rotate(p,k));if(type==='straight'){for(let i=0;i<=240;i++)push([1.625,-24+i*.2]);return pts;}let right=type==='right',cx=right?9.25:-9.25,cy=-9.25,rad=right?7.625:10.875;
for(let i=0;i<=74;i++)push([1.625,-24+(24-9.25)*i/74]);for(let i=1;i<=100;i++){let t=i/100*Math.PI/2;push([cx+(right?-1:1)*rad*Math.cos(t),cy+rad*Math.sin(t)]);}for(let i=1;i<=74;i++)push([cx+(right?1:-1)*(24-9.25)*i/74,cy+rad]);return pts;}
function walk(k,reverse=false){let p=[];for(let i=0;i<=100;i++)p.push(rotate([-5.5+11*i/100,-11],k));return reverse?p.reverse():p;}
// Timed protected two-phase system: pedestrian crossing is named by the ROAD crossed.
const phases=[['NS_GREEN',24,'green','red',false,false],['NS_AMBER',3,'amber','red',false,false],['ALL_RED_1',2,'red','red',false,false],['EW_GREEN',24,'red','green',false,false],['EW_AMBER',3,'red','amber',false,false],['ALL_RED_2',2,'red','red',false,false],['PEDESTRIAN',12,'red','red',true,true],['PED_CLEAR',3,'red','red',false,false]];const cycle=73;
function signal(t,power=true){if(!power)return {phase:'OFF',ns:'off',ew:'off',pedNS:false,pedEW:false,remaining:0};let q=((t%cycle)+cycle)%cycle;for(const [phase,len,ns,ew,pedNS,pedEW] of phases){if(q<len)return {phase,ns,ew,pedNS,pedEW,remaining:len-q};q-=len;}throw Error('bad phase');}
// friction coefficients are authored game tuning, NOT measurements.
function friction(wet){return mix(.82,.52,C(Number(wet)||0));}
function sockets(sample){let o={};for(let k=0;k<4;k++){let name=approaches[k],s=rotate([7.65,-7.65],k),w=walk(k);o['SOCKET_SIGNAL_'+name]={position:[s[0],sample(...s),-s[1]],yaw:k*Math.PI/2,axis:k%2?'EW':'NS'};for(let [j,p] of [w[0],w.at(-1)].entries())o[`SOCKET_PED_${name}_${j}`]={position:[p[0],sample(...p),-p[1]],road:name};let seam=rotate([0,-6],k);o['SOCKET_ARM_'+name]={position:[seam[0],sample(...seam),-seam[1]],width:6.5};}return o;}
root.HZ100A04={R,W,T,near,far,stop,distance,arm,civil,zone,paint,tactile,rotate,route,walk,signal,friction,sockets,cycle,phases,approaches,C,mix,smooth,rampWeight};})(globalThis);

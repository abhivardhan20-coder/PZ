/* A07 layout: all coordinates x,n in metres, sampled against A01.4. */
(function(g){
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v)),mix=(a,b,t)=>a+(b-a)*t;
const routes=[
{id:'NW_APARTMENT',r:[35,69.1,44.2,70.9],axis:'x',from:44.2,to:35,y0:2.4638,y1:2.405},
{id:'SW_HOUSE',r:[32,17.1,44.2,18.9],axis:'x',from:44.2,to:32,y0:.9038,y1:.810},
{id:'NE_LOWER',r:[79.1,55.8,80.9,59.4],axis:'n',from:55.8,to:57.6,y0:2.0138,y1:2.11},
{id:'NE_RAMP',r:[72.4,57.6,79.1,59.4],axis:'x',from:79.1,to:72.4,y0:2.11,y1:2.62},
{id:'NE_LANDING',r:[70.6,57.6,72.4,59.4],axis:'n',from:57.6,to:59.4,y0:2.62,y1:2.62},
{id:'NE_UPPER',r:[70.6,59.4,72.4,64],axis:'n',from:59.4,to:64,y0:2.62,y1:2.62},
{id:'NE_STAIR_APPROACH',r:[85.1,55.8,86.9,60],axis:'n',from:55.8,to:60,y0:2.0438,y1:2.17},
{id:'NE_STAIR_CORE',r:[85.1,60,86.9,60.9],axis:'n',from:60,to:60.9,y0:2.17,y1:2.62},
{id:'NE_STAIR_TOP',r:[85.1,60.9,86.9,64],axis:'n',from:60.9,to:64,y0:2.62,y1:2.62}
];
function y(p,x,n){let v=p.axis==='x'?x:n;let h=mix(p.y0,p.y1,clamp((v-p.from)/(p.to-p.from),0,1)); // taper small edge crossfall only at external sidewalk join
 if(p.id==='NE_LOWER'||p.id==='NE_STAIR_APPROACH')h+=(x-(p.r[0]+p.r[2])/2)*.005*(1-clamp((n-55.8)/.8,0,1));
 if(p.id==='NW_APARTMENT'||p.id==='SW_HOUSE')h+=(n-(p.r[1]+p.r[3])/2)*.03*clamp((x-43.4)/.8,0,1);
 return h;}
function dist(p,x,n){return Math.hypot(Math.max(p.r[0]-x,0,x-p.r[2]),Math.max(p.r[1]-n,0,n-p.r[3]));}
function modify(base,x,n){ // preserve all street and building pad interiors; exact values at external join come from prior sampler
 if(g.HZ100A04.distance(x,n)<=2.55+1e-8)return base;
 if((x>=9&&x<=35&&n>=66&&n<=87)||(x>=60&&x<=88&&n>=64&&n<=86)||(x>=10&&x<=32&&n>=15&&n<=32))return base;
 let nearest=null,d=Infinity;for(let p of routes){let v=dist(p,x,n);if(v<d){d=v;nearest=p;}}if(d>=.35)return base;let h=y(nearest,x,n);return mix(h,base,clamp(d/.35,0,1));}
function zone(x,n){return routes.some(p=>dist(p,x,n)<1e-8)?2:null;}
const xs=[],ns=[];for(let p of routes){for(let j of [0,2])xs.push(p.r[j],p.r[j]-.35,p.r[j]+.35);for(let j of [1,3])ns.push(p.r[j],p.r[j]-.35,p.r[j]+.35);}xs.push(43.4,79.1,72.4);ns.push(56.6,57.6,60.3,60.6);
const paths=[{id:'NW_APARTMENT',points:[[44.2,70],[35,70]]},{id:'SW_HOUSE',points:[[44.2,18],[32,18]]},{id:'NE_PUBLIC',points:[[80,55.8],[80,58.5],[71.5,58.5],[71.5,64]]},{id:'NE_STAIRS',points:[[86,55.8],[86,64]],stairs:true}];
g.HZ100A07Layout={routes,y,modify,zone,xs,ns,paths};})(globalThis);

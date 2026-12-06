/* Proposed A08 plan: no 90-degree parking in a seven-metre rear strip. x,n in metres. */
(function(g){const rects=[{id:'NW_COURT',r:[6,89,34,96]},{id:'NW_LINK',r:[34,89,44.2,94]},{id:'SW_DRIVE',r:[32,20,44.2,24]}];
const bays=[{id:'NW_P1',x:13.5,n:94.1,length:7,width:2.5,yaw:-Math.PI/2},{id:'NW_P2',x:27.5,n:94.1,length:7,width:2.5,yaw:-Math.PI/2},{id:'SW_PRIVATE',x:34.72,n:22,length:5,width:2.5,yaw:-Math.PI/2}];
const inside=(x,n,r)=>x>=r[0]&&x<=r[2]&&n>=r[1]&&n<=r[3],dist=(x,n,r)=>Math.hypot(Math.max(r[0]-x,0,x-r[2]),Math.max(r[1]-n,0,n-r[3])),clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
function modify(h,x,n){if(g.HZ100A04.distance(x,n)<=2.55+1e-9)return h;let best=null,d=Infinity;for(let r of rects){let t=dist(x,n,r.r);if(t<d){d=t;best=r;}}if(d>=1)return h;let y;if(best.id==='SW_DRIVE'){if(x<=32)return h;let t=clamp((x-32)/12.2);y=.810+(.1+.03*(n-22)+.1138)*t;}else {if(x>=34){let t=clamp((x-34)/10.2);y=(2.975+.02*(n-91.5))*(1-t)+(3.1088+.03*(n-91.5))*t;}else y=2.975+.005*(x-34)+.02*(n-91.5);} // exact old sidewalk outer datum is preserved at x=44.2
 if((x>=9&&x<=35&&n>=66&&n<=87)||(x>=10&&x<=32&&n>=15&&n<=32))return h;let w=1-clamp(d);return h+(y-h)*w;}
function zone(x,n){return rects.some(o=>inside(x,n,o.r))?1:null;}
function paint(x,n){for(let b of bays){let dx=Math.abs(x-b.x),dn=Math.abs(n-b.n);if(dx<=b.length/2&&dn<=b.width/2&&(dx>=b.length/2-.10||dn>=b.width/2-.10))return 1;}return 0;}
const xs=[6,34,44.2,32,5,35,31,43.2,45.2],ns=[89,96,94,20,24,88,97,95,19,25];g.HZ100A08Layout={rects,bays,zone,modify,paint,xs,ns,inside};})(globalThis);

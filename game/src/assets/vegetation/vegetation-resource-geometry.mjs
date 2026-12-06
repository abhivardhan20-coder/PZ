// Original procedural resource props; all positions in metres; one indexed PBR surface per item.
// Vertex colours encode bark ridges, end-grain rings, nodes and individual dry fibres.
export function buildVegetationResource(T,key,lod){
 const levels={near:0,medium:1,far:2},l=levels[lod];if(l===undefined)throw Error('Invalid LOD');
 const p=[],c=[],ix=[];const col=(hex,shade=1)=>new T.Color(hex).multiplyScalar(shade).toArray();
 const v=(x,y,z,colour)=>{const i=p.length/3;p.push(x,y,z);c.push(...colour);return i;};
 const tri=(a,b,d)=>ix.push(a,b,d);const quad=(a,b,d,e)=>{tri(a,b,d);tri(a,d,e);};
 // Swept irregular organic cylinder along Z; radial caps have distinct vertices for hard end normals.
 function wood(points,radii,n,colour,seed,rings){
  const starts=[];for(let j=0;j<points.length;j++){const [x,y,z]=points[j],r=radii[j];starts.push(p.length/3);for(let k=0;k<n;k++){const a=2*Math.PI*k/n,noise=1+.09*Math.sin(a*5+seed)+.055*Math.sin(a*9+j*.6+seed)+.028*Math.cos(a*15+j*.23+seed);const s=.89+.25*Math.sin(a*5+seed)+.18*Math.cos(a*9+j*.35+seed)+.12*Math.cos(a*15+j*.28);v(x+Math.cos(a)*r*noise,y+Math.sin(a)*r*noise,z,col(colour,Math.max(.38,s)));}}
  for(let j=1;j<starts.length;j++)for(let k=0;k<n;k++){let a=starts[j-1]+k,b=starts[j-1]+(k+1)%n,d=starts[j]+(k+1)%n,e=starts[j]+k;quad(a,b,d,e);}
  for(const end of [0,points.length-1]){const [x,y,z]=points[end],r=radii[end],sign=end===0?-1:1,center=v(x,y,z,col(0xb88955)),rs=[];for(let j=1;j<=rings;j++){const f=j/rings;rs.push(p.length/3);for(let k=0;k<n;k++){const a=2*Math.PI*k/n,noise=1+.09*Math.sin(a*5+seed)+.055*Math.sin(a*9+end*.6+seed)+.028*Math.cos(a*15+end*.23+seed);v(x+Math.cos(a)*r*f*noise,y+Math.sin(a)*r*f*noise,z,col(j===rings?colour:j%2?0xd0a46b:0x9e7144,1+.06*Math.sin(a*3+seed)));}}
  const face=(a,b,d)=>sign>0?tri(a,b,d):tri(a,d,b);for(let k=0;k<n;k++)face(center,rs[0]+k,rs[0]+(k+1)%n);for(let j=1;j<rs.length;j++)for(let k=0;k<n;k++){const a=rs[j-1]+k,b=rs[j]+k,d=rs[j]+(k+1)%n,e=rs[j-1]+(k+1)%n;face(a,b,d);face(a,d,e);}}
 }
 if(key==='veg-log'){
  const n=[40,14,8][l],steps=[17,6,3][l],rings=[9,5,2][l];wood(Array.from({length:steps},(_,j)=>{const t=j/(steps-1);return [.006*Math.sin(t*4),.005*Math.cos(t*5),-.22+.44*t];}),Array.from({length:steps},(_,j)=>.07*(1-.09*j/(steps-1)+.04*Math.sin(j*.7))),n,0x80694d,7,rings);
 }else if(key==='veg-branch'){
  const n=[20,10,6][l],steps=[12,5,3][l];wood(Array.from({length:steps},(_,j)=>{const t=j/(steps-1);return [.029*Math.sin(t*4.2),.009*Math.sin(t*6),-.19+.38*t];}),Array.from({length:steps},(_,j)=>.022-.011*j/(steps-1)),n,0x7d6245,4,[5,2,1][l]);
  wood(Array.from({length:[6,3,2][l]},(_,j)=>{const t=j/([6,3,2][l]-1);return [.022+.075*t,.005+.013*t,-.025+.10*t];}),Array.from({length:[6,3,2][l]},(_,j)=>.011-.003*j/([6,3,2][l]-1)),[12,6,4][l],0x6e563e,2,[3,1,1][l]);
 }else if(key==='veg-bamboo'){
  const n=[32,12,8][l],zs=l===0?[-.24,-.238,-.229,-.13,-.121,-.117,-.113,-.105,.035,.043,.047,.051,.059,.19,.199,.203,.207,.215,.238,.24]:l===1?[-.24,-.12,-.114,-.108,.045,.051,.20,.206,.24]:[-.24,-.116,.048,.204,.24];
  const starts=[];for(const z of zs){const node=Math.max(0,1-Math.min(...[-.116,.048,.204].map(t=>Math.abs(z-t)))/.009);starts.push(p.length/3);for(let k=0;k<n;k++){const a=2*Math.PI*k/n,r=.031*(1+.12*node);v(Math.cos(a)*r,Math.sin(a)*r,z,col(node>.5?0xa2a15c:0x647d3b,.84+.16*Math.sin(a*3+z*3)));}}
  for(let j=1;j<starts.length;j++)for(let k=0;k<n;k++)quad(starts[j-1]+k,starts[j-1]+(k+1)%n,starts[j]+(k+1)%n,starts[j]+k);
  // Open hollow ends with annular cut faces and an interior wall.
  const inn=[];for(const z of [-.24,.24]){const base=p.length/3;inn.push(base);for(let k=0;k<n;k++){const a=2*Math.PI*k/n;v(.023*Math.cos(a),.023*Math.sin(a),z,col(0x4c5630,.8));}}
  for(let k=0;k<n;k++)quad(inn[0]+(k+1)%n,inn[0]+k,inn[1]+k,inn[1]+(k+1)%n);
  for(const end of [0,1]){const z=end?.24:-.24,base=p.length/3;for(const r of [.031,.023])for(let k=0;k<n;k++){const a=2*Math.PI*k/n;v(r*Math.cos(a),r*Math.sin(a),z,col(r===.031?0xc6bc77:0xa49d60));}for(let k=0;k<n;k++){const a=base+k,b=base+(k+1)%n,d=base+n+(k+1)%n,e=base+n+k;if(end)quad(a,b,d,e);else quad(b,a,e,d);}}
 }else if(key==='veg-fibre'){
  const stems=[24,14,8][l],steps=[9,5,3][l],n=[6,5,4][l];
  for(let j=0;j<stems;j++){const a=j*2.399963,rad=.026*Math.sqrt((j+.5)/stems),x=rad*Math.cos(a),y=rad*Math.sin(a);wood(Array.from({length:steps},(_,k)=>{const t=k/(steps-1),f=.68+1.15*Math.abs(t-.5);return [x*f+.008*Math.sin(t*6+j),y*f+.003*Math.cos(t*8+j),(.13+.027*Math.sin(j*2.1))*(t-.5)];}),Array.from({length:steps},(_,k)=>[.0022,.0028,.0035][l]*(1-.45*k/(steps-1))),n,[0xa99452,0xb7a36a,0x827f46,0xc5af77][j%4],j,1);}
 }else throw Error('Unknown resource geometry');
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setAttribute('color',new T.Float32BufferAttribute(c,3));g.setIndex(ix);g.computeVertexNormals();g.computeBoundingBox();return g;
}

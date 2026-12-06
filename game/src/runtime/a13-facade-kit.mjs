/* HZ100-A13 | reusable facade/roof dimensions extracted from accepted assembly schedules.
 * Parts describe the existing render geometry; consumers supply materials and geometry services. */
export const kitSpec=Object.freeze({id:'HZ100-A13',nominalBay:4,nominalWallDepth:.25,materials:Object.freeze(['metal','trim','upperglass','glass','recess','stone','slate']),axis:'u along the edge; v positive inward'});
export function eaveStations({start,end,spacing}){
 if(![start,end,spacing].every(Number.isFinite)||spacing<=0||end<start)throw Error('Invalid eave run');
 const a=[];for(let u=start;u<end;u+=spacing)a.push(u);return a;
}
export function framingPieces({u,width,y,sill,top,level,isDoor}){
 if(!(width>.11&&top-sill>.06))throw Error('Invalid facade reveal');
 const a=u-width/2,b=u+width/2,p=[];
 const emit=(material,start,end,base,height,depth,v,collider=false)=>p.push({material,start,end,u:(start+end)/2,width:end-start,base,height,depth,v,collider});
 for(const q of [a+.025,b-.025]){
  emit('metal',q-.028,q+.028,y+sill,top-sill,.105,.11,isDoor);
  if(level)emit('trim',q-.047,q+.047,y+sill-.10,top-sill+.20,.085,-.025);
 }
 for(const q of [sill,top-.055])emit('metal',a,b,y+q,.055,.105,.11);
 return p;
}
export function drainPieces({x,z}){
 const a=[{material:'metal',x,y:6.75,z,width:.085,height:13.075,depth:.085}];
 for(let y=1;y<13;y+=1.6)a.push({material:'trim',x,y,z,width:.123,height:.053,depth:.12});
 return a;
}

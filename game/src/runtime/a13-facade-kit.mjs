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

// Versioned facade grammar. Opening location and wall collision remain owned by the shell.
export function emitGlazedOpening({u,width:w,y,sill,top:zTop,level:L,kind,edgeLength,balconySpec},emit){
 if(![u,w,y,sill,zTop,edgeLength].every(Number.isFinite)||!Number.isInteger(L)||L<0||L>100||w<=.112||zTop-sill<=.12||edgeLength<=0||edgeLength>1000||u-w/2<0||u+w/2>edgeLength||!['window','balcony'].includes(kind)||typeof emit!=='function')throw Error('Invalid glazed opening');
 const a=u-w/2,b=u+w/2;
     emit(L?'roomglass':'glass',a+.056,b-.056,y+sill+.06,zTop-sill-.12,.018,.12,true);
     emit('metal',u-.029,u+.029,y+sill+.055,zTop-sill-.11,.064,.095);
     emit('trim',a-.10,b+.10,y+sill-.047,.05,.32,.03);
     if(L){
      // The upper glazing looks into actual furnished floor plates; no opaque backing plate.
      if(kind==='balcony'){
       const d=balconySpec?.depth??1.25,start=balconySpec?.start??Math.max(.10,a-.23),end=balconySpec?.end??Math.min(edgeLength-.10,b+.23);if(!(d>0&&start>=0&&end<=edgeLength&&start<=a&&end>=b))throw Error('Invalid balcony deck');
       emit('trim',start,end,y-.13,.19,d,-d*.5);emit('metal',start,end,y+1.04,.048,.055,-d+.07);
       for(let u1=start+.08;u1<end-.03;u1+=.145)emit('metal',u1-.013,u1+.013,y+.07,.98,.027,-d+.07);
       for(const h of [start+.07,end-.07])for(let v=-d+.08;v<-.02;v+=.16)emit('metal',h-.013,h+.013,y+.07,.98,.027,v);
      }
     }
}

// Hinge and shutter geometry only: operable IDs, pivots, motion and state stay with caller.
function validateOperableDimensions(d,emit){if(!d||![d.width,d.height].every(Number.isFinite)||d.width<=.16||d.height<=.24||d.width>20||d.height>20||typeof emit!=='function')throw Error('Invalid facade operable dimensions');}
export function emitGlazedDoor(d,emit){validateOperableDimensions(d,emit);
  for(const ax of [.031,d.width-.031])emit('metal',.062,d.height,.061,ax,d.height*.5,0);
  for(const py of [.083,d.height-.053])emit('metal',d.width-.12,.100,.069,d.width*.5,py,0);
  emit('glass',d.width-.13,d.height-.24,.025,d.width*.5,d.height*.515,0);
  const hx=d.width-.16;for(const kz of [-.062,.062])emit('handle',.042,.29,.043,hx,1.02,kz);
}
export function emitShutterMount(d,emit){validateOperableDimensions(d,emit);
  emit('metal',d.width+.13,.13,.19,d.width*.5,d.height+.053,0);
  for(const u of [-.043,d.width+.043])emit('metal',.042,d.height,.066,u,d.height*.5,.01);
}

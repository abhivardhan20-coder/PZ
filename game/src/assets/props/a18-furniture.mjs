/* HZ100-A18: residential cabinet, dining table and joinery recipes in metres.
 * B001/B007 keep their original fittings; these recipes reuse A09's accepted proportions. */
export const catalog=Object.freeze({cabinet:{finish:'oak/veneer',drawerTravel:.19},table:{finish:'oak',clearKnee:.69},seating:{cover:'woven linen',source:'A09 corrected'},bath:{source:'B007 V16; no second shell'}});
export function cabinetParts(x,z,w,d,h,sign=1){
 const a=[['veneer',x,h/2+.045,z,w,h,d,false,.012]],n=Math.max(1,Math.round(w/.48));
 for(let i=0;i<n;i++){let cx=x-w/2+(i+.5)*w/n;a.push(['oak',cx,h/2+.045,z+sign*(d/2+.018),w/n-.014,h-.075,.032,false,.006],['brass',cx,h*.76,z+sign*(d/2+.043),.10,.014,.023]);}
 a.push(['frame',x,.045,z,w-.05,.09,d-.055]);return a;
}
export function tableParts(x,z,w,d,h){return [['oak',x,h,z,w,.06,d,false,.025],['veneer',x,h-.075,z,w-.10,.08,d-.12,false,.006]];}
export function bedroomDrawer(model){const a=model.boxes.filter(b=>b.furnitureId==='L1_bedside'),front=a.find(x=>x.mat==='oak'),pull=a.find(x=>x.mat==='brass'&&x.h<.020);return front&&pull?{front,pull,axis:'-x',travel:catalog.cabinet.drawerTravel}:null;}

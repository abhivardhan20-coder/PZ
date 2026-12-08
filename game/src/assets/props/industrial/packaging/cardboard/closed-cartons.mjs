// Original closed-carton family. Keep the existing A10-70 open-box factory for open flaps.
export const definitions=Object.freeze([
 ['PZ-PROP-IND-BOX-001',.43,.21,.27],['PZ-PROP-IND-BOX-002',.29,.17,.19],
 ['PZ-PROP-IND-BOX-003',.29,.29,.29],['PZ-PROP-IND-BOX-004',.29,.29,.40],
 ['PZ-PROP-IND-BOX-005',.37,.36,.31]
].map(([id,w,h,d])=>Object.freeze({id,version:1,category:'industrial/packaging/cardboard',dimensions:[w,h,d],tags:['logistics','storage','packaging','cardboard'],sourceUid:'8986ba512f704ac5b253286a0d1ad8bb',state:'static-visual',mount:'floor-or-shelf',forward:'+Z',lods:3})));
export function build(k,tier,id){
 const {T,box,mat}=k,p=new T.Group(),row=definitions.find(r=>r.id===id);if(!row)throw Error('Unknown carton '+id);
 const [w,h,d]=row.dimensions,paper=mat(0xa78355,.96),tape=mat(0xc3a575,.75),label=mat(0xe6e0cd,.92),ink=mat(0x51463a,.9);
 box(p,paper,w,h,d,0,h/2,0);
 if(tier<2){box(p,tape,Math.min(.045,w*.15),.002,d,0,h+.001,0);box(p,tape,Math.min(.045,w*.15),.035,.001,0,h-.0175,d/2+.0005);}
 if(tier===0){box(p,label,w*.32,h*.20,.001,-w*.20,h*.65,d/2+.001);for(let i=0;i<3;i++)box(p,ink,w*.22,.002,.001,-w*.20,h*.65+(i-1)*.008,d/2+.002);}
 return p;
}

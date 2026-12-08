// Existing native extinguisher recipe moved into its reusable category. This
// is not source 33 retopology. Existing IDs share this visual recipe.
export const definition=Object.freeze({id:'PZ-PROP-SAF-EXTINGUISHER-001',version:1,category:'safety/fire-protection',tags:['fire-safety','emergency-equipment','mountable'],sourceUid:'7f7489290b3e4d1eb30d43b025fa8b83',legacyIds:['A10-74-fire-extinguisher','A10-50-extinguisher'],state:'static-visual',mount:'floor-or-bracket',forward:'+Z',lods:3});
export function build(k,tier){
 const {T,box,cylinder,lathe,mesh,red,silver,dark,white}=k,p=new T.Group(),seg=[24,12,8][tier];
 lathe(p,red,[[0,0],[.16,0],[.18,.035],[.18,.63],[.14,.71],[.07,.75],[0,.75]],seg);cylinder(p,silver,.07,.08,.79,seg);
 box(p,dark,.18,.04,.05,.03,.85,0);box(p,white,.19,.22,.012,0,.36,.179);
 if(tier<2){const hose=mesh(p,new T.TorusGeometry(.19,.017,6,seg,.9*Math.PI),dark,.06,.59,0);hose.rotation.z=-.4;box(p,dark,.025,.15,.025,.20,.42,0);}
 return p;
}

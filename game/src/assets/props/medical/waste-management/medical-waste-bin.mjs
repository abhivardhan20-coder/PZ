// Original procedural candidate; source 27 is a reference only. All buffers and
// materials are owned by the caller's existing shared library, not this module.
export const definition=Object.freeze({id:'PZ-PROP-MED-WASTE-001',version:1,category:'medical/waste-management',dimensions:[.27,.36,.22],tags:['medical','clinical','waste-management'],sourceUid:'a43d106afda14420ad6c5aaac118c677',state:'static-visual',mount:'floor',forward:'+Z',lods:3});
export function build(k,tier){
 const {T,box,soft,mat}=k,p=new T.Group(),body=mat(0xe1b340,.78),lid=mat(0x343b37,.67),label=mat(0xece6cf,.87),ink=mat(0x292c28,.85);
 soft(p,body,.268,.305,.218,0,.158,0,tier);
 box(p,lid,.27,.038,.22,0,.333,0);
 box(p,lid,.21,.012,.15,0,.351,0);
 if(tier<2){box(p,label,.115,.08,.001,0,.22,.1095);box(p,ink,.081,.015,.001,0,.236,.1105);box(p,ink,.050,.009,.001,0,.214,.1105);box(p,ink,.061,.008,.001,0,.201,.1105);}
 return p;
}

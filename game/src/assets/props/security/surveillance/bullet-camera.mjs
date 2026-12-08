// Original static bullet-camera candidate, not an extracted or powered CCTV feed.
export const definition=Object.freeze({id:'PZ-PROP-SEC-CCTV-001',version:1,category:'security/surveillance',dimensions:[.11,.15,.24],tags:['security','surveillance','mountable'],sourceUid:'d7ff3d89fcda42f189064a7b2eadabd1',state:'static-unpowered',mount:'wall',forward:'+Z',lods:3});
export function build(k,tier){
 const {T,box,mesh,mat}=k,p=new T.Group(),coat=mat(0xd6d9d4,.55,.15),metal=mat(0x828987,.48,.55),rubber=mat(0x252c2b,.8),optic=mat(0x172225,.27,.25),seg=[16,10,6][tier];
 box(p,metal,.10,.12,.012,0,.06,-.11);box(p,metal,.033,.032,.092,0,.052,-.061);
 box(p,metal,.037,.064,.037,0,.082,-.017);
 const axial=(m,r,h,y,z)=>{const o=mesh(p,new T.CylinderGeometry(r,r,h,seg),m,0,y,z);o.rotation.x=Math.PI/2;return o;};
 axial(coat,.049,.146,.104,.024);axial(rubber,.042,.012,.104,.102);axial(optic,.025,.004,.104,.11);
 if(tier<2)box(p,coat,.107,.014,.17,0,.151,.035);
 return p;
}

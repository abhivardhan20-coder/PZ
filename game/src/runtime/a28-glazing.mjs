/* HZ100-A28: stylized, local game-state visual damage, not a real material failure simulation. */
export function createGlazingKit({THREE:T,mixed}){
 const family=new Map(),owned=[],pool=[];
 const shardGeo=new T.TetrahedronGeometry(.036,0),shardMat=new T.MeshStandardMaterial({color:0xa9c5c8,roughness:.25,metalness:.10,transparent:true,opacity:.40,depthWrite:false});
 owned.push(shardGeo,shardMat);const scratch=new T.Vector3();let elapsed=0;
 for(let i=0;i<18;i++){const mesh=new T.Mesh(shardGeo,shardMat);mesh.visible=false;mesh.name='DMG_A28_DEBRIS_'+i;mixed.group.add(mesh);pool.push({mesh,age:Infinity,velocity:new T.Vector3()});}
 for(const [key,o] of mixed.doorMeshes){
  const pane=o.hinge.children.find(a=>a.material?.name==='MAT_A10_glass');if(!pane)continue;
  const d=o.d,cx=d.width*.55,cy=d.height*.56,coords=[];
  for(let axis of [-1,1])for(let i=0;i<9;i++){
   const t=i*Math.PI*2/9+.11+axis*.16,xx=Math.cos(t),yy=Math.sin(t),w=Math.min((d.width*.45)/Math.max(.12,Math.abs(xx)),d.height*.35/Math.max(.14,Math.abs(yy)))*(.7+(i%3)*.13);
   const z=axis*.015,m=w*.38;
   coords.push(cx,cy,z,cx+xx*m-.008,cy+yy*m,z,cx+xx*m-.008,cy+yy*m,z,cx+xx*w,cy+yy*w,z);
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
  const m=new T.LineBasicMaterial({color:0xe9f4ef,transparent:true,opacity:.72});owned.push(g,m);
  const crack=new T.LineSegments(g,m);crack.name='DMG_A28_CRACK_'+key;crack.visible=false;o.hinge.add(crack);
  family.set(key,{pane,crack,phase:'intact',door:o});
 }
 function through(obj){return obj.phase!=='broken';}
 function applyDamage(e={}){
  const key=e.id,x=family.get(key);
  if(!x)return {status:'NOT_APPLICABLE'};
  if(x.phase==='broken')return {status:x.phase,paneCollision:through(x)};
  x.phase=x.phase==='intact'?'cracked':'broken';x.crack.visible=x.phase==='cracked';x.pane.visible=through(x);
  if(!through(x)){
   mixed.group.updateWorldMatrix(true,true);const p=mixed.group.worldToLocal(x.pane.getWorldPosition(scratch));
   let i=0;for(const q of pool.filter(q=>!q.mesh.visible).slice(0,8)){
    q.age=0;q.mesh.position.copy(p);q.mesh.visible=true;q.velocity.set(Math.sin(i*2.4)*.69,.38+(i%4)*.09,Math.cos(i*2.4)*.63);i++;
   }
  }
  return {status:x.phase,paneCollision:through(x)};
 }
 function update(dt){let moving=false;elapsed+=dt;for(const q of pool)if(q.mesh.visible&&q.age<2.2){
  moving=true;q.age+=dt;q.velocity.y-=9.81*dt;q.mesh.position.addScaledVector(q.velocity,dt);q.mesh.rotation.x+=dt*3.4;
  if(q.mesh.position.y<.045){q.mesh.position.y=.045;q.velocity.multiplyScalar(.27);}if(q.age>=2.2)q.mesh.visible=false;
 }return moving;}
 function serialize(){return Object.fromEntries([...family].map(([k,x])=>[k,x.phase]));}
 function restore(s){for(const [k,x] of family){const p=s?.[k];x.phase=['intact','cracked','broken'].includes(p)?p:'intact';x.crack.visible=x.phase==='cracked';x.pane.visible=through(x);}for(const q of pool)q.mesh.visible=false;}
 return {id:'HZ100-A28',applyDamage,update,serialize,restore,repair(){restore({});},activeShards(){return pool.filter(q=>q.mesh.visible).length;},dispose(){for(const x of family.values())x.crack.removeFromParent();for(const q of pool)q.mesh.removeFromParent();for(const a of owned)a.dispose();}};
}

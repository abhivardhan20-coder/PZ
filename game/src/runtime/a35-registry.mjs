export const tileOf=(x,n)=>[Math.min(4,Math.max(0,Math.floor((x+75)/50))),Math.min(4,Math.max(0,Math.floor((n+75)/50)))];
export function activeCells(x,n){const [c,r]=tileOf(x,n),a=[];for(let j=Math.max(0,r-1);j<=Math.min(4,r+1);j++)for(let i=Math.max(0,c-1);i<=Math.min(4,c+1);i++)a.push(i+':'+j);return a;}
export function createRegistry(assets){
 const unique=new Map();let cells=[],previousColumn=-1,previousRow=-1;
 for(const a of assets){if(!a?.group?.isObject3D)throw Error('Missing asset group');const id=a.group.name||a.state?.id;if(!id||unique.has(id))throw Error('Asset ID collision '+id);unique.set(id,a);}
 const catalogs=new Map();return {registerCatalog(id,catalog){if(catalogs.has(id))throw Error("Duplicate catalogue "+id);catalogs.set(id,catalog);},catalogManifest(){return [...catalogs].map(([id,c])=>({id,...c.manifest()}));},get size(){return unique.size;},update(x,n){const [c,r]=tileOf(x,n);if(c!==previousColumn||r!==previousRow){cells=activeCells(x,n);previousColumn=c;previousRow=r;}return cells.slice();},manifest(){return [...unique].map(([id,a])=>({id,colliders:a.colliderDescriptors?.length??0,sockets:Object.keys(a.sockets??{}).length}));},get cells(){return cells.slice();}};
}

import {validHarvestOrigin,HARVEST_IDS} from 'pz/vegetation-harvest.mjs';
import {clone,deepFreeze,plain,safeInt,finite,token,canonical} from 'pz/item-registry.mjs';
const validPlacement=p=>plain(p)&&token(p.building)&&Number.isInteger(p.floor)&&Math.abs(p.floor)<=100&&token(p.surface)&&Array.isArray(p.rotation)&&p.rotation.length===3&&p.rotation.every(Number.isFinite);
const validLootOrigin=o=>plain(o)&&o.schema===1&&token(o.containerKey)&&token(o.table)&&safeInt(o.initialAgeMinutes,0,100000000)&&['ambient','vehicle','refrigerator','freezer'].includes(o.storage)&&['unknown','not-applicable'].includes(o.powerHistory)&&safeInt(o.ordinal);
const validateLocation=l=>plain(l)&&((l.kind==='player'&&Object.keys(l).length===1)||(l.kind==='container'&&Object.keys(l).length===2&&token(l.id))||(l.kind==='world'&&(Object.keys(l).length===4||Object.keys(l).length===5&&validPlacement(l.placement))&&['spawn','drop'].includes(l.origin)&&token(l.id)&&Array.isArray(l.pos)&&l.pos.length===3&&l.pos.every(Number.isFinite)));
export const playerLocation=()=>({kind:'player'});
export const worldLocation=(origin,id,pos,placement)=>({kind:'world',origin,id,pos:[...pos],...(placement?{placement:clone(placement)}:{})});
export class ItemStore {
 #lineageDetached=false;
 #items=new Map(); #owners=new Map(); #next=1; #r; #members=new Map(); #kinds=new Map(); #worldIds=new Map(); #order=new Map(); #orderNext=0;
 constructor(registry){this.#r=registry;}
 #id(){if(!safeInt(this.#next,1,Number.MAX_SAFE_INTEGER-1))throw new Error('Item ID exhausted');return 'item-'+this.#next;}
 #validate(i){const d=this.#r.require(i.definitionId);if(!plain(i)||!/^item-[1-9][0-9]*$/.test(i.instanceId)||!safeInt(Number(i.instanceId.slice(5)),1)||i.definitionId!==d.id||i.definitionVersion!==d.version||!safeInt(i.quantity,1,d.maxStack)||!finite(i.condition,0,d.durability.max)||!safeInt(i.createdAtGameMinute)||!safeInt(i.revision))throw new Error('Invalid item instance');if(i.lootOrigin!==undefined&&!validLootOrigin(i.lootOrigin))throw new Error('Invalid loot origin');if(i.harvestOrigin!==undefined&&(!validHarvestOrigin(i.harvestOrigin)||!HARVEST_IDS.includes(d.id)||i.quantity!==1||i.lootOrigin!==undefined))throw Error('Invalid harvest provenance');this.#r.validateState(d.id,i.state);}
 #owner(l,ignore){if(!validateLocation(l))throw new Error('Invalid ownership location');if(l.kind==='world'&&this.#worldIds.has(l.id)&&this.#worldIds.get(l.id)!==ignore)throw new Error('World location already occupied');}
 #root(l){return l.kind==='player'?'player:main':l.kind==='container'?l.id:null;}
 #index(map,key,id,add){if(key===null)return;if(add){if(!map.has(key))map.set(key,new Set());map.get(key).add(id);}else{const set=map.get(key);set?.delete(id);if(set?.size===0)map.delete(key);}}
 #unlink(id){const l=this.#owners.get(id);if(!l)return;this.#index(this.#members,this.#root(l),id,false);this.#index(this.#kinds,l.kind,id,false);if(l.kind==='world')this.#worldIds.delete(l.id);}
 #put(id,i,l){const owner=l?deepFreeze(clone(l)):null;if(!this.#items.has(id))this.#order.set(id,this.#orderNext++);this.#items.set(id,deepFreeze(i));if(l){this.#unlink(id);this.#owners.set(id,owner);this.#index(this.#members,this.#root(l),id,true);this.#index(this.#kinds,l.kind,id,true);if(l.kind==='world')this.#worldIds.set(l.id,id);}}
 #erase(id){this.#unlink(id);this.#items.delete(id);this.#owners.delete(id);this.#order.delete(id);}
 order(a,b){return this.#order.get(a)-this.#order.get(b);}
 members(id){return [...(this.#members.get(id)??[])].sort((a,b)=>this.order(a,b)).map(k=>this.#items.get(k));}

 create(definitionId,quantity,location,opts={}){const d=this.#r.require(definitionId);const i={instanceId:this.#id(),definitionId:d.id,definitionVersion:d.version,quantity,condition:opts.condition??d.durability.max,createdAtGameMinute:opts.createdAtGameMinute??0,state:opts.state===undefined?this.#r.initialState(d.id):clone(opts.state),revision:0,...(opts.lootOrigin?{lootOrigin:clone(opts.lootOrigin)}:{}),...(opts.harvestOrigin?{harvestOrigin:clone(opts.harvestOrigin)}:{})};this.#validate(i);this.#owner(location);this.#put(i.instanceId,i,location);this.#next++;return i.instanceId;}
 get(id){const i=this.#items.get(id);return i;}
 location(id){const l=this.#owners.get(id);return l;}
 list(kind){return kind?[...(this.#kinds.get(kind)??[])].sort((a,b)=>this.order(a,b)).map(id=>this.#items.get(id)):[...this.#items.values()];}
 world(id){return this.get(this.#worldIds.get(id));}
 count(def,kind='player'){const d=this.#r.require(def);let n=0;for(const i of this.#items.values())if(i.definitionId===d.id&&this.#owners.get(i.instanceId).kind===kind)n+=i.quantity;return n;}
 first(def,kind='player'){const d=this.#r.require(def);for(const i of this.#items.values())if(i.definitionId===d.id&&this.#owners.get(i.instanceId).kind===kind)return this.get(i.instanceId);}
 transfer(id,quantity,location){const i=this.#items.get(id);if(!i||!safeInt(quantity,1,i.quantity))throw new Error('Invalid transfer quantity');this.#owner(location,quantity===i.quantity?id:undefined);location=clone(location);if(quantity===i.quantity){const n={...i,revision:i.revision+1};this.#validate(n);this.#put(id,n,location);return id;}const child={...clone(i),instanceId:this.#id(),quantity,revision:0};const rest={...i,quantity:i.quantity-quantity,revision:i.revision+1};this.#validate(child);this.#validate(rest);this.#put(id,rest);this.#put(child.instanceId,child,location);this.#next++;return child.instanceId;}
 consume(id,quantity){const i=this.#items.get(id);if(i?.harvestOrigin)throw Error('Harvest transformation requires P08 atomic receipt');if(!i||!safeInt(quantity,1,i.quantity))throw new Error('Invalid consumption quantity');if(quantity===i.quantity){this.#erase(id);}else{const n={...i,quantity:i.quantity-quantity,revision:i.revision+1};this.#validate(n);this.#put(id,n);}}
 // B06-P02: explicit fixture-only erase of one exact harvested unit. Ordinary consume remains guarded.
 // This static entry is called only on the private detached store of stageLineageFixture.
 static restoreLineageFixture(registry,value){const s=ItemStore.restore(registry,value);s.#lineageDetached=true;return s;}
 static consumeHarvestFixture(store,id,quantity,origin){
  if(!store.#lineageDetached)throw Error('Harvest fixture requires detached store');
  const i=store.#items.get(id);
  if(!i||quantity!==1||i.quantity!==1||!validHarvestOrigin(origin)||canonical(i.harvestOrigin)!==canonical(origin))throw Error('Invalid fixture harvest fragment');
  store.#erase(id);
 }
 #checkedPatch(id,patch){
  const item=this.#items.get(id);
  if(!item||!plain(patch)||Object.keys(patch).some(k=>!['condition','state'].includes(k)))throw new Error('Invalid item patch');
  const next={...item,...clone(patch),revision:item.revision+1};
  this.#validate(next);
  return next;
 }
 update(id,patch){const next=this.#checkedPatch(id,patch);this.#put(id,next);return this.get(id);}
 updateMany(entries,beforeCommit){
  const checked=new Map();
  for(const {id,patch} of entries){
   if(checked.has(id))throw Error('Duplicate item patch');
   checked.set(id,this.#checkedPatch(id,patch));
  }
  beforeCommit?.();
  for(const [id,next] of checked)this.#put(id,next);
 }
 compatible(a,b){const x=this.#items.get(a),y=this.#items.get(b);if(!x||!y||x.harvestOrigin||y.harvestOrigin||a===b||x.definitionId!==y.definitionId||x.definitionVersion!==y.definitionVersion||x.condition!==y.condition||canonical(x.state)!==canonical(y.state)||canonical(x.lootOrigin??null)!==canonical(y.lootOrigin??null))return false;return !this.#r.require(x.definitionId).components.perishable||x.createdAtGameMinute===y.createdAtGameMinute;}
 merge(a,b){const x=this.#items.get(a),y=this.#items.get(b);if(!this.compatible(a,b)||canonical(this.#owners.get(a))!==canonical(this.#owners.get(b)))throw new Error('Incompatible stacks');const n={...x,quantity:x.quantity+y.quantity,revision:x.revision+1};this.#validate(n);this.#put(a,n);this.#erase(b);return a;}
 snapshot(){return {schema:1,nextId:this.#next,items:[...this.#items.values()].map(clone),ownership:Object.fromEntries([...this.#owners].map(([k,v])=>[k,clone(v)]))};}
 static restore(registry,value){if(!plain(value)||value.schema!==1||!safeInt(value.nextId,1)||!Array.isArray(value.items)||!plain(value.ownership)||value.items.length!==Object.keys(value.ownership).length)throw new Error('Invalid item snapshot');const s=new ItemStore(registry);for(const input of value.items){const i=registry.migrateInstance(input);s.#validate(i);if(s.#items.has(i.instanceId)||Number(i.instanceId.slice(5))>=value.nextId||!Object.hasOwn(value.ownership,i.instanceId))throw new Error('Invalid or duplicate item ID');const l=value.ownership[i.instanceId];s.#owner(l);s.#put(i.instanceId,clone(i),l);}s.#next=value.nextId;return s;}
}

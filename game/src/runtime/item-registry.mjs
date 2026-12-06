// Immutable definitions; component schemas are registered independently of inventory.
export const clone = value => structuredClone(value);
export function deepFreeze(value) { if (value && typeof value === 'object' && !Object.isFrozen(value)) { for (const child of Object.values(value)) deepFreeze(child); Object.freeze(value); } return value; }
export const plain = v => v !== null && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;
export const safeInt = (v,min=0,max=Number.MAX_SAFE_INTEGER) => Number.isSafeInteger(v)&&v>=min&&v<=max;
export const finite = (v,min=0,max=100) => Number.isFinite(v)&&v>=min&&v<=max;
export const token = v => typeof v==='string' && /^[A-Za-z0-9][A-Za-z0-9_.:-]{0,127}$/.test(v) && !['constructor','prototype','__proto__'].includes(v);
export function jsonData(v,depth=0) { if(depth>16)return false; if(v===null||typeof v==='boolean'||typeof v==='string')return true; if(typeof v==='number')return Number.isFinite(v); if(Array.isArray(v))return v.every(x=>jsonData(x,depth+1)); return plain(v)&&Object.entries(v).every(([k,x])=>token(k)&&jsonData(x,depth+1)); }
export function canonical(v){if(Array.isArray(v))return '['+v.map(canonical).join(',')+']'; if(plain(v))return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+canonical(v[k])).join(',')+'}';return JSON.stringify(v);}
export class ItemRegistry {
  #definitions=new Map(); #aliases=new Map(); #components=new Map(); #migrations=new Map();
  registerComponent(id,{validateConfig=()=>true,initialState=()=>null,validateState=(_c,s)=>s===null,validateDefinition=()=>true,validateCombinedState=()=>true,actions=[]}={}){
    if(!token(id)||this.#components.has(id)||![validateConfig,initialState,validateState,validateDefinition,validateCombinedState].every(f=>typeof f==='function')||!Array.isArray(actions)||!actions.every(token))throw new Error('Invalid or duplicate component '+id);
    this.#components.set(id,Object.freeze({validateConfig,initialState,validateState,validateDefinition,validateCombinedState,actions:Object.freeze([...actions])})); return this;
  }
  register(input){
    if(!plain(input)||!jsonData(input))throw new Error('Invalid definition data');
    const d={version:1,description:'',subcategory:'general',tags:[],maxStack:1,durability:{enabled:false,max:100},equipSlots:[],actions:['inspect','drop'],components:{},visual:{},...clone(input)};
    if(!token(d.id)||this.#definitions.has(d.id)||this.#aliases.has(d.id)||!safeInt(d.version,1)||typeof d.name!=='string'||!d.name.trim()||typeof d.description!=='string'||!token(d.category)||!token(d.subcategory)||!safeInt(d.massG)||!safeInt(d.volumeMl)||!safeInt(d.maxStack,1,100000)||!plain(d.durability)||typeof d.durability.enabled!=='boolean'||!finite(d.durability.max,1,100000)||!plain(d.components)||!plain(d.visual)||![d.tags,d.equipSlots,d.actions].every(a=>Array.isArray(a)&&a.every(token)))throw new Error('Invalid or duplicate definition '+d.id);
    for(const [id,config] of Object.entries(d.components)){const c=this.#components.get(id);if(!c||!plain(config)||!c.validateConfig(config)||!c.validateDefinition(d,config))throw new Error('Invalid component '+id+' on '+d.id);}
    const immutable=deepFreeze(d);this.#definitions.set(d.id,immutable);
    try{this.initialState(d.id);}catch(e){this.#definitions.delete(d.id);throw e;}
    return immutable;
  }
  registerMigration(id,from,fn){const d=this.require(id),key=d.id+':'+from;if(!safeInt(from,1,d.version-1)||typeof fn!=='function'||this.#migrations.has(key))throw Error('Invalid migration');this.#migrations.set(key,fn);return this;}
  migrateInstance(input){if(!plain(input)||!safeInt(input.definitionVersion,1))throw Error('Invalid item definition version');const d=this.require(input.definitionId);let i=input;if(input.definitionVersion===d.version&&input.definitionId===d.id)return i;i={...clone(input),definitionId:d.id};while(i.definitionVersion<d.version){const from=i.definitionVersion,fn=this.#migrations.get(d.id+':'+from);if(!fn)throw Error('Unsupported item definition version: '+d.id);i=fn(i);if(i.definitionVersion!==from+1||i.definitionId!==d.id||i.instanceId!==input.instanceId)throw Error('Invalid item migration');}if(i.definitionVersion!==d.version)throw Error('Unsupported item definition version: '+d.id);return i;}
  alias(alias,id){if(!token(alias)||this.#definitions.has(alias)||this.#aliases.has(alias)||!this.#definitions.has(id))throw new Error('Invalid or duplicate alias '+alias);this.#aliases.set(alias,id);return this;}
  get(id){return this.#definitions.get(this.#aliases.get(id)??id);}
  require(id){const d=this.get(id);if(!d)throw new Error('Unknown item definition '+id);return d;}
  list(){return Object.freeze([...this.#definitions.values()]);}
  aliases(){return Object.freeze(Object.fromEntries(this.#aliases));}
  actions(id){const d=this.require(id);return Object.freeze([...new Set([...d.actions,...Object.keys(d.components).flatMap(k=>this.#components.get(k).actions)])]);}
  initialState(id){const d=this.require(id);const s={};for(const [k,c] of Object.entries(d.components)){const v=this.#components.get(k).initialState(c);if(v!==null)s[k]=v;}this.validateState(d.id,s);return s;}
  validateState(id,state){const d=this.require(id);if(!plain(state)||!jsonData(state)||Object.keys(state).some(k=>!Object.hasOwn(d.components,k)))throw new Error('Invalid item state');for(const [k,c] of Object.entries(d.components)){if(!this.#components.get(k).validateState(c,Object.hasOwn(state,k)?state[k]:null))throw new Error('Invalid '+k+' state');}for(const [k,c] of Object.entries(d.components)){if(!this.#components.get(k).validateCombinedState(c,state))throw new Error('Invalid combined '+k+' state');}return true;}
}

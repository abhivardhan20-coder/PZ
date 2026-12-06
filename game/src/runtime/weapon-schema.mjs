import {plain,finite,safeInt,token,deepFreeze} from 'pz/item-registry.mjs';
export const TOOL_CAPABILITIES=Object.freeze(['prying','hammering','cutting','chopping','digging','fastener','maintenance','collection','cooking','cleaning']);
export const WEAPON_CATEGORIES=Object.freeze(['blunt','blade','axe','pole','heavy','ranged']);
const exact=(o,keys)=>plain(o)&&Object.keys(o).length===keys.length&&keys.every(k=>Object.hasOwn(o,k));
const uniqueTokens=a=>Array.isArray(a)&&a.every(token)&&new Set(a).size===a.length;
export const emptyWeaponState=()=>({wear:0,repairHistory:[],contamination:0,modifications:[],domain:{}});
const validateWeaponState=(_,s)=>exact(s,['wear','repairHistory','contamination','modifications','domain'])&&finite(s.wear,0,1e6)&&finite(s.contamination,0,100)&&Array.isArray(s.repairHistory)&&s.repairHistory.length<=256&&s.repairHistory.every(h=>exact(h,['minute','before','after'])&&safeInt(h.minute)&&finite(h.before)&&finite(h.after)&&h.after>=h.before)&&Array.isArray(s.modifications)&&s.modifications.length===0&&exact(s.domain,[]);
export const validateWeaponConfig=c=>exact(c,['category','proficiency','damage','reach','stamina','duration','recovery','hands','slots','conditionFloor','maintenance','impact','animation','audio','effect','environment','execution'])&&WEAPON_CATEGORIES.includes(c.category)&&token(c.proficiency)&&finite(c.damage,0,1000)&&finite(c.reach,.1,5)&&finite(c.stamina,0,100)&&finite(c.duration,.05,30)&&finite(c.recovery,0,30)&&[1,2].includes(c.hands)&&uniqueTokens(c.slots)&&c.slots.length>0&&c.slots.every(s=>['primaryHand','secondaryHand','back','leftHip','rightHip'].includes(s))&&finite(c.conditionFloor,0,1)&&typeof c.maintenance==='boolean'&&[c.impact,c.animation,c.audio,c.effect].every(token)&&uniqueTokens(c.environment)&&(c.category==='ranged'?c.execution==='ranged':['legacy-crowbar','deferred','melee'].includes(c.execution));
export const validateToolConfig=c=>exact(c,['capabilities'])&&uniqueTokens(c.capabilities)&&c.capabilities.length>0&&c.capabilities.every(x=>TOOL_CAPABILITIES.includes(x));
export function registerWeaponComponents(r){r.registerComponent('weapon',{validateConfig:validateWeaponConfig,validateDefinition:(d,c)=>d.durability.enabled&&d.equipmentHands===c.hands&&d.equipSlots.length===c.slots.length&&c.slots.every(k=>d.equipSlots.includes(k))&&(!c.maintenance||!!d.components.repairable)&&(c.category!=='ranged'||!!d.components.ranged),initialState:emptyWeaponState,validateState:validateWeaponState,actions:['equip','unequip','attack','holster','maintain']});r.registerComponent('tool',{validateConfig:validateToolConfig,actions:['useTool']});return r;}
export function weaponProfile(registry,item){return item&&registry.get(item.definitionId)?.components.weapon||null;}
export function conditionFactor(registry,item){const d=registry.require(item.definitionId),w=d.components.weapon;if(!w)return 0;if(item.condition<=0)return 0;return w.conditionFloor+(1-w.conditionFloor)*item.condition/d.durability.max;}
// Fictional game balance metadata. Only legacy crowbar actions are enabled in P01.
export const RANGED_WEAPON_IDS=Object.freeze(Array.from({length:6},(_,i)=>`W0${21+i}`));

// Compatibility export: these IDs are registered starting in P08.
export const RESERVED_WEAPON_IDS=RANGED_WEAPON_IDS;

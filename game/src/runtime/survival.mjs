import {advanceDistantInfected} from 'pz/survival-logic.mjs';
import {chooseAnimationTier,infectedAnimationThresholds,infectedAnimationIntervals} from 'pz/opt-runtime.mjs';
import {createSurvivorSkin} from 'pz/actor-integration.mjs';
import {plantView,openPlantInspector} from 'pz/vegetation-ui.mjs';
import {createFoodPresentation,FOOD_ACTIONS,isFoodAction} from 'pz/food-presentation.mjs';
import {FOOD_RECIPES,foodReady} from 'pz/food-preparation.mjs';
import {nutritionFor,nutritionPortion} from 'pz/nutrition-schema.mjs';
import {isVessel,isReusable,isDrinkable} from 'pz/liquids.mjs';
import {freshnessAt} from 'pz/freshness.mjs';
import {advanceMetabolism,recoveryFactor,nutritionTelemetry} from 'pz/metabolism.mjs';
import {weaponBalance,previewWeapon,weaponNoise,weaponHud} from 'pz/weapon-balance.mjs';
import {RANGED_CATALOGUE,MODULE_DEFINITIONS} from 'pz/ranged-catalogue.mjs';
import {createRangedCombat} from 'pz/ranged-combat.mjs';
import {createImpactEffects} from 'pz/impact-effects.mjs';
import {commitToolAction} from 'pz/environment-tools.mjs';
import {createVegetationTools,composeToolAdapters,isVegetationTool} from 'pz/vegetation-damage.mjs';
import {conditionStage} from 'pz/weapon-condition.mjs';
import {createMeleeCombat,SHOVE_PROFILE,meleeCost,heavyCrowbarProfile} from 'pz/melee-combat.mjs';
import {conditionFactor} from 'pz/weapon-schema.mjs';
import {createWeaponEquipment} from 'pz/weapon-equipment.mjs';
import {captureSave,prepareSave,validateDistrict,createSaveJournal,BACKUP_KEY,DISTRICT_KEY} from 'pz/save-persistence.mjs';
import {createLootService,DEFAULT_LOOT,lootConfig,createLootCheckpoint} from 'pz/loot-engine.mjs';
import * as T from 'three';
import {createItemAssetLibrary,assetFor,lodFor,visualState,syncCosmeticModules} from 'pz/item-assets.mjs';
import {SpatialItems,rankTargets,chooseInteractionTarget} from 'pz/world-items.mjs';
import {registry} from 'pz/item-catalogue.mjs';
import {ActionRunner,createItemActions} from 'pz/item-actions.mjs';
import {createInventoryUI} from 'pz/inventory-ui.mjs';
import {EQUIPMENT_SLOTS} from 'pz/inventory-engine.mjs';
import {worldLocation} from 'pz/item-instance.mjs';
import {createBody,equipmentModel,disposeBodyAssets,createFirstPersonGrip} from 'pz/survival-body.mjs';
import {ITEMS,advanceObjective,clearLine,pathAround,distance,planar,clamp,initialSurvival,restoreSurvival} from 'pz/survival-logic.mjs';
import {acceptDamage,advanceMedical,initialMedical,medicalModifiers,medicalReadout,medicalTick} from 'pz/medical.mjs';
import {medicalOptions} from 'pz/medical-actions.mjs';
import {pickupSurvivalItem,dropSurvivalItem,containerLocation} from 'pz/survival-items.mjs';
import {resolveTraversal,createWalkMotion} from 'pz/a31-player.mjs';
import {createFixedClock,createCameraArm,CROWBAR_ACTIONS,actionPose,createLocomotionState,createShoulderOffset} from 'pz/survival-motion-core.mjs';
import {motionClipNames,harvestPose,harvestContactEligible,HARVEST_RECOVERY_SECONDS} from 'pz/survival-animation.mjs';
import {authoredVegetation} from 'pz/vegetation-schema.mjs';
import {adventurerClipNames} from 'pz/adventurer.mjs';
import {createBloodEffects,createInfectedContactShadow,disposeContactShadows,createHarvestFeedback} from 'pz/survival-fx.mjs';

const SETTINGS='pz.hillview.survival.settings.v1';
const DEFAULT={quality:'medium',population:'normal',sensitivity:1,audio:true,cameraShake:1,rangedAim:'mouse',rangedFire:'mouse',rangedReload:'KeyR',inventoryPause:true,lootSeed:DEFAULT_LOOT.seed,lootScarcity:DEFAULT_LOOT.scarcity};
const COUNTS={none:0,low:10,normal:24,high:36,stress:54};
const RELEASE=Object.keys(ITEMS);
const $=id=>document.getElementById(id);
const storageRead=key=>{try{return JSON.parse(localStorage.getItem(key));}catch{return null;}};
const store=(key,v)=>{try{localStorage.setItem(key,JSON.stringify(v));return true;}catch{return false;}};
const copy=v=>JSON.parse(JSON.stringify(v));
const text=(el,value)=>{if(el.textContent!==value)el.textContent=value;};
const blendAngle=(y,target,f)=>y+Math.atan2(Math.sin(target-y),Math.cos(target-y))*f;
const button=(caption,action)=>{
  const b=document.createElement('button');b.type='button';b.textContent=caption;b.addEventListener('click',action);return b;
};
const vector=new T.Vector3();

class Infected {
  constructor(id,home,yaw,actorLibrary=null) {
    this.actorLibrary=actorLibrary;
    this.id=id;this.home=[...home];this.pos=[...home];this.yaw=yaw;this.previous=this.pos;this.previousYaw=yaw;this.animDelta=0;this.animationTier=undefined;
    this.speed=0;this.hp=100;this.state='Idle';this.memory=null;this.path=[];this.farElapsed=0;
    this.decision=(id%8)*.083;this.pathDelay=0;this.attackUntil=0;this.hitAt=0;
    this.stagger=0;this.body=null;this.clock=0;this.signal=0;
  }
  mount(group){
    if(!this.body){
      const type=1+this.id%3,scale=.94+(this.id%9)*.014;
      this.body=this.actorLibrary?.instantiate(this.id%2?'infected':'office')??createBody(type);this.body.group.name='INFECTED_'+this.id;
      this.body.group.scale.set(scale*(.93+(this.id%4)*.035),scale,scale);
      this.body.mesh.castShadow=false;this.body.group.add(createInfectedContactShadow());group.add(this.body.group);
    }
    return this.body;
  }
  snapshot(){return {id:this.id,pos:[...this.pos],yaw:this.yaw,hp:this.hp,state:this.state,home:[...this.home],...(this.farElapsed>0?{farElapsed:this.farElapsed}:{})};}
}

export function createSurvival(config) {
  const {scene,camera,world,request,itemWorld}=config;
  const home=world.safe;
  const actors=new T.Group();actors.name='Hillview survival';actors.visible=false;scene.add(actors);
  const hero=createBody();actors.add(hero.group);
  const actorSkin=config.actorLibrary?createSurvivorSkin(hero,config.actorLibrary):null;
  if(actorSkin&&config.actorSkin!=='original')actorSkin.select(config.actorSkin==='hoodie'?'hoodie':'adventurer');
  const effects=createBloodEffects(world);actors.add(effects.group);
  const levelItems=new T.Group(),infectedGroup=new T.Group();actors.add(levelItems,infectedGroup);
  const light=new T.SpotLight(0xf3f5dc,0,21,Math.PI/8,.55,1.5);
  light.visible=false;actors.add(light,light.target);
  const itemAssets=createItemAssetLibrary(T);
  function gearModel(key){const a=assetFor(registry.require(key));const root=new T.Group(),model=itemAssets.instantiate(a,'near');root.add(model);if(key==='crowbar')model.position.y=-.15;else if(key==='backpack'){model.rotation.y=Math.PI;model.position.set(0,-.22,-.073);}root.userData.assetId=a.id;return root;}
  const crowbar=new T.Group(),flashlight=gearModel('flashlight'),pack=gearModel('backpack'),secondaryLight=gearModel('flashlight');secondaryLight.position.y=-.045;hero.sockets.left.add(secondaryLight);secondaryLight.visible=false;
  crowbar.rotation.set(1.97,-.10,.10);if(hero.sockets.flashlight){flashlight.position.y=-.045;hero.sockets.flashlight.add(flashlight);}else{flashlight.rotation.x=1.30;hero.sockets.right.add(flashlight);}hero.sockets.back.add(pack);
  const firstPersonGear=new T.Group();camera.add(firstPersonGear);scene.add(camera);
  const handLight=gearModel('flashlight');
  const handGrip=createFirstPersonGrip();firstPersonGear.add(handGrip);
  handLight.position.set(-.020,-.051,-.016);
  const foodView=createFoodPresentation(T,{hero,grip:handGrip,library:itemAssets,registry,
    reduced:globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches??false});
  const foodTrace=[];let lastFoodAction=null,lastFoodInventoryMinute=-1;
  let harvestTarget=null,harvestRecovery=0;
  function clearHarvestPose(){harvestTarget=null;harvestRecovery=0;weaponEquipment.clearHarvestSample();}
  const combatPose=()=>({first,busy:!!runner?.active||!!attack,attack:!!attack,
    aimedId:ranged.aimedId,reloading:runner?.active?.id==='reload',look:pitch});
  function clearFoodView(){foodView.clear();weaponEquipment.update(0,combatPose());}
  function rememberFood(entry){foodTrace.push(entry);if(foodTrace.length>64)foodTrace.shift();}
  function cancelItemAction(reason,announce=false){
    const active=runner?.active;
    clearHarvestPose();
    if(!active)return false;
    runner.cancel();
    if(isFoodAction(active.id)){
      rememberFood({event:'cancel',id:active.id,instanceId:active.instanceId,reason});
      clearFoodView();
    }
    if(announce)notify(reason);
    return true;
  }
  handGrip.add(handLight);firstPersonGear.visible=false;const weaponEquipment=createWeaponEquipment(T,hero,itemAssets,handGrip);let gearDirty=true;
  const rigHelper=new T.SkeletonHelper(hero.group);rigHelper.visible=false;scene.add(rigHelper);
  const pathGeometry=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute([],3));
  const paths=new T.LineSegments(pathGeometry,new T.LineBasicMaterial({color:0xa7efa7,depthTest:false}));paths.visible=false;scene.add(paths);

  const nodes={screen:$('svScreen'),hud:$('svHUD'),title:$('svTitle'),eyebrow:$('svEyebrow'),
    prose:$('svProse'),actions:$('svActions'),side:$('svSide'),feedback:$('svFeedback'),objective:$('svObjective'),
    tasks:$('svTasks'),hp:$('svHP'),stamina:$('svStamina'),tool:$('svTool'),near:$('svNear'),hit:$('svHit')};
  let settings={...DEFAULT,...storageRead(SETTINGS)};
  if(!Object.hasOwn(COUNTS,settings.population))settings.population=DEFAULT.population;
  if(!['low','medium','high','ultra'].includes(settings.quality))settings.quality=DEFAULT.quality;
  settings.cameraShake=[0,.5,1].includes(Number(settings.cameraShake))?Number(settings.cameraShake):1;
  settings.rangedAim=['mouse','KeyQ'].includes(settings.rangedAim)?settings.rangedAim:'mouse';settings.rangedFire=['mouse','KeyT'].includes(settings.rangedFire)?settings.rangedFire:'mouse';settings.rangedReload=['KeyR','KeyY'].includes(settings.rangedReload)?settings.rangedReload:'KeyR';
  settings.sensitivity=clamp(Number(settings.sensitivity)||1,.4,2.2);
  try{lootConfig({schema:1,seed:settings.lootSeed,scarcity:settings.lootScarcity});}catch{settings.lootSeed=DEFAULT_LOOT.seed;settings.lootScarcity=DEFAULT_LOOT.scarcity;}
  let phase='main',mode='story',developer=false,first=false,shoulder=1;
  let s=initialSurvival(world.loot),pos=[...home],yaw=0,pitch=0,jump=0,vj=0,stance=0,visualSpeed=0,crouch=false,started=false;
  let hitFlash=0,attack=null,noises=[],mobs=[],time=0,sweepAt=0,toAt=0,lastNoise=0;
  const impactFX=createImpactEffects(T,{sound:(event,profile)=>{if(settings.audio)config.soundEvent?.(event,profile,[pos[0],pos[1]+1.6,pos[2]],yaw);},stopSound:()=>config.clearSoundEffects?.()});actors.add(impactFX.root);
  const harvestFeedback=createHarvestFeedback(authoredVegetation,impactFX,emit);
  let fxSerial=0,fxGear=null;const fxPoint=new T.Vector3();
  function fxSound(material,id,point,sourceItemInstance=null){impactFX.emit({id,material,kind:'sound',position:point,sourceItemInstance});}
  function clearImpact(reset=false){clearHarvestPose();impactFX.clear({resetHistory:reset});if(reset){harvestFeedback.reset(s.vegetation);fxGear=null;fxSerial=0;}}
  function gearSound(gear,e){const old=fxGear;fxGear={...gear};if(!old||!interactive())return;for(const slot of ['primaryHand','secondaryHand','back','leftHip','rightHip']){const id=gear[slot];if(!id||id===old[slot]||!registry.get(e.get(id)?.definitionId)?.components.weapon)continue;if((slot==='primaryHand'||slot==='secondaryHand')&&gear.primaryHand===gear.secondaryHand&&slot==='secondaryHand')continue;const node=weaponEquipment.get(id),at=node?.getObjectByName('SOCKET_GRIP_PRIMARY')?.getWorldPosition(fxPoint).toArray();if(at)fxSound(slot==='primaryHand'||slot==='secondaryHand'?'draw':'holster','gear-'+(++fxSerial),at,id);}}

  let lastFoodVisualMinute=-1,hudNeedsQuickUpdate=true,hudCharge=-1,hudBindingRevision=-1;
  let lootNodes=new Map(),spot=null,memSave=null,selectedItem='water',lastLock=false,screenReturn='main';
  const lootBounds=new T.Box3(), spatial=new SpatialItems(), prototypes=new Map(), pool=new Map();
  let inventoryUI=null;
  let lootService=null,lootDialog=null,weaponDialog=null,medicalDialog=null,plantDialog=null,quarantine=undefined,autoElapsed=0;
  const validateSave=v=>prepareSave(v,world.loot,config.readWorld()).save;
  const journal=createSaveJournal({getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v),removeItem:k=>localStorage.removeItem(k)},validateSave,{chunkDeltas:config.chunkDeltas===true});
  const readSaved=()=>journal.read();
  const lootCheckpoint=createLootCheckpoint(()=>save('loot'));const flushLootCheckpoint=()=>lootCheckpoint.flush();const flushExit=()=>{const at=performance.now(),required=started&&s.health>0;let ok=null;try{if(required)ok=save('exit');}finally{window.__pzExitSaveTiming={required,ok,ms:performance.now()-at};}};addEventListener('pagehide',flushExit);
  let runner=null, dirty=true,offInventory=null,activeFixture=null,contextTargets=[],lastLootPos=null;
  let restoreFault=false;
  const nameOf=k=>registry.require(k).name;
  function modelKey(k){const a=assetFor(registry.get(k));return a?.key??'placeholder';}
  function makeItem(k,lod='near'){const a=assetFor(registry.get(k));const key=modelKey(k)+':'+lod;if(!prototypes.has(key)){const o=a?itemAssets.instantiate(a,lod,{},'ground'):equipmentModel('placeholder');o.updateMatrixWorld(true);const b=new T.Box3().setFromObject(o);prototypes.set(key,{o,half:b.getSize(new T.Vector3()).multiplyScalar(.5).toArray(),bottom:b.min.y});}return prototypes.get(key);}
  function createWorldVisual(k,lod){const a=assetFor(registry.get(k));return a?itemAssets.instantiate(a,lod,{},'ground'):makeItem(k,lod).o.clone(true);}
  function stateFor(i){return i?visualState(i,registry.require(i.definitionId),s.inventoryEngine.container('bag:'+i.instanceId)?.massG??0,s.nutrition.activeMinutes):{};}
  // Debug objects are transient, bounded and enabled explicitly in free exploration only.
  let combatDebug=false,debugTarget=null,attackReservation=null,exposureId=null,exposureSeconds=0,exposureRain=0,exposureSample=0;
  const combatReadout=document.createElement('pre');combatReadout.style.cssText='position:absolute;top:116px;right:16px;padding:10px 12px;background:#182020ed;color:#dbe8da;border:1px solid #728478;font:12px monospace;pointer-events:none;white-space:pre-wrap;overflow-wrap:anywhere;max-width:350px;';combatReadout.hidden=true;nodes.hud.append(combatReadout);
  const combatDebugRoot=new T.Group();combatDebugRoot.name='P04 combat debug';combatDebugRoot.visible=false;actors.add(combatDebugRoot);
  const debugGeometry=new T.BufferGeometry();debugGeometry.setAttribute('position',new T.BufferAttribute(new Float32Array(12),3));
  const debugLines=new T.LineSegments(debugGeometry,new T.LineBasicMaterial({color:0x8de6a8,depthTest:false}));debugLines.frustumCulled=false;debugLines.visible=false;combatDebugRoot.add(debugLines);
  const debugSphere=new T.Mesh(new T.SphereGeometry(.34,12,8),new T.MeshBasicMaterial({color:0xd3ae65,wireframe:true}));debugSphere.visible=false;combatDebugRoot.add(debugSphere);
  let lastCombatTrace=null;
  function resetCombatDebug(){debugTarget=null;debugSphere.visible=false;debugLines.visible=false;lastCombatTrace=null;}
  function combatBlock(a,b,r){if(world.combatSweep)return world.combatSweep(a,b,r).fraction<.999;return !itemWorld.visible(a,b);}
  const combat=createMeleeCombat({
    targets:()=>{const list=[];for(const m of mobs){if(m.hp>0&&Math.abs(m.pos[1]-pos[1])<.85&&planar(m.pos,pos)<3.1)list.push({id:'infected:'+m.id,center:[m.pos[0],m.pos[1]+1.12,m.pos[2]],radius:.34,mob:m,material:'organic'});}if(mode==='free'&&combatDebug&&debugTarget&&debugTarget.hp>0)list.push({id:debugTarget.id,center:debugTarget.center,radius:.34,fixture:debugTarget,material:'training'});return list;},
    blocked:combatBlock,eligible:a=>interactive()&&lastLock&&s.health>0&&(!a.sourceItemInstance||s.inventoryEngine.equipment().primaryHand===a.sourceItemInstance&&s.inventoryEngine.canUse(a.sourceItemInstance)&&s.inventoryEngine.get(a.sourceItemInstance)?.condition>0),
    receive:receiveCombatDamage,onWindow:a=>{emit(a.kind==='swing'?weaponNoise(registry.get(s.inventoryEngine.get(a.sourceItemInstance)?.definitionId)):7);const socket=weaponEquipment.get(a.sourceItemInstance)?.getObjectByName('SOCKET_GRIP_PRIMARY');fxSound('swing',a.id+':swing',socket?socket.getWorldPosition(fxPoint).toArray():[pos[0],pos[1]+1.1,pos[2]],a.sourceItemInstance);},onMiss:a=>{const face=[-Math.sin(a.yaw),-Math.cos(a.yaw)];const glass=a.kind==='swing'&&a.sourceItemInstance&&registry.require(s.inventoryEngine.get(a.sourceItemInstance).definitionId).id==='PZ-TOOL-001'&&world.glass(pos,face);if(glass){const wear=applyImpactWear(a.sourceItemInstance,a.id,'glass');if(Array.isArray(glass.position)){impactFX.emit({id:a.id+':glass',material:'glass',position:glass.position,normal:glass.normal,sourceItemInstance:a.sourceItemInstance});if(wear?.broken)fxSound('broken',a.id+':broken',glass.position,a.sourceItemInstance);}notify('Glass damaged');}},
    onEnd:()=>{if(attackReservation){attackReservation.engine.release(attackReservation.token);attackReservation=null;}attack=null;},
    traceAfterHit:()=>combatDebug,trace:t=>{lastCombatTrace=t;if(!combatDebug)return;const v=debugGeometry.attributes.position;v.array.set([...t.from,...t.to,...t.origin,...t.to]);v.needsUpdate=true;debugLines.material.color.setHex(t.blocked?0xe27865:0x8de6a8);debugLines.visible=true;}
  });
  const ranged=createRangedCombat({eligible:canRanged,commit:id=>s.inventoryEngine.fireRanged(id),
    targets:()=>{const out=[];for(const m of mobs)if(m.hp>0)out.push({id:'infected:'+m.id,center:[m.pos[0],m.pos[1]+1.12,m.pos[2]],radius:.34,mob:m,material:'organic'});if(mode==='free'&&combatDebug&&debugTarget?.hp>0)out.push({id:debugTarget.id,center:debugTarget.center,radius:.34,fixture:debugTarget,material:'training'});return out;},
    blocked:combatBlock,receive:receiveCombatDamage,trace:t=>{lastCombatTrace=t;if(combatDebug){const v=debugGeometry.attributes.position;v.array.set([...t.from,...t.to,...t.origin,...t.to]);v.needsUpdate=true;debugLines.material.color.setHex(t.blocked?0xe27865:0x8de6a8);debugLines.visible=true;}},
    present:e=>{const point=weaponEquipment.muzzle(e.sourceItemInstance)??e.origin.map((x,i)=>x+e.direction[i]*.35);impactFX.emit({id:e.id+':shot',material:'shot',kind:'shot',position:combatBlock(e.origin,point,0)?e.origin:point,normal:e.direction,intensity:e.profile.recoil/.012,sourceItemInstance:e.sourceItemInstance});emit(e.profile.noise);}
  });
  let emptyAt=-Infinity,fixtureIndex=0;const fixtureGranted=new Set();
  function rangedHeld(){const e=s.inventoryEngine,i=e.get(e.equipment().primaryHand);return i?.state.ranged?i:null;}
  function canRanged(id){const e=s.inventoryEngine,i=e.get(id);if(!interactive()||!lastLock||s.health<=0||runner?.active||attack||combat.cooldown>1e-8||!i?.state.ranged||i.condition<=0||!e.canUse(id)||e.equipment().primaryHand!==id)return {ok:false,reason:'Equip a usable ranged weapon in active gameplay'};return {ok:true,loaded:i.state.ranged.loaded};}
  function aimRanged(){if(runner.active){notify('Finish or cancel the item action');return;}const i=rangedHeld();if(!i)return;const active=ranged.toggleAim(i.instanceId);notify(active?'Aim enabled':'Aim disabled');}
  function fireRanged(id){const i=s.inventoryEngine.get(id),d=i&&registry.get(i.definitionId),profile=d?.components.ranged;if(!profile)return {ok:false,reason:'No ranged profile'};const look=config.interactionLook?.();if(look&&Number.isFinite(look.yaw)&&Number.isFinite(look.pitch)){yaw=look.yaw;pitch=look.pitch;}const origin=[pos[0],pos[1]+jump+(crouch?1.2:1.64),pos[2]],cs=Math.cos(pitch),direction=[-Math.sin(yaw)*cs,Math.sin(pitch),-Math.cos(yaw)*cs];const result=ranged.fire({id,origin,direction,profile,damage:d.components.weapon.damage,condition:conditionFactor(registry,i)});if(!result.ok&&result.reason.startsWith('Empty')&&time-emptyAt>.25){emptyAt=time;fxSound('empty','empty-'+(++fxSerial),origin,id);}return result;}
  function reloadRanged(){const i=rangedHeld();if(!i)return notify('Equip a ranged weapon first');ranged.clearAim();return runAction('reload',{id:i.instanceId});}
  function grantRangedFixture(){if(mode!=='free'||!combatDebug||!interactive()||runner.active||attack)return;const d=RANGED_CATALOGUE[fixtureIndex++%RANGED_CATALOGUE.length],e=s.inventoryEngine;let i=e.first(d.id);if(!i){if(fixtureGranted.has(d.id))return notify('Fixture already granted; retrieve it from storage or world');const r=e.createItem(d.id,1,{kind:'player'});if(!r.ok)return notify(r.reason);fixtureGranted.add(d.id);i=e.get(r.instanceId);const a=e.createItem(d.components.ranged.ammoId,12,{kind:'container',id:'player:main'});if(!a.ok)notify('Fixture created; charge supply unavailable: '+a.reason);}const r=e.equipItem(i.instanceId,'primaryHand',{swap:true});if(r.ok){refreshGear();notify('Development fixture · '+d.name+' · reload to test');}else notify(r.reason);}
  function cancelCombat(reason){combat.cancel(reason);ranged.clearAim();attack=null;}
  function toggleCombatDebug(){if(mode!=='free'){notify('Combat fixtures are free-exploration only');return;}combatDebug=!combatDebug;combatDebugRoot.visible=combatDebug;combatReadout.hidden=!combatDebug;if(!combatDebug)resetCombatDebug();notify('Combat debug '+(combatDebug?'enabled · F10 places target':'disabled'));}
  function placeCombatTarget(){if(!combatDebug||mode!=='free'||!interactive()||attack)return false;const item=s.inventoryEngine.get(s.inventoryEngine.equipment().primaryHand),w=item&&registry.require(item.definitionId).components.weapon,range=item?.state.ranged?5:w?Math.min(w.reach-.08,Math.max(.7,.74+(weaponEquipment.contactSpan(item.instanceId)??0))):1.05;const q=world.walk(pos,pos[0]-Math.sin(yaw)*range,pos[2]-Math.cos(yaw)*range);if(!q)return false;const targetHeight=item?.state.ranged?Math.max(.45,Math.min(2,(crouch?1.2:1.64)+Math.tan(pitch)*range+pos[1]-q[1])):1.12;const center=[q[0],q[1]+targetHeight,q[2]];if(combatBlock([pos[0],pos[1]+(item?.state.ranged?(crouch?1.2:1.64):1.12),pos[2]],center,0))return false;debugTarget={id:'debug-target',center,hp:100};debugSphere.position.set(...center);debugSphere.visible=true;debugSphere.material.color.setHex(0xd3ae65);notify('Development target · 100 HP');return true;}
  function grantModuleFixture(){if(mode!=='free'||!combatDebug||!interactive()||runner.active||attack)return;const e=s.inventoryEngine;let added=0;for(const d of MODULE_DEFINITIONS){if(e.list().some(i=>i.definitionId===d.id)||fixtureGranted.has(d.id))continue;const r=e.createItem(d.id,1,{kind:'player'});if(r.ok){fixtureGranted.add(d.id);added++;}else notify(r.reason);}if(added)notify('Development cosmetic modules added · inspect a ranged weapon in inventory');else notify('Modules already present or storage unavailable');}
  function bindWorld(previous=null){hudNeedsQuickUpdate=true;cancelItemAction('Session changed');clearFoodView();foodTrace.length=0;lastFoodInventoryMinute=-1;clearImpact(true);exposureId=null;exposureSeconds=exposureRain=exposureSample=0;cancelCombat('Session changed');combat.clearHistory();ranged.reset();emptyAt=-Infinity;fixtureIndex=0;fixtureGranted.clear();resetCombatDebug();combatDebug=false;combatDebugRoot.visible=false;combatReadout.hidden=true;weaponEquipment.clear();gearDirty=true;lootCheckpoint.reset();lootService=previous?.lootService??createLootService(registry,itemWorld.fixtures,s.lootState);s.inventoryEngine.protectStorySupplies(()=>mode==='story'&&!s.completed);runner=previous?previous.runner:makeRunner();offInventory?.();const boundEngine=s.inventoryEngine;offInventory=boundEngine.on('inventory.changed',event=>{if(s.inventoryEngine!==boundEngine)return;hudNeedsQuickUpdate=true;if(ranged.aimedId&&s.inventoryEngine.equipment().primaryHand!==ranged.aimedId)ranged.clearAim();if(activeFixture&&lootService.has(activeFixture.id))lootCheckpoint.mark();if(!event.worldUnchanged)dirty=true;gearDirty=true;inventoryUI?.invalidate();request();});dirty=true;lastLootPos=null;activeFixture=previous?.activeFixture??null;contextTargets=previous?.contextTargets??[];if(previous){if(previous.checkpointPending)lootCheckpoint.mark();return;}for(const f of itemWorld.fixtures){const c=s.inventoryEngine.container(f.id);if(c&&c.accessState==='accessible')s.inventoryEngine.setAccess(f.id,'closed');}}
  const playerLook=()=>({pos,yaw,pitch,crouch});
  const preparationTarget=id=>itemWorld.preparationTarget(playerLook(),id);
  const waterTarget=id=>itemWorld.waterTarget(playerLook(),id);
  function preparationInput(i,station=preparationTarget()){
    const recipe=Object.values(FOOD_RECIPES).find(r=>r.input===i.definitionId);
    if(!recipe)return null;
    const toolId=recipe.tool?s.inventoryEngine.first(recipe.tool.definitionId,x=>x.condition>=recipe.tool.minCondition)?.instanceId:undefined;
    return {recipe,p:{id:i.instanceId,recipeId:recipe.id,stationId:station?.id,...(toolId&&{toolId})}};
  }
  function nearby(){if(dirty)syncLoot();const entries=spatial.near([pos[0],pos[1]+.8,pos[2]],3).map(e=>({...e,kind:'item',pos:[e.pos[0],e.pos[1]+.12,e.pos[2]]}));for(const f of itemWorld.fixtures){const p=f.point();if(Math.hypot(p[0]-pos[0],p[2]-pos[2])>2.05||p[1]<pos[1]-.25||p[1]>pos[1]+2.25)continue;entries.push({...f,kind:'fixture',pos:p});}for(const target of [preparationTarget(),waterTarget()])if(target)entries.push({...target,pos:target.point()});return rankTargets(entries,{pos,yaw,pitch,crouch,visible:itemWorld.visible});}
  function fixtureStatus(f){const c=s.inventoryEngine.container(f.id);if(c?.accessState==='destroyed'||c?.accessState==='inaccessible'||c?.accessState==='locked')return c.accessState;if(f.opener?.locked)return 'locked';if(f.opener?.damaged)return 'damaged';return f.opener?(f.opener.progress>=f.opener.travel-.025?'accessible':'closed'):(c?.accessState??'closed');}
  function openFixture(f){if(restoreFault)return {ok:false,reason:'Restore rollback incomplete; reload before acting'};if(activeFixture&&activeFixture.id!==f.id)closeFixture();if(!nearby().some(x=>x.id===f.id)){notify('Container is out of reach.');return {ok:false,reason:'Container out of reach'};}const engine=s.inventoryEngine;const status=fixtureStatus(f);if(['locked','destroyed','inaccessible'].includes(status)){notify(f.label+' is '+status);return {ok:false,reason:f.label+' is '+status};}if(f.opener&&status==='closed'){f.opener.open(true);notify('Opening '+f.label+' — press E again when open.');request();return {ok:true,opening:true};}
    if(lootService.has(f.id)){const wasMarked=!!engine.container(f.id)?.loot;const init=lootService.initialize(engine,f.id);if(!init.ok){notify(init.reason);return init;}if(!wasMarked)lootCheckpoint.mark();}else if(!engine.container(f.id)){const init=engine.registerContainer(f.id,f.type,{accessState:'closed'});if(!init.ok){notify(init.reason);return init;}}
    const r=engine.setAccess(f.id,status==='damaged'?'damaged':'accessible');if(!r.ok){notify(r.reason);return r;}activeFixture=f;setPhase('inventory');return {ok:true};}

  function closeFixture(){if(restoreFault||!activeFixture)return;const f=activeFixture;activeFixture=null;if(!f.worldBag){const c=s.inventoryEngine.container(f.id);if(c&&['accessible','damaged'].includes(c.accessState))s.inventoryEngine.setAccess(f.id,'closed');}flushLootCheckpoint();}
  function openWorldBag(e){if(restoreFault)return;const i=s.inventoryEngine.get(e.instanceId);if(!i||!registry.require(i.definitionId).components.container||!nearby().some(t=>t.instanceId===e.instanceId))return;closeFixture();activeFixture={id:'bag:'+i.instanceId,label:nameOf(i.definitionId),worldBag:i.instanceId};setPhase('inventory');}
  function markAcquired(i){const d=registry.require(i.definitionId),k=d.legacy?.alias,n=nutritionFor(i,d);
    if(k==='medicine')s.foundMedicine=true;
    if(n&&nutritionPortion(i,d)>0&&(n.kind==='drink'?isDrinkable(i):foodReady(i,d))&&freshnessAt(i,d,s.nutrition.activeMinutes)?.stage!=='Spoiled')s.foundSupply=true;if(k==='crowbar'&&!s.inventoryEngine.equipment().primaryHand&&s.inventoryEngine.canUse(i.instanceId))s.inventoryEngine.equipItem(i.instanceId,'primaryHand');if(k)selectedItem=k;}
  function dropInstance(i,preferSurface){if(dirty)syncLoot();const d=registry.require(i.definitionId);if(d.legacy?.alias==='medicine'&&protectLastPack()){const reason='Keep the last medical pack for the apartment';notify(reason);return {ok:false,reason};}const half=makeItem(d.legacy?.alias??d.id).half;const landing=itemWorld.place({pos,yaw,pitch,crouch,half,preferSurface,additionalClear:(p,h)=>!spatial.near(p,1.5).some(e=>{const q=makeItem(e.item).half;return Math.abs(p[0]-e.pos[0])<h[0]+q[0]&&Math.abs(p[2]-e.pos[2])<h[2]+q[2]&&p[1]<e.pos[1]+q[1]*2&&p[1]+h[1]*2>e.pos[1];})});if(!landing){notify('No clear support surface. Aim at an empty table or clear floor.');return {ok:false,reason:'No clear support surface'};}const id='drop-'+s.nextDrop,r=s.inventoryEngine.dropItem(i.instanceId,1,worldLocation('drop',id,landing.pos,landing.placement));if(!r.ok){notify(r.reason);return r;}s.nextDrop++;syncLoot();refreshGear();notify('Placed '+d.name);if(phase==='inventory')inventoryUI?.invalidate();return r;}

  const move=createWalkMotion(), direction=new T.Vector3(), destination=new T.Vector3(), eye=new T.Vector3(), offset=new T.Vector3();

  const motionV2=config.motionV2===true,locomotion=createLocomotionState(),shoulderOffset=createShoulderOffset();const clock=createFixedClock(),arm=createCameraArm(),prev=new T.Vector3(),simPose=new T.Vector3(),visual=new T.Vector3();
  const prevTurn=new T.Quaternion(),simTurn=new T.Quaternion(),up=new T.Vector3(0,1,0),turn=new T.Quaternion();
  const fpPose=new Float64Array(11),routeSamples=[],motionHistory=[];
  const actorGrid=new Map(),NEAR=[-1,0,1];
  let visualY=null,bodyYaw=0,moveForward=0,moveLateral=0,lastDisplacement=[0,0,0],lastRequest=[0,0];
  let lastMotion={},recordMovement=false,heroHeadHidden=false,jumpWindup=0,interactionPose=0,lastTraversal=null;
  function resetMotion(){
    clock.reset();arm.reset();jumpWindup=interactionPose=0;visualY=null;visualSpeed=moveForward=moveLateral=0;bodyYaw=yaw+Math.PI;locomotion.reset(bodyYaw);shoulderOffset.reset(shoulder);hero.motion.reset?.();
    prev.set(pos[0],pos[1]+jump,pos[2]);simPose.copy(prev);visual.copy(prev);
    prevTurn.setFromAxisAngle(up,bodyYaw);simTurn.copy(prevTurn);
    lastDisplacement=[0,0,0];lastRequest=[0,0];lastTraversal=null;
    routeSamples.length=0;
  }
  resetMotion();bindWorld();
  function notify(message){nodes.feedback.textContent=message;if(phase==='inventory')inventoryUI?.notice(message);toAt=performance.now()+3600;request();}
  function emit(amount,at=pos){
    config.actorNoise?.(at,amount);noises.push({at:[...at],amount,time});if(noises.length>20)noises.shift();
  }
  function interactive(){return !restoreFault&&phase==='play'&&!developer;}
  function simulationActive(){return !restoreFault&&!developer&&(phase==='play'||phase==='inventory'&&settings.inventoryPause===false);}
  function setPhase(value,{rollback=false}={}){
    if(restoreFault&&!rollback)return;
    if(!rollback&&phase==='play'&&value!=='play')cancelItemAction('Action cancelled by menu');
    if(!rollback&&phase==='inventory'&&value!=='inventory'){if(value!=='play')cancelItemAction('Action cancelled by menu');closeFixture();inventoryUI?.close();}
    if(['settings','controls','credits'].includes(value))screenReturn=phase==='main'?'main':'pause';
    const enteringInventory=phase!=='inventory'&&value==='inventory',checkpointPause=phase==='play'&&value==='pause';phase=value;nodes.screen.dataset.page=phase;move.reset();if(value!=='play')jumpWindup=interactionPose=0;config.release();
    if(phase!=='play'){clearImpact();effects.clear();if(checkpointPause||enteringInventory)camera.rotation.set(pitch,yaw,0);cancelCombat('Input context changed');config.unlock();lastLock=false;}
    document.body.classList.toggle('sv-running',phase==='play'&&!developer);
    nodes.hud.hidden=phase!=='play'||developer;
    nodes.screen.hidden=phase==='play'||developer;
    firstPersonGear.visible=phase==='play'&&first&&!developer;
    if(phase==='play')updateHud();
    if(checkpointPause&&!rollback)save('auto');
    if(!nodes.screen.hidden)drawScreen();
    if(enteringInventory&&inventoryUI){inventoryUI.root.tabIndex=-1;inventoryUI.root.focus({preventScroll:true});}
    request();
  }
  function setDeveloper(value){
    if(restoreFault||!started)return;
    if(!value){closeLab();lootDialog?.close();weaponDialog?.close();medicalDialog?.close();plantDialog?.close();}
    developer=value;config.showDeveloper(value);
    if(value){
      cancelItemAction('Action cancelled by developer mode');clearImpact();effects.clear();cancelCombat('Developer mode');config.unlock();actors.visible=false;firstPersonGear.visible=false;rigHelper.visible=false;paths.visible=false;
      nodes.hud.hidden=true;nodes.screen.hidden=true;
    }else{
      actors.visible=true;config.enterWalk(pos,yaw,pitch);setPhase('play');
    }
    config.shadow(true);request();
  }
  function unmountInfected(){
    for(const m of mobs){
      if(!m.body)continue;
      m.body.dispose();
      m.body.group.removeFromParent();
      m.body=null;
    }
  }
  function makePopulation(nextMode){
    const population=[];
    const cap=nextMode==='free'?0:COUNTS[settings.population];
    for(let i=0;i<cap;i++){
      const anchor=world.spawnPoints[i%world.spawnPoints.length], lap=Math.floor(i/world.spawnPoints.length);
      const u=i*2.399963,rad=lap*1.6;
      const p=[anchor[0]+Math.cos(u)*rad,anchor[1],anchor[2]+Math.sin(u)*rad];
      const candidate=world.spawn(p);
      if(candidate&&distance(candidate,home)>12)population.push(new Infected(i+1,candidate,Math.PI*2*((i*.381966)%1),config.actorLibrary));
    }
    return population;
  }
  function populate(){unmountInfected();mobs=makePopulation(mode);}
  function refreshGear(){
    const previous=[flashlight.visible,pack.visible,secondaryLight.visible];
    const e=s.inventoryEngine,gear=e.equipment(),held=e.get(gear.primaryHand),secondary=e.get(gear.secondaryHand),bag=e.get(gear.back),two=held&&registry.require(held.definitionId).equipmentHands===2;
    flashlight.visible=s.held==='flashlight'&&!first;handLight.visible=s.held==='flashlight'&&first;
    secondaryLight.visible=secondary?.definitionId===registry.require('flashlight').id;
    pack.visible=s.backpack;if(held&&s.held==='flashlight'){const state=stateFor(held);itemAssets.apply(flashlight,state);itemAssets.apply(handLight,state);}if(secondaryLight.visible)itemAssets.apply(secondaryLight,stateFor(secondary));if(pack.visible&&bag)itemAssets.apply(pack,stateFor(bag));
    handGrip.visible=!!held&&!two;const weaponChanged=weaponEquipment.sync(e,registry);if(weaponChanged)weaponEquipment.update(0,{first,busy:!!runner?.active||!!attack,attack:!!attack,aimedId:ranged.aimedId,reloading:runner?.active?.id==='reload',look:pitch});gearSound(gear,e);gearDirty=false;
    if(previous.some((v,i)=>v!==[flashlight.visible,pack.visible,secondaryLight.visible][i])||weaponChanged)config.shadow(true);
  }
  function syncLoot(){
    const rebuilt=dirty;if(dirty){spatial.rebuild(s.worldLoot);dirty=false;}
    const minute=Math.floor(s.nutrition.activeMinutes),foodChanged=minute!==lastFoodVisualMinute;
    lastFoodVisualMinute=minute;
    if(!rebuilt&&!foodChanged&&lastLootPos&&distance(pos,lastLootPos)<1)return;lastLootPos=[...pos];
    const data=spatial.near(pos,35),ids=new Set(data.map(v=>v.id));let changed=false;
    function release(id,o){o.removeFromParent();lootNodes.delete(id);const k=o.userData.poolKey;if(!pool.has(k))pool.set(k,[]);if(pool.get(k).length<24)pool.get(k).push(o);changed=true;}
    for(const [id,o] of lootNodes)if(!ids.has(id))release(id,o);
    for(const e of data){const dist=distance(pos,e.pos),lod=lodFor(dist);if(lod==='hidden'){const old=lootNodes.get(e.id);if(old)release(e.id,old);continue;}const key=modelKey(e.item)+':'+lod;let o=lootNodes.get(e.id);if(o&&o.userData.poolKey!==key){release(e.id,o);o=null;}const fresh=!o;if(!o){o=pool.get(key)?.pop()??createWorldVisual(e.item,lod);o.userData.poolKey=key;levelItems.add(o);lootNodes.set(e.id,o);changed=true;}
      if(rebuilt||fresh||foodChanged){const proto=makeItem(e.item,lod);o.position.set(...e.pos);o.position.y+=.004-proto.bottom;o.rotation.copy(proto.o.rotation);o.rotation.y=e.placement?.rotation?.[1]??0;
      if(!e.placement){const floor=world.walk(e.pos,e.pos[0],e.pos[2]);if(floor&&Math.abs(e.pos[1]-floor[1])<.34)o.position.y+=floor[1]-e.pos[1];}if(assetFor(registry.get(e.item))){itemAssets.apply(o,stateFor(s.inventoryEngine.get(e.instanceId)));if(registry.get(e.item)?.components.ranged)syncCosmeticModules(o,s.inventoryEngine,registry,e.instanceId,itemAssets,lod);}}
      const castShadow=dist<16;if(fresh||o.userData.shadowEnabled!==castShadow){o.traverse(m=>{if(m.isMesh)m.castShadow=castShadow;});o.userData.shadowEnabled=castShadow;}
    }if(changed)config.shadow(true);
  }
  function disposeItem(root){root.traverse(o=>{if(o.isMesh){o.geometry.dispose();o.material.dispose();}});}
  function resetRun(next){
    config.resetWorld();effects.clear();
    mode=next;quarantine=undefined;autoElapsed=0;memSave=null;s=initialSurvival(world.loot,{schema:1,seed:settings.lootSeed,scarcity:settings.lootScarcity});bindWorld();started=true;time=0;noises=[];sweepAt=lastNoise=0;
    pos=[...home];yaw=Math.PI/2;pitch=-.08;jump=vj=stance=0;first=false;hero.setFirstPerson(false);heroHeadHidden=false;shoulder=1;hitFlash=0;resetMotion();
    actors.visible=true;hero.group.position.set(...home);hero.group.rotation.y=Math.PI+yaw;
    config.applyQuality(settings.quality);populate();refreshGear();syncLoot();
    config.enterWalk(pos,yaw,pitch);setPhase('play');config.enableAudio(settings.audio);
    notify(next==='free'?'Free exploration':'Hillview has been evacuated. Find medical supplies at the pharmacy.');
    config.lock();
  }
  function snapshot(){
    if(restoreFault)throw Error('Snapshot disabled after incomplete restore rollback');
    return captureSave({mode,world:config.readWorld(),player:{pos:[...pos],yaw,pitch,first},survival:s,infected:mobs.map(m=>m.snapshot()),quarantine});
  }
  function load(value){
    if(attack||attackReservation)throw Error('Finish or cancel the current attack before restoring.');
    const before=config.readWorld();const prepared=prepareSave(value,world.loot,before);value=prepared.save;
    const nextMobs=value.infected.map(m=>{const mob=new Infected(m.id,m.home,m.yaw,config.actorLibrary);mob.pos=[...m.pos];mob.previous=mob.pos;mob.hp=m.hp;mob.state=mob.hp?(config.distantSimulation&&m.state==='Dormant'?'Dormant':'Idle'):'Dead';mob.farElapsed=config.distantSimulation?(m.farElapsed??0):0;return mob;});
    // Device restore validates and rolls back its own state on failure. Do not change survivor before it succeeds.
    commitTransaction(prepared,nextMobs,before);
  }
  function applyRestoreWorld(value,before){
    try{config.writeWorld(value);}catch(error){
      try{
        if(/rollback failed/i.test(error.message)||JSON.stringify(config.readWorld())!==JSON.stringify(before))config.writeWorld(before);
        if(JSON.stringify(config.readWorld())!==JSON.stringify(before))throw Error('District snapshot mismatch');
      }catch(e){restoreFault=true;throw Error(error.message+'; district rollback incomplete; simulation and save disabled: '+e.message);}
      throw error;
    }
  }
  // P14-R01: hold the original runner (and its private reservation token) across
  // a synchronous candidate apply. Never reconstruct a pending action from a save.
  function commitTransaction(prepared,nextMobs,before,{worldApplied=false}={}){
    const old={state:s,quarantine,save:{mode,player:{pos:[...pos],yaw,pitch,first}},mobs:[...mobs],started,phase,memSave,autoElapsed,developer,
      runner,lootService,activeFixture,contextTargets,checkpointPending:lootCheckpoint.pending,lastLock,screenReturn,restoreFault,
      jump,vj,stance,hitFlash,noises:[...noises],time,sweepAt,lastNoise,crouch,shoulder,harvestTarget,harvestRecovery,foodTrace:[...foodTrace]};
    // writeWorld already rolls back its own device application on failure. It must
    // succeed before we detach the current runner or touch the survivor session.
    if(!worldApplied)applyRestoreWorld(prepared.save.world,before);
    runner=null;restoreFault=false;
    try{commitLoaded(prepared,nextMobs);}catch(error){
      const failures=[];
      // Only the candidate reservation may be released during rollback.
      if(runner&&runner!==old.runner)runner.cancel();runner=null;
      try{config.writeWorld(before);if(JSON.stringify(config.readWorld())!==JSON.stringify(before))throw Error('District snapshot mismatch');}catch(e){failures.push('district: '+e.message);}
      try{commitLoaded(old,old.mobs,{previous:old});}catch(e){failures.push('runtime: '+e.message);}
      // Even if presentation rollback throws, restore the original authoritative
      // references and prevent ticking or overwriting a save in an uncertain world.
      s=old.state;runner=old.runner;lootService=old.lootService;quarantine=old.quarantine;mode=old.save.mode;
      mobs=old.mobs;pos=[...old.save.player.pos];yaw=old.save.player.yaw;pitch=old.save.player.pitch;first=old.save.player.first;
      started=old.started;memSave=old.memSave;autoElapsed=old.autoElapsed;developer=old.developer;phase=old.phase;
      activeFixture=old.activeFixture;contextTargets=old.contextTargets;lootCheckpoint.reset();if(old.checkpointPending)lootCheckpoint.mark();
      restoreFault=old.restoreFault||failures.length>0;
      if(failures.length)throw Error(error.message+'; runtime rollback incomplete; simulation and save disabled: '+failures.join('; '));
      throw error;
    }
    // Commit point: the new runner, inventory, district and presentation succeeded.
    // Release exactly the previous action, not the new runner.
    old.runner?.cancel();restoreFault=false;
    // Clear transient actor trail presentation after commit. Wildlife logical
    // state has already participated in the district transaction.
    try{config.actorReset?.();}catch(e){console.error('Post-restore ambient reset failed',e);}
    try{notify('Survival game restored (schema 4)'+(quarantine.items.length?' · '+quarantine.items.length+' unavailable item record(s) quarantined':''));}catch(e){console.error('Post-restore notification failed',e);}
  }
  function commitLoaded(prepared,nextMobs,{previous=null}={}){
    const value=prepared.save,next=prepared.state;effects.clear();
    unmountInfected();mobs=nextMobs;mode=value.mode;s=next;quarantine=prepared.quarantine??{items:[],ownership:{},containers:[],equipment:{},hotbar:[]};autoElapsed=0;bindWorld(previous);pos=[...value.player.pos];
    yaw=value.player.yaw;pitch=previous?value.player.pitch:clamp(value.player.pitch,-1.45,1.45);first=value.player.first;hero.setFirstPerson(first);heroHeadHidden=first;
    jump=vj=stance=hitFlash=0;noises=[];time=sweepAt=lastNoise=0;started=true;actors.visible=true;
    if(previous){
      ({jump,vj,stance,hitFlash,noises,time,sweepAt,lastNoise,crouch,shoulder,harvestTarget,harvestRecovery,lastLock,screenReturn,developer}=previous);
      foodTrace.splice(0,foodTrace.length,...previous.foodTrace);started=previous.started;autoElapsed=previous.autoElapsed;memSave=previous.memSave;
    }
    resetMotion();refreshGear();syncLoot();
    if(previous){
      if(previous.phase==='main'){actors.visible=false;config.mainView();}else config.enterWalk(pos,yaw,pitch);
      setPhase(previous.phase,{rollback:true});config.enableAudio(settings.audio);
      // setPhase resets presentation in menus, never the retained runner.
      harvestTarget=previous.harvestTarget;harvestRecovery=previous.harvestRecovery;lastLock=previous.lastLock;screenReturn=previous.screenReturn;
      return;
    }
    config.enterWalk(pos,yaw,pitch);setPhase('play');config.enableAudio(settings.audio);memSave=value;
  }
  function save(kind='manual'){
    if(restoreFault){notify('Save disabled after incomplete restore rollback. Keep the original export and reload.');return false;}
    if(!started||s.health<=0)return false;
    try{const result=journal.write(snapshot());if(result.value)memSave=result.value;if(result.ok){lootCheckpoint.reset();autoElapsed=0;}if(kind==='manual'||!result.ok)notify(result.ok?'Game saved · schema 4':'Storage failed: '+result.reason+'. Export to keep a copy.');return result.ok;}catch(e){notify('Save rejected: '+e.message);return false;}
  }
  function download(){
    try{const value=!restoreFault&&started&&s.health>0?validateSave(snapshot()):memSave??readSaved()?.value;
    if(!value){notify('Start a game before exporting a save.');return;}
    const url=URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
    const a=document.createElement('a');a.href=url;a.download='Project_Z_Hillview_Save_v4.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch(e){notify('Export rejected: '+e.message);}
  }
  function restore(value){
    const at=performance.now();try{load(value);}catch(e){config.onRestoreTiming?.(performance.now()-at,false);notify(e.message);return false;}config.onRestoreTiming?.(performance.now()-at,true);
    // Read-only acceptance checkpoint before pointer lock and subsequent ticks.
    if(config.onRestoreCommitted)try{config.onRestoreCommitted(snapshot());}catch(e){console.error('Restore checkpoint observer failed',e);}
    try{config.lock();}catch(e){console.error('Post-restore pointer lock failed',e);}return true;
  }
  function importDistrict(v){
    if(attack||attackReservation)throw Error('Finish or cancel the current attack before restoring.');
    const before=config.readWorld();validateDistrict(v,before);
    const next=initialSurvival(world.loot,{schema:1,seed:settings.lootSeed,scarcity:settings.lootScarcity});
    applyRestoreWorld(v,before);let prepared,nextMobs;
    try{nextMobs=makePopulation('story');prepared=prepareSave(captureSave({mode:'story',world:v,player:{pos:[...home],yaw:Math.PI/2,pitch:-.08,first:false},survival:next,infected:nextMobs.map(m=>m.snapshot())}),world.loot,before);}
    catch(e){try{config.writeWorld(before);if(JSON.stringify(config.readWorld())!==JSON.stringify(before))throw Error('District snapshot mismatch');}catch(r){restoreFault=true;throw Error(e.message+'; district rollback incomplete; simulation and save disabled: '+r.message);}throw e;}
    commitTransaction(prepared,nextMobs,before,{worldApplied:true});save('auto');config.lock();notify('Legacy district state imported into a new survival game');
  }
  function newGame(next){
    const priorFault=restoreFault;restoreFault=false;try{resetRun(next);}catch(e){restoreFault=priorFault;throw e;}save('auto');
  }
  function recoverPrevious(){const previous=journal.previous();if(previous&&restore(previous.value))notify('Previous valid save restored · schema 4');}

  const setActions=entries=>nodes.actions.replaceChildren(...entries.map(([label,action])=>button(label,action)));
  function main(){
    actors.visible=false;config.mainView();setPhase('main');
  }
  function returnPhase(){setPhase(['settings','controls','credits'].includes(phase)?screenReturn:started?'pause':'main');}
  function resume(){if(restoreFault){notify('Restore rollback incomplete; reload and use the original save.');return;}setPhase('play');config.lock();}
  function drawScreen(){
    if(phase!=='inventory'){nodes.side.replaceChildren();nodes.actions.dataset.inventory='false';}
    nodes.screen.dataset.page=phase;
    const headings={
      main:['SURVIVAL EDITION','Hillview','The evacuation is over. The streets are quiet. From an apartment in Hillview, find supplies and make it back before the district notices you.'],
      pause:['PROJECT Z / HILLVIEW','Paused',''],
      inventory:['SURVIVOR','Inventory',''],
      settings:['PROJECT Z / HILLVIEW','Settings',''],
      controls:['PROJECT Z / HILLVIEW','Controls','Click the scene to capture the mouse. Press Escape to pause.'],
      credits:['PROJECT Z / HILLVIEW','Credits','The Hillview district comes from the supplied Project Z build. Survival systems and clothing meshes were created for this edition. Faces adapt CC0 MakeHuman Community assets and CC0 skin maps by Mindfront and MargaretToigo.'],
      map:['KALDRAN / VEYRA ISLAND','Hillview district','District orientation and supply locations.'],
      dead:['HILLVIEW','You did not return','Start a new run or continue from your last save.'],
    };
    const [tag,title,copyText]=headings[phase]??headings.main;
    text(nodes.eyebrow,tag);text(nodes.title,title);text(nodes.prose,copyText);nodes.prose.hidden=!copyText;
    const menuSave=['main','pause','dead'].includes(phase),saved=menuSave?readSaved():null,last=menuSave?(memSave??saved?.value):null,previous=menuSave?journal.previous():null;
    if(menuSave){const rejected=Object.entries(journal.audit());if(rejected.length){nodes.prose.hidden=false;nodes.prose.textContent=[copyText,'Save journal: '+rejected.map(([key,reason])=>key+' — '+reason).join('; ')+'. Invalid stored records were not loaded. Export a valid backup before replacing them.'].filter(Boolean).join(' ');}}
    const cont=[saved?.key===BACKUP_KEY&&!memSave?'Recover Previous Save':'Continue',()=>restore(memSave??readSaved()?.value)];
    const recovery=previous&&saved?.key!==BACKUP_KEY?[['Restore Previous Save',recoverPrevious]]:[];
    const extra=[['Settings',()=>setPhase('settings')],['Controls',()=>setPhase('controls')],['Credits',()=>setPhase('credits')]];
    if(phase==='main'){
      setActions([['New Game',()=>newGame('story')],...(last?[cont]:[]),['Free Exploration',()=>newGame('free')],...recovery,...(storageRead(DISTRICT_KEY)?[['Import Legacy District',()=>{try{importDistrict(storageRead(DISTRICT_KEY));}catch(e){notify(e.message);}}]]:[]),...extra,...(last?[['Export Save',download]]:[]),['Import Save',()=>$('svImport').click()]]);
    }else if(phase==='pause'){
      setActions([['Resume',resume],['Inventory',()=>setPhase('inventory')],['Save Game',()=>save()],
        ...(last?[['Load Game',()=>restore(memSave??readSaved()?.value)]]:[]),...recovery,['Export Save',download],['Import Save',()=>$('svImport').click()],
        ...extra.slice(0,2),['Developer Mode',()=>setDeveloper(true)],['Main Menu',main]]);
      if(quarantine?.items.length){const note=document.createElement('p');note.textContent=quarantine.items.length+' unavailable item record(s) preserved in save quarantine. Export to keep a copy.';nodes.side.append(note);}
    }else if(phase==='dead'){
      setActions([['Restart',()=>newGame(mode)],...(last?[cont]:[]),['Main Menu',main]]);
    }else if(phase==='inventory'){
      drawInventory();if(nodes.actions.dataset.inventory!=='true'){setActions([['Resume [Esc]',resume],['Pause Menu',()=>setPhase('pause')]]);nodes.actions.dataset.inventory='true';}
    }else if(phase==='settings'){
      const select=(label,k,values)=>{
        const wrap=document.createElement('label');wrap.append(label);
        const el=document.createElement('select');
        for(const [v,name] of values){const o=new Option(name,v);el.append(o);}
        el.value=String(settings[k]);el.onchange=()=>{
          settings[k]=['audio','inventoryPause'].includes(k)?el.value==='true':k==='cameraShake'?Number(el.value):el.value;store(SETTINGS,settings);
          if(k==='quality')config.applyQuality(el.value);
          if(k==='audio')config.enableAudio(settings.audio);
          if(k==='population'||k==='lootScarcity')notify('Setting applies to the next new game.');
        };
        wrap.append(el);nodes.side.append(wrap);
      };
      select('Graphics','quality',[['low','Low'],['medium','Medium'],['high','High'],['ultra','Ultra']]);
      select('Infected population','population',Object.keys(COUNTS).map(v=>[v,v[0].toUpperCase()+v.slice(1)]));
      select('Sound','audio',[['true','On'],['false','Off']]);
      select('Ranged aim toggle','rangedAim',[['mouse','Right mouse'],['KeyQ','Q']]);
      select('Ranged fire','rangedFire',[['mouse','Left mouse'],['KeyT','T']]);
      select('Ranged reload','rangedReload',[['KeyR','R'],['KeyY','Y']]);
      select('Camera impact feedback','cameraShake',[['1','Normal'],['0.5','Reduced'],['0','Off']]);
      select('Pause survival while inventory open','inventoryPause',[['true','Pause (default)'],['false','Live survival']]);
      select('Loot scarcity (new game)','lootScarcity',[['scarce','Scarce'],['normal','Normal'],['abundant','Abundant']]);
      const seedLabel=document.createElement('label');seedLabel.textContent='Loot world seed (new game)';const seedInput=document.createElement('input');seedInput.type='number';seedInput.min='0';seedInput.max='4294967295';seedInput.step='1';seedInput.value=settings.lootSeed;seedInput.onchange=()=>{const v=Number(seedInput.value);if(seedInput.value!==''&&Number.isSafeInteger(v)&&v>=0&&v<=0xffffffff){settings.lootSeed=v;store(SETTINGS,settings);}else seedInput.value=settings.lootSeed;};seedLabel.append(seedInput);nodes.side.append(seedLabel);
      const label=document.createElement('label');label.textContent='Mouse sensitivity';
      const input=document.createElement('input');input.type='range';input.min='.4';input.max='2.2';input.step='.1';input.value=settings.sensitivity;
      input.oninput=()=>{settings.sensitivity=Number(input.value);store(SETTINGS,settings);};label.append(input);nodes.side.append(label);
      setActions([['Back',returnPhase]]);
    }else if(phase==='controls'){
      const p=document.createElement('dl');
      for(const row of [['W / A / S / D','Move'],['Alt / Shift / Alt+Shift / Ctrl / Space',motionV2?'Jog / sprint / run / crouch / jump':'Jog / sprint / sprint / crouch / jump'],['Mouse / E','Look / pick up / equip / interact'],
        ['Left / Right mouse',motionV2?'Swing / shove · Shift+left mouse: heavy crowbar strike':'Swing / shove (ranged: fire / toggle aim by default)'],['R','Reload equipped ranged weapon (configurable)'],['F7','Free exploration debug: cycle ranged test kit'],['I (or Tab) / 1–8','Inventory / quick slots'],['X','Cancel item action or attack'],['F9 / F10','Free exploration: combat debug / place test target'],['C / V','Camera / shoulder'],
        ['F / M','Flashlight / map'],['Escape / F3','Pause / developer mode'],['F8','Free debug: cosmetic test modules / developer: loot and vegetation inspectors'],['F6','Developer: read-only weapon inspector'],['F7','Developer: read-only medical inspector']]){
        const dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=row[0];dd.textContent=row[1];p.append(dt,dd);
      }
      nodes.side.append(p);setActions([['Back',returnPhase]]);
    }else if(phase==='map'){
      drawMap();setActions([['Resume',resume],['Pause Menu',()=>setPhase('pause')]]);
    }else{
      const p=document.createElement('p');p.textContent='Three.js r170 · bundled Rapier · WebGL2 · procedural Web Audio';nodes.side.append(p);
      setActions([['Back',returnPhase]]);
    }
  }

  function protectLastPack(){
    return mode==='story'&&!s.completed&&s.inventoryEngine.carried()
      .filter(i=>i.definitionId==='PZ-MED-001'&&s.inventoryEngine.canUse(i.instanceId))
      .reduce((total,i)=>total+i.quantity,0)<=1;
  }
  function canStartFoodAction(){
    if((phase!=='play'&&phase!=='inventory')||developer||attack||jump>.025||vj>0||
        combat.cooldown>1e-8||ranged.cooldown>1e-8)return {ok:false,reason:'Wait until you are grounded and out of combat'};
    return {ok:true};
  }
  const plantTools=createVegetationTools({harvest:{placement:output=>config.harvestPlacement?.(output,{pos:[...pos],yaw,pitch,nextDrop:s.nextDrop})},getState:()=>s.vegetation,setState:v=>{s.vegetation=v;},inspect:aim=>config.inspectVegetation?.(aim)});
  const toolAdapter=composeToolAdapters(config.environmentTools,plantTools);
  function vegetationPrompt(aim){
    if(!aim||aim.kind!=='vegetationInspect')return null;
    const e=s.inventoryEngine,id=e.equipment().primaryHand,held=id?e.get(id):null;
    return plantView({snapshot:s.vegetation,id:aim.id,registry,describe:tool=>plantTools.describe(aim,tool),held,reachable:true,usable:!!held&&e.canUse(id),contact:!!held&&lastLock&&s.health>0&&jump<=.025&&vj<=0&&combat.cooldown<=1e-8&&ranged.cooldown<=1e-8&&harvestContactEligible(aim.point,pos,weaponEquipment.contactSpan(id)),stamina:s.stamina,busy:!!runner.active||!!attack,active:harvestTarget?.targetId===aim.id?runner.active:null});
  }
  function makeRunner(){return new ActionRunner(s.inventoryEngine,createItemActions(registry),{
    gameMinute:()=>{const c=config.readWorld().slots.worldClock;return c.day*1440+Math.floor(c.elapsed/60);},
    canWeaponAttack:(p,w)=>w.execution==='ranged'?canRanged(p.id):canSwing('swing',crowbarStrikeProfile(p,w),p.id),
    weaponAttack:p=>s.inventoryEngine.get(p.id)?.state.ranged?fireRanged(p.id):swing('swing',crowbarStrikeProfile(p,registry.require(s.inventoryEngine.get(p.id).definitionId).components.weapon),p.id),
    canReload:p=>!interactive()||!lastLock||attack||combat.cooldown>1e-8||ranged.cooldown>1e-8?{ok:false,reason:'Reload unavailable during recovery or inactive input'}:{ok:true},
    canWeaponShove:()=>canSwing('shove'),weaponShove:()=>swing('shove'),
    canUseTool:p=>{if(!interactive()||attack||s.inventoryEngine.equipment().primaryHand!==p.id)return {ok:false,reason:'Equip the required tool in your primary hand'};if(isVegetationTool(p)){const i=s.inventoryEngine.get(p.id);if(!lastLock||!s.health||jump>.025||vj>0||combat.cooldown>1e-8||ranged.cooldown>1e-8||!i||i.revision!==p.itemRevision||i.definitionId!==p.toolDefinitionId||i.condition<=0||!s.inventoryEngine.canUse(p.id))return {ok:false,reason:'Plant action interrupted or tool changed'};}const v=toolAdapter.validate(p,config.aimWorld());if(v.ok&&isVegetationTool(p)){if(s.stamina<v.target.stamina)return {ok:false,reason:'Insufficient stamina'};if(!harvestContactEligible(v.target.point,pos,weaponEquipment.contactSpan(p.id)))return {ok:false,reason:'Approach the plant and aim at a reachable contact height'};if(harvestTarget?.instanceId===p.id&&harvestTarget.targetId===p.targetId&&harvestTarget.serial===p.eventSerial)harvestTarget.point=[...v.target.point];}return v;},
    toolDuration:p=>toolAdapter.describe(config.aimWorld(),p.toolDefinitionId)?.seconds??0,
    useTool:p=>{const aim=config.aimWorld(),contact=config.toolContact?.(aim);const r=commitToolAction({engine:s.inventoryEngine,registry,p,adapter:toolAdapter,aim,rain:directRain()});if(r.ok){if(r.harvestLocation?.kind==='world')s.nextDrop=Math.max(s.nextDrop,1+Number(r.harvestLocation.id.slice(5)));if(r.vegetation){s.stamina=Math.max(0,s.stamina-r.staminaCost);harvestFeedback.confirmed(p,r,s.vegetation,[pos[0],pos[1]+1.2,pos[2]]);}else{emit(10);if(Array.isArray(r.point)){const id='tool-'+(++fxSerial);const point=contact?.position??r.point;impactFX.emit({id,material:r.material,position:point,normal:contact?.normal,sourceItemInstance:p.id});if(r.condition===0)fxSound('broken',id+':broken',point,p.id);}}config.shadow();}return r;},
    canReach:id=>nearby().some(e=>e.instanceId===id),
    pickup:p=>{const e=nearby().find(e=>e.instanceId===p.id);return e?pickup(e,p):{ok:false,reason:'Item out of reach'};},
    drop:p=>{const i=s.inventoryEngine.get(p.id);return i?dropInstance(i,!!p.preferSurface):{ok:false,reason:'Item unavailable'};},
    canTransfer:p=>{const e=s.inventoryEngine,l=e.location(p.id),f=activeFixture;const reachable=f&&(f.worldBag?nearby().some(x=>x.instanceId===f.worldBag):nearby().some(x=>x.id===f.id))&&['accessible','damaged'].includes(fixtureStatus(f));const local=loc=>loc?.kind==='player'||loc?.kind==='container'&&(loc.id.startsWith('player:')||e.canUse(e.container(loc.id)?.ownerItemId)||reachable&&loc.id===f.id);if(!l||!local(l)||!local(p.destination)||!e.accessible(p.id))return {ok:false,reason:'Storage not accessible'};return {ok:true};},
    canAccessContainer:p=>nearby().some(x=>x.id===p.containerId),
    open:p=>{const f=nearby().find(x=>x.kind==='fixture'&&x.id===p.containerId);if(!f)return {ok:false,reason:'Container out of reach'};return openFixture(f);},
    close:p=>{if(activeFixture?.id!==p.containerId)return {ok:false,reason:'Container not open'};const f=activeFixture;closeFixture();f.opener?.open(false);return {ok:true};},
    survivor:()=>s,
    waterSources:s.waterSources,canReachSource:id=>!!waterTarget(id),preparationTarget,
    allowTreatment:()=>protectLastPack()
      ?{ok:false,reason:'Keep the last medical pack for the apartment.'}:{ok:true},
    canStartMedicalAction:canStartFoodAction,
    canStartFoodAction
  });}
  function runAction(id,p){if(restoreFault)return {ok:false,reason:'Restore rollback incomplete; reload before acting'};if(attack){notify('Finish the current attack first');return {ok:false,reason:'Attack active'};}if(runner.active){notify('Another item action is active. Press X to cancel.');return {ok:false,reason:'Action active'};}
    const incoming=id==='transfer'&&!s.inventoryEngine.canUse(p.id)?s.inventoryEngine.get(p.id):null;
    const timed=isFoodAction(id)||['recharge','repair','maintain'].includes(id);if(timed&&phase==='inventory'){const check=runner.available(id,p);if(!check.ok){notify(check.reason);return check;}closeFixture();}const r=runner.start(id,p);if(!r.ok){notify(r.reason);return r;}if(r.pending){const food=isFoodAction(id)?FOOD_ACTIONS[id]:null;
    clearHarvestPose();
    if(id==='useTool'&&isVegetationTool(p)){const t=plantTools.describe(config.aimWorld(),p.toolDefinitionId);if(t?.key===p.targetId&&t.eventSerial===p.eventSerial&&Array.isArray(t.point)&&t.point.every(Number.isFinite)){harvestTarget={instanceId:p.id,targetId:p.targetId,serial:p.eventSerial,point:[...t.point],kind:t.harvest?.kind==='claim'?'claim':t.harvest?.kind==='collect'?'collect':p.toolDefinitionId==='PZ-WEAPON-011'?'bamboo':'chop'};ranged.clearAim();}}
    if(food){ranged.clearAim();rememberFood({event:'start',id,instanceId:p.id,amount:p.amount??null});}
    if(food)nodes.feedback.textContent='';else notify((harvestTarget?({chop:'Chop wood',bamboo:'Cut bamboo',claim:'Claim cut resource',collect:'Gather wood'}[harvestTarget.kind]):id)+' · X to cancel');if(phase==='inventory')resume();}else{if(incoming&&r.transferred>0&&s.inventoryEngine.canUse(r.instanceId??incoming.instanceId))markAcquired(incoming);refreshGear();if(!['open','close','drop','pickup'].includes(id))notify(id+' complete');if(phase==='inventory')inventoryUI?.invalidate();}return r;
  }
  function itemAction(id){const i=s.inventoryEngine.first(id);if(i)defaultAction(i);else notify('Item unavailable');}
  function defaultAction(i){const e=s.inventoryEngine,d=registry.require(i.definitionId),gear=e.equipment(),slot=EQUIPMENT_SLOTS.find(k=>gear[k]===i.instanceId);if(d.equipSlots.length){if(d.components.weapon&&['back','leftHip','rightHip'].includes(slot))return runAction('equip',{id:i.instanceId,slot:'primaryHand'});return runAction(slot?'unequip':'equip',slot?{slot}:{id:i.instanceId,slot:d.equipSlots[0]});}if(d.components.battery){const lamp=e.get(gear.primaryHand)?.state.power?e.get(gear.primaryHand):e.first('flashlight');if(!lamp){notify('No flashlight available');return {ok:false,reason:'No flashlight available'};}return runAction('recharge',{id:lamp.instanceId,batteryId:i.instanceId});}if(d.components.medical?.action){
      const options=medicalOptions(s,i,d),selected=options.find(o=>runner.available(o.id,o.params).ok)??options[0];
      if(selected)return runAction(selected.id,selected.params);
      return {ok:false,reason:'No compatible injury. Inspect treatment options in inventory.'};
    }
    const n=nutritionFor(i,d),amount=nutritionPortion(i,d);
    if(n&&amount>0&&(n.kind==='drink'||foodReady(i,d)))return runAction(n.kind==='drink'?'drink':'consume',{id:i.instanceId,amount});
    if(n&&amount>0&&!foodReady(i,d))return {ok:false,reason:n.preparation==='cook'?'Cooking is unavailable':'Use a can opener at the kitchen worktop'};const r=runner.start('inspect',{id:i.instanceId});notify(r.ok?d.name+' · '+i.condition+'% condition':r.reason);return r;}
  function hotkey(index){const i=s.hotbar.resolve(index);if(i?.state.weapon&&i.condition<=0)notify('Weapon broken · repair or replace');else if(i){const r=defaultAction(i);if(r?.ok===false)notify(r.reason);}else notify('Quick slot '+(index+1)+' is empty or inaccessible');}
  let lastInventoryCharge=-1,lastInventoryMedical='';let hotbarSignature='';const quickHud=document.createElement('div');quickHud.id='svQuickHud';nodes.hud.append(quickHud);
  function hotLabel(index){const i=s.hotbar.resolve(index);if(!i)return `${index+1} · ${s.hotbar.slots[index]?'Unavailable':'Empty'}`;const d=registry.require(i.definitionId),gear=s.inventoryEngine.equipment(),assigned=s.hotbar.slots[index];const quantity=assigned.kind==='definition'?s.inventoryEngine.carried().filter(x=>x.definitionId===i.definitionId&&s.inventoryEngine.canUse(x.instanceId)&&(!isVessel(d)||x.state.liquid.amountMl>0)).reduce((n,x)=>n+x.quantity,0):i.quantity;return `${index+1} · ${d.name} ×${quantity}${i.state.power?' · '+Math.ceil(i.state.power.charge)+'%':d.durability.enabled?' · '+(i.state.weapon?conditionStage(i.condition)+' '+i.condition.toFixed(1):Math.round(i.condition))+'%':''}${i.state.ranged?' · '+i.state.ranged.loaded+'/'+d.components.ranged.capacity:''}${EQUIPMENT_SLOTS.some(k=>gear[k]===i.instanceId)?' •':''}`;}
  function updateQuickHud(){
    const active=runner.active,charge=Math.ceil(s.charge),binding=s.hotbar.revision;
    if(hudNeedsQuickUpdate||charge!==hudCharge||binding!==hudBindingRevision){
      hudNeedsQuickUpdate=false;hudCharge=charge;hudBindingRevision=binding;
      const labels=Array.from({length:8},(_,k)=>hotLabel(k)),signature=labels.join('|');
      if(signature!==hotbarSignature){
        hotbarSignature=signature;
        quickHud.replaceChildren(...labels.map(v=>{const n=document.createElement('span');n.textContent=v;return n;}));
      }
    }
    const progress=$('svActionProgress');progress.hidden=!active;
    if(active){
      text(progress.firstElementChild,(isFoodAction(active.id)?FOOD_ACTIONS[active.id].label:harvestTarget?({chop:'Chop wood',bamboo:'Cut bamboo',claim:'Claim cut resource',collect:'Gather wood'}[harvestTarget.kind]):active.id)+(harvestTarget?' · '+Math.max(0,active.remaining).toFixed(1)+' s':'')+' · X to cancel');
      progress.lastElementChild.value=Math.min(1,Math.max(0,1-active.remaining/active.duration));
    }
  }
  function drop(id){const i=s.inventoryEngine.first(id);if(i)runAction('drop',{id:i.instanceId});}
  function drawInventory(){
    if(!inventoryUI)nodes.side.replaceChildren();
    if(!inventoryUI)inventoryUI=createInventoryUI(nodes.side,{
      engine:()=>s.inventoryEngine,registry,hotbar:()=>s.hotbar,action:runAction,defaultAction,
      nearby,fixtureStatus,external:()=>activeFixture,
      preparationInput, foodMinute:()=>s.nutrition.activeMinutes,
      medical:()=>medicalReadout(s),medicalFullHealth:()=>s.health===100,medicalSupplyProtected:protectLastPack,
      medicalOptions:i=>medicalOptions(s,i,registry.require(i.definitionId)),
      waterTarget:()=>{const source=waterTarget();return source?{id:source.id,label:source.label,amount:s.waterSources.amount(source.id)}:null;},
      available:(id,p)=>runner.available(id,p),
      openBag:id=>{const entry=nearby().find(x=>x.instanceId===id);if(entry)openWorldBag(entry);},
      closeExternal:()=>{if(activeFixture&&!activeFixture.worldBag)runAction('close',{containerId:activeFixture.id});else closeFixture();inventoryUI?.invalidate();},
      assignHotbar:(k,id,definition=false)=>restoreFault?{ok:false,reason:'Restore rollback incomplete'}:s.hotbar.assign(k,id,{definition}),clearHotbar:k=>restoreFault?{ok:false,reason:'Restore rollback incomplete'}:s.hotbar.clear(k)
    });
    if(nodes.side.childElementCount!==1||nodes.side.firstElementChild!==inventoryUI.root)nodes.side.replaceChildren(inventoryUI.root);
    inventoryUI.open();
  }
  function drawMap(){
    const map=document.createElement('div');map.className='sv-map';
    const marks=[['Apartment',home],['Pharmacy',world.pharmacy],['Bakery',world.bakery],['You',pos]];
    for(const [label,p] of marks){
      const m=document.createElement('span');m.textContent=label;m.dataset.map=label;
      m.style.left=clamp(50+(p[0]-50)*2,7,86)+'%';m.style.top=clamp(49+(p[2]+65)*1.3,10,91)+'%';map.append(m);
    }
    nodes.side.append(map);
  }
  $('svImport').onchange=async e=>{
    const f=e.target.files[0];e.target.value='';if(!f)return;
    try{
      if(f.size>6_000_000)throw new Error('Save is too large');
      const v=JSON.parse(await f.text());
      if(v.schema===1){
        importDistrict(v);
      }else if(restore(v))save('auto');
    }catch(error){notify(error.message);}
  };

  function lootCandidate(){contextTargets=nearby();return chooseInteractionTarget(contextTargets);}
  function pickup(item,options={}){const i=s.inventoryEngine.get(item.instanceId);if(!i||!nearby().some(e=>e.kind==='item'&&e.instanceId===i.instanceId)){notify('Item is out of reach.');return {ok:false,reason:'Item out of reach'};}const engine=s.inventoryEngine,dest=options.destination;const destinationValid=dest?.kind==='player'||dest?.kind==='container'&&(dest.id.startsWith('player:')||engine.canUse(engine.container(dest.id)?.ownerItemId));if(dest&&!destinationValid)return {ok:false,reason:'Pickup destination inaccessible'};const r=dest?engine.transferItem(i.instanceId,i.quantity,dest,{partial:true}):engine.pickupItem(i.instanceId,i.quantity,{partial:true});if(!r.ok){notify(r.reason);return r;}markAcquired(i);spot=null;text(nodes.near,'');syncLoot();refreshGear();emit(3);notify('Picked up '+nameOf(item.item)+' ×'+r.transferred);if(['medicine','food','water'].includes(item.item))save('auto');return r;}
  function equipPicked(id){const e=s.inventoryEngine,i=e.get(id),d=i&&registry.require(i.definitionId);if(!i||i.quantity!==1||!e.canUse(id)||!d.equipSlots.length)return null;const slot=d.equipSlots[0];if(e.equipment()[slot]===id)return {ok:true};return runAction('equip',{id,slot});}
  function pickupAndEquip(id){const r=runAction('pickup',{id});if(!r.ok)return r;const exact=r.instanceId??id;const equipped=equipPicked(exact);if(equipped?.ok){notify('Picked up and equipped '+registry.require(s.inventoryEngine.get(exact).definitionId).name);}else if(equipped&&!equipped.ok)notify('Picked up; '+equipped.reason);return r;}
  function usePreparationTarget(target){
    const e=s.inventoryEngine,options=e.carried().filter(i=>e.canUse(i.instanceId)).map(i=>preparationInput(i,target)).filter(Boolean);
    const recipe=options.find(o=>runner.available('prepareFood',o.p).ok)??options[0];
    if(recipe)return runAction('prepareFood',recipe.p);
    notify('Carry sealed beans with a can opener, or a packaged ration.');
  }
  function useWaterTarget(target){
    const e=s.inventoryEngine;
    for(const i of e.carried()){
      const d=registry.require(i.definitionId);
      if(!isReusable(d)||!e.canUse(i.instanceId))continue;
      const amount=Math.min(s.waterSources.amount(target.id),d.components.liquid.capacityMl-i.state.liquid.amountMl);
      const p={id:i.instanceId,sourceId:target.id,amount};
      if(runner.available('fill',p).ok)return runAction('fill',p);
    }
    notify('No compatible open vessel or water remains.');
  }
  function interact(){if(restoreFault)return {ok:false,reason:'Restore rollback incomplete; reload before acting'};if(attack||runner.active){notify('Finish or cancel the current action');return {ok:false,reason:'Action active'};}const item=lootCandidate();let aim=config.aimWorld();if(aim?.kind==='vegetationInspect'){if(item)aim=null;else{const id=s.inventoryEngine.equipment().primaryHand,i=id&&s.inventoryEngine.get(id),t=i&&plantTools.describe(aim,i.definitionId);if(t&&t.remaining>0)return runAction('useTool',{id,capability:t.capabilities[0],targetId:t.key,targetRevision:t.revision,eventSerial:t.eventSerial,toolDefinitionId:i.definitionId,itemRevision:i.revision});const r=config.inspectVegetation?.(aim)??{ok:false,reason:'Plant inspection unavailable'};notify(r.ok?vegetationPrompt(aim)?.reason??r.message:r.reason);return r;}}if(item?.kind==='item'&&(!aim||item.aimOffset<=.24&&item.aimDot>0||item.score<=.65)){return pickupAndEquip(item.instanceId);}if(aim&&(!item||item.score>.65)){const target=config.environmentTools?.describe(aim);if(target?.locked){const id=s.inventoryEngine.equipment().primaryHand,i=id&&s.inventoryEngine.get(id),caps=(i&&registry.require(i.definitionId).components.tool?.capabilities)??[],capability=target.capabilities.find(c=>caps.includes(c));if(!capability||i.condition<=0){notify('Locked · usable compatible tool required');return {ok:false,reason:'Required tool unavailable'};}const r=runAction('useTool',{id,capability,targetId:target.key});if(r.pending)notify(target.label+' · '+r.duration.toFixed(2)+'s · X cancels');return r;}if(config.tryWorld(aim,false)){emit(10);if(motionV2)interactionPose=.42;}return;}if(item){if(item.kind==='fixture')return runAction('open',{containerId:item.id});
    if(item.kind==='preparation')return usePreparationTarget(item);
    if(item.kind==='waterSource')return useWaterTarget(item);
    return pickupAndEquip(item.instanceId);}notify('Get closer and face an item or door.');}
  function inventoryInteract(){const id=inventoryUI?.selected,e=s.inventoryEngine,i=id&&e.get(id);if(!i){notify('Select an item first.');return;}if(e.location(id)?.kind==='world')return pickupAndEquip(id);if(e.canUse(id)){const d=registry.require(i.definitionId);if(d.equipSlots.length)return equipPicked(id);if(nutritionFor(i,d)||isVessel(d)||d.components.medical?.action){
    const result=defaultAction(i);if(result?.ok===false)notify(result.reason);return result;
  }notify('This item has no quick action.');return;}if(activeFixture&&e.location(id)?.id===activeFixture.id){const r=runAction('transfer',{id,quantity:i.quantity,destination:{kind:'player'},partial:true});if(r.ok)equipPicked(r.instanceId??id);return r;}notify('Item is inaccessible.');}

  function crowbarStrikeProfile(p,w){return motionV2&&p.heavy===true&&s.inventoryEngine.get(p.id)?.definitionId==='PZ-TOOL-001'?heavyCrowbarProfile(w):w;}
  function canSwing(kind,w,id=null){
    if(!interactive()||!lastLock||runner.active||attack)return {ok:false,reason:'Combat unavailable'};
    if(combat.cooldown>1e-9||ranged.cooldown>1e-9)return {ok:false,reason:'Attack recovery'};
    const e=s.inventoryEngine,i=id&&e.get(id),profile=kind==='shove'?SHOVE_PROFILE:w;
    if(kind==='swing'&&(!w||!['legacy-crowbar','melee'].includes(w.execution)||e.equipment().primaryHand!==id||!i||i.condition<=0||!e.canUse(id)))return {ok:false,reason:'Equip a usable melee weapon'};
    const factor=i?conditionFactor(registry,i):1,cost=meleeCost(profile,e.encumbrance().ratio,factor);
    if(s.stamina<cost)return {ok:false,reason:'Not enough stamina'};
    return {ok:true};
  }
  function swing(kind,w,id=null){
    const v=canSwing(kind,w,id);if(!v.ok)return v;
    const e=s.inventoryEngine,i=id&&e.get(id);if(gearDirty)refreshGear();
    const span=id?weaponEquipment.contactSpan(id):0;if(id&&span===null)return {ok:false,reason:'Weapon contact socket unavailable'};
    const token=e.reserve(id?[id]:[]);if(!token)return {ok:false,reason:'Equipment busy'};
    const r=combat.start({kind,sourceItemInstance:id,profile:kind==='shove'?SHOVE_PROFILE:w,position:[pos[0],pos[1]+jump,pos[2]],yaw,condition:i?conditionFactor(registry,i):1,stamina:s.stamina,ratio:e.encumbrance().ratio,socketSpan:span??0,crouch});
    if(!r.ok){e.release(token);return r;}attackReservation={engine:e,token};attack=combat.active;s.stamina=Math.max(0,s.stamina-r.cost);return r;
  }
  // Only verified unroofed positions count as direct rain exposure.
  function directRain(){const rain=world.weather()?.rain??0;if(!world.combatSweep||!Number.isFinite(rain)||rain<=0)return 0;const a=[pos[0],pos[1]+1.85,pos[2]],b=[a[0],a[1]+40,a[2]];return world.combatSweep(a,b,0).fraction>=.999?Math.min(1,rain):0;}
  function applyImpactWear(id,actionId,material){if(!id||!attackReservation)return;const {engine,token}=attackReservation,r=engine.applyWeaponImpact(token,id,actionId,{material,rain:directRain()});if(!r.ok){console.warn('Weapon wear rejected:',r.reason);return;}if(r.broken)notify('Weapon broken · repair or replace');return r;}
  function exposureStep(dt){exposureSample+=dt;if(exposureSample<1-1e-8)return;const elapsed=exposureSample;exposureSample=0;const e=s.inventoryEngine,id=e.equipment().primaryHand,i=e.get(id);if(id!==exposureId){exposureId=id;exposureSeconds=exposureRain=0;}if(!i?.state.weapon||i.condition<=0||attack||runner.active||!interactive())return;const rain=directRain();if(rain<=0)return;exposureSeconds+=elapsed;exposureRain+=rain*elapsed;if(exposureSeconds>=30){const r=e.exposeWeapon(id,exposureRain/exposureSeconds,exposureSeconds);exposureSeconds=exposureRain=0;if(r.ok&&r.broken)notify('Weapon broken · weather wear');}}
  function receiveCombatDamage(event,target){
    impactFX.emit({id:event.attackActionId+':'+event.targetId,material:target.material??'organic',position:[...event.position],normal:[...event.normal],sourceItemInstance:event.sourceItemInstance,amount:event.amount});
    const wear=event.kind==='swing'?applyImpactWear(event.sourceItemInstance,event.attackActionId,target.material??'organic'):null;
    if(wear?.broken)fxSound('broken',event.attackActionId+':broken',[...event.position],event.sourceItemInstance);
    if(target.fixture){target.fixture.hp=Math.max(0,target.fixture.hp-event.amount);debugSphere.material.color.setHex(target.fixture.hp?0xe27865:0x68736c);notify('Development target · '+target.fixture.hp.toFixed(1)+' HP'+(wear?.broken?' · Weapon broken':''));return;}
    const best=target.mob;if(!best||best.hp<=0)return;
    const hitYaw=event.kind==='ranged'?yaw:attack.yaw;const face=[-Math.sin(hitYaw),-Math.cos(hitYaw)];
    best.hp=Math.max(0,best.hp-event.amount);best.path=[];best.hitAt=0;best.stagger=time+.94;
    best.state=best.hp?'Stagger':'Dead';
    const next=world.walk(best.pos,best.pos[0]+face[0]*.32,best.pos[2]+face[1]*.32);
    if(next)best.pos=next;
    if(event.kind==='swing')effects.burst([event.position[0],best.pos[1],event.position[2]],face,{height:event.position[1]-best.pos[1],intensity:best.hp?.90:1.22});
    notify((best.hp?(event.kind==='shove'?'Infected pushed back':'Hit'):'Infected down')+(wear?.broken?' · Weapon broken':''));
  }
  function hurts(event){
    if(!acceptDamage(s,event).ok)return;
    if(isFoodAction(runner.active?.id)||harvestTarget&&runner.active?.id==='useTool')cancelItemAction('Action cancelled by hit',true);
    hitFlash=.85;config.sound('infectedContact');
    effects.burst(pos,[Math.sin(yaw),Math.cos(yaw)],{height:1.09,intensity:.46});
    if(!s.health)setPhase('dead');
  }
  function nearestNoise(m){
    const weather=world.weather(), maxAge=2.2;
    let strongest=0,result=null;
    for(let i=noises.length-1;i>=0;i--){
      const event=noises[i],age=time-event.time;if(age>maxAge)break;
      const d=distance(event.at,m.pos);if(d>=event.amount)continue;
      const occluded=!world.lineOfSight(m.pos,event.at);
      const score=event.amount*(occluded?.52:1)*(1-weather.rain*.27)-d-age*2;
      if(score>strongest){strongest=score;result=event.at;}
    }
    return result;
  }
  function think(m,d){
    const weather=world.weather();
    const range=(weather.night?14:26)*(1-weather.rain*.26)*(crouch?.68:1);
    const heading=((pos[0]-m.pos[0])*Math.sin(m.yaw)+(pos[2]-m.pos[2])*Math.cos(m.yaw))/Math.max(.01,d);
    const visible=d<range&&(d<2.1||heading>-.16)&&Math.abs(pos[1]-m.pos[1])<2.5&&world.lineOfSight(m.pos,pos);
    const heard=visible?null:nearestNoise(m);
    if(visible){
      m.memory=[...pos];m.clock=time+6.2;m.state='Pursue';m.signal=time+1;
    }else if(heard){
      m.memory=[...heard];m.clock=time+5;m.state='Investigate';
    }else if(m.memory&&time<m.clock){
      if(planar(m.pos,m.memory)<.76&&Math.abs(m.pos[1]-m.memory[1])<.4){
        const a=time*2.17+m.id*2.399;
        const q=world.spawn([m.pos[0]+Math.cos(a)*3.4,m.pos[1],m.pos[2]+Math.sin(a)*3.4]);
        m.memory=q??m.memory;m.state='Search';
      }
    }else{
      const signal=mobs.find(other=>other!==m&&other.signal>time&&other.memory&&distance(other.pos,m.pos)<6);
      if(signal){m.memory=[...signal.memory];m.clock=time+4;m.state='Suspicious';}
      else {
        const a=Math.floor(time/6+m.id*.19)*2.399+m.id;
        m.memory=world.spawn([m.home[0]+Math.cos(a)*4.4,m.home[1],m.home[2]+Math.sin(a)*4.4])??m.home;
        m.clock=time+2;m.state='Wander';
      }
    }
  }
  function infectedStep(dt){
    actorGrid.clear();
    for(const m of mobs){
      m.previous=m.pos;m.previousYaw=m.yaw;
      if(m.hp<=0)continue;
      const key=Math.floor(m.pos[0])+','+Math.floor(m.pos[2]);
      let cell=actorGrid.get(key);if(!cell){cell=[];actorGrid.set(key,cell);}cell.push(m);
    }
    let pathBudget=1, attackCount=mobs.filter(m=>m.attackUntil>time&&m.hp>0).length;
    for(const m of mobs){
      const d=distance(pos,m.pos);
      if(m.hp<=0){m.speed=0;continue;}if(d>67){if(config.distantSimulation){if(m.state!=='Dormant'){m.memory=null;m.path=[];m.hitAt=0;m.attackUntil=0;}advanceDistantInfected(m,dt,world.walk,{blocked:p=>mobs.some(q=>q!==m&&q.hp>0&&Math.abs(q.pos[1]-p[1])<.65&&planar(q.pos,p)<.52)});}m.state='Dormant';m.speed=0;continue;}m.farElapsed=0;
      if(m.hitAt&&time>=m.hitAt){
        m.hitAt=0;
        if(planar(m.pos,pos)<1.38&&Math.abs(m.pos[1]-pos[1])<.66&&clearLine(m.pos,pos,world.walk)){
          m.contactEvent=Object.freeze({serial:s.medical.damageSerial+1,at:medicalTick(s),
            source:'infected-contact',amount:16+(m.id%4),attackerId:m.id,region:'unknown'});
          hurts(m.contactEvent);
          if(!s.health)return;
        }
      }
      if(m.stagger>time){m.speed=0;continue;}
      if(m.attackUntil>time){m.state=m.hitAt?'Attack':'Recover';m.speed=0;continue;}
      if(d<1.24&&attackCount<2&&clearLine(m.pos,pos,world.walk)){
        m.yaw=Math.atan2(pos[0]-m.pos[0],pos[2]-m.pos[2]);m.hitAt=time+.47;m.attackUntil=time+1.55;
        m.state='Attack';m.speed=0;attackCount++;continue;
      }
      if(time>=m.decision){
        m.decision=time+(d<18?.32:.77)+(m.id%7)*.029;think(m,d);
      }
      if(!m.memory){m.speed=0;continue;}
      if(time>m.pathDelay&&pathBudget>0){
        m.pathDelay=time+(m.state==='Pursue'?.62:1.4)+(m.id%4)*.14;
        if(clearLine(m.pos,m.memory,world.walk))m.path=[m.memory];
        else if(d<35){
          const links=world.routeLinks(m.pos,m.memory);
          let route=null;
          if(links){
            const nearest=point=>links.reduce((best,item,i)=>distance(point,item)<distance(point,links[best])?i:best,0);
            const a=nearest(m.pos),b=nearest(m.memory);
            if(a!==b&&Math.abs(links[a][1]-m.pos[1])<.56){
              const active=links.slice(Math.min(a,b),Math.max(a,b)+1);
              if(b<a)active.reverse();
              const approach=pathAround(m.pos,active[0],world.walk,{budget:75});
              if(approach.length&&distance(approach.at(-1),active[0])<.3)route=[...approach,...active.slice(1),m.memory];
            }
          }
          m.path=route??pathAround(m.pos,m.memory,world.walk,{budget:105});
          pathBudget--;if(!m.path.length)m.pathDelay=Math.max(m.pathDelay,time+1.4);
        }
      }
      const next=m.path[0];
      if(!next){m.speed=0;continue;}
      const span=planar(m.pos,next);
      if(span<.21&&Math.abs(m.pos[1]-next[1])<.39){m.path.shift();m.speed=0;continue;}
      const delta=Math.min(span,dt*(m.state==='Pursue'?1.54:.76));
      let dx=(next[0]-m.pos[0])*delta/Math.max(.001,span),dz=(next[2]-m.pos[2])*delta/Math.max(.001,span);
      const cellX=Math.floor(m.pos[0]),cellZ=Math.floor(m.pos[2]);
      for(const u of NEAR)for(const v of NEAR)for(const other of actorGrid.get((cellX+u)+','+(cellZ+v))??[]){
        if(other===m||other.hp<=0||Math.abs(other.pos[1]-m.pos[1])>.65)continue;
        const sep=planar(other.pos,m.pos);
        if(sep<.57&&sep>.001){dx+=(m.pos[0]-other.pos[0])/sep*dt*(.57-sep)*2.5;dz+=(m.pos[2]-other.pos[2])/sep*dt*(.57-sep)*2.5;}
      }
      const foot=world.walk(m.pos,m.pos[0]+dx,m.pos[2]+dz);
      if(foot&&planar(foot,pos)>.51){m.pos=foot;m.speed=Math.hypot(dx,dz)/dt;m.yaw=blendAngle(m.yaw,Math.atan2(dx,dz),dt*8);}
      else{m.speed=0;if(!foot){m.path=[];m.pathDelay=Math.max(m.pathDelay,time+.21);}}
    }
  }

  function playerStep(dt,keys,locked){
    const f=locked?Number(keys.has('KeyW'))-Number(keys.has('KeyS')):0;
    const lateral=locked?Number(keys.has('KeyD'))-Number(keys.has('KeyA')):0;
    const wantsCrouch=locked&&(keys.has('ControlLeft')||keys.has('ControlRight'));
    crouch=wantsCrouch||crouch&&!world.walk(pos,pos[0],pos[2],1.75);
    const fast=locked&&!crouch&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))&&s.stamina>3&&(f||lateral),run=motionV2&&fast&&keys.has('AltLeft'),sprint=fast&&!run;
    const medical=medicalModifiers(s);
    const speed=(crouch?1.0:sprint?5:run?3.8:keys.has('AltLeft')?3:1.8)*medical.mobility;
    const m=move.advance(dt,{f,s:lateral,speed,enabled:locked});
    const old=pos;moveForward=m.forward/dt;moveLateral=m.strafe/dt;
    const dx=-Math.sin(yaw)*m.forward+Math.cos(yaw)*m.strafe,dz=-Math.cos(yaw)*m.forward-Math.sin(yaw)*m.strafe;
    lastRequest=[dx,dz];
    lastTraversal=null;
    if(m.moving){
      const height=crouch?1.46:1.75;
      if(config.physicsV2){const result=resolveTraversal((...args)=>world.walk(...args),pos,dx,dz,{height,allow:(n,from)=>!mobs.some(m=>m.hp>0&&Math.abs(m.pos[1]-n[1])<.68&&planar(m.pos,n)<.52&&planar(m.pos,n)<planar(m.pos,from))});lastTraversal=result;if(jump>0)jump=Math.max(0,jump+pos[1]-result.position[1]);pos=result.position;}else{
      const x=pos[0],z=pos[2];
      let n=world.walk(pos,x+dx,z+dz,height);
      if(!n){
        if(Math.abs(dx)>=Math.abs(dz))n=world.walk(pos,x+dx,z,height)??world.walk(pos,x,z+dz,height);
        else n=world.walk(pos,x,z+dz,height)??world.walk(pos,x+dx,z,height);
      }
      if(n&&!mobs.some(m=>m.hp>0&&Math.abs(m.pos[1]-n[1])<.68&&planar(m.pos,n)<.52&&planar(m.pos,n)<planar(m.pos,pos))){
        if(jump>0)jump=Math.max(0,jump+pos[1]-n[1]);
        pos=n;
      }}
    }
    lastDisplacement=[pos[0]-old[0],pos[1]-old[1],pos[2]-old[2]];
    visualSpeed=T.MathUtils.damp(visualSpeed,planar(pos,old)/dt,18,dt);
    advanceMetabolism(s.nutrition,dt,fast&&visualSpeed>.35?'run':attack||runner.active?'effort':visualSpeed>.2?'walk':'idle');
    if(fast&&visualSpeed>.35)s.stamina=Math.max(0,s.stamina-dt*(run?8:15.3));
    else if(!attack)s.stamina=Math.min(100,s.stamina+dt*(visualSpeed<.2?15:8)*recoveryFactor(s.nutrition)*medical.recovery);
    if(visualSpeed>.22&&time-lastNoise>(sprint?.22:crouch?.81:.43)){
      emit(sprint?18:run?13:crouch?3.6:8.4);lastNoise=time;s.stepCount++;
    }
    if(motionV2&&jumpWindup>0){if(!locked||crouch||s.stamina<8||world.headroom(pos)<=.12)jumpWindup=0;else{jumpWindup=Math.max(0,jumpWindup-dt);if(!jumpWindup){vj=3.45;s.stamina-=8;emit(6.2);}}}
    interactionPose=Math.max(0,interactionPose-dt);
    if(jump>0||vj>0){
      vj-=9.81*dt;
      const proposed=jump+vj*dt;
      const height=world.headroom(pos);
      jump=Math.max(0,Math.min(proposed,height));
      if(proposed>height)vj=Math.min(0,vj);
      if(!jump&&vj<0){vj=0;emit(8.5);}
    }
    if(motionV2){const l=locomotion.update(dt,{displacement:lastDisplacement,lookYaw:yaw,grounded:jump<=.001&&vj<=0,verticalVelocity:vj,crouch,mobility:medical.mobility,sprint:!!sprint,jog:keys.has('AltLeft'),intended:!!(f||lateral),aim:!!attack||!!ranged.aimedId,anticipation:jumpWindup>0?1-jumpWindup/.10:0});moveForward=l.forward;moveLateral=l.lateral;bodyYaw=l.yaw;}
    if(attack||combat.cooldown>0)combat.tick(dt,[pos[0],pos[1]+jump,pos[2]]);
    ranged.tick(dt);if(ranged.aimedId&&(!locked||runner.active||s.inventoryEngine.equipment().primaryHand!==ranged.aimedId))ranged.clearAim();
    exposureStep(dt);
    if(s.light&&!runner.active){s.charge=Math.max(0,s.charge-dt*.33);if(!s.charge)s.light=false;}
  }
  function frame(dt,keys,y,p,locked){
    if(!simulationActive())return false;
    if(phase==='play'&&lastLock&&!locked){lockChange(false);return false;}
    const inventoryLive=phase==='inventory';if(inventoryLive){keys=new Set();locked=false;}else{yaw=y;pitch=p;}lastLock=locked;
    const d=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0,start=performance.now(),queries=world.queries;
    const alpha=clock.advance(dt,tick=>{
      prev.copy(simPose);prevTurn.copy(simTurn);
      time+=tick;
      const active=runner.active;
      if(harvestTarget&&active?.id==='useTool'&&['KeyW','KeyA','KeyS','KeyD','Space','ControlLeft','ControlRight'].some(k=>keys.has(k)))cancelItemAction('Plant action cancelled by movement',true);
      if(isFoodAction(active?.id)&&locked&&(keys.has('ShiftLeft')||keys.has('ShiftRight'))&&
          ['KeyW','KeyA','KeyS','KeyD'].some(k=>keys.has(k)))cancelItemAction('Action cancelled by sprint',true);
      const result=runner.tick(tick);
      if(result){
        if(active?.id==='useTool'&&harvestTarget){if(result.ok&&result.vegetation)harvestRecovery=HARVEST_RECOVERY_SECONDS;else clearHarvestPose();}
        if(isFoodAction(active?.id)){
          rememberFood({event:result.ok?'commit':'failure',id:active.id,instanceId:active.instanceId,result});
          if(result.ok){
            fxSound(result.treatment?'medical-wrap':FOOD_ACTIONS[active.id].sound,
              (result.treatment?'medical-':'food-')+(++fxSerial),[pos[0],pos[1]+1.3,pos[2]],result.instanceId);
            if(result.recipeId){const i=s.inventoryEngine.get(result.outputId??result.instanceId);if(i)markAcquired(i);}
          }
          clearFoodView();
        }
        if(result.ok&&result.loaded!==undefined)fxSound('reload','reload-'+(++fxSerial),[pos[0],pos[1]+1.3,pos[2]],result.instanceId);
        notify(result.ok?(result.message??'Item action complete'):result.reason);
        refreshGear();if(result.ok&&result.changed)save('auto');
      }
      if(harvestRecovery>0&&!result){harvestRecovery=Math.max(0,harvestRecovery-tick);if(!harvestRecovery)clearHarvestPose();}
      if(harvestTarget&&(attack||s.inventoryEngine.equipment().primaryHand!==harvestTarget.instanceId||runner.active&&runner.active.id!=='useTool'))clearHarvestPose();
      playerStep(tick,keys,locked);advanceMedical(s);
      if(!s.health){setPhase('dead');return false;}
      if(mode==='story'&&advanceObjective(s,pos,home)){notify('Safe return complete. You can keep exploring Hillview.');save('auto');}
      effects.update(tick);impactFX.update(tick);
      if(mode==='story'&&(locked||inventoryLive))infectedStep(tick);
      if(!motionV2)bodyYaw=blendAngle(bodyYaw,yaw+Math.PI,1-Math.exp(-tick*17));
      simPose.set(pos[0],pos[1]+jump,pos[2]);simTurn.setFromAxisAngle(up,bodyYaw);
      return simulationActive();
    });
    if(!simulationActive())return false;
    autoElapsed+=d;if(autoElapsed>=60){autoElapsed=0;save('auto');}
    const stepped=performance.now();
    visual.lerpVectors(prev,simPose,alpha);
    if(visualY===null||jump>.014)visualY=visual.y;
    else visualY=visual.y+T.MathUtils.clamp(T.MathUtils.damp(visualY,visual.y,19,d)-visual.y,-.080,.080);
    visual.y=visualY;
    stance=T.MathUtils.damp(stance,crouch?.43:0,15,d);
    hero.group.visible=true;hero.group.position.copy(visual);
    turn.slerpQuaternions(prevTurn,simTurn,alpha);hero.group.quaternion.copy(turn);
    if(gearDirty)refreshGear();
    hero.animate(d,{speed:visualSpeed,forward:moveForward,lateral:moveLateral,crouch,air:motionV2?locomotion.value.air:jump>.025,
      attack:attack?.phase,kind:attack?.kind,heavy:!!attack?.heavy,world,foot:pos,locomotion:motionV2?locomotion.value:null,interact:motionV2&&interactionPose>0?1-interactionPose/.42:null,look:pitch,arm:s.held||(weaponEquipment.hasSlot('primaryHand')?'crowbar':'')});
    for(const m of mobs){
      const range=distance(pos,m.pos);
      if(range<42){
        const body=m.mount(infectedGroup);body.group.visible=true;
        body.group.position.set(
          m.previous[0]+(m.pos[0]-m.previous[0])*alpha,
          m.previous[1]+(m.pos[1]-m.previous[1])*alpha,
          m.previous[2]+(m.pos[2]-m.previous[2])*alpha,
        );
        body.group.rotation.y=blendAngle(m.previousYaw,m.yaw,alpha);
        m.animDelta+=d;
        const critical=m.state==='Attack'||m.hp<=0||m.stagger>time;
        m.animationTier=chooseAnimationTier(range,m.animationTier,infectedAnimationThresholds,critical);
        const interval=infectedAnimationIntervals[m.animationTier];
        if(m.animDelta>=interval){
          const strike=m.state==='Attack'?Math.max(0,Math.min(.47,time-(m.attackUntil-1.55)))/.47:0;
          body.animate(m.animDelta,{speed:m.speed,state:m.state,attack:strike,dead:m.hp<=0,
            staggered:m.stagger>time,world:range<5?world:null,foot:m.pos});
          m.animDelta=0;
        }
      }else{if(m.body)m.body.group.visible=false;m.animDelta=0;m.animationTier=undefined;}
    }
    const animated=performance.now();
    const cs=Math.cos(pitch);
    direction.set(-Math.sin(yaw)*cs,Math.sin(pitch),-Math.cos(yaw)*cs);
    eye.copy(visual);eye.y+=1.64-stance;destination.copy(eye);
    let cameraHit=null,armDistance=0;
    if(!first){
      const side=motionV2?shoulderOffset.update(shoulder,d):shoulder;
      offset.set(Math.cos(yaw)*side*.46,Math.max(.17,-direction.y*2.5+.17),-Math.sin(yaw)*side*.46)
        .addScaledVector(vector.set(-Math.sin(yaw),0,-Math.cos(yaw)),-2.62);
      const desired=offset.length();
      cameraHit=world.cameraSweep(eye,offset);
      const allowed=cameraHit.fraction>=1?desired:Math.max(0,desired*cameraHit.fraction-.025);
      armDistance=arm.update(desired,allowed,d);
      destination.addScaledVector(offset,armDistance/desired);
    }
    const hideHead=first||armDistance<(heroHeadHidden?.57:.46);
    if(heroHeadHidden!==hideHead){heroHeadHidden=hideHead;hero.setFirstPerson(hideHead);}
    camera.position.copy(destination);
    camera.rotation.order='YXZ';const impulse=impactFX.impulse(settings.cameraShake);camera.rotation.set(pitch+impulse[0],yaw,impulse[1]);
    light.visible=s.light;light.intensity=s.light?30:0;light.position.copy(eye);
    light.target.position.copy(eye).addScaledVector(direction,8);
    firstPersonGear.visible=first&&!inventoryLive;
    const frame=actionPose(attack?.kind,attack?.phase??0,fpPose);
    handGrip.position.set(frame[0],frame[1]+Math.sin(time*10)*Math.min(visualSpeed,4)*.004,frame[2]);
    handGrip.rotation.set(frame[3],frame[4],frame[5]);
    handLight.rotation.x=-Math.PI/2;
    const foodAction=runner.active,foodHands=isFoodAction(foodAction?.id);
    flashlight.visible=s.held==='flashlight'&&!first&&!foodHands;handLight.visible=s.held==='flashlight'&&first&&!foodHands;
    const harvesting=interactive()&&locked&&!attack&&!foodHands?harvestPose(runner.active,harvestTarget,harvestRecovery):null;
    weaponEquipment.update(d,{...combatPose(),foodHands,harvest:harvesting});
    const presenting=foodView.update(foodAction,s.inventoryEngine,first);
    actorSkin?.sync(); // Final pose transfer after equipment and food IK.
    const held=s.inventoryEngine.get(s.inventoryEngine.equipment().primaryHand);
    handGrip.visible=presenting||!harvesting&&!!held&&registry.require(held.definitionId).equipmentHands!==2;
    if(foodHands||lastFoodAction!==foodAction?.id)config.shadow();
    lastFoodAction=foodAction?.id;
    hitFlash=Math.max(0,hitFlash-d*.8);nodes.hit.style.opacity=String(hitFlash);
    if(time>=sweepAt){
      sweepAt=time+.12;syncLoot();spot=lootCandidate();
      text(nodes.near,spot?(spot.kind!=='item'?'E · '+spot.label:'E · '+(registry.require(spot.item).equipSlots.length?'Pick up & equip ':'Pick up ')+nameOf(spot.item)):'');
      updateHud();
      if(inventoryLive){
        if(activeFixture&&!nearby().some(x=>activeFixture.worldBag?x.instanceId===activeFixture.worldBag:x.id===activeFixture.id)){closeFixture();inventoryUI?.notice('Storage moved out of reach.');inventoryUI?.invalidate();}
        const charge=Math.ceil(s.charge),minute=Math.floor(s.nutrition.activeMinutes);
        const medical=s.medical.injuries.length?Math.floor(time)+':'+s.medical.events.at(-1)?.type:
          medicalReadout(s).label;
        if(charge!==lastInventoryCharge||minute!==lastFoodInventoryMinute||medical!==lastInventoryMedical){
          lastInventoryCharge=charge;lastFoodInventoryMinute=minute;lastInventoryMedical=medical;inventoryUI?.invalidate();
        }
      }
    }
    if(performance.now()>toAt&&nodes.feedback.textContent)nodes.feedback.textContent='';
    if(visualSpeed>.3||attack)config.shadow();
    lastMotion={time,frameMs:dt*1000,steps:clock.steps,accumulator:clock.accumulator,discarded:clock.discarded,
      grounded:jump<.001,verticalVelocity:vj,ground:pos[1],requested:lastRequest,applied:lastDisplacement,
      simMs:stepped-start,animationMs:animated-stepped,cameraMs:performance.now()-animated,queries:world.queries-queries,
      cameraChecks:cameraHit?.checks??0,cameraHit:cameraHit?.id??null,arm:armDistance,keys:[...keys],
      physics:[...pos],traversal:lastTraversal?{queries:lastTraversal.queries,blocked:lastTraversal.blocked,slides:lastTraversal.slides,clipped:lastTraversal.clipped,lastRejected:lastTraversal.lastRejected}:null,render:visual.toArray(),camera:camera.position.toArray(),locomotion:motionV2?{...locomotion.value}:null,pose:motionV2?hero.motion.summary():null};
    if(config.motionQA){motionHistory.push(lastMotion);if(motionHistory.length>1000)motionHistory.shift();}
    if(recordMovement){
      lastMotion.support=world.supportName(pos);
      routeSamples.push(lastMotion);if(routeSamples.length>720)routeSamples.shift();
    }
    return visualSpeed>.18;
  }
  function updateHud(){
    updateQuickHud();
    if(combatDebug){const q=rangedHeld()?ranged.snapshot():combat.snapshot(),damage=(rangedHeld()?ranged.history():combat.history()).filter(x=>x.type==='damage').at(-1)?.event;combatReadout.textContent=['DEV / COMBAT PROXY','F9 toggle · F10 target · F7 ranged kit · F8 modules · X cancel','State: '+q.state+(q.id?' / '+q.id:''),'Target: '+(debugTarget?debugTarget.hp.toFixed(1)+' HP':'none'),'Latest sweep: '+(lastCombatTrace?(lastCombatTrace.blocked?'blocked':'clear'):'none'),'Last damage: '+(damage?damage.amount+' · '+damage.targetId:'none'),'FX: '+JSON.stringify(impactFX.stats()),'Last FX: '+(impactFX.history().at(-1)?.material??'none')].join('\n');}
    nodes.hp.value=s.health;nodes.stamina.value=s.stamina;
    for(const [id,key] of [['svSatiety','satiety'],['svHydration','hydration']]){
      const amount=Math.ceil(s.nutrition[key]);$(id).value=amount;text($(id+'Value'),String(amount));
    }
    text($('svHPValue'),String(Math.ceil(s.health)));
    const status=medicalReadout(s),medical=$('svMedical');
    text(medical,status.label);medical.hidden=!status.label;
    medical.dataset.warning=String(status.bleeding||status.unwell||status.elevatedRisk);
    const held=s.inventoryEngine.get(s.inventoryEngine.equipment().primaryHand);text(nodes.tool,(held?registry.require(held.definitionId).name:'Empty hands')+(s.light?' · Light '+Math.ceil(s.charge)+'%':'')+(held?.state.ranged?' · '+held.state.ranged.loaded+'/'+registry.require(held.definitionId).components.ranged.capacity+(ranged.isAimed(held.instanceId)?' · AIM':'')+(ranged.cooldown>0?' · Recovery':''):'')+weaponHud(held,held&&registry.require(held.definitionId))+(attack?' · '+attack.state:''));
    const title=mode==='free'?'Free exploration':s.completed?'Safe return complete':s.foundMedicine&&s.foundSupply?'Return to apartment U101':'Find supplies in Hillview';
    text(nodes.objective,title);
    text(nodes.tasks,mode==='free'||s.completed?'':s.foundMedicine&&s.foundSupply?'Bring your supplies to the starting room.':
      `[${s.foundMedicine?'✓':' '}] Pharmacy medicine   [${s.foundSupply?'✓':' '}] Food or water`);
  }
  function medicalInspection(){
    const state=copy(s.medical);
    return {state,modifiers:medicalModifiers(s),events:state.events};
  }
  function showMedicalInspector(){
    if(!developer)return false;
    lootDialog?.close();weaponDialog?.close();medicalDialog?.remove();
    const dialog=document.createElement('dialog');medicalDialog=dialog;dialog.className='sv-medical-inspector';
    const heading=document.createElement('h2');heading.textContent='Hillview medical inspector';
    const source=document.createElement('select');source.setAttribute('aria-label','Medical view');
    source.append(new Option('Live medical record','live'),new Option('Preview infected contact','infected-contact'),
      new Option('Preview impact strain','contact-impact'));
    const detail=document.createElement('pre');
    const render=()=>{
      if(source.value==='live'){detail.textContent=JSON.stringify(medicalInspection(),null,2);return;}
      const simulated={health:100,nutrition:{...s.nutrition},medical:initialMedical(medicalTick(s))};
      acceptDamage(simulated,{serial:1,at:medicalTick(s),source:source.value,amount:18,attackerId:1,region:'unknown'});
      detail.textContent=JSON.stringify({health:simulated.health,...medicalReadout(simulated),events:simulated.medical.events},null,2);
    };
    source.onchange=render;
    dialog.append(heading,source,button('Close',()=>dialog.close()),detail);
    document.body.append(dialog);render();dialog.showModal();return true;
  }
  function showWeaponInspector(){if(!developer)return false;lootDialog?.close();weaponDialog?.remove();const dlg=document.createElement('dialog');weaponDialog=dlg;Object.assign(dlg.style,{background:'#182020',color:'#e7eade',border:'1px solid #66766c',width:'min(850px,90vw)',maxHeight:'85vh',padding:'20px',fontFamily:'system-ui'});const title=document.createElement('h2');title.textContent='Hillview / Weapon balance inspector';const note=document.createElement('p');note.textContent='Read-only live state. Preview values never modify definitions, ownership or saves.';const choice=document.createElement('select');for(const d of registry.list().filter(d=>d.components.weapon))choice.append(new Option(d.name,d.id));const slider=document.createElement('input');slider.type='range';slider.min='0';slider.max='100';slider.value='100';slider.setAttribute('aria-label','Preview condition');const damage=document.createElement('input');damage.type='number';damage.min='0';damage.max='200';damage.setAttribute('aria-label','Preview base damage');const pre=document.createElement('pre');Object.assign(pre.style,{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'50vh',overflow:'auto',fontSize:'12px'});const render=()=>{const d=registry.require(choice.value),instances=s.inventoryEngine.list().filter(i=>i.definitionId===d.id),ids=new Set(instances.map(i=>i.instanceId));try{pre.textContent=JSON.stringify({preview:previewWeapon(registry,d,{condition:Number(slider.value),damage:Number(damage.value)}),instances:instances.map(i=>({instance:i,location:s.inventoryEngine.location(i.instanceId)})),damageEvents:[...combat.history(),...ranged.history()].filter(x=>ids.has(x.event?.sourceItemInstance??x.sourceItemInstance)),timing:{melee:combat.snapshot(),ranged:ranged.snapshot()}},null,2);}catch(e){pre.textContent=String(e.message);}};const label=document.createElement('label');label.textContent='Preview condition ';label.append(slider);const label2=document.createElement('label');label2.textContent=' Preview base damage ';label2.append(damage);choice.onchange=()=>{damage.value=registry.require(choice.value).components.weapon.damage;render();};slider.oninput=damage.oninput=render;const close=document.createElement('button');close.textContent='Close';close.onclick=()=>dlg.close();dlg.append(title,note,choice,label,label2,close,pre);document.body.append(dlg);choice.onchange();dlg.showModal();return true;}
  function showLootInspector(){if(!developer)return false;weaponDialog?.close();lootDialog?.remove();const dlg=document.createElement('dialog');lootDialog=dlg;Object.assign(dlg.style,{background:'#182020',color:'#e7eade',border:'1px solid #66766c',width:'min(1000px,90vw)',maxHeight:'85vh',padding:'20px',fontFamily:'system-ui'});const heading=document.createElement('h2');heading.textContent='Hillview / Loot audit';const note=document.createElement('p');note.textContent='Satiety '+Math.round(s.nutrition.satiety)+' · hydration '+Math.round(s.nutrition.hydration)+' · energy '+Math.round(s.nutrition.energy)+'. Seed '+s.lootState.seed+' · '+s.lootState.scarcity+' · preview rerolls use an isolated inventory.';const choice=document.createElement('select');choice.style.maxWidth='100%';const data=lootService.inspect(s.inventoryEngine);for(const row of data)choice.append(new Option(row.label+' · '+row.id+' · '+row.source,row.id));const pre=document.createElement('pre');Object.assign(pre.style,{whiteSpace:'pre-wrap',overflowWrap:'anywhere',maxHeight:'55vh',overflow:'auto',fontSize:'12px'});const render=()=>{const row=lootService.inspect(s.inventoryEngine).find(x=>x.id===choice.value);pre.textContent=JSON.stringify(row??{},null,2);};choice.onchange=render;const preview=document.createElement('button');preview.textContent='Regenerate isolated preview';preview.onclick=()=>{if(!developer||!choice.value)return;pre.textContent=JSON.stringify(lootService.regeneratePreview(choice.value),null,2);};const close=document.createElement('button');close.textContent='Close';close.onclick=()=>dlg.close();const plants=button('Vegetation targets',()=>{if(!developer||plantDialog?.open)return;plantDialog=openPlantInspector({snapshot:()=>s.vegetation,returnFocus:plants});});dlg.append(heading,note,choice,preview,plants,close,pre);document.body.append(dlg);render();dlg.showModal();return true;}
  function key(e){
    if(restoreFault){e.preventDefault();return true;}
    if(plantDialog?.open){if(e.code==='Escape'){e.preventDefault();plantDialog.close();}return true;}
    if(phase==='inventory'&&!developer){if(inventoryUI?.key(e))return true;if(e.code==='Escape'){if(!e.repeat){e.preventDefault();resume();}return true;}if(e.code==='Tab'){if(!nodes.screen.contains(e.target)){e.preventDefault();if(!e.repeat)resume();}return true;}if(!e.target?.closest?.('input,select,textarea,[contenteditable=true]')&&!e.repeat){if(e.code==='KeyI'){e.preventDefault();resume();return true;}if(e.code==='KeyE'){e.preventDefault();inventoryInteract();return true;}}return true;}
    if(e.repeat&&!['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft'].includes(e.code))return true;
    if(e.code==='F3'&&started&&!e.repeat){e.preventDefault();setDeveloper(!developer);return true;}
    if(developer){if(e.code==='F6'){e.preventDefault();return showWeaponInspector();}if(e.code==='F7'){e.preventDefault();return showMedicalInspector();}if(e.code==='F8'){e.preventDefault();return showLootInspector();}return false;}
    if(!started||phase==='main')return true;
    if(e.code==='Escape'){if(phase==='play')setPhase('pause');else if(phase==='pause')resume();else if(phase!=='dead')returnPhase();e.preventDefault();return true;}
    if((e.code==='Tab'&&phase==='play'||e.code==='KeyI'&&['play','pause'].includes(phase))&&!['INPUT','SELECT','TEXTAREA'].includes(e.target?.tagName)){e.preventDefault();setPhase('inventory');return true;}
    if(!interactive())return true;
    if(['KeyW','KeyA','KeyS','KeyD','ShiftLeft','ShiftRight','ControlLeft','ControlRight','AltLeft'].includes(e.code))return false;
    if(e.target instanceof HTMLInputElement||e.target instanceof HTMLSelectElement)return true;
    if(e.code==='KeyX'&&attack){cancelCombat('Player cancelled');notify('Attack cancelled');return true;}
    if(e.code==='F8'&&mode==='free'&&combatDebug){grantModuleFixture();e.preventDefault();return true;}
    if(e.code==='F7'&&mode==='free'&&combatDebug){grantRangedFixture();e.preventDefault();return true;}
    if(e.code==='F9'&&mode==='free'){toggleCombatDebug();e.preventDefault();return true;}
    if(e.code==='F10'&&combatDebug&&mode==='free'){placeCombatTarget();e.preventDefault();return true;}
    if(e.code==='KeyX'&&runner.active){cancelItemAction('Action cancelled',true);updateQuickHud();return true;}
    if((runner.active||attack)&&['KeyE','KeyF'].includes(e.code)){notify('Finish or cancel the item action');return true;}
    if(rangedHeld()&&e.code===settings.rangedAim){aimRanged();e.preventDefault();return true;}
    if(rangedHeld()&&e.code===settings.rangedFire){const r=runner.start('attack',{id:rangedHeld().instanceId});if(!r.ok)notify(r.reason);e.preventDefault();return true;}
    if(rangedHeld()&&e.code===settings.rangedReload){reloadRanged();e.preventDefault();return true;}
    if(e.code==='KeyE'){const look=config.interactionLook?.();if(look&&Number.isFinite(look.yaw)&&Number.isFinite(look.pitch)){yaw=look.yaw;pitch=look.pitch;}interact();}
    if(e.code==='Space'&&(isFoodAction(runner.active?.id)||harvestTarget&&runner.active?.id==='useTool'))cancelItemAction('Action cancelled by jump',true);
    if(e.code==='Space'&&lastLock&&!jump&&vj<=0&&!jumpWindup&&!crouch&&s.stamina>=8&&world.headroom(pos)>.12){if(motionV2)jumpWindup=.10;else{vj=3.45;s.stamina-=8;emit(6.2);}}
    if(e.code==='KeyC'){first=!first;arm.reset();move.reset();config.release();config.shadow(true);}
    if(e.code==='KeyV')shoulder*=-1;
    if(e.code==='KeyF'){
      if(!s.inventory.flashlight)notify('Find a flashlight first.');
      else if(s.held!=='flashlight')notify('Equip the flashlight in your primary hand first.');
      else if(s.charge<=0)notify('The flashlight needs batteries.');
      else s.light=!s.light;
    }
    if(e.code==='KeyM')setPhase('map');
    if(/^Digit[1-8]$/.test(e.code))hotkey(Number(e.code.at(-1))-1);
    e.preventDefault();request();return true;
  }
  config.canvas.addEventListener('mousedown',e=>{
    if(interactive()&&lastLock){const held=rangedHeld();if(runner.active){notify('Finish or cancel the item action');e.preventDefault();return;}if(held&&e.button===2&&settings.rangedAim==='mouse'){aimRanged();}else if((e.button===0&&(!held||settings.rangedFire==='mouse'))||(e.button===2&&(!held||settings.rangedAim!=='mouse'))){const r=runner.start(e.button===0?'attack':'shove',e.button===0?{id:s.inventoryEngine.equipment().primaryHand,heavy:motionV2&&e.shiftKey}:{});if(!r.ok)notify(r.reason);}e.preventDefault();}
  });
  config.canvas.addEventListener('contextmenu',e=>{if(interactive())e.preventDefault();});
  const onInventoryBlur=()=>{if(restoreFault){config.release();return;}clearImpact();effects.clear();cancelItemAction('Action cancelled by focus loss',true);cancelCombat('Focus lost');config.release();if(interactive()&&lastLock)setPhase('pause');};addEventListener('blur',onInventoryBlur);
  const onHidden=()=>{if(document.hidden)onInventoryBlur();};document.addEventListener('visibilitychange',onHidden);
  function lockChange(locked){if(locked&&phase==='inventory'){config.unlock();return;}if(!locked&&lastLock&&interactive())setPhase('pause');lastLock=locked;}
  function ready(){setPhase('main');}
  function inspect(enabled){
    rigHelper.visible=enabled;paths.visible=enabled;
    if(enabled){
      const pp=mobs.flatMap(m=>m.path.flatMap((p,i)=>[[...(m.path[i-1]??m.pos)],[...p]])).flat();
      paths.geometry.dispose();paths.geometry=new T.BufferGeometry();paths.geometry.setAttribute('position',new T.Float32BufferAttribute(pp,3));
      rigHelper.updateMatrixWorld(true);
    }
    request();
  }
  const labPanel=$('motionLab'),labClip=$('motionClip'),labView=$('motionView'),labActor=$('motionActor');
  for(const clip of [...new Set([...motionClipNames,...adventurerClipNames,'Crowbar Swing','Defensive Shove'])])labClip.add(new Option(clip,clip));
  let inspection=null,playingLab=true,labTime=0,labSample=0,labGear=null;
  function labCamera(){
    if(inspection)config.labView(inspection.group.position.toArray(),labView.value);
  }
  function labBody(){
    if(inspection){
      labGear?.removeFromParent();if(labGear)disposeItem(labGear);
      inspection.helper.dispose();inspection.helper.removeFromParent();inspection.group.removeFromParent();inspection.dispose();
    }
    const variant=Number(labActor.value);
    const model=createBody(variant),anchor=world.labAnchor;
    model.group.position.set(...anchor);scene.add(model.group);
    model.helper=new T.SkeletonHelper(model.group);scene.add(model.helper);model.helper.visible=$('motionRig').checked;
    inspection=model;labGear=equipmentModel('crowbar');labGear.rotation.copy(crowbar.rotation);inspection.sockets.right.add(labGear);
    labGear.rotation.set(-.46,-.74,.13);labGear.visible=false;
    $('motionBones').textContent=inspection.bones.map(b=>b.name).join(' · ');
    labTime=0;labCamera();labFrame(0);request();
  }
  function openLab(){
    if(!developer||inspection)return;
    config.unlock();config.showLab(true);labPanel.hidden=false;playingLab=true;
    $('motionPlay').textContent='Pause';labBody();
  }
  function closeLab(){
    if(!inspection)return;
    if(labGear)disposeItem(labGear);
    labGear=null;inspection.helper.dispose();inspection.helper.removeFromParent();inspection.group.removeFromParent();inspection.dispose();
    inspection=null;labPanel.hidden=true;config.showLab(false);config.shadow(true);
  }
  function labFrame(dt,step=false){
    if(!inspection)return;
    const elapsed=step?1/30:playingLab?dt*Number($('motionSpeed').value):0;
    labTime+=elapsed;
    const choice=labClip.value,weapon=choice==='Crowbar Swing'||choice==='Defensive Shove';
    const kind=choice==='Defensive Shove'?'shove':'swing',action=CROWBAR_ACTIONS[kind];
    const strike=weapon?(labTime%(action.duration+.45))/action.duration:0;
    inspection.animate(elapsed,{clip:weapon?'Idle':choice,speed:weapon?0:1.4,attack:strike<=1?strike:0,kind});
    labGear.visible=weapon;
    const info=inspection.motion.summary();
    labSample+=dt;
    if(step||!dt||labSample>.09){
      labSample=0;
      const blend=Object.entries(info.weights).map(([n,w])=>n+' '+Math.round(w*100)+'%').join(' · ');
      $('motionInfo').textContent=weapon?
        'Action '+Math.round(Math.min(1,strike)*100)+'% · contact '+Math.round(action.contact*100)+'%':blend+' · '+info.time.toFixed(2)+' s · in place';
    }
  }
  function exportTrace(){
    const download=document.createElement('a');
    const url=URL.createObjectURL(new Blob([JSON.stringify({schema:1,fixedStep:1/60,frames:routeSamples},null,2)],{type:'application/json'}));
    download.href=url;download.download='Hillview_Traversal.json';download.click();setTimeout(()=>URL.revokeObjectURL(url),1200);
  }
  $('svMotionLab').onclick=openLab;
  $('motionClose').onclick=closeLab;
  $('motionPlay').onclick=()=>{playingLab=!playingLab;$('motionPlay').textContent=playingLab?'Pause':'Play';request();};
  $('motionStep').onclick=()=>{playingLab=false;$('motionPlay').textContent='Play';labFrame(0,true);request();};
  $('motionRig').onchange=()=>{if(inspection)inspection.helper.visible=$('motionRig').checked;request();};
  labView.onchange=()=>{labCamera();request();};
  labActor.onchange=labBody;
  labClip.onchange=()=>{labTime=0;labFrame(0);request();};
  $('svTrace').onclick=()=>{recordMovement=!recordMovement;if(recordMovement)routeSamples.length=0;$('svTrace').textContent=recordMovement?'Stop traversal':'Record traversal';};
  $('svTraceExport').onclick=exportTrace;
  function dispose(){
    removeEventListener('pagehide',flushExit);lootDialog?.remove();weaponDialog?.remove();medicalDialog?.remove();plantDialog?.remove();runner?.cancel();cancelCombat('Disposed');debugGeometry.dispose();debugLines.material.dispose();debugSphere.geometry.dispose();debugSphere.material.dispose();combatReadout.remove();quickHud.remove();inventoryUI?.destroy();removeEventListener('blur',onInventoryBlur);document.removeEventListener('visibilitychange',onHidden);
    offInventory?.();closeLab();unmountInfected();weaponEquipment.dispose();hero.dispose();
    const materials=new Set(),geometries=new Set();
    for(const item of [handGrip,...Array.from(prototypes.entries()).filter(([k])=>k.startsWith('placeholder:')).map(([,p])=>p.o)])item.traverse(o=>{if(o.isMesh&&!o.parent?.userData.assetId&&!o.parent?.parent?.userData.assetId&&!o.parent?.parent?.parent?.userData.assetId){materials.add(o.material);geometries.add(o.geometry);}});
    for(const material of materials)material.dispose();for(const geometry of geometries)geometry.dispose();itemAssets.dispose();
    rigHelper.dispose();paths.geometry.dispose();paths.material.dispose();
    actors.removeFromParent();paths.removeFromParent();rigHelper.removeFromParent();firstPersonGear.removeFromParent();
    light.dispose();impactFX.dispose();effects.dispose();disposeContactShadows();disposeBodyAssets();
  }
  return {ready,frame,key,lockChange,inspect,interact,snapshot,dispose,actorSkin,onSoundEvent:impactFX.subscribe,labFrame,labActive:()=>!!inspection,labPlaying:()=>!!inspection&&playingLab,
    position:()=>pos,actorStimuli:()=>mobs.filter(m=>m.hp>0&&m.state!=='Dormant').map(m=>({kind:'infected',id:m.id,position:m.pos})), vegetationView:()=>s.vegetation, vegetationPrompt, hasPriorityInteraction:()=>!!lootCandidate(), simulationActive, active:interactive, developer:()=>developer, sensitivity:()=>settings.sensitivity,
    get started(){return started;}, get crouching(){return crouch;}, get phase(){return phase;},
    qa:{harvesting:()=>({pose:weaponEquipment.harvestSample(),action:runner.active,target:harvestTarget?copy(harvestTarget):null,recovery:harvestRecovery,feedback:harvestFeedback.stats()}),nutrition:()=>nutritionTelemetry(s.nutrition),foodTrace:()=>copy(foodTrace),foodPresentation:foodView.stats,medical:medicalInspection,ranged:()=>ranged.snapshot(),rangedHistory:()=>ranged.history(),impactEffects:()=>({stats:impactFX.stats(),history:impactFX.history(),audio:config.soundEffectStats?.()??null,impulse:impactFX.impulse(settings.cameraShake)}),combat:()=>combat.snapshot(),combatHistory:()=>combat.history(),combatTrace:()=>lastCombatTrace,environmentTools:()=>config.environmentTools?.inspect()??[],combatTarget:()=>debugTarget?{...debugTarget,center:[...debugTarget.center]}:null,weaponEquipment:()=>weaponEquipment.snapshot(),weaponMuzzle:id=>weaponEquipment.muzzle(id),weaponState:id=>weaponEquipment.stateFor(id),itemWorld,lootInspector:()=>developer?lootService.inspect(s.inventoryEngine):null,lootPreview:(id,seed)=>developer?lootService.regeneratePreview(id,seed):null,nearbyItems:nearby,inventoryEngine:()=>s.inventoryEngine,state:()=>({phase,mode,pos:[...pos],first,spot:spot?.id??null,jump,stance,state:copy(s),
      infected:mobs.map(m=>m.snapshot()),rig:{bones:hero.bones.length,skin:hero.mesh.isSkinnedMesh}}),save,load,saveSnapshot:snapshot,savedCheckpoint:()=>readSaved()?.value??null,
      spawnPoints:world.spawnPoints,world,loot:world.loot,hero,actors,mobs:()=>mobs,setDeveloper,effects:effects.stats,motion:()=>lastMotion,motionHistory:()=>motionHistory.slice(),clips:()=>motionClipNames, advanceEffects(count){
        for(let i=0;i<Math.min(1000,Math.max(0,count));i++)effects.update(1/60);
      }},
  };
}

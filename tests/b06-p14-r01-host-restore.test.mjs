import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {registry} from 'pz/item-catalogue.mjs';
import {ActionRunner,createItemActions} from 'pz/item-actions.mjs';
import {createLootService,createLootCheckpoint} from 'pz/loot-engine.mjs';
import {captureSave,prepareSave,validateDistrict,encodeSave} from 'pz/save-persistence.mjs';
import {initialSurvival} from 'pz/survival-logic.mjs';
// Exercise the exact ordinary host restore/binding/phase function bodies, not a
// rewritten transaction. Rendering, DOM, audio, and input APIs are controlled stubs.
// This is a source-bound CPU fault harness, not a browser playthrough.
const candidates=['../game/src/runtime/survival.mjs','../src/pz/survival.mjs'].map(p=>new URL(p,import.meta.url));
const source=readFileSync(process.env.R01_SOURCE??candidates.find(existsSync),'utf8');
function section(a,b){const i=source.indexOf(a),j=source.indexOf(b,i+1);assert(i>=0&&j>i,`${a} -> ${b}`);return source.slice(i,j);}
const body=[section('  function bindWorld(', '  const playerLook='),section('  function interactive()', '  function setDeveloper('),section('  function snapshot()', '  function download('),section('  function restore(value)', '  function newGame(')].join('\n');
const template=JSON.parse(readFileSync(new URL('./fixtures/b06-p12/rich-schema4.json',import.meta.url),'utf8'));
const clone=structuredClone,ok=r=>{assert(r?.ok,r?.reason);return r;};
function harness({phase='play',active=true}={}){
 const original=initialSurvival();original.health=40;original.stamina=30;original.nutrition.hydration=30;
 const e=original.inventoryEngine,water=ok(e.createItem('water',1,{kind:'player'})).instanceId;
 const f={id:'fixture:R01:cupboard',type:'cupboard'};ok(e.registerContainer(f.id,f.type,{accessState:'accessible'}));
 const worldSnapshot=clone(template.world),target=clone(template);target.world.slots.worldClock.elapsed=(target.world.slots.worldClock.elapsed+30)%86400;target.player.pos=[28,2.4,-73];
 const fn=new Function('deps','original','f','initialWorld','initialPhase','active',`const {registry,ActionRunner,createItemActions,createLootService,createLootCheckpoint,captureSave,prepareSave,validateDistrict,initialSurvival}=deps;
 let s=original,worldState=structuredClone(initialWorld),phase=initialPhase,mode='free',pos=[20,2,-60],yaw=.8,pitch=-.1,first=false,started=true,developer=false;
 let quarantine={items:[],ownership:{},containers:[],equipment:{},hotbar:[]},mobs=[],memSave=null,autoElapsed=3,runner=null,restoreFault=false,attack=null,attackReservation=null;
 let activeFixture=f,contextTargets=[f],lastLock=true,screenReturn='pause',jump=0,vj=0,stance=.01,hitFlash=0,noises=[],time=2,sweepAt=.1,lastNoise=0,crouch=false,shoulder=1,harvestTarget=null,harvestRecovery=0,foodTrace=[];
 let hudNeedsQuickUpdate=true,lastFoodInventoryMinute=-1,exposureId=null,exposureSeconds=0,exposureRain=0,exposureSample=0,emptyAt=0,fixtureIndex=0,fixtureGranted=new Set(),combatDebug=false,gearDirty=false,offInventory=null,lootService=null,dirty=false,lastLootPos=null,heroHeadHidden=false;
 let writes=0,updates=0,notices=[],faults=new Map(),events=[],candidateRunners=[];
 const hit=k=>{events.push(k);const n=faults.get(k)??0;if(n>0){faults.set(k,n-1);throw Error('injected '+k);}};
 const noop=()=>{},settings={audio:false,inventoryPause:true,lootSeed:840107,lootScarcity:'normal'},world={loot:[]},home=[20,2,-60],itemWorld={fixtures:[f]};
 const nodes={hud:{},screen:{}},firstPersonGear={},actors={},camera={rotation:{set:noop}},document={body:{classList:{toggle:noop}}};
 const config={readWorld:()=>structuredClone(worldState),writeWorld:v=>{hit('writeWorld');worldState=structuredClone(v);hit('afterWorldWrite');},release:noop,unlock:noop,lock:()=>hit('lock'),mainView:()=>hit('mainView'),enterWalk:()=>hit('enterWalk'),enableAudio:()=>hit('audio'),actorReset:()=>hit('actorReset')};
 const hero={setFirstPerson:()=>hit('firstPerson')},effects={clear:()=>hit('effects')},combat={clearHistory:noop},ranged={reset:noop,clearAim:noop,aimedId:null},combatDebugRoot={},combatReadout={},weaponEquipment={clear:noop},move={reset:noop};
 const inventoryUI={invalidate:()=>updates++,close:noop,root:{focus:noop}},request=noop,resetCombatDebug=noop,clearFoodView=noop,clearImpact=noop,cancelCombat=noop,resetMotion=()=>hit('motion'),refreshGear=()=>hit('gear'),syncLoot=()=>hit('loot'),unmountInfected=()=>hit('unmount'),updateHud=()=>hit('hud'),drawScreen=()=>hit('screen');
 const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)),notify=m=>notices.push(m),journal={write:()=>{writes++;return {ok:true}}};
 const lootCheckpoint=createLootCheckpoint(()=>{writes++;return true});
 function cancelItemAction(){runner?.cancel();harvestTarget=null;harvestRecovery=0;}
 function closeFixture(){if(activeFixture){s.inventoryEngine.setAccess(activeFixture.id,'closed');activeFixture=null;}lootCheckpoint.flush();}
 function makeRunner(){hit('runner');const r=new ActionRunner(s.inventoryEngine,createItemActions(registry),{survivor:()=>s,canStartFoodAction:()=>({ok:true})});candidateRunners.push(r);return r;}
 class Infected{constructor(id,home,yaw){Object.assign(this,{id,home,yaw});}snapshot(){return {id:this.id,home:this.home,yaw:this.yaw,pos:this.pos,hp:this.hp,state:this.state};}}
 const makePopulation=()=>{hit('population');return []};
 ${body}
 // Real initial bind; reset the fixture access to represent an already-open container.
 bindWorld();activeFixture=f;contextTargets=[f];s.inventoryEngine.setAccess(f.id,'accessible');lootCheckpoint.mark();
 if(active){const w=s.inventoryEngine.first('water');const r=runner.start('drink',{id:w.instanceId,fraction:.5});if(!r.ok)throw Error(r.reason);runner.tick(.25);}
 events=[];updates=0;const oldRunner=runner,oldEngine=s.inventoryEngine,oldLoot=lootService;
 return {oldRunner,oldEngine,oldLoot,restore,load,importDistrict,save,snapshot,interactive,simulationActive,hit,inject:(k,n=1)=>faults.set(k,n),
    setAttack:value=>{attack=value?{state:'Swing'}:null;},state:()=>({s,runner,lootService,activeFixture,contextTargets,checkpointPending:lootCheckpoint.pending,phase,started,autoElapsed,lastLock,restoreFault,writes,updates,events:[...events],notices:[...notices],world:structuredClone(worldState),candidateRunners}),
    saveBefore:()=>snapshot(),candidateRunners};`);
 const h=fn({registry,ActionRunner,createItemActions,createLootService,createLootCheckpoint,captureSave,prepareSave,validateDistrict,initialSurvival},original,f,worldSnapshot,phase,active);
 return {...h,original,water,target,worldSnapshot};
}
function exactFailure(h,name){const before=encodeSave(h.snapshot()),state=h.state(),pending=clone(h.oldRunner.active);h.inject(name);assert.equal(h.restore(h.target),false,name);const a=h.state();assert.equal(a.s,h.original);assert.equal(a.runner,h.oldRunner);assert.equal(a.lootService,h.oldLoot);assert.equal(a.activeFixture,state.activeFixture);assert.equal(a.checkpointPending,state.checkpointPending);assert.equal(a.phase,state.phase);assert.equal(a.writes,0);assert.equal(a.restoreFault,false);assert.deepEqual(a.world,h.worldSnapshot);assert.equal(encodeSave(h.snapshot()),before);assert.deepEqual(h.oldRunner.active,pending);assert.equal(h.oldEngine.consumeQuantity(h.water,1).ok,false,'original reservation must still block direct mutation');const updates=h.state().updates;const r=h.oldRunner.tick(pending.remaining);assert.equal(r.ok,true,r.reason);assert.equal(h.state().updates,updates+1,'one retained-session inventory listener');assert.equal(h.oldRunner.active,null);assert.equal(h.oldEngine.get(h.water).state.liquid.amountMl,250);assert.equal(h.oldRunner.tick(1),null);}
test('ordinary restore preserves exact active reservation on every single-stage failure',()=>{for(const name of (process.env.R01_SINGLE_STAGE?[process.env.R01_SINGLE_STAGE]:['writeWorld','afterWorldWrite','effects','unmount','runner','firstPerson','motion','gear','loot','enterWalk','hud','audio']))exactFailure(harness(),name);});
test('success releases only old reservation, new session is idle, no old item mutation or save',()=>{const h=harness(),oldSnapshot=h.oldEngine.snapshot();assert.equal(h.restore(h.target),true);const a=h.state();assert.notEqual(a.s,h.original);assert.notEqual(a.runner,h.oldRunner);assert.equal(a.runner.active,null);assert.equal(h.oldRunner.active,null);assert.deepEqual(h.oldEngine.snapshot(),oldSnapshot);assert.deepEqual(a.world,h.target.world);assert.equal(a.writes,0);assert.equal(a.restoreFault,false);assert.equal(h.oldRunner.tick(99),null);const updates=a.updates;assert(h.oldEngine.consumeQuantity(h.water,1).ok);assert.equal(h.state().updates,updates,'old inventory listener detached');});
test('invalid save and legacy preparation error preserve original action and world',()=>{const h=harness(),before=encodeSave(h.snapshot()),pending=clone(h.oldRunner.active);const invalid=clone(h.target);invalid.survival.health=-1;assert.equal(h.restore(invalid),false);assert.deepEqual(h.oldRunner.active,pending);assert.equal(encodeSave(h.snapshot()),before);h.inject('population');assert.throws(()=>h.importDistrict(h.target.world),/population/);assert.equal(encodeSave(h.snapshot()),before);assert.deepEqual(h.oldRunner.active,pending);assert.equal(h.state().writes,0);});
test('incomplete rollback freezes simulation and saves without releasing original reservation',()=>{for(const name of ['gear','afterWorldWrite']){const h=harness(),pending=clone(h.oldRunner.active),before=h.oldEngine.snapshot();h.inject(name,2);assert.equal(h.restore(h.target),false);assert.equal(h.state().restoreFault,true);assert.equal(h.state().s,h.original);assert.equal(h.state().runner,h.oldRunner);assert.equal(h.simulationActive(),false);assert.equal(h.interactive(),false);assert.equal(h.save(),false);assert.throws(()=>h.snapshot(),/Snapshot disabled/);assert.equal(h.state().writes,0);assert.deepEqual(h.oldRunner.active,pending);assert.deepEqual(h.oldEngine.snapshot(),before);assert.equal(h.oldEngine.consumeQuantity(h.water,1).ok,false);}});
test('post-commit ambient or pointer-lock failure cannot falsely reject a committed restore',()=>{for(const k of ['actorReset','lock']){const h=harness();h.inject(k);assert.equal(h.restore(h.target),true);assert.equal(h.oldRunner.active,null);assert.notEqual(h.state().s,h.original);assert.equal(h.state().restoreFault,false);assert.equal(h.state().writes,0);}});
test('rollback from inventory or pause does not auto-save or close original open container',()=>{for(const phase of ['inventory','pause','main']){const h=harness({phase,active:false}),before=encodeSave(h.snapshot());h.inject('audio');assert.equal(h.restore(h.target),false);assert.equal(h.state().phase,phase);assert.equal(h.state().writes,0);assert.equal(h.oldEngine.container('fixture:R01:cupboard').accessState,'accessible');assert.equal(encodeSave(h.snapshot()),before);}});

test('restore while combat is active rejects before any world or inventory change',()=>{const h=harness({active:false}),before=encodeSave(h.snapshot());h.setAttack(true);assert.equal(h.restore(h.target),false);assert.throws(()=>h.importDistrict(h.target.world),/Finish or cancel/);assert.equal(encodeSave(h.snapshot()),before);assert.equal(h.state().runner,h.oldRunner);assert.equal(h.state().writes,0);});
test('a subsequent successful restore recovers the fail-closed session and releases old reservation once',()=>{const h=harness();h.inject('gear',2);assert.equal(h.restore(h.target),false);assert.equal(h.state().restoreFault,true);assert(h.oldRunner.active);assert.equal(h.restore(h.target),true);assert.equal(h.state().restoreFault,false);assert.equal(h.oldRunner.active,null);assert.equal(h.state().runner.active,null);assert.equal(h.state().writes,0);});

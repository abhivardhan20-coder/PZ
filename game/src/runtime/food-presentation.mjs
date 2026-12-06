import { assetFor, visualState } from 'pz/item-assets.mjs';
import { deepFreeze } from 'pz/item-registry.mjs';

export const FOOD_ACTIONS = deepFreeze({
  consume: { label:'Eating', sound:'food-bite', mouth:true },
  drink: { label:'Drinking', sound:'food-sip', mouth:true },
  unseal: { label:'Opening vessel', sound:'food-package' },
  pour: { label:'Pouring', sound:'food-pour' },
  empty: { label:'Emptying vessel', sound:'food-pour' },
  fill: { label:'Filling vessel', sound:'food-pour' },
  prepareFood: { label:'Preparing food', sound:'food-package' },
  treat: { label:'Using medical supplies', sound:'food-package' },
  'medical.stabilize': { label:'Stabilizing wound', sound:'medical-wrap', posture:'wound' },
  'medical.dress': { label:'Dressing wound', sound:'medical-wrap', posture:'wound' },
  'medical.care': { label:'Applying wound care', sound:'medical-wrap', posture:'wound' },
  'medical.comfort': { label:'Easing strain', sound:'medical-wrap', posture:'wound' },
  'medical.recover': { label:'Using recovery supplies', sound:'medical-wrap', posture:'wound' },
});
export const isFoodAction = id => Object.hasOwn(FOOD_ACTIONS,id);

export function createFoodPresentation(T, { hero, grip, library, registry, reduced = false }) {
  const models = new Map();
  const target = new T.Vector3(), support = new T.Vector3(), marker = new T.Vector3(), mouth = new T.Vector3();
  const objectQ = new T.Quaternion(), palmQ = new T.Quaternion(), tiltQ = new T.Quaternion();
  const tiltAxis = new T.Vector3(1,0,0);
  const maxCachedModels = 16;
  let active = null, stamp = '', mouthGapM = null;

  function clear() {
    if (active) {
      active.removeFromParent();
      delete active.userData.foodInstance;
    }
    active = null;
    stamp = '';
    mouthGapM = null;
  }
  function update(action, engine, first) {
    const item = action && isFoodAction(action.id) && engine.get(action.instanceId);
    const definition = item && registry.get(item.definitionId);
    const asset = assetFor(definition);
    if (!asset) { clear(); return false; }
    if (!models.has(asset.id)) {
      if (models.size >= maxCachedModels) models.delete(models.keys().next().value);
      models.set(asset.id,library.instantiate(asset));
    }
    const model = models.get(asset.id);
    if (active !== model) { clear(); active = model; }
    const next = item.instanceId + ':' + item.revision;
    if (next !== stamp) {
      library.apply(model,visualState(item,definition,0,engine.foodMinute()));
      model.userData.foodInstance = item.instanceId;
      model.name = 'FOOD_ACTION_' + item.instanceId;
      stamp = next;
    }
    const pct = T.MathUtils.clamp(1-action.remaining/action.duration,0,1);
    const raise = reduced ? .15 : T.MathUtils.smoothstep(pct,0,.35) * (1-T.MathUtils.smoothstep(pct,.7,1));
    const {mouth:nearMouth,posture}=FOOD_ACTIONS[action.id], wound=posture==='wound';
    const tilt = (action.id==='drink' ? -.72 : action.id==='pour'||action.id==='empty' ? -1.12 : -.18) * raise;
    const hand = first ? grip : hero.sockets.right;
    if (model.parent !== hand) hand.add(model);
    if (first) {
      grip.position.set(.19-(wound?.13:.04)*raise,(wound?-.235:-.29)+.12*raise,-.43+.04*raise);
      grip.rotation.set(0,.04,-.12);
      objectQ.copy(tiltQ.setFromAxisAngle(tiltAxis,-tilt));
    } else {
      target.set(-.20+(wound?.20:.10)*raise,nearMouth?1.10+.34*raise:1.09+.09*raise,.29-.05*raise);
      hero.aimEquipmentPalm?.('R',hero.group.localToWorld(target),.82+.16*raise);
      if(wound){
        support.set(.23-.16*raise,1.06+.13*raise,.27);
        hero.aimEquipmentPalm?.('L',hero.group.localToWorld(support),.73+.22*raise);
      }
      hero.group.getWorldQuaternion(objectQ);
      objectQ.multiply(tiltQ.setFromAxisAngle(tiltAxis,tilt));
      hand.getWorldQuaternion(palmQ);
      objectQ.premultiply(palmQ.invert());
    }
    model.quaternion.copy(objectQ);
    const socket = model.getObjectByName('SOCKET_GRIP_PRIMARY')??model.getObjectByName('SOCKET_GRIP');
    marker.copy(socket?.position??target.set(0,asset.dimensions[1]*.43,0));
    model.position.copy(marker.applyQuaternion(objectQ).negate());
    if (first) model.position.add(target.set(.011,-.025,.016));
    model.localToWorld(marker.set(0,asset.dimensions[1],0));
    hero.group.localToWorld(mouth.set(0,1.52,.095));
    mouthGapM = marker.distanceTo(mouth);
    return true;
  }
  const stats = () => ({ instanceId:active?.userData.foodInstance??null, cachedModels:models.size,
    attachedModels:Number(!!active?.parent), mouthGapM });
  return { update, clear, stats };
}

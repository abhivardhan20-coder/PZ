import { clone } from 'pz/item-registry.mjs';
import { MEDICAL_LABELS } from 'pz/medical-definitions.mjs';
import { appendMedicalEvent, initialMedical, medicalTick, MEDICAL_HZ, MEDICAL_BALANCE, restoreMedical } from 'pz/medical.mjs';

const bad = reason => ({ ok: false, reason });
export const MEDICAL_ACTIONS = Object.freeze(Object.keys(MEDICAL_LABELS));
const survivorState = s => s.medical ?? initialMedical(medicalTick(s));

export function medicalOptions(s, item, definition) {
  const profile = definition?.components.medical;
  if (!profile?.action) return [];
  const candidates = profile.targets.length
    ? (s.medical?.injuries ?? []).filter(i => profile.targets.includes(i.kind))
    : [null];
  return candidates.map(i => ({
    id: profile.action, label: MEDICAL_LABELS[profile.action],
    params: { id: item.instanceId, ...(i ? { injuryId: i.id } : {}) }
  }));
}

function changedTarget(action, target, medical, profile, at) {
  if (action === 'medical.stabilize') {
    if (target.status !== 'active') return bad('This wound has already stopped worsening');
    target.status = 'stabilized';
    target.until = at + 4 * MEDICAL_HZ;
  } else if (action === 'medical.dress') {
    if (target.dressed || (target.status === 'active' && target.kind === 'open-wound'))
      return bad('Choose a superficial or stabilized wound that still needs a dressing');
    target.dressed = true;
    if (target.status === 'active') {
      target.status = 'stabilized';
      target.until = at + 4 * MEDICAL_HZ;
    } else {
      target.until = at + Math.max(1, Math.ceil((target.until - at) * .7));
    }
  } else if (action === 'medical.care') {
    if (target.care) return bad('Wound care has already been applied');
    target.care = true;
    medical.risk = Math.max(0, medical.risk - MEDICAL_BALANCE.riskCareReduction);
    if (target.status === 'recovering') target.until = at + Math.max(1, Math.ceil((target.until - at) * .8));
  } else if (action === 'medical.comfort') {
    if (medical.comfortUntil > at) return bad('Comfort effect is already active');
    medical.comfortUntil = at + profile.comfortSeconds * MEDICAL_HZ;
    return { ok: true };
  }
  target.changedAt = at;
  target.revision++;
  return { ok: true };
}

function planTreatment(action, p, engine, context, registry, { legacy = false } = {}) {
  const item = engine.get(p.id), definition = item && registry.get(item.definitionId);
  const profile = definition?.components.medical, s = context.survivor?.();
  if (!item || !profile?.action || profile.action !== action || legacy && profile.role !== 'supply')
    return bad('Medical supply is incompatible');
  if (!engine.canUse(p.id) || item.condition < profile.minimumCondition || !s || s.health <= 0)
    return bad('Medical supply is unavailable');
  const permission = context.canStartMedicalAction?.(p, action);
  if (permission && !permission.ok) return permission;
  if (profile.role === 'supply') {
    const permission = context.allowTreatment?.(definition, item);
    if (permission && !permission.ok) return permission;
  }
  const remaining = item.state.consumable?.remaining ?? 0;
  if (!remaining || p.amount !== undefined || p.fraction !== undefined && (!legacy || p.fraction !== remaining))
    return bad('Use one game item or the fixed care charge');
  const careMl = profile.unit === 'care liquid' ? profile.cost : 0;
  const liquid = item.state.liquid?.amountMl ?? 0;
  if (careMl && liquid < careMl) return bad('Too little care liquid remains');
  const fraction = !careMl || liquid === careMl ? remaining : careMl / definition.components.liquid.capacityMl;
  const at = medicalTick(s), medical = clone(survivorState(s));
  const target = medical.injuries.find(injury => injury.id === p.injuryId);
  let health = s.health;
  if (profile.targets.length) {
    if (!target || !profile.targets.includes(target.kind) || target.until <= at)
      return bad('Choose a compatible active injury');
    const change = changedTarget(action, target, medical, profile, at);
    if (!change.ok) return change;
  } else {
    if (p.injuryId || !Number.isFinite(health) || health >= 100) return bad('No health recovery is needed');
    health = Math.min(100, health + profile.health * fraction);
  }
  appendMedicalEvent(medical, action, at, target?.id ?? null, careMl || (health - s.health));
  return { ok: true, fraction, careMl, medical: restoreMedical(medical, at), health };
}

export function treatmentHandler(action, registry, legacy = false) {
  const plan = (p, engine, context) => planTreatment(action, p, engine, context, registry, { legacy });
  return {
    validate: plan,
    duration: (p, engine) => registry.require(engine.get(p.id).definitionId).components.medical.seconds,
    resources: p => [p.id],
    targetStamp: (p, context) => p.injuryId
      ? context.survivor?.()?.medical?.injuries.find(i => i.id === p.injuryId)?.revision
      : undefined,
    execute(p, engine, context) {
      const prepared = plan(p, engine, context);
      if (!prepared.ok) return prepared;
      const s = context.survivor();
      return engine.consumePortion(p.id, { fraction: prepared.fraction }, {
        commit(result) {
          const undo = { health: s.health, medical: s.medical === undefined ? undefined : clone(s.medical) };
          try {
            if (Math.abs(result.portion - prepared.fraction) > 1e-12)
              return bad('Medical resource changed');
            const written = context.writeMedicalEffect?.(s, clone(prepared));
            if (written?.ok === false) throw Error(written.reason ?? 'Treatment write failed');
            s.health = prepared.health;
            s.medical = prepared.medical;
            result.message = MEDICAL_LABELS[action] + ' complete';
            result.treatment = { action, injuryId: p.injuryId ?? null, careMl: prepared.careMl };
            return { ok: true, health: s.health };
          } catch (error) {
            s.health = undo.health;
            if (undo.medical === undefined) delete s.medical;
            else s.medical = undo.medical;
            return bad(error.message);
          }
        }
      });
    }
  };
}

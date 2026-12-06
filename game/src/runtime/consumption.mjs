import { applyNutrition, restoreMetabolism } from 'pz/metabolism.mjs';
import { nutritionFor } from 'pz/nutrition-schema.mjs';
import { deepFreeze } from 'pz/item-registry.mjs';

export const LEGACY_EFFECTS = deepFreeze({
  water: { health: 5, stamina: 40 },
  food: { health: 12, stamina: 28 },
  medicine: { health: 42 },
});

const bad = reason => ({ ok: false, reason });
const defaultWrite = (survivor, values) => {
  Object.assign(survivor, values);
  return { ok: true };
};

export function consumptionEffects(definition, item) {
  const n = nutritionFor(item, definition);
  const legacy = n?.kind === 'drink'
    ? (item?.state.liquid?.quality === 'bottled' ? 'water' : undefined)
    : definition.legacy?.alias;
  const rationRecovery=definition.id==='PZ-FOOD-009'?{health:6,stamina:14}:null;
  return {
    ...LEGACY_EFFECTS[legacy],...rationRecovery,
    ...(n && { hunger: n.hunger, hydration: n.hydration, energy: n.energy }),
  };
}

function vitals(survivor) {
  const { health, stamina } = survivor;
  if (![health, stamina].every(n => Number.isFinite(n) && n >= 0 && n <= 100)) {
    throw Error('Invalid survivor recovery state');
  }
  return { health, stamina, nutrition: restoreMetabolism(survivor.nutrition) };
}

const unchanged = (before, after) => before.health === after.health && before.stamina === after.stamina &&
  ['satiety', 'hydration', 'energy'].every(key => before.nutrition[key] === after.nutrition[key]);

export function planRecovery(survivor, effects, fraction) {
  if (!survivor || !Number.isFinite(fraction) || fraction <= 0 || fraction > 1 ||
      Object.values(effects).some(value => !Number.isFinite(value) || value < 0 || value > 100)) {
    return bad('Invalid recovery plan');
  }
  const before = vitals(survivor);
  if (before.health === 0) return bad('Survivor cannot recover in this state');
  const nutrition = { ...before.nutrition };
  applyNutrition(nutrition, effects, fraction);
  const after = {
    health: Math.min(100, before.health + (effects.health ?? 0) * fraction),
    stamina: Math.min(100, before.stamina + (effects.stamina ?? 0) * fraction),
    nutrition,
  };
  if (unchanged(before, after)) return bad('No recovery needed');
  return { ok: true, before, after };
}

// Runs at the inventory transaction's last fallible step. Restore a partial
// effects write before the engine rejects the staged item mutation.
export function commitRecovery(survivor, effects, fraction, write = defaultWrite) {
  const plan = planRecovery(survivor, effects, fraction);
  if (!plan.ok) return plan;
  try {
    const result = write(survivor, { ...plan.after, nutrition: { ...plan.after.nutrition } });
    if (result?.ok !== true) throw Error(result?.reason ?? 'Recovery write rejected');
    const applied = vitals(survivor);
    if (!unchanged(applied, plan.after) || applied.nutrition.activeMinutes !== plan.after.nutrition.activeMinutes) {
      throw Error('Recovery write did not match the validated plan');
    }
    return { ok: true, before: plan.before, after: applied };
  } catch (error) {
    Object.assign(survivor, plan.before);
    return bad(error.message);
  }
}

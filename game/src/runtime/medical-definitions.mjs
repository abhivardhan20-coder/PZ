import { deepFreeze, plain, safeInt } from 'pz/item-registry.mjs';

export const INJURY_KINDS = Object.freeze(['strain', 'surface-wound', 'open-wound', 'bite-marker']);
const rows = [
  ['supply', 'medical.recover', 1.65, 'unit', 1, 42, [], 'supply pack', 0],
  ['bandage', 'medical.stabilize', 2.4, 'unit', 1, 0, ['open-wound', 'surface-wound'], 'roll', 0],
  ['dressing', 'medical.dress', 1.7, 'unit', 1, 0, ['surface-wound', 'open-wound'], 'sealed packet', 0],
  ['care', 'medical.care', 2, 'care liquid', 10, 0, ['surface-wound', 'open-wound', 'bite-marker'], 'capped bottle', 0],
  ['storage', null, 0, null, 0, 0, [], 'zip pouch', 0],
  ['comfort', 'medical.comfort', 2.1, 'unit', 1, 0, ['strain', 'open-wound', 'surface-wound', 'bite-marker'], 'sealed pack', 50],
  ['recovery', 'medical.recover', 2.25, 'unit', 1, 16, [], 'carton', 0]
];

export const MEDICAL_DEFINITIONS = deepFreeze(Object.fromEntries(rows.map((row, index) => {
  const [role, action, seconds, unit, cost, health, targets, packageType, comfortSeconds] = row;
  return ['PZ-MED-00' + (index + 1), {
    schema: 1, role, action, seconds, unit, cost, health, targets, packageType, comfortSeconds,
    storage: 'ambient', minimumCondition: 1
  }];
})));

export const MEDICAL_LABELS = Object.freeze({
  'medical.stabilize': 'Stabilize wound',
  'medical.dress': 'Dress wound',
  'medical.care': 'Apply wound care',
  'medical.comfort': 'Ease strain',
  'medical.recover': 'Use recovery supplies'
});

export function enrichMedicalDefinition(d) {
  const medical = MEDICAL_DEFINITIONS[d.id];
  if (!medical) return d;
  return {
    ...d, version: 2, components: { ...d.components, medical },
    actions: ['inspect', 'drop', ...(medical.action ? [medical.action] : [])]
  };
}

export function registerMedicalComponent(registry) {
  registry.registerComponent('medical', {
    validateConfig: profile => Object.values(MEDICAL_DEFINITIONS).some(reference =>
      Object.keys(profile).length === Object.keys(reference).length &&
      Object.entries(reference).every(([key, value]) => Array.isArray(value)
        ? Array.isArray(profile[key]) && profile[key].length === value.length &&
          value.every((target, index) => profile[key][index] === target)
        : profile[key] === value)),
    validateDefinition: (d, profile) => MEDICAL_DEFINITIONS[d.id]?.role === profile.role &&
      d.category === 'medical' && !d.components.nutrition &&
      (profile.role === 'storage'
        ? !!d.components.container && !d.components.consumable && !d.components.liquid
        : !!d.components.consumable && !d.components.container &&
          (profile.role === 'care' ? d.components.liquid?.capacityMl === 100 && !d.components.liquid.vessel
            : !d.components.liquid)),
    validateCombinedState: (profile, state) => profile.role !== 'care' ||
      Math.abs(state.consumable.remaining - state.liquid.amountMl / 100) < 1e-12
  });
}

export function registerMedicalMigrations(registry) {
  for (const id of Object.keys(MEDICAL_DEFINITIONS)) {
    registry.registerMigration(id, 1, item => {
      const state = item.state;
      if (id === 'PZ-MED-004') {
        if (!plain(state) || !plain(state.liquid) || !safeInt(state.liquid.amountMl, 0, 100) ||
            !plain(state.consumable) || !Number.isFinite(state.consumable.remaining) ||
            state.consumable.remaining < 0 || state.consumable.remaining > 1)
          throw Error('Invalid legacy care liquid');
        state.consumable.remaining = state.liquid.amountMl / 100;
      }
      return { ...item, definitionVersion: 2 };
    });
  }
}

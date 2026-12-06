import { deepFreeze, finite, plain, safeInt } from 'pz/item-registry.mjs';

// Fictional playable-time budgets, expressed in the fixed survivor clock's minutes.
export const SHELF_LIFE_MINUTES = deepFreeze({
  'PZ-FOOD-002': 720,
  'PZ-FOOD-003': 480,
  'PZ-FOOD-007': 540,
  'PZ-DRINK-003': 300,
});
export const EXPOSURE = deepFreeze({ ambient: 1, chilled: .25, frozen: .08 });
const MAX_MINUTE = 1e9;
export const initialFreshness = () => ({ ageMinutes: 0, sinceMinute: 0, storage: 'ambient' });
export const validShelfLife = config => Object.keys(config).length === 1 && safeInt(config.lifeMinutes, 1, 1e6);
export function validateFreshness(_config, state) {
  return plain(state) && Object.keys(state).length === 3 && finite(state.ageMinutes, 0, MAX_MINUTE) &&
    finite(state.sinceMinute, 0, MAX_MINUTE) && typeof state.storage === 'string' && Object.hasOwn(EXPOSURE, state.storage);
}

export function exposureAge(state, minute = 0) {
  if (!Number.isFinite(minute)) throw Error('Invalid freshness clock');
  return Math.min(MAX_MINUTE, state.ageMinutes + Math.max(0, minute - state.sinceMinute) * EXPOSURE[state.storage]);
}

export function freshnessAt(item, definition, minute = 0) {
  const state = item?.state.perishable;
  if (!state) return null;
  const life = definition.components.perishable.lifeMinutes;
  const ageMinutes = exposureAge(state, minute);
  const ratio = Math.max(0, 1 - ageMinutes / life);
  const stage = ratio === 0 ? 'Spoiled' : ratio <= .25 ? 'Stale' : ratio < .60 ? 'Aging' : 'Fresh';
  const multiplier = ratio === 0 ? 0 : ratio <= .25 ? .65 : ratio < .60 ? .85 : 1;
  return { ageMinutes, percent: ratio * 100, stage, multiplier, storage: state.storage };
}

export function transitionExposure(state, minute, storage) {
  if (!finite(minute, state.sinceMinute, MAX_MINUTE) || !Object.hasOwn(EXPOSURE, storage)) {
    throw Error('Invalid freshness transition');
  }
  return { ageMinutes: exposureAge(state, minute), sinceMinute: minute, storage };
}

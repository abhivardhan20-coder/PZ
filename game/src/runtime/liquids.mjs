import { plain, safeInt, deepFreeze } from 'pz/item-registry.mjs';

export const VESSELS = deepFreeze({
  'PZ-DRINK-001': { type: 'water', vessel: 'reusable' },
  'PZ-DRINK-002': { type: 'juice', vessel: 'disposable' },
  'PZ-DRINK-003': { type: 'milk', vessel: 'disposable' },
  'PZ-DRINK-004': { type: 'water', vessel: 'reusable' },
  'PZ-HOUSE-003': { type: 'water', vessel: 'reusable' },
});

const bad = reason => ({ ok: false, reason });
export const LIQUID_QUALITY = Object.freeze(['bottled', 'potable', 'unknown']);
export const isVessel = d => !!d?.components?.liquid?.vessel;
export const isReusable = d => d?.components?.liquid?.vessel === 'reusable';
export const isDrinkable = item => ['bottled', 'potable'].includes(item?.state.liquid?.quality);
export const initialQuality = type => type === 'water' ? 'bottled' : 'potable';
export const initialLiquid = config => {
  const amountMl = config.initialMl ?? config.capacityMl;
  return config.vessel
    ? { amountMl, open: amountMl === 0, quality: amountMl ? initialQuality(config.type) : null }
    : { amountMl };
};

export function validLiquidState(config, state) {
  if (!plain(state) || !safeInt(state.amountMl, 0, config.capacityMl)) return false;
  if (!config.vessel) return Object.keys(state).length === 1;
  return Object.keys(state).length === 3 && typeof state.open === 'boolean' &&
    (state.amountMl === 0
      ? state.open && state.quality === null
      : LIQUID_QUALITY.includes(state.quality) &&
        (state.quality !== 'bottled' || config.type === 'water') &&
        (state.open || (state.amountMl === config.capacityMl && state.quality === initialQuality(config.type))));
}

// amountMl is authoritative. The old consumable field remains a validated
// projection for packaged drinks and migration compatibility.
export function withLiquid(item, definition, amountMl, quality, open = true) {
  const state = { ...item.state, liquid: { amountMl, open, quality: amountMl ? quality : null } };
  if (state.consumable) state.consumable = { remaining: amountMl / definition.components.liquid.capacityMl };
  return state;
}

export function availableOut(item, definition, amount) {
  if (!isVessel(definition) || !item.state.liquid.open || item.condition <= 0) return bad('Open a usable vessel first');
  if (!safeInt(amount, 1, item.state.liquid.amountMl)) return bad('Invalid liquid quantity');
  return { ok: true };
}

export function availableIn(item, definition, { type, quality, amount }) {
  const vessel = definition?.components?.liquid;
  if (!isReusable(definition) || !item.state.liquid.open || item.condition <= 0) return bad('Target requires an open reusable vessel');
  if (type !== vessel.type) return bad('Incompatible liquid type');
  const old = item.state.liquid;
  if (!LIQUID_QUALITY.includes(quality) || (old.amountMl > 0 && old.quality !== quality)) return bad('Liquids of different qualities cannot be mixed');
  if (!safeInt(amount, 1, vessel.capacityMl - old.amountMl)) return bad('Vessel capacity exceeded');
  return { ok: true };
}

export function planPour(engine, registry, { id, targetId, amount }) {
  if (id === targetId) return bad('Choose a different receiving vessel');
  if (!engine.canUse(id) || !engine.canUse(targetId)) return bad('Both vessels must be accessible and carried');
  const source = engine.get(id), target = engine.get(targetId);
  const d = registry.require(source.definitionId), to = registry.require(target.definitionId);
  const out = availableOut(source, d, amount);
  if (!out.ok) return out;
  const incoming = availableIn(target, to, { type: d.components.liquid.type, quality: source.state.liquid.quality, amount });
  return incoming.ok ? { ok: true, source, target, d, to, amount } : incoming;
}

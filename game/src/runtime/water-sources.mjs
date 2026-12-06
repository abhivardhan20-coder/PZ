import { plain, safeInt, token } from 'pz/item-registry.mjs';
import { availableIn } from 'pz/liquids.mjs';

// No authored tap has both a verified usable supply and an access contract.
// The ornamental basin remains exclusively in Nature's existing ripple path.
export const WATER_FIXTURES = Object.freeze([]);
const bad = reason => ({ ok: false, reason });

export function createWaterSources(definitions = WATER_FIXTURES, saved) {
  const sources = new Map();
  const remaining = {};
  for (const d of definitions) {
    if (!token(d.id) || sources.has(d.id) || d.type !== 'water' || d.quality !== 'potable' ||
        !safeInt(d.amountMl, 1, 1e6) || !Number.isFinite(d.seconds) || d.seconds <= 0 ||
        d.seconds > 60 || typeof d.point !== 'function' || typeof d.label !== 'string') {
      throw Error('Invalid bounded water source');
    }
    sources.set(d.id, Object.freeze({ ...d }));
    remaining[d.id] = d.amountMl;
  }
  if (saved !== undefined) {
    if (!plain(saved) || saved.schema !== 1 || !plain(saved.remaining) ||
        Object.keys(saved.remaining).length !== sources.size ||
        [...sources.values()].some(d => !safeInt(saved.remaining[d.id], 0, d.amountMl))) {
      throw Error('Invalid water supply save');
    }
    Object.assign(remaining, saved.remaining);
  }
  function plan(id, amount) {
    const source = sources.get(id);
    if (!source || !safeInt(amount, 1, remaining[id])) return bad('Water source unavailable or depleted');
    return { ok: true, source, amount, before: remaining[id], after: remaining[id] - amount };
  }
  function spend(id, amount, expected) {
    const change = plan(id, amount);
    if (!change.ok || change.before !== expected) return bad('Water supply changed');
    remaining[id] = change.after;
    return { ok: true, before: change.before, after: change.after };
  }
  return Object.freeze({ get: id => sources.get(id), amount: id => remaining[id] ?? 0, plan, spend,
    snapshot: () => ({ schema: 1, remaining: { ...remaining } }) });
}

export function planFill(engine, registry, services, { id, sourceId, amount }) {
  if (!services.canReachSource?.(sourceId)) return bad('No reachable drinking-water source');
  if (!engine.canUse(id)) return bad('Carry an accessible reusable vessel');
  const supply = services.waterSources?.plan(sourceId, amount);
  if (!supply?.ok) return supply ?? bad('Water source unavailable');
  const item = engine.get(id), definition = registry.require(item.definitionId);
  const {type, quality} = supply.source;
  const check = availableIn(item, definition, {type, quality, amount});
  return check.ok ? { ...supply, type, quality } : check;
}

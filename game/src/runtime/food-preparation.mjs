import { deepFreeze } from 'pz/item-registry.mjs';
import { nutritionPortion } from 'pz/nutrition-schema.mjs';

export const FOOD_RECIPES = deepFreeze({
  'open-beans': {
    id: 'open-beans', label: 'Open beans', input: 'PZ-FOOD-004', units: 1,
    tool: { definitionId: 'PZ-TOOL-005', capability: 'cutting', minCondition: 10 },
    station: 'no-heat', seconds: 2.25, transform: 'unseal', packaging: 'retain attached can',
  },
  'portion-ration': {
    id: 'portion-ration', label: 'Set aside 115 g of ration', input: 'PZ-FOOD-001', grams: 115,
    station: 'no-heat', seconds: 1.8, transform: 'portion', output: 'PZ-FOOD-009',
    packaging: 'retain original pack on remaining ration',
  },
});

export function foodReady(item, definition) {
  const status = definition.components.nutrition?.preparation;
  return status === 'ready' || status === 'open' && item.state.preparation?.opened;
}

const bad = reason => ({ ok: false, reason });
export function planPreparation(engine, registry, params) {
  const { id, recipeId, toolId, destination = {kind:'player'} } = params;
  const recipe = Object.hasOwn(FOOD_RECIPES, recipeId) ? FOOD_RECIPES[recipeId] : null;
  const item = engine.get(id);
  if (!recipe || !engine.canUse(id) || item.definitionId !== recipe.input || item.condition <= 0) {
    return bad('Required ingredient unavailable');
  }
  if (recipe.tool) {
    const tool = engine.get(toolId), spec = tool && registry.require(tool.definitionId);
    if (!engine.canUse(toolId) || tool.definitionId !== recipe.tool.definitionId ||
        tool.condition < recipe.tool.minCondition || !spec.components.tool?.capabilities.includes(recipe.tool.capability)) {
      return bad('Carry a usable can opener');
    }
  }
  if (recipe.transform === 'unseal') {
    return item.state.preparation.opened ? bad('Can already open') : { ok:true, recipe, item };
  }
  const d = registry.require(item.definitionId);
  if (nutritionPortion(item,d) <= recipe.grams) return bad('A full ration is required to set aside a portion');
  if (!engine.canStoreCarried(destination)) return bad('Choose an accessible carried destination');
  return { ok:true, recipe, item, destination };
}

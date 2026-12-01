// GLOWCAP HOLLOW — the 12 recipes. Every recipe spends one resource
// to answer one danger: light, hunger, cold, teeth, rain, the dark.
import { RECIPES } from './config.js';
import { placeStructure } from './build.js';

export function recipeById(id) {
  return RECIPES.find((r) => r.id === id) ?? null;
}

export function canCraft(state, id) {
  const recipe = recipeById(id);
  if (!recipe) return false;
  const player = state.player;
  for (const [kind, amount] of Object.entries(recipe.cost)) {
    if (player.inv[kind] < amount) return false;
  }
  return true;
}

export function recipeMissing(state, id) {
  const recipe = recipeById(id);
  if (!recipe) return '';
  const player = state.player;
  const parts = [];
  for (const [kind, amount] of Object.entries(recipe.cost)) {
    if (player.inv[kind] < amount) parts.push(`${amount - player.inv[kind]} ${kind}`);
  }
  return parts.join(', ');
}

/** Craft one recipe by id. Returns true when the craft went through. */
export function applyRecipe(state, id, addFloat, addLog) {
  const recipe = recipeById(id);
  const player = state.player;
  if (!recipe || !canCraft(state, id)) {
    if (recipe) addLog(`Need ${recipeMissing(state, id)} for ${recipe.name}.`);
    return false;
  }
  if (id === 'stew' && !state.structures.some((s) => s.kind === 'campfire')) {
    addLog('Build a campfire before cooking stew.');
    return false;
  }
  for (const [kind, amount] of Object.entries(recipe.cost)) {
    player.inv[kind] -= amount;
  }
  state.stats.crafts += 1;
  switch (id) {
    case 'torch':
      player.hasTorch = true;
      addFloat(player.x, player.y - 44, 'TORCH LIT', '#f2c94c');
      break;
    case 'lantern':
      player.hasLantern = true;
      player.fuel = 100;
      addFloat(player.x, player.y - 44, 'LANTERN LIT — FUEL 100%', '#ffd76a');
      break;
    case 'campfire':
      placeStructure(state, 'campfire', player.x, player.y + 40);
      addFloat(player.x, player.y - 44, 'CAMPFIRE BUILT', '#ff9a3d');
      break;
    case 'stew':
      state.cooking.push({ id: 'stew', t: 6, total: 6 });
      addLog('Spore Stew is cooking — 0:06.');
      break;
    case 'poultice':
      state.cooking.push({ id: 'poultice', t: 3, total: 3 });
      addLog('Poultice is brewing.');
      break;
    case 'spear':
      player.hasSpear = true;
      addFloat(player.x, player.y - 44, 'WOODEN SPEAR', '#c98f4e');
      break;
    case 'trap':
      placeStructure(state, 'trap', player.x, player.y + 30);
      addFloat(player.x, player.y - 44, 'SPIKE TRAP SET', '#9aa3ad');
      break;
    case 'palisade':
      if (!placeStructure(state, 'palisade', 0, 0)) {
        addLog('The palisade ring is complete.');
        return true;
      }
      addFloat(player.x, player.y - 44, 'PALISADE RAISED', '#c98f4e');
      break;
    case 'hood':
      player.hasHood = true;
      addFloat(player.x, player.y - 44, 'RAIN HOOD ON', '#7fd66a');
      break;
    case 'bomb':
      player.bombs += 1;
      addFloat(player.x, player.y - 44, 'SPORE BOMB READY [B]', '#59f2d6');
      break;
    case 'waterskin':
      player.hasWaterskin = true;
      addFloat(player.x, player.y - 44, 'WATERSKIN — DEW +1', '#7ec8f2');
      break;
    case 'greatlantern':
      placeStructure(state, 'greatlantern', 0, 0);
      addFloat(player.x, player.y - 44, 'GREAT LANTERN FRAME RAISED — FEED IT 12 GLOWCAPS [E]', '#ffd76a');
      break;
    default:
      break;
  }
  return true;
}

/** Cooking finishes over time: stew and poultices land in the pack. */
export function updateCooking(state, dt, addFloat) {
  const player = state.player;
  for (let i = state.cooking.length - 1; i >= 0; i -= 1) {
    const job = state.cooking[i];
    job.t -= dt;
    if (job.t > 0) continue;
    state.cooking.splice(i, 1);
    state.stats.cooked += 1;
    if (job.id === 'stew') {
      player.stew += 1;
      addFloat(player.x, player.y - 44, 'SPORE STEW READY [F]', '#7fd66a');
    } else {
      player.poultice += 1;
      addFloat(player.x, player.y - 44, 'POULTICE READY [F]', '#7ec8f2');
    }
  }
}

// GLOWCAP HOLLOW — gathering: hold E beside a node and the Warden
// works it down hit by hit. Dew only gathers at dawn, which is what
// makes the dawn worth waking for.
import { NODE, PLAYER } from './config.js';
import { randomInt } from './random.js';

const CHANNEL = 0.65;
const KIND_LABEL = {
  glowcap: 'GLOWCAP', timber: 'TIMBER', stone: 'STONE',
  fernroot: 'FERNROOT', resin: 'RESIN', dew: 'DEW',
};

export function nearestNode(state) {
  const player = state.player;
  let best = null;
  let bestD = PLAYER.gatherRange;
  for (const node of state.nodes) {
    if (node.hits <= 0) continue;
    if (NODE[node.kind].dawnOnly && state.phase !== 'dawn') continue;
    const d = Math.hypot(player.x - node.x, player.y - node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

export function updateGather(state, input, dt, addFloat) {
  const player = state.player;
  const node = nearestNode(state);
  state.gather.node = node;
  if (!input.gather || !node) {
    state.gather.progress = 0;
    return 0;
  }
  state.gather.progress += dt / CHANNEL;
  player.facing = Math.atan2(node.y - player.y, node.x - player.x);
  if (state.gather.progress < 1) return 0;
  state.gather.progress = 0;
  node.hits -= 1;
  const def = NODE[node.kind];
  let amount = randomInt(state.random, def.yieldMin, def.yieldMax);
  if (node.kind === 'dew' && player.hasWaterskin) amount += 1;
  player.inv[node.kind] += amount;
  state.stats.gathered += amount;
  addFloat(node.x, node.y - 30, `+${amount} ${KIND_LABEL[node.kind]}`, def.color);
  if (node.hits <= 0) node.respawnT = def.respawn;
  return 4;
}

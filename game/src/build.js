// GLOWCAP HOLLOW — building: the campfire, the palisade ring that
// holds the night back, spike traps, and the Great Lantern frame.
import { CAMP, PALISADE_HP } from './config.js';

/** Palisade slots: 8 segments around the camp clearing. */
const RING_SLOTS = [
  { x: CAMP.x - 150, y: CAMP.y - 105 }, { x: CAMP.x, y: CAMP.y - 135 }, { x: CAMP.x + 150, y: CAMP.y - 105 },
  { x: CAMP.x - 170, y: CAMP.y + 5 }, { x: CAMP.x + 170, y: CAMP.y + 5 },
  { x: CAMP.x - 150, y: CAMP.y + 115 }, { x: CAMP.x, y: CAMP.y + 140 }, { x: CAMP.x + 150, y: CAMP.y + 115 },
];

export function placeStructure(state, kind, x, y) {
  if (kind === 'campfire') {
    const existing = state.structures.find((s) => s.kind === 'campfire');
    if (existing) {
      existing.x = x;
      existing.y = y;
      return true;
    }
    state.structures.push({ kind, x, y, hp: 999, maxHp: 999 });
    return true;
  }
  if (kind === 'palisade') {
    for (const slot of RING_SLOTS) {
      const taken = state.structures.some((s) => s.kind === 'palisade' && s.slotX === slot.x && s.slotY === slot.y && s.hp > 0);
      if (!taken) {
        state.structures.push({ kind, x: slot.x, y: slot.y, slotX: slot.x, slotY: slot.y, hp: PALISADE_HP, maxHp: PALISADE_HP });
        return true;
      }
    }
    return false;
  }
  if (kind === 'trap') {
    const traps = state.structures.filter((s) => s.kind === 'trap');
    if (traps.length >= 4) return false;
    state.structures.push({ kind, x, y, hp: 1, maxHp: 1, armed: true });
    return true;
  }
  if (kind === 'greatlantern') {
    if (state.greatLantern) return false;
    const lantern = { kind, x: CAMP.x + 96, y: CAMP.y - 70, hp: 999, maxHp: 999, glowcaps: 0 };
    state.structures.push(lantern);
    state.greatLantern = lantern;
    return true;
  }
  return false;
}

/** Spike traps fire once: 40 damage to the first predator that steps on them. */
export function updateTraps(state, addFloat) {
  for (let i = state.structures.length - 1; i >= 0; i -= 1) {
    const trap = state.structures[i];
    if (trap.kind !== 'trap' || !trap.armed) continue;
    const victim = state.predators.find((p) => Math.hypot(p.x - trap.x, p.y - trap.y) < 30);
    if (!victim) continue;
    trap.armed = false;
    state.structures.splice(i, 1);
    victim.hp -= 40;
    victim.hitFlash = 0.2;
    state.stats.repelled += 1;
    addFloat(trap.x, trap.y - 26, 'TRAP! −40', '#f2c94c');
  }
}

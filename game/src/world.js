// GLOWCAP HOLLOW — the world: one day-night cycle, the camp, the
// nodes, the predators, the weather. Everything the game simulates
// lives in `state`; every step is fixed 1/60 s and every roll comes
// from the seeded random, so the same seed always plays the same game.
import { BOMB_BANISH, BOMB_RADIUS, CAMP, CYCLE, FIELD, LIGHT, NODE, NIGHTS_TO_WIN, PALISADE_HP, PLAYER, STEP } from './config.js';
import { randomInt } from './random.js';
import { applyDamage, createPlayer, eatFood, movePlayer } from './player.js';
import { spawnNightPredators, updatePredators } from './predators.js';
import { updateGather } from './gather.js';
import { applyRecipe, updateCooking } from './craft.js';
import { placeStructure, updateTraps } from './build.js';
import { swingSpear } from './combat.js';

export const EVENT_OVER = 1;
export const EVENT_HIT = 2;
export const EVENT_PICKUP = 4;
export const EVENT_CRAFT = 8;

/** Seconds in one full day, and the phase boundaries inside it. */
export const DAY_LENGTH = CYCLE.day + CYCLE.dusk + CYCLE.night + CYCLE.dawn;

function phaseAt(elapsed) {
  const t = elapsed % DAY_LENGTH;
  if (t < CYCLE.day) return { phase: 'day', left: CYCLE.day - t };
  if (t < CYCLE.day + CYCLE.dusk) return { phase: 'dusk', left: CYCLE.day + CYCLE.dusk - t };
  if (t < CYCLE.day + CYCLE.dusk + CYCLE.night) return { phase: 'night', left: CYCLE.day + CYCLE.dusk + CYCLE.night - t };
  return { phase: 'dawn', left: DAY_LENGTH - t };
}

function scatterNodes(random) {
  const nodes = [];
  const kinds = [
    ['glowcap', 9], ['timber', 7], ['stone', 6],
    ['fernroot', 7], ['resin', 5], ['dew', 6],
  ];
  for (const [kind, count] of kinds) {
    for (let i = 0; i < count; i += 1) {
      let x = 0;
      let y = 0;
      for (let tries = 0; tries < 12; tries += 1) {
        x = 60 + random() * (FIELD.width - 120);
        y = 110 + random() * (FIELD.height - 200);
        const dx = x - CAMP.x;
        const dy = y - CAMP.y;
        if (dx * dx + dy * dy > 150 * 150) break;
      }
      nodes.push({ kind, x, y, hits: NODE[kind].hits, hitsMax: NODE[kind].hits, respawnT: 0, sway: random() * 6.28 });
    }
  }
  return nodes;
}

function freshState(random) {
  return {
    random,
    elapsed: 0,
    day: 1,
    phase: 'day',
    phaseLeft: CYCLE.day,
    nightSpawned: 0,
    rainTonight: false,
    raining: false,
    player: createPlayer(),
    nodes: scatterNodes(random),
    burrows: [
      { x: 190, y: 520 }, { x: 1110, y: 360 }, { x: 1050, y: 600 },
    ],
    predators: [],
    structures: [],
    floats: [],
    particles: [],
    log: [],
    stats: { gathered: 0, repelled: 0, crafts: 0, kills: 0, cooked: 0 },
    craftOpen: false,
    cooking: [],
    gather: { node: null, progress: 0 },
    banner: '',
    bannerT: 0,
    shake: 0,
    hitstop: 0,
    over: null,
    lanternLit: false,
    greatLantern: null,
    sporeRain: false,
  };
}

export function createWorld(random) {
  let state = freshState(random);

  function reset() {
    state = freshState(random);
  }

  function addFloat(x, y, text, color) {
    state.floats.push({ x, y, text, color: color ?? '#eef4ff', t: 0, life: 1.4 });
    if (state.floats.length > 24) state.floats.shift();
  }

  function addLog(text) {
    state.log.push(text);
    if (state.log.length > 4) state.log.shift();
  }

  function nightFalls() {
    state.nightSpawned = state.day;
    state.rainTonight = state.random() < 0.3;
    state.raining = state.rainTonight;
    spawnNightPredators(state);
    state.banner = state.day >= NIGHTS_TO_WIN ? 'THE SEVENTH NIGHT — HOLD THE LIGHT!' : `NIGHT ${state.day} FALLS — HOLD THE LIGHT!`;
    state.bannerT = 3.2;
    addLog(state.rainTonight ? 'Spore rain tonight — find shelter or wear a hood.' : 'The hounds are out. Stay in the light.');
  }

  function dawnBreaks() {
    for (const predator of state.predators) predator.fleeing = true;
    state.raining = false;
    if (state.day >= NIGHTS_TO_WIN) {
      const lit = state.greatLantern !== null && state.greatLantern.glowcaps >= 12;
      state.over = lit
        ? { win: true, cause: 'DAWN OF THE SEVENTH DAY — THE HOLLOW HOLDS ITS LIGHT' }
        : { win: false, cause: 'THE LIGHT WENT OUT — the Great Lantern was never lit' };
      return;
    }
    state.banner = 'DAWN BREAKS — DEW ON THE LEAVES';
    state.bannerT = 2.6;
  }

  function step(dt, input, attract) {
    if (state.over) return 0;
    let events = 0;
    const before = phaseAt(state.elapsed);
    state.elapsed += dt;
    const now = phaseAt(state.elapsed);
    state.phase = now.phase;
    state.phaseLeft = now.left;
    state.day = Math.min(NIGHTS_TO_WIN, Math.floor(state.elapsed / DAY_LENGTH) + 1);
    if (before.phase !== now.phase) {
      if (now.phase === 'night' && state.nightSpawned !== state.day) nightFalls();
      if (now.phase === 'dawn') dawnBreaks();
      if (now.phase === 'day') state.banner = '';
    }
    if (state.over) return EVENT_OVER;

    const player = state.player;
    // Hunger ticks down; starvation eats health.
    player.hunger -= PLAYER.hungerDrain * dt;
    if (player.hunger <= 0) {
      player.hunger = 0;
      player.starveT = (player.starveT ?? 0) + dt;
      if (player.starveT >= PLAYER.starveEvery) {
        player.starveT = 0;
        if (applyDamage(state, PLAYER.starveHp, 'Starved')) events |= EVENT_OVER;
      }
    }
    // Lantern fuel burns faster at night.
    if (player.hasLantern && player.fuel > 0) {
      player.fuel = Math.max(0, player.fuel - (now.phase === 'night' ? LIGHT.fuelDrainNight : LIGHT.fuelDrainDay) * dt);
    }
    // Spore rain hurts anyone caught outside shelter without a hood.
    if (state.raining && now.phase === 'night' && !player.hasHood) {
      const dx = player.x - CAMP.x;
      const dy = player.y - CAMP.y;
      const nearFire = state.structures.some((s) => s.kind === 'campfire' && (player.x - s.x) ** 2 + (player.y - s.y) ** 2 < LIGHT.campfire * LIGHT.campfire);
      if (dx * dx + dy * dy > 170 * 170 && !nearFire) {
        player.rainT = (player.rainT ?? 0) + dt;
        if (player.rainT >= 1) {
          player.rainT = 0;
          if (applyDamage(state, 2, 'Spore rain')) events |= EVENT_OVER;
        }
      }
    }

    if (state.hitstop > 0) {
      state.hitstop -= dt;
    } else {
      movePlayer(state, input, dt);
      events |= updateGather(state, input, dt, addFloat);
      events |= updatePredators(state, dt, addFloat);
      updateTraps(state, addFloat);
      updateCooking(state, dt, addFloat);
    }

    // Input actions, in priority order.
    if (input.eat) {
      input.eat = false;
      if (eatFood(state, addFloat)) events |= EVENT_PICKUP;
    }
    if (input.attack) {
      input.attack = false;
      events |= swingSpear(state, input, addFloat);
    }
    if (input.craft !== null) {
      const id = input.craft;
      input.craft = null;
      if (applyRecipe(state, id, addFloat, addLog)) events |= EVENT_CRAFT;
    }
    if (input.bomb) {
      input.bomb = false;
      if (player.bombs > 0) {
        player.bombs -= 1;
        let banished = 0;
        for (const predator of state.predators) {
          const dx = predator.x - player.x;
          const dy = predator.y - player.y;
          if (dx * dx + dy * dy < BOMB_RADIUS * BOMB_RADIUS) {
            predator.banishedT = BOMB_BANISH;
            banished += 1;
          }
        }
        state.stats.repelled += banished;
        addFloat(player.x, player.y - 40, `SPORE BOMB — ${banished} BANISHED`, '#59f2d6');
      }
    }
    if (input.toggleLantern) {
      input.toggleLantern = false;
      player.lanternDim = !player.lanternDim;
      addLog(player.lanternDim ? 'Lantern dimmed — the moths drift away.' : 'Lantern bright — the hounds keep their distance.');
    }
    if (input.install) {
      input.install = false;
      const lantern = state.greatLantern;
      if (lantern) {
        const dx = player.x - lantern.x;
        const dy = player.y - lantern.y;
        if (dx * dx + dy * dy < 90 * 90 && lantern.glowcaps < 12 && player.inv.glowcap > 0) {
          player.inv.glowcap -= 1;
          lantern.glowcaps += 1;
          addFloat(lantern.x, lantern.y - 46, `GREAT LANTERN ${lantern.glowcaps}/12`, '#ffd76a');
          if (lantern.glowcaps === 12) {
            state.lanternLit = true;
            state.banner = 'THE GREAT LANTERN IS LIT!';
            state.bannerT = 3;
          }
        }
      }
    }

    // Ambient drifting spores, seeded.
    if (state.particles.length < 60 && state.random() < 0.25) {
      state.particles.push({
        x: state.random() * FIELD.width, y: FIELD.height + 6,
        vx: (state.random() - 0.5) * 12, vy: -8 - state.random() * 14,
        t: 0, life: 6 + state.random() * 6, color: state.random() < 0.5 ? '#59f2d6' : '#f2c94c', size: 1 + state.random() * 2,
      });
    }
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const p = state.particles[i];
      p.t += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.t > p.life || p.y < -10) state.particles.splice(i, 1);
    }
    for (let i = state.floats.length - 1; i >= 0; i -= 1) {
      const f = state.floats[i];
      f.t += dt;
      if (f.t > f.life) state.floats.splice(i, 1);
    }
    if (state.bannerT > 0) state.bannerT -= dt;
    if (state.shake > 0) state.shake -= dt;

    // Node respawns.
    for (const node of state.nodes) {
      if (node.hits <= 0) {
        node.respawnT -= dt;
        if (node.respawnT <= 0) node.hits = node.hitsMax;
      }
    }

    if (state.over) return EVENT_OVER | events;
    return events;
  }

  function score() {
    const s = state.stats;
    return state.day * 1000 + s.gathered * 10 + s.repelled * 50 + s.crafts * 20 + s.kills * 25;
  }

  return {
    get state() { return state; },
    reset,
    step,
    score,
    addFloat,
    addLog,
    placeStructure: (kind, x, y) => placeStructure(state, kind, x, y),
  };
}

export { PALISADE_HP };

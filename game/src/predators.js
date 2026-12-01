// GLOWCAP HOLLOW — the three predators, each with a name, a shape
// and a behaviour the enemy panel can state in one line.
import { CAMP, FIELD, HOUND, LIGHT, MOTH, THORNBACK } from './config.js';
import { randomInt } from './random.js';
import { applyDamage } from './player.js';

function makePredator(type, x, y, random) {
  const base = { type, x, y, angle: 0, attackT: 0, state: 'hunt', stateT: 0, fleeing: false, banishedT: 0, tx: x, ty: y, hitFlash: 0 };
  if (type === 'hound') return { ...base, hp: HOUND.hp, speed: HOUND.speed };
  if (type === 'moth') return { ...base, hp: MOTH.hp, speed: MOTH.speed, orbit: random() * 6.28 };
  return { ...base, hp: THORNBACK.hp, speed: THORNBACK.speed };
}

/** What the night brings: hounds in a pack, moths to the light, a thornback from night 3. */
export function spawnNightPredators(state) {
  const random = state.random;
  const night = state.day;
  const hounds = 2 + (night >= 4 ? 1 : 0) + (night >= 7 ? 1 : 0);
  for (let i = 0; i < hounds; i += 1) {
    const edge = randomInt(random, 0, 3);
    const x = edge === 0 ? 40 : edge === 1 ? FIELD.width - 40 : 60 + random() * (FIELD.width - 120);
    const y = edge === 2 ? 120 : edge === 3 ? FIELD.height - 40 : 120 + random() * (FIELD.height - 240);
    state.predators.push(makePredator('hound', x, y, random));
  }
  const moths = 2 + Math.floor(night / 2);
  for (let i = 0; i < moths; i += 1) {
    state.predators.push(makePredator('moth', 100 + random() * (FIELD.width - 200), 130 + random() * 160, random));
  }
  if (night >= 3) {
    state.predators.push(makePredator('thornback', random() < 0.5 ? 120 : FIELD.width - 120, 300 + random() * 240, random));
  }
  if (night >= 6) {
    state.predators.push(makePredator('thornback', FIELD.width / 2 + (random() - 0.5) * 500, 620, random));
  }
}

function nearestLight(state, x, y) {
  const player = state.player;
  let best = null;
  let bestD = Infinity;
  const consider = (lx, ly, radius) => {
    const d = Math.hypot(x - lx, y - ly);
    if (d < bestD) {
      bestD = d;
      best = { x: lx, y: ly, radius };
    }
  };
  if (player.hasLantern && player.fuel > 0) {
    consider(player.x, player.y, player.lanternDim ? LIGHT.lanternDim : LIGHT.lantern);
  } else if (player.hasTorch) {
    consider(player.x, player.y, 84);
  }
  for (const s of state.structures) {
    if (s.kind === 'campfire') consider(s.x, s.y, LIGHT.campfire);
    if (s.kind === 'greatlantern' && s.glowcaps >= 12) consider(s.x, s.y, LIGHT.greatLantern);
  }
  return best;
}

function insideLight(state, x, y) {
  const light = nearestLight(state, x, y);
  return light !== null && Math.hypot(x - light.x, y - light.y) < light.radius;
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x;
  const dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1) return;
  p.x += (dx / d) * speed * dt;
  p.y += (dy / d) * speed * dt;
  p.angle = Math.atan2(dy, dx);
}

export function updatePredators(state, dt, addFloat) {
  const player = state.player;
  let events = 0;
  for (let i = state.predators.length - 1; i >= 0; i -= 1) {
    const p = state.predators[i];
    if (p.hitFlash > 0) p.hitFlash -= dt;
    if (p.attackT > 0) p.attackT -= dt;
    if (p.hp <= 0) {
      state.predators.splice(i, 1);
      state.stats.kills += 1;
      state.stats.repelled += 1;
      addFloat(p.x, p.y - 30, p.type === 'hound' ? 'HOUND DOWN +25' : p.type === 'moth' ? 'MOTH DOWN +25' : 'THORNBACK DOWN +25', '#f2c94c');
      continue;
    }
    if (p.banishedT > 0) {
      p.banishedT -= dt;
      moveToward(p, p.x < FIELD.width / 2 ? -60 : FIELD.width + 60, p.y, 260, dt);
      if (p.x < -50 || p.x > FIELD.width + 50) state.predators.splice(i, 1);
      continue;
    }
    if (p.fleeing) {
      const burrow = state.burrows[i % state.burrows.length];
      moveToward(p, burrow.x, burrow.y, p.speed * 1.2, dt);
      if (Math.hypot(p.x - burrow.x, p.y - burrow.y) < 24) state.predators.splice(i, 1);
      continue;
    }
    if (p.type === 'hound') updateHound(state, p, dt);
    else if (p.type === 'moth') updateMoth(state, p, dt);
    else updateThornback(state, p, dt);
  }
  return events;
}

function updateHound(state, p, dt) {
  const player = state.player;
  const dPlayer = Math.hypot(player.x - p.x, player.y - p.y);
  // A hound will not step into the light: it circles the edge instead.
  if (insideLight(state, p.x, p.y)) {
    const light = nearestLight(state, p.x, p.y);
    const away = Math.atan2(p.y - light.y, p.x - light.x);
    p.x += Math.cos(away) * HOUND.speed * dt;
    p.y += Math.sin(away) * HOUND.speed * dt;
    p.angle = away;
    return;
  }
  // If the Warden hides behind the palisade ring, the pack chews the wall.
  const dCamp = Math.hypot(player.x - CAMP.x, player.y - CAMP.y);
  const wall = state.structures.find((s) => s.kind === 'palisade' && s.hp > 0 && Math.hypot(p.x - s.x, p.y - s.y) < 46);
  if (wall && dCamp < 150) {
    if (p.attackT <= 0) {
      p.attackT = HOUND.attackCooldown;
      wall.hp -= 6;
      if (wall.hp <= 0) {
        state.log.push('A palisade broke!');
        if (state.log.length > 4) state.log.shift();
      }
    }
    return;
  }
  if (dPlayer > HOUND.attackRange) {
    moveToward(p, player.x, player.y, HOUND.speed, dt);
  } else if (p.attackT <= 0) {
    p.attackT = HOUND.attackCooldown;
    if (applyDamage(state, HOUND.damage, 'Killed by Spore Hound')) {
      // The world step reads state.over on its next line.
    }
  }
}

function updateMoth(state, p, dt) {
  const player = state.player;
  const light = nearestLight(state, p.x, p.y);
  if (!light) {
    p.orbit += dt * 0.5;
    p.x += Math.cos(p.orbit) * 30 * dt;
    p.y += Math.sin(p.orbit) * 20 * dt;
    return;
  }
  // Moths circle the brightest light and drink it: each bite drains fuel.
  p.orbit += dt * 1.6;
  const targetX = light.x + Math.cos(p.orbit) * 82;
  const targetY = light.y + Math.sin(p.orbit) * 56;
  moveToward(p, targetX, targetY, MOTH.speed, dt);
  const dPlayer = Math.hypot(player.x - p.x, player.y - p.y);
  if (dPlayer < MOTH.attackRange && p.attackT <= 0) {
    p.attackT = MOTH.attackCooldown;
    player.fuel = Math.max(0, player.fuel - MOTH.drainFuel);
    applyDamage(state, MOTH.damage, 'Killed by Glow Moth');
  }
}

function updateThornback(state, p, dt) {
  const player = state.player;
  const dPlayer = Math.hypot(player.x - p.x, player.y - p.y);
  if (p.state === 'telegraph') {
    p.stateT -= dt;
    if (p.stateT <= 0) {
      p.state = 'charge';
      p.stateT = 0.7;
      p.tx = player.x;
      p.ty = player.y;
      p.angle = Math.atan2(p.ty - p.y, p.tx - p.x);
    }
    return;
  }
  if (p.state === 'charge') {
    p.stateT -= dt;
    p.x += Math.cos(p.angle) * THORNBACK.chargeSpeed * dt;
    p.y += Math.sin(p.angle) * THORNBACK.chargeSpeed * dt;
    if (dPlayer < 40 && p.attackT <= 0) {
      p.attackT = THORNBACK.attackCooldown;
      applyDamage(state, THORNBACK.chargeDamage, 'Killed by Thornback');
      p.state = 'recover';
      p.stateT = 1.2;
    }
    if (p.stateT <= 0) {
      p.state = 'recover';
      p.stateT = 1.2;
    }
    return;
  }
  if (p.state === 'recover') {
    p.stateT -= dt;
    if (p.stateT <= 0) p.state = 'hunt';
    return;
  }
  if (dPlayer < THORNBACK.chargeRange && p.attackT <= 0) {
    p.state = 'telegraph';
    p.stateT = THORNBACK.telegraph;
    p.tx = player.x;
    p.ty = player.y;
    return;
  }
  if (dPlayer > 60) moveToward(p, player.x, player.y, THORNBACK.speed, dt);
}

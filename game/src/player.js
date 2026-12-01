// GLOWCAP HOLLOW — the Warden: movement, dodge-roll, eating, damage.
import { CAMP, FIELD, PLAYER } from './config.js';

export function createPlayer() {
  return {
    x: CAMP.x,
    y: CAMP.y + 60,
    vx: 0,
    vy: 0,
    facing: 0,
    hp: PLAYER.maxHp,
    hunger: PLAYER.maxHunger,
    inv: { glowcap: 0, timber: 0, stone: 0, fernroot: 0, resin: 0, dew: 0 },
    fuel: 100,
    hasLantern: false,
    lanternDim: false,
    hasTorch: false,
    hasSpear: false,
    hasHood: false,
    hasWaterskin: false,
    stew: 0,
    poultice: 0,
    bombs: 0,
    dodgeT: 0,
    dodgeCooldown: 0,
    invulnT: 0,
    attackCooldown: 0,
    starveT: 0,
    rainT: 0,
    gatherT: 0,
  };
}

/** Move the player from WASD input; Space starts a dodge-roll. */
export function movePlayer(state, input, dt) {
  const player = state.player;
  if (player.dodgeCooldown > 0) player.dodgeCooldown -= dt;
  if (player.invulnT > 0) player.invulnT -= dt;
  if (player.attackCooldown > 0) player.attackCooldown -= dt;

  let dx = (input.right ? 1 : 0) - (input.left ? 1 : 0);
  let dy = (input.down ? 1 : 0) - (input.up ? 1 : 0);
  const len = Math.hypot(dx, dy);
  if (len > 0) {
    dx /= len;
    dy /= len;
    player.facing = Math.atan2(dy, dx);
  }
  if (input.dodge && player.dodgeCooldown <= 0 && len > 0) {
    input.dodge = false;
    player.dodgeT = PLAYER.dodgeTime;
    player.dodgeCooldown = PLAYER.dodgeCooldown;
    player.invulnT = Math.max(player.invulnT, PLAYER.invulnerable);
  }
  const speed = player.dodgeT > 0 ? PLAYER.dodgeSpeed : PLAYER.speed;
  if (player.dodgeT > 0) player.dodgeT -= dt;
  player.x = Math.min(FIELD.width - 30, Math.max(30, player.x + dx * speed * dt));
  player.y = Math.min(FIELD.height - 30, Math.max(96, player.y + dy * speed * dt));
}

/** F eats the best food on hand. Stew first, then raw fernroot. Returns true when something was eaten. */
export function eatFood(state, addFloat) {
  const player = state.player;
  if (player.stew > 0) {
    player.stew -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 40);
    player.hp = Math.min(PLAYER.maxHp, player.hp + 15);
    addFloat(player.x, player.y - 44, '+40 HUNGER  +15 HP', '#7fd66a');
    return true;
  }
  if (player.inv.fernroot > 0) {
    player.inv.fernroot -= 1;
    player.hunger = Math.min(PLAYER.maxHunger, player.hunger + 15);
    addFloat(player.x, player.y - 44, '+15 HUNGER', '#7fd66a');
    // Raw fernroot risks Spore Sickness: a seeded roll, never a bare Math.random.
    if (state.random() < 0.25) {
      player.hp = Math.max(1, player.hp - 5);
      addFloat(player.x, player.y - 64, 'SPORE SICKNESS −5', '#ff6b5e');
    }
    return true;
  }
  if (player.poultice > 0) {
    player.poultice -= 1;
    player.hp = Math.min(PLAYER.maxHp, player.hp + 25);
    addFloat(player.x, player.y - 44, '+25 HP', '#7fd66a');
    return true;
  }
  return false;
}

/** Damage the player. Returns true when the hit killed the Warden. */
export function applyDamage(state, amount, cause) {
  const player = state.player;
  if (player.invulnT > 0 || state.over) return false;
  player.hp -= amount;
  player.invulnT = 0.6;
  state.shake = 0.25;
  if (player.hp <= 0) {
    player.hp = 0;
    state.over = { win: false, cause };
    return true;
  }
  return false;
}

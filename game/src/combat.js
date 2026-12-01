// GLOWCAP HOLLOW — the spear: one swing, an arc toward the mouse,
// damage numbers that read instantly, and a thornback that only
// bleeds from behind.
import { PLAYER } from './config.js';

function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}

/** Swing the spear toward the mouse. Returns the event bits for the world. */
export function swingSpear(state, input, addFloat) {
  const player = state.player;
  if (player.attackCooldown > 0) return 0;
  player.attackCooldown = PLAYER.spearCooldown;
  const aim = Math.atan2(input.mouseY - player.y, input.mouseX - player.x);
  player.facing = aim;
  player.swingT = 0.22;
  const range = player.hasSpear ? PLAYER.spearRange : 56;
  const damage = player.hasSpear ? PLAYER.spearDamage : 6;
  let hitAny = false;
  for (const p of state.predators) {
    const dx = p.x - player.x;
    const dy = p.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > range + 26) continue;
    if (angleDiff(Math.atan2(dy, dx), aim) > PLAYER.spearArc / 2) continue;
    // The thornback's armor faces its prey: hit it from behind or not at all.
    if (p.type === 'thornback' && angleDiff(p.angle, Math.atan2(player.y - p.y, player.x - p.x)) < 1.75) {
      addFloat(p.x, p.y - 44, 'ARMOR! HIT FROM BEHIND', '#9aa3ad');
      continue;
    }
    p.hp -= damage;
    p.hitFlash = 0.18;
    const knock = p.type === 'thornback' ? 6 : 26;
    p.x += (dx / (d || 1)) * knock;
    p.y += (dy / (d || 1)) * knock;
    addFloat(p.x, p.y - 34, `−${damage}`, '#ff6b5e');
    hitAny = true;
  }
  if (hitAny) state.hitstop = 0.05;
  return hitAny ? 2 : 0;
}

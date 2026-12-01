// GLOWCAP HOLLOW — the renderer: painterly art under a HUD in the
// same colours as the world. Everything is drawn from `state` and
// state.elapsed, so a staged frame is the same frame every time.
import { CAMP, FIELD, FONT, LIGHT, NODE, PALETTE, RECIPES } from './config.js';
import { canCraft, recipeMissing } from './craft.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/** Craft panel geometry, shared with the click handler. */
export const CRAFT_PANEL = { x: 792, y: 118, w: 456, rowH: 38, rowsY: 164 };

export function craftRowAt(x, y) {
  if (x < CRAFT_PANEL.x || x > CRAFT_PANEL.x + CRAFT_PANEL.w) return null;
  const index = Math.floor((y - CRAFT_PANEL.rowsY) / CRAFT_PANEL.rowH);
  if (index < 0 || index >= RECIPES.length) return null;
  return RECIPES[index].id;
}

const ASSET_NAMES = ['forest-day', 'forest-night', 'warden', 'hound', 'moth', 'thornback', 'glowcap', 'campfire', 'lantern'];
const SLOT_LABEL = { glowcap: 'GLOWCAP', timber: 'TIMBER', stone: 'STONE', fernroot: 'FERNROOT', resin: 'RESIN', dew: 'DEW' };
const SLOT_KINDS = ['glowcap', 'timber', 'stone', 'fernroot', 'resin', 'dew'];

function clock(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const images = {};
  const ready = Promise.all(ASSET_NAMES.map((name) => new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { images[name] = img; resolve(); };
    img.onerror = () => { images[name] = null; resolve(); };
    img.src = `./assets/${name}.jpg`;
  })));

  function text(str, x, y, size, color, align = 'left', bold = false) {
    ctx.font = `${bold ? '700 ' : ''}${size}px ${FONT}`;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillStyle = 'rgba(4,6,16,0.85)';
    ctx.fillText(str, x + 1.5, y + 1.5);
    ctx.fillStyle = color;
    ctx.fillText(str, x, y);
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();
  }

  function bar(x, y, w, h, frac, color, label) {
    ctx.fillStyle = 'rgba(4,6,16,0.8)';
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = color;
    ctx.fillRect(x + 1, y + 1, Math.max(0, (w - 2) * Math.min(1, Math.max(0, frac))), h - 2);
    ctx.strokeStyle = 'rgba(220,232,255,0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
    text(label, x + 6, y + h - 4, 12, '#eef4ff', 'left', true);
  }

  function sprite(name, x, y, r, ring) {
    const img = images[name];
    ctx.save();
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.clip();
    if (img) ctx.drawImage(img, x - r, y - r, r * 2, r * 2);
    else {
      ctx.fillStyle = '#223';
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
    ctx.restore();
    ctx.strokeStyle = ring;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  function glow(x, y, r, color, alpha) {
    const grad = ctx.createRadialGradient(x, y, 0, x, y, r);
    grad.addColorStop(0, color);
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalAlpha = alpha;
    ctx.fillStyle = grad;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
    ctx.globalAlpha = 1;
  }

  function drawBackground(state) {
    const night = state.phase === 'night';
    const img = images[night ? 'forest-night' : 'forest-day'];
    if (img) ctx.drawImage(img, 0, 0, FIELD.width, FIELD.height);
    else {
      ctx.fillStyle = night ? '#070b1d' : '#1d3325';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (state.phase === 'dusk') {
      const grad = ctx.createLinearGradient(0, 0, 0, FIELD.height);
      grad.addColorStop(0, 'rgba(255,138,61,0.28)');
      grad.addColorStop(1, 'rgba(58,32,96,0.42)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    if (state.phase === 'dawn') {
      ctx.fillStyle = 'rgba(255,232,180,0.10)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    }
    glow(CAMP.x, CAMP.y, 230, 'rgba(255,200,120,0.10)', 1);
  }

  function drawNode(node, state) {
    const depleted = node.hits <= 0;
    ctx.globalAlpha = depleted ? 0.3 : 1;
    const sway = Math.sin(state.elapsed * 1.3 + node.sway) * 1.5;
    if (node.kind === 'glowcap') {
      glow(node.x, node.y, 46, 'rgba(89,242,214,0.35)', 1);
      sprite('glowcap', node.x, node.y + sway * 0.4, 20, '#59f2d6');
    } else if (node.kind === 'timber') {
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(node.x - 5, node.y - 8, 10, 26);
      ctx.fillStyle = '#2e5d3a';
      ctx.beginPath(); ctx.arc(node.x, node.y - 22, 22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3a7a4a';
      ctx.beginPath(); ctx.arc(node.x - 12, node.y - 12, 14, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(node.x + 13, node.y - 14, 13, 0, Math.PI * 2); ctx.fill();
      for (let i = 0; i < node.hits; i += 1) {
        ctx.fillStyle = '#c98f4e';
        ctx.fillRect(node.x - 9 + i * 7, node.y + 22, 5, 3);
      }
    } else if (node.kind === 'stone') {
      ctx.fillStyle = '#7d8794';
      ctx.beginPath(); ctx.ellipse(node.x, node.y + 4, 22, 13, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#9aa3ad';
      ctx.beginPath(); ctx.ellipse(node.x - 8, node.y - 2, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    } else if (node.kind === 'fernroot') {
      ctx.strokeStyle = '#5db84e';
      ctx.lineWidth = 3;
      for (let i = -2; i <= 2; i += 1) {
        ctx.beginPath();
        ctx.moveTo(node.x, node.y + 12);
        ctx.quadraticCurveTo(node.x + i * 9, node.y - 6, node.x + i * 14 + sway, node.y - 18);
        ctx.stroke();
      }
    } else if (node.kind === 'resin') {
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(node.x - 6, node.y - 18, 12, 36);
      glow(node.x, node.y - 4, 22, 'rgba(242,201,76,0.5)', 1);
      ctx.fillStyle = '#f2c94c';
      ctx.beginPath(); ctx.arc(node.x, node.y - 4, 7, 0, Math.PI * 2); ctx.fill();
    } else if (node.kind === 'dew') {
      const dawn = state.phase === 'dawn';
      ctx.globalAlpha = dawn ? 1 : 0.35;
      for (let i = 0; i < 3; i += 1) {
        ctx.fillStyle = '#7ec8f2';
        ctx.beginPath(); ctx.arc(node.x - 10 + i * 10, node.y + (i % 2) * 6, 4.5, 0, Math.PI * 2); ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
  }

  function drawStructure(s, state) {
    if (s.kind === 'campfire') {
      const flicker = 0.9 + Math.sin(state.elapsed * 11 + s.x) * 0.12;
      glow(s.x, s.y, LIGHT.campfire * flicker, 'rgba(255,150,60,0.4)', 1);
      sprite('campfire', s.x, s.y, 30, '#ff9a3d');
    } else if (s.kind === 'palisade') {
      const hurt = s.hp < s.maxHp * 0.4;
      // One wall segment of the ring, turned to face outward.
      const angle = Math.atan2(s.y - CAMP.y, s.x - CAMP.x);
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.rotate(angle + Math.PI / 2);
      ctx.fillStyle = hurt ? '#4a3220' : '#6b4a2c';
      ctx.beginPath();
      ctx.roundRect(-34, -9, 68, 18, 7);
      ctx.fill();
      ctx.strokeStyle = '#3d2817';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath(); ctx.moveTo(i * 20, -9); ctx.lineTo(i * 20, 9); ctx.stroke();
      }
      if (hurt) {
        ctx.strokeStyle = '#1c120a';
        ctx.beginPath(); ctx.moveTo(-14, -8); ctx.lineTo(-4, 8); ctx.stroke();
      }
      ctx.restore();
      bar(s.x - 26, s.y - 24, 52, 7, s.hp / s.maxHp, '#c98f4e', '');
    } else if (s.kind === 'trap') {
      ctx.fillStyle = '#9aa3ad';
      for (let i = -1; i <= 1; i += 1) {
        ctx.beginPath();
        ctx.moveTo(s.x + i * 12 - 5, s.y + 8);
        ctx.lineTo(s.x + i * 12, s.y - 10);
        ctx.lineTo(s.x + i * 12 + 5, s.y + 8);
        ctx.fill();
      }
    } else if (s.kind === 'greatlantern') {
      if (s.glowcaps >= 12) glow(s.x, s.y, LIGHT.greatLantern, 'rgba(255,215,106,0.4)', 1);
      else glow(s.x, s.y, 60 + s.glowcaps * 10, 'rgba(255,215,106,0.3)', 1);
      sprite('lantern', s.x, s.y, 26, '#ffd76a');
      for (let i = 0; i < 12; i += 1) {
        const a = (i / 12) * Math.PI * 2;
        ctx.fillStyle = i < s.glowcaps ? '#ffd76a' : 'rgba(200,210,230,0.35)';
        ctx.beginPath();
        ctx.arc(s.x + Math.cos(a) * 38, s.y + Math.sin(a) * 38, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      text(`GREAT LANTERN ${s.glowcaps}/12`, s.x, s.y - 48, 13, '#ffd76a', 'center', true);
    }
  }

  function drawPredator(p, state) {
    if (p.type === 'thornback' && p.state === 'telegraph') {
      ctx.strokeStyle = 'rgba(255,80,60,0.85)';
      ctx.lineWidth = 3;
      ctx.setLineDash([10, 7]);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.tx, p.ty);
      ctx.stroke();
      ctx.setLineDash([]);
      text('!', p.x, p.y - 58, 34, '#ff6b5e', 'center', true);
    }
    const r = p.type === 'hound' ? 34 : p.type === 'moth' ? 26 : 42;
    const ring = p.type === 'hound' ? '#ff6b5e' : p.type === 'moth' ? '#59f2d6' : '#f2a94c';
    const pulse = p.type === 'moth' ? 1 + Math.sin(state.elapsed * 14 + p.orbit) * 0.12 : 1;
    ctx.globalAlpha = p.banishedT > 0 ? 0.45 : p.fleeing ? 0.7 : 1;
    sprite(p.type, p.x, p.y, r * pulse, ring);
    if (p.hitFlash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,0.55)';
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    const maxHp = p.type === 'hound' ? 30 : p.type === 'moth' ? 10 : 80;
    bar(p.x - 26, p.y - r - 14, 52, 7, p.hp / maxHp, ring, '');
  }

  function drawPlayer(state) {
    const player = state.player;
    if (player.hasLantern && player.fuel > 0) {
      const radius = player.lanternDim ? LIGHT.lanternDim : LIGHT.lantern;
      glow(player.x, player.y, radius, 'rgba(255,205,110,0.32)', 1);
    } else if (player.hasTorch) {
      glow(player.x, player.y, 84, 'rgba(255,180,90,0.3)', 1);
    }
    if (player.swingT > 0) {
      player.swingT -= 1 / 60;
      ctx.fillStyle = 'rgba(255,240,200,0.3)';
      ctx.beginPath();
      ctx.moveTo(player.x, player.y);
      ctx.arc(player.x, player.y, 82, player.facing - 0.95, player.facing + 0.95);
      ctx.fill();
    }
    const scale = player.dodgeT > 0 ? 0.82 : 1;
    sprite('warden', player.x, player.y, 40 * scale, '#ffd76a');
    if (player.hasHood) text('HOOD', player.x, player.y - 54, 11, '#7fd66a', 'center', true);
    if (state.gather.node && state.gather.progress > 0) {
      bar(player.x - 26, player.y - 58, 52, 7, state.gather.progress, '#59f2d6', '');
    }
  }

  function drawWorld(state) {
    drawBackground(state);
    ctx.save();
    if (state.shake > 0) ctx.translate(Math.sin(state.elapsed * 90) * state.shake * 8, Math.cos(state.elapsed * 80) * state.shake * 5);
    for (const burrow of state.burrows) {
      ctx.fillStyle = 'rgba(20,16,10,0.85)';
      ctx.beginPath(); ctx.ellipse(burrow.x, burrow.y, 34, 16, 0, 0, Math.PI * 2); ctx.fill();
      if (state.phase === 'day' || state.phase === 'dawn') {
        text('HOUND BURROW — SLEEPS BY DAY', burrow.x, burrow.y - 22, 11, '#ffb3a8', 'center', true);
      }
    }
    for (const node of state.nodes) drawNode(node, state);
    for (const s of state.structures) drawStructure(s, state);
    for (const p of state.predators) drawPredator(p, state);
    drawPlayer(state);
    if (state.phase === 'night') {
      ctx.fillStyle = 'rgba(4,8,28,0.42)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.globalCompositeOperation = 'lighter';
      for (const s of state.structures) {
        if (s.kind === 'campfire') glow(s.x, s.y, LIGHT.campfire, 'rgba(255,150,60,0.30)', 1);
        if (s.kind === 'greatlantern' && s.glowcaps >= 12) glow(s.x, s.y, LIGHT.greatLantern, 'rgba(255,215,106,0.30)', 1);
      }
      if (state.player.hasLantern && state.player.fuel > 0) {
        glow(state.player.x, state.player.y, state.player.lanternDim ? LIGHT.lanternDim : LIGHT.lantern, 'rgba(255,205,110,0.28)', 1);
      }
      ctx.globalCompositeOperation = 'source-over';
    }
    if (state.raining) {
      ctx.strokeStyle = 'rgba(242,201,76,0.55)';
      ctx.lineWidth = 1.6;
      for (let i = 0; i < 110; i += 1) {
        const x = (i * 137 + state.elapsed * 60) % FIELD.width;
        const y = (i * 89 + state.elapsed * 430) % FIELD.height;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - 3, y + 14);
        ctx.stroke();
      }
    }
    for (const p of state.particles) {
      ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
      ctx.fillStyle = p.color;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;
    for (const f of state.floats) {
      ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
      text(f.text, f.x, f.y - f.t * 34, 16, f.color, 'center', true);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }

  function objectives(state) {
    const lantern = state.greatLantern;
    const palisades = state.structures.filter((s) => s.kind === 'palisade' && s.hp > 0).length;
    const fire = state.structures.some((s) => s.kind === 'campfire');
    return [
      { label: `Light the Great Lantern (${lantern ? lantern.glowcaps : 0}/12)`, done: lantern !== null && lantern.glowcaps >= 12 },
      { label: `Hold the palisade (${palisades}/8)`, done: palisades >= 8 },
      { label: 'Feed the fire', done: fire },
      { label: 'Survive till dawn', done: state.phase === 'dawn' },
    ];
  }

  function threatLines(state) {
    const lines = [];
    const hounds = state.predators.filter((p) => p.type === 'hound').length;
    const moths = state.predators.filter((p) => p.type === 'moth').length;
    const thorns = state.predators.filter((p) => p.type === 'thornback');
    if (hounds > 0) lines.push([`SPORE HOUND ×${hounds}`, 'PACK HUNTS — FEARS LIGHT', '#ff6b5e']);
    if (moths > 0) lines.push([`GLOW MOTH ×${moths}`, 'DRAWN TO LIGHT — DRINKS FUEL', '#59f2d6']);
    if (thorns.length > 0) {
      const charging = thorns.some((p) => p.state === 'telegraph' || p.state === 'charge');
      lines.push([`THORNBACK ×${thorns.length}`, charging ? 'CHARGING — DODGE!' : 'ARMOR FRONT — HIT FROM BEHIND', '#f2a94c']);
    }
    if (lines.length === 0) lines.push(['NO THREATS', state.phase === 'night' ? 'the dark is quiet — for now' : 'predators sleep by day', '#9fb2d8']);
    return lines;
  }

  function drawHud(state, bestNights, score) {
    const player = state.player;
    // Top bar: progression + score.
    panel(0, 0, FIELD.width, 56);
    ctx.fillStyle = '#ffd76a';
    ctx.beginPath(); ctx.arc(34, 28, 13, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = PALETTE.panel;
    ctx.beginPath(); ctx.arc(41, 24, 11, 0, Math.PI * 2); ctx.fill();
    text(`NIGHT ${state.day}/7`, 56, 36, 28, '#eef4ff', 'left', true);
    text(`DAY ${state.day}`, 196, 36, 16, PALETTE.muted, 'left', true);
    const phaseLabel = state.phase === 'night' ? `DAWN IN ${clock(state.phaseLeft)}`
      : state.phase === 'dusk' ? `NIGHT FALLS IN ${clock(state.phaseLeft)}`
      : state.phase === 'dawn' ? `DAWN — ${clock(state.phaseLeft)}` : `DUSK IN ${clock(state.phaseLeft)}`;
    text(phaseLabel, 640, 37, 22, state.phase === 'night' ? '#ffd76a' : '#eef4ff', 'center', true);
    text(`SCORE ${score.toLocaleString('en-US')}`, 1264, 30, 26, '#ffd76a', 'right', true);
    text(`NIGHTS ${state.day - 1} · SPORES ${state.stats.gathered} · BEST ${bestNights} NIGHTS`, 1264, 50, 13, PALETTE.muted, 'right', true);

    // Health, hunger, fuel.
    bar(16, 66, 224, 17, player.hp / 100, PALETTE.hp, `HP ${Math.ceil(player.hp)}`);
    bar(16, 88, 224, 17, player.hunger / 100, PALETTE.hunger, `FOOD ${Math.ceil(player.hunger)}`);
    if (player.hasLantern) bar(16, 110, 224, 15, player.fuel / 100, PALETTE.fuel, `FUEL ${Math.round(player.fuel)}%${player.lanternDim ? ' DIM' : ''}`);

    // Objectives.
    const objs = objectives(state);
    const doneCount = objs.filter((o) => o.done).length;
    panel(16, 138, 312, 118);
    text(`TONIGHT ${doneCount}/4`, 28, 162, 17, '#ffd76a', 'left', true);
    objs.forEach((o, i) => {
      text(o.done ? '☑' : '☐', 28, 188 + i * 20, 15, o.done ? '#7fd66a' : PALETTE.muted, 'left', true);
      text(o.label, 52, 188 + i * 20, 14, o.done ? '#eef4ff' : PALETTE.muted, 'left', o.done);
    });

    // Threats (the craft panel takes this corner when open).
    if (!state.craftOpen) {
      const lines = threatLines(state);
      panel(952, 138, 312, 40 + lines.length * 36);
      text('THREATS', 964, 162, 17, '#ff6b5e', 'left', true);
      lines.forEach((line, i) => {
        text(line[0], 964, 188 + i * 36, 15, line[2], 'left', true);
        text(line[1], 964, 206 + i * 36, 12, PALETTE.muted, 'left', true);
      });
    }

    // Banner.
    if (state.bannerT > 0 && state.banner) {
      text(state.banner, 640, 104, 42, '#ffd76a', 'center', true);
    }

    // Inventory strip.
    SLOT_KINDS.forEach((kind, i) => {
      const x = 16 + i * 64;
      const y = 598;
      panel(x, y, 58, 58);
      ctx.fillStyle = NODE[kind].color;
      ctx.beginPath(); ctx.arc(x + 29, y + 20, 9, 0, Math.PI * 2); ctx.fill();
      text(String(player.inv[kind]), x + 29, y + 52, 20, '#eef4ff', 'center', true);
      text(SLOT_LABEL[kind], x + 29, y + 72, 9, PALETTE.muted, 'center', true);
    });
    text('RECIPES 12/12', 416, 628, 16, '#ffd76a', 'left', true);
    const gear = [];
    if (player.hasSpear) gear.push('SPEAR');
    if (player.stew > 0) gear.push(`STEW ×${player.stew}`);
    if (player.poultice > 0) gear.push(`POULTICE ×${player.poultice}`);
    if (player.bombs > 0) gear.push(`BOMB ×${player.bombs}`);
    if (player.hasHood) gear.push('HOOD');
    text(gear.length ? gear.join(' · ') : 'no gear yet — gather + craft [Q]', 416, 652, 13, PALETTE.muted, 'left', true);

    // Log (hidden while the craft panel holds the corner).
    if (!state.craftOpen) {
      state.log.slice(-3).forEach((line, i) => {
        text(line, 1264, 618 + i * 17, 12, PALETTE.muted, 'right');
      });
    }

    // Bottom lines: controls + the paradox rule, then win/lose.
    text('WASD MOVE · E GATHER · Q CRAFT · SPACE DODGE · F EAT · L DIM LANTERN · B BOMB · LIGHT REPELS HOUNDS, ATTRACTS MOTHS', 640, 684, 13, PALETTE.muted, 'center', true);
    text('WIN survive 7 nights + light the Great Lantern / LOSE health 0 or hunger 0', 640, 708, 17, '#ffd76a', 'center', true);
  }

  function drawCraftPanel(state) {
    const { x, y, w, rowH, rowsY } = CRAFT_PANEL;
    panel(x, y, w, rowsY - y + RECIPES.length * rowH + 34);
    text('CRAFT — 12 RECIPES', x + 14, y + 24, 18, '#ffd76a', 'left', true);
    text('[Q] close · click or 1-9,0,-,=', x + w - 14, y + 24, 12, PALETTE.muted, 'right');
    RECIPES.forEach((recipe, i) => {
      const ry = rowsY + i * rowH;
      const afford = canCraft(state, recipe.id);
      ctx.fillStyle = afford ? 'rgba(89,242,214,0.10)' : 'rgba(255,107,94,0.06)';
      ctx.fillRect(x + 8, ry - 22, w - 16, rowH - 4);
      if (recipe.id === 'greatlantern' && state.greatLantern) {
        ctx.strokeStyle = '#ffd76a';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 8, ry - 22, w - 16, rowH - 4);
      }
      text(`${i + 1}. ${recipe.name}`, x + 14, ry - 6, 15, afford ? '#eef4ff' : PALETTE.muted, 'left', true);
      const cost = Object.entries(recipe.cost).map(([k, v]) => `${v} ${k}`).join(' + ');
      text(cost, x + w - 14, ry - 6, 12, afford ? '#7fd66a' : '#ff6b5e', 'right', true);
      text(recipe.desc, x + 14, ry + 6.5, 11, PALETTE.muted, 'left');
    });
    const cooking = state.cooking[0];
    if (cooking) {
      text(`COOKING: ${cooking.id === 'stew' ? 'SPORE STEW' : 'POULTICE'} ${clock(cooking.t)}`, x + 14, rowsY + RECIPES.length * rowH + 22, 14, '#ff9a3d', 'left', true);
    }
  }

  function drawTitle(state, bestNights) {
    drawBackground({ ...state, phase: 'night' });
    ctx.fillStyle = 'rgba(4,6,16,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    text('GLOWCAP HOLLOW', 640, 240, 76, '#ffd76a', 'center', true);
    text('7 NIGHTS · 12 RECIPES · 3 PREDATORS', 640, 284, 24, '#59f2d6', 'center', true);
    text('Gather by day. Craft by dusk. Hold the light by night.', 640, 330, 19, '#eef4ff', 'center');
    text('Light repels the Spore Hounds — but it calls the Glow Moths.', 640, 358, 17, PALETTE.muted, 'center');
    text('WIN survive 7 nights + light the Great Lantern / LOSE health 0 or hunger 0', 640, 410, 18, '#ffd76a', 'center', true);
    if (Math.sin(state.elapsed * 3) > -0.4) text('PRESS SPACE OR CLICK TO BEGIN', 640, 472, 22, '#eef4ff', 'center', true);
    text('WASD MOVE · E GATHER · Q CRAFT · SPACE DODGE · F EAT · L DIM LANTERN · B BOMB · P PAUSE · M MUTE', 640, 540, 14, PALETTE.muted, 'center', true);
    if (bestNights > 0) text(`BEST: ${bestNights} NIGHTS`, 640, 580, 16, PALETTE.muted, 'center', true);
  }

  function drawOver(state, bestNights, score) {
    drawWorld(state);
    ctx.fillStyle = 'rgba(4,6,16,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const win = state.over.win;
    text(win ? 'DAWN OF THE SEVENTH DAY' : 'THE LIGHT WENT OUT', 640, 220, 54, win ? '#ffd76a' : '#ff6b5e', 'center', true);
    text(state.over.cause, 640, 262, 20, '#eef4ff', 'center', true);
    text(`NIGHTS SURVIVED ${state.day - (win ? 0 : 1)} · SPORES GATHERED ${state.stats.gathered}`, 640, 320, 18, PALETTE.muted, 'center', true);
    text(`PREDATORS REPELLED ${state.stats.repelled} · RECIPES CRAFTED ${state.stats.crafts} · BEST ${bestNights} NIGHTS`, 640, 350, 18, PALETTE.muted, 'center', true);
    text(`SCORE ${score.toLocaleString('en-US')}`, 640, 398, 30, '#ffd76a', 'center', true);
    text('PRESS SPACE TO PLAY AGAIN', 640, 462, 20, '#eef4ff', 'center', true);
  }

  function draw(state, screen, bestNights, score) {
    ctx.clearRect(0, 0, FIELD.width, FIELD.height);
    if (screen === SCREEN_TITLE) {
      drawTitle(state, bestNights);
      return;
    }
    drawWorld(state);
    drawHud(state, bestNights, score);
    if (state.craftOpen) drawCraftPanel(state);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(4,6,16,0.5)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      text('PAUSED', 640, 370, 48, '#eef4ff', 'center', true);
      text('P to resume', 640, 408, 17, PALETTE.muted, 'center');
    }
    if (screen === SCREEN_OVER && state.over) drawOver(state, bestNights, score);
  }

  return { draw, ready };
}

// GLOWCAP HOLLOW — the screenshot scenes behind ?shot=night7|day3|
// craft|storm. Each one plays the real rules forward from a fresh
// world with a simple autopilot (gather by day, craft by dusk, hold
// the light by night), then composes the exact peak frame: the same
// seed always gives the same frame.
import { CAMP, LIGHT, STEP } from './config.js';
import { canCraft } from './craft.js';
import { nearestNode } from './gather.js';
import { SCREEN_PLAY } from './render.js';

function blankInput() {
  return {
    up: false, down: false, left: false, right: false,
    gather: false, install: false, attack: false, dodge: false,
    eat: false, craft: null, bomb: false, toggleLantern: false,
    mouseX: CAMP.x, mouseY: CAMP.y,
  };
}

function moveToward(state, input, tx, ty, deadzone = 10) {
  const player = state.player;
  input.left = player.x > tx + deadzone;
  input.right = player.x < tx - deadzone;
  input.up = player.y > ty + deadzone;
  input.down = player.y < ty - deadzone;
}

/** The autopilot: a careful player who gathers, crafts and holds the light. */
function autopilot(state, input) {
  const player = state.player;
  const fire = state.structures.find((s) => s.kind === 'campfire');
  if (player.hunger < 45 && (player.stew > 0 || player.inv.fernroot > 0)) input.eat = true;
  if (!player.hasLantern && canCraft(state, 'lantern')) input.craft = 'lantern';
  else if (!fire && canCraft(state, 'campfire')) input.craft = 'campfire';
  else if (!player.hasSpear && canCraft(state, 'spear')) input.craft = 'spear';
  else if (!state.greatLantern && canCraft(state, 'greatlantern')) input.craft = 'greatlantern';
  else if (fire && player.inv.fernroot >= 2 && player.inv.glowcap >= 1 && player.hunger < 70 && player.stew === 0 && state.cooking.length === 0) input.craft = 'stew';
  else if (player.inv.timber >= 3 && state.structures.filter((s) => s.kind === 'palisade' && s.hp > 0).length < 8 && (state.phase === 'dusk' || state.phase === 'day')) input.craft = 'palisade';

  if (state.phase === 'day' || state.phase === 'dawn') {
    const node = nearestNode(state);
    if (node && Math.hypot(player.x - node.x, player.y - node.y) < 60) {
      input.gather = true;
      moveToward(state, input, node.x, node.y, 24);
    } else {
      let best = null;
      let bestD = Infinity;
      for (const n of state.nodes) {
        if (n.hits <= 0) continue;
        if (n.kind === 'dew' && state.phase !== 'dawn') continue;
        const d = Math.hypot(player.x - n.x, player.y - n.y);
        if (d < bestD) { bestD = d; best = n; }
      }
      if (best) moveToward(state, input, best.x, best.y, 24);
      else moveToward(state, input, CAMP.x, CAMP.y);
    }
    return;
  }
  // Dusk and night: hold the camp, feed the lantern, swing at what comes close.
  moveToward(state, input, CAMP.x + 20, CAMP.y + 40, 14);
  const lantern = state.greatLantern;
  if (lantern && lantern.glowcaps < 12 && player.inv.glowcap > 0 && Math.hypot(player.x - lantern.x, player.y - lantern.y) < 80) {
    input.install = true;
  }
  let nearest = null;
  let nearestD = Infinity;
  for (const p of state.predators) {
    const d = Math.hypot(player.x - p.x, player.y - p.y);
    if (d < nearestD) { nearestD = d; nearest = p; }
  }
  if (nearest) {
    input.mouseX = nearest.x;
    input.mouseY = nearest.y;
    if (nearestD < 90) input.attack = true;
    if (nearest.type === 'thornback' && nearest.state === 'telegraph' && nearestD < 220) input.dodge = true;
  }
  if (player.hunger < 30) input.eat = true;
}

function playForward(world, targetElapsed) {
  const input = blankInput();
  let guard = 0;
  while (world.state.elapsed < targetElapsed && !world.state.over && guard < 200000) {
    guard += 1;
    for (const key of ['install', 'attack', 'dodge', 'eat', 'bomb', 'toggleLantern']) input[key] = false;
    input.craft = null;
    input.gather = false;
    autopilot(world.state, input);
    world.step(STEP, input, false);
  }
  if (world.state.over) {
    // A seed where the autopilot died: restart and compose directly.
    world.reset();
  }
}

function settle(world, steps = 12) {
  const input = blankInput();
  input.mouseX = world.state.player.x + 60;
  input.mouseY = world.state.player.y;
  for (let i = 0; i < steps; i += 1) world.step(STEP, input, false);
}

function composeNight7(world) {
  const state = world.state;
  state.elapsed = 6 * 185 + 110 + 18;
  state.nightSpawned = 7;
  state.rainTonight = true;
  state.raining = true;
  const player = state.player;
  player.x = CAMP.x + 30;
  player.y = CAMP.y + 46;
  player.hp = 82;
  player.hunger = 64;
  player.hasLantern = true;
  player.hasSpear = true;
  player.hasTorch = true;
  player.fuel = 78;
  player.stew = 1;
  player.bombs = 1;
  player.inv = { glowcap: 9, timber: 6, stone: 4, fernroot: 3, resin: 2, dew: 1 };
  state.stats = { gathered: 148, repelled: 64, crafts: 20, kills: 16, cooked: 5 };
  state.structures = [];
  world.placeStructure('campfire', CAMP.x, CAMP.y);
  for (let i = 0; i < 8; i += 1) world.placeStructure('palisade', 0, 0);
  world.placeStructure('greatlantern', 0, 0);
  state.greatLantern.glowcaps = 9;
  const fire = state.structures.find((s) => s.kind === 'campfire');
  state.predators = [
    { type: 'hound', x: fire.x - LIGHT.campfire - 26, y: fire.y - 30, hp: 30, speed: 152, angle: 0, attackT: 0, state: 'hunt', stateT: 0, fleeing: false, banishedT: 0, tx: 0, ty: 0, hitFlash: 0 },
    { type: 'hound', x: fire.x + LIGHT.campfire + 22, y: fire.y + 44, hp: 30, speed: 152, angle: 3.14, attackT: 0, state: 'hunt', stateT: 0, fleeing: false, banishedT: 0, tx: 0, ty: 0, hitFlash: 0 },
    { type: 'thornback', x: CAMP.x - 270, y: CAMP.y - 70, hp: 80, speed: 62, angle: 0.3, attackT: 0, state: 'telegraph', stateT: 0.9, fleeing: false, banishedT: 0, tx: player.x, ty: player.y, hitFlash: 0 },
  ];
  for (let i = 0; i < 5; i += 1) {
    const a = (i / 5) * Math.PI * 2 + 0.5;
    state.predators.push({
      type: 'moth', x: player.x + Math.cos(a) * 84, y: player.y + Math.sin(a) * 58,
      hp: 10, speed: 96, angle: 0, attackT: 1, state: 'hunt', stateT: 0,
      fleeing: false, banishedT: 0, tx: 0, ty: 0, hitFlash: 0, orbit: a,
    });
  }
  state.banner = 'THE SEVENTH NIGHT — HOLD THE LIGHT!';
  state.bannerT = 3.2;
  state.floats = [
    { x: player.x + 44, y: player.y - 58, text: '+12', color: '#59f2d6', t: 0.2, life: 1.4 },
    { x: player.x - 52, y: player.y - 36, text: '−8', color: '#ff6b5e', t: 0.45, life: 1.4 },
  ];
  state.log = ['Spore rain tonight — find shelter or wear a hood.', 'The hounds are out. Stay in the light.'];
  state.craftOpen = false;
  settle(world, 10);
}

function composeDay3(world) {
  const state = world.state;
  state.elapsed = 2 * 185 + 40;
  state.nightSpawned = 2;
  state.raining = false;
  const player = state.player;
  // The timber node nearest the open clearing south-west of camp, so
  // the gather moment sits clear of the HUD panels.
  let timber = null;
  let timberD = Infinity;
  for (const n of state.nodes) {
    if (n.kind !== 'timber') continue;
    const d = Math.hypot(n.x - 420, n.y - 470);
    if (d < timberD) { timberD = d; timber = n; }
  }
  player.x = timber.x - 46;
  player.y = timber.y + 12;
  player.facing = Math.atan2(timber.y - player.y, timber.x - player.x);
  player.hp = 100;
  player.hunger = 88;
  player.hasLantern = true;
  player.hasSpear = true;
  player.fuel = 91;
  player.inv = { glowcap: 3, timber: 5, stone: 2, fernroot: 4, resin: 0, dew: 0 };
  state.stats = { gathered: 52, repelled: 11, crafts: 4, kills: 3, cooked: 1 };
  state.structures = [];
  world.placeStructure('campfire', CAMP.x, CAMP.y);
  world.placeStructure('palisade', 0, 0);
  world.placeStructure('palisade', 0, 0);
  state.predators = [];
  state.gather.node = timber;
  state.gather.progress = 0.55;
  timber.hits = 2;
  state.floats = [{ x: timber.x, y: timber.y - 40, text: '+2 TIMBER', color: '#c98f4e', t: 0.3, life: 1.4 }];
  state.log = ['Dawn breaks. The burrows are quiet by day.'];
  state.craftOpen = false;
  settle(world, 4);
}

function composeCraft(world) {
  const state = world.state;
  state.elapsed = 2 * 185 + 90 + 8;
  state.nightSpawned = 2;
  state.raining = false;
  const player = state.player;
  player.x = CAMP.x + 52;
  player.y = CAMP.y + 52;
  player.hp = 94;
  player.hunger = 58;
  player.hasLantern = true;
  player.hasSpear = true;
  player.fuel = 84;
  player.inv = { glowcap: 2, timber: 4, stone: 1, fernroot: 3, resin: 2, dew: 1 };
  state.stats = { gathered: 96, repelled: 20, crafts: 9, kills: 4, cooked: 2 };
  state.structures = [];
  world.placeStructure('campfire', CAMP.x, CAMP.y);
  world.placeStructure('palisade', 0, 0);
  world.placeStructure('palisade', 0, 0);
  world.placeStructure('palisade', 0, 0);
  world.placeStructure('greatlantern', 0, 0);
  state.greatLantern.glowcaps = 9;
  state.predators = [];
  state.cooking = [{ id: 'stew', t: 6, total: 6 }];
  state.craftOpen = true;
  state.log = ['Night falls in 0:12 — the hounds are waking.'];
  settle(world, 4);
  state.craftOpen = true;
}

function composeStorm(world) {
  const state = world.state;
  state.elapsed = 4 * 185 + 110 + 25;
  state.nightSpawned = 5;
  state.rainTonight = true;
  state.raining = true;
  const player = state.player;
  player.x = CAMP.x - 24;
  player.y = CAMP.y + 54;
  player.hp = 71;
  player.hunger = 52;
  player.hasLantern = true;
  player.hasSpear = true;
  player.hasHood = true;
  player.fuel = 41;
  player.inv = { glowcap: 4, timber: 2, stone: 3, fernroot: 2, resin: 3, dew: 0 };
  state.stats = { gathered: 112, repelled: 38, crafts: 14, kills: 9, cooked: 3 };
  state.structures = [];
  world.placeStructure('campfire', CAMP.x, CAMP.y);
  for (let i = 0; i < 6; i += 1) world.placeStructure('palisade', 0, 0);
  const cracked = state.structures.find((s) => s.kind === 'palisade');
  if (cracked) cracked.hp = 22;
  world.placeStructure('greatlantern', 0, 0);
  state.greatLantern.glowcaps = 5;
  state.predators = [
    { type: 'thornback', x: CAMP.x + 290, y: CAMP.y - 60, hp: 80, speed: 62, angle: 2.9, attackT: 0, state: 'telegraph', stateT: 0.9, fleeing: false, banishedT: 0, tx: player.x, ty: player.y, hitFlash: 0 },
    { type: 'hound', x: CAMP.x - 230, y: CAMP.y + 90, hp: 30, speed: 152, angle: 0, attackT: 0, state: 'hunt', stateT: 0, fleeing: false, banishedT: 0, tx: 0, ty: 0, hitFlash: 0 },
  ];
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2 + 0.9;
    state.predators.push({
      type: 'moth', x: player.x + Math.cos(a) * 84, y: player.y + Math.sin(a) * 58,
      hp: 10, speed: 96, angle: 0, attackT: 1, state: 'hunt', stateT: 0,
      fleeing: false, banishedT: 0, tx: 0, ty: 0, hitFlash: 0, orbit: a,
    });
  }
  state.banner = 'SPORE RAIN — NIGHT 5';
  state.bannerT = 3;
  state.log = ['Spore rain tonight — find shelter or wear a hood.'];
  state.craftOpen = false;
  settle(world, 8);
}

/**
 * Set `world` to the named scene (night7, day3, craft, storm) and
 * return the screen to draw and the best-nights value to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name === 'day3') {
    playForward(world, 2 * 185 + 38);
    composeDay3(world);
    return { screen: SCREEN_PLAY, bestNights: 5 };
  }
  if (name === 'craft') {
    playForward(world, 2 * 185 + 96);
    composeCraft(world);
    return { screen: SCREEN_PLAY, bestNights: 5 };
  }
  if (name === 'storm') {
    playForward(world, 4 * 185 + 132);
    composeStorm(world);
    return { screen: SCREEN_PLAY, bestNights: 5 };
  }
  playForward(world, 6 * 185 + 126);
  composeNight7(world);
  return { screen: SCREEN_PLAY, bestNights: 5 };
}

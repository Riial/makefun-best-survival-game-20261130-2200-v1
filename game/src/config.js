// GLOWCAP HOLLOW — every tuning number and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales
// it to the window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second. */
export const STEP = 1 / 60;

/** One full day: day 90s, dusk 20s, night 60s, dawn 15s. */
export const CYCLE = { day: 90, dusk: 20, night: 60, dawn: 15 };
export const NIGHTS_TO_WIN = 7;

export const PLAYER = {
  radius: 26,
  speed: 230,
  dodgeSpeed: 520,
  dodgeTime: 0.28,
  dodgeCooldown: 1.1,
  invulnerable: 1.0,
  maxHp: 100,
  maxHunger: 100,
  /** Hunger lost per second; starvation drains 10 HP per 6 s at hunger 0. */
  hungerDrain: 1 / 6,
  starveHp: 10,
  starveEvery: 6,
  spearRange: 78,
  spearArc: 1.9,
  spearDamage: 12,
  spearCooldown: 0.45,
  gatherRange: 64,
};

/** Light radii in pixels. Lantern dimmed = moths leave, hounds close in. */
export const LIGHT = {
  lantern: 130,
  lanternDim: 58,
  campfire: 175,
  greatLantern: 230,
  fuelDrainNight: 0.7,
  fuelDrainDay: 0.12,
  mothFuelBite: 5,
};

export const HOUND = { hp: 30, speed: 152, damage: 8, attackRange: 34, attackCooldown: 1.1, fearRadius: 132, packNight: 3 };
export const MOTH = { hp: 10, speed: 96, damage: 4, attackRange: 30, attackCooldown: 1.4, drainFuel: 5 };
export const THORNBACK = { hp: 80, speed: 62, chargeSpeed: 330, chargeDamage: 15, telegraph: 0.9, chargeRange: 300, attackCooldown: 2.2 };

export const PALISADE_HP = 60;
export const TRAP_DAMAGE = 40;
export const BOMB_RADIUS = 190;
export const BOMB_BANISH = 8;

/** Resource nodes scattered in the hollow. */
export const NODE = {
  glowcap: { hits: 1, yieldMin: 2, yieldMax: 3, respawn: 45, color: '#59f2d6' },
  timber: { hits: 3, yieldMin: 2, yieldMax: 3, respawn: 70, color: '#c98f4e' },
  stone: { hits: 2, yieldMin: 2, yieldMax: 2, respawn: 80, color: '#9aa3ad' },
  fernroot: { hits: 1, yieldMin: 2, yieldMax: 3, respawn: 50, color: '#7fd66a' },
  resin: { hits: 2, yieldMin: 1, yieldMax: 2, respawn: 90, color: '#f2c94c' },
  dew: { hits: 1, yieldMin: 2, yieldMax: 3, respawn: 40, color: '#7ec8f2', dawnOnly: true },
};

export const RECIPES = [
  { id: 'torch', name: 'Torch', cost: { timber: 1, resin: 1 }, desc: 'Hand light, +40 radius' },
  { id: 'lantern', name: 'Lantern', cost: { glowcap: 3, resin: 2 }, desc: 'Light radius +60%' },
  { id: 'campfire', name: 'Campfire', cost: { timber: 4, stone: 2 }, desc: 'Safe light, cook here' },
  { id: 'stew', name: 'Spore Stew', cost: { fernroot: 2, glowcap: 1 }, desc: 'Hunger +40, heal +15' },
  { id: 'poultice', name: 'Poultice', cost: { fernroot: 2, dew: 1 }, desc: 'Heal +25' },
  { id: 'spear', name: 'Wooden Spear', cost: { timber: 2, stone: 1 }, desc: '12 damage, longer reach' },
  { id: 'trap', name: 'Spike Trap', cost: { timber: 2, stone: 1 }, desc: '40 damage to one predator' },
  { id: 'palisade', name: 'Palisade', cost: { timber: 3 }, desc: 'Wall, 60 HP' },
  { id: 'hood', name: 'Rain Hood', cost: { fernroot: 2, resin: 1 }, desc: 'Immune to spore rain' },
  { id: 'bomb', name: 'Spore Bomb', cost: { glowcap: 3 }, desc: 'Banish all predators 8s' },
  { id: 'waterskin', name: 'Waterskin', cost: { resin: 1, dew: 2 }, desc: 'Store water for stew' },
  { id: 'greatlantern', name: 'GREAT LANTERN', cost: { timber: 4, resin: 6 }, desc: 'Frame, then feed 12 glowcaps — WIN needs it lit' },
];

export const PALETTE = {
  backdrop: '#0a0f22',
  night: '#070b1d',
  panel: 'rgba(10, 14, 32, 0.82)',
  panelEdge: '#3d5a80',
  text: '#eef4ff',
  muted: '#9fb2d8',
  gold: '#f2c94c',
  cyan: '#59f2d6',
  red: '#ff6b5e',
  orange: '#ff9a3d',
  green: '#7fd66a',
  hp: '#ff6b5e',
  hunger: '#f2a94c',
  fuel: '#ffd76a',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'glowcap-hollow.best';

/** Camp clearing at the centre of the hollow. */
export const CAMP = { x: 640, y: 400 };

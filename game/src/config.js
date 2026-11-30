// Embervale — tuning: every number that shapes the survival rules lives here.
export const VIEW = { width: 1280, height: 720 };
export const WORLD = { tiles: 64, tile: 48, size: 64 * 48 };
export const DAY_LENGTH = 150; // seconds for one full day/night cycle
export const PLAYER = {
  radius: 16,
  speed: 175,
  reach: 78,
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  hungerDrain: 0.55, // per second
  warmthNightDrain: 1.6, // per second at night, away from fire
  warmthRainDrain: 2.4,
  coldDamage: 3, // health per second at 0 warmth
  starveDamage: 2, // health per second at 0 hunger
  chopTime: 0.38, // seconds between gather swings
};
export const WOLF = {
  radius: 15,
  speed: 118,
  hp: 40,
  damage: 9,
  attackCooldown: 1.1,
  senseRadius: 520,
  fleeAtDawn: true,
};
export const WEAPON = { spearDamage: 26, spearReach: 92, spearCooldown: 0.45 };
export const FIRE = { lightRadius: 230, warmRadius: 190, fuelSeconds: 9999 };
export const RECIPES = [
  { id: 'campfire', name: 'Campfire', key: '1', cost: { wood: 5, stone: 3 }, place: true, desc: 'Light and warmth. Wolves keep their distance.' },
  { id: 'shelter', name: 'Lean-to Shelter', key: '2', cost: { wood: 8, fiber: 4 }, place: true, desc: 'Rest here: health slowly returns.' },
  { id: 'torch', name: 'Torch', key: '3', cost: { wood: 1, fiber: 1 }, place: false, desc: 'Carry light into the dark. +warmth at night.' },
  { id: 'spear', name: 'Wooden Spear', key: '4', cost: { wood: 3, stone: 1 }, place: false, desc: 'Fight back. Click to thrust at wolves.' },
  { id: 'meal', name: 'Berry Stew', key: '5', cost: { berry: 3 }, place: false, needsFire: true, desc: 'Cook at a campfire. Restores 55 hunger.' },
];
export const ITEM_DEFS = {
  wood: { name: 'Wood', color: '#a4713e' },
  stone: { name: 'Stone', color: '#9aa3ad' },
  berry: { name: 'Berries', color: '#d84a6a' },
  fiber: { name: 'Fiber', color: '#c9b458' },
  hide: { name: 'Wolf Hide', color: '#7d6b52' },
};
export const DAY_NAMES = ['Day 1', 'Day 2', 'Day 3', 'Day 4', 'Day 5', 'Day 6', 'Day 7'];

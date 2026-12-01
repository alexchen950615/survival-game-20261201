// Crafting: five recipes, from a ring of stones to a hot meal. Placed
// things (campfire, lean-to) become structures in the world; carried
// things (torch, spear) become gear; stew is eaten on the spot.
import { TUNE } from './tune.js';
import { clamp } from './rng.js';

export const RECIPES = [
  {
    id: 'campfire',
    name: 'Campfire',
    cost: { wood: 5, stone: 3 },
    place: 'campfire',
    blurb: 'Light and warmth. Wolves fear its glow.',
  },
  {
    id: 'lean-to',
    name: 'Lean-to',
    cost: { wood: 8, fiber: 4 },
    place: 'lean-to',
    blurb: 'A roof of boughs. Rest here to warm up.',
  },
  {
    id: 'torch',
    name: 'Torch',
    cost: { wood: 2, fiber: 1 },
    gear: 'torch',
    blurb: 'Carried light. Wolves keep their distance.',
  },
  {
    id: 'spear',
    name: 'Wooden Spear',
    cost: { wood: 3, fiber: 1 },
    gear: 'spear',
    blurb: 'Space to strike. Two hits drive a wolf off.',
  },
  {
    id: 'stew',
    name: 'Berry Stew',
    cost: { berry: 4 },
    meal: true,
    needsFire: true,
    blurb: 'A hot meal. +45 hunger. Needs a lit fire.',
  },
];

const RESOURCE_NAMES = { wood: 'Wood', stone: 'Stone', berry: 'Berries', fiber: 'Fiber' };

export function costText(cost) {
  return Object.entries(cost)
    .map(([key, n]) => `${n} ${RESOURCE_NAMES[key]}`)
    .join(' + ');
}

export function canAfford(inv, cost) {
  for (const [key, n] of Object.entries(cost)) {
    if ((inv[key] ?? 0) < n) return false;
  }
  return true;
}

function fireIsLit(S) {
  return S.structures.some((s) => s.kind === 'campfire' && s.lit);
}

// Why a recipe cannot be made right now, or null when it can.
export function craftBlockReason(S, recipe) {
  if (recipe.gear === 'torch' && S.player.torch) return 'Already carrying a torch';
  if (recipe.gear === 'spear' && S.player.spear) return 'Already carrying a spear';
  if (recipe.needsFire && !fireIsLit(S)) return 'Needs a lit campfire';
  if (!canAfford(S.inv, recipe.cost)) return 'Not enough resources';
  return null;
}

export function craft(S, recipe) {
  const blocked = craftBlockReason(S, recipe);
  if (blocked) {
    S.toasts.push({ text: blocked, x: S.player.x, y: S.player.y - 34, ttl: 1.5, max: 1.5 });
    return false;
  }
  for (const [key, n] of Object.entries(recipe.cost)) S.inv[key] -= n;
  const p = S.player;
  if (recipe.place) {
    // Set the new thing down just ahead of the survivor.
    const px = clamp(p.x + Math.cos(p.facing) * 52, 60, TUNE.worldW - 60);
    const py = clamp(p.y + Math.sin(p.facing) * 52, 60, TUNE.worldH - 60);
    if (recipe.place === 'campfire') {
      S.structures.push({ kind: 'campfire', x: px, y: py, lit: true, fuel: TUNE.campfireFuel });
    } else {
      S.structures.push({ kind: 'lean-to', x: px, y: py, lit: false, fuel: 0 });
    }
    S.toasts.push({ text: `${recipe.name} built`, x: p.x, y: p.y - 34, ttl: 1.6, max: 1.6 });
  } else if (recipe.gear === 'torch') {
    p.torch = true;
    S.toasts.push({ text: 'Torch lit', x: p.x, y: p.y - 34, ttl: 1.6, max: 1.6 });
  } else if (recipe.gear === 'spear') {
    p.spear = true;
    S.toasts.push({ text: 'Wooden spear ready — Space to strike', x: p.x, y: p.y - 34, ttl: 1.8, max: 1.8 });
  } else if (recipe.meal) {
    p.hunger = clamp(p.hunger + TUNE.stewFood, 0, 100);
    S.toasts.push({ text: `Berry stew · +${TUNE.stewFood} Hunger`, x: p.x, y: p.y - 34, ttl: 1.6, max: 1.6 });
  }
  S.stats.crafted += 1;
  return true;
}

// Feed a log to the nearest lit campfire, or relight cold embers.
export function tendFire(S) {
  const p = S.player;
  let best = null;
  let bestD = 110;
  for (const s of S.structures) {
    if (s.kind !== 'campfire') continue;
    const d = Math.hypot(s.x - p.x, s.y - p.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  if (!best) return false;
  if (best.lit) {
    if (S.inv.wood < TUNE.campfireFeedWood) {
      S.toasts.push({ text: 'No wood to feed the fire', x: p.x, y: p.y - 34, ttl: 1.4, max: 1.4 });
      return false;
    }
    S.inv.wood -= TUNE.campfireFeedWood;
    best.fuel += TUNE.campfireFeedSeconds;
    S.toasts.push({ text: 'Fire fed · +40s', x: best.x, y: best.y - 30, ttl: 1.4, max: 1.4 });
    return true;
  }
  if (S.inv.wood < 1) {
    S.toasts.push({ text: 'Need 1 wood to relight', x: p.x, y: p.y - 34, ttl: 1.4, max: 1.4 });
    return false;
  }
  S.inv.wood -= 1;
  best.lit = true;
  best.fuel = 60;
  S.toasts.push({ text: 'Campfire relit', x: best.x, y: best.y - 30, ttl: 1.5, max: 1.5 });
  return true;
}

// Campfires burn down. An empty one goes cold but can be relit.
export function tickStructures(S, dt) {
  for (const s of S.structures) {
    if (s.kind === 'campfire' && s.lit) {
      s.fuel -= dt;
      if (s.fuel <= 0) {
        s.lit = false;
        s.fuel = 0;
        S.toasts.push({ text: 'The campfire has gone out — press F near it with wood to relight', x: s.x, y: s.y - 30, ttl: 2.2, max: 2.2 });
      }
    }
  }
}

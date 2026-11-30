// Embervale — screenshot scenes: each one stages the real game state (the same
// world, rules and renderer a player sees) and freezes play, so the frame is a
// real render of the game's own code from a fixed seed.
import { WORLD } from './config.js';
import { dist } from './random.js';
import { spawnWolf } from './wolves.js';
import { addFloat, burst } from './world.js';

function placeNear(state, x, y) {
  state.player.x = x;
  state.player.y = y;
  state.player.facing = -0.4;
}

function stock(state, inv) {
  Object.assign(state.player.inventory, inv);
}

function buildCamp(state, x, y) {
  state.world.structures.push({ kind: 'campfire', x, y, lit: true, built: 0 });
}

function buildShelter(state, x, y) {
  state.world.structures.push({ kind: 'shelter', x, y, lit: false, built: 0 });
}

/** Set `state` to the named scene; any other name is the day scene. */
export function stageShot(state, name, toast) {
  const p = state.player;
  const cx = WORLD.size / 2;
  const cy = WORLD.size / 2;
  state.toasts = [];
  state.craftOpen = false;
  state.placing = null;
  state.paused = false;
  state.raining = false;
  p.hasSpear = true;
  p.hasTorch = true;
  p.torchLit = false;
  p.health = 100;
  p.hunger = 80;
  p.warmth = 100;

  if (name === 'night') {
    state.timeOfDay = 0.78;
    state.day = 2;
    p.daysSurvived = 2;
    placeNear(state, cx, cy);
    buildCamp(state, cx - 90, cy + 60);
    buildShelter(state, cx + 150, cy - 120);
    stock(state, { wood: 6, stone: 4, berry: 5, fiber: 3, hide: 2 });
    p.health = 78; p.hunger = 54; p.warmth = 63;
    p.torchLit = true;
    const w1 = spawnWolf(cx + 210, cy + 40);
    w1.state = 'hunt';
    const w2 = spawnWolf(cx - 260, cy - 90);
    w2.state = 'hunt';
    const w3 = spawnWolf(cx + 320, cy - 200);
    w3.state = 'prowl';
    state.wolves.push(w1, w2, w3);
    state.objective = 'Night: stay by the fire, spear ready';
    toast('Night falls — 3 gloom wolves prowl the dark');
    return;
  }

  if (name === 'gather') {
    state.timeOfDay = 0.3;
    state.day = 1;
    // Stand beside a real tree so the chop reads, with a bush and a rock in frame.
    let tree = null;
    let best = Infinity;
    for (const t of state.world.trees) {
      const d = dist(t.x, t.y, cx, cy);
      if (d < best) { best = d; tree = t; }
    }
    const tx = tree ? tree.x : cx + 120;
    const ty = tree ? tree.y : cy - 60;
    placeNear(state, tx - 46, ty + 30);
    p.facing = Math.atan2(ty - p.y, tx - p.x);
    p.swing = 0.18;
    p.swingKind = 'tree';
    stock(state, { wood: 4, stone: 2, berry: 3, fiber: 2, hide: 0 });
    addFloat(state.world, tx, ty - 46, '+3 Wood', '#e8b25a');
    burst(state.world, tx, ty - 20, '#a4713e', 10, 100);
    // Make sure a berry bush shows berries close by.
    let bush = null;
    best = Infinity;
    for (const b of state.world.bushes) {
      const d = dist(b.x, b.y, p.x, p.y);
      if (d > 60 && d < best) { best = d; bush = b; }
    }
    if (bush) bush.berries = 3;
    state.objective = 'Gather wood, stone and berries';
    return;
  }

  if (name === 'craft') {
    state.timeOfDay = 0.56;
    state.day = 1;
    state.raining = true;
    placeNear(state, cx, cy);
    buildCamp(state, cx - 120, cy + 70);
    buildShelter(state, cx + 170, cy - 100);
    stock(state, { wood: 9, stone: 6, berry: 4, fiber: 6, hide: 1 });
    p.warmth = 71;
    state.craftOpen = true;
    state.objective = 'Dusk — get to your fire';
    toast('Rain moves in — the cold bites harder');
    return;
  }

  // Day scene (the cover): midday, fire and shelter built, stores gathered, a
  // wolf watching from the treeline.
  state.timeOfDay = 0.22;
  state.day = 2;
  p.daysSurvived = 2;
  placeNear(state, cx, cy);
  buildCamp(state, cx - 110, cy + 70);
  buildShelter(state, cx + 170, cy - 110);
  stock(state, { wood: 12, stone: 8, berry: 6, fiber: 5, hide: 1 });
  p.wolvesBeaten = 1;
  const scout = spawnWolf(cx + 330, cy - 60);
  scout.state = 'prowl';
  state.wolves.push(scout);
  addFloat(state.world, cx + 40, cy - 60, '+3 Wood', '#e8b25a');
  state.objective = 'Daylight: gather, build, eat — night comes soon';
}

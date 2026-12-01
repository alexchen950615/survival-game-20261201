// The survivor: movement, vitals, gathering and eating. The player object
// is plain data; this module owns how it changes frame by frame.
import { TUNE } from './tune.js';
import { clamp, dist } from './rng.js';
import { nearestNode, nodeYield, nodeLabel, tickNodes } from './terrain.js';

export function makeHero(x, y) {
  return {
    x,
    y,
    facing: Math.PI / 2,
    moving: false,
    walkCycle: 0,
    health: 100,
    hunger: 100,
    warmth: 100,
    torch: false,
    spear: false,
    swing: 0, // spear swing timer, > 0 while the arm is out
    swingCooldown: 0,
    gatherTarget: null,
    gatherProgress: 0,
    hurtFlash: 0,
  };
}

// Is the clock inside night? Night runs from 0.65 to 0.95 of the cycle.
export function isNight(clock) {
  return clock >= 0.65 && clock < 0.95;
}

// 0 in full daylight, 1 in the dead of night, eased through dusk and dawn.
export function darknessAt(clock) {
  if (clock < 0.55) return 0;
  if (clock < 0.65) return (clock - 0.55) / 0.1;
  if (clock < 0.95) return 1;
  return 1 - (clock - 0.95) / 0.05;
}

// Fog hangs over the valley for the first stretch of morning.
export function fogAt(clock) {
  if (clock < 0.02) return clock / 0.02;
  if (clock < 0.1) return 1 - (clock - 0.02) / 0.08;
  return 0;
}

export function nearestLitFire(structures, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const s of structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function nearestShelter(structures, x, y, radius) {
  for (const s of structures) {
    if (s.kind !== 'shelter' && s.kind !== 'lean-to') continue;
    if (dist(x, y, s.x, s.y) < radius) return s;
  }
  return null;
}

// One frame of the survivor. `keys` is the live input set, `S` the game state.
export function tickHero(S, dt, keys) {
  const p = S.player;
  const night = isNight(S.clock);
  const raining = S.weather.rain > 0;

  // --- movement -------------------------------------------------------
  let mx = 0;
  let my = 0;
  if (keys.has('KeyW') || keys.has('ArrowUp')) my -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) my += 1;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) mx -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) mx += 1;
  p.moving = mx !== 0 || my !== 0;
  if (p.moving) {
    const len = Math.hypot(mx, my);
    mx /= len;
    my /= len;
    p.x = clamp(p.x + mx * TUNE.playerSpeed * dt, 30, TUNE.worldW - 30);
    p.y = clamp(p.y + my * TUNE.playerSpeed * dt, 30, TUNE.worldH - 30);
    p.facing = Math.atan2(my, mx);
    p.walkCycle += dt * 9;
  }
  if (p.swing > 0) p.swing -= dt;
  if (p.swingCooldown > 0) p.swingCooldown -= dt;
  if (p.hurtFlash > 0) p.hurtFlash -= dt;

  // --- gathering ------------------------------------------------------
  const near = nearestNode(S.valley.nodes, p.x, p.y, TUNE.gatherRange);
  if (near && p.gatherTarget === near) {
    p.gatherProgress += dt / TUNE.gatherSeconds;
    if (p.gatherProgress >= 1) {
      p.gatherProgress = 0;
      p.gatherTarget = null;
      near.stock -= 1;
      if (near.stock <= 0) near.regrow = TUNE.regrowSeconds;
      const got = nodeYield(near.kind);
      S.inv[got.key] += got.amount;
      S.stats.gathered += got.amount;
      S.toasts.push({ text: `+${got.amount} ${got.label}`, x: p.x, y: p.y - 34, ttl: 1.6, max: 1.6 });
    }
  } else {
    p.gatherProgress = 0;
    p.gatherTarget = near && S.gatherHeld ? near : null;
  }

  // --- vitals ---------------------------------------------------------
  p.hunger = clamp(p.hunger - TUNE.hungerDrain * dt, 0, 100);
  const fire = nearestLitFire(S.structures, p.x, p.y, TUNE.fireWarmRadius);
  const shelter = nearestShelter(S.structures, p.x, p.y, 130);
  let warmthDelta = 0;
  if (night) warmthDelta -= TUNE.warmthNightDrain;
  else warmthDelta += TUNE.warmthDayGain;
  if (raining) warmthDelta -= TUNE.warmthRainExtra;
  if (fire) warmthDelta += TUNE.warmthNearFire;
  if (p.torch) warmthDelta += TUNE.warmthTorch;
  if (shelter && night) warmthDelta += 1.6;
  p.warmth = clamp(p.warmth + warmthDelta * dt, 0, 100);

  let healthDelta = 0;
  if (p.hunger <= 0) healthDelta -= TUNE.healthStarve;
  if (p.warmth <= 0) healthDelta -= TUNE.healthFreeze;
  if (p.hunger > 50 && p.warmth > 40 && healthDelta === 0) healthDelta += TUNE.healthRegen;
  if (shelter && night) healthDelta += 0.8;
  p.health = clamp(p.health + healthDelta * dt, 0, 100);

  tickNodes(S.valley.nodes, dt);
  return { near, fire, shelter, night, raining };
}

export function eatBerry(S) {
  const p = S.player;
  if (S.inv.berry <= 0) {
    S.toasts.push({ text: 'No berries to eat', x: p.x, y: p.y - 34, ttl: 1.4, max: 1.4 });
    return false;
  }
  S.inv.berry -= 1;
  p.hunger = clamp(p.hunger + TUNE.berryFood, 0, 100);
  S.toasts.push({ text: `+${TUNE.berryFood} Hunger`, x: p.x, y: p.y - 34, ttl: 1.4, max: 1.4 });
  return true;
}

// A spear swing: returns the wolves it hit so the caller can hurt them.
export function swingSpear(S) {
  const p = S.player;
  if (!p.spear || p.swingCooldown > 0) return [];
  p.swing = 0.28;
  p.swingCooldown = TUNE.spearCooldown;
  const hit = [];
  for (const w of S.wolves) {
    const d = dist(p.x, p.y, w.x, w.y);
    if (d > TUNE.spearRange) continue;
    const a = Math.atan2(w.y - p.y, w.x - p.x);
    let diff = Math.abs(a - p.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff < TUNE.spearArc) hit.push(w);
  }
  return hit;
}

export function heroHint(S, near) {
  if (near) return `E — gather from ${nodeLabel(near.kind)}`;
  return 'WASD move · E gather · C craft · Q eat berry';
}

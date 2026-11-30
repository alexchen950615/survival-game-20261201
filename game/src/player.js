// Embervale — the wanderer: movement, gathering swings, spear thrusts, eating,
// warmth and hunger, and the little inventory on her belt.
import { PLAYER, WEAPON, ITEM_DEFS, WORLD } from './config.js';
import { clamp, dist, angleTo } from './random.js';
import { isWater, nearestNode, addFloat, burst } from './world.js';

export function createPlayer(x, y) {
  return {
    x, y, vx: 0, vy: 0, facing: 0, moving: false,
    health: PLAYER.maxHealth, hunger: 82, warmth: 100,
    inventory: { wood: 0, stone: 0, berry: 2, fiber: 0, hide: 0 },
    hasTorch: false, torchLit: false, hasSpear: false,
    swing: 0, swingKind: null, swingTimer: 0, attackTimer: 0,
    eatTimer: 0, hurtFlash: 0, restHeal: 0, dead: false,
    daysSurvived: 1, wolvesBeaten: 0, gathered: 0, built: 0,
  };
}

export function addItem(player, id, n) {
  player.inventory[id] = (player.inventory[id] || 0) + n;
  player.gathered += n;
}

export function hasItems(player, cost) {
  return Object.entries(cost).every(([id, n]) => (player.inventory[id] || 0) >= n);
}

export function spendItems(player, cost) {
  for (const [id, n] of Object.entries(cost)) player.inventory[id] -= n;
}

/** Move with WASD/arrows; blocked by water and the world's edge. */
export function movePlayer(player, world, input, dt) {
  let mx = 0;
  let my = 0;
  if (input.left) mx -= 1;
  if (input.right) mx += 1;
  if (input.up) my -= 1;
  if (input.down) my += 1;
  const len = Math.hypot(mx, my) || 1;
  mx /= len; my /= len;
  player.moving = mx !== 0 || my !== 0;
  const nx = player.x + mx * PLAYER.speed * dt;
  const ny = player.y + my * PLAYER.speed * dt;
  if (!isWater(world, nx, player.y)) player.x = nx;
  if (!isWater(world, player.x, ny)) player.y = ny;
  player.x = clamp(player.x, 40, WORLD.size - 40);
  player.y = clamp(player.y, 40, WORLD.size - 40);
  if (player.moving) player.facing = Math.atan2(my, mx);
}

/** One gather swing at the nearest node in front of the player. */
export function gatherSwing(world, player, audio) {
  const aim = nearestNode(world, player.x + Math.cos(player.facing) * 30, player.y + Math.sin(player.facing) * 30, PLAYER.reach);
  player.swing = 0.22;
  player.swingKind = aim ? aim.kind : 'air';
  if (!aim) return false;
  const { kind, node } = aim;
  if (kind === 'tree') {
    node.hp -= 1;
    burst(world, node.x, node.y - 20, '#7a5230', 6, 70);
    audio.chop();
    if (node.hp <= 0) {
      world.trees.splice(world.trees.indexOf(node), 1);
      addItem(player, 'wood', 3);
      addFloat(world, node.x, node.y - 30, '+3 Wood', '#e8b25a');
      burst(world, node.x, node.y - 10, '#a4713e', 14, 120);
      audio.pickup();
    }
    return true;
  }
  if (kind === 'rock') {
    node.hp -= 1;
    burst(world, node.x, node.y, '#b9c0c8', 6, 70);
    audio.clink();
    if (node.hp <= 0) {
      world.rocks.splice(world.rocks.indexOf(node), 1);
      addItem(player, 'stone', 2);
      addFloat(world, node.x, node.y - 20, '+2 Stone', '#cfd6dd');
      audio.pickup();
    }
    return true;
  }
  if (kind === 'bush') {
    node.berries -= 1;
    addItem(player, 'berry', 2);
    addFloat(world, node.x, node.y - 24, '+2 Berries', '#ff7d9c');
    burst(world, node.x, node.y - 10, '#d84a6a', 8, 60);
    audio.pickup();
    return true;
  }
  if (kind === 'tuft') {
    world.tufts.splice(world.tufts.indexOf(node), 1);
    addItem(player, 'fiber', 1);
    addFloat(world, node.x, node.y - 16, '+1 Fiber', '#e3cd6b');
    audio.pickup();
    return true;
  }
  return false;
}

/** Spear thrust: hurts every wolf in front of the player. */
export function spearThrust(world, player, wolves, audio) {
  player.swing = 0.25;
  player.swingKind = 'spear';
  player.attackTimer = WEAPON.spearCooldown;
  audio.swish();
  let hit = false;
  for (const w of wolves) {
    const d = dist(player.x, player.y, w.x, w.y);
    if (d > WEAPON.spearReach + w.radius) continue;
    const a = angleTo(player.x, player.y, w.x, w.y);
    let diff = Math.abs(a - player.facing);
    if (diff > Math.PI) diff = Math.PI * 2 - diff;
    if (diff > 1.1) continue;
    w.hp -= WEAPON.spearDamage;
    w.flash = 0.25;
    w.kx = Math.cos(a) * 260; w.ky = Math.sin(a) * 260;
    burst(world, w.x, w.y, '#e5484d', 10, 130);
    hit = true;
  }
  if (hit) audio.hit();
  return hit;
}

export function eatBerries(player, audio) {
  if ((player.inventory.berry || 0) <= 0 || player.hunger >= PLAYER.maxHunger) return false;
  player.inventory.berry -= 1;
  player.hunger = clamp(player.hunger + 25, 0, PLAYER.maxHunger);
  player.health = clamp(player.health + 4, 0, PLAYER.maxHealth);
  player.eatTimer = 0.4;
  audio.eat();
  return true;
}

export function hurtPlayer(player, amount) {
  if (player.dead) return;
  player.health -= amount;
  player.hurtFlash = 0.35;
  if (player.health <= 0) {
    player.health = 0;
    player.dead = true;
  }
}

/** Hunger, warmth and cold/starvation damage for one step. */
export function survivalTick(player, world, isNight, raining, nearFire, nearShelter, dt) {
  player.hunger = clamp(player.hunger - PLAYER.hungerDrain * dt, 0, PLAYER.maxHunger);
  if (player.hunger <= 0) hurtPlayer(player, PLAYER.starveDamage * dt);
  let warmDelta = 0;
  if (isNight) warmDelta -= PLAYER.warmthNightDrain;
  if (raining) warmDelta -= PLAYER.warmthRainDrain * 0.6;
  if (nearFire) warmDelta += 14;
  if (player.torchLit) warmDelta += 1.2;
  if (player.warmth < PLAYER.maxWarmth && warmDelta > 0) warmDelta *= 1.6;
  player.warmth = clamp(player.warmth + warmDelta * dt, 0, PLAYER.maxWarmth);
  if (player.warmth <= 0) hurtPlayer(player, PLAYER.coldDamage * dt);
  if (nearShelter && player.health < PLAYER.maxHealth) {
    player.health = clamp(player.health + 2.2 * dt, 0, PLAYER.maxHealth);
  }
  player.hurtFlash = Math.max(0, player.hurtFlash - dt);
  player.eatTimer = Math.max(0, player.eatTimer - dt);
  player.swing = Math.max(0, player.swing - dt);
  player.attackTimer = Math.max(0, player.attackTimer - dt);
  player.swingTimer = Math.max(0, player.swingTimer - dt);
}

export function itemName(id) {
  return ITEM_DEFS[id] ? ITEM_DEFS[id].name : id;
}

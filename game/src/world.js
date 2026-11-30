// Embervale — the world: a seeded tile map with a pond, forest, rocks and berry
// bushes, plus everything the player gathers, builds and drops on it.
import { WORLD } from './config.js';
import { mulberry32, range, clamp, dist } from './random.js';

export const TILE_GRASS = 0;
export const TILE_FOREST = 1;
export const TILE_POND = 2;
export const TILE_MEADOW = 3;

export function createWorld(seed) {
  const rng = mulberry32(seed);
  const tiles = new Uint8Array(WORLD.tiles * WORLD.tiles);
  const shade = new Float32Array(WORLD.tiles * WORLD.tiles);
  for (let y = 0; y < WORLD.tiles; y += 1) {
    for (let x = 0; x < WORLD.tiles; x += 1) {
      const i = y * WORLD.tiles + x;
      const cx = x / WORLD.tiles - 0.5;
      const cy = y / WORLD.tiles - 0.5;
      const r = Math.hypot(cx, cy);
      let t = TILE_GRASS;
      // A pond in the north-west, a meadow in the south-east, forest patches elsewhere.
      if (dist(x, y, 14, 12) < 7.5) t = TILE_POND;
      else if (dist(x, y, 50, 50) < 9) t = TILE_MEADOW;
      else if (rng() < 0.16 && r < 0.42) t = TILE_FOREST;
      tiles[i] = t;
      shade[i] = rng();
    }
  }
  const world = {
    seed, tiles, shade,
    trees: [], rocks: [], bushes: [], tufts: [], flowers: [],
    structures: [], drops: [], particles: [], floats: [],
  };
  const onLand = (x, y) => {
    const tx = Math.floor(x / WORLD.tile);
    const ty = Math.floor(y / WORLD.tile);
    return tx >= 0 && ty >= 0 && tx < WORLD.tiles && ty < WORLD.tiles && tiles[ty * WORLD.tiles + tx] !== TILE_POND;
  };
  const scatter = (count, minR, place) => {
    let made = 0;
    let guard = 0;
    while (made < count && guard < count * 40) {
      guard += 1;
      const x = range(rng, 120, WORLD.size - 120);
      const y = range(rng, 120, WORLD.size - 120);
      if (dist(x, y, WORLD.size / 2, WORLD.size / 2) < minR) continue;
      if (!onLand(x, y)) continue;
      place(x, y);
      made += 1;
    }
  };
  scatter(150, 0, (x, y) => world.trees.push({ x, y, hp: 3, sway: rng() * Math.PI * 2, kind: rng() < 0.25 ? 'pine' : 'oak' }));
  scatter(70, 0, (x, y) => world.rocks.push({ x, y, hp: 3, size: range(rng, 13, 22) }));
  scatter(46, 0, (x, y) => world.bushes.push({ x, y, berries: 3, regrow: 0 }));
  scatter(120, 0, (x, y) => world.tufts.push({ x, y, hp: 1 }));
  scatter(90, 0, (x, y) => world.flowers.push({ x, y, hue: rng() }));
  return world;
}

export function tileAt(world, x, y) {
  const tx = clamp(Math.floor(x / WORLD.tile), 0, WORLD.tiles - 1);
  const ty = clamp(Math.floor(y / WORLD.tile), 0, WORLD.tiles - 1);
  return world.tiles[ty * WORLD.tiles + tx];
}

export function shadeAt(world, x, y) {
  const tx = clamp(Math.floor(x / WORLD.tile), 0, WORLD.tiles - 1);
  const ty = clamp(Math.floor(y / WORLD.tile), 0, WORLD.tiles - 1);
  return world.shade[ty * WORLD.tiles + tx];
}

export function isWater(world, x, y) {
  return tileAt(world, x, y) === TILE_POND;
}

/** Nearest gatherable node of any kind within reach of (x, y), or null. */
export function nearestNode(world, x, y, reach) {
  let best = null;
  let bestD = reach;
  const check = (list, kind) => {
    for (const n of list) {
      const d = dist(x, y, n.x, n.y);
      if (d < bestD) { bestD = d; best = { kind, node: n, d }; }
    }
  };
  check(world.trees, 'tree');
  check(world.rocks, 'rock');
  check(world.bushes.filter((b) => b.berries > 0), 'bush');
  check(world.tufts, 'tuft');
  return best;
}

export function addFloat(world, x, y, text, color) {
  world.floats.push({ x, y, text, color: color || '#fff', life: 1.4, max: 1.4 });
}

export function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const a = Math.random() * Math.PI * 2;
    const s = (speed || 90) * (0.4 + Math.random() * 0.8);
    world.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0.5 + Math.random() * 0.4, max: 0.9, color, size: 2 + Math.random() * 3 });
  }
}

export function updateParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt; p.y += p.vy * dt; p.vy += 60 * dt; p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
  for (const f of world.floats) { f.y -= 26 * dt; f.life -= dt; }
  world.floats = world.floats.filter((f) => f.life > 0);
  for (const b of world.bushes) {
    if (b.berries < 3) {
      b.regrow += dt;
      if (b.regrow > 25) { b.berries += 1; b.regrow = 0; }
    }
  }
}

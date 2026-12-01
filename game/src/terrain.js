// Embervale valley: the ground, the things growing on it, and the things
// lying on it waiting to be picked up. Everything is placed once from a
// fixed seed so the valley looks the same on every fresh load.
import { TUNE } from './tune.js';
import { mulberry32, range, int, clamp } from './rng.js';

const NODE_DEFS = [
  { kind: 'tree', count: 48, stock: TUNE.stockTree },
  { kind: 'rock', count: 26, stock: TUNE.stockRock },
  { kind: 'bush', count: 24, stock: TUNE.stockBush },
  { kind: 'fiber', count: 30, stock: TUNE.stockFiber },
];

export function makeValley() {
  const rng = mulberry32(TUNE.seed);
  const nodes = [];
  const cx = TUNE.worldW / 2;
  const cy = TUNE.worldH / 2;

  // A pre-scattered speckle field so the grass never looks flat.
  const speckles = [];
  for (let i = 0; i < 520; i++) {
    speckles.push({
      x: rng() * TUNE.worldW,
      y: rng() * TUNE.worldH,
      r: range(rng, 2, 7),
      shade: rng(),
    });
  }
  // Dirt patches near the middle of the map.
  const patches = [];
  for (let i = 0; i < 14; i++) {
    patches.push({
      x: range(rng, 200, TUNE.worldW - 200),
      y: range(rng, 200, TUNE.worldH - 200),
      rx: range(rng, 60, 150),
      ry: range(rng, 40, 90),
    });
  }

  for (const def of NODE_DEFS) {
    let placed = 0;
    let guard = 0;
    while (placed < def.count && guard < 900) {
      guard++;
      const x = range(rng, 70, TUNE.worldW - 70);
      const y = range(rng, 70, TUNE.worldH - 70);
      // Keep a clear camp in the middle where the player wakes up.
      if (Math.hypot(x - cx, y - cy) < 190) continue;
      let crowded = false;
      for (const n of nodes) {
        if (Math.hypot(n.x - x, n.y - y) < 74) {
          crowded = true;
          break;
        }
      }
      if (crowded) continue;
      nodes.push({
        kind: def.kind,
        x,
        y,
        stock: def.stock,
        maxStock: def.stock,
        regrow: 0,
        sway: rng() * Math.PI * 2,
        size: range(rng, 0.85, 1.2),
      });
      placed++;
    }
  }

  return { nodes, speckles, patches, spawn: { x: cx, y: cy } };
}

// The yield one gather action takes from a node, by kind.
export function nodeYield(kind) {
  if (kind === 'tree') return { key: 'wood', amount: TUNE.yieldWood, label: 'Wood' };
  if (kind === 'rock') return { key: 'stone', amount: TUNE.yieldStone, label: 'Stone' };
  if (kind === 'bush') return { key: 'berry', amount: TUNE.yieldBerry, label: 'Berries' };
  return { key: 'fiber', amount: TUNE.yieldFiber, label: 'Fiber' };
}

export function nodeLabel(kind) {
  if (kind === 'tree') return 'a pine';
  if (kind === 'rock') return 'a boulder';
  if (kind === 'bush') return 'a berry bush';
  return 'a fiber tuft';
}

// Closest live node to a point, inside a radius. Null when none is near.
export function nearestNode(nodes, x, y, radius) {
  let best = null;
  let bestD = radius;
  for (const n of nodes) {
    if (n.stock <= 0) continue;
    const d = Math.hypot(n.x - x, n.y - y);
    if (d < bestD) {
      bestD = d;
      best = n;
    }
  }
  return best;
}

// Tick regrowth: an emptied node grows back after its timer runs out.
export function tickNodes(nodes, dt) {
  for (const n of nodes) {
    if (n.stock <= 0 && n.regrow > 0) {
      n.regrow -= dt;
      if (n.regrow <= 0) n.stock = n.maxStock;
    }
  }
}

// A fresh node of a kind, for staging. Not used by normal play.
export function makeNode(kind, x, y) {
  const def = NODE_DEFS.find((d) => d.kind === kind);
  return {
    kind,
    x: clamp(x, 60, TUNE.worldW - 60),
    y: clamp(y, 60, TUNE.worldH - 60),
    stock: def.stock,
    maxStock: def.stock,
    regrow: 0,
    sway: 0,
    size: 1,
  };
}

export function countNodes(nodes, kind) {
  let n = 0;
  for (const node of nodes) if (node.kind === kind) n++;
  return n;
}

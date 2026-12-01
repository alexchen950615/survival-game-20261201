// Screenshot staging: four fixed setups the maker drives with ?shot=day,
// ?shot=night, ?shot=gather or ?shot=craft. Each one arranges the live
// game — real state, real rendering — so a headless browser can capture
// exactly what a player would see in that moment.
import { TUNE } from './tune.js';
import { makeNode } from './terrain.js';
import { makeWolf } from './beasts.js';
import { angleTo } from './rng.js';

function baseCamp(S) {
  const p = S.player;
  S.inv.wood = 12;
  S.inv.stone = 6;
  S.inv.berry = 8;
  S.inv.fiber = 6;
  S.structures.push({ kind: 'campfire', x: p.x + 96, y: p.y + 44, lit: true, fuel: 140 });
  S.structures.push({ kind: 'lean-to', x: p.x - 150, y: p.y + 66, lit: false, fuel: 0 });
}

function pushToast(S, text, dx = 0, dy = -40) {
  // Staged toasts live long enough to survive until the shutter fires.
  S.toasts.push({ text, x: S.player.x + dx, y: S.player.y + dy, ttl: 6, max: 6 });
}

function startPlay(S) {
  S.mode = 'play';
  S.paused = false;
  S.craftOpen = false;
  S.toasts = [];
}

export function applyShot(S, name) {
  const p = S.player;
  if (name === 'day') {
    startPlay(S);
    S.clock = 0.25;
    S.weather.rain = 0;
    baseCamp(S);
    const wolf = makeWolf(p.x + 330, p.y - 130);
    wolf.state = 'approach';
    S.wolves.push(wolf);
    p.facing = Math.PI / 4;
    pushToast(S, '+3 Wood');
  } else if (name === 'night') {
    startPlay(S);
    S.clock = 0.8;
    S.weather.rain = 0;
    p.torch = true;
    baseCamp(S);
    const fire = S.structures[0];
    for (let i = 0; i < 3; i++) {
      const w = makeWolf(fire.x + Math.cos((i / 3) * Math.PI * 2) * TUNE.fireCircleRadius, fire.y + Math.sin((i / 3) * Math.PI * 2) * TUNE.fireCircleRadius);
      w.state = 'circle';
      w.orbitAngle = (i / 3) * Math.PI * 2;
      S.wolves.push(w);
    }
    p.facing = -Math.PI / 2;
  } else if (name === 'gather') {
    startPlay(S);
    S.clock = 0.3;
    S.weather.rain = 0;
    const tree = makeNode('tree', p.x + 64, p.y + 8);
    const bushA = makeNode('bush', p.x - 170, p.y - 90);
    const bushB = makeNode('bush', p.x + 220, p.y - 120);
    S.valley.nodes.push(tree, bushA, bushB);
    p.facing = angleTo(p.x, p.y, tree.x, tree.y);
    p.gatherTarget = tree;
    p.gatherProgress = 0.55;
    S.stageHold = true;
    baseCamp(S);
    pushToast(S, '+3 Wood');
  } else if (name === 'craft') {
    startPlay(S);
    S.clock = 0.58;
    S.weather.rain = 10;
    baseCamp(S);
    S.craftOpen = true;
    S.craftSelected = 0;
    p.facing = Math.PI / 2;
  }
}

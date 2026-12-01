// Embervale: the loop that ties the valley, the survivor, the wolves and
// the weather together. Boot, one frame at a time, and the input routing.
import { TUNE } from './tune.js';
import { clamp } from './rng.js';
import { makeValley } from './terrain.js';
import { makeHero, tickHero, eatBerry, swingSpear, heroHint, isNight } from './hero.js';
import { spawnPack, tickWolves, hurtWolves } from './beasts.js';
import { RECIPES, craft, tendFire, tickStructures } from './recipes.js';
import { drawFrame } from './draw.js';
import { makeInput } from './keys.js';
import { applyShot } from './stage.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const input = makeInput(canvas);

function newGame() {
  const valley = makeValley();
  return {
    mode: 'title',
    paused: false,
    time: 0,
    clock: 0.28,
    day: 1,
    weather: { rain: 0, nextRain: 22 + Math.random() * 18, rainLeft: 0 },
    valley,
    player: makeHero(valley.spawn.x, valley.spawn.y),
    wolves: [],
    structures: [],
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0 },
    toasts: [],
    craftOpen: false,
    craftSelected: 0,
    cam: { x: 0, y: 0 },
    stats: { gathered: 0, crafted: 0, wolvesSlain: 0 },
    gatherHeld: false,
    stageHold: false,
    nightSpawned: false,
  };
}

const S = newGame();
// A small handle for play-testing from the console or a driver.
window.__embervale = { state: S };

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) applyShot(S, shot);

function resetGame() {
  Object.assign(S, newGame());
  const again = new URLSearchParams(window.location.search).get('shot');
  if (again) applyShot(S, again);
}

function panelRowAt(x, y) {
  const px = TUNE.viewW - 360;
  const py = 110;
  if (x < px || x > px + 332) return -1;
  const row = Math.floor((y - (py + 44)) / 62);
  if (row < 0 || row >= RECIPES.length) return -1;
  if (y < py + 44 + row * 62 || y > py + 44 + row * 62 + 56) return -1;
  return row;
}

function handlePressed(codes) {
  for (const code of codes) {
    if (S.mode === 'title') {
      if (code === 'Enter' || code === 'Space') S.mode = 'play';
      continue;
    }
    if (S.mode === 'over') {
      if (code === 'KeyR') resetGame();
      continue;
    }
    if (code === 'KeyP') {
      S.paused = !S.paused;
      continue;
    }
    if (S.paused) continue;
    if (code === 'KeyC' || code === 'Escape') {
      S.craftOpen = !S.craftOpen;
      continue;
    }
    if (code === 'KeyQ') eatBerry(S);
    else if (code === 'KeyF') tendFire(S);
    else if (code === 'Space') {
      const hit = swingSpear(S);
      if (hit.length > 0) hurtWolves(S, hit);
    } else if (code.startsWith('Digit')) {
      const i = Number(code.slice(5)) - 1;
      if (i >= 0 && i < RECIPES.length) {
        S.craftSelected = i;
        S.craftOpen = true;
        craft(S, RECIPES[i]);
      }
    }
  }
}

function handleClicks(clicks) {
  for (const c of clicks) {
    if (S.mode === 'title') {
      S.mode = 'play';
      continue;
    }
    if (S.mode !== 'play' || S.paused) continue;
    if (S.craftOpen) {
      const row = panelRowAt(c.x, c.y);
      if (row >= 0) {
        S.craftSelected = row;
        craft(S, RECIPES[row]);
        continue;
      }
    }
    // Clicking a nearby node starts gathering from it.
    const wx = c.x + S.cam.x;
    const wy = c.y + S.cam.y;
    let best = null;
    let bestD = 44;
    for (const n of S.valley.nodes) {
      if (n.stock <= 0) continue;
      const d = Math.hypot(n.x - wx, n.y - wy);
      if (d < bestD) {
        bestD = d;
        best = n;
      }
    }
    if (best && Math.hypot(best.x - S.player.x, best.y - S.player.y) < TUNE.gatherRange) {
      S.player.gatherTarget = best;
    }
  }
}

function tickWeather(dt) {
  const w = S.weather;
  if (w.rainLeft > 0) {
    w.rainLeft -= dt;
    w.rain = Math.max(0, w.rainLeft);
    if (w.rainLeft <= 0) w.nextRain = 26 + Math.random() * 24;
  } else {
    w.nextRain -= dt;
    if (w.nextRain <= 0) {
      w.rainLeft = 8 + Math.random() * 8;
      w.rain = w.rainLeft;
    }
  }
}

function tick(dt) {
  S.time += dt;
  if (S.mode !== 'play' || S.paused) return;

  const prevClock = S.clock;
  S.clock += dt / TUNE.daySeconds;
  if (S.clock >= 1) {
    S.clock -= 1;
    S.day += 1;
    S.nightSpawned = false;
  }
  // The pack comes out as dusk settles.
  if (!S.nightSpawned && prevClock < 0.65 && S.clock >= 0.65) {
    S.nightSpawned = true;
    spawnPack(S, 2 + Math.min(3, S.day));
  }
  // A new day clears the stragglers that never left.
  if (S.clock < 0.05 && prevClock >= 0.95) {
    S.wolves = [];
  }

  tickWeather(dt);
  S.gatherHeld = input.keys.has('KeyE') || input.mouse.down || S.stageHold;
  const info = tickHero(S, dt, input.keys);
  tickWolves(S, dt);
  tickStructures(S, dt);

  for (const t of S.toasts) t.ttl -= dt;
  S.toasts = S.toasts.filter((t) => t.ttl > 0);

  S.cam.x = clamp(S.player.x - TUNE.viewW / 2, 0, TUNE.worldW - TUNE.viewW);
  S.cam.y = clamp(S.player.y - TUNE.viewH / 2, 0, TUNE.worldH - TUNE.viewH);

  if (S.player.health <= 0) {
    S.mode = 'over';
    S.craftOpen = false;
  }
  void info;
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  handlePressed(input.consumePressed());
  handleClicks(input.consumeClicks());
  tick(dt);
  const hint = S.mode === 'play' ? heroHint(S, S.player.gatherTarget) : '';
  drawFrame(ctx, S, hint);
  requestAnimationFrame(frame);
}

// Center the camera on the survivor before the first frame.
S.cam.x = clamp(S.player.x - TUNE.viewW / 2, 0, TUNE.worldW - TUNE.viewW);
S.cam.y = clamp(S.player.y - TUNE.viewH / 2, 0, TUNE.worldH - TUNE.viewH);
requestAnimationFrame(frame);

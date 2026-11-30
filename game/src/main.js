// Embervale — the game itself: state, the day/night clock, weather, objectives,
// and the loop that ties world, player, wolves and crafting together.
import { VIEW, WORLD, DAY_LENGTH, PLAYER, RECIPES } from './config.js';
import { createWorld, updateParticles, nearestNode } from './world.js';
import { createPlayer, movePlayer, gatherSwing, spearThrust, eatBerries, survivalTick, hurtPlayer } from './player.js';
import { spawnWolf, updateWolves, wolvesForNight } from './wolves.js';
import { recipeById, recipeBlocked, craftBelt, placeStructure, collectDrops } from './crafting.js';
import { createAudio } from './audio.js';
import { createInput, wasPressed, endFrame } from './input.js';
import { render, isNight, daylight } from './render.js';
import { stageShot } from './shots.js';
import { dist, clamp, mulberry32 } from './random.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const audio = createAudio();
const input = createInput(canvas);

function freshState(seed) {
  const world = createWorld(seed);
  const player = createPlayer(WORLD.size / 2, WORLD.size / 2);
  return {
    world, player,
    wolves: [],
    timeOfDay: 0.12, // mid-morning
    day: 1,
    raining: false,
    rainTimer: 45,
    rainDrops: Array.from({ length: 90 }, (_, i) => ({ x: (i * 137.5) % VIEW.width, y: (i * 89.3) % VIEW.height })),
    toasts: [],
    screen: 'title',
    craftOpen: false,
    placing: null,
    paused: false,
    visualTime: 0,
    objective: 'Gather wood, stone and berries',
    shot: false,
    nightSpawned: false,
    message: '',
    input,
    recipeBlocked: (recipe) => recipeBlocked(state, recipe),
  };
}

let state = freshState(20261201);

function toast(text) {
  state.toasts.push({ text, life: 3.2 });
  if (state.toasts.length > 3) state.toasts.shift();
}

function objectiveFor() {
  const p = state.player;
  if (p.hunger < 25) return 'You are starving — eat berries (E)';
  if (p.warmth < 25) return 'You are freezing — get to a fire';
  const hasFire = state.world.structures.some((s) => s.kind === 'campfire');
  if (!hasFire && !isNight(state.timeOfDay)) return 'Gather 5 wood + 3 stone, craft a campfire (C)';
  if (!hasFire) return 'No fire yet — stay moving, stay warm';
  if (isNight(state.timeOfDay)) return 'Night: stay by the fire, spear ready';
  return 'Daylight: gather, build, eat — night comes soon';
}

function nearFire() {
  return state.world.structures.some((s) => s.kind === 'campfire' && dist(state.player.x, state.player.y, s.x, s.y) < 190);
}

function nearShelter() {
  return state.world.structures.some((s) => s.kind === 'shelter' && dist(state.player.x, state.player.y, s.x, s.y) < 110);
}

function spawnNightWolves() {
  const count = wolvesForNight(state.day);
  const rng = mulberry32((state.day * 7919) ^ 20261201);
  for (let i = 0; i < count; i += 1) {
    const a = rng() * Math.PI * 2;
    const r = 430 + rng() * 160;
    const x = clamp(state.player.x + Math.cos(a) * r, 60, WORLD.size - 60);
    const y = clamp(state.player.y + Math.sin(a) * r, 60, WORLD.size - 60);
    state.wolves.push(spawnWolf(x, y));
  }
  toast(`Night falls — ${count} gloom ${count === 1 ? 'wolf' : 'wolves'} prowl the dark`);
  audio.howl();
}

function dawnBreak() {
  state.day += 1;
  state.player.daysSurvived = state.day;
  state.nightSpawned = false;
  state.player.hunger = clamp(state.player.hunger + 6, 0, PLAYER.maxHunger);
  toast(`Dawn of Day ${state.day} — you made it through the night`);
  audio.dawn();
}

function update(dt) {
  const p = state.player;
  if (p.dead) {
    if (wasPressed(input, 'KeyR')) {
      state = freshState((Date.now() % 90000) + 7);
      state.screen = 'play';
    }
    return;
  }
  // Clock.
  const prevT = state.timeOfDay;
  state.timeOfDay += dt / DAY_LENGTH;
  if (state.timeOfDay >= 1) {
    state.timeOfDay -= 1;
    dawnBreak();
  }
  if (!state.nightSpawned && prevT < 0.62 && state.timeOfDay >= 0.62) {
    state.nightSpawned = true;
    spawnNightWolves();
  }
  // Weather: rain comes and goes.
  state.rainTimer -= dt;
  if (state.rainTimer <= 0) {
    state.raining = !state.raining;
    state.rainTimer = state.raining ? 12 + Math.random() * 10 : 45 + Math.random() * 45;
    if (state.raining) toast('Rain moves in — the cold bites harder');
  }
  // Pause.
  if (wasPressed(input, 'KeyP')) state.paused = !state.paused;
  if (state.paused) return;
  // Craft panel.
  if (wasPressed(input, 'KeyC') || wasPressed(input, 'Escape')) {
    if (state.placing) state.placing = null;
    else state.craftOpen = !state.craftOpen;
  }
  if (state.craftOpen) {
    for (const recipe of RECIPES) {
      if (wasPressed(input, `Digit${recipe.key}`)) {
        if (recipe.place) {
          if (!recipeBlocked(state, recipe)) { state.placing = recipe; state.craftOpen = false; }
          else toast(recipeBlocked(state, recipe));
        } else {
          const blocked = craftBelt(state, recipe, audio);
          if (blocked) toast(blocked);
          else state.craftOpen = false;
        }
      }
    }
  }
  // Torch toggle.
  if (wasPressed(input, 'KeyF') && p.hasTorch) {
    p.torchLit = !p.torchLit;
    toast(p.torchLit ? 'Torch lit' : 'Torch doused');
  }
  // Eat.
  if (wasPressed(input, 'KeyE')) {
    if (!eatBerries(p, audio)) toast(p.inventory.berry > 0 ? 'Already full' : 'No berries — pick a bush');
  }
  // Mute.
  if (wasPressed(input, 'KeyM')) toast(audio.toggleMute() ? 'Sound off' : 'Sound on');
  // Aim where the mouse points.
  const camX = clamp(p.x - VIEW.width / 2, 0, WORLD.size - VIEW.width);
  const camY = clamp(p.y - VIEW.height / 2, 0, WORLD.size - VIEW.height);
  const aimX = input.mouseX + camX;
  const aimY = input.mouseY + camY;
  if (dist(aimX, aimY, p.x, p.y) > 24) p.facing = Math.atan2(aimY - p.y, aimX - p.x);
  // Click: place, craft-panel click, or gather/fight.
  if (input.clicked) {
    audio.unlock();
    if (state.craftOpen) {
      const hit = craftPanelHit(input.mouseX, input.mouseY);
      if (hit) {
        const recipe = hit;
        if (recipe.place) {
          if (!recipeBlocked(state, recipe)) { state.placing = recipe; state.craftOpen = false; }
          else toast(recipeBlocked(state, recipe));
        } else {
          const blocked = craftBelt(state, recipe, audio);
          if (blocked) toast(blocked);
          else state.craftOpen = false;
        }
      }
    } else if (state.placing) {
      const blocked = placeStructure(state, state.placing, aimX, aimY, audio);
      if (blocked) toast(blocked);
      else state.placing = null;
    } else if (p.swingTimer <= 0) {
      p.swingTimer = PLAYER.chopTime;
      const wolfNear = state.wolves.some((w) => dist(p.x, p.y, w.x, w.y) < 110);
      if (p.hasSpear && wolfNear) spearThrust(state.world, p, state.wolves, audio);
      else gatherSwing(state.world, p, audio);
    }
  }
  // Right-click cancels placing.
  if (wasPressed(input, 'Escape') && state.placing) state.placing = null;
  movePlayer(p, state.world, input, dt);
  survivalTick(p, state.world, isNight(state.timeOfDay), state.raining, nearFire(), nearShelter(), dt);
  updateWolves(state.world, p, state.wolves, isNight(state.timeOfDay), dt, audio);
  collectDrops(state, audio);
  updateParticles(state.world, dt);
  state.objective = objectiveFor();
  // Toasts age.
  for (const t of state.toasts) t.life -= dt;
  state.toasts = state.toasts.filter((t) => t.life > 0);
  if (p.dead) audio.gameOver();
}

function craftPanelHit(mx, my) {
  const w = 560; const h = 360;
  const x = (VIEW.width - w) / 2; const y = (VIEW.height - h) / 2;
  let ry = y + 84;
  for (const recipe of RECIPES) {
    if (mx >= x + 20 && mx <= x + w - 20 && my >= ry && my <= ry + 40) return recipe;
    ry += 48;
  }
  return null;
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.visualTime += dt;
  if (state.screen === 'title') {
    if (input.clicked || wasPressed(input, 'Enter')) {
      audio.unlock();
      state.screen = 'play';
      toast('Gather by day — build a fire before dark');
    }
  } else if (!state.shot) {
    update(dt);
  }
  render(ctx, state);
  endFrame(input);
  requestAnimationFrame(loop);
}

// Screenshot mode: ?shot=day|night|gather|craft stages a real scene and freezes play.
const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
if (shotName) {
  state.screen = 'play';
  stageShot(state, shotName, toast);
  state.shot = true;
  document.title = `Embervale — shot ${shotName}`;
}
requestAnimationFrame(loop);

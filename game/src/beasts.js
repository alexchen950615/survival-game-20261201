// Gloom wolves. They come out of the dark, hunt the survivor, and think
// twice about firelight: a lit campfire makes them pace around its glow
// instead of closing in, and a torch keeps them at arm's length.
import { TUNE } from './tune.js';
import { clamp, dist, angleTo, turnToward } from './rng.js';

export function makeWolf(x, y) {
  return {
    x,
    y,
    hp: TUNE.wolfHp,
    angle: 0,
    state: 'approach', // approach | circle | lunge | retreat | flee
    stateT: 0,
    orbitAngle: Math.random() * Math.PI * 2,
    biteCooldown: 0,
    lungeCooldown: 1.5 + Math.random(),
    flash: 0,
    runPhase: Math.random() * Math.PI * 2,
  };
}

// Spawn a pack at the map's edges, at least this far from the player.
export function spawnPack(S, count) {
  for (let i = 0; i < count; i++) {
    let x = 0;
    let y = 0;
    for (let tries = 0; tries < 20; tries++) {
      const edge = i % 4;
      if (edge === 0) { x = Math.random() * TUNE.worldW; y = 60; }
      else if (edge === 1) { x = Math.random() * TUNE.worldW; y = TUNE.worldH - 60; }
      else if (edge === 2) { x = 60; y = Math.random() * TUNE.worldH; }
      else { x = TUNE.worldW - 60; y = Math.random() * TUNE.worldH; }
      if (dist(x, y, S.player.x, S.player.y) > 700) break;
    }
    S.wolves.push(makeWolf(x, y));
  }
}

function litFireNear(S, x, y, radius) {
  for (const s of S.structures) {
    if (s.kind === 'campfire' && s.lit && dist(x, y, s.x, s.y) < radius) return s;
  }
  return null;
}

export function tickWolves(S, dt) {
  const p = S.player;
  for (const w of S.wolves) {
    w.stateT += dt;
    if (w.biteCooldown > 0) w.biteCooldown -= dt;
    if (w.lungeCooldown > 0) w.lungeCooldown -= dt;
    if (w.flash > 0) w.flash -= dt;

    const dPlayer = dist(w.x, w.y, p.x, p.y);
    const fire = litFireNear(S, w.x, w.y, TUNE.fireWolfRadius);
    const torchClose = p.torch && dPlayer < TUNE.torchWolfKeepAway;

    // Dawn breaks the hunt: every wolf runs for the treeline.
    if (S.clock >= 0.95 || S.clock < 0.05) {
      w.state = 'flee';
    }

    if (w.state === 'flee') {
      const away = angleTo(p.x, p.y, w.x, w.y);
      w.x += Math.cos(away) * TUNE.wolfSpeed * 1.5 * dt;
      w.y += Math.sin(away) * TUNE.wolfSpeed * 1.5 * dt;
      w.angle = away;
      continue;
    }

    if (fire) {
      // Circle the glow: close enough to watch, too wary to step in.
      w.state = 'circle';
      w.orbitAngle += dt * 0.45;
      const tx = fire.x + Math.cos(w.orbitAngle) * TUNE.fireCircleRadius;
      const ty = fire.y + Math.sin(w.orbitAngle) * TUNE.fireCircleRadius;
      const a = angleTo(w.x, w.y, tx, ty);
      w.angle = turnToward(w.angle, a, dt * 4);
      w.x += Math.cos(w.angle) * TUNE.wolfSpeed * 0.55 * dt;
      w.y += Math.sin(w.angle) * TUNE.wolfSpeed * 0.55 * dt;
      continue;
    }

    if (torchClose) {
      // Back off from the torch, but do not leave the hunt.
      w.state = 'approach';
      const away = angleTo(p.x, p.y, w.x, w.y);
      w.angle = turnToward(w.angle, away, dt * 5);
      w.x += Math.cos(w.angle) * TUNE.wolfSpeed * 0.8 * dt;
      w.y += Math.sin(w.angle) * TUNE.wolfSpeed * 0.8 * dt;
      continue;
    }

    if (w.state === 'lunge') {
      w.x += Math.cos(w.angle) * TUNE.wolfLungeSpeed * dt;
      w.y += Math.sin(w.angle) * TUNE.wolfLungeSpeed * dt;
      if (w.stateT > 0.55) {
        w.state = 'approach';
        w.stateT = 0;
        w.lungeCooldown = 1.8 + Math.random();
      }
    } else if (dPlayer < 240 && w.lungeCooldown <= 0 && w.stateT > 0.4) {
      w.state = 'lunge';
      w.stateT = 0;
      w.angle = angleTo(w.x, w.y, p.x, p.y);
    } else {
      w.state = 'approach';
      const a = angleTo(w.x, w.y, p.x, p.y);
      w.angle = turnToward(w.angle, a, dt * 3.2);
      const speed = dPlayer > 420 ? TUNE.wolfSpeed * 1.15 : TUNE.wolfSpeed * 0.8;
      w.x += Math.cos(w.angle) * speed * dt;
      w.y += Math.sin(w.angle) * speed * dt;
    }

    // A bite lands when a wolf is on top of the survivor.
    if (dPlayer < 30 && w.biteCooldown <= 0 && w.state !== 'flee') {
      w.biteCooldown = TUNE.wolfBiteCooldown;
      p.health = clamp(p.health - TUNE.wolfBite, 0, 100);
      p.hurtFlash = 0.5;
      S.toasts.push({ text: 'A wolf bites you!', x: p.x, y: p.y - 40, ttl: 1.4, max: 1.4 });
    }
  }

  // Drop the ones that ran off the map or were slain elsewhere.
  S.wolves = S.wolves.filter((w) => w.x > -80 && w.x < TUNE.worldW + 80 && w.y > -80 && w.y < TUNE.worldH + 80);
}

// Hurt the wolves a spear swing caught. Returns how many fell.
export function hurtWolves(S, hit) {
  let slain = 0;
  for (const w of hit) {
    w.hp -= 1;
    w.flash = 0.25;
    const away = angleTo(S.player.x, S.player.y, w.x, w.y);
    w.x += Math.cos(away) * 26;
    w.y += Math.sin(away) * 26;
    if (w.hp <= 0) {
      slain++;
      S.inv.fiber += TUNE.wolfFiberDrop;
      S.stats.wolvesSlain += 1;
      S.toasts.push({ text: `Wolf driven off · +${TUNE.wolfFiberDrop} Fiber`, x: w.x, y: w.y - 26, ttl: 1.8, max: 1.8 });
    }
  }
  S.wolves = S.wolves.filter((w) => w.hp > 0);
  return slain;
}

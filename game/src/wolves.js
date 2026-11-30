// Embervale — gloom wolves: they prowl the treeline by day and hunt at night,
// circle a campfire's light, and bolt at dawn.
import { WOLF, WORLD } from './config.js';
import { dist, angleTo, clamp } from './random.js';
import { isWater } from './world.js';
import { hurtPlayer } from './player.js';

export function spawnWolf(x, y) {
  return {
    x, y, hp: WOLF.hp, state: 'prowl', angle: Math.random() * Math.PI * 2,
    attackTimer: 0, flash: 0, kx: 0, ky: 0, stepPhase: Math.random() * 6,
    targetX: x, targetY: y, retarget: 0, howl: 0,
  };
}

/** How many wolves the night should hold: the dark gets bolder each day. */
export function wolvesForNight(day) {
  return Math.min(1 + Math.floor(day / 1), 5);
}

export function updateWolves(world, player, wolves, isNight, dt, audio) {
  const fires = world.structures.filter((s) => s.kind === 'campfire');
  for (const w of wolves) {
    w.flash = Math.max(0, w.flash - dt);
    w.attackTimer = Math.max(0, w.attackTimer - dt);
    w.x += w.kx * dt; w.y += w.ky * dt;
    w.kx *= 0.86; w.ky *= 0.86;
    const dPlayer = dist(w.x, w.y, player.x, player.y);
    const nearFire = fires.some((f) => dist(w.x, w.y, f.x, f.y) < 150);
    if (!isNight && !player.dead) {
      // Daytime: wolves slink back to the treeline.
      w.state = 'prowl';
      w.retarget -= dt;
      if (w.retarget <= 0) {
        w.retarget = 2 + Math.random() * 2;
        const a = angleTo(player.x, player.y, w.x, w.y);
        w.targetX = player.x + Math.cos(a) * 420;
        w.targetY = player.y + Math.sin(a) * 420;
      }
      moveToward(w, w.targetX, w.targetY, WOLF.speed * 0.45, dt);
    } else if (player.dead) {
      w.state = 'prowl';
      wander(w, dt);
    } else if (dPlayer < WOLF.senseRadius) {
      w.state = 'hunt';
      let tx = player.x;
      let ty = player.y;
      if (nearFire) {
        // Circle the firelight, looking for a gap.
        const a = angleTo(fires[0].x, fires[0].y, w.x, w.y) + dt * 0.9;
        tx = fires[0].x + Math.cos(a) * 165;
        ty = fires[0].y + Math.sin(a) * 165;
      }
      moveToward(w, tx, ty, WOLF.speed, dt);
      if (dPlayer < 34 && w.attackTimer <= 0 && !nearFire) {
        w.attackTimer = WOLF.attackCooldown;
        hurtPlayer(player, WOLF.damage);
        audio.bite();
        w.howl = 0.3;
      }
    } else {
      w.state = 'prowl';
      wander(w, dt);
    }
    w.x = clamp(w.x, 40, WORLD.size - 40);
    w.y = clamp(w.y, 40, WORLD.size - 40);
    if (isWater(world, w.x, w.y)) { w.x -= Math.cos(w.angle) * 20; w.y -= Math.sin(w.angle) * 20; }
    w.stepPhase += dt * 9;
  }
  // The dead leave a hide behind.
  for (let i = wolves.length - 1; i >= 0; i -= 1) {
    if (wolves[i].hp <= 0) {
      const w = wolves[i];
      world.drops.push({ x: w.x, y: w.y, id: 'hide', n: 1, life: 60 });
      player.wolvesBeaten += 1;
      wolves.splice(i, 1);
    }
  }
}

function moveToward(w, tx, ty, speed, dt) {
  const a = angleTo(w.x, w.y, tx, ty);
  w.angle = a;
  w.x += Math.cos(a) * speed * dt;
  w.y += Math.sin(a) * speed * dt;
}

function wander(w, dt) {
  w.retarget -= dt;
  if (w.retarget <= 0) {
    w.retarget = 1.5 + Math.random() * 2.5;
    w.targetX = w.x + (Math.random() - 0.5) * 300;
    w.targetY = w.y + (Math.random() - 0.5) * 300;
  }
  moveToward(w, w.targetX, w.targetY, WOLF.speed * 0.35, dt);
}

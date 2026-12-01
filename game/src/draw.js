// Everything the eye sees: the valley, its creatures, the weather, the
// night, and the HUD. All drawing lives here and nowhere else.
import { TUNE } from './tune.js';
import { clamp, lerp } from './rng.js';
import { darknessAt, fogAt, isNight } from './hero.js';
import { RECIPES, costText, craftBlockReason } from './recipes.js';

let lightCanvas = null;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, value) {
  ctx.fillStyle = 'rgba(8, 12, 8, 0.62)';
  roundRect(ctx, x - 6, y - 6, w + 84, h + 12, 8);
  ctx.fill();
  ctx.fillStyle = '#e8e4d2';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x, y + h / 2);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 66, y, w - 66, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, (w - 66) * clamp(frac, 0, 1));
  if (fw > 0) {
    roundRect(ctx, x + 66, y, fw, h, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#e8e4d2';
  ctx.textAlign = 'right';
  ctx.fillText(String(Math.round(value)), x + w + 10, y + h / 2);
}

// ---------------------------------------------------------------- ground

function drawGround(ctx, S, cam) {
  const g = ctx.createLinearGradient(0, 0, 0, TUNE.viewH);
  g.addColorStop(0, '#2c4423');
  g.addColorStop(1, '#243a1e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, TUNE.viewW, TUNE.viewH);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  for (const p of S.valley.patches) {
    ctx.fillStyle = 'rgba(96, 74, 44, 0.35)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y, p.rx, p.ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  for (const s of S.valley.speckles) {
    ctx.fillStyle = s.shade > 0.5 ? 'rgba(255,255,220,0.05)' : 'rgba(0,0,0,0.10)';
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- things

function drawTree(ctx, n, t) {
  const s = n.size;
  const sway = Math.sin(t * 1.1 + n.sway) * 2.5;
  ctx.fillStyle = '#4a3220';
  ctx.fillRect(n.x - 4 * s, n.y - 6 * s, 8 * s, 14 * s);
  ctx.fillStyle = '#1f4d24';
  for (let i = 0; i < 3; i++) {
    const w = (34 - i * 9) * s;
    const y0 = n.y - (8 + i * 16) * s;
    ctx.beginPath();
    ctx.moveTo(n.x + sway * (i + 1) * 0.4 - w / 2, y0);
    ctx.lineTo(n.x + sway * (i + 1) * 0.4, y0 - 26 * s);
    ctx.lineTo(n.x + sway * (i + 1) * 0.4 + w / 2, y0);
    ctx.closePath();
    ctx.fill();
  }
  if (n.stock <= 0) {
    ctx.fillStyle = '#5d4630';
    ctx.fillRect(n.x - 5 * s, n.y - 10 * s, 10 * s, 12 * s);
  }
}

function drawRock(ctx, n) {
  const s = n.size;
  ctx.fillStyle = '#8a8d90';
  ctx.beginPath();
  ctx.moveTo(n.x - 20 * s, n.y + 6 * s);
  ctx.lineTo(n.x - 12 * s, n.y - 14 * s);
  ctx.lineTo(n.x + 6 * s, n.y - 18 * s);
  ctx.lineTo(n.x + 20 * s, n.y - 2 * s);
  ctx.lineTo(n.x + 12 * s, n.y + 8 * s);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  ctx.beginPath();
  ctx.moveTo(n.x - 12 * s, n.y - 14 * s);
  ctx.lineTo(n.x + 6 * s, n.y - 18 * s);
  ctx.lineTo(n.x + 2 * s, n.y - 6 * s);
  ctx.closePath();
  ctx.fill();
}

function drawBush(ctx, n) {
  const s = n.size;
  ctx.fillStyle = '#2e6b2f';
  ctx.beginPath();
  ctx.arc(n.x - 10 * s, n.y, 13 * s, 0, Math.PI * 2);
  ctx.arc(n.x + 10 * s, n.y, 13 * s, 0, Math.PI * 2);
  ctx.arc(n.x, n.y - 10 * s, 14 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#d23c3c';
  const berries = Math.max(0, n.stock) * 2;
  for (let i = 0; i < berries; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(n.x + Math.cos(a) * 12 * s, n.y - 4 * s + Math.sin(a) * 8 * s, 3 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawFiber(ctx, n, t) {
  const s = n.size;
  ctx.strokeStyle = '#b9c25a';
  ctx.lineWidth = 2.5 * s;
  ctx.lineCap = 'round';
  const sway = Math.sin(t * 1.6 + n.sway) * 3;
  for (let i = -2; i <= 2; i++) {
    ctx.beginPath();
    ctx.moveTo(n.x + i * 5 * s, n.y + 4 * s);
    ctx.quadraticCurveTo(n.x + i * 6 * s + sway, n.y - 8 * s, n.x + i * 7 * s + sway * 1.6, n.y - 16 * s);
    ctx.stroke();
  }
}

function drawNode(ctx, n, t) {
  if (n.stock <= 0 && n.kind !== 'tree') return;
  if (n.kind === 'tree') drawTree(ctx, n, t);
  else if (n.kind === 'rock') drawRock(ctx, n);
  else if (n.kind === 'bush') drawBush(ctx, n);
  else drawFiber(ctx, n, t);
}

function drawCampfire(ctx, s, t) {
  ctx.fillStyle = '#777';
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(s.x + Math.cos(a) * 20, s.y + Math.sin(a) * 12, 5, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.strokeStyle = '#5d3a1e';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - 14, s.y + 4);
  ctx.lineTo(s.x + 14, s.y - 4);
  ctx.moveTo(s.x - 14, s.y - 4);
  ctx.lineTo(s.x + 14, s.y + 4);
  ctx.stroke();
  if (s.lit) {
    const flick = Math.sin(t * 11) * 3 + Math.sin(t * 23) * 2;
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath();
    ctx.moveTo(s.x - 11, s.y + 2);
    ctx.quadraticCurveTo(s.x - 6, s.y - 26 - flick, s.x, s.y - 34 - flick);
    ctx.quadraticCurveTo(s.x + 6, s.y - 26 - flick, s.x + 11, s.y + 2);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath();
    ctx.moveTo(s.x - 6, s.y + 2);
    ctx.quadraticCurveTo(s.x - 3, s.y - 14 - flick * 0.6, s.x, s.y - 20 - flick * 0.6);
    ctx.quadraticCurveTo(s.x + 3, s.y - 14 - flick * 0.6, s.x + 6, s.y + 2);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.fillStyle = '#3a3a3a';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 2, 6, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLeanTo(ctx, s) {
  ctx.strokeStyle = '#4a3220';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x - 26, s.y + 12);
  ctx.lineTo(s.x - 18, s.y - 26);
  ctx.moveTo(s.x + 26, s.y + 12);
  ctx.lineTo(s.x + 18, s.y - 26);
  ctx.stroke();
  ctx.fillStyle = '#8a6b45';
  ctx.beginPath();
  ctx.moveTo(s.x - 34, s.y - 22);
  ctx.lineTo(s.x + 34, s.y - 22);
  ctx.lineTo(s.x + 26, s.y + 12);
  ctx.lineTo(s.x - 26, s.y + 12);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#6e5233';
  ctx.fillRect(s.x - 20, s.y + 6, 40, 6);
}

function drawWolf(ctx, w, t, night) {
  const bob = Math.sin(t * 8 + w.runPhase) * 2;
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(w.x, w.y + 12, 20, 7, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.translate(w.x, w.y + bob * 0.4);
  ctx.rotate(w.angle);
  ctx.fillStyle = '#5d6066';
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(20, 0, 10, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(16, -8);
  ctx.lineTo(20, -16);
  ctx.lineTo(24, -7);
  ctx.closePath();
  ctx.moveTo(24, 2);
  ctx.lineTo(30, 8);
  ctx.lineTo(22, 9);
  ctx.closePath();
  ctx.fill();
  // Tail.
  ctx.strokeStyle = '#4a4d52';
  ctx.lineWidth = 5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-20, 0);
  ctx.quadraticCurveTo(-30, -4 + bob, -34, 4 + bob);
  ctx.stroke();
  ctx.restore();
  // Eyes: they catch the dark.
  const ex = w.x + Math.cos(w.angle) * 24;
  const ey = w.y + Math.sin(w.angle) * 24 + bob * 0.4;
  ctx.fillStyle = night ? '#ff5a4e' : '#e8e4d2';
  ctx.beginPath();
  ctx.arc(ex, ey - 3, 2.2, 0, Math.PI * 2);
  ctx.arc(ex, ey + 3, 2.2, 0, Math.PI * 2);
  ctx.fill();
  if (w.flash > 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(w.x, w.y, 24, 13, w.angle, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, p, t) {
  const bob = p.moving ? Math.sin(p.walkCycle) * 2 : 0;
  ctx.fillStyle = 'rgba(0,0,0,0.32)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 14, 16, 6, 0, 0, Math.PI * 2);
  ctx.fill();

  // Spear, held out to the facing side.
  if (p.spear) {
    const sx = p.x + Math.cos(p.facing) * 10;
    const sy = p.y + Math.sin(p.facing) * 10 + bob * 0.3;
    const spread = p.swing > 0 ? (0.28 - p.swing) / 0.28 : 0;
    const a = p.facing + (p.swing > 0 ? lerp(-0.9, 0.9, spread) : 0.12);
    ctx.strokeStyle = '#7a5230';
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(sx - Math.cos(a) * 12, sy - Math.sin(a) * 12);
    ctx.lineTo(sx + Math.cos(a) * 34, sy + Math.sin(a) * 34);
    ctx.stroke();
    ctx.fillStyle = '#c8ccd2';
    ctx.beginPath();
    ctx.moveTo(sx + Math.cos(a) * 42, sy + Math.sin(a) * 42);
    ctx.lineTo(sx + Math.cos(a) * 30 - Math.sin(a) * 4, sy + Math.sin(a) * 30 + Math.cos(a) * 4);
    ctx.lineTo(sx + Math.cos(a) * 30 + Math.sin(a) * 4, sy + Math.sin(a) * 30 - Math.cos(a) * 4);
    ctx.closePath();
    ctx.fill();
  }

  // Cloak and hood.
  ctx.fillStyle = '#7a4a2b';
  ctx.beginPath();
  ctx.moveTo(p.x - 13, p.y + 12);
  ctx.quadraticCurveTo(p.x - 15, p.y - 8, p.x, p.y - 12);
  ctx.quadraticCurveTo(p.x + 15, p.y - 8, p.x + 13, p.y + 12);
  ctx.quadraticCurveTo(p.x, p.y + 16, p.x - 13, p.y + 12);
  ctx.fill();
  ctx.fillStyle = '#5d3820';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 8, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e8c39a';
  ctx.beginPath();
  ctx.arc(p.x + Math.cos(p.facing) * 3, p.y - 8 + Math.sin(p.facing) * 3, 5, 0, Math.PI * 2);
  ctx.fill();

  // Torch flame in the other hand.
  if (p.torch) {
    const tx = p.x - Math.cos(p.facing) * 16;
    const ty = p.y - Math.sin(p.facing) * 16 + bob * 0.3;
    ctx.strokeStyle = '#5d3a1e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(tx, ty + 8);
    ctx.lineTo(tx, ty - 6);
    ctx.stroke();
    const flick = Math.sin(t * 13) * 2;
    ctx.fillStyle = '#ffb02e';
    ctx.beginPath();
    ctx.arc(tx, ty - 10 - flick * 0.4, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe08a';
    ctx.beginPath();
    ctx.arc(tx, ty - 10, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  if (p.hurtFlash > 0) {
    ctx.fillStyle = `rgba(255, 40, 30, ${p.hurtFlash * 0.5})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 22, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------- weather

function drawRain(ctx, S, t) {
  const drops = 110;
  ctx.strokeStyle = 'rgba(174, 194, 224, 0.4)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i < drops; i++) {
    const x = (i * 173.3 + t * 620) % (TUNE.viewW + 40) - 20;
    const y = (i * 97.7 + t * 900) % (TUNE.viewH + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 18);
  }
  ctx.stroke();
}

function drawFog(ctx, S, t, amount) {
  if (amount <= 0) return;
  for (let i = 0; i < 5; i++) {
    const fx = ((i * 397 + t * 14) % (TUNE.viewW + 500)) - 250;
    const fy = 90 + i * 130;
    const g = ctx.createRadialGradient(fx, fy, 20, fx, fy, 320);
    g.addColorStop(0, `rgba(214, 222, 226, ${0.16 * amount})`);
    g.addColorStop(1, 'rgba(214, 222, 226, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(fx - 320, fy - 320, 640, 640);
  }
}

// ---------------------------------------------------------------- night

function drawNight(ctx, S, cam) {
  const dark = darknessAt(S.clock);
  if (dark <= 0) return;
  if (!lightCanvas) {
    lightCanvas = document.createElement('canvas');
    lightCanvas.width = TUNE.viewW;
    lightCanvas.height = TUNE.viewH;
  }
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, TUNE.viewW, TUNE.viewH);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = `rgba(3, 5, 18, ${0.8 * dark})`;
  lc.fillRect(0, 0, TUNE.viewW, TUNE.viewH);
  lc.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, radius, strength) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    const g = lc.createRadialGradient(sx, sy, 8, sx, sy, radius);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(sx, sy, radius, 0, Math.PI * 2);
    lc.fill();
  };
  for (const s of S.structures) {
    if (s.kind === 'campfire' && s.lit) punch(s.x, s.y, 270, 0.96);
  }
  if (S.player.torch) punch(S.player.x, S.player.y, TUNE.torchLight + 40, 0.9);
  punch(S.player.x, S.player.y, 80, 0.55);
  ctx.drawImage(lightCanvas, 0, 0);

  // Warm tint around the fires, on top of the dark.
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const s of S.structures) {
    if (s.kind !== 'campfire' || !s.lit) continue;
    const sx = s.x - cam.x;
    const sy = s.y - cam.y;
    const flick = 0.14 + Math.sin(S.time * 9) * 0.02;
    const g = ctx.createRadialGradient(sx, sy, 10, sx, sy, 240);
    g.addColorStop(0, `rgba(255, 150, 50, ${flick})`);
    g.addColorStop(1, 'rgba(255, 150, 50, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(sx, sy, 240, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- HUD

function drawBars(ctx, S) {
  bar(ctx, 28, 26, 220, 14, S.player.health / 100, '#d84a3a', 'HEALTH', S.player.health);
  bar(ctx, 28, 52, 220, 14, S.player.hunger / 100, '#e8963c', 'HUNGER', S.player.hunger);
  bar(ctx, 28, 78, 220, 14, S.player.warmth / 100, '#4a90d8', 'WARMTH', S.player.warmth);
}

function phaseName(clock) {
  if (clock < 0.05) return 'Dawn';
  if (clock < 0.55) return 'Day';
  if (clock < 0.65) return 'Dusk';
  if (clock < 0.95) return 'Night';
  return 'Dawn';
}

function drawClock(ctx, S) {
  const cx = TUNE.viewW - 66;
  const cy = 52;
  ctx.fillStyle = 'rgba(8, 12, 8, 0.62)';
  roundRect(ctx, cx - 108, cy - 26, 150, 52, 10);
  ctx.fill();
  ctx.fillStyle = '#e8e4d2';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(`DAY ${S.day}`, cx - 96, cy - 10);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#c9c4ae';
  const extra = S.weather.rain > 0 ? ' · Rain' : '';
  ctx.fillText(`${phaseName(S.clock)}${extra}`, cx - 96, cy + 10);
  // Dial: a dot travels around the rim as the cycle turns.
  ctx.strokeStyle = 'rgba(232,228,210,0.7)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(cx + 22, cy, 15, 0, Math.PI * 2);
  ctx.stroke();
  const a = S.clock * Math.PI * 2 - Math.PI / 2;
  const night = isNight(S.clock);
  ctx.fillStyle = night ? '#c9d4e8' : '#ffd23e';
  ctx.beginPath();
  ctx.arc(cx + 22 + Math.cos(a) * 15, cy + Math.sin(a) * 15, 5, 0, Math.PI * 2);
  ctx.fill();
}

function drawInventory(ctx, S) {
  const items = [
    ['Wood', S.inv.wood, '#a9713d'],
    ['Stone', S.inv.stone, '#9aa0a6'],
    ['Berries', S.inv.berry, '#d23c3c'],
    ['Fiber', S.inv.fiber, '#b9c25a'],
  ];
  let x = 28;
  const y = TUNE.viewH - 44;
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  for (const [name, n, color] of items) {
    const label = `${name} ${n}`;
    const w = ctx.measureText(label).width + 34;
    ctx.fillStyle = 'rgba(8, 12, 8, 0.62)';
    roundRect(ctx, x, y, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x + 14, y + 14, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e8e4d2';
    ctx.textAlign = 'left';
    ctx.fillText(label, x + 24, y + 15);
    x += w + 10;
  }
}

function drawToasts(ctx, S) {
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  let i = 0;
  for (const t of S.toasts) {
    const age = t.max - t.ttl;
    const rise = age * 26;
    const alpha = clamp(t.ttl / 0.5, 0, 1);
    const sx = t.x - S.cam.x;
    const sy = t.y - S.cam.y - rise;
    ctx.fillStyle = `rgba(8, 12, 8, ${0.6 * alpha})`;
    const w = ctx.measureText(t.text).width + 20;
    roundRect(ctx, sx - w / 2, sy - 13, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = `rgba(255, 240, 200, ${alpha})`;
    ctx.fillText(t.text, sx, sy + 1);
    i++;
    if (i > 5) break;
  }
}

function drawHint(ctx, S, hint) {
  ctx.font = '14px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = ctx.measureText(hint).width + 28;
  const x = (TUNE.viewW - w) / 2;
  const y = TUNE.viewH - 40;
  ctx.fillStyle = 'rgba(8, 12, 8, 0.55)';
  roundRect(ctx, x, y, w, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#d8d2ba';
  ctx.fillText(hint, TUNE.viewW / 2, y + 14);
}

function drawCraftPanel(ctx, S) {
  const px = TUNE.viewW - 360;
  const py = 110;
  const pw = 332;
  const rows = RECIPES.length;
  const ph = 44 + rows * 62 + 24;
  ctx.fillStyle = 'rgba(10, 14, 10, 0.88)';
  roundRect(ctx, px, py, pw, ph, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232,228,210,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, px, py, pw, ph, 12);
  ctx.stroke();
  ctx.fillStyle = '#e8e4d2';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText('CRAFT  —  press 1–5 or click', px + 16, py + 24);
  RECIPES.forEach((r, i) => {
    const ry = py + 44 + i * 62;
    const blocked = craftBlockReason(S, r);
    const selected = S.craftSelected === i;
    if (selected) {
      ctx.fillStyle = 'rgba(255, 210, 62, 0.14)';
      roundRect(ctx, px + 8, ry, pw - 16, 56, 8);
      ctx.fill();
    }
    ctx.fillStyle = blocked ? '#8a8570' : '#e8e4d2';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`${i + 1}  ${r.name}`, px + 16, ry + 14);
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillStyle = blocked ? '#9a6a5a' : '#c9c4ae';
    const note = blocked ?? costText(r.cost);
    ctx.fillText(blocked ? `${costText(r.cost)}  ·  ${blocked}` : costText(r.cost), px + 16, ry + 34);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = '#a8a28a';
    ctx.fillText(r.blurb, px + 16, ry + 50);
    void note;
  });
  ctx.fillStyle = '#a8a28a';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('C closes · F feeds a campfire · Q eats a berry', px + 16, py + ph - 14);
}

// ---------------------------------------------------------------- screens

function drawTitle(ctx, S) {
  ctx.fillStyle = 'rgba(6, 10, 6, 0.72)';
  ctx.fillRect(0, 0, TUNE.viewW, TUNE.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2e9c9';
  ctx.font = 'bold 72px Georgia, serif';
  ctx.fillText('EMBERVALE', TUNE.viewW / 2, 250);
  ctx.fillStyle = '#d8c98f';
  ctx.font = '20px Georgia, serif';
  ctx.fillText('A tiny survival game — gather, build, and outlast the night.', TUNE.viewW / 2, 300);
  ctx.fillStyle = '#e8e4d2';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('WASD move  ·  E gather  ·  C craft  ·  Q eat a berry  ·  Space strike with a spear', TUNE.viewW / 2, 380);
  ctx.fillText('Wolves hunt after dark. A campfire keeps them at the edge of its light.', TUNE.viewW / 2, 410);
  const pulse = 0.65 + Math.sin(S.time * 3) * 0.35;
  ctx.fillStyle = `rgba(255, 210, 62, ${pulse})`;
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('Click to begin', TUNE.viewW / 2, 480);
}

function drawGameOver(ctx, S) {
  ctx.fillStyle = 'rgba(10, 4, 4, 0.78)';
  ctx.fillRect(0, 0, TUNE.viewW, TUNE.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f2d7c9';
  ctx.font = 'bold 54px Georgia, serif';
  ctx.fillText('The valley keeps you.', TUNE.viewW / 2, 280);
  ctx.fillStyle = '#e8e4d2';
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText(`You survived ${S.day - 1} ${S.day - 1 === 1 ? 'night' : 'nights'} · gathered ${S.stats.gathered} · built ${S.stats.crafted} · drove off ${S.stats.wolvesSlain} wolves`, TUNE.viewW / 2, 340);
  const pulse = 0.65 + Math.sin(S.time * 3) * 0.35;
  ctx.fillStyle = `rgba(255, 210, 62, ${pulse})`;
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('Press R to try again', TUNE.viewW / 2, 400);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(6, 10, 6, 0.6)';
  ctx.fillRect(0, 0, TUNE.viewW, TUNE.viewH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8e4d2';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText('Paused — P to resume', TUNE.viewW / 2, TUNE.viewH / 2);
}

// ---------------------------------------------------------------- frame

export function drawFrame(ctx, S, hint) {
  const cam = S.cam;
  const t = S.time;
  ctx.clearRect(0, 0, TUNE.viewW, TUNE.viewH);

  if (S.mode === 'title') {
    // The valley idles behind the title so the first frame already shows it.
    drawGround(ctx, S, cam);
    ctx.save();
    ctx.translate(-cam.x, -cam.y);
    for (const n of S.valley.nodes) drawNode(ctx, n, t);
    ctx.restore();
    drawTitle(ctx, S);
    return;
  }

  drawGround(ctx, S, cam);

  ctx.save();
  ctx.translate(-cam.x, -cam.y);
  // One merged pass, low things first, so a pine can hide the survivor.
  const actors = [];
  for (const n of S.valley.nodes) actors.push({ y: n.y, draw: () => drawNode(ctx, n, t) });
  for (const s of S.structures) {
    actors.push({
      y: s.y,
      draw: () => (s.kind === 'campfire' ? drawCampfire(ctx, s, t) : drawLeanTo(ctx, s)),
    });
  }
  for (const w of S.wolves) actors.push({ y: w.y, draw: () => drawWolf(ctx, w, t, isNight(S.clock)) });
  actors.push({ y: S.player.y, draw: () => drawPlayer(ctx, S.player, t) });
  actors.sort((a, b) => a.y - b.y);
  for (const a of actors) a.draw();

  // Gather progress ring over the node being worked.
  const p = S.player;
  if (p.gatherTarget && p.gatherProgress > 0) {
    const g = p.gatherTarget;
    ctx.strokeStyle = 'rgba(255, 240, 200, 0.85)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(g.x, g.y - 34, 13, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();

  if (S.weather.rain > 0) drawRain(ctx, S, t);
  drawFog(ctx, S, t, fogAt(S.clock));
  drawNight(ctx, S, cam);

  drawBars(ctx, S);
  drawClock(ctx, S);
  drawInventory(ctx, S);
  drawToasts(ctx, S);
  if (S.mode === 'play') drawHint(ctx, S, hint);
  if (S.craftOpen) drawCraftPanel(ctx, S);
  if (S.mode === 'over') drawGameOver(ctx, S);
  if (S.paused) drawPaused(ctx);
}

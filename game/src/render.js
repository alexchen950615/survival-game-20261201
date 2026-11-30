// Embervale — rendering: the whole picture is drawn on one canvas, world, light,
// weather and HUD in the same hand-drawn style, so a screenshot is the game.
import { VIEW, WORLD, PLAYER, RECIPES, ITEM_DEFS, DAY_NAMES } from './config.js';
import { clamp, dist } from './random.js';
import { TILE_GRASS, TILE_FOREST, TILE_POND, TILE_MEADOW, tileAt, shadeAt } from './world.js';

const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW.width;
lightCanvas.height = VIEW.height;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, label, text) {
  ctx.fillStyle = 'rgba(12,14,18,0.72)';
  roundRect(ctx, x, y, w, h, 6);
  ctx.fill();
  ctx.fillStyle = fill;
  const fw = Math.max(0, (w - 4) * clamp(frac, 0, 1));
  if (fw > 0) { roundRect(ctx, x + 2, y + 2, fw, h - 4, 4); ctx.fill(); }
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, x, y, w, h, 6);
  ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + 6, y + h / 2 + 0.5);
  if (text) {
    ctx.textAlign = 'right';
    ctx.fillText(text, x + w - 6, y + h / 2 + 0.5);
  }
}

export function cameraFor(state) {
  const p = state.player;
  return {
    x: clamp(p.x - VIEW.width / 2, 0, WORLD.size - VIEW.width),
    y: clamp(p.y - VIEW.height / 2, 0, WORLD.size - VIEW.height),
  };
}

/** 0 = dawn, 0.25 = noon, 0.5 = dusk, 0.65..0.95 = night. */
export function daylight(t) {
  if (t < 0.5) return 1 - Math.max(0, (t - 0.38) / 0.12) * 0.55;
  if (t < 0.65) return 0.45 - ((t - 0.5) / 0.15) * 0.45;
  if (t < 0.95) return 0;
  return ((t - 0.95) / 0.05) * 0.6;
}

export function isNight(t) {
  return t >= 0.62 && t < 0.96;
}

function drawWorld(ctx, state, cam, vt) {
  const { world } = state;
  const x0 = Math.max(0, Math.floor(cam.x / WORLD.tile));
  const y0 = Math.max(0, Math.floor(cam.y / WORLD.tile));
  const x1 = Math.min(WORLD.tiles - 1, Math.ceil((cam.x + VIEW.width) / WORLD.tile));
  const y1 = Math.min(WORLD.tiles - 1, Math.ceil((cam.y + VIEW.height) / WORLD.tile));
  for (let ty = y0; ty <= y1; ty += 1) {
    for (let tx = x0; tx <= x1; tx += 1) {
      const t = world.tiles[ty * WORLD.tiles + tx];
      const s = world.shade[ty * WORLD.tiles + tx];
      const px = tx * WORLD.tile - cam.x;
      const py = ty * WORLD.tile - cam.y;
      if (t === TILE_POND) {
        ctx.fillStyle = s > 0.5 ? '#2f6f8f' : '#2a6584';
        ctx.fillRect(px, py, WORLD.tile, WORLD.tile);
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        const wob = Math.sin(vt * 1.3 + tx * 1.7 + ty) * 3;
        ctx.beginPath();
        ctx.moveTo(px + 8, py + 16 + wob);
        ctx.lineTo(px + 34, py + 16 + wob);
        ctx.moveTo(px + 14, py + 32 - wob);
        ctx.lineTo(px + 40, py + 32 - wob);
        ctx.stroke();
      } else if (t === TILE_FOREST) {
        ctx.fillStyle = s > 0.5 ? '#3d6b35' : '#38632f';
        ctx.fillRect(px, py, WORLD.tile, WORLD.tile);
      } else if (t === TILE_MEADOW) {
        ctx.fillStyle = s > 0.5 ? '#7d9b4a' : '#759146';
        ctx.fillRect(px, py, WORLD.tile, WORLD.tile);
      } else {
        ctx.fillStyle = s > 0.5 ? '#5d8a44' : '#557f3e';
        ctx.fillRect(px, py, WORLD.tile, WORLD.tile);
      }
      // Specks of grass.
      if (t !== TILE_POND && s > 0.72) {
        ctx.strokeStyle = 'rgba(0,0,0,0.18)';
        ctx.lineWidth = 1.5;
        const gx = px + 10 + s * 26;
        const gy = py + 12 + (1 - s) * 22;
        ctx.beginPath();
        ctx.moveTo(gx, gy); ctx.lineTo(gx - 3, gy - 6);
        ctx.moveTo(gx + 3, gy); ctx.lineTo(gx + 6, gy - 6);
        ctx.stroke();
      }
    }
  }
  // Flowers and grass tufts.
  for (const f of world.flowers) {
    const sx = f.x - cam.x; const sy = f.y - cam.y;
    if (sx < -20 || sy < -20 || sx > VIEW.width + 20 || sy > VIEW.height + 20) continue;
    ctx.fillStyle = f.hue < 0.33 ? '#e8e6f0' : f.hue < 0.66 ? '#f2c14e' : '#e87ea1';
    ctx.beginPath(); ctx.arc(sx, sy, 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const t of world.tufts) {
    const sx = t.x - cam.x; const sy = t.y - cam.y;
    if (sx < -20 || sy < -20 || sx > VIEW.width + 20 || sy > VIEW.height + 20) continue;
    ctx.strokeStyle = '#c9b458';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(sx - 5, sy); ctx.lineTo(sx - 7, sy - 10);
    ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - 12);
    ctx.moveTo(sx + 5, sy); ctx.lineTo(sx + 7, sy - 10);
    ctx.stroke();
  }
  // Berry bushes.
  for (const b of world.bushes) {
    const sx = b.x - cam.x; const sy = b.y - cam.y;
    if (sx < -40 || sy < -40 || sx > VIEW.width + 40 || sy > VIEW.height + 40) continue;
    ctx.fillStyle = '#2f5d2a';
    ctx.beginPath(); ctx.arc(sx - 8, sy - 4, 13, 0, Math.PI * 2); ctx.arc(sx + 9, sy - 2, 12, 0, Math.PI * 2); ctx.arc(sx, sy - 12, 12, 0, Math.PI * 2); ctx.fill();
    if (b.berries > 0) {
      ctx.fillStyle = '#d84a6a';
      for (let i = 0; i < b.berries; i += 1) {
        ctx.beginPath(); ctx.arc(sx - 10 + i * 10, sy - 8 + (i % 2) * 6, 3.4, 0, Math.PI * 2); ctx.fill();
      }
    }
  }
  // Rocks.
  for (const r of world.rocks) {
    const sx = r.x - cam.x; const sy = r.y - cam.y;
    if (sx < -40 || sy < -40 || sx > VIEW.width + 40 || sy > VIEW.height + 40) continue;
    ctx.fillStyle = '#8b939c';
    ctx.beginPath();
    ctx.moveTo(sx - r.size, sy + r.size * 0.5);
    ctx.lineTo(sx - r.size * 0.6, sy - r.size * 0.7);
    ctx.lineTo(sx + r.size * 0.5, sy - r.size * 0.8);
    ctx.lineTo(sx + r.size, sy + r.size * 0.4);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.beginPath(); ctx.moveTo(sx - r.size * 0.6, sy - r.size * 0.7); ctx.lineTo(sx + r.size * 0.5, sy - r.size * 0.8); ctx.lineTo(sx + r.size * 0.2, sy - r.size * 0.2); ctx.closePath(); ctx.fill();
  }
  // Trees (trunk + swaying canopy).
  for (const t of world.trees) {
    const sx = t.x - cam.x; const sy = t.y - cam.y;
    if (sx < -60 || sy < -60 || sx > VIEW.width + 60 || sy > VIEW.height + 60) continue;
    const sway = Math.sin(vt * 0.9 + t.sway) * 2.5;
    ctx.fillStyle = '#6b4423';
    ctx.fillRect(sx - 4, sy - 6, 8, 16);
    if (t.kind === 'pine') {
      ctx.fillStyle = '#2c5a2e';
      ctx.beginPath();
      ctx.moveTo(sx + sway - 22, sy - 4); ctx.lineTo(sx + sway, sy - 52); ctx.lineTo(sx + sway + 22, sy - 4); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#356b36';
      ctx.beginPath();
      ctx.moveTo(sx + sway - 16, sy - 18); ctx.lineTo(sx + sway, sy - 56); ctx.lineTo(sx + sway + 16, sy - 18); ctx.closePath(); ctx.fill();
    } else {
      ctx.fillStyle = '#2e6b2f';
      ctx.beginPath(); ctx.arc(sx + sway - 12, sy - 22, 15, 0, Math.PI * 2); ctx.arc(sx + sway + 12, sy - 22, 15, 0, Math.PI * 2); ctx.arc(sx + sway, sy - 34, 17, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#3f8a3a';
      ctx.beginPath(); ctx.arc(sx + sway - 6, sy - 28, 11, 0, Math.PI * 2); ctx.arc(sx + sway + 8, sy - 30, 10, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Structures: campfires and shelters.
  for (const s of world.structures) {
    const sx = s.x - cam.x; const sy = s.y - cam.y;
    if (sx < -120 || sy < -120 || sx > VIEW.width + 120 || sy > VIEW.height + 120) continue;
    if (s.kind === 'campfire') {
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx - 14, sy + 8); ctx.lineTo(sx + 14, sy - 8);
      ctx.moveTo(sx + 14, sy + 8); ctx.lineTo(sx - 14, sy - 8);
      ctx.stroke();
      ctx.fillStyle = '#5a5a5a';
      ctx.beginPath(); ctx.arc(sx - 12, sy + 10, 5, 0, Math.PI * 2); ctx.arc(sx + 12, sy + 10, 5, 0, Math.PI * 2); ctx.arc(sx, sy + 12, 5, 0, Math.PI * 2); ctx.fill();
      const fl = 1 + Math.sin(vt * 11 + s.x) * 0.16 + Math.sin(vt * 23) * 0.08;
      ctx.fillStyle = '#ff9d2e';
      ctx.beginPath();
      ctx.moveTo(sx - 11, sy + 6);
      ctx.quadraticCurveTo(sx - 13, sy - 16 * fl, sx, sy - 26 * fl);
      ctx.quadraticCurveTo(sx + 13, sy - 16 * fl, sx + 11, sy + 6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#ffd23e';
      ctx.beginPath();
      ctx.moveTo(sx - 6, sy + 5);
      ctx.quadraticCurveTo(sx - 7, sy - 10 * fl, sx, sy - 16 * fl);
      ctx.quadraticCurveTo(sx + 7, sy - 10 * fl, sx + 6, sy + 5);
      ctx.closePath(); ctx.fill();
    } else {
      // Lean-to shelter: two posts, a slanted thatch roof, a bedroll.
      ctx.strokeStyle = '#6b4423';
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(sx - 34, sy + 16); ctx.lineTo(sx - 34, sy - 22);
      ctx.moveTo(sx + 34, sy + 16); ctx.lineTo(sx + 34, sy - 10);
      ctx.stroke();
      ctx.fillStyle = '#c9a35c';
      ctx.beginPath();
      ctx.moveTo(sx - 42, sy - 20); ctx.lineTo(sx + 42, sy - 6); ctx.lineTo(sx + 42, sy + 2); ctx.lineTo(sx - 42, sy - 12); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#a37f3e';
      ctx.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        ctx.beginPath(); ctx.moveTo(sx - 40 + i * 18, sy - 18 + i * 2.4); ctx.lineTo(sx - 40 + i * 18, sy - 10 + i * 2.4); ctx.stroke();
      }
      ctx.fillStyle = '#7d6b52';
      roundRect(ctx, sx - 22, sy + 8, 44, 10, 5); ctx.fill();
      ctx.fillStyle = '#4a6b8a';
      roundRect(ctx, sx - 20, sy + 8, 16, 9, 4); ctx.fill();
    }
  }
  // Dropped hides.
  for (const d of world.drops) {
    const sx = d.x - cam.x; const sy = d.y - cam.y;
    const bob = Math.sin(vt * 3 + d.x) * 2;
    ctx.fillStyle = '#8a7a5e';
    ctx.beginPath(); ctx.ellipse(sx, sy + bob, 13, 8, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#d8c49a';
    ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'bottom';
    ctx.fillText('Hide', sx, sy - 12 + bob);
  }
  // Particles and floating texts.
  for (const p of world.particles) {
    ctx.globalAlpha = clamp(p.life / p.max, 0, 1);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(p.x - cam.x, p.y - cam.y, p.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const f of world.floats) {
    ctx.globalAlpha = clamp(f.life / f.max, 0, 1);
    ctx.fillStyle = f.color;
    ctx.strokeStyle = 'rgba(0,0,0,0.6)';
    ctx.lineWidth = 3;
    ctx.strokeText(f.text, f.x - cam.x, f.y - cam.y);
    ctx.fillText(f.text, f.x - cam.x, f.y - cam.y);
  }
  ctx.globalAlpha = 1;
}

function drawWolf(ctx, w, cam, vt) {
  const sx = w.x - cam.x; const sy = w.y - cam.y;
  const bob = Math.sin(w.stepPhase) * 2;
  ctx.save();
  ctx.translate(sx, sy + bob);
  ctx.rotate(w.angle);
  if (w.flash > 0) ctx.globalAlpha = 0.7;
  // Body, head, ears, tail.
  ctx.fillStyle = '#3a3f4a';
  ctx.beginPath(); ctx.ellipse(0, 0, 20, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(20, 0, 9, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.moveTo(16, -8); ctx.lineTo(19, -15); ctx.lineTo(23, -7); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(16, 8); ctx.lineTo(19, 15); ctx.lineTo(23, 7); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#2c3038';
  ctx.beginPath(); ctx.moveTo(-18, 0); ctx.lineTo(-30, -6 - Math.sin(vt * 6) * 2); ctx.lineTo(-28, 4); ctx.closePath(); ctx.fill();
  // Legs.
  ctx.strokeStyle = '#2c3038';
  ctx.lineWidth = 4;
  const lp = Math.sin(w.stepPhase) * 4;
  ctx.beginPath();
  ctx.moveTo(-10, 6); ctx.lineTo(-10 + lp, 14);
  ctx.moveTo(10, 6); ctx.lineTo(10 - lp, 14);
  ctx.moveTo(-10, -6); ctx.lineTo(-10 - lp, -14);
  ctx.moveTo(10, -6); ctx.lineTo(10 + lp, -14);
  ctx.stroke();
  // Snout and glowing eyes.
  ctx.fillStyle = '#23262d';
  ctx.beginPath(); ctx.moveTo(26, -4); ctx.lineTo(32, 0); ctx.lineTo(26, 4); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#ff5a3c';
  ctx.beginPath(); ctx.arc(21, -4, 2.2, 0, Math.PI * 2); ctx.arc(21, 4, 2.2, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (w.state === 'hunt') {
    ctx.fillStyle = '#ff5a3c';
    ctx.font = 'bold 11px system-ui, sans-serif'; ctx.textAlign = 'center';
    ctx.fillText('!', sx, sy - 26 + bob);
  }
}

function drawPlayer(ctx, state, cam, vt) {
  const p = state.player;
  const sx = p.x - cam.x; const sy = p.y - cam.y;
  const walk = p.moving ? Math.sin(vt * 12) * 3 : 0;
  ctx.save();
  ctx.translate(sx, sy);
  if (p.hurtFlash > 0) ctx.globalAlpha = 0.55 + 0.45 * Math.sin(vt * 30);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath(); ctx.ellipse(0, 14, 14, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Cloak (teal) and hood.
  ctx.fillStyle = '#2f7d6b';
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.quadraticCurveTo(13, -8, 12, 12);
  ctx.lineTo(-12, 12);
  ctx.quadraticCurveTo(-13, -8, 0, -16);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#256b5c';
  ctx.beginPath(); ctx.arc(0, -13, 9, 0, Math.PI * 2); ctx.fill();
  // Face.
  ctx.fillStyle = '#e8b98a';
  ctx.beginPath(); ctx.arc(Math.cos(p.facing) * 3, -12 + Math.sin(p.facing) * 3, 6, 0, Math.PI * 2); ctx.fill();
  // Belt and satchel.
  ctx.fillStyle = '#6b4423';
  ctx.fillRect(-10, 2, 20, 3);
  ctx.fillStyle = '#a4713e';
  ctx.fillRect(6, 4, 8, 7);
  // Spear in hand, or torch.
  const armA = p.facing;
  const hx = Math.cos(armA) * 14;
  const hy = Math.sin(armA) * 12;
  if (p.hasSpear) {
    const thrust = p.swingKind === 'spear' && p.swing > 0 ? (0.22 - p.swing) * 90 : 0;
    ctx.strokeStyle = '#8a6a42';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(hx - Math.cos(armA) * 16 + Math.cos(armA) * thrust, hy - Math.sin(armA) * 16 + Math.sin(armA) * thrust);
    ctx.lineTo(hx + Math.cos(armA) * 26 + Math.cos(armA) * thrust, hy + Math.sin(armA) * 26 + Math.sin(armA) * thrust);
    ctx.stroke();
    ctx.fillStyle = '#cfd6dd';
    ctx.beginPath();
    ctx.moveTo(hx + Math.cos(armA) * 34 + Math.cos(armA) * thrust, hy + Math.sin(armA) * 34 + Math.sin(armA) * thrust);
    ctx.lineTo(hx + Math.cos(armA) * 24 + Math.cos(armA) * thrust - Math.sin(armA) * 4, hy + Math.sin(armA) * 24 + Math.sin(armA) * thrust + Math.cos(armA) * 4);
    ctx.lineTo(hx + Math.cos(armA) * 24 + Math.cos(armA) * thrust + Math.sin(armA) * 4, hy + Math.sin(armA) * 24 + Math.sin(armA) * thrust - Math.cos(armA) * 4);
    ctx.closePath(); ctx.fill();
  } else if (p.torchLit) {
    ctx.strokeStyle = '#6b4423';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + Math.cos(armA) * 12, hy + Math.sin(armA) * 12 - 6); ctx.stroke();
    ctx.fillStyle = '#ff9d2e';
    ctx.beginPath(); ctx.arc(hx + Math.cos(armA) * 13, hy + Math.sin(armA) * 13 - 8, 4 + Math.sin(vt * 13) * 1, 0, Math.PI * 2); ctx.fill();
  }
  // Gather swing arc.
  if (p.swing > 0 && p.swingKind !== 'spear') {
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 30, p.facing - 0.9, p.facing + 0.9);
    ctx.stroke();
  }
  // Eating puff.
  if (p.eatTimer > 0) {
    ctx.fillStyle = '#d84a6a';
    ctx.beginPath(); ctx.arc(10, -20, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
  // Aim indicator when the mouse is down on a node.
  const mx = state.input.mouseX + cam.x;
  const my = state.input.mouseY + cam.y;
  if (dist(mx, my, p.x, p.y) < 220) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(state.input.mouseX, state.input.mouseY, 10, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(state.input.mouseX - 14, state.input.mouseY); ctx.lineTo(state.input.mouseX - 6, state.input.mouseY);
    ctx.moveTo(state.input.mouseX + 6, state.input.mouseY); ctx.lineTo(state.input.mouseX + 14, state.input.mouseY);
    ctx.moveTo(state.input.mouseX, state.input.mouseY - 14); ctx.lineTo(state.input.mouseX, state.input.mouseY - 6);
    ctx.moveTo(state.input.mouseX, state.input.mouseY + 6); ctx.lineTo(state.input.mouseX, state.input.mouseY + 14);
    ctx.stroke();
  }
}

function drawLighting(ctx, state, cam, vt) {
  const night = 1 - daylight(state.timeOfDay);
  if (night <= 0.02 && !state.raining) return;
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'source-over';
  const alpha = state.raining ? Math.max(night, 0.25) : night * 0.82;
  lc.fillStyle = `rgba(8,12,34,${alpha.toFixed(3)})`;
  lc.fillRect(0, 0, VIEW.width, VIEW.height);
  lc.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, strength) => {
    const g = lc.createRadialGradient(x, y, 8, x, y, r);
    g.addColorStop(0, `rgba(0,0,0,${strength})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath(); lc.arc(x, y, r, 0, Math.PI * 2); lc.fill();
  };
  const p = state.player;
  hole(p.x - cam.x, p.y - cam.y, p.torchLit ? 150 : 85, 0.85);
  for (const s of state.world.structures) {
    if (s.kind !== 'campfire') continue;
    const flick = 1 + Math.sin(vt * 9 + s.x) * 0.07;
    hole(s.x - cam.x, s.y - cam.y, 230 * flick, 0.95);
  }
  ctx.drawImage(lightCanvas, 0, 0);
  // Stars at night.
  if (night > 0.5) {
    ctx.fillStyle = `rgba(255,255,255,${((night - 0.5) * 1.4).toFixed(2)})`;
    for (let i = 0; i < 60; i += 1) {
      const sx = (i * 173.3) % VIEW.width;
      const sy = (i * 97.7) % 260;
      ctx.fillRect(sx, sy, 2, 2);
    }
  }
}

function drawWeather(ctx, state, vt) {
  if (!state.raining) return;
  ctx.strokeStyle = 'rgba(180,200,230,0.5)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (const d of state.rainDrops) {
    const x = (d.x + vt * 40) % (VIEW.width + 40) - 20;
    const y = (d.y + vt * 520) % (VIEW.height + 40) - 20;
    ctx.moveTo(x, y);
    ctx.lineTo(x - 5, y + 16);
  }
  ctx.stroke();
  // Dawn fog after the rain.
  if (state.timeOfDay > 0.94) {
    ctx.fillStyle = 'rgba(220,225,235,0.10)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
}

function drawHud(ctx, state) {
  const p = state.player;
  ctx.save();
  // Top-left vitals panel.
  ctx.fillStyle = 'rgba(10,12,16,0.62)';
  roundRect(ctx, 12, 12, 252, 108, 10);
  ctx.fill();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillText('EMBERVALE', 24, 34);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(state.objective, 24, 52);
  bar(ctx, 24, 60, 228, 16, p.health / PLAYER.maxHealth, '#e5484d', 'Health', `${Math.ceil(p.health)}`);
  bar(ctx, 24, 80, 228, 16, p.hunger / PLAYER.maxHunger, '#e8912e', 'Hunger', `${Math.ceil(p.hunger)}`);
  bar(ctx, 24, 100, 228, 16, p.warmth / PLAYER.maxWarmth, '#4aa3e8', 'Warmth', `${Math.ceil(p.warmth)}`);
  // Top-right day clock.
  ctx.fillStyle = 'rgba(10,12,16,0.62)';
  roundRect(ctx, VIEW.width - 216, 12, 204, 62, 10);
  ctx.fill();
  const dayLabel = DAY_NAMES[Math.min(state.day - 1, DAY_NAMES.length - 1)] || `Day ${state.day}`;
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(dayLabel, VIEW.width - 24, 34);
  const night = isNight(state.timeOfDay);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.8)';
  ctx.fillText(night ? 'Night — wolves hunt' : state.timeOfDay < 0.5 ? 'Day — gather & build' : 'Dusk — get to your fire', VIEW.width - 24, 52);
  // Clock dial.
  const cx = VIEW.width - 196; const cy = 40; const r = 13;
  ctx.strokeStyle = 'rgba(255,255,255,0.6)';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  const a = state.timeOfDay * Math.PI * 2 - Math.PI / 2;
  ctx.fillStyle = night ? '#f2e9c9' : '#ffd23e';
  ctx.beginPath(); ctx.arc(cx + Math.cos(a) * r, cy + Math.sin(a) * r, 4.5, 0, Math.PI * 2); ctx.fill();
  // Bottom inventory hotbar.
  const ids = ['wood', 'stone', 'berry', 'fiber', 'hide'];
  const slotW = 64; const slotH = 58;
  const totalW = ids.length * slotW + (ids.length - 1) * 8;
  const bx = (VIEW.width - totalW) / 2;
  const by = VIEW.height - slotH - 12;
  ctx.textAlign = 'center';
  for (let i = 0; i < ids.length; i += 1) {
    const id = ids[i];
    const x = bx + i * (slotW + 8);
    ctx.fillStyle = 'rgba(10,12,16,0.66)';
    roundRect(ctx, x, by, slotW, slotH, 8);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, x, by, slotW, slotH, 8);
    ctx.stroke();
    ctx.fillStyle = ITEM_DEFS[id].color;
    ctx.beginPath(); ctx.arc(x + slotW / 2, by + 15, 8, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 14px system-ui, sans-serif';
    ctx.fillText(String(p.inventory[id] || 0), x + slotW / 2, by + 38);
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.7)';
    ctx.fillText(ITEM_DEFS[id].name, x + slotW / 2, by + 52);
  }
  // Hotbar hints.
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.textAlign = 'center';
  ctx.fillText('WASD move · Click gather / fight · E eat berries · C craft · F torch · P pause', VIEW.width / 2, VIEW.height - 78);
  // Toast messages.
  ctx.font = 'bold 14px system-ui, sans-serif';
  let ty = 140;
  for (const toast of state.toasts) {
    ctx.globalAlpha = clamp(toast.life / 1.2, 0, 1);
    ctx.fillStyle = 'rgba(10,12,16,0.7)';
    const w = ctx.measureText(toast.text).width + 24;
    roundRect(ctx, (VIEW.width - w) / 2, ty, w, 28, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(toast.text, VIEW.width / 2, ty + 19);
    ty += 34;
  }
  ctx.globalAlpha = 1;
  // Placing ghost.
  if (state.placing) {
    const mx = state.input.mouseX; const my = state.input.mouseY;
    ctx.strokeStyle = '#ffd23e';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath(); ctx.arc(mx, my, 26, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#ffd23e';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(`Click to place ${state.placing.name} — right-click to cancel`, VIEW.width / 2, 160);
  }
  ctx.restore();
}

function drawCraftPanel(ctx, state) {
  const p = state.player;
  ctx.fillStyle = 'rgba(6,8,12,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const w = 560; const h = 360;
  const x = (VIEW.width - w) / 2; const y = (VIEW.height - h) / 2;
  ctx.fillStyle = '#1b212b';
  roundRect(ctx, x, y, w, h, 14); ctx.fill();
  ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2;
  roundRect(ctx, x, y, w, h, 14); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('Craft & Build', x + 24, y + 38);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.fillText('Press 1–5 or click a recipe. Placed items go where you click.', x + 24, y + 60);
  let ry = y + 84;
  for (const recipe of RECIPES) {
    const blocked = state.recipeBlocked(recipe);
    const costText = Object.entries(recipe.cost).map(([id, n]) => `${n} ${ITEM_DEFS[id].name}`).join(' + ');
    ctx.fillStyle = blocked ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.12)';
    roundRect(ctx, x + 20, ry, w - 40, 40, 8); ctx.fill();
    ctx.fillStyle = blocked ? 'rgba(255,255,255,0.45)' : '#fff';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(`[${recipe.key}] ${recipe.name}`, x + 34, ry + 17);
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = blocked ? '#ff9d9d' : 'rgba(255,255,255,0.75)';
    ctx.fillText(blocked || recipe.desc, x + 34, ry + 33);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#ffd27a';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText(costText, x + w - 34, ry + 24);
    ctx.textAlign = 'left';
    ry += 48;
  }
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('C or Esc to close', x + 24, y + h - 14);
}

function drawTitle(ctx, state) {
  ctx.fillStyle = '#0d1a12';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  // Painted backdrop: a vale at dusk.
  const g = ctx.createLinearGradient(0, 0, 0, VIEW.height);
  g.addColorStop(0, '#1d2f4e');
  g.addColorStop(0.55, '#3d5a3a');
  g.addColorStop(1, '#101a10');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(VIEW.width - 260, 150, 46, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,210,62,0.25)';
  ctx.beginPath(); ctx.arc(VIEW.width - 260, 150, 70, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#223d24';
  for (let i = 0; i < 14; i += 1) {
    const tx = 60 + i * 90;
    const th = 120 + ((i * 37) % 90);
    ctx.beginPath(); ctx.moveTo(tx - 34, VIEW.height - 120); ctx.lineTo(tx, VIEW.height - 120 - th); ctx.lineTo(tx + 34, VIEW.height - 120); ctx.closePath(); ctx.fill();
  }
  ctx.fillStyle = '#2e6b2f';
  ctx.fillRect(0, VIEW.height - 120, VIEW.width, 120);
  ctx.fillStyle = '#ff9d2e';
  ctx.beginPath(); ctx.arc(VIEW.width / 2 - 180, VIEW.height - 120, 26, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(VIEW.width / 2 - 180, VIEW.height - 120, 14, 0, Math.PI * 2); ctx.fill();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px Georgia, serif';
  ctx.fillText('EMBERVALE', VIEW.width / 2, 190);
  ctx.font = 'italic 22px Georgia, serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText('Survive the long night.', VIEW.width / 2, 232);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.fillText('Gather wood, stone and berries by day. Build a campfire before dark.', VIEW.width / 2, 300);
  ctx.fillText('When the gloom wolves come, your fire — or your spear — is your answer.', VIEW.width / 2, 326);
  ctx.fillStyle = '#ffd23e';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Click or press Enter to begin', VIEW.width / 2, 400);
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.font = '14px system-ui, sans-serif';
  ctx.fillText('WASD move · Click gather & fight · E eat · C craft · F torch · P pause', VIEW.width / 2, 450);
  ctx.fillText('An original game — no borrowed art, names or music.', VIEW.width / 2, 486);
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(8,6,10,0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 52px Georgia, serif';
  ctx.fillText('The vale claims another.', VIEW.width / 2, 280);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#ffd27a';
  ctx.fillText(`You survived ${state.player.daysSurvived} day${state.player.daysSurvived === 1 ? '' : 's'} and beat ${state.player.wolvesBeaten} gloom ${state.player.wolvesBeaten === 1 ? 'wolf' : 'wolves'}.`, VIEW.width / 2, 330);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Press R to try again', VIEW.width / 2, 380);
}

export function render(ctx, state) {
  const vt = state.visualTime;
  if (state.screen === 'title') { drawTitle(ctx, state); return; }
  const cam = cameraFor(state);
  drawWorld(ctx, state, cam, vt);
  for (const w of state.wolves) drawWolf(ctx, w, cam, vt);
  drawPlayer(ctx, state, cam, vt);
  drawLighting(ctx, state, cam, vt);
  drawWeather(ctx, state, vt);
  if (state.player.hurtFlash > 0) {
    ctx.fillStyle = `rgba(229,72,77,${(state.player.hurtFlash * 0.5).toFixed(2)})`;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  }
  drawHud(ctx, state);
  if (state.craftOpen) drawCraftPanel(ctx, state);
  if (state.player.dead) drawGameOver(ctx, state);
  if (state.paused && !state.player.dead) {
    ctx.fillStyle = 'rgba(6,8,12,0.6)';
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText('Paused', VIEW.width / 2, VIEW.height / 2);
    ctx.font = '16px system-ui, sans-serif';
    ctx.fillText('Press P to carry on', VIEW.width / 2, VIEW.height / 2 + 36);
  }
}

export { TILE_GRASS, TILE_FOREST, TILE_POND, TILE_MEADOW, tileAt, shadeAt };

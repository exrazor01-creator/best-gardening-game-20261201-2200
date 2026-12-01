// Sunpetal Acres — all drawing: garden, beds, crops at every stage, the
// gardener with her watering can, HUD (seed + harvest inventory, season
// calendar), and the title / pause / end screens. Canvas 2D, procedural only.
import { CROPS, CROP_ORDER, FONT, GOAL_COINS, GRID, LAST_DAY, PALETTE, SEASONS, VIEW } from './config.js';
import { clamp, lerp } from './random.js';
import { cropStage, isRipe, plotAt, plotRect, seasonName } from './world.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, align, weight) {
  ctx.font = `${weight || '700'} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

export function render(ctx, g, mouse) {
  const t = performance.now() / 1000;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawGround(ctx, g, t);
  drawBeds(ctx, g, t);
  drawPlayer(ctx, g, t);
  drawParticles(ctx, g);
  drawFloaters(ctx, g);
  drawHover(ctx, g, mouse);
  drawTopBar(ctx, g, t);
  drawBottomBar(ctx, g, t);
  drawMessage(ctx, g);
  if (g.phase === 'title') drawTitle(ctx, g);
  if (g.phase === 'paused') drawPaused(ctx, g);
  if (g.phase === 'over') drawEnd(ctx, g, false);
  if (g.phase === 'won') drawEnd(ctx, g, true);
}

function drawGround(ctx, g, t) {
  const season = SEASONS.find((s) => s.name === seasonName(g.day)) || SEASONS[0];
  const grad = ctx.createLinearGradient(0, 84, 0, 600);
  grad.addColorStop(0, PALETTE.grassLight);
  grad.addColorStop(0.5, PALETTE.grass);
  grad.addColorStop(1, PALETTE.grassDark);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 84, VIEW.width, 516);
  // Mottled lawn patches.
  ctx.fillStyle = 'rgba(0,0,0,0.05)';
  for (let i = 0; i < 34; i += 1) {
    const x = (i * 397) % 1280, y = 100 + ((i * 631) % 480);
    ctx.beginPath(); ctx.ellipse(x, y, 110, 46, (i % 5) * 0.4, 0, Math.PI * 2); ctx.fill();
  }
  // Fence along the top of the garden.
  ctx.fillStyle = PALETTE.fence;
  ctx.fillRect(0, 92, VIEW.width, 8);
  for (let x = 14; x < VIEW.width; x += 64) {
    ctx.fillRect(x, 84, 10, 26);
    ctx.beginPath(); ctx.moveTo(x - 2, 84); ctx.lineTo(x + 5, 74); ctx.lineTo(x + 12, 84); ctx.closePath(); ctx.fill();
  }
  // Stone path where the gardener walks.
  ctx.fillStyle = PALETTE.path;
  rr(ctx, 60, 548, 1160, 44, 20); ctx.fill();
  ctx.fillStyle = 'rgba(0,0,0,0.12)';
  for (let x = 90; x < 1200; x += 58) { ctx.beginPath(); ctx.ellipse(x, 570, 16, 7, 0, 0, Math.PI * 2); ctx.fill(); }
  // Pond, top-right corner, with a lily.
  ctx.fillStyle = '#5db8e8';
  ctx.beginPath(); ctx.ellipse(1206, 128, 34, 20, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath(); ctx.ellipse(1198, 122, 18, 8, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#3e8e41';
  ctx.beginPath(); ctx.ellipse(1218, 134, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#ff9fb0';
  ctx.beginPath(); ctx.arc(1218, 130, 3, 0, Math.PI * 2); ctx.fill();
  // Seeded flowers and pebbles.
  for (const d of g.decor) {
    if (d.kind === 'flower') {
      ctx.fillStyle = ['#ffd76e', '#ff9fb0', '#ffffff', '#c9a7ff'][Math.floor(d.hue * 4)];
      ctx.beginPath(); ctx.arc(d.x, d.y, d.s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#2f6b2a';
      ctx.fillRect(d.x - 1, d.y, 2, 6);
    } else {
      ctx.fillStyle = 'rgba(120,120,120,0.45)';
      ctx.beginPath(); ctx.arc(d.x, d.y, d.s, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Butterflies drift over the beds.
  for (const b of g.butterflies) {
    const flap = Math.sin(t * 14 + b.t) * 0.5;
    ctx.fillStyle = b.hue;
    ctx.beginPath(); ctx.ellipse(b.x - 5, b.y, 5, 3.5 + flap, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(b.x + 5, b.y, 5, 3.5 - flap, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#3a2a1a';
    ctx.fillRect(b.x - 1, b.y - 3, 2, 6);
  }
}

function drawBeds(ctx, g, t) {
  for (let i = 0; i < g.plots.length; i += 1) {
    const plot = g.plots[i];
    const r = plotRect(i);
    // Soil: darker when wet, pale when dry.
    const wet = plot.moisture / 100;
    ctx.fillStyle = wet > 0.5 ? PALETTE.soilWet : (wet > 0.25 ? PALETTE.soil : PALETTE.soilDry);
    rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.25)';
    ctx.lineWidth = 2; ctx.stroke();
    // Furrows.
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 3;
    for (let f = 1; f <= 3; f += 1) {
      const y = r.y + (r.h / 4) * f;
      ctx.beginPath(); ctx.moveTo(r.x + 12, y); ctx.lineTo(r.x + r.w - 12, y); ctx.stroke();
    }
    // Dry-bed warning droplet.
    if (!plot.crop && plot.moisture < 25) {
      ctx.fillStyle = '#7fd4ff';
      ctx.beginPath(); ctx.arc(r.x + r.w - 22, r.y + 20, 7, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.moveTo(r.x + r.w - 22, r.y + 8); ctx.lineTo(r.x + r.w - 15, r.y + 20); ctx.lineTo(r.x + r.w - 29, r.y + 20); ctx.closePath(); ctx.fill();
      text(ctx, 'dry', r.x + r.w - 22, r.y + 38, 11, '#bfe9ff', 'center');
    }
    if (plot.crop) drawCrop(ctx, plot, r, t);
    if (plot.weed) {
      ctx.strokeStyle = PALETTE.weed; ctx.lineWidth = 3;
      for (let k = 0; k < 5; k += 1) {
        const wx = r.x + 26 + k * 14, wy = r.y + r.h - 18;
        ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 4, wy - 18, wx + 8, wy - 24); ctx.stroke();
      }
      text(ctx, 'weed — click to pull', r.cx, r.y + 18, 12, '#d6f5c0', 'center');
    }
    if (plot.slug) {
      ctx.fillStyle = PALETTE.slug;
      ctx.beginPath(); ctx.ellipse(r.x + r.w - 30, r.y + r.h - 20, 14, 8, 0, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(r.x + r.w - 40, r.y + r.h - 26, 6, 0, Math.PI * 2); ctx.fill();
      text(ctx, 'slug!', r.x + r.w - 30, r.y + r.h - 40, 12, '#e8dcff', 'center');
    }
    if (isRipe(plot)) {
      const pulse = 0.5 + Math.sin(t * 4) * 0.2;
      ctx.strokeStyle = `rgba(255,210,62,${pulse})`;
      ctx.lineWidth = 4;
      rr(ctx, r.x - 3, r.y - 3, r.w + 6, r.h + 6, 16); ctx.stroke();
      text(ctx, 'RIPE — click to harvest', r.cx, r.y + 16, 13, '#ffd23e', 'center');
    }
  }
}

function drawCrop(ctx, plot, r, t) {
  const type = plot.crop.type;
  const c = CROPS[type];
  const stage = cropStage(plot);
  const cx = r.cx, base = r.y + r.h - 16;
  const sway = Math.sin(t * 1.6 + r.x * 0.01) * 2;
  ctx.save();
  ctx.translate(cx + sway, base);
  if (stage === 0) {
    // Seeds just sown: three little mounds.
    ctx.fillStyle = '#3a2a18';
    for (const dx of [-26, 0, 26]) { ctx.beginPath(); ctx.arc(dx, -4, 6, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = c.color;
    for (const dx of [-26, 0, 26]) { ctx.beginPath(); ctx.arc(dx, -8, 2.5, 0, Math.PI * 2); ctx.fill(); }
  } else if (stage === 1) {
    // Sprout: two fresh leaves.
    ctx.strokeStyle = c.stem; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -16); ctx.stroke();
    ctx.fillStyle = '#69c24f';
    ctx.beginPath(); ctx.ellipse(-9, -14, 10, 5, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(9, -14, 10, 5, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (stage === 2) {
    // Growing: stem, leaves, a bud.
    ctx.strokeStyle = c.stem; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(4, -20, 0, -34); ctx.stroke();
    ctx.fillStyle = '#57a848';
    ctx.beginPath(); ctx.ellipse(-13, -18, 13, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(13, -24, 13, 6, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.petal;
    ctx.beginPath(); ctx.arc(0, -38, 5, 0, Math.PI * 2); ctx.fill();
  } else if (stage === 3) {
    drawMaturePlant(ctx, type, c, 0.75);
  } else {
    drawMaturePlant(ctx, type, c, 1);
    // Ripe sparkles.
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    for (const [dx, dy] of [[-30, -46], [28, -52], [0, -64]]) {
      const s = 2 + Math.sin(t * 5 + dx) * 1;
      ctx.beginPath(); ctx.arc(dx, dy, Math.max(0.5, s), 0, Math.PI * 2); ctx.fill();
    }
  }
  ctx.restore();
}

function drawMaturePlant(ctx, type, c, scale) {
  ctx.scale(scale, scale);
  if (type === 'sunpetal') {
    ctx.strokeStyle = c.stem; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(6, -26, 0, -48); ctx.stroke();
    ctx.fillStyle = '#57a848';
    ctx.beginPath(); ctx.ellipse(-14, -24, 14, 6, -0.5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(14, -30, 14, 6, 0.5, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.color;
    for (let k = 0; k < 8; k += 1) {
      const a = (k / 8) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 13, -52 + Math.sin(a) * 13, 8, 5, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#e8862e';
    ctx.beginPath(); ctx.arc(0, -52, 8, 0, Math.PI * 2); ctx.fill();
  } else if (type === 'moonberry') {
    ctx.fillStyle = '#4a7a3f';
    ctx.beginPath(); ctx.arc(-14, -16, 16, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(12, -20, 18, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -34, 16, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.color;
    for (const [dx, dy] of [[-16, -12], [8, -14], [18, -28], [-4, -38], [2, -22]]) {
      ctx.beginPath(); ctx.arc(dx, dy, 5.5, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#d9ccff';
      ctx.beginPath(); ctx.arc(dx - 1.5, dy - 1.5, 1.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = c.color;
    }
  } else if (type === 'pumpkin') {
    ctx.strokeStyle = c.stem; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(-18, -8, -26, -22); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(18, -6, 26, -18); ctx.stroke();
    ctx.fillStyle = '#57a848';
    ctx.beginPath(); ctx.ellipse(-24, -14, 12, 5, -0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(24, -12, 12, 5, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.ellipse(0, -26, 26, 21, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    ctx.beginPath(); ctx.ellipse(-10, -26, 4, 19, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(10, -26, 4, 19, -0.15, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a7a2e';
    ctx.fillRect(-3, -50, 6, 8);
  } else {
    // Frost lettuce: layered leaves.
    ctx.fillStyle = '#4e9e4a';
    ctx.beginPath(); ctx.ellipse(0, -14, 26, 13, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#6fc268';
    ctx.beginPath(); ctx.ellipse(0, -20, 20, 11, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.ellipse(0, -26, 13, 9, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath(); ctx.ellipse(-4, -28, 5, 3, 0, 0, Math.PI * 2); ctx.fill();
  }
}

function drawPlayer(ctx, g, t) {
  const p = g.player;
  const bob = Math.abs(Math.sin(p.walk)) * 3;
  const x = p.x, y = p.y - bob;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + 16, 22, 7, 0, 0, Math.PI * 2); ctx.fill();
  // Legs.
  ctx.strokeStyle = '#5a4632'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  const step = Math.sin(p.walk) * 6;
  ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x - 6 + step, y + 16); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(x, y + 2); ctx.lineTo(x + 6 - step, y + 16); ctx.stroke();
  // Body: green tunic + apron.
  ctx.fillStyle = '#7a9e4f';
  rr(ctx, x - 13, y - 18, 26, 24, 8); ctx.fill();
  ctx.fillStyle = '#f4e3b2';
  rr(ctx, x - 9, y - 10, 18, 16, 5); ctx.fill();
  // Head + straw hat.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath(); ctx.arc(x, y - 26, 10, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#e8c96a';
  ctx.beginPath(); ctx.ellipse(x, y - 32, 17, 5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(x, y - 33, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#b98a2e';
  ctx.fillRect(x - 8, y - 35, 16, 3);
  // Arm + watering can in hand — always carried, tilted while watering.
  const dir = p.face;
  const canX = x + dir * 18, canY = y - 8;
  const tilt = p.watering > 0 ? -0.7 : -0.15;
  ctx.save();
  ctx.translate(canX, canY);
  ctx.rotate(tilt);
  ctx.fillStyle = '#4a90c2';
  rr(ctx, -12, -8, 22, 16, 4); ctx.fill();
  ctx.fillStyle = '#35719e';
  ctx.beginPath(); ctx.moveTo(10, -4); ctx.lineTo(24, -10); ctx.lineTo(24, -2); ctx.lineTo(10, 2); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath(); ctx.arc(24, -8, 3, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#35719e'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(-13, 0, 7, Math.PI * 0.5, Math.PI * 1.5); ctx.stroke();
  ctx.restore();
  // Water droplets while watering.
  if (p.watering > 0) {
    ctx.fillStyle = '#7fd4ff';
    for (let k = 0; k < 5; k += 1) {
      const dy = ((t * 260 + k * 22) % 60);
      ctx.beginPath(); ctx.arc(canX + dir * (26 + k * 3), canY + 6 + dy, 2.5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Seed packet in the other hand when a seed tool is picked.
  if (p.tool === 'seed') {
    const c = CROPS[p.sel];
    ctx.fillStyle = '#fff8e7';
    rr(ctx, x - dir * 20 - 7, y - 14, 14, 18, 3); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(x - dir * 20, y - 6, 4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawParticles(ctx, g) {
  for (const pt of g.particles) {
    ctx.globalAlpha = Math.max(0, 1 - pt.t / pt.life);
    ctx.fillStyle = pt.color;
    ctx.beginPath(); ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(ctx, g) {
  for (const f of g.floaters) {
    ctx.globalAlpha = Math.max(0, 1 - f.t / f.life);
    text(ctx, f.text, f.x, f.y, 15, f.color, 'center');
    ctx.globalAlpha = 1;
  }
}

function drawHover(ctx, g, mouse) {
  if (!mouse || g.phase !== 'play') return;
  const i = plotAt(mouse.x, mouse.y);
  if (i < 0) return;
  const r = plotRect(i);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2;
  rr(ctx, r.x - 2, r.y - 2, r.w + 4, r.h + 4, 15); ctx.stroke();
  // Cursor tool icon.
  const p = g.player;
  if (p.tool === 'can') {
    ctx.fillStyle = '#4a90c2';
    rr(ctx, mouse.x + 10, mouse.y - 26, 20, 14, 3); ctx.fill();
    ctx.fillStyle = '#7fd4ff';
    ctx.beginPath(); ctx.arc(mouse.x + 32, mouse.y - 22, 3, 0, Math.PI * 2); ctx.fill();
  } else {
    const c = CROPS[p.sel];
    ctx.fillStyle = '#fff8e7';
    rr(ctx, mouse.x + 10, mouse.y - 28, 16, 20, 3); ctx.fill();
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(mouse.x + 18, mouse.y - 18, 4.5, 0, Math.PI * 2); ctx.fill();
  }
}

// --- top bar: title, coins, season calendar, day + goal ---
function drawTopBar(ctx, g, t) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 0, VIEW.width, 84);
  ctx.fillStyle = '#3a5a2e';
  ctx.fillRect(0, 84, VIEW.width, 4);
  text(ctx, '☀ Sunpetal Acres', 18, 26, 26, PALETTE.text);
  text(ctx, `🪙 ${g.coins} coins`, 18, 58, 18, PALETTE.gold);
  text(ctx, `Best ${g.best}`, 150, 58, 14, PALETTE.muted);

  // Season calendar: 28 day cells in four season groups.
  const calX = 330, calY = 14, cell = 17, gap = 3;
  text(ctx, 'SEASON CALENDAR', calX + 2, 12, 10, PALETTE.muted);
  SEASONS.forEach((s, si) => {
    const gx = calX + si * (7 * (cell + gap) + 16);
    text(ctx, s.name.toUpperCase(), gx + 3, 76, 10, '#e8d9a0', 'left');
    for (let d = 0; d < 7; d += 1) {
      const day = s.days[0] + d;
      const x = gx + d * (cell + gap);
      const isToday = day === g.day;
      const isPast = day < g.day;
      ctx.fillStyle = isToday ? '#ffd23e' : (isPast ? '#4a6b3a' : s.leaf);
      rr(ctx, x, calY + 6, cell, cell, 4); ctx.fill();
      if (isToday) {
        ctx.strokeStyle = '#fff8e7'; ctx.lineWidth = 2;
        rr(ctx, x - 1, calY + 5, cell + 2, cell + 2, 5); ctx.stroke();
      }
      ctx.fillStyle = isPast ? '#9db88a' : '#1d2f16';
      ctx.font = `700 10px ${FONT}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(String(day), x + cell / 2, calY + 15);
    }
  });
  // Today label under the calendar (only while a season day is running).
  if (g.day <= LAST_DAY) {
    const todayX = calX + (Math.floor((g.day - 1) / 7)) * (7 * (cell + gap) + 16) + ((g.day - 1) % 7) * (cell + gap);
    text(ctx, '▼ today', todayX + 8, 50, 10, '#ffd23e', 'center');
  }

  // Right: day, sun dial, goal.
  const rx = 1150;
  text(ctx, `Day ${Math.min(g.day, LAST_DAY)} / ${LAST_DAY}`, rx, 26, 20, PALETTE.text, 'right');
  const frac = g.phase === 'play' ? g.dayT / g.dayLen : 0;
  ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.arc(rx - 8, 56, 12, Math.PI, 0); ctx.stroke();
  ctx.strokeStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(rx - 8, 56, 12, Math.PI, Math.PI + Math.PI * clamp(frac, 0, 1)); ctx.stroke();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.arc(rx - 8 + Math.cos(Math.PI + Math.PI * clamp(frac, 0, 1)) * 12, 56 + Math.sin(Math.PI + Math.PI * clamp(frac, 0, 1)) * 12, 4, 0, Math.PI * 2); ctx.fill();
  text(ctx, `Goal ${GOAL_COINS} 🪙`, rx - 32, 58, 13, g.coins >= GOAL_COINS ? '#8dff7a' : PALETTE.muted, 'right');
  const goalW = 130;
  ctx.fillStyle = 'rgba(255,255,255,0.2)';
  rr(ctx, 1010, 66, goalW, 8, 4); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  rr(ctx, 1010, 66, goalW * clamp(g.coins / GOAL_COINS, 0, 1), 8, 4); ctx.fill();
}

// --- bottom bar: seed inventory, watering can, harvest basket, End Day ---
function drawBottomBar(ctx, g, t) {
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(0, 604, VIEW.width, 116);
  ctx.fillStyle = '#3a5a2e';
  ctx.fillRect(0, 604, VIEW.width, 4);
  const p = g.player;
  const SHORT = { sunpetal: 'Sunpetal', moonberry: 'Moonberry', pumpkin: 'Pumpkin', lettuce: 'Lettuce' };
  let x = 18;
  text(ctx, 'SEEDS — click a slot, then a bed  (1–4)', x, 622, 11, PALETTE.muted);
  CROP_ORDER.forEach((type, idx) => {
    const c = CROPS[type];
    const sel = p.tool === 'seed' && p.sel === type;
    const sx = x, sy = 632;
    ctx.fillStyle = sel ? '#3d6b2f' : 'rgba(255,255,255,0.10)';
    rr(ctx, sx, sy, 108, 72, 10); ctx.fill();
    if (sel) { ctx.strokeStyle = '#ffd23e'; ctx.lineWidth = 2.5; rr(ctx, sx, sy, 108, 72, 10); ctx.stroke(); }
    // Mini crop icon.
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(sx + 20, sy + 22, 11, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = c.petal;
    ctx.beginPath(); ctx.arc(sx + 20, sy + 22, 5, 0, Math.PI * 2); ctx.fill();
    text(ctx, SHORT[type], sx + 36, sy + 16, 12, PALETTE.text);
    text(ctx, `×${g.seeds[type]}  •  ${c.cost}🪙`, sx + 36, sy + 36, 12, PALETTE.muted);
    const inS = c.seasons.includes(seasonName(g.day));
    text(ctx, inS ? '★ in season!' : c.seasons.join('/'), sx + 36, sy + 56, 11, inS ? '#8dff7a' : PALETTE.muted);
    text(ctx, String(idx + 1), sx + 8, sy + 12, 11, PALETTE.muted);
    x += 118;
  });
  // Watering can slot.
  const cx = x + 6, cy = 632;
  ctx.fillStyle = p.tool === 'can' ? '#2f5f7a' : 'rgba(255,255,255,0.10)';
  rr(ctx, cx, cy, 108, 72, 10); ctx.fill();
  if (p.tool === 'can') { ctx.strokeStyle = '#7fd4ff'; ctx.lineWidth = 2.5; rr(ctx, cx, cy, 108, 72, 10); ctx.stroke(); }
  ctx.fillStyle = '#4a90c2';
  rr(ctx, cx + 10, cy + 10, 30, 22, 4); ctx.fill();
  ctx.fillStyle = '#7fd4ff';
  ctx.beginPath(); ctx.arc(cx + 44, cy + 16, 4, 0, Math.PI * 2); ctx.fill();
  text(ctx, 'Watering can', cx + 8, cy + 46, 12, PALETTE.text);
  text(ctx, 'click a bed', cx + 8, cy + 62, 11, PALETTE.muted);
  text(ctx, '5 / W', cx + 100, cy + 12, 11, PALETTE.muted, 'right');
  // Harvest basket.
  const hx = cx + 126;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  rr(ctx, hx, cy, 300, 72, 10); ctx.fill();
  text(ctx, '🧺 HARVEST BASKET', hx + 12, cy + 14, 11, PALETTE.muted);
  let bx = hx + 12;
  CROP_ORDER.forEach((type) => {
    const c = CROPS[type];
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(bx + 8, cy + 38, 8, 0, Math.PI * 2); ctx.fill();
    text(ctx, `×${g.harvest[type]}`, bx + 20, cy + 38, 13, PALETTE.text);
    bx += 62;
  });
  text(ctx, `Harvested ${g.harvested}  •  Earned ${g.earned}🪙`, hx + 12, cy + 60, 12, PALETTE.muted);
  // End Day button.
  const ex = hx + 316, ey = cy + 6;
  ctx.fillStyle = '#e8a33d';
  rr(ctx, ex, ey, 130, 60, 10); ctx.fill();
  ctx.fillStyle = '#3a2a10';
  text(ctx, '🌙 End Day', ex + 65, ey + 22, 16, '#3a2a10', 'center');
  text(ctx, '(N)', ex + 65, ey + 44, 12, '#3a2a10', 'center');
  text(ctx, 'WASD move • Space water • H harvest • P pause • M mute', 18, 716, 11, PALETTE.muted, 'left', '400');
}

function drawMessage(ctx, g) {
  if (!g.msg || g.msgT <= 0) return;
  ctx.globalAlpha = Math.min(1, g.msgT);
  ctx.font = `700 14px ${FONT}`;
  const w = ctx.measureText(g.msg).width + 36;
  ctx.fillStyle = 'rgba(24,38,20,0.9)';
  rr(ctx, 640 - w / 2, 596 - 34, w, 30, 15); ctx.fill();
  text(ctx, g.msg, 640, 596 - 18, 14, '#ffe9a3', 'center');
  ctx.globalAlpha = 1;
}

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(20,32,16,0.92)';
  rr(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.panelEdge; ctx.lineWidth = 2;
  rr(ctx, x, y, w, h, 18); ctx.stroke();
}

function drawTitle(ctx, g) {
  ctx.fillStyle = 'rgba(10,20,8,0.45)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 130, 600, 440);
  text(ctx, '☀ Sunpetal Acres', 640, 178, 44, '#ffd23e', 'center');
  text(ctx, 'A cozy garden sim — plant, water, harvest, repeat.', 640, 222, 17, PALETTE.text, 'center');
  text(ctx, 'Four crops, four seasons. In-season crops grow twice as', 640, 262, 15, PALETTE.muted, 'center', '400');
  text(ctx, 'fast and sell for 1.5×. Weeds block beds, slugs stall crops,', 640, 284, 15, PALETTE.muted, 'center', '400');
  text(ctx, 'and a thirsty bed will not grow. Bank 120 coins by the', 640, 306, 15, PALETTE.muted, 'center', '400');
  text(ctx, 'Harvest Festival at the end of Day 28 to win.', 640, 328, 15, PALETTE.muted, 'center', '400');
  text(ctx, '1–4 seeds  •  5/W watering can  •  click a bed to act', 640, 372, 15, '#ffe9a3', 'center');
  text(ctx, 'N end day  •  H harvest ripe  •  P pause  •  M mute', 640, 396, 15, '#ffe9a3', 'center');
  if (g.best > 0) text(ctx, `Best harvest: ${g.best} coins`, 640, 430, 15, PALETTE.gold, 'center');
  const pulse = 0.7 + Math.sin(performance.now() / 300) * 0.3;
  ctx.globalAlpha = pulse;
  text(ctx, 'Click or press Enter to start', 640, 500, 22, '#fff8e7', 'center');
  ctx.globalAlpha = 1;
  text(ctx, 'Original game · art & sounds made in code · no network', 640, 540, 12, PALETTE.muted, 'center', '400');
}

function drawPaused(ctx, g) {
  ctx.fillStyle = 'rgba(10,20,8,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 490, 280, 300, 140);
  text(ctx, 'Paused', 640, 322, 32, PALETTE.text, 'center');
  text(ctx, 'P / Esc to resume', 640, 366, 15, PALETTE.muted, 'center', '400');
}

function drawEnd(ctx, g, won) {
  ctx.fillStyle = won ? 'rgba(30,50,10,0.5)' : 'rgba(20,10,10,0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  panel(ctx, 340, 150, 600, 400);
  text(ctx, won ? '🎉 Harvest Festival!' : '🌧 Season Over', 640, 200, 40, won ? '#ffd23e' : PALETTE.text, 'center');
  text(ctx, g.overReason, 640, 248, 17, PALETTE.text, 'center', '400');
  text(ctx, `Coins banked: ${g.coins}  •  Harvested: ${g.harvested} crops`, 640, 292, 16, PALETTE.muted, 'center', '400');
  // Harvest breakdown, one row per crop.
  let y = 330;
  CROP_ORDER.forEach((type) => {
    const c = CROPS[type];
    ctx.fillStyle = c.color;
    ctx.beginPath(); ctx.arc(470, y, 9, 0, Math.PI * 2); ctx.fill();
    text(ctx, `${c.name}: ${g.harvest[type]} harvested`, 490, y, 15, PALETTE.text, 'left', '400');
    y += 28;
  });
  text(ctx, `Planted ${g.planted}  •  Watered ${g.watered} times  •  Best ${g.best}`, 640, 470, 14, PALETTE.muted, 'center', '400');
  text(ctx, 'Press R or click to play again', 640, 512, 18, '#ffe9a3', 'center');
}

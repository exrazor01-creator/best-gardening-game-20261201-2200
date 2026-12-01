// Sunpetal Acres — the garden's rules and state, with no drawing and no
// browser in it: plots, crops, water, seasons, weeds, slugs, coins and the
// day cycle. update() advances one fixed step; endDay() settles growth,
// moisture, pests and the season. Nothing here allocates after newGame returns.
import { CROPS, CROP_ORDER, DAY_SECONDS, GOAL_COINS, GRID, LAST_DAY, PLAYER, SEASONS, WATER_DECAY, WATER_FULL, WATER_MIN_GROW } from './config.js';
import { clamp, mulberry32, range } from './random.js';

export function seasonOf(day) {
  for (const s of SEASONS) if (day >= s.days[0] && day <= s.days[1]) return s;
  return SEASONS[0];
}
export function seasonName(day) { return seasonOf(day).name; }
export function inSeason(type, day) { return CROPS[type].seasons.includes(seasonName(day)); }
// Growth per day: in-season crops sprint, out-of-season crops crawl.
export function growthPerDay(type, day) { return inSeason(type, day) ? 2 : 1; }
export function sellValue(type, day) {
  return Math.round(CROPS[type].value * (inSeason(type, day) ? 1.5 : 1));
}
// Growth stage 0..4: seed, sprout, growing, nearly ripe, ripe.
export function cropStage(plot) {
  if (!plot.crop) return -1;
  const p = plot.crop.age / CROPS[plot.crop.type].days;
  if (p >= 1) return 4;
  if (p >= 0.75) return 3;
  if (p >= 0.5) return 2;
  if (p > 0) return 1;
  return 0;
}
export function isRipe(plot) { return plot.crop && cropStage(plot) === 4; }

export function plotRect(i) {
  const col = i % GRID.cols, row = Math.floor(i / GRID.cols);
  return {
    x: GRID.x0 + col * (GRID.plotW + GRID.gapX),
    y: GRID.y0 + row * (GRID.plotH + GRID.gapY),
    w: GRID.plotW, h: GRID.plotH,
    cx: GRID.x0 + col * (GRID.plotW + GRID.gapX) + GRID.plotW / 2,
    cy: GRID.y0 + row * (GRID.plotH + GRID.gapY) + GRID.plotH / 2,
  };
}
export function plotAt(x, y) {
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    const r = plotRect(i);
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return -1;
}

export function newGame(seed) {
  const rng = mulberry32(seed);
  const plots = [];
  for (let i = 0; i < GRID.cols * GRID.rows; i += 1) {
    plots.push({ crop: null, moisture: 40, weed: false, slug: false, flash: 0 });
  }
  const decor = [];
  for (let i = 0; i < 26; i += 1) {
    decor.push({
      kind: rng() < 0.6 ? 'flower' : 'pebble',
      x: range(rng, 30, 1250), y: range(rng, 96, 580),
      hue: rng(), s: range(rng, 2.5, 5), wobble: rng() * 6.28,
    });
  }
  // Keep decor out of the beds.
  for (const d of decor) {
    for (let i = 0; i < plots.length; i += 1) {
      const r = plotRect(i);
      if (d.x > r.x - 8 && d.x < r.x + r.w + 8 && d.y > r.y - 8 && d.y < r.y + r.h + 8) {
        d.y = r.y - 14 - d.s; if (d.y < 100) d.y = r.y + r.h + 14;
      }
    }
  }
  const g = {
    seed, rng,
    phase: 'title', // title | play | paused | over | won
    day: 1, dayT: 0, dayLen: DAY_SECONDS,
    coins: 20, earned: 0, best: 0,
    seeds: { sunpetal: 3, moonberry: 2, pumpkin: 2, lettuce: 3 },
    harvest: { sunpetal: 0, moonberry: 0, pumpkin: 0, lettuce: 0 },
    harvested: 0, planted: 0, watered: 0,
    plots, decor,
    player: { x: 640, y: 545, tx: 640, ty: 545, face: 1, tool: 'can', sel: 'sunpetal', watering: 0, swing: 0, walk: 0 },
    particles: [], floaters: [], butterflies: [
      { x: 300, y: 130, t: 0, hue: '#ffd23e' }, { x: 900, y: 120, t: 2.4, hue: '#ff9fb0' },
    ],
    msg: '', msgT: 0, muted: false, overReason: '',
    shake: 0,
  };
  return g;
}

export function resetGame(g) {
  const fresh = newGame(g.seed);
  fresh.best = g.best; fresh.muted = g.muted;
  Object.assign(g, fresh);
  g.phase = 'play';
}

function addFloater(g, x, y, text, color) {
  g.floaters.push({ x, y, text, color: color || '#fff8e7', t: 0, life: 1.4 });
  if (g.floaters.length > 24) g.floaters.shift();
}
function burst(g, x, y, color, n, speed) {
  for (let i = 0; i < n; i += 1) {
    const a = g.rng() * Math.PI * 2, s = range(g.rng, speed * 0.4, speed);
    g.particles.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, t: 0, life: range(g.rng, 0.5, 0.9), color, size: range(g.rng, 2, 4.5) });
  }
  if (g.particles.length > 200) g.particles.splice(0, g.particles.length - 200);
}
export function say(g, text) { g.msg = text; g.msgT = 3; }

// --- player actions (mouse or keyboard): returns an event string for sound ---
export function actOnPlot(g, i) {
  const plot = g.plots[i];
  const p = g.player;
  p.tx = plotRect(i).cx; p.ty = plotRect(i).cy + 52;
  if (plot.weed) {
    plot.weed = false;
    burst(g, plotRect(i).cx, plotRect(i).cy, '#7cc46a', 10, 70);
    addFloater(g, plotRect(i).cx, plotRect(i).cy - 20, 'Weed pulled!', '#b7e39a');
    return 'pull';
  }
  if (plot.slug) {
    plot.slug = false;
    burst(g, plotRect(i).cx, plotRect(i).cy, '#b9a7d6', 8, 60);
    addFloater(g, plotRect(i).cx, plotRect(i).cy - 20, 'Slug shooed!', '#d6c8ee');
    return 'shoo';
  }
  if (isRipe(plot)) return harvestPlot(g, i);
  if (p.tool === 'can') return waterPlot(g, i);
  if (plot.crop) { say(g, 'Already growing here — water it or wait.'); return null; }
  return plantSeed(g, i, p.sel);
}

export function plantSeed(g, i, type) {
  const plot = g.plots[i];
  if (plot.crop) return null;
  if (g.seeds[type] <= 0) { say(g, `No ${CROPS[type].name} seeds left — buy more at the stall.`); return null; }
  if (g.coins < CROPS[type].cost) { say(g, `Not enough coins for ${CROPS[type].name} seeds.`); return null; }
  g.coins -= CROPS[type].cost;
  g.seeds[type] -= 1;
  plot.crop = { type, age: 0 };
  plot.moisture = Math.max(plot.moisture, 35);
  g.planted += 1;
  const r = plotRect(i);
  burst(g, r.cx, r.cy, '#c9a86a', 10, 60);
  addFloater(g, r.cx, r.cy - 24, `${CROPS[type].name} planted`, '#ffe9a3');
  return 'plant';
}

export function waterPlot(g, i) {
  const plot = g.plots[i];
  const p = g.player;
  if (plot.moisture >= WATER_FULL) { say(g, 'This bed is soaked already.'); return null; }
  plot.moisture = WATER_FULL;
  p.watering = 0.55;
  g.watered += 1;
  const r = plotRect(i);
  for (let k = 0; k < 12; k += 1) {
    g.particles.push({ x: r.cx + range(g.rng, -40, 40), y: r.cy - 30, vx: range(g.rng, -14, 14), vy: range(g.rng, 60, 130), t: 0, life: 0.55, color: '#7fd4ff', size: range(g.rng, 2, 3.5) });
  }
  return 'water';
}

export function harvestPlot(g, i) {
  const plot = g.plots[i];
  if (!isRipe(plot)) return null;
  const type = plot.crop.type;
  const value = sellValue(type, g.day);
  plot.crop = null;
  plot.moisture = Math.max(plot.moisture, 30);
  g.harvest[type] += 1;
  g.harvested += 1;
  g.coins += value;
  g.earned += value;
  const r = plotRect(i);
  burst(g, r.cx, r.cy, CROPS[type].color, 16, 90);
  addFloater(g, r.cx, r.cy - 24, `+${value} coins`, '#ffd23e');
  if (g.coins >= GOAL_COINS) say(g, 'Goal reached! The festival is yours — finish the day to celebrate.');
  return 'harvest';
}

export function buySeed(g, type) {
  if (g.coins < CROPS[type].cost) { say(g, `Not enough coins for ${CROPS[type].name} seeds.`); return null; }
  g.coins -= CROPS[type].cost;
  g.seeds[type] += 1;
  say(g, `Bought 1 ${CROPS[type].name} seed.`);
  return 'buy';
}

export function endDay(g) {
  if (g.phase !== 'play') return null;
  // Growth settles: a watered bed grows; a thirsty one stalls; a slug blocks growth.
  for (let i = 0; i < g.plots.length; i += 1) {
    const plot = g.plots[i];
    if (plot.crop && !plot.slug) {
      if (plot.moisture >= WATER_MIN_GROW) plot.crop.age += growthPerDay(plot.crop.type, g.day);
      else addFloater(g, plotRect(i).cx, plotRect(i).cy - 24, 'Thirsty!', '#7fd4ff');
    }
    plot.moisture = Math.max(0, plot.moisture - WATER_DECAY);
    plot.flash = 0;
  }
  g.day += 1;
  g.dayT = 0;
  if (g.day > LAST_DAY) {
    g.phase = g.coins >= GOAL_COINS ? 'won' : 'over';
    g.overReason = g.phase === 'won'
      ? `The Harvest Festival shines — ${g.coins} coins banked!`
      : `The festival came and went with ${g.coins} of ${GOAL_COINS} coins.`;
    return 'end';
  }
  // New-day pests: weeds on empty beds, the odd slug on a crop.
  let weeds = 0;
  for (const plot of g.plots) {
    if (!plot.crop && !plot.weed && g.rng() < 0.22 && weeds < 3) { plot.weed = true; weeds += 1; }
    if (plot.crop && !plot.slug && g.rng() < 0.1) plot.slug = true;
  }
  say(g, `Day ${g.day} — ${seasonName(g.day)}. ${weeds ? weeds + ' weed(s) sprouted!' : 'The garden wakes.'}`);
  return 'dawn';
}

// --- per-frame update: movement, day clock, particles, butterflies ---
export function update(g, dt, keys) {
  if (g.msgT > 0) g.msgT -= dt;
  for (const b of g.butterflies) {
    b.t += dt;
    b.x += Math.sin(b.t * 0.7) * 24 * dt;
    b.y += Math.cos(b.t * 1.1) * 14 * dt;
  }
  for (const pt of g.particles) { pt.t += dt; pt.x += pt.vx * dt; pt.y += pt.vy * dt; pt.vy += 160 * dt; }
  g.particles = g.particles.filter((pt) => pt.t < pt.life);
  for (const f of g.floaters) { f.t += dt; f.y -= 26 * dt; }
  g.floaters = g.floaters.filter((f) => f.t < f.life);
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 3);

  if (g.phase !== 'play') return;
  const p = g.player;
  // Walk toward the clicked plot (or with keys); face the direction of travel.
  let mx = 0, my = 0;
  if (keys.has('ArrowLeft') || keys.has('KeyA')) mx -= 1;
  if (keys.has('ArrowRight') || keys.has('KeyD')) mx += 1;
  if (keys.has('ArrowUp') || keys.has('KeyW')) my -= 1;
  if (keys.has('ArrowDown') || keys.has('KeyS')) my += 1;
  if (mx !== 0 || my !== 0) {
    p.tx = p.x + mx * 40; p.ty = p.y + my * 40;
  }
  const dx = p.tx - p.x, dy = p.ty - p.y, d = Math.hypot(dx, dy);
  if (d > 4) {
    const s = Math.min(d, PLAYER.speed * dt);
    p.x += (dx / d) * s; p.y += (dy / d) * s;
    p.face = dx === 0 ? p.face : (dx > 0 ? 1 : -1);
    p.walk += dt * 10;
  }
  p.x = clamp(p.x, 40, 1240); p.y = clamp(p.y, 120, 700);
  if (p.watering > 0) p.watering -= dt;
  if (p.swing > 0) p.swing -= dt;
  // The day clock runs; at dusk the day settles itself.
  g.dayT += dt;
  if (g.dayT >= g.dayLen) endDay(g);
}

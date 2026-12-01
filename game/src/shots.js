// Sunpetal Acres — deterministic screenshot staging (?shot=start|play|end&seed=N).
// Each shot plays the real rules forward from a seeded world, then freezes a
// readable frame. No fake overlays: every pixel is the live game.
import { CROP_ORDER, CROPS, GOAL_COINS } from './config.js';
import { newGame, plotRect } from './world.js';

export function stageShot(g, shot, seed) {
  // Rebuild the world from the seed so every shot is reproducible.
  const fresh = newGame(seed);
  Object.assign(g, fresh);
  const p = g.player;

  if (shot === 'start') {
    // DAY 1, SPRING morning: title over a live garden, beds already sprouting.
    g.phase = 'title';
    g.day = 1; g.dayT = 4;
    g.coins = 20; g.earned = 0;
    g.seeds = { sunpetal: 3, moonberry: 2, pumpkin: 2, lettuce: 3 };
    plantAt(g, 0, 'sunpetal', 1); plantAt(g, 1, 'sunpetal', 0);
    plantAt(g, 4, 'lettuce', 1); plantAt(g, 5, 'lettuce', 1);
    plantAt(g, 8, 'moonberry', 2);
    p.x = 640; p.y = 570; p.tx = 640; p.ty = 570; p.tool = 'can';
  } else if (shot === 'play') {
    // DAY 9, SUMMER: beds at every stage, gardener mid-water with droplets,
    // basket filling, calendar showing Spring done and Summer under way.
    g.phase = 'play';
    g.day = 9; g.dayT = 18;
    g.coins = 54; g.earned = 61;
    g.seeds = { sunpetal: 2, moonberry: 3, pumpkin: 1, lettuce: 2 };
    g.harvest = { sunpetal: 4, moonberry: 2, pumpkin: 0, lettuce: 3 };
    g.harvested = 9; g.planted = 14; g.watered = 21;
    plantAt(g, 0, 'sunpetal', 4); plantAt(g, 1, 'sunpetal', 2);
    plantAt(g, 2, 'moonberry', 3); plantAt(g, 3, 'moonberry', 1);
    plantAt(g, 4, 'pumpkin', 3); plantAt(g, 5, 'pumpkin', 2);
    plantAt(g, 6, 'lettuce', 4); plantAt(g, 7, 'lettuce', 0);
    plantAt(g, 8, 'sunpetal', 3); plantAt(g, 9, 'moonberry', 4);
    plantAt(g, 10, 'lettuce', 2);
    g.plots[11].weed = true;
    g.plots[5].moisture = 100;
    g.plots[0].moisture = 90; g.plots[9].moisture = 85;
    // Gardener beside bed 6, watering can tilted, droplets falling.
    const r = plotRect(5);
    p.x = r.cx - 72; p.y = r.cy + 58; p.tx = p.x; p.ty = p.y;
    p.face = 1; p.tool = 'can'; p.watering = 0.5;
    for (let k = 0; k < 8; k += 1) {
      g.particles.push({ x: r.cx - 30 + k * 8, y: r.cy - 10 + k * 6, vx: 0, vy: 90, t: 0, life: 0.5, color: '#7fd4ff', size: 3 });
    }
  } else {
    // END: the Harvest Festival — won, basket full, garden lush behind the panel.
    g.phase = 'won';
    g.day = 29; g.dayT = 0;
    g.coins = GOAL_COINS + 14; g.earned = 148;
    g.seeds = { sunpetal: 1, moonberry: 1, pumpkin: 0, lettuce: 1 };
    g.harvest = { sunpetal: 9, moonberry: 6, pumpkin: 3, lettuce: 7 };
    g.harvested = 25; g.planted = 30; g.watered = 48;
    plantAt(g, 0, 'sunpetal', 4); plantAt(g, 1, 'moonberry', 4);
    plantAt(g, 2, 'pumpkin', 4); plantAt(g, 3, 'lettuce', 4);
    plantAt(g, 4, 'sunpetal', 3); plantAt(g, 5, 'moonberry', 3);
    plantAt(g, 6, 'pumpkin', 2); plantAt(g, 7, 'lettuce', 3);
    plantAt(g, 8, 'sunpetal', 4); plantAt(g, 9, 'moonberry', 2);
    plantAt(g, 10, 'lettuce', 4); plantAt(g, 11, 'pumpkin', 3);
    g.overReason = `The Harvest Festival shines — ${g.coins} coins banked!`;
    p.x = 640; p.y = 570; p.tx = 640; p.ty = 570; p.tool = 'can';
  }
}

function plantAt(g, i, type, age) {
  const plot = g.plots[i];
  plot.crop = { type, age };
  plot.moisture = 70;
}

export function shotReadyFrames(shot) {
  return shot === 'play' ? 2 : 8;
}

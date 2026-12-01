// Sunpetal Acres — boot and the one loop: input is read every frame, the
// world advances in fixed 1/60 s steps, and the renderer paints what is
// there. The game moves between five screens: title, play, paused, over, won.
//
// ?seed=N fixes the garden's randomness. ?shot=start|play|end (with &seed=N)
// stages that scene instead of running the loop, paints it a few times and
// sets window.__shotReady for a screenshot.
import { BEST_KEY, CROP_ORDER } from './config.js';
import { newGame, resetGame, actOnPlot, buySeed, endDay, harvestPlot, isRipe, plotAt, plotRect, update, waterPlot } from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_HARVEST, ACTION_PAUSE, createInput } from './input.js';
import { playEvent } from './audio.js';
import { render } from './render.js';
import { stageShot, shotReadyFrames } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261202;
const shot = params.get('shot');

const g = newGame(seed);
let frames = 0;
let shotFrames = 0;
let last = performance.now();
let acc = 0;

function readBest() {
  try { return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0; } catch { return 0; }
}
function saveBest(value) {
  try { window.localStorage.setItem(BEST_KEY, String(value)); } catch { /* storage can be off */ }
}
g.best = readBest();

function announce(message) { status.textContent = message; }

function startGame() {
  resetGame(g);
  g.best = readBest();
  announce('Playing. Plant seeds, water the beds, harvest at the festival.');
}

function finishGame() {
  if (g.coins > g.best) { g.best = g.coins; saveBest(g.best); }
  playEvent(g, 'end');
  announce(g.overReason);
}

// HUD hit regions (must match render.js): seed slots, can slot, End Day.
function hudClick(x, y) {
  if (y < 604 || g.phase !== 'play') return false;
  for (let i = 0; i < 4; i += 1) {
    const sx = 18 + i * 118;
    if (x >= sx && x <= sx + 108 && y >= 632 && y <= 704) {
      const type = CROP_ORDER[i];
      if (g.player.tool === 'seed' && g.player.sel === type) {
        const ev = buySeed(g, type);
        if (ev) playEvent(g, ev); else playEvent(g, 'denied');
      } else {
        g.player.tool = 'seed'; g.player.sel = type;
        playEvent(g, 'click');
      }
      return true;
    }
  }
  const cx = 496;
  if (x >= cx && x <= cx + 108 && y >= 632 && y <= 704) {
    g.player.tool = 'can';
    playEvent(g, 'click');
    return true;
  }
  if (x >= 938 && x <= 1068 && y >= 638 && y <= 698) {
    const ev = endDay(g);
    if (ev === 'dawn') playEvent(g, 'dawn');
    else if (ev === 'end') finishGame();
    return true;
  }
  return false;
}

function plotClick(x, y) {
  if (g.phase === 'title' || g.phase === 'over' || g.phase === 'won') { startGame(); return; }
  if (g.phase !== 'play') return;
  const i = plotAt(x, y);
  if (i < 0) return;
  const ev = actOnPlot(g, i);
  playEvent(g, ev);
  if (ev === null) playEvent(g, 'denied');
}

const input = createInput(canvas, g, plotClick, hudClick);

if (shot) {
  stageShot(g, shot, seed);
  shotFrames = shotReadyFrames(shot);
}

window.__game = g;
window.__shotReady = false;

function handleActions() {
  const actions = input.takeActions();
  if (actions & ACTION_CONFIRM) {
    if (g.phase === 'title' || g.phase === 'over' || g.phase === 'won') startGame();
    else if (g.phase === 'paused') { g.phase = 'play'; announce('Playing.'); }
    else if (g.phase === 'play') {
      // Space waters the bed the gardener stands nearest.
      let bestI = -1, bestD = Infinity;
      for (let i = 0; i < g.plots.length; i += 1) {
        const r = plotRect(i);
        const d = Math.hypot(g.player.x - r.cx, g.player.y - r.cy);
        if (d < bestD) { bestD = d; bestI = i; }
      }
      if (bestI >= 0 && bestD < 260) {
        const ev = waterPlot(g, bestI);
        playEvent(g, ev);
        if (ev === null) playEvent(g, 'denied');
      }
    }
  }
  if (actions & ACTION_PAUSE) {
    if (g.phase === 'play') { g.phase = 'paused'; announce('Paused.'); }
    else if (g.phase === 'paused') { g.phase = 'play'; announce('Playing.'); }
  }
  if (actions & ACTION_END_DAY && g.phase === 'play') {
    const ev = endDay(g);
    if (ev === 'dawn') playEvent(g, 'dawn');
    else if (ev === 'end') finishGame();
  }
  if (actions & ACTION_HARVEST && g.phase === 'play') {
    let any = false;
    for (let i = 0; i < g.plots.length; i += 1) {
      if (isRipe(g.plots[i])) { harvestPlot(g, i); any = true; }
    }
    if (any) playEvent(g, 'harvest');
  }
}

function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  handleActions();
  acc += dt;
  const step = 1 / 60;
  let n = 0;
  while (acc >= step && n < 5) {
    const before = g.phase;
    update(g, step, input.keys);
    if (before === 'play' && g.phase !== 'play') finishGame();
    acc -= step;
    n += 1;
  }
  if (n === 5) acc = 0;
  render(ctx, g, input.mouse());
  frames += 1;
  if (shot && frames >= shotFrames && !window.__shotReady) window.__shotReady = true;
}
requestAnimationFrame(frame);

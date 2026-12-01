// Keyboard and pointer input. Held keys are read every frame; one-shot
// presses (start, pause, end day, tool picks) are queued as bit flags and
// taken once by the loop, so a press between two frames is never lost.
import { CROP_ORDER } from './config.js';

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_END_DAY = 4;
export const ACTION_HARVEST = 8;

export function createInput(canvas, g, onPlot, onHud) {
  const keys = new Set();
  let actions = 0;
  let mouse = { x: 640, y: 360 };

  function toLogical(event) {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - r.left) / r.width) * 1280,
      y: ((event.clientY - r.top) / r.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) { if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault(); return; }
    keys.add(event.code);
    const p = g.player;
    if (event.code === 'Enter' || event.code === 'Space') actions |= ACTION_CONFIRM;
    else if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    else if (event.code === 'KeyN') actions |= ACTION_END_DAY;
    else if (event.code === 'KeyH') actions |= ACTION_HARVEST;
    else if (event.code === 'KeyM') { g.muted = !g.muted; }
    else if (event.code === 'KeyR' && (g.phase === 'over' || g.phase === 'won')) actions |= ACTION_CONFIRM;
    else if (event.code === 'Digit1' || event.code === 'Digit2' || event.code === 'Digit3' || event.code === 'Digit4') {
      const type = CROP_ORDER[Number(event.code.slice(-1)) - 1];
      p.tool = 'seed'; p.sel = type;
    } else if (event.code === 'Digit5' || event.code === 'KeyW') {
      p.tool = 'can';
    } else return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.code));
  window.addEventListener('blur', () => keys.clear());

  canvas.addEventListener('pointermove', (event) => { mouse = toLogical(event); });
  canvas.addEventListener('pointerdown', (event) => {
    const pos = toLogical(event);
    mouse = pos;
    if (onHud && onHud(pos.x, pos.y)) return;
    onPlot(pos.x, pos.y);
  });

  return {
    keys,
    mouse() { return mouse; },
    takeActions() { const taken = actions; actions = 0; return taken; },
  };
}

// Sunpetal Acres — tuning, palette and crop catalogue in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it
// to the window, so no rule below depends on the screen size.
export const VIEW = { width: 1280, height: 720 };

// The garden grid: 4 beds across, 3 down. Plots are laid out in render.js
// from these numbers so world and renderer always agree.
export const GRID = { cols: 4, rows: 3, x0: 96, y0: 150, plotW: 252, plotH: 118, gapX: 18, gapY: 16 };

// A day lasts this long in real seconds; N (or the End Day button) ends it early.
export const DAY_SECONDS = 45;
// The harvest festival is at the end of Day 28; reach the goal by then to win.
export const LAST_DAY = 28;
export const GOAL_COINS = 120;

export const SEASONS = [
  { name: 'Spring', days: [1, 7], sky: '#aee3f5', leaf: '#7cc46a' },
  { name: 'Summer', days: [8, 14], sky: '#ffe9a3', leaf: '#4f9e4d' },
  { name: 'Autumn', days: [15, 21], sky: '#ffd9a0', leaf: '#d98a3d' },
  { name: 'Winter', days: [22, 28], sky: '#dfe9f5', leaf: '#8fb3c9' },
];

// Crops pay off on different schedules, and each has the season that rewards it:
// in-season a crop grows twice as fast and sells for 1.5x. Out of season it still
// grows — slowly — so planting off-season is a real choice, not a dead end.
export const CROPS = {
  sunpetal: { name: 'Sunpetal', days: 2, cost: 2, value: 6, seasons: ['Spring', 'Summer'], color: '#ffd23e', petal: '#ffb703', stem: '#3e8e41' },
  moonberry: { name: 'Moonberry', days: 3, cost: 4, value: 12, seasons: ['Summer'], color: '#9b7ede', petal: '#6d4fc2', stem: '#4a7a3f' },
  pumpkin: { name: 'Ember Pumpkin', days: 4, cost: 5, value: 18, seasons: ['Autumn'], color: '#ff8c2e', petal: '#e56b1f', stem: '#3f7a2e' },
  lettuce: { name: 'Frost Lettuce', days: 2, cost: 3, value: 9, seasons: ['Winter', 'Spring'], color: '#8fd694', petal: '#5cb85c', stem: '#2f7a33' },
};
export const CROP_ORDER = ['sunpetal', 'moonberry', 'pumpkin', 'lettuce'];

// Water: a plot watered to 100 loses 30 a day; growth needs moisture >= 25 at
// day's end, so water carries between days but never forever.
export const WATER_FULL = 100;
export const WATER_DECAY = 30;
export const WATER_MIN_GROW = 25;

export const PLAYER = { speed: 320, radius: 26 };

export const PALETTE = {
  grass: '#69a84f', grassDark: '#5a9443', grassLight: '#7cb95e',
  soil: '#6b4a2f', soilWet: '#4a3220', soilDry: '#8a6a45',
  fence: '#a9805a', path: '#d9c39a',
  panel: 'rgba(24, 38, 20, 0.88)', panelEdge: '#f4e3b2',
  text: '#fff8e7', muted: '#d8e6c8', gold: '#ffd23e',
  water: '#4fc3f7', weed: '#3f7a2e', slug: '#8a6fae',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best harvest is kept between visits (this browser only). */
export const BEST_KEY = 'sunpetal-acres.best';

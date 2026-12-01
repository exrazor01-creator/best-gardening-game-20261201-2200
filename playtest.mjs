// Sunpetal Acres — live play-test in headless Chrome (no screenshots).
// Assumes `node serve.ts --port 8087` is running in this entry directory.
import { createRequire } from 'node:module';
const require = createRequire('/home/hatch/workspace/makefun/shot-tool/package.json');
const { chromium } = require('playwright');

const browser = await chromium.launch({
  executablePath: '/home/hatch/workspace/makefun/shot-tool/chrome-linux64/chrome',
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--no-proxy-server'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
const errors = [];
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
page.on('pageerror', (e) => errors.push('PAGEERROR: ' + e.message));
await page.goto('http://localhost:8087/index.html?seed=20261202', { waitUntil: 'load', timeout: 20000 });
await page.waitForTimeout(800);
const state = (expr) => page.evaluate(expr);
const checks = [];
const check = (name, ok) => { checks.push(`${ok ? 'PASS' : 'FAIL'} ${name}`); };

// 1. Title shows, then Enter starts.
check('title phase', (await state(`window.__game.phase`)) === 'title');
await page.keyboard.press('Enter');
await page.waitForTimeout(300);
check('play after Enter', (await state(`window.__game.phase`)) === 'play');

// 2. Movement: hold D, x increases.
const x0 = await state(`window.__game.player.x`);
await page.keyboard.down('KeyD');
await page.waitForTimeout(1200);
await page.keyboard.up('KeyD');
const x1 = await state(`window.__game.player.x`);
check(`move right x ${x0.toFixed(0)}->${x1.toFixed(0)}`, x1 > x0 + 30);

// 3. Select sunpetal seed (key 1) and plant on plot 0 via click.
// Plot 0 rect: x 96..348, y 150..268 (logical = screen at 1280x720 viewport).
await page.keyboard.press('Digit1');
await page.waitForTimeout(150);
check('seed tool selected', (await state(`window.__game.player.tool`)) === 'seed');
const coins0 = await state(`window.__game.coins`);
await page.mouse.click(222, 209);
await page.waitForTimeout(200);
check('plot 0 planted sunpetal', (await state(`window.__game.plots[0].crop?.type`)) === 'sunpetal');
check('seed paid (coins drop)', (await state(`window.__game.coins`)) === coins0 - 2);

// 4. Water the planted plot with the can (key 5 + click).
await page.keyboard.press('Digit5');
await page.waitForTimeout(150);
check('can tool selected', (await state(`window.__game.player.tool`)) === 'can');
await page.mouse.click(222, 209);
await page.waitForTimeout(200);
check('plot 0 moisture 100', (await state(`window.__game.plots[0].moisture`)) === 100);

// 5. Force the crop ripe and harvest it with a click.
await state(`(() => { const g = window.__game; g.plots[0].crop.age = 2; })()`);
await page.waitForTimeout(200);
const harvested0 = await state(`window.__game.harvested`);
await page.mouse.click(222, 209);
await page.waitForTimeout(200);
check('harvested +1', (await state(`window.__game.harvested`)) === harvested0 + 1);
check('coins rose on harvest', (await state(`window.__game.coins`)) > coins0 - 2);

// 6. End day via N: day advances, growth settles.
await state(`(() => { const g = window.__game; g.plots[1].crop = {type:'lettuce', age:0}; g.plots[1].moisture = 100; })()`);
await page.keyboard.press('KeyN');
await page.waitForTimeout(200);
check('day 2 after N', (await state(`window.__game.day`)) === 2);
check('lettuce grew in-season (age 2)', (await state(`window.__game.plots[1].crop.age`)) === 2);

// 7. Pause / resume (600 ms waits: headless swiftshader frames can be slow).
await page.keyboard.press('KeyP');
await page.waitForTimeout(600);
check('paused', (await state(`window.__game.phase`)) === 'paused');
await page.keyboard.press('KeyP');
await page.waitForTimeout(600);
check('resumed', (await state(`window.__game.phase`)) === 'play');

// 8. Buy a seed by clicking the selected seed slot twice.
const seeds0 = await state(`window.__game.seeds.sunpetal`);
await page.keyboard.press('Digit1');
await page.mouse.click(72, 668); // seed slot 1 centre
await page.waitForTimeout(200);
check('buy seed +1', (await state(`window.__game.seeds.sunpetal`)) === seeds0 + 1);

// 9. Game over path: jump to day 28 with few coins, end day.
await state(`(() => { const g = window.__game; g.day = 28; g.coins = 10; })()`);
await page.keyboard.press('KeyN');
await page.waitForTimeout(300);
check('game over at festival (coins < goal)', (await state(`window.__game.phase`)) === 'over');
await page.keyboard.press('KeyR');
await page.waitForTimeout(200);
check('restart to play', (await state(`window.__game.phase`)) === 'play');
check('day reset to 1', (await state(`window.__game.day`)) === 1);

// 10. Win path: coins >= goal at day 28 end.
await state(`(() => { const g = window.__game; g.day = 28; g.coins = 130; })()`);
await page.keyboard.press('KeyN');
await page.waitForTimeout(300);
check('won at festival (coins >= goal)', (await state(`window.__game.phase`)) === 'won');

console.log(checks.join('\n'));
console.log('ERRORS:', JSON.stringify(errors));
await browser.close();

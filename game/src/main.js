// Sunnybrook Garden — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there. The game
// moves between four screens: title, play, paused and the Harvest Festival win
// screen, with shop, morning-report and help overlays on top of play.
//
// ?seed=N fixes the weather and weeds. ?shot=start|play|harvest|season (with
// &seed=N) stages that scene instead of running the loop, paints it twice and
// sets window.__shotReady for a screenshot. ?selftest=1 runs scripted checks
// through the same handlers a player uses and writes the results into #selftest.

import { BEST_KEY, BEDS, CROPS, CROP_ORDER, MUTE_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import { isMuted, setMuted, sfx, unlockAudio } from './audio.js';
import {
  TOOL_HARVEST, TOOL_PLANT, TOOL_WATER, buySeed, createWorld,
  endDay, harvestAt, plantAt, plotAt, plotXY, pullWeed, refillCan, sellAll,
  shooSnail, stepWorld, useToolAt, waterAt,
} from './world.js';
import {
  KEY_ACTION, KEY_CLOSE, KEY_CYCLE_SEED, KEY_DOWN, KEY_END_DAY, KEY_HELP,
  KEY_LEFT, KEY_MUTE, KEY_PAUSE, KEY_REFILL, KEY_RIGHT, KEY_SELL, KEY_SHOP,
  KEY_TOOL_HARVEST, KEY_TOOL_PLANT, KEY_TOOL_WATER, KEY_UP, createInput,
} from './input.js';
import { createRenderer, inRect, uiLayout } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** Seconds the night transition takes when a day ends. */
const NIGHT_SECONDS = 1.6;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const selftest = params.get('selftest') === '1';

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const layout = uiLayout();

let screen = 'title';
let shopOpen = false;
let report = null;
let helpOpen = false;
let hoverPlot = -1;
let nightT = 0;
let transition = null;
let best = readBest();
let dusk = false;

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

try {
  setMuted(window.localStorage.getItem(MUTE_KEY) === '1');
} catch {
  setMuted(false);
}

function announce(text) {
  if (status) status.textContent = text;
}

function refreshBest() {
  if (world.coins > best) {
    best = world.coins;
    saveBest(best);
  }
}

function startEndDay() {
  if (transition || screen !== 'play' || shopOpen || report || helpOpen) return;
  transition = { t: 0, applied: false };
  sfx.click();
}

function applyEndDay() {
  report = endDay(world, sfx);
  refreshBest();
  announce(`Day ${report.day} of ${report.season}. ${report.grew} crops grew, ${report.ready} ready to harvest.`);
}

function closeOverlays() {
  shopOpen = false;
  report = null;
  helpOpen = false;
}

function cycleSeed() {
  const i = CROP_ORDER.indexOf(world.selectedSeed);
  world.selectedSeed = CROP_ORDER[(i + 1) % CROP_ORDER.length];
  world.tool = TOOL_PLANT;
  sfx.click();
  announce(`Selected ${CROPS[world.selectedSeed].name} seeds.`);
}

function moveGardener(dx, dy) {
  const g = world.gardener;
  g.tx = Math.max(190, Math.min(1270, g.tx + dx));
  g.ty = Math.max(90, Math.min(640, g.ty + dy));
  const nearest = nearestPlot(g.tx, g.ty);
  if (nearest >= 0) hoverPlot = nearest;
}

function nearestPlot(x, y) {
  let bestIndex = -1;
  let bestDist = Infinity;
  for (let i = 0; i < world.plots.length; i += 1) {
    const c = plotXY(i);
    const d = Math.hypot(c.x - x, c.y - y);
    if (d < bestDist) {
      bestDist = d;
      bestIndex = i;
    }
  }
  return bestDist < 130 ? bestIndex : -1;
}

function handleKey(action) {
  unlockAudio();
  if (action === KEY_MUTE) {
    const muted = !isMuted();
    setMuted(muted);
    try {
      window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // Mute lasts this visit only when storage is off.
    }
    return;
  }
  if (screen === 'title') {
    if (action === KEY_ACTION || action === KEY_CLOSE) {
      screen = 'play';
      sfx.click();
      announce('Welcome to Sunnybrook Garden. Plant seeds, water them, harvest and sell.');
    }
    return;
  }
  if (action === KEY_PAUSE) {
    if (screen === 'paused') screen = 'play';
    else if (screen === 'play' && !shopOpen && !report && !helpOpen) screen = 'paused';
    else closeOverlays();
    return;
  }
  if (screen === 'paused') return;
  if (screen === 'over') {
    if (action === KEY_ACTION || action === KEY_CLOSE) screen = 'play';
    return;
  }
  if (action === KEY_CLOSE) {
    closeOverlays();
    return;
  }
  if (helpOpen) {
    if (action === KEY_HELP) helpOpen = false;
    return;
  }
  if (report) {
    if (action === KEY_ACTION) report = null;
    return;
  }
  if (shopOpen) {
    if (action === KEY_SHOP) shopOpen = false;
    return;
  }
  switch (action) {
    case KEY_LEFT: moveGardener(-(BEDS.plot + BEDS.gap), 0); break;
    case KEY_RIGHT: moveGardener(BEDS.plot + BEDS.gap, 0); break;
    case KEY_UP: moveGardener(0, -(BEDS.plot + BEDS.gap)); break;
    case KEY_DOWN: moveGardener(0, BEDS.plot + BEDS.gap); break;
    case KEY_ACTION: {
      const target = hoverPlot >= 0 ? hoverPlot : nearestPlot(world.gardener.x, world.gardener.y);
      if (target >= 0) useToolAt(world, target, sfx);
      break;
    }
    case KEY_TOOL_PLANT: world.tool = TOOL_PLANT; sfx.click(); break;
    case KEY_TOOL_WATER: world.tool = TOOL_WATER; sfx.click(); break;
    case KEY_TOOL_HARVEST: world.tool = TOOL_HARVEST; sfx.click(); break;
    case KEY_CYCLE_SEED: cycleSeed(); break;
    case KEY_END_DAY: startEndDay(); break;
    case KEY_SHOP: shopOpen = true; sfx.click(); break;
    case KEY_SELL: sellAll(world, sfx); refreshBest(); break;
    case KEY_REFILL: refillCan(world, sfx); break;
    case KEY_HELP: helpOpen = true; sfx.click(); break;
    default: break;
  }
}

const POND_CENTER = { x: 1129, y: 250 };

function handleClick(x, y) {
  unlockAudio();
  if (screen === 'title') {
    screen = 'play';
    sfx.click();
    announce('Welcome to Sunnybrook Garden. Plant seeds, water them, harvest and sell.');
    return;
  }
  if (screen === 'paused') {
    screen = 'play';
    return;
  }
  if (screen === 'over') {
    if (inRect(x, y, layout.winContinue)) {
      screen = 'play';
      sfx.click();
    }
    return;
  }
  if (helpOpen) {
    if (inRect(x, y, layout.helpClose)) {
      helpOpen = false;
      sfx.click();
    }
    return;
  }
  if (report) {
    if (inRect(x, y, layout.reportClose)) {
      report = null;
      sfx.click();
    }
    return;
  }
  if (shopOpen) {
    for (const id of CROP_ORDER) {
      if (inRect(x, y, layout.shopRows[id].buy1)) { buySeed(world, id, 1, sfx); return; }
      if (inRect(x, y, layout.shopRows[id].buy5)) { buySeed(world, id, 5, sfx); return; }
    }
    if (inRect(x, y, layout.shopClose)) {
      shopOpen = false;
      sfx.click();
    }
    return;
  }
  if (transition) return;
  for (const id of CROP_ORDER) {
    if (inRect(x, y, layout.seedRows[id])) {
      world.selectedSeed = id;
      world.tool = TOOL_PLANT;
      sfx.click();
      return;
    }
  }
  if (inRect(x, y, layout.tools.plant)) { world.tool = TOOL_PLANT; sfx.click(); return; }
  if (inRect(x, y, layout.tools.water)) { world.tool = TOOL_WATER; sfx.click(); return; }
  if (inRect(x, y, layout.tools.harvest)) { world.tool = TOOL_HARVEST; sfx.click(); return; }
  if (inRect(x, y, layout.sell)) { sellAll(world, sfx); refreshBest(); return; }
  if (inRect(x, y, layout.shop)) { shopOpen = true; sfx.click(); return; }
  if (inRect(x, y, layout.endDay)) { startEndDay(); return; }
  if (inRect(x, y, layout.pond)) {
    const g = world.gardener;
    g.tx = POND_CENTER.x;
    g.ty = POND_CENTER.y;
    refillCan(world, sfx);
    return;
  }
  if (inRect(x, y, layout.stall)) {
    sellAll(world, sfx);
    refreshBest();
    return;
  }
  const plot = plotAt(x, y);
  if (plot >= 0) {
    useToolAt(world, plot, sfx);
    return;
  }
  const g = world.gardener;
  g.tx = Math.max(190, Math.min(1270, x));
  g.ty = Math.max(90, Math.min(640, y));
}

const input = createInput(canvas, renderer.toLogical, {
  onClick: handleClick,
  onKey: handleKey,
  onPointerMove(x, y) {
    hoverPlot = plotAt(x, y);
  },
});

function view() {
  return {
    screen,
    shopOpen,
    report,
    helpOpen,
    hoverPlot,
    nightT,
    time: world.time,
    best,
    dusk,
  };
}

function runShot(name) {
  const scene = stageShot(name, world);
  screen = scene.screen;
  best = Math.max(best, scene.best);
  dusk = scene.dusk;
  world.time = 6.3;
  let painted = 0;
  function paint() {
    renderer.draw(world, view());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(MAX_FRAME, (now - last) / 1000);
    last = now;
    if (transition) {
      transition.t += dt;
      const half = NIGHT_SECONDS / 2;
      nightT = transition.t < half
        ? transition.t / half
        : Math.max(0, 1 - (transition.t - half) / half);
      if (!transition.applied && transition.t >= half) {
        transition.applied = true;
        applyEndDay();
      }
      if (transition.t >= NIGHT_SECONDS) {
        transition = null;
        nightT = 0;
      }
    } else if (screen === 'play' || screen === 'title') {
      accumulator += dt;
      while (accumulator >= STEP) {
        stepWorld(world, STEP);
        accumulator -= STEP;
      }
      if (world.won && !world.winShown) {
        world.winShown = true;
        screen = 'over';
        refreshBest();
      }
    }
    renderer.draw(world, view());
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

// ---- self-test: drives the real handlers and reports what happened ----

function runSelfTest() {
  const results = [];
  const check = (name, ok, detail) => results.push({ name, ok: !!ok, detail: detail ?? '' });
  try {
    screen = 'play';
    world.selectedSeed = 'lettuce';
    world.tool = TOOL_PLANT;
    handleClick(236 + 52, 104 + 52);
    check('plant via click', world.plots[0].crop === 'lettuce', `crop=${world.plots[0].crop}`);
    check('seed spent', world.seeds.lettuce === 3, `seeds=${world.seeds.lettuce}`);
    world.tool = TOOL_WATER;
    handleClick(236 + 52, 104 + 52);
    check('water via click', world.plots[0].watered === true, `watered=${world.plots[0].watered}`);
    check('can drained', world.canWater === 9, `can=${world.canWater}`);
    const growthBefore = world.plots[0].growth;
    endDay(world, null);
    endDay(world, null);
    check('growth overnight', world.plots[0].growth > growthBefore, `growth=${world.plots[0].growth.toFixed(2)}`);
    let guard = 0;
    while (world.plots[0].growth < 1 && guard < 12) {
      waterAt(world, 0, null);
      endDay(world, null);
      guard += 1;
    }
    check('crop ripens', world.plots[0].growth >= 1, `growth=${world.plots[0].growth.toFixed(2)} after ${guard} days`);
    world.tool = TOOL_HARVEST;
    handleClick(236 + 52, 104 + 52);
    check('harvest via click', world.basket.lettuce === 1, `basket=${world.basket.lettuce}`);
    const coinsBefore = world.coins;
    handleClick(1090 + 60, 258 + 60);
    check('sell at stall', world.coins === coinsBefore + 7, `coins=${world.coins} (was ${coinsBefore})`);
    const seedsBefore = world.seeds.carrot;
    const ok = buySeed(world, 'carrot', 2, null);
    check('buy seeds', ok && world.seeds.carrot === seedsBefore + 2, `carrot seeds=${world.seeds.carrot}`);
    world.canWater = 2;
    refillCan(world, null);
    check('refill can', world.canWater === 10, `can=${world.canWater}`);
    handleKey(KEY_TOOL_HARVEST);
    check('keyboard tool switch', world.tool === TOOL_HARVEST, `tool=${world.tool}`);
    handleKey(KEY_CYCLE_SEED);
    check('keyboard seed cycle', world.selectedSeed === 'carrot', `seed=${world.selectedSeed}`);
    world.plots[5].weed = true;
    check('pull weed', pullWeed(world, 5, null) && !world.plots[5].weed, 'weed pulled');
    world.plots[6].crop = 'tomato';
    world.plots[6].snail = true;
    check('shoo snail', shooSnail(world, 6, null) && !world.plots[6].snail, 'snail shooed');
    check('season calendar', world.forecast.length === 7 && world.dayInSeason >= 1, `day=${world.day} season day=${world.dayInSeason}`);
    check('no crash after many days', (() => { for (let i = 0; i < 10; i += 1) endDay(world, null); return true; })(), `day=${world.day}`);
    const state = {
      day: world.day,
      coins: world.coins,
      plotsPlanted: world.plots.filter((p) => p.crop).length,
      basket: world.basket,
      stats: world.stats,
    };
    const el = document.getElementById('selftest');
    const passed = results.every((r) => r.ok);
    const payload = { passed, results, state };
    if (el) el.textContent = JSON.stringify(payload);
    document.title = passed ? 'SELFTEST PASS' : 'SELFTEST FAIL';
    window.__selftest = payload;
  } catch (err) {
    const el = document.getElementById('selftest');
    const payload = { passed: false, error: String(err), results };
    if (el) el.textContent = JSON.stringify(payload);
    document.title = 'SELFTEST FAIL';
    window.__selftest = payload;
  }
}

if (shot) {
  runShot(shot);
} else if (selftest) {
  runSelfTest();
  renderer.draw(world, view());
} else {
  runGame();
}

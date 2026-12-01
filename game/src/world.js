// Sunnybrook Garden — the garden itself: beds, crops, seasons, weather, coins and
// the gardener. No DOM here; the renderer draws this state and main.js drives it.

import {
  BEDS, CAN_MAX, CROP_ORDER, CROPS, DAYS_PER_SEASON, PLOT_COUNT, POND,
  RAIN_CHANCE, CLOUD_CHANCE, SEASONS, SNAIL_CHANCE, START_COINS, START_SEEDS,
  TARGET_COINS, WEED_CHANCE,
} from './config.js';

export const TOOL_PLANT = 'plant';
export const TOOL_WATER = 'water';
export const TOOL_HARVEST = 'harvest';

export function plotXY(index) {
  const col = index % BEDS.cols;
  const row = Math.floor(index / BEDS.cols);
  return {
    x: BEDS.originX + col * (BEDS.plot + BEDS.gap) + BEDS.plot / 2,
    y: BEDS.originY + row * (BEDS.plot + BEDS.gap) + BEDS.plot / 2,
  };
}

export function plotAt(x, y) {
  for (let i = 0; i < PLOT_COUNT; i += 1) {
    const c = plotXY(i);
    if (Math.abs(x - c.x) <= BEDS.plot / 2 && Math.abs(y - c.y) <= BEDS.plot / 2) return i;
  }
  return -1;
}

function emptyPlot() {
  return { crop: null, growth: 0, watered: false, weed: false, snail: false };
}

/** Growth stage 0..4: seeds, sprout, growing, mature, ready to harvest. */
export function plotStage(plot) {
  if (!plot.crop) return -1;
  if (plot.growth >= 1) return 4;
  if (plot.growth >= 0.65) return 3;
  if (plot.growth >= 0.35) return 2;
  if (plot.growth >= 0.02) return 1;
  return 0;
}

function rollWeather(random) {
  const roll = random();
  if (roll < RAIN_CHANCE) return 'rain';
  if (roll < RAIN_CHANCE + CLOUD_CHANCE) return 'cloudy';
  return 'sunny';
}

export function createWorld(random) {
  const world = {
    random,
    day: 1,
    seasonIndex: 0,
    dayInSeason: 1,
    coins: START_COINS,
    targetCoins: TARGET_COINS,
    seeds: { ...START_SEEDS },
    basket: {},
    canWater: CAN_MAX,
    plots: Array.from({ length: PLOT_COUNT }, () => emptyPlot()),
    forecast: [],
    weather: 'sunny',
    tool: TOOL_WATER,
    selectedSeed: 'lettuce',
    gardener: { x: 620, y: 640, tx: 620, ty: 640, facing: 1, action: null, actionT: 0, actionPlot: -1 },
    particles: [],
    clouds: [],
    butterflies: [],
    toasts: [],
    time: 0,
    fallTimer: 0,
    birdTimer: 8,
    stats: { planted: 0, watered: 0, harvested: 0, sold: 0, earned: 0 },
    won: false,
    winShown: false,
    report: null,
  };
  for (const id of CROP_ORDER) world.basket[id] = 0;
  newForecast(world);
  world.weather = world.forecast[0];
  for (let i = 0; i < 4; i += 1) {
    world.clouds.push({ x: random() * 1280, y: 30 + random() * 90, s: 0.7 + random() * 0.7, speed: 6 + random() * 10 });
  }
  for (let i = 0; i < 3; i += 1) {
    world.butterflies.push({ x: 300 + random() * 700, y: 150 + random() * 300, phase: random() * 6.28, hue: ['#ff9ecf', '#ffd23e', '#9ecfff'][i] });
  }
  return world;
}

export function seasonOf(world) {
  return SEASONS[world.seasonIndex];
}

export function seasonName(world) {
  return seasonOf(world).name;
}

function newForecast(world) {
  world.forecast = [];
  for (let d = 0; d < DAYS_PER_SEASON; d += 1) world.forecast.push(rollWeather(world.random));
}

export function toast(world, text) {
  world.toasts.push({ text, t: 0, ttl: 3.2 });
  if (world.toasts.length > 3) world.toasts.shift();
}

export function seasonFactor(world, cropId) {
  const crop = CROPS[cropId];
  const season = seasonOf(world).id;
  if (crop.season === season) return 1.5;
  if (season === 'winter') return 0.5;
  return 1;
}

export function basketCount(world) {
  return CROP_ORDER.reduce((sum, id) => sum + world.basket[id], 0);
}

export function basketValue(world) {
  return CROP_ORDER.reduce((sum, id) => sum + world.basket[id] * CROPS[id].sell, 0);
}

// ---- particles ----

function addParticle(world, p) {
  world.particles.push({ life: 0, maxLife: 0.8, size: 4, grav: 0, sway: 0, ...p });
  if (world.particles.length > 400) world.particles.splice(0, world.particles.length - 400);
}

export function spawnDroplets(world, x, y) {
  for (let i = 0; i < 14; i += 1) {
    addParticle(world, {
      x: x - 26 + world.random() * 30, y: y - 46,
      vx: -30 + world.random() * 60, vy: 60 + world.random() * 90,
      life: 0, maxLife: 0.45 + world.random() * 0.2, size: 2.5 + world.random() * 2,
      color: '#7cc7ff', kind: 'drop', grav: 320,
    });
  }
}

export function spawnSparkles(world, x, y, n = 10) {
  for (let i = 0; i < n; i += 1) {
    addParticle(world, {
      x: x - 30 + world.random() * 60, y: y - 20 + world.random() * 40,
      vx: -12 + world.random() * 24, vy: -30 - world.random() * 40,
      life: 0, maxLife: 0.7 + world.random() * 0.5, size: 2 + world.random() * 2.5,
      color: '#ffd23e', kind: 'spark', grav: -20,
    });
  }
}

export function spawnPoof(world, x, y) {
  for (let i = 0; i < 8; i += 1) {
    addParticle(world, {
      x, y: y - 10,
      vx: -40 + world.random() * 80, vy: -50 - world.random() * 40,
      life: 0, maxLife: 0.5 + world.random() * 0.3, size: 4 + world.random() * 4,
      color: '#b9a684', kind: 'poof', grav: 60,
    });
  }
}

export function spawnCoins(world, x, y) {
  for (let i = 0; i < 8; i += 1) {
    addParticle(world, {
      x, y,
      vx: -70 + world.random() * 140, vy: -140 - world.random() * 80,
      life: 0, maxLife: 0.8 + world.random() * 0.3, size: 5 + world.random() * 2,
      color: '#e8a91c', kind: 'coin', grav: 420,
    });
  }
}

function spawnSeasonFall(world) {
  const season = seasonOf(world).id;
  const x = 180 + world.random() * 1080;
  if (season === 'autumn') {
    addParticle(world, { x, y: -10, vx: -12 + world.random() * 24, vy: 26 + world.random() * 22, life: 0, maxLife: 9, size: 5 + world.random() * 3, color: ['#e08a2e', '#d95f2b', '#e8a91c'][Math.floor(world.random() * 3)], kind: 'leaf', grav: 0, sway: 1 });
  } else if (season === 'spring') {
    addParticle(world, { x, y: -10, vx: -8 + world.random() * 16, vy: 18 + world.random() * 14, life: 0, maxLife: 9, size: 4 + world.random() * 3, color: '#ffb7d9', kind: 'leaf', grav: 0, sway: 1 });
  } else if (season === 'winter') {
    addParticle(world, { x, y: -10, vx: -6 + world.random() * 12, vy: 22 + world.random() * 18, life: 0, maxLife: 9, size: 2.5 + world.random() * 2, color: '#ffffff', kind: 'leaf', grav: 0, sway: 1 });
  }
}

// ---- actions: every one returns true when it did something ----

export function plantAt(world, index, sfx) {
  const plot = world.plots[index];
  if (!plot || plot.crop) return false;
  if (plot.weed) { toast(world, 'Pull the weed first — click it.'); if (sfx) sfx.error(); return false; }
  const id = world.selectedSeed;
  if ((world.seeds[id] ?? 0) <= 0) { toast(world, `Out of ${CROPS[id].name} seeds — buy more at the shop (B).`); if (sfx) sfx.error(); return false; }
  world.seeds[id] -= 1;
  plot.crop = id;
  plot.growth = 0;
  plot.watered = false;
  world.stats.planted += 1;
  const c = plotXY(index);
  spawnSparkles(world, c.x, c.y, 6);
  if (sfx) sfx.plant();
  return true;
}

export function waterAt(world, index, sfx) {
  const plot = world.plots[index];
  if (!plot || !plot.crop) return false;
  if (plot.watered) { toast(world, 'Already watered today.'); return false; }
  if (world.canWater <= 0) { toast(world, 'The can is empty — refill at the pond (R).'); if (sfx) sfx.error(); return false; }
  world.canWater -= 1;
  plot.watered = true;
  world.stats.watered += 1;
  const c = plotXY(index);
  spawnDroplets(world, c.x, c.y);
  if (sfx) sfx.water();
  return true;
}

export function harvestAt(world, index, sfx) {
  const plot = world.plots[index];
  if (!plot || !plot.crop) return false;
  if (plot.growth < 1) { toast(world, `${CROPS[plot.crop].name} is not ready yet.`); if (sfx) sfx.error(); return false; }
  const id = plot.crop;
  world.basket[id] += 1;
  world.stats.harvested += 1;
  plot.crop = null;
  plot.growth = 0;
  plot.watered = false;
  plot.snail = false;
  const c = plotXY(index);
  spawnSparkles(world, c.x, c.y, 12);
  if (sfx) sfx.harvest();
  toast(world, `Harvested a ${CROPS[id].name}! Sell it at the stall (S).`);
  return true;
}

export function pullWeed(world, index, sfx) {
  const plot = world.plots[index];
  if (!plot || !plot.weed) return false;
  plot.weed = false;
  const c = plotXY(index);
  spawnPoof(world, c.x, c.y);
  if (sfx) sfx.pull();
  return true;
}

export function shooSnail(world, index, sfx) {
  const plot = world.plots[index];
  if (!plot || !plot.snail) return false;
  plot.snail = false;
  const c = plotXY(index);
  spawnPoof(world, c.x, c.y);
  if (sfx) sfx.shoo();
  toast(world, 'Shooed the snail away!');
  return true;
}

export function refillCan(world, sfx) {
  if (world.canWater >= CAN_MAX) { toast(world, 'The can is already full.'); return false; }
  world.canWater = CAN_MAX;
  const g = world.gardener;
  spawnDroplets(world, g.x + 20, g.y + 10);
  if (sfx) sfx.refill();
  toast(world, 'Can refilled at the pond.');
  return true;
}

export function sellAll(world, sfx) {
  const count = basketCount(world);
  if (count === 0) { toast(world, 'The basket is empty — harvest something first.'); if (sfx) sfx.error(); return 0; }
  const value = basketValue(world);
  world.coins += value;
  world.stats.earned += value;
  world.stats.sold += count;
  for (const id of CROP_ORDER) world.basket[id] = 0;
  spawnCoins(world, POND.x + 120, POND.y + 190);
  if (sfx) sfx.coin();
  toast(world, `Sold ${count} crop${count === 1 ? '' : 's'} for ${value} coins!`);
  if (world.coins >= world.targetCoins && !world.won) {
    world.won = true;
    if (sfx) sfx.win();
  }
  return value;
}

export function buySeed(world, id, qty, sfx) {
  const cost = CROPS[id].seed * qty;
  if (world.coins < cost) { toast(world, `Not enough coins for ${qty}× ${CROPS[id].name} seeds.`); if (sfx) sfx.error(); return false; }
  world.coins -= cost;
  world.seeds[id] = (world.seeds[id] ?? 0) + qty;
  if (sfx) sfx.buy();
  toast(world, `Bought ${qty}× ${CROPS[id].name} seeds.`);
  return true;
}

// ---- the day turns over ----

export function endDay(world, sfx) {
  let grew = 0;
  let ready = 0;
  for (const plot of world.plots) {
    if (!plot.crop) continue;
    const factor = seasonFactor(world, plot.crop) * (plot.watered ? 1 : 0.35) * (plot.snail ? 0.5 : 1);
    const before = plot.growth;
    plot.growth = Math.min(1, plot.growth + factor / CROPS[plot.crop].days);
    plot.watered = false;
    if (plot.growth > before) grew += 1;
    if (plot.growth >= 1 && before < 1) ready += 1;
  }
  let weeds = 0;
  for (const plot of world.plots) {
    if (!plot.crop && !plot.weed && world.random() < WEED_CHANCE) { plot.weed = true; weeds += 1; }
  }
  let snails = 0;
  if (world.random() < SNAIL_CHANCE) {
    const cropped = world.plots.map((p, i) => ({ p, i })).filter(({ p }) => p.crop && !p.snail);
    if (cropped.length > 0) {
      const pick = cropped[Math.floor(world.random() * cropped.length)];
      pick.p.snail = true;
      snails = 1;
    }
  }
  world.day += 1;
  world.dayInSeason += 1;
  if (world.dayInSeason > DAYS_PER_SEASON) {
    world.dayInSeason = 1;
    world.seasonIndex = (world.seasonIndex + 1) % SEASONS.length;
    newForecast(world);
  }
  world.weather = world.forecast[world.dayInSeason - 1];
  if (world.weather === 'rain') {
    for (const plot of world.plots) if (plot.crop) plot.watered = true;
  }
  const report = { grew, ready, weeds, snails, weather: world.weather, day: world.day, season: seasonName(world) };
  world.report = report;
  if (sfx) sfx.daybreak();
  return report;
}

// ---- per-frame animation ----

export function stepWorld(world, dt) {
  world.time += dt;
  const g = world.gardener;
  if (g.action) {
    g.actionT -= dt;
    if (g.actionT <= 0) g.action = null;
  } else {
    const dx = g.tx - g.x;
    const dy = g.ty - g.y;
    const dist = Math.hypot(dx, dy);
    const speed = 300;
    if (dist > 4) {
      const move = Math.min(dist, speed * dt);
      g.x += (dx / dist) * move;
      g.y += (dy / dist) * move;
      g.facing = dx < -2 ? -1 : dx > 2 ? 1 : g.facing;
    }
  }
  for (const c of world.clouds) {
    c.x += c.speed * dt;
    if (c.x > 1400) c.x = -160;
  }
  for (const b of world.butterflies) {
    b.phase += dt;
    b.x += Math.cos(b.phase * 0.7) * 22 * dt;
    b.y += Math.sin(b.phase * 1.3) * 14 * dt;
    if (b.x < 200) b.x = 200;
    if (b.x > 1240) b.x = 1240;
    if (b.y < 120) b.y = 120;
    if (b.y > 600) b.y = 600;
  }
  world.fallTimer -= dt;
  if (world.fallTimer <= 0) {
    world.fallTimer = 0.5 + world.random() * 0.8;
    spawnSeasonFall(world);
  }
  for (let i = world.particles.length - 1; i >= 0; i -= 1) {
    const p = world.particles[i];
    p.life += dt;
    if (p.life >= p.maxLife || p.y > 740) { world.particles.splice(i, 1); continue; }
    p.vy += (p.grav || 0) * dt;
    p.x += p.vx * dt + (p.sway ? Math.sin(world.time * 3 + p.life * 5) * 18 * dt : 0);
    p.y += p.vy * dt;
  }
  for (let i = world.toasts.length - 1; i >= 0; i -= 1) {
    world.toasts[i].t += dt;
    if (world.toasts[i].t > world.toasts[i].ttl) world.toasts.splice(i, 1);
  }
}

/** Gardener walks to a plot and performs the current tool there. */
export function useToolAt(world, index, sfx) {
  const plot = world.plots[index];
  if (!plot) return false;
  const c = plotXY(index);
  const g = world.gardener;
  g.tx = c.x;
  g.ty = c.y + BEDS.plot / 2 + 26;
  g.action = world.tool;
  g.actionT = 0.45;
  g.actionPlot = index;
  if (plot.weed) return pullWeed(world, index, sfx);
  if (plot.snail && world.tool !== TOOL_HARVEST) return shooSnail(world, index, sfx);
  if (world.tool === TOOL_PLANT) return plantAt(world, index, sfx);
  if (world.tool === TOOL_WATER) return waterAt(world, index, sfx);
  return harvestAt(world, index, sfx);
}

/** Where the gardener stands when a screenshot stages a watering pose: on the
 * grass path at the beds' left edge, can in hand, facing the crop. */
export function poseWatering(world, index) {
  const c = plotXY(index);
  const g = world.gardener;
  g.x = BEDS.originX - 46;
  g.y = c.y;
  g.tx = g.x;
  g.ty = g.y;
  g.facing = 1;
  g.action = TOOL_WATER;
  g.actionT = 99;
  g.actionPlot = index;
  world.particles = [];
  spawnDroplets(world, c.x, c.y);
  world.plots[index].watered = true;
}

/** Scatter a few autumn leaves (or spring petals / winter snow) mid-air, for a
 * staged scene: they are drawn where they are spawned, so a frozen frame still
 * shows them falling. */
export function scatterSeasonFall(world, n) {
  for (let i = 0; i < n; i += 1) {
    const season = seasonOf(world).id;
    const color = season === 'autumn'
      ? ['#e08a2e', '#d95f2b', '#e8a91c'][i % 3]
      : season === 'spring' ? '#ffb7d9' : '#ffffff';
    addParticle(world, {
      x: 200 + world.random() * 1040, y: 100 + world.random() * 420,
      vx: 0, vy: 0, life: 0, maxLife: 9,
      size: 5 + world.random() * 3, color, kind: 'leaf', grav: 0, sway: 0,
    });
  }
}

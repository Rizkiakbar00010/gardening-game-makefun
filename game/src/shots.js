// The screenshot scenes behind ?shot=start|play|harvest|season. Each one plays the
// real rules forward from a fresh world for a fixed number of days, steered by a
// simple autopilot (plant a fixed rotation, water everything, harvest what's
// ready), so the frame is what a real game looks like and the same seed always
// gives the same frame. The gardener is then posed mid-watering, can in hand,
// droplets in the air.

import {
  TOOL_HARVEST, TOOL_PLANT, TOOL_WATER, basketValue, endDay, harvestAt, plantAt,
  poseWatering, buySeed, scatterSeasonFall, sellAll, waterAt,
} from './world.js';

const ROTATION = ['lettuce', 'carrot', 'tomato', 'sunflower', 'strawberry', 'pumpkin'];

/** Plant the fixed rotation into empty beds, where seeds allow. */
function plantRotation(world) {
  world.tool = TOOL_PLANT;
  for (let i = 0; i < world.plots.length; i += 1) {
    const plot = world.plots[i];
    if (plot.crop || plot.weed) continue;
    const id = ROTATION[i % ROTATION.length];
    if ((world.seeds[id] ?? 0) <= 0) continue;
    world.selectedSeed = id;
    plantAt(world, i, null);
  }
}

function waterEverything(world) {
  world.tool = TOOL_WATER;
  for (let i = 0; i < world.plots.length; i += 1) {
    if (!world.plots[i].crop || world.plots[i].watered) continue;
    if (world.canWater < 4) world.canWater = 10;
    waterAt(world, i, null);
  }
  world.canWater = 10;
}

function countReady(world) {
  return world.plots.filter((p) => p.crop && p.growth >= 1).length;
}

function harvestReady(world, limit = Infinity) {
  world.tool = TOOL_HARVEST;
  let taken = 0;
  for (let i = 0; i < world.plots.length; i += 1) {
    if (taken >= limit) break;
    const plot = world.plots[i];
    if (plot.crop && plot.growth >= 1 && harvestAt(world, i, null)) taken += 1;
  }
  return taken;
}

function stockUp(world) {
  if (world.coins < 25) return;
  buySeed(world, 'lettuce', 2, null);
  buySeed(world, 'carrot', 2, null);
  buySeed(world, 'tomato', 1, null);
  buySeed(world, 'sunflower', 1, null);
}

/** One full day of autopilot play. */
function autopilotDay(world, options) {
  if (options.harvest) harvestReady(world);
  if (basketValue(world) >= 60) sellAll(world, null);
  plantRotation(world);
  waterEverything(world);
  if (options.shop) stockUp(world);
  endDay(world, null);
}

function firstCropPlot(world, wantReady) {
  for (let i = 0; i < world.plots.length; i += 1) {
    const plot = world.plots[i];
    if (!plot.crop) continue;
    if (wantReady && plot.growth < 1) continue;
    if (!wantReady && plot.growth >= 1) continue;
    return i;
  }
  return -1;
}

/** Toasts never expire in a frozen screenshot frame, so staging clears them. */
function finish(world) {
  world.toasts = [];
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the best
 * coin total to show, and whether the scene is a golden-hour (dusk) one.
 */
export function stageShot(name, world) {
  world.tool = TOOL_WATER;
  if (name === 'start') {
    plantRotation(world);
    waterEverything(world);
    endDay(world, null);
    buySeed(world, 'lettuce', 2, null);
    buySeed(world, 'carrot', 2, null);
    plantRotation(world);
    waterEverything(world);
    const plot = firstCropPlot(world, false);
    poseWatering(world, plot >= 0 ? plot : 0);
    finish(world);
    return { screen: 'play', best: 0, dusk: false };
  }
  if (name === 'play') {
    for (let d = 0; d < 8; d += 1) autopilotDay(world, { harvest: d >= 3, shop: d >= 2 });
    const plot = firstCropPlot(world, false);
    poseWatering(world, plot >= 0 ? plot : 0);
    finish(world);
    return { screen: 'play', best: world.coins, dusk: false };
  }
  if (name === 'harvest') {
    for (let d = 0; d < 10; d += 1) autopilotDay(world, { harvest: true, shop: d >= 2 });
    sellAll(world, null);
    for (let d = 0; d < 2; d += 1) {
      plantRotation(world);
      waterEverything(world);
      endDay(world, null);
    }
    plantRotation(world);
    // Harvest most of what is ready, but leave three ripe crops glowing in the
    // beds — then replant the emptied plots, so the frame shows every stage.
    harvestReady(world, Math.max(0, countReady(world) - 3));
    plantRotation(world);
    waterEverything(world);
    const plot = firstCropPlot(world, false);
    poseWatering(world, plot >= 0 ? plot : 0);
    finish(world);
    return { screen: 'play', best: world.coins, dusk: false };
  }
  // 'season': into autumn, pumpkins ready, golden hour. Pumpkins planted in
  // summer need six watered days to ripen, so they are left unharvested.
  for (let d = 0; d < 14; d += 1) autopilotDay(world, { harvest: d >= 4, shop: d >= 2 });
  world.tool = TOOL_PLANT;
  world.selectedSeed = 'pumpkin';
  for (let i = 0; i < world.plots.length; i += 1) {
    if (!world.plots[i].crop && !world.plots[i].weed) plantAt(world, i, null);
  }
  for (let d = 0; d < 6; d += 1) {
    plantRotation(world);
    waterEverything(world);
    endDay(world, null);
  }
  plantRotation(world);
  const plot = firstCropPlot(world, true);
  poseWatering(world, plot >= 0 ? plot : 0);
  scatterSeasonFall(world, 8);
  finish(world);
  return { screen: 'play', best: world.coins, dusk: true };
}

// Sunnybrook Garden — every tuning number, crop, colour and layout value in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the window,
// so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds. */
export const STEP = 1 / 60;

/** A season lasts this many days; the four seasons then cycle. */
export const DAYS_PER_SEASON = 7;

export const SEASONS = [
  { id: 'spring', name: 'Spring', sky: ['#bfe8ff', '#eaf7ff'], hill: '#8ec97e', accent: '#ff9ecf', leaf: '#7ed491', grass: '#79c25f' },
  { id: 'summer', name: 'Summer', sky: ['#8fd4ff', '#dff3ff'], hill: '#6cbf5e', accent: '#ffd23e', leaf: '#4faf4a', grass: '#6cbf5e' },
  { id: 'autumn', name: 'Autumn', sky: ['#ffd9a0', '#fff1d6'], hill: '#c98a4b', accent: '#ff7a3d', leaf: '#e08a2e', grass: '#a8a04e' },
  { id: 'winter', name: 'Winter', sky: ['#cdd9e8', '#eef3f8'], hill: '#a9b8c6', accent: '#7fb2ff', leaf: '#9db6c9', grass: '#dfe9ef' },
];

/** Crops: days to grow, seed price, sale price, favoured season (grows faster there). */
export const CROPS = {
  lettuce:    { id: 'lettuce',    name: 'Lettuce',    days: 2, seed: 3,  sell: 7,  season: 'spring', leaf: '#7ed957', fruit: '#a8e063' },
  carrot:     { id: 'carrot',     name: 'Carrot',     days: 3, seed: 4,  sell: 10, season: 'spring', leaf: '#4faf4a', fruit: '#ff8c42' },
  sunflower:  { id: 'sunflower',  name: 'Sunflower',  days: 3, seed: 5,  sell: 13, season: 'summer', leaf: '#4faf4a', fruit: '#ffd23e' },
  tomato:     { id: 'tomato',     name: 'Tomato',     days: 4, seed: 6,  sell: 16, season: 'summer', leaf: '#3e8e41', fruit: '#e94f37' },
  strawberry: { id: 'strawberry', name: 'Strawberry', days: 4, seed: 8,  sell: 21, season: 'summer', leaf: '#3e8e41', fruit: '#ff4d6d' },
  pumpkin:    { id: 'pumpkin',    name: 'Pumpkin',    days: 6, seed: 10, sell: 30, season: 'autumn', leaf: '#4a7c3a', fruit: '#ff7a1a' },
};
export const CROP_ORDER = ['lettuce', 'carrot', 'sunflower', 'tomato', 'strawberry', 'pumpkin'];

/** Garden beds: 4 rows x 6 columns of plots. */
export const BEDS = {
  cols: 6,
  rows: 4,
  plot: 104,
  gap: 12,
  originX: 236,
  originY: 104,
};
export const PLOT_COUNT = BEDS.cols * BEDS.rows;

/** The pond (refill the can) and the market stall (sell the basket). */
export const POND = { x: 1010, y: 108, w: 238, h: 118 };
export const STALL = { x: 1010, y: 258, w: 238, h: 150 };

export const CAN_MAX = 10;
export const TARGET_COINS = 250;
export const START_COINS = 20;
export const START_SEEDS = { lettuce: 4, carrot: 3, sunflower: 2, tomato: 2, strawberry: 1, pumpkin: 1 };

export const WEED_CHANCE = 0.16;
export const SNAIL_CHANCE = 0.3;
export const RAIN_CHANCE = 0.2;
export const CLOUD_CHANCE = 0.25;

export const PALETTE = {
  soil: '#6b4a2f',
  soilDark: '#54371f',
  soilWet: '#4e3a26',
  bedWood: '#a9804f',
  bedWoodDark: '#8a6a3e',
  path: '#e8d9b0',
  grass: '#79c25f',
  grassDark: '#5da744',
  hud: '#fff8e7',
  hudEdge: '#d9c49a',
  text: '#4a3220',
  muted: '#8a6f52',
  gold: '#e8a91c',
  panel: '#fff8e7',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

export const BEST_KEY = 'sunnybrook-garden.best';
export const MUTE_KEY = 'sunnybrook-garden.muted';
